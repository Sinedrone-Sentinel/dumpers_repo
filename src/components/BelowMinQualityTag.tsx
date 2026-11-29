import {
  resolveSlotResourceName,
  slotMinQuality,
  slotQualitiesBelowMin,
  slotQualitiesPurchased,
} from '../lib/blueprintQuality'
import type { BlueprintWithSlots } from '../lib/blueprintResources'
import SiteTooltip from './SiteTooltip'

interface BelowMinQualityTagProps {
  blueprint: BlueprintWithSlots | null | undefined
  slotQualities: Record<number, number> | Record<string, number> | null | undefined
  /** Lines saved without per-slot data use one quality for every slot. */
  uniformQuality?: number | null
  className?: string
}

/** Flags a saved recipe that cannot be crafted as saved: under a slot's game minimum, or a Purchased (Q0) material. */
export default function BelowMinQualityTag({
  blueprint,
  slotQualities,
  uniformQuality,
  className = '',
}: BelowMinQualityTagProps) {
  let qualities = slotQualities as Record<number, number> | null | undefined
  if ((!qualities || Object.keys(qualities).length === 0) && uniformQuality != null && blueprint?.slots) {
    qualities = Object.fromEntries(blueprint.slots.map((_, idx) => [idx, uniformQuality]))
  }
  const purchased = slotQualitiesPurchased(blueprint, qualities)
  const below = slotQualitiesBelowMin(blueprint, qualities).filter((idx) => !purchased.includes(idx))
  if ((below.length === 0 && purchased.length === 0) || !blueprint?.slots) return null

  const slotName = (idx: number) => {
    const slot = blueprint.slots?.[idx] as (typeof blueprint.slots)[number] & { slotDisplayName?: string }
    return slot?.slotDisplayName || resolveSlotResourceName(slot) || `Slot ${idx + 1}`
  }
  const detail = [
    ...purchased.map((idx) => `${slotName(idx)}: Purchased (Q0) can't be crafted with`),
    ...below.map((idx) => `${slotName(idx)} needs Q${slotMinQuality(blueprint.slots?.[idx])}+`),
  ].join(' · ')

  return (
    <SiteTooltip content={detail}><span className={`site-badge-amber text-[10px] ${className}`}>
      {below.length > 0 ? 'Below minimum quality' : "Can't craft with Purchased"}
    </span></SiteTooltip>
  )
}
