import missionEventData from '../data/mission-events.json'

/**
 * Event contracts show in Browse Missions while their event runs. Dates are
 * checked against today (UTC), so an event opens and closes without a deploy.
 */
export interface MissionEvent {
  id: string
  label: string
  /** Runs every year, MM-DD to MM-DD. The end can fall in the next year. */
  annual?: { start: string; end: string }
  /** Ran once, with no set return date. */
  lastRun?: { start: string; end: string }
}

const events = new Map<string, MissionEvent>(
  (missionEventData.events as MissionEvent[]).map((event) => [event.id, event])
)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function monthDay(value: string): string {
  const [month, day] = value.slice(-5).split('-').map(Number)
  return `${MONTHS[month - 1]} ${day}`
}

export function getMissionEvent(eventId: string | null | undefined): MissionEvent | null {
  return eventId ? (events.get(eventId) ?? null) : null
}

/** True on any UTC day the event runs, first and last day included. */
export function isMissionEventActive(eventId: string | null | undefined, now: Date = new Date()): boolean {
  const event = getMissionEvent(eventId)
  if (!event) return false
  const today = now.toISOString().slice(0, 10)
  if (event.annual) {
    const { start, end } = event.annual
    const day = today.slice(5)
    return start <= end ? day >= start && day <= end : day >= start || day <= end
  }
  if (event.lastRun) return today >= event.lastRun.start && today <= event.lastRun.end
  return false
}

/** "Dec 10 – Jan 11 each year" or "Ended Mar 17, 2026". */
export function missionEventDates(eventId: string | null | undefined, now: Date = new Date()): string {
  const event = getMissionEvent(eventId)
  if (event?.annual) return `${monthDay(event.annual.start)} – ${monthDay(event.annual.end)} each year`
  if (event?.lastRun) {
    const verb = isMissionEventActive(event.id, now) ? 'Ends' : 'Ended'
    return `${verb} ${monthDay(event.lastRun.end)}, ${event.lastRun.end.slice(0, 4)}`
  }
  return ''
}

/** Not offered in game: Not For Release, or a faction that is switched off. */
export function isMissionUnavailable(mission: { notForRelease?: boolean; inactive?: boolean }): boolean {
  return mission.notForRelease === true || mission.inactive === true
}

/** Tied to an event that is not running today. */
export function isMissionOutOfSeason(mission: { eventId?: string | null }, now: Date = new Date()): boolean {
  return Boolean(mission.eventId) && !isMissionEventActive(mission.eventId, now)
}
