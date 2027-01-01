import { WIKELO_FACTION_NAME } from '../routes/wikelo'
import { findBrowseMissionEntry } from './blueprintMissionRewards'
import { makeBrowseMissionKey, writeMissionTrackerUiState } from './missionTrackerUiState'

/**
 * Point Browse Missions at a trade before navigating to Mission Tracker.
 * Lands on the Wikelo Emporium faction when the trade has no contract of its own.
 */
export function stashWikeloMission(tradeTitle: string): void {
  const entry = findBrowseMissionEntry(tradeTitle, { faction: WIKELO_FACTION_NAME })
  writeMissionTrackerUiState({
    topView: 'browse',
    browse: {
      selectedFaction: WIKELO_FACTION_NAME,
      selectedMissionKey: entry ? makeBrowseMissionKey(entry) : null,
      searchTerm: '',
    },
  })
}
