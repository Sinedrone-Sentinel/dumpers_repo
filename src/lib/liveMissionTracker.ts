import lookupData from '../data/blueprint-name-lookup.json'
import missionRewardsData from '../data/game-mission-rewards.json'
import {
  getContractTitle,
  matchLiveMission,
  splitLiveMissionBlueprints,
  type ContractEntry,
  type LiveMissionMatch,
} from './blueprintMissionRewards'
import {
  isAcceptedTitle,
  parseLiveMissionLabel,
} from './liveMissionLabel'
import { resolveMissionIsLawful } from './missionLawfulStatus'
import {
  formatScenarioPointsRequirement,
} from './missionAcquisition'
import { categorizeRegions, type Region } from './missions'

export { parseLiveMissionLabel, sanitizeLiveMissionRawLabel } from './liveMissionLabel'

export interface DumperActiveMission {
  user_id: string
  mission_guid: string
  contract_definition_id: string | null
  debug_name: string
  started_at: string
  dropoff?: {
    x: number
    y: number
    z: number
    generator?: string
    kind: string
    contract?: string
    place?: string
    text?: string
    objectiveId?: string
    requiresPickup?: boolean
    cargo?: { name: string; scu: number }[]
  } | null
}

export interface LiveMissionRow {
  missionGuid: string
  displayLabel: string
  title: string
  faction: string | null
  rewardText: string | null
  isLawful: boolean
  category: string | null
  regions: Region[]
  subRegion: string | null
  system: string | null
  /** Unacquired blueprints this mission is known to give. */
  remainingCount: number
  /** Unacquired blueprints only some missions with this name give, until the game logs which one it is. */
  potentialCount: number
  hasZeroRemaining: boolean
  hasBlueprintPool: boolean
  /** Rep and event-track points awarded on completion (empty when none). */
  rewards: LiveMissionReward[]
}

export interface LiveMissionReward {
  key: string
  label: string
  title?: string
  isLoss: boolean
}

export interface RemainingBlueprintRow {
  internalName: string
  blueprintName: string
  categoryName: string | null
  /** No active mission is confirmed to give it yet. */
  potential: boolean
}

interface MissionRewardEntry {
  rep?: { faction: string; amount: number }[]
  scenario?: { track: string; points: number; event?: string }[]
}

const missionRewardsById = missionRewardsData.byId as Record<string, MissionRewardEntry>
const missionRewardAliases = missionRewardsData.aliases as Record<string, string>
const noBlueprintContractIds = new Set(missionRewardsData.noBlueprints as string[])

/** The game log reports some spawns by sub-contract id; map those to the parent contract. */
export function resolveLiveContractId(contractDefinitionId: string | null | undefined): string | null {
  const id = contractDefinitionId?.trim()
  if (!id) return null
  return missionRewardAliases[id] ?? missionRewardAliases[id.toLowerCase()] ?? id
}

function formatAmount(amount: number): string {
  return `${amount < 0 ? '−' : '+'}${Math.abs(amount).toLocaleString()}`
}

/** Reward chips: own-faction rep first, other factions named, then event track points. */
export function liveMissionRewards(
  contractIds: (string | null | undefined)[],
  fallbackRep?: { faction: string; amount: number }[] | null,
  missionFaction?: string | null
): LiveMissionReward[] {
  const entryId = contractIds.find((id) => id && missionRewardsById[id])
  const entry = entryId ? missionRewardsById[entryId] : undefined
  const rep = entry?.rep ?? fallbackRep ?? []
  const out: LiveMissionReward[] = []

  rep.forEach((effect, idx) => {
    if (!effect.amount) return
    const isOwn = idx === 0 || !effect.faction || effect.faction === missionFaction
    const isLoss = effect.amount < 0
    out.push({
      key: `rep:${effect.faction}`,
      label: isOwn
        ? `${formatAmount(effect.amount)} rep`
        : `${formatAmount(effect.amount)} ${effect.faction} rep`,
      title: isLoss
        ? `Completing this mission LOWERS your ${effect.faction} reputation`
        : effect.faction
          ? `${effect.faction} reputation on completion`
          : undefined,
      isLoss,
    })
  })

  for (const award of entry?.scenario ?? []) {
    out.push({
      key: `scenario:${award.event ?? ''}:${award.track}`,
      label: `${formatAmount(award.points)} ${award.track}`,
      title: award.event
        ? `${award.event}: ${award.points.toLocaleString()} ${award.track} points on completion`
        : `${award.points.toLocaleString()} ${award.track} points on completion`,
      isLoss: false,
    })
  }

  return out
}

const byInternalName = lookupData.byInternalName as Record<
  string,
  { blueprintName: string; categoryName: string | null }
>

function resolveBlueprintDisplayName(internalName: string): string {
  const entry = byInternalName[internalName]
  if (entry?.blueprintName) return entry.blueprintName
  return internalName
    .replace(/_/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/** Contracts an active mission could be, and whether the game's own id settled it. */
function matchActiveMission(mission: DumperActiveMission): LiveMissionMatch & { givesNone: boolean } {
  const contractId = resolveLiveContractId(mission.contract_definition_id)
  const givesNone = contractId != null && noBlueprintContractIds.has(contractId.toLowerCase())
  return { ...matchLiveMission(contractId, mission.debug_name), givesNone }
}

/** The value every possible contract agrees on, or null when they differ. */
function agreed<T>(contracts: ContractEntry[], pick: (contract: ContractEntry) => T): T | null {
  if (contracts.length === 0) return null
  const first = pick(contracts[0])
  const same = JSON.stringify(first)
  return contracts.every((contract) => JSON.stringify(pick(contract)) === same) ? first : null
}

/**
 * Title the game showed when the mission was accepted, with the real target, ship or place.
 * Null when the log only carried an internal contract name.
 */
function acceptedTitle(debugName: string): string | null {
  const { title } = parseLiveMissionLabel(debugName)
  return isAcceptedTitle(debugName.trim()) && title !== 'Unknown mission' ? title : null
}

function resolveLiveMissionDisplay(
  mission: DumperActiveMission,
  contracts: ContractEntry[]
): Omit<
  LiveMissionRow,
  'missionGuid' | 'remainingCount' | 'potentialCount' | 'hasZeroRemaining' | 'hasBlueprintPool'
> {
  const contractId = resolveLiveContractId(mission.contract_definition_id)
  const parsed = parseLiveMissionLabel(mission.debug_name)
  const title = acceptedTitle(mission.debug_name) ?? agreed(contracts, getContractTitle) ?? parsed.title
  const faction = agreed(contracts, (contract) => contract.faction)
  const system = agreed(contracts, (contract) => contract.system || null)

  const rewards = contracts.length
    ? (agreed(contracts, (contract) =>
        liveMissionRewards(
          contracts.length === 1 ? [contractId, contract.id] : [contract.id],
          contract.repEffects?.length
            ? contract.repEffects
            : contract.repPoints
              ? [{ faction: contract.faction ?? '', amount: contract.repPoints }]
              : null,
          contract.faction
        )
      ) ?? [])
    : liveMissionRewards([contractId])
  const scenarioPoints = agreed(contracts, (contract) => contract.scenarioPointsRequired ?? null)
  const rewardText =
    scenarioPoints != null
      ? formatScenarioPointsRequirement(
          scenarioPoints,
          agreed(contracts, (contract) => contract.scenarioProgressLabel ?? null)
        )
      : rewards.some((reward) => reward.key.startsWith('rep:'))
        ? null
        : parsed.rewardText

  const missionLabel = faction ? `${faction}: ${title}` : title
  return {
    displayLabel: rewardText ? `${missionLabel} · ${rewardText}` : missionLabel,
    title,
    faction,
    rewardText,
    isLawful:
      agreed(contracts, (contract) =>
        resolveMissionIsLawful({
          factionKey: contract.factionKey,
          factionName: contract.faction,
          debugName: contract.debugName,
        })
      ) ?? true,
    category: agreed(contracts, (contract) => contract.category),
    regions: categorizeRegions(system ? [system] : []),
    subRegion: agreed(contracts, (contract) => contract.region),
    system,
    rewards,
  }
}

export function computeLiveTrackerView(
  missions: DumperActiveMission[],
  acquiredBlueprints: Record<string, boolean>
): { missions: LiveMissionRow[]; remaining: RemainingBlueprintRow[] } {
  const acquiredSet = acquiredBlueprints
  const remainingByInternal = new Map<string, RemainingBlueprintRow>()

  const missionRows: LiveMissionRow[] = missions.map((mission) => {
    const match = matchActiveMission(mission)
    const pool = match.givesNone ? { final: [], potential: [] } : splitLiveMissionBlueprints(match)
    const unacquired = (names: string[]) => names.filter((internalName) => !acquiredSet[internalName])
    const remainingFinal = unacquired(pool.final)
    const remainingPotential = unacquired(pool.potential)
    const hasBlueprintPool = pool.final.length + pool.potential.length > 0

    const list = (internalName: string, potential: boolean) => {
      const existing = remainingByInternal.get(internalName)
      if (existing) {
        // One mission that is known to give it settles it.
        if (!potential) existing.potential = false
        return
      }
      const entry = byInternalName[internalName]
      remainingByInternal.set(internalName, {
        internalName,
        blueprintName: entry?.blueprintName ?? resolveBlueprintDisplayName(internalName),
        categoryName: entry?.categoryName ?? null,
        potential,
      })
    }
    remainingFinal.forEach((internalName) => list(internalName, false))
    remainingPotential.forEach((internalName) => list(internalName, true))

    return {
      missionGuid: mission.mission_guid,
      ...resolveLiveMissionDisplay(mission, match.contracts),
      remainingCount: remainingFinal.length,
      potentialCount: remainingPotential.length,
      hasZeroRemaining: hasBlueprintPool && remainingFinal.length + remainingPotential.length === 0,
      hasBlueprintPool,
    }
  })

  const remaining = Array.from(remainingByInternal.values()).sort(
    (a, b) => Number(a.potential) - Number(b.potential) || a.blueprintName.localeCompare(b.blueprintName)
  )

  missionRows.sort((a, b) => a.displayLabel.localeCompare(b.displayLabel))

  return { missions: missionRows, remaining }
}

/** Crash recovery window mirrors in-game save-state retention (30 minutes). */
export const CRASH_RECOVERY_WINDOW_MS = 30 * 60 * 1000

/** Server clears watch sessions after this window (see cleanup_stale_dumper_sessions). */
export const DUMPER_WATCH_STALE_MS = 125_000

/** Client-side stale check — slightly above server timeout (small buffer). */
export function isDumperWatchConnected(
  watchActive: boolean,
  lastPingAt: string | null | undefined
): boolean {
  if (!watchActive) return false
  if (!lastPingAt) return true
  const pingMs = Date.parse(lastPingAt)
  if (Number.isNaN(pingMs)) return watchActive
  return Date.now() - pingMs <= DUMPER_WATCH_STALE_MS
}

export type DumperGameStatus =
  | 'tracking'
  | 'exit_menu'
  | 'quit_game'
  | 'crash_waiting'
  | 'reconnected'

export interface LiveTrackerStatusBar {
  status: DumperGameStatus
  message: string
  dotClass: string
  barClass: string
  textClass: string
  subMessage?: string
}

const STATUS_BAR: Record<DumperGameStatus, Omit<LiveTrackerStatusBar, 'status'>> = {
  tracking: {
    message: 'BP Dumper connected — live updates enabled',
    dotClass: 'bg-emerald-400',
    barClass: 'border-emerald-500/30 bg-emerald-950/30',
    textClass: 'text-emerald-100',
  },
  exit_menu: {
    message: 'Quit to menu — live lists paused',
    subMessage: 'Mission lists resume when you load back into the PU.',
    dotClass: 'bg-amber-400',
    barClass: 'border-amber-500/30 bg-amber-950/30',
    textClass: 'text-amber-100',
  },
  quit_game: {
    message: 'Star Citizen closed — active missions cleared',
    subMessage: 'Launch the game and enter the PU to resume live tracking.',
    dotClass: 'bg-amber-400',
    barClass: 'border-amber-500/30 bg-amber-950/30',
    textClass: 'text-amber-100',
  },
  crash_waiting: {
    message: 'Game crash detected — waiting for you to reconnect',
    subMessage:
      'BP Dumper is still watching your log. Missions may restore if you rejoin within 30 minutes.',
    dotClass: 'bg-orange-400 animate-pulse',
    barClass: 'border-orange-500/30 bg-orange-950/30',
    textClass: 'text-orange-100',
  },
  reconnected: {
    message: 'Back online — live mission tracking resumed',
    dotClass: 'bg-emerald-400',
    barClass: 'border-emerald-500/30 bg-emerald-950/30',
    textClass: 'text-emerald-100',
  },
}

/** Brief flash after reconnect before settling on the default tracking message. */
export function resolveDisplayGameStatus(
  status: string | null | undefined,
  statusAt: string | null | undefined,
  now = Date.now()
): DumperGameStatus {
  const raw = (status as DumperGameStatus | null) ?? 'tracking'
  if (raw === 'reconnected' && statusAt) {
    const at = Date.parse(statusAt)
    if (!Number.isNaN(at) && now - at > 10_000) return 'tracking'
  }
  if (raw === 'crash_waiting' && statusAt) {
    const at = Date.parse(statusAt)
    if (!Number.isNaN(at) && now - at > CRASH_RECOVERY_WINDOW_MS) return 'tracking'
  }
  if (raw in STATUS_BAR) return raw
  return 'tracking'
}

export function getLiveTrackerStatusBar(
  status: string | null | undefined,
  statusAt: string | null | undefined,
  now = Date.now()
): LiveTrackerStatusBar {
  const resolved = resolveDisplayGameStatus(status, statusAt, now)
  return { status: resolved, ...STATUS_BAR[resolved] }
}

export function shouldHideLiveMissionLists(status: DumperGameStatus): boolean {
  return status === 'exit_menu' || status === 'quit_game'
}
