/**
 * Guild Hall board contracts (Nyx I mission terminals).
 *
 * Career boards and the personal-contract noticeboard are offered only at
 * Guild Hall terminals and stay hidden in the mobiGlas Contracts app.
 * Mission Tracker still lists the blueprint-reward contracts; this flag
 * marks those rows so the UI can show the Guild Hall icon.
 */

export const GUILD_HALL_TOOLTIP =
  'You can only accept this contract from a mission terminal at a Guild Hall on Nyx I.'

function boardPath(filePath) {
  return String(filePath || '').replace(/\\/g, '/').toLowerCase()
}

/** Personal-contract noticeboard at a Guild Hall. */
export function isGuildHallNoticeBoard(filePath, generator) {
  const path = boardPath(filePath)
  if (path.includes('/personalcontracts/') || path.includes('noticeboard')) return true
  return generator?.defaultAvailability?.missionBoardAvailability === 'Notice'
}

/** Faction career board at a Guild Hall. */
export function isGuildHallCareerBoard(filePath, generator) {
  const path = boardPath(filePath)
  if (path.includes('careerboard')) return true
  return generator?.defaultAvailability?.missionBoardAvailability === 'Career'
}

/** Any Guild Hall terminal board: noticeboard or career board. */
export function isGuildHallBoard(filePath, generator) {
  return isGuildHallNoticeBoard(filePath, generator) || isGuildHallCareerBoard(filePath, generator)
}
