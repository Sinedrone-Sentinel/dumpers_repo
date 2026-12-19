import { formatBlueprintDropChance } from '../lib/missionAcquisition'

interface BlueprintMissionMetaProps {
  isAcquired: boolean
  isTracked: boolean
  dropChance?: number | null
  /** Standing required to take the contract that drops this blueprint. */
  standingLabel?: string | null
}

export default function BlueprintMissionMeta({
  isAcquired,
  isTracked,
  dropChance,
  standingLabel,
}: BlueprintMissionMetaProps) {
  const dropLabel = !isAcquired ? formatBlueprintDropChance(dropChance) : null
  const hasMeta = isAcquired || (isTracked && !isAcquired) || dropLabel || standingLabel

  if (!hasMeta) return null

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
      {isAcquired && (
        <span className="text-[10px] text-green-500">Acquired</span>
      )}
      {isTracked && !isAcquired && (
        <span className="text-[10px] text-amber-400">On tracker</span>
      )}
      {dropLabel && (
        <span className="text-[10px] text-amber-400/80">{dropLabel}</span>
      )}
      {standingLabel && (
        <span className="text-[10px] text-cyan-300/90">{standingLabel}</span>
      )}
    </div>
  )
}
