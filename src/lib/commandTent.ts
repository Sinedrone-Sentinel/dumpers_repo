/**
 * Command Tent: the frame BP Dumper uploads (see scripts/bp-dumper-go/internal/telemetry/frame.go)
 * and the plain-language wording the page shows for it.
 */

import { shipDisplayName } from './commandTentNames'

export const COMMAND_TENT_STALE_MS = 30_000

export type ShareGroup =
  | 'vitals'
  | 'location'
  | 'ship'
  | 'quantum'
  | 'weapons'
  | 'contract'
  | 'crimestat'
  | 'wallet'
  | 'connection'
  | 'environment'

export interface CommandTentStatus {
  game?: string
  menu_open?: boolean
  life?: string
  locomotion?: string
  seat?: string
  crew_role?: string
  operator_mode?: string
}

export interface CommandTentFrame {
  status?: CommandTentStatus & { game_mode?: string }
  vitals?: {
    health?: number
    oxygen?: number
    hunger?: number
    thirst?: number
    body_temp?: number
    heart_rate?: number
    gravity?: number
    pressure?: number
    intoxication?: number
  }
  environment?: {
    external_temp?: number
    radiation?: number
    breathable?: boolean
  }
  location?: {
    path?: { id?: string; name?: string }[]
    armistice?: boolean
    jurisdiction?: string
  }
  ship?: {
    name?: string
    manufacturer?: string
    hull?: number
    shield?: number
    hydrogen?: number
    quantum_fuel?: number
    class_name?: string
    landed?: boolean
    warnings?: number
    speed?: number
    heading?: number
    altitude?: number
    radar_altitude?: number
    vertical_speed?: number
    atmosphere?: number
    g?: number
    boost?: boolean
    boost_reserves?: number
    gear?: string
    vtol?: string
    doors?: string
    doors_locked?: string
    master_mode?: string
    lights?: boolean
    shield_faces?: number[]
  }
  quantum?: { state?: string; destination?: string; eta_s?: number; distance_km?: number; spool?: number; calibration?: number }
  weapons?: { preset?: string; ready?: number; total?: number; flares?: number; chaff?: number; names?: string[]; turret_night_vision?: boolean }
  contract?: { title?: string; objective?: string; done?: number; total?: number }
  crimestat?: { level?: number }
  wallet?: { auec?: number }
  connection?: {
    ping_ms?: number
    server_fps?: number
    client_fps?: number
    packet_loss?: number
    gpu_ms?: number
    vram_used_mb?: number
    vram_budget_mb?: number
  }
}

export type FieldMap = Record<string, boolean>

export interface CommandTentSharePrefs {
  /** Off: friends and team see No signal, whatever the groups below say. */
  share_enabled: boolean
  share_status: boolean
  share_vitals: boolean
  share_location: boolean
  share_ship: boolean
  share_quantum: boolean
  share_weapons: boolean
  share_contract: boolean
  share_crimestat: boolean
  share_wallet: boolean
  share_connection: boolean
  share_environment: boolean
  share_fields: FieldMap
}

export interface CommandTentViewPrefs {
  view_status: boolean
  view_vitals: boolean
  view_location: boolean
  view_ship: boolean
  view_quantum: boolean
  view_qt_eta: boolean
  view_weapons: boolean
  view_contract: boolean
  view_crimestat: boolean
  view_wallet: boolean
  view_connection: boolean
  view_environment: boolean
  view_fields: FieldMap
}

export const DEFAULT_SHARE_PREFS: CommandTentSharePrefs = {
  share_enabled: true,
  share_status: true,
  share_vitals: true,
  share_location: true,
  share_ship: true,
  share_quantum: true,
  share_weapons: true,
  share_contract: true,
  share_crimestat: true,
  share_wallet: false,
  share_connection: true,
  share_environment: true,
  share_fields: {},
}

export const DEFAULT_VIEW_PREFS: CommandTentViewPrefs = {
  view_status: true,
  view_vitals: true,
  view_location: true,
  view_ship: true,
  view_quantum: true,
  view_qt_eta: true,
  view_weapons: true,
  view_contract: true,
  view_crimestat: true,
  view_wallet: true,
  view_connection: true,
  view_environment: true,
  view_fields: {},
}

export const SHARE_ENABLED_TIP = {
  on: 'Friends and team see your telemetry. Turn off to show as No signal to them. You still see your own.',
  off: 'Hidden. Friends and team see you as No signal. You still see your own. Turn on to share again.',
} as const

export interface FieldInfo {
  key: string
  label: string
}

export interface ShareGroupInfo {
  key: Exclude<keyof CommandTentSharePrefs, 'share_enabled' | 'share_fields'>
  group: string
  label: string
  tooltip: string
  fields: FieldInfo[]
}

export const SHARE_GROUPS: ShareGroupInfo[] = [
  {
    key: 'share_status',
    group: 'status',
    label: 'Status',
    tooltip: 'Paused, on foot, EVA, crew role and operator mode. Live, Downed and Dead always stay.',
    fields: [
      { key: 'status.menu_open', label: 'Paused' },
      { key: 'status.locomotion', label: 'On foot / EVA / Seated' },
      { key: 'status.crew_role', label: 'Pilot / Gunner / Crew' },
      { key: 'status.operator_mode', label: 'Operator mode' },
    ],
  },
  {
    key: 'share_vitals',
    group: 'vitals',
    label: 'Vitals',
    tooltip: 'Health, oxygen, food, water, body temperature and heart rate.',
    fields: [
      { key: 'vitals.health', label: 'Health' },
      { key: 'vitals.oxygen', label: 'Oxygen' },
      { key: 'vitals.hunger', label: 'Food' },
      { key: 'vitals.thirst', label: 'Water' },
      { key: 'vitals.body_temp', label: 'Temp' },
      { key: 'vitals.heart_rate', label: 'Heart' },
      { key: 'vitals.gravity', label: 'G' },
      { key: 'vitals.pressure', label: 'Pressure' },
      { key: 'vitals.intoxication', label: 'Intox' },
    ],
  },
  {
    key: 'share_location',
    group: 'location',
    label: 'Location',
    tooltip: 'System, planet or moon, and place, with armistice.',
    fields: [
      { key: 'location.path', label: 'Place' },
      { key: 'location.armistice', label: 'Armistice' },
    ],
  },
  {
    key: 'share_ship',
    group: 'ship',
    label: 'Ship',
    tooltip: 'Vehicle name, hull, shields, fuel, heading, speed, altitude and boost.',
    fields: [
      { key: 'ship.name', label: 'Name' },
      { key: 'ship.hull', label: 'Hull' },
      { key: 'ship.shield', label: 'Shield' },
      { key: 'ship.hydrogen', label: 'Fuel' },
      { key: 'ship.quantum_fuel', label: 'QT fuel' },
      { key: 'ship.heading', label: 'Heading' },
      { key: 'ship.speed', label: 'Speed' },
      { key: 'ship.altitude', label: 'Altitude' },
      { key: 'ship.g', label: 'G' },
      { key: 'ship.boost', label: 'Boost' },
    ],
  },
  {
    key: 'share_quantum',
    group: 'quantum',
    label: 'Quantum',
    tooltip: 'Quantum drive state, spool, destination and time left.',
    fields: [
      { key: 'quantum.state', label: 'State' },
      { key: 'quantum.destination', label: 'Destination' },
      { key: 'quantum.eta_s', label: 'Time left' },
      { key: 'quantum.spool', label: 'Spool' },
    ],
  },
  {
    key: 'share_weapons',
    group: 'weapons',
    label: 'Weapons',
    tooltip: 'Weapon preset, weapon names, weapons ready, flares and chaff.',
    fields: [
      { key: 'weapons.preset', label: 'Preset' },
      { key: 'weapons.ready', label: 'Ready' },
      { key: 'weapons.total', label: 'Total' },
      { key: 'weapons.flares', label: 'Flares' },
      { key: 'weapons.chaff', label: 'Chaff' },
      { key: 'weapons.names', label: 'Names' },
    ],
  },
  {
    key: 'share_contract',
    group: 'contract',
    label: 'Contract',
    tooltip: 'Your tracked contract and progress.',
    fields: [
      { key: 'contract.title', label: 'Title' },
      { key: 'contract.done', label: 'Done' },
      { key: 'contract.total', label: 'Total' },
    ],
  },
  { key: 'share_crimestat', group: 'crimestat', label: 'CrimeStat', tooltip: 'Your CrimeStat level.', fields: [{ key: 'crimestat.level', label: 'CrimeStat' }] },
  { key: 'share_wallet', group: 'wallet', label: 'Wallet', tooltip: 'Your aUEC balance. Off unless you turn it on.', fields: [{ key: 'wallet.auec', label: 'Balance' }] },
  {
    key: 'share_connection',
    group: 'connection',
    label: 'Connection',
    tooltip: 'Ping, packet loss, and game and server frame rate.',
    fields: [
      { key: 'connection.ping_ms', label: 'Ping' },
      { key: 'connection.server_fps', label: 'Server fps' },
      { key: 'connection.client_fps', label: 'Client fps' },
      { key: 'connection.packet_loss', label: 'Packet loss' },
    ],
  },
  {
    key: 'share_environment',
    group: 'environment',
    label: 'Environment',
    tooltip: 'Outside temperature, radiation and whether the air is breathable.',
    fields: [
      { key: 'environment.external_temp', label: 'Outside' },
      { key: 'environment.radiation', label: 'Radiation' },
      { key: 'environment.breathable', label: 'Air' },
    ],
  },
]

export interface ViewGroupInfo {
  key: Exclude<keyof CommandTentViewPrefs, 'view_fields'>
  group: string
  label: string
  tooltip: string
  fields: FieldInfo[]
}

export const VIEW_GROUPS: ViewGroupInfo[] = [
  {
    key: 'view_status',
    group: 'status',
    label: 'Status',
    tooltip: 'Paused, on foot, EVA, crew role and operator mode on your own status line.',
    fields: SHARE_GROUPS[0].fields,
  },
  { key: 'view_vitals', group: 'vitals', label: 'Vitals', tooltip: 'Health, oxygen, food, water, body temperature and heart rate on your stats bar.', fields: SHARE_GROUPS[1].fields },
  { key: 'view_location', group: 'location', label: 'Location', tooltip: 'System, planet or moon, and place.', fields: [{ key: 'location.path', label: 'Place' }] },
  { key: 'view_ship', group: 'ship', label: 'Ship', tooltip: 'Vehicle name, hull, shields, fuel, heading, speed, altitude and boost.', fields: SHARE_GROUPS[3].fields },
  { key: 'view_quantum', group: 'quantum', label: 'Quantum', tooltip: 'Quantum drive state, spool and destination.', fields: SHARE_GROUPS[4].fields.filter((field) => field.key !== 'quantum.eta_s') },
  { key: 'view_qt_eta', group: 'qt_eta', label: 'QT ETA', tooltip: 'The quantum travel timer on your stats bar, on the same line as the places above you.', fields: [{ key: 'quantum.eta_s', label: 'QT ETA' }] },
  { key: 'view_weapons', group: 'weapons', label: 'Weapons', tooltip: 'Weapon preset, weapon names, weapons ready, flares and chaff.', fields: SHARE_GROUPS[5].fields },
  { key: 'view_contract', group: 'contract', label: 'Contract', tooltip: 'Your tracked contract and progress.', fields: SHARE_GROUPS[6].fields },
  { key: 'view_crimestat', group: 'crimestat', label: 'CrimeStat', tooltip: 'Your CrimeStat level.', fields: SHARE_GROUPS[7].fields },
  { key: 'view_wallet', group: 'wallet', label: 'Wallet', tooltip: 'Your aUEC balance.', fields: SHARE_GROUPS[8].fields },
  { key: 'view_connection', group: 'connection', label: 'Connection', tooltip: 'Ping, packet loss, and game and server frame rate.', fields: SHARE_GROUPS[9].fields },
  { key: 'view_environment', group: 'environment', label: 'Environment', tooltip: 'Outside temperature, radiation and whether the air is breathable.', fields: SHARE_GROUPS[10].fields },
]

export type GroupFill = 'on' | 'off' | 'mixed'

export function fieldOn(fields: FieldMap | undefined, key: string, groupOn: boolean): boolean {
  if (fields && Object.prototype.hasOwnProperty.call(fields, key)) return fields[key] === true
  return groupOn
}

export function groupFill(fields: FieldMap | undefined, groupOn: boolean, keys: FieldInfo[]): GroupFill {
  if (keys.length === 0) return groupOn ? 'on' : 'off'
  const states = keys.map((field) => fieldOn(fields, field.key, groupOn))
  if (states.every(Boolean)) return 'on'
  if (states.every((on) => !on)) return 'off'
  return 'mixed'
}

function pickFields<T extends Record<string, unknown>>(source: T | undefined, fields: FieldMap | undefined, groupOn: boolean, map: Record<string, string>): T | undefined {
  if (!source) return undefined
  const next: Record<string, unknown> = {}
  for (const [from, key] of Object.entries(map)) {
    if (source[from] !== undefined && fieldOn(fields, key, groupOn)) next[from] = source[from]
  }
  return Object.keys(next).length ? (next as T) : undefined
}

/** Drop the groups and fields this member has hidden on their own page. */
export function frameForView(frame: CommandTentFrame | null, view: CommandTentViewPrefs): CommandTentFrame | null {
  if (!frame) return null
  const fields = view.view_fields
  const status = frame.status
    ? {
        game: frame.status.game,
        game_mode: frame.status.game_mode,
        life: frame.status.life,
        menu_open: fieldOn(fields, 'status.menu_open', view.view_status) ? frame.status.menu_open : undefined,
        locomotion: fieldOn(fields, 'status.locomotion', view.view_status) ? frame.status.locomotion : undefined,
        seat: frame.status.seat,
        crew_role: fieldOn(fields, 'status.crew_role', view.view_status) ? frame.status.crew_role : undefined,
        operator_mode: fieldOn(fields, 'status.operator_mode', view.view_status) ? frame.status.operator_mode : undefined,
      }
    : undefined
  const vitals = pickFields(frame.vitals as Record<string, unknown> | undefined, fields, view.view_vitals, {
    health: 'vitals.health',
    oxygen: 'vitals.oxygen',
    hunger: 'vitals.hunger',
    thirst: 'vitals.thirst',
    body_temp: 'vitals.body_temp',
    heart_rate: 'vitals.heart_rate',
    gravity: 'vitals.gravity',
    pressure: 'vitals.pressure',
    intoxication: 'vitals.intoxication',
  }) as CommandTentFrame['vitals']
  const environment = pickFields(frame.environment as Record<string, unknown> | undefined, fields, view.view_environment, {
    external_temp: 'environment.external_temp',
    radiation: 'environment.radiation',
    breathable: 'environment.breathable',
  }) as CommandTentFrame['environment']
  const location = frame.location && fieldOn(fields, 'location.path', view.view_location)
    ? { path: frame.location.path, armistice: fieldOn(fields, 'location.armistice', view.view_location) ? frame.location.armistice : undefined }
    : undefined
  const ship = pickFields(frame.ship as Record<string, unknown> | undefined, fields, view.view_ship, {
    name: 'ship.name',
    class_name: 'ship.name',
    hull: 'ship.hull',
    shield: 'ship.shield',
    hydrogen: 'ship.hydrogen',
    quantum_fuel: 'ship.quantum_fuel',
    heading: 'ship.heading',
    speed: 'ship.speed',
    altitude: 'ship.altitude',
    g: 'ship.g',
    boost: 'ship.boost',
    boost_reserves: 'ship.boost',
  }) as CommandTentFrame['ship']
  const quantum = pickFields(frame.quantum as Record<string, unknown> | undefined, fields, view.view_quantum, {
    state: 'quantum.state',
    destination: 'quantum.destination',
    spool: 'quantum.spool',
    eta_s: 'quantum.eta_s',
  }) as CommandTentFrame['quantum']
  if (quantum && !view.view_qt_eta) delete quantum.eta_s
  const weapons = pickFields(frame.weapons as Record<string, unknown> | undefined, fields, view.view_weapons, {
    preset: 'weapons.preset',
    ready: 'weapons.ready',
    total: 'weapons.total',
    flares: 'weapons.flares',
    chaff: 'weapons.chaff',
    names: 'weapons.names',
  }) as CommandTentFrame['weapons']
  const contract = pickFields(frame.contract as Record<string, unknown> | undefined, fields, view.view_contract, {
    title: 'contract.title',
    done: 'contract.done',
    total: 'contract.total',
  }) as CommandTentFrame['contract']
  const connection = pickFields(frame.connection as Record<string, unknown> | undefined, fields, view.view_connection, {
    ping_ms: 'connection.ping_ms',
    server_fps: 'connection.server_fps',
    client_fps: 'connection.client_fps',
    packet_loss: 'connection.packet_loss',
  }) as CommandTentFrame['connection']
  return {
    status,
    vitals,
    environment,
    location,
    ship,
    quantum,
    weapons,
    contract,
    crimestat: view.view_crimestat ? frame.crimestat : undefined,
    wallet: view.view_wallet ? frame.wallet : undefined,
    connection,
  }
}

export function shareGroupPatch(prefs: CommandTentSharePrefs, group: ShareGroupInfo, on: boolean): Partial<CommandTentSharePrefs> {
  const share_fields = { ...prefs.share_fields }
  for (const field of group.fields) share_fields[field.key] = on
  return { [group.key]: on, share_fields }
}

export function shareFieldPatch(prefs: CommandTentSharePrefs, group: ShareGroupInfo, key: string, on: boolean): Partial<CommandTentSharePrefs> {
  const share_fields = { ...prefs.share_fields }
  for (const field of group.fields) {
    if (share_fields[field.key] == null) share_fields[field.key] = prefs[group.key]
  }
  share_fields[key] = on
  const groupOn = group.fields.some((field) => share_fields[field.key])
  return { [group.key]: groupOn, share_fields }
}

export function viewGroupPatch(view: CommandTentViewPrefs, group: ViewGroupInfo, on: boolean): Partial<CommandTentViewPrefs> {
  const view_fields = { ...view.view_fields }
  for (const field of group.fields) view_fields[field.key] = on
  return { [group.key]: on, view_fields }
}

export function viewFieldPatch(view: CommandTentViewPrefs, group: ViewGroupInfo, key: string, on: boolean): Partial<CommandTentViewPrefs> {
  const view_fields = { ...view.view_fields }
  for (const field of group.fields) {
    if (view_fields[field.key] == null) view_fields[field.key] = view[group.key]
  }
  view_fields[key] = on
  const groupOn = group.fields.some((field) => view_fields[field.key])
  return { [group.key]: groupOn, view_fields }
}

export function parseFrame(raw: unknown): CommandTentFrame | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return raw as CommandTentFrame
}

export type SignalState = 'live' | 'downed' | 'offline'

/** Live while frames arrive, red when downed or dead, "No signal" after 30 seconds without one. */
export function signalState(
  frame: CommandTentFrame | null,
  receivedAt: string | number | null | undefined,
  now: number
): SignalState {
  if (!frame || receivedAt == null) return 'offline'
  const at = typeof receivedAt === 'number' ? receivedAt : Date.parse(receivedAt)
  if (!Number.isFinite(at) || now - at > COMMAND_TENT_STALE_MS) return 'offline'
  const life = shownLife(frame)
  if (life === 'downed' || life === 'dead') return 'downed'
  return 'live'
}

function words(token: string | undefined): string {
  if (!token) return ''
  return token
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

const OPERATOR_LABEL: Record<string, string> = {
  flight: 'Flight',
  combat: 'Combat',
  turret: 'Turret',
  missile: 'Missile Operator',
  scanning: 'Scanning',
  mining: 'Mining',
  quantum_navigation: 'Quantum Navigation',
  refuel: 'Refuel',
  salvage: 'Salvage',
}

/** The large line on a monitor: what this person is doing right now. */
export function statusLine(frame: CommandTentFrame | null): string {
  if (!frame?.status) return 'No signal'
  const s = frame.status
  const life = shownLife(frame)
  if (life === 'dead') return 'Dead'
  if (life === 'downed') return 'Downed'
  if (s.game === 'loading') return 'Loading'
  if (s.game !== 'in_game') return 'In menu'
  if (s.menu_open) return 'Paused'
  if (s.locomotion === 'eva') return 'EVA'
  if (s.locomotion === 'on_foot') return 'On foot'
  const ship = shipDisplayName(frame.ship?.name, frame.ship?.class_name)
  if (s.crew_role === 'pilot') return ship ? `Pilot - ${ship}` : 'Pilot'
  if (s.crew_role === 'gunner') return ship ? `Gunner - ${ship}` : 'Gunner'
  if (s.crew_role === 'crew') return ship ? `Crew - ${ship}` : 'Crew'
  if (s.operator_mode && OPERATOR_LABEL[s.operator_mode]) return OPERATOR_LABEL[s.operator_mode]
  if (s.locomotion === 'seated') return 'Seated'
  return 'In game'
}

export function locationPath(frame: CommandTentFrame | null): string[] {
  return (frame?.location?.path ?? [])
    .map((p) => (p.name ?? '').trim())
    .filter(Boolean)
}

/** System, then planet or moon, then local place. Shown most specific first when space is short. */
export function locationLabel(frame: CommandTentFrame | null): string {
  const path = locationPath(frame)
  return path.length ? path.join(' > ') : ''
}

/**
 * Bottom bar location. The last place is the big line. The places above it sit on a smaller line.
 * With no finer place, the last known place is repeated on both lines.
 */
export function locationLines(frame: CommandTentFrame | null): { above: string; place: string } {
  const path = locationPath(frame)
  if (path.length === 0) return { above: '', place: '' }
  const place = path[path.length - 1]
  const above = path.length <= 2 ? path.join(' > ') : path.slice(0, -1).join(' > ')
  return { above, place }
}

export type GaugeLevel = 'ok' | 'warn' | 'crit'

export interface HeartReading {
  /** normal: the game's rate; weak: downed; flat: dead; unknown: no reading. */
  trace: 'normal' | 'weak' | 'flat' | 'unknown'
  label: string
  level: GaugeLevel
  /** Seconds per beat for the trace animation. */
  beatSeconds: number
}

/**
 * The game keeps reporting a resting heart rate while a player is downed or dead,
 * so the life state decides the reading.
 */
/**
 * Life to show. The game only sends downed and dead as one-off events, and an
 * auto-rescue can skip the respawn event. Health is live every frame, so health
 * back above half means the player is up, whatever the last event said.
 */
export function shownLife(frame: CommandTentFrame | null): string | undefined {
  const life = frame?.status?.life
  const game = frame?.status?.game
  // Downed and Dead only mean something while you are in the world. In the menu the
  // last event can still say downed, and there is no health reading to correct it.
  if (game && game !== 'in_game') return 'alive'
  const health = frame?.vitals?.health
  if ((life === 'downed' || life === 'dead') && health != null && Number.isFinite(health) && health > 50) return 'alive'
  return life
}

export function heartReading(bpm: number | undefined, life: string | undefined): HeartReading {
  if (life === 'dead') return { trace: 'flat', label: '0 bpm', level: 'crit', beatSeconds: 0 }
  if (life === 'downed') return { trace: 'weak', label: 'Weak', level: 'crit', beatSeconds: 2.5 }
  if (bpm == null || !Number.isFinite(bpm) || bpm <= 0) return { trace: 'unknown', label: '-', level: 'ok', beatSeconds: 0 }
  const level: GaugeLevel = bpm >= 170 ? 'crit' : bpm >= 130 ? 'warn' : 'ok'
  return { trace: 'normal', label: `${Math.round(bpm)} bpm`, level, beatSeconds: Math.max(0.3, Math.min(2, 60 / bpm)) }
}

/**
 * Food and water read as percent full, so a low value is a hungry or thirsty player.
 * Confirm the direction in game; flip this one flag if the game reports hunger the other way.
 */
export const HUNGER_THIRST_HIGH_IS_FULL = true

/** Health, oxygen, food and water are percent full; low is bad. */
export function fillLevel(percent: number | undefined): GaugeLevel {
  if (percent == null || !Number.isFinite(percent)) return 'ok'
  if (percent <= 15) return 'crit'
  if (percent <= 35) return 'warn'
  return 'ok'
}

/** Body temperature in Celsius. The game's comfortable band is roughly 35 to 39. */
export function temperatureLevel(celsius: number | undefined): { level: GaugeLevel; cold: boolean } {
  if (celsius == null || !Number.isFinite(celsius)) return { level: 'ok', cold: false }
  if (celsius < 32) return { level: 'crit', cold: true }
  if (celsius < 35) return { level: 'warn', cold: true }
  if (celsius > 41) return { level: 'crit', cold: false }
  if (celsius > 39) return { level: 'warn', cold: false }
  return { level: 'ok', cold: false }
}

export function clampPercent(value: number | undefined): number {
  if (value == null || !Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, value))
}

/** Percent full for the food and water gauges. */
export function fullnessPercent(raw: number | undefined): number | undefined {
  if (raw == null || !Number.isFinite(raw)) return undefined
  return HUNGER_THIRST_HIGH_IS_FULL ? raw : 100 - raw
}

export function formatAuec(value: number | undefined): string {
  if (value == null || !Number.isFinite(value)) return '-'
  return `${Math.round(value).toLocaleString('en-US')} aUEC`
}

export function formatEta(seconds: number | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return ''
  const s = Math.round(seconds)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return `${m}m ${String(s % 60).padStart(2, '0')}s`
}

/** Timer text while aligning or traveling. Empty when there is no live ETA. */
export function qtEtaText(frame: CommandTentFrame | null): string {
  const quantum = frame?.quantum
  if (!quantum || (quantum.state !== 'aligning' && quantum.state !== 'traveling')) return ''
  return formatEta(quantum.eta_s)
}

export function quantumLabel(state: string | undefined): string {
  switch (state) {
    case 'aligning':
      return 'Aligning'
    case 'traveling':
      return 'Traveling'
    case 'cooldown':
      return 'Cooldown'
    case 'idle':
      return 'Ready'
    default:
      return words(state)
  }
}

export type ExposureBanner = 'none' | 'external' | 'external_actions'

/** The warning shown above the member's own telemetry when the game's port is open to the network. */
export function exposureBanner(
  status: { exposure?: string | null; actions_enabled?: string | null } | null | undefined
): ExposureBanner {
  if (!status || status.exposure !== 'external') return 'none'
  return status.actions_enabled === 'true' ? 'external_actions' : 'external'
}

export const EXPOSURE_TEXT = {
  external:
    'Game telemetry is open to your network. In Star Citizen, open Options, Comms, FOIP, VR & Head Tracking and set Local Services Access to Local Only.',
  actions:
    'Devices on your network can also trigger game actions. Turn off Game Telemetry Actions unless you use them.',
} as const
