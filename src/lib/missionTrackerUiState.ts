import { findBrowseMissionEntry } from './blueprintMissionRewards'

const STORAGE_KEY = 'dumpers_repo_mission_tracker_ui_v1'

export type MissionTrackerTopView = 'tracker' | 'browse' | 'asd'
export type BrowseSystem = 'stanton' | 'pyro' | 'nyx' | 'unknown'
/** `rep`: highest rep award first, then title. `title`: A–Z, then rep award. */
export type BrowseSortMode = 'rep' | 'title'

export interface BrowseMissionNavState {
  selectedFaction: string | null
  selectedMissionKey: string | null
  searchTerm: string
  /** When true, Browse Missions also lists contracts that are not offered in game. */
  showInactive: boolean
  /** When true, Browse Missions also lists event contracts outside their event dates. */
  showOutOfSeason: boolean
  /** When true, Browse Missions leaves out contracts whose blueprints are all acquired. */
  hideCompleted: boolean
  /** When true, Browse Missions lists only factions and contracts offered at a Guild Hall. */
  guildHallOnly: boolean
  /** When true, Browse Missions lists every contract, including those with no blueprint reward. */
  showAllMissions: boolean
  sortMode: BrowseSortMode
}

export interface MissionTrackerUiState {
  topView: MissionTrackerTopView
  collapsedBlueprintIds: string[]
  browse: BrowseMissionNavState
}

const DEFAULT_STATE: MissionTrackerUiState = {
  topView: 'tracker',
  collapsedBlueprintIds: [],
  browse: {
    selectedFaction: null,
    selectedMissionKey: null,
    searchTerm: '',
    showInactive: false,
    showOutOfSeason: false,
    hideCompleted: false,
    guildHallOnly: false,
    showAllMissions: false,
    sortMode: 'rep',
  },
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function readMissionTrackerUiState(): MissionTrackerUiState {
  if (typeof localStorage === 'undefined') return DEFAULT_STATE

  const parsed = safeParse<Partial<MissionTrackerUiState>>(
    localStorage.getItem(STORAGE_KEY),
    DEFAULT_STATE
  )

  const browse = (parsed.browse && typeof parsed.browse === 'object' ? parsed.browse : {}) as Partial<BrowseMissionNavState>

  return {
    topView: parsed.topView === 'browse' || parsed.topView === 'asd' ? parsed.topView : 'tracker',
    collapsedBlueprintIds: Array.isArray(parsed.collapsedBlueprintIds)
      ? parsed.collapsedBlueprintIds.filter((id): id is string => typeof id === 'string')
      : [],
    browse: {
      selectedFaction: typeof browse.selectedFaction === 'string' ? browse.selectedFaction : null,
      selectedMissionKey: typeof browse.selectedMissionKey === 'string' ? browse.selectedMissionKey : null,
      searchTerm: typeof browse.searchTerm === 'string' ? browse.searchTerm : '',
      showInactive: browse.showInactive === true,
      showOutOfSeason: browse.showOutOfSeason === true,
      hideCompleted: browse.hideCompleted === true,
      guildHallOnly: browse.guildHallOnly === true,
      showAllMissions: browse.showAllMissions === true,
      sortMode: browse.sortMode === 'title' ? 'title' : 'rep',
    },
  }
}

export function writeMissionTrackerUiState(
  update: Partial<Omit<MissionTrackerUiState, 'browse'>> & { browse?: Partial<BrowseMissionNavState> }
): void {
  if (typeof localStorage === 'undefined') return

  const current = readMissionTrackerUiState()
  const next: MissionTrackerUiState = {
    topView: update.topView ?? current.topView,
    collapsedBlueprintIds: update.collapsedBlueprintIds ?? current.collapsedBlueprintIds,
    browse: {
      ...current.browse,
      ...update.browse,
    },
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}

export function makeBrowseMissionKey(mission: { entryKey: string }): string {
  return mission.entryKey
}

export function stashBrowseMissionFromReward(reward: {
  contractId?: string | null
  mission: string
  faction: string
  system?: string | null
  region?: string | null
  poolKey?: string | null
  debugName?: string | null
  locality?: { key?: string | null } | null
}): boolean {
  const entry = findBrowseMissionEntry(reward.mission, {
    contractId: reward.contractId,
    faction: reward.faction,
    system: reward.system,
    region: reward.region,
    poolKey: reward.poolKey,
    debugName: reward.debugName,
    localityKey: reward.locality?.key,
  })
  if (!entry) return false

  writeMissionTrackerUiState({
    topView: 'browse',
    browse: {
      selectedFaction: entry.faction,
      selectedMissionKey: makeBrowseMissionKey(entry),
      searchTerm: '',
    },
  })
  return true
}
