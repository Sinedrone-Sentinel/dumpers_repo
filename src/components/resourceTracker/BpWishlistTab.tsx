import { useEffect, useMemo, useState } from 'react'
import { isWholeUnitResource } from '../../config/resourceTypes'
import { formatDfpAuec } from '../../lib/dfp'
import { formatInventoryQualityLabel } from '../../lib/qualityBands'
import { useDfpEngineReady } from '../../hooks/useDfpEngineReady'
import { useBlueprintCraftTracker } from '../../hooks/useBlueprintCraftTracker'
import type { CraftStockCardLite } from '../../lib/craftFromStock'
import { useBlueprintData } from '../../routes/blueprints'
import BelowMinQualityTag from '../BelowMinQualityTag'
import { fromMilliScu, toMilliScu } from '../../lib/resourceQuantity'
import SiteTooltip from '../SiteTooltip'
import {
  BP_WISHLIST_MAX_LISTS,
  BP_WISHLIST_MAX_RECIPES,
  createBpWishlist,
  deleteBpWishlist,
  demandCovered,
  formatWishlistAmount,
  gotItBpWishlistItem,
  missingOverviewRows,
  missingRecipeMaterials,
  oneCraftDemand,
  ownedIndexFromCards,
  qualityResourceTotals,
  recipeReadyForOneCraft,
  removeBpWishlistItem,
  renameBpWishlist,
  setBpWishlistItemQuantity,
  setBpWishlistUseTracked,
  stockAtQuality,
  wishlistItemDfp,
  wishlistQuantityTotal,
  wishlistResourceBuyDfp,
  type Wishlist,
  type WishlistItem,
} from '../../lib/bpWishlist'

interface BpWishlistTabProps {
  lists: Wishlist[]
  loading: boolean
  error: string | null
  stockCards: CraftStockCardLite[]
  onReload: () => Promise<void>
  onStockChanged: () => Promise<void>
  onError: (message: string | null) => void
}

interface RsTrackApi {
  add: (labels: string[], pendingKey: string) => Promise<unknown>
  isPending: (pendingKey: string) => boolean
  isTrackable: (label: string) => boolean
}

export default function BpWishlistTab({
  lists,
  loading,
  error,
  stockCards,
  onReload,
  onStockChanged,
  onError,
}: BpWishlistTabProps) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [busy, setBusy] = useState(false)
  const owned = useMemo(() => ownedIndexFromCards(stockCards), [stockCards])
  const {
    addResourcesToRsTracker,
    isPendingKey,
    isRsTrackableResource,
    lastMessage: rsMessage,
    clearLastMessage: clearRsMessage,
  } = useBlueprintCraftTracker()
  const rsTrack: RsTrackApi = {
    add: addResourcesToRsTracker,
    isPending: isPendingKey,
    isTrackable: isRsTrackableResource,
  }
  useDfpEngineReady()
  const atCap = lists.length >= BP_WISHLIST_MAX_LISTS

  async function run(task: () => Promise<void>, refreshStock = false) {
    setBusy(true)
    onError(null)
    try {
      await task()
      await onReload()
      if (refreshStock) await onStockChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update this Crafting Wishlist')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Crafting Wishlist</h2>
          <p className="text-sm text-slate-400">
            {lists.length}/{BP_WISHLIST_MAX_LISTS} Crafting Wishlists. Each list holds {BP_WISHLIST_MAX_RECIPES} unique recipes.
            Stacking the same blueprint at the same qualities uses one slot. The aUEC figure is the Dumper's Fair-Value Price of the resources, the cost to buy them.
          </p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const name = newName.trim()
            if (!name || atCap) return
            void run(async () => {
              await createBpWishlist(name)
              setNewName('')
            })
          }}
        >
          <input
            type="text"
            value={newName}
            maxLength={40}
            disabled={atCap || busy}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={atCap ? '10/10 Crafting Wishlists' : 'New Crafting Wishlist name'}
            className="site-input px-3 py-2 text-sm w-52"
            aria-label="New Crafting Wishlist name"
          />
          <button
            type="submit"
            className="site-btn-primary px-3 py-2 text-sm"
            disabled={atCap || busy || newName.trim().length === 0}
          >
            Create
          </button>
        </form>
      </div>

      {rsMessage && (
        <div className="p-3 rounded-lg bg-purple-900/25 border border-purple-500/35 text-purple-100 text-sm flex items-start justify-between gap-3">
          <span>{rsMessage}</span>
          <button
            type="button"
            onClick={clearRsMessage}
            className="text-purple-300/80 hover:text-purple-100 text-xs shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
      {error && <p className="site-error-text text-sm">{error}</p>}
      {loading && lists.length === 0 && <p className="text-sm text-slate-400">Loading Crafting Wishlists…</p>}
      {!loading && lists.length === 0 && (
        <div className="site-empty">Name a Crafting Wishlist, then add blueprints from their detail view.</div>
      )}

      {lists.map((list) => (
        <WishlistPanel
          key={list.id}
          list={list}
          open={openId === list.id}
          busy={busy}
          owned={owned}
          rsTrack={rsTrack}
          onToggle={() => setOpenId((current) => (current === list.id ? null : list.id))}
          onRun={run}
        />
      ))}
    </div>
  )
}

function WishlistPanel({
  list,
  open,
  busy,
  owned,
  rsTrack,
  onToggle,
  onRun,
}: {
  list: Wishlist
  open: boolean
  busy: boolean
  owned: ReturnType<typeof ownedIndexFromCards>
  rsTrack: RsTrackApi
  onToggle: () => void
  onRun: (task: () => Promise<void>, refreshStock?: boolean) => Promise<void>
}) {
  const [draftName, setDraftName] = useState(list.name)
  useEffect(() => {
    setDraftName(list.name)
  }, [list.name])
  const dfp = list.items.reduce((sum, item) => sum + wishlistItemDfp(item), 0)
  const qtyTotal = wishlistQuantityTotal(list.items)
  const overview = qualityResourceTotals(list.items)
  const useTracked = list.use_tracked_resources

  return (
    <section className="site-card overflow-hidden">
      <button
        type="button"
        className="w-full text-left px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="text-white font-semibold">{list.name}</span>
        <span className="text-xs text-slate-400">{list.items.length}/{BP_WISHLIST_MAX_RECIPES}</span>
        <span className="text-xs text-slate-300">{qtyTotal} blueprint{qtyTotal === 1 ? '' : 's'}</span>
        <SiteTooltip content="Dumper's Fair-Value Price to buy these resources"><span className="text-xs text-amber-300">
          {formatDfpAuec(dfp)}
        </span></SiteTooltip>
        <span className="ml-auto text-slate-500 text-xs">{open ? 'Hide' : 'Open'}</span>
      </button>
      <div className="px-4 pb-3 space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex w-fit items-center gap-2 text-sm text-slate-200">
            <input
              type="checkbox"
              className="site-checkbox"
              checked={useTracked}
              disabled={busy}
              onChange={(event) => {
                const enabled = event.target.checked
                void onRun(() => setBpWishlistUseTracked(list.id, enabled))
              }}
            />
            Use My Tracked Resources
          </label>
          {overview.length > 0 && (
            <RsTrackButtons
              allLabels={overview.map((row) => row.label)}
              missingLabels={missingOverviewRows(overview, owned).map((row) => row.label)}
              pendingKeyBase={`wl:${list.id}`}
              scope="this list"
              busy={busy}
              rsTrack={rsTrack}
            />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {overview.length === 0 ? (
            <span className="text-xs text-slate-500">No blueprints on this list yet.</span>
          ) : (
            overview.map((row) => {
              const covered = !useTracked || demandCovered(owned, row.resourceKey, row.quality, row.amount)
              const tone = !useTracked
                ? 'site-badge-slate'
                : covered
                  ? 'bg-emerald-950/50 border border-emerald-500/40 text-emerald-300'
                  : 'bg-red-950/50 border border-red-500/40 text-red-300'
              const have = stockAtQuality(owned, row.resourceKey, row.quality)
              const title = useTracked
                ? `You have ${formatWishlistAmount(row.resourceKey, have, row.wholeUnit)} of ${formatWishlistAmount(row.resourceKey, row.amount, row.wholeUnit)} at ${formatInventoryQualityLabel(row.resourceKey, row.quality)}`
                : "Dumper's Fair-Value Price to buy this resource"
              return (
                <SiteTooltip content={title}><span key={row.key} className={`${tone} px-2 py-0.5 rounded text-xs font-mono`}>
                  {row.label} {formatInventoryQualityLabel(row.resourceKey, row.quality)} {formatWishlistAmount(row.resourceKey, row.amount, row.wholeUnit)}
                  {' · '}
                  {formatDfpAuec(row.dfp)}
                </span></SiteTooltip>
              )
            })
          )}
        </div>
      </div>

      {open && (
        <div className="px-4 pb-4 space-y-4 site-divider pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <form
              className="flex gap-2 ml-auto"
              onSubmit={(event) => {
                event.preventDefault()
                const name = draftName.trim()
                if (!name || name === list.name) return
                void onRun(() => renameBpWishlist(list.id, name))
              }}
            >
              <input
                type="text"
                value={draftName}
                maxLength={40}
                onChange={(event) => setDraftName(event.target.value)}
                className="site-input px-3 py-1.5 text-sm w-44"
                aria-label={`Rename ${list.name}`}
              />
              <button type="submit" className="site-btn-secondary px-3 py-1.5 text-sm" disabled={busy}>
                Rename
              </button>
              <button
                type="button"
                className="site-btn-danger px-3 py-1.5 text-sm"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`Delete "${list.name}" and every blueprint on it?`)) return
                  void onRun(() => deleteBpWishlist(list.id))
                }}
              >
                Delete
              </button>
            </form>
          </div>

          {list.items.length === 0 && (
            <p className="text-sm text-slate-400">This Crafting Wishlist is empty. Add blueprints from a blueprint’s detail view.</p>
          )}

          <div className="space-y-3">
            {list.items.map((item) => (
              <RecipeRow
                key={item.id}
                item={item}
                useTracked={useTracked}
                owned={owned}
                rsTrack={rsTrack}
                busy={busy}
                onRun={onRun}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function RecipeRow({
  item,
  useTracked,
  owned,
  rsTrack,
  busy,
  onRun,
}: {
  item: WishlistItem
  useTracked: boolean
  owned: ReturnType<typeof ownedIndexFromCards>
  rsTrack: RsTrackApi
  busy: boolean
  onRun: (task: () => Promise<void>, refreshStock?: boolean) => Promise<void>
}) {
  const [qty, setQty] = useState(String(item.quantity))
  useEffect(() => {
    setQty(String(item.quantity))
  }, [item.quantity])
  const demand = oneCraftDemand(item)
  const ready = !useTracked || recipeReadyForOneCraft(item, owned)
  const lineDfp = wishlistItemDfp(item)
  const { data: blueprints = [] } = useBlueprintData()
  const blueprint = useMemo(
    () => blueprints.find((bp) => bp.internalName === item.blueprint_key),
    [blueprints, item.blueprint_key]
  )

  return (
    <div className="site-surface rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-white">{item.blueprint_name}</span>
        <BelowMinQualityTag blueprint={blueprint} slotQualities={item.slot_qualities} />
        <span className="text-xs text-slate-400">×{item.quantity}</span>
        <SiteTooltip content="Dumper's Fair-Value Price to buy these resources"><span className="text-xs text-amber-300">
          {formatDfpAuec(lineDfp)}
        </span></SiteTooltip>
        <label className="ml-auto flex items-center gap-2 text-xs text-slate-400">
          Qty
          <input
            type="number"
            min={1}
            max={9999}
            value={qty}
            disabled={busy}
            onChange={(event) => setQty(event.target.value)}
            onBlur={() => {
              const next = Math.trunc(Number(qty))
              if (!Number.isFinite(next) || next < 1 || next === item.quantity) {
                setQty(String(item.quantity))
                return
              }
              void onRun(() => setBpWishlistItemQuantity(item.id, next))
            }}
            className="site-input px-2 py-1 text-sm w-20"
            aria-label={`Quantity for ${item.blueprint_name}`}
          />
        </label>
        <button
          type="button"
          className="site-btn-secondary px-2 py-1 text-xs"
          disabled={busy}
          onClick={() => void onRun(() => removeBpWishlistItem(item.id))}
        >
          Remove
        </button>
        <SiteTooltip content={
            ready
              ? useTracked
                ? 'Marks one craft done and removes those materials from My Resources'
                : 'Lowers this blueprint by one'
              : 'Every material needs enough of that exact quality in My Resources for one craft. Purchased (Q0) stock cannot be crafted with'
          }><button
          type="button"
          className={`px-3 py-1 text-xs rounded-lg ${
            ready && !busy ? 'site-btn-success' : 'site-btn-secondary opacity-50 cursor-not-allowed'
          }`}
          disabled={!ready || busy}
          onClick={() => void onRun(() => gotItBpWishlistItem(item.id), useTracked)}
        >
          Got it
        </button></SiteTooltip>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {item.materials.map((material) => {
          const key = `${material.resourceKey}::${material.quality}`
          const need = demand.get(key)?.amount ?? material.scu
          const covered = !useTracked || demandCovered(owned, material.resourceKey, material.quality, need)
          const shown = scaleAmount(material.resourceKey, material.scu, item.quantity)
          const tone = !useTracked
            ? 'site-badge-slate'
            : covered
              ? 'bg-emerald-950/50 border border-emerald-500/40 text-emerald-300'
              : 'bg-red-950/50 border border-red-500/40 text-red-300'
          return (
            <SiteTooltip content="Dumper's Fair-Value Price to buy this resource"><span key={`${material.slotIndex}-${key}`} className={`${tone} px-2 py-0.5 rounded text-xs font-mono`}>
              {material.label} {formatWishlistAmount(material.resourceKey, shown, material.wholeUnit)} {formatInventoryQualityLabel(material.resourceKey, material.quality)}
              {' · '}
              {formatDfpAuec(wishlistResourceBuyDfp(material.resourceKey, material.label, material.quality, shown))}
            </span></SiteTooltip>
          )
        })}
        {item.materials.length > 0 && (
          <div className="ml-auto">
            <RsTrackButtons
              allLabels={item.materials.map((material) => material.label)}
              missingLabels={missingRecipeMaterials(item, owned).map((material) => material.label)}
              pendingKeyBase={`wli:${item.id}`}
              scope="this blueprint"
              busy={busy}
              rsTrack={rsTrack}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function RsTrackButtons({
  allLabels,
  missingLabels,
  pendingKeyBase,
  scope,
  busy,
  rsTrack,
}: {
  allLabels: string[]
  missingLabels: string[]
  pendingKeyBase: string
  scope: string
  busy: boolean
  rsTrack: RsTrackApi
}) {
  const trackableAll = [...new Set(allLabels)].filter(rsTrack.isTrackable)
  const trackableMissing = [...new Set(missingLabels)].filter(rsTrack.isTrackable)
  const allKey = `${pendingKeyBase}:all`
  const missingKey = `${pendingKeyBase}:missing`
  const allPending = rsTrack.isPending(allKey)
  const missingPending = rsTrack.isPending(missingKey)
  const anyPending = allPending || missingPending
  const buttonClass = 'site-btn-accent px-2 py-1 text-xs rounded-lg disabled:opacity-40 disabled:cursor-not-allowed'

  const allTitle = trackableAll.length
    ? `Add every ore on ${scope} to Mining Tracker RS Tracker`
    : `No RS-trackable ores on ${scope}`
  const missingTitle = missingLabels.length === 0
    ? `My Resources already covers ${scope}`
    : trackableMissing.length
      ? 'Add the ores My Resources is short on to Mining Tracker RS Tracker'
      : 'None of the missing resources are RS-trackable ores'

  return (
    <div className="flex items-center gap-2">
      <SiteTooltip content={allTitle}><button
        type="button"
        className={buttonClass}
        disabled={busy || anyPending || trackableAll.length === 0}
        onClick={() => void rsTrack.add(trackableAll, allKey)}
      >
        {allPending ? 'Adding…' : 'RS Track ALL'}
      </button></SiteTooltip>
      <SiteTooltip content={missingTitle}><button
        type="button"
        className={buttonClass}
        disabled={busy || anyPending || trackableMissing.length === 0}
        onClick={() => void rsTrack.add(trackableMissing, missingKey)}
      >
        {missingPending ? 'Adding…' : 'RS Track Missing'}
      </button></SiteTooltip>
    </div>
  )
}

function scaleAmount(resourceKey: string, scu: number, quantity: number): number {
  if (isWholeUnitResource(resourceKey)) return Math.trunc(scu) * quantity
  return fromMilliScu(toMilliScu(scu) * quantity)
}
