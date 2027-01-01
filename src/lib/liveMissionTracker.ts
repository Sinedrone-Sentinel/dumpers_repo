import lookupData from '../data/blueprint-name-lookup.json'
import missionRewardsData from '../data/game-mission-rewards.json'
import {
  findContractForLiveMission,
  findMissionHintByTitle,
  getContractMissionLabel,
  getContractPoolInternalNames,
} from './blueprintMissionRewards'
import {
  isAcceptedTitle,
  liveMissionMatchTitle,
  parseLiveMissionLabel,
} from './liveMissionLabel'
import { resolveMissionIsLawful } from './missionLawfulStatus'
import {
  formatRepReward,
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
  remainingCount: number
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
}

interface MissionRewardEntry {
  rep?: { faction: string; amount: number }[]
  scenario?: { track: string; points: number; event?: string }[]
}

const missionRewardsById = missionRewardsData.byId as Record<string, MissionRewardEntry>
const missionRewardAliases = missionRewardsData.aliases as Record<string, string>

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

const byContractDefinitionId = lookupData.byContractDefinitionId as Record<string, string[]>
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

function lookupPoolFallback(
  contractDefinitionId: string | null | undefined,
  debugName?: string | null
): string[] {
  const idKey = contractDefinitionId?.trim().toLowerCase()
  if (idKey) {
    const byId = byContractDefinitionId[idKey]
    if (byId?.length) return byId
  }
  const matchKey = liveMissionMatchTitle(debugName).trim().toLowerCase()
  if (matchKey) {
    const byTitle = byContractDefinitionId[matchKey]
    if (byTitle?.length) return byTitle
  }
  const debugKey = debugName?.trim().toLowerCase()
  if (debugKey) return byContractDefinitionId[debugKey] ?? []
  return []
}

/** Pool internal names for a live row — catalog contract first, lookup JSON only as fallback. */
export function poolInternalNamesForContract(
  contractDefinitionId: string | null | undefined,
  debugName?: string | null
): string[] {
  const contractId = resolveLiveContractId(contractDefinitionId)
  const contract = findContractForLiveMission(contractId, debugName)
  if (contract) return getContractPoolInternalNames(contract)
  return lookupPoolFallback(contractId, debugName)
}

/**
 * Title the game showed when the mission was accepted, with the real target, ship or place.
 * Null when the log only carried an internal contract name.
 */
function acceptedTitle(debugName: string): string | null {
  const { title } = parseLiveMissionLabel(debugName)
  return isAcceptedTitle(debugName.trim()) && title !== 'Unknown mission' ? title : null
}

function resolveLiveMissionDisplay(mission: DumperActiveMission): Omit<
  LiveMissionRow,
  'missionGuid' | 'remainingCount' | 'hasZeroRemaining' | 'hasBlueprintPool'
> {
  const contractId = resolveLiveContractId(mission.contract_definition_id)
  const contract = findContractForLiveMission(contractId, mission.debug_name)

  if (contract) {
    const logTitle = acceptedTitle(mission.debug_name)
    const missionLabel = logTitle ? `${contract.faction}: ${logTitle}` : getContractMissionLabel(contract)
    const rewards = liveMissionRewards(
      [contractId, contract.id],
      contract.repEffects?.length
        ? contract.repEffects
        : contract.repPoints
          ? [{ faction: contract.faction ?? '', amount: contract.repPoints }]
          : null,
      contract.faction
    )
    const rewardText =
      contract.scenarioPointsRequired != null
        ? formatScenarioPointsRequirement(
            contract.scenarioPointsRequired,
            contract.scenarioProgressLabel
          )
        : rewards.length
          ? null
          : formatRepReward(contract.repPoints, contract.repPoints)
    const displayLabel = rewardText ? `${missionLabel} · ${rewardText}` : missionLabel

    return {
      displayLabel,
      title: missionLabel.includes(': ')
        ? missionLabel.slice(missionLabel.indexOf(': ') + 2)
        : missionLabel,
      faction: contract.faction,
      rewardText,
      isLawful: resolveMissionIsLawful({
        factionKey: contract.factionKey,
        factionName: contract.faction,
        debugName: contract.debugName,
      }),
      category: contract.category,
      regions: categorizeRegions(contract.system ? [contract.system] : []),
      subRegion: contract.region,
      system: contract.system || null,
      rewards,
    }
  }

  const parsed = parseLiveMissionLabel(mission.debug_name)
  const hint = findMissionHintByTitle(parsed.title)
  const missionLabel = hint ? `${hint.faction}: ${parsed.title}` : parsed.title
  const rewards = liveMissionRewards([contractId], null, hint?.faction ?? null)
  const showTitleRep = parsed.rewardText && !rewards.some((r) => r.key.startsWith('rep:'))
  const displayLabel = showTitleRep ? `${missionLabel} · ${parsed.rewardText}` : missionLabel

  return {
    displayLabel,
    title: parsed.title,
    faction: hint?.faction ?? null,
    rewardText: parsed.rewardText,
    isLawful: hint?.isLawful ?? true,
    category: hint?.category ?? null,
    regions: categorizeRegions(hint?.system ? [hint.system] : []),
    subRegion: hint?.region ?? null,
    system: hint?.system || null,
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
    const pool = poolInternalNamesForContract(
      mission.contract_definition_id,
      mission.debug_name
    )
    const hasBlueprintPool = pool.length > 0
    const unacquired = pool.filter((internalName) => !acquiredSet[internalName])
    const display = resolveLiveMissionDisplay(mission)

    for (const internalName of unacquired) {
      if (remainingByInternal.has(internalName)) continue
      const entry = byInternalName[internalName]
      remainingByInternal.set(internalName, {
        internalName,
        blueprintName: entry?.blueprintName ?? resolveBlueprintDisplayName(internalName),
        categoryName: entry?.categoryName ?? null,
      })
    }

    return {
      missionGuid: mission.mission_guid,
      ...display,
      remainingCount: unacquired.length,
      hasZeroRemaining: hasBlueprintPool && unacquired.length === 0,
      hasBlueprintPool,
    }
  })

  const remaining = Array.from(remainingByInternal.values()).sort((a, b) =>
    a.blueprintName.localeCompare(b.blueprintName)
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
