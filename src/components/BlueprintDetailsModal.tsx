import React, { useState, useMemo, useEffect, useRef } from 'react'
import type { AppModalZIndex } from './layout/AppModal'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  craftMaterialOptionsForSlot,
  craftMaterialResourceKey,
  type BlueprintWithSlots,
} from '../lib/blueprintResources'
import {
  aggregateModifiers,
  formatAggregatedModifierDisplay,
  formatStatValue,
  getAggregatedModifierColorClass,
  getPropertyLabel,
  presentBlueprintSpecs,
  calculateSlotModifiers,
  dropUnbackedArmorModifiers,
} from '../lib/qualityModifiers'
import { mergeBlueprintBaseStats } from '../lib/blueprintEffectiveStats'
import { catalogStatsForEntity, showsShipCatalogStats } from '../lib/shipItemCatalog'
import {
  buildDefaultSlotQualities,
  formatSlotQualitySummary,
  isUniformSlotQuality,
  mergeSlotQualities,
  minSlotQuality,
} from '../lib/blueprintQuality'
import { pricingForBlueprintLine } from '../lib/orderPricing'
import {
  buildCraftSlotRequirements,
  defaultCraftQuality,
  resolveCraftPlan,
  type CraftPlanReduction,
  type CraftSlotStatus,
  type OwnedStockIndex,
} from '../lib/craftFromStock'
import { formatDfpAuec } from '../lib/dfp'
import { useOrderDraft } from '../contexts/OrderDraftContext'
import BlueprintCategoryTags from './BlueprintCategoryTags'
import BlueprintLootLocations from './BlueprintLootLocations'
import { UexItemActions } from './shop/UexItemActions'
import { shopItemForBlueprint } from '../lib/uexCatalog'
import BlueprintSlotQualityCard from './BlueprintSlotQualityCard'
import BlueprintRewardMissionsModal from './BlueprintRewardMissionsModal'
import BrandRevealModalShell from './layout/BrandRevealModalShell'
import FriendBlueprintOwners from './FriendBlueprintOwners'
import { getMissionsListForBlueprint } from '../lib/blueprintMissionRewards'
import { isMissionUnavailable } from '../lib/missionEvents'
import { stashBrowseMissionFromReward } from '../lib/missionTrackerUiState'
import { isDefaultBlueprint } from '../lib/defaultBlueprints'
import { snapshotWishlistRecipe } from '../lib/bpWishlist'
import { miningBlueprintCraftEffects } from '../lib/miningLoadoutStats'
import AddToWishlistButton from './resourceTracker/AddToWishlistButton'
import SiteTooltip from './SiteTooltip'

interface SlotOption {
  type?: string
  resourceName?: string
  entityName?: string
  displayName?: string
  itemName?: string
  quantity?: number
  standardCargoUnits?: number
  minQuality?: number
  modifiers?: Array<{
    gameplayProperty?: string
    property?: string
    startQuality?: number
    endQuality?: number
    modifierAtStart?: number
    modifierAtEnd?: number
    baseAmount?: number
    perQuality?: number
  }>
}

interface BlueprintSlot {
  slotDisplayName?: string
  slotDebugName?: string
  requiredCount?: number
  options?: SlotOption[]
}

interface BlueprintRecord {
  file?: string
  internalName?: string
  blueprintName?: string
  categoryName?: string
  subtype?: string | null
  armorWeight?: string | null
  armorSlot?: string | null
  isReward?: boolean
  craftTime?: { hours?: number; minutes?: number; seconds?: number }
  slots?: BlueprintSlot[]
  rewardMissions?: unknown[]
  vehicleBaseStats?: Record<string, number | null>
  armorBaseStats?: Record<string, number | null>
  weaponBaseStats?: Record<string, number | null>
  entityClass?: string | null
}

interface BlueprintDetailsModalProps {
  blueprint: BlueprintRecord
  onClose: () => void
  originRect?: DOMRect | null
  isApproved: boolean
  isGuest?: boolean
  isAcquired: boolean
  isOnTarget: boolean
  effectiveIsOrderable?: boolean
  canAddToTargetList?: boolean
  onToggleTarget?: () => void
  canAddToOrder?: boolean
  ownerCount?: number
  friendHandles?: string[]
  onAddToCraftTracker?: () => void
  craftTrackerPending?: boolean
  showCraftTrackerControl?: boolean
  /** Present only from the Can Acquire tab — enables the CRAFT-from-stock button. */
  craftContext?: CraftContext
  /** Signed-in member's stock — quality dropdowns show how much is held per option. */
  ownedStock?: OwnedStockIndex | null
  /** Qualities already chosen, such as a crafted ship part. */
  initialSlotQualities?: Record<number, number>
  /** Fires when a slot quality changes, with every slot filled in. */
  onSlotQualitiesChange?: (qualities: Record<number, number>) => void
  modalZIndex?: AppModalZIndex
}

interface CraftContext {
  owned: OwnedStockIndex
  /** True only when the blueprint is fully craftable from tracked totals. */
  ready: boolean
  onCraft: (reductions: CraftPlanReduction[]) => Promise<{ error?: string }>
}

export default function BlueprintDetailsModal({
  blueprint,
  onClose,
  originRect = null,
  isApproved,
  isGuest = false,
  isAcquired,
  isOnTarget,
  effectiveIsOrderable = false,
  canAddToTargetList = false,
  onToggleTarget,
  canAddToOrder = false,
  ownerCount,
  friendHandles,
  onAddToCraftTracker,
  craftTrackerPending = false,
  showCraftTrackerControl = false,
  craftContext,
  ownedStock = null,
  initialSlotQualities,
  onSlotQualitiesChange,
  modalZIndex = 60,
}: BlueprintDetailsModalProps) {
  const navigate = useNavigate()
  const [slotQualities, setSlotQualities] = useState<Record<number, number>>({})
  const [addedToOrder, setAddedToOrder] = useState(false)
  const [missionsModalOpen, setMissionsModalOpen] = useState(false)
  const [crafting, setCrafting] = useState(false)
  const [craftError, setCraftError] = useState<string | null>(null)
  const { addToDraft, draftCount } = useOrderDraft()

  const craftReady = !!craftContext?.ready

  const blueprintWithSlots = blueprint as BlueprintWithSlots
  const rewardMissions = useMemo(
    () => getMissionsListForBlueprint(blueprint.internalName ?? blueprint.file ?? ''),
    [blueprint.internalName, blueprint.file]
  )
  const hasRewardMissions = rewardMissions.length > 0
  const noMissionInGame = hasRewardMissions && rewardMissions.every(isMissionUnavailable)
  const canBrowseMissions = isApproved || isGuest
  const isStarterBlueprint = isDefaultBlueprint(blueprint.internalName || blueprint.file)
  const showTargetControl =
    !isStarterBlueprint &&
    canBrowseMissions &&
    !isAcquired &&
    canAddToTargetList
  const showMissionsControl = canBrowseMissions && hasRewardMissions
  const showActionFooter =
    showTargetControl || showMissionsControl || showCraftTrackerControl

  const seededQualities = useRef(initialSlotQualities)
  seededQualities.current = initialSlotQualities

  useEffect(() => {
    setCrafting(false)
    setCraftError(null)
    if (craftReady && craftContext) {
      const reqs = buildCraftSlotRequirements(blueprintWithSlots, craftContext.owned)
      const init: Record<number, number> = {}
      for (const req of reqs) {
        const q = defaultCraftQuality(req, craftContext.owned)
        if (q != null) init[req.slotIndex] = q
      }
      setSlotQualities(init)
    } else {
      setSlotQualities(seededQualities.current ?? buildDefaultSlotQualities(blueprintWithSlots))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when blueprint identity / craft mode changes
  }, [blueprint.internalName, craftReady])

  const effectiveSlotQualities = useMemo(
    () => mergeSlotQualities(blueprintWithSlots, slotQualities),
    [blueprintWithSlots, slotQualities]
  )

  const craftRequirements = useMemo(
    () =>
      craftReady && craftContext
        ? buildCraftSlotRequirements(blueprintWithSlots, craftContext.owned)
        : [],
    [craftReady, craftContext, blueprintWithSlots]
  )

  /** Selection sanitized to tiers the member still holds (owned stock can shift). */
  const craftSelectedQualities = useMemo(() => {
    if (!craftReady || !craftContext) return null
    const out: Record<number, number | undefined> = {}
    for (const req of craftRequirements) {
      const current = slotQualities[req.slotIndex]
      out[req.slotIndex] =
        current != null && req.availableQualities.includes(current)
          ? current
          : defaultCraftQuality(req, craftContext.owned) ?? undefined
    }
    return out
  }, [craftReady, craftContext, craftRequirements, slotQualities])

  const craftPlan = useMemo(() => {
    if (!craftReady || !craftContext || !craftSelectedQualities) return null
    return resolveCraftPlan(craftRequirements, craftSelectedQualities, craftContext.owned)
  }, [craftReady, craftContext, craftRequirements, craftSelectedQualities])

  const craftStatusBySlot = useMemo(() => {
    const map = new Map<number, CraftSlotStatus>()
    if (craftPlan) for (const slot of craftPlan.slots) map.set(slot.slotIndex, slot)
    return map
  }, [craftPlan])

  /** Qualities used for the slot cards + stat simulation (owned tiers in craft mode). */
  const displaySlotQualities = useMemo(() => {
    if (!craftReady || !craftSelectedQualities) return effectiveSlotQualities
    return { ...effectiveSlotQualities, ...craftSelectedQualities }
  }, [craftReady, craftSelectedQualities, effectiveSlotQualities])

  const wishlistSnapshot = useMemo(
    () => snapshotWishlistRecipe(blueprintWithSlots, displaySlotQualities),
    [blueprintWithSlots, displaySlotQualities]
  )
  const wishlistControl = (
    <div className="mt-3 flex justify-end">
      <AddToWishlistButton
        signedIn={!isGuest}
        blueprintKey={blueprint.internalName || blueprint.file || ''}
        blueprintName={blueprint.blueprintName || blueprint.internalName || 'Blueprint'}
        materials={wishlistSnapshot.materials}
        slotQualities={wishlistSnapshot.slotQualities}
      />
    </div>
  )

  // Check if any slot has modifiers
  const hasModifiers = useMemo(() => {
    return blueprint.slots?.some(slot =>
      slot.options?.some(opt => opt.modifiers && opt.modifiers.length > 0)
    ) ?? false
  }, [blueprint.slots])

  const miningEffects = useMemo(() => miningBlueprintCraftEffects(blueprint), [blueprint])

  const mergedBaseStats = useMemo(() => {
    const base = mergeBlueprintBaseStats({
      vehicleBaseStats: blueprint.vehicleBaseStats,
      armorBaseStats: blueprint.armorBaseStats,
      weaponBaseStats: blueprint.weaponBaseStats,
    })
    if (!showsShipCatalogStats(blueprint.categoryName)) return base
    const catalog = catalogStatsForEntity(blueprint.entityClass)
    if (!catalog) return base
    return { ...catalog, ...base }
  }, [
    blueprint.vehicleBaseStats,
    blueprint.armorBaseStats,
    blueprint.weaponBaseStats,
    blueprint.categoryName,
    blueprint.entityClass,
  ])

  const specStats = useMemo(() => presentBlueprintSpecs(mergedBaseStats), [mergedBaseStats])

  // Calculate modifiers for all slots based on current quality settings
  const allSlotModifiers = useMemo(() => {
    if (!blueprint.slots) return []
    
    return blueprint.slots.map((slot, idx) => {
      const quality = displaySlotQualities[idx] ?? buildDefaultSlotQualities(blueprintWithSlots)[idx]
      const modifiers = slot.options?.[0]?.modifiers
      return dropUnbackedArmorModifiers(calculateSlotModifiers(quality, modifiers), mergedBaseStats)
    })
  }, [blueprint.slots, displaySlotQualities, blueprintWithSlots, mergedBaseStats])

  // Aggregate all modifiers across slots
  const aggregatedModifiers = useMemo(() => {
    if (!hasModifiers) return []
    return aggregateModifiers(allSlotModifiers, mergedBaseStats)
  }, [allSlotModifiers, mergedBaseStats, hasModifiers])

  const handleQualityChange = (slotIndex: number, quality: number) => {
    const next = { ...slotQualities, [slotIndex]: quality }
    setSlotQualities(next)
    onSlotQualitiesChange?.(mergeSlotQualities(blueprintWithSlots, next))
  }

  const handleCraft = async () => {
    if (!craftContext || !craftPlan || !craftPlan.ok || crafting) return
    setCrafting(true)
    setCraftError(null)
    try {
      const result = await craftContext.onCraft(craftPlan.reductions)
      if (result?.error) setCraftError(result.error)
    } catch (err) {
      setCraftError(err instanceof Error ? err.message : 'Craft failed')
    }
    // Keep the button locked briefly to prevent accidental double-crafts.
    setTimeout(() => setCrafting(false), 2500)
  }

  const minSlotQualityValue = useMemo(
    () => minSlotQuality(effectiveSlotQualities),
    [effectiveSlotQualities]
  )

  const isUniformQuality = useMemo(
    () => isUniformSlotQuality(effectiveSlotQualities),
    [effectiveSlotQualities]
  )

  const orderPricing = useMemo(() => {
    if (!canAddToOrder) return null
    return pricingForBlueprintLine(blueprintWithSlots, effectiveSlotQualities, 1)
  }, [blueprintWithSlots, effectiveSlotQualities, canAddToOrder])

  const shopItem = shopItemForBlueprint(blueprint.entityClass, blueprint.blueprintName)

  const handleAddToOrder = () => {
    if (!orderPricing || !canAddToOrder) return

    addToDraft({
      blueprintId: blueprint.internalName,
      blueprintTitle: blueprint.blueprintName || blueprint.internalName,
      slotQualities: effectiveSlotQualities,
      quantity: 1,
      unitDfpAuec: orderPricing.unitDfpAuec,
      lineDfpAuec: orderPricing.lineDfpAuec,
    })

    setAddedToOrder(true)
    setTimeout(() => setAddedToOrder(false), 3000)
  }

  return (
    <BrandRevealModalShell
      title={blueprint.blueprintName || 'Blueprint'}
      onClose={onClose}
      originRect={originRect}
      size="lg"
      zIndex={modalZIndex}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 text-sm items-center">
          <BlueprintCategoryTags blueprint={blueprint} size="md" />
          {shopItem ? <UexItemActions item={shopItem} /> : null}
          <BlueprintLootLocations entityClass={blueprint.entityClass} />
          {isStarterBlueprint ? (
            <span className="px-2.5 py-1 bg-sky-900/50 text-sky-300 rounded-lg">⚙ Default Blueprint</span>
          ) : effectiveIsOrderable ? (
            <span className="px-2.5 py-1 bg-amber-900/50 text-amber-400 rounded-lg">★ Reward</span>
          ) : (
            <span className="px-2.5 py-1 site-badge-slate rounded-lg">🔶 Standard</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="site-surface rounded-xl p-3 sm:p-4">
            <h3 className="text-slate-400 text-sm mb-2">Craft Time</h3>
            <p className="text-white text-base font-mono">
              {blueprint.craftTime?.hours || 0}h {blueprint.craftTime?.minutes || 0}m{' '}
              {blueprint.craftTime?.seconds || 0}s
            </p>
          </div>
          <div className="site-surface rounded-xl p-3 sm:p-4">
            <h3 className="text-slate-400 text-sm mb-2">Members Own</h3>
            {ownerCount !== undefined ? (
              <p className={`flex items-center gap-3 text-base font-semibold ${ownerCount === 0 ? 'text-amber-400' : 'text-white'}`}>
                <span>{ownerCount === 0 ? 'None yet' : ownerCount.toLocaleString()}</span>
                <FriendBlueprintOwners handles={friendHandles} blueprintName={blueprint.blueprintName} />
              </p>
            ) : (
              <p className="text-slate-500 text-base">—</p>
            )}
            {ownerCount === 0 && (
              <p className="text-amber-400/70 text-xs mt-1">Orders may take longer</p>
            )}
          </div>
        </div>

        <div className="site-surface rounded-xl p-3 sm:p-4">
          <h3 className="text-slate-400 text-sm mb-3">Base Specifications</h3>
          {Object.keys(specStats).length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(specStats).map(([key, value]) => (
                <div key={key} className="flex justify-between items-center text-sm">
                  <span className="text-slate-400">{getPropertyLabel(key)}</span>
                  <span className="text-white font-mono">{formatStatValue(value, key)}</span>
                </div>
              ))}
            </div>
          ) : miningEffects ? null : (
            <p className="site-hint text-sm">No Recorded Base Stats</p>
          )}
          {miningEffects && miningEffects.lines.length > 0 && (
            <div className={Object.keys(specStats).length > 0 ? 'mt-3 pt-3 site-divider' : ''}>
              {miningEffects.kind && (
                <p className="text-xs uppercase tracking-wide text-slate-500 mb-2">
                  {miningEffects.kind === 'active' ? 'Active' : 'Passive'}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {miningEffects.lines.map((line) => (
                  <div key={line.key} className="flex justify-between items-center text-sm gap-2">
                    <span className="text-slate-400">{line.label}</span>
                    <span className="text-white font-mono shrink-0">{line.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {blueprint.slots && blueprint.slots.length > 0 && (
          <div className="site-surface rounded-xl p-3 sm:p-4">
            <h3 className="text-slate-400 text-sm mb-3">Required Resources</h3>
            <div className="space-y-3">
              {blueprint.slots.map((slot, idx) => {
                const craftStatus = craftStatusBySlot.get(idx)
                const materialOption = craftMaterialOptionsForSlot(slot)[0]
                const slotStock =
                  ownedStock && materialOption
                    ? ownedStock.get(craftMaterialResourceKey(materialOption)) ?? null
                    : null
                return (
                  <BlueprintSlotQualityCard
                    key={idx}
                    slot={slot}
                    slotIndex={idx}
                    quality={displaySlotQualities[idx] ?? effectiveSlotQualities[idx]}
                    onQualityChange={handleQualityChange}
                    modifierResults={allSlotModifiers[idx] ?? []}
                    craftMode={craftReady}
                    craftResourceKey={craftStatus?.resourceKey}
                    craftAvailableQualities={craftStatus?.availableQualities}
                    craftHave={craftStatus?.have}
                    craftNeeded={craftStatus?.needed}
                    craftEnough={craftStatus?.enough}
                    ownedStock={slotStock}
                  />
                )
              })}
            </div>

            {craftReady && craftPlan && (
              <div className="mt-4 pt-4 site-divider">
                {!craftPlan.ok && (
                  <p className="text-xs text-amber-400/90 mb-2">
                    Pick a quality you have enough of for every material to craft this blueprint.
                  </p>
                )}
                <SiteTooltip content="Craft once and deduct the selected materials from My Resources" className="block w-full"><button
                  type="button"
                  onClick={() => void handleCraft()}
                  disabled={!craftPlan.ok || crafting}
                  className={`w-full py-2.5 rounded-lg text-sm font-semibold uppercase tracking-wide transition-colors ${
                    !craftPlan.ok || crafting
                      ? 'site-btn-secondary opacity-50 cursor-not-allowed'
                      : 'site-btn-success shadow-lg shadow-green-500/20'
                  }`}
                >
                  {crafting ? 'Crafting…' : 'Craft'}
                </button></SiteTooltip>
                {craftError && <p className="text-xs text-red-400 mt-2">{craftError}</p>}
                <p className="text-[10px] text-slate-500 mt-2">
                  Deducts the exact amount at the quality selected for each material from your My
                  Resources stock.
                </p>
              </div>
            )}
            {hasModifiers && aggregatedModifiers.length > 0 ? null : wishlistControl}
          </div>
        )}

        {hasModifiers && aggregatedModifiers.length > 0 && (
          <CombinedModifiersSection modifiers={aggregatedModifiers} footer={wishlistControl} />
        )}
        {(!blueprint.slots || blueprint.slots.length === 0) && wishlistControl}

        {hasRewardMissions && (
          <div className="bg-amber-950/20 border border-amber-500/25 rounded-xl p-3 sm:p-4">
            <h3 className="text-amber-300/90 text-sm font-semibold mb-2">
              Reward Missions ({rewardMissions.length})
            </h3>
            {!isApproved && !isGuest ? (
              <p className="text-sm text-slate-400">
                After your account is approved, add this blueprint to your Mission Tracker to track which
                missions reward it.
              </p>
            ) : noMissionInGame ? (
              <p className="text-sm text-slate-400">
                None of the missions that give this blueprint are in the game right now.
              </p>
            ) : isAcquired ? (
              <p className="text-sm text-slate-400">
                This blueprint is already in your pool. Use Missions to see which contracts still drop it for
                other members.
              </p>
            ) : isOnTarget ? (
              <p className="text-sm text-slate-400">
                This blueprint is tracked. Open{' '}
                <strong className="text-amber-300/90">Mission Tracker</strong> from the menu to see grouped
                missions, toggle them on/off, and track progress.
              </p>
            ) : !canAddToTargetList ? (
              <p className="text-sm text-slate-400">
                Browse missions below to see which contracts reward this blueprint.
              </p>
            ) : (
              <p className="text-sm text-slate-400">
                Track this blueprint or open Missions to jump to a rewarding contract in Browse Missions.
              </p>
            )}
          </div>
        )}

        {canAddToOrder && orderPricing && (
          <div className="bg-red-950/20 border border-red-500/25 rounded-xl p-3 sm:p-4">
            <h3 className="text-red-300/90 text-sm font-semibold mb-2 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Add to Order
            </h3>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-slate-400">Quality:</span>
                <span className="site-badge-slate px-2 py-0.5 rounded text-orange-300 font-mono">
                  {formatSlotQualitySummary(effectiveSlotQualities)}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-amber-300 font-medium">
                  {formatDfpAuec(orderPricing.unitDfpAuec)}
                </span>
                <SiteTooltip content="What is DFP?"><a
                  href="/archive#dfp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-500 hover:text-orange-400 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </a></SiteTooltip>
              </div>
              {!isUniformQuality && (
                <p className="text-xs text-slate-500">
                  Mixed quality — DFP prices each slot at its selected band. Minimum Q
                  {minSlotQualityValue} is the seller matching floor.
                </p>
              )}
              <div className="flex items-center gap-3">
                <button
                  onClick={handleAddToOrder}
                  disabled={addedToOrder}
                  className={`text-sm font-medium px-4 py-2 rounded-lg transition-colors ${
                    addedToOrder
                      ? 'bg-green-600/30 text-green-300 cursor-default'
                      : 'bg-red-600/30 text-red-300 hover:bg-red-600/40'
                  }`}
                >
                  {addedToOrder ? '✓ Added!' : 'Add to Order'}
                </button>
                {draftCount > 0 && (
                  <Link
                    to="/orders"
                    className="text-xs text-slate-400 hover:text-slate-300"
                  >
                    {draftCount} item{draftCount !== 1 ? 's' : ''} in draft →
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {showActionFooter && (
          <div className="pt-3 mt-1 site-divider flex items-center justify-end gap-2 flex-wrap">
            {showCraftTrackerControl && onAddToCraftTracker && (
              <SiteTooltip content="Add blueprint ores to Mining Tracker RS Tracker"><button
                type="button"
                onClick={onAddToCraftTracker}
                disabled={craftTrackerPending}
                className={`site-btn-ghost text-xs font-semibold uppercase px-2 py-1 ${
                  craftTrackerPending
                    ? 'opacity-50 cursor-wait'
                    : 'hover:text-purple-300'
                }`}
              >
                {craftTrackerPending ? 'Adding…' : 'RS Track'}
              </button></SiteTooltip>
            )}
            {showTargetControl && !isOnTarget && onToggleTarget && (
              <SiteTooltip content="Add to Mission Tracker"><button
                type="button"
                onClick={onToggleTarget}
                className="site-btn-ghost text-xs font-semibold uppercase px-2 py-1 hover:text-orange-300"
              >
                Track
              </button></SiteTooltip>
            )}
            {showMissionsControl && (
              <SiteTooltip content="View missions that reward this blueprint"><button
                type="button"
                onClick={() => setMissionsModalOpen(true)}
                className="site-btn-ghost text-xs font-semibold uppercase px-2 py-1 hover:text-sky-300"
              >
                Missions
              </button></SiteTooltip>
            )}
            {showTargetControl && isOnTarget && onToggleTarget && (
              <SiteTooltip content="Remove from Mission Tracker"><button
                type="button"
                onClick={onToggleTarget}
                className="text-xs font-semibold uppercase px-2 py-1 rounded transition-colors bg-orange-600/30 text-orange-300 hover:bg-orange-600/40"
              >
                Tracked
              </button></SiteTooltip>
            )}
          </div>
        )}
      </div>
      {missionsModalOpen && (
        <BlueprintRewardMissionsModal
          blueprintName={blueprint.blueprintName || blueprint.internalName || 'Blueprint'}
          missions={rewardMissions}
          onClose={() => setMissionsModalOpen(false)}
          onSelectMission={(reward) => {
            if (!stashBrowseMissionFromReward(reward)) return
            setMissionsModalOpen(false)
            onClose()
            void navigate({ to: '/targets' })
          }}
        />
      )}
    </BrandRevealModalShell>
  )
}

interface CombinedModifiersSectionProps {
  modifiers: ReturnType<typeof aggregateModifiers>
  footer?: React.ReactNode
}

function CombinedModifiersSection({ modifiers, footer }: CombinedModifiersSectionProps) {
  if (modifiers.length === 0) return null

  return (
    <div className="bg-gradient-to-br from-slate-800/60 to-orange-900/20 rounded-xl p-3 sm:p-4 border border-orange-500/20">
      <h3 className="text-orange-300 text-sm font-semibold mb-3 flex items-center gap-2">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        Final Combined Modifiers
      </h3>

      <div className="space-y-3">
        {modifiers.map((mod, idx) => (
          <div
            key={idx}
            className="py-2 site-divider last:border-0"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-1">
              <span className="text-slate-300 text-sm font-medium">{mod.propertyLabel}</span>
              <span className={`font-mono text-sm font-semibold ${getAggregatedModifierColorClass(mod)}`}>
                {formatAggregatedModifierDisplay(mod)}
              </span>
            </div>
            {mod.baseValue !== undefined && mod.finalValue !== undefined ? (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs font-mono">
                <span className="text-slate-500">
                  BASE{' '}
                  <span className="text-slate-300">{formatStatValue(mod.baseValue, mod.property)}</span>
                </span>
                <span className="text-slate-500">
                  FINAL{' '}
                  <span className={getAggregatedModifierColorClass(mod)}>
                    {formatStatValue(mod.finalValue, mod.property)}
                  </span>
                </span>
              </div>
            ) : (
              <p className="text-[10px] text-slate-600 italic">Base stat unavailable for this property</p>
            )}
          </div>
        ))}
      </div>

      <p className="text-[10px] text-slate-500 mt-3">
        Select quality bands to simulate how mined ore quality affects final item stats.
      </p>
      {footer}
    </div>
  )
}
