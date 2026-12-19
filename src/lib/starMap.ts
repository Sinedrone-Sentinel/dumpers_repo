export type StarMapKind =
  | 'star'
  | 'planet'
  | 'moon'
  | 'belt'
  | 'station'
  | 'transit'
  | 'landing'
  | 'jump_point'
  | 'wikelo'
  | 'comm_array'
  | 'executive_hangar'
  | 'supervisor'
  | 'olp'
  | 'pa_station'
  | 'qv'
  | 'outlaw'
  | 'rab'
  | 'rmb'
  | 'cluster'

export interface StarMapMarker {
  id: string
  systemId: string
  name: string
  aliases: string[]
  kind: StarMapKind
  description: string | null
  x: number
  y: number
  z: number
  radiusM: number | null
  innerRadiusM: number | null
  outerRadiusM: number | null
  toSystem: string | null
  toMarkerName: string | null
  toMarkerId?: string | null
  notes: string[]
  parentName: string | null
  /** Starmap amenities at this place (Clinic, Hangar (L), Refinery, …). */
  amenities?: string[]
  /** Places on this body that are not on the map, each with its own amenities. */
  services?: { place: string; amenities: string[] }[]
  jurisdiction?: string
  /** Surface conditions from the planet or moon container. */
  environment?: StarMapEnvironment
  /** Harvestables and hand mineables the game lists as caves only. */
  caveOnly?: string[]
}

export interface StarMapEnvironment {
  gravityG?: number
  dayHours?: number
  temperatureC?: number
  pressureBar?: number
  humidityPct?: number
  atmosphere?: { gas: string; symbol: string | null; percent: number }[]
}

export interface StarMapSystem {
  id: string
  name: string
  description: string | null
  markers: StarMapMarker[]
}

export interface StarMapSystemSummary {
  id: string
  name: string
  description: string | null
  overview: { x: number; y: number; z: number }
}

export interface StarMapLink {
  from: string
  to: string
  depart: string
  arrive: string | null
  arriveName: string | null
}

export interface StarMapIndex {
  version: number
  systems: StarMapSystemSummary[]
  links: StarMapLink[]
}

export type StarMapSystems = Record<string, StarMapSystem>

export const ORB_KINDS: ReadonlySet<StarMapKind> = new Set(['star', 'planet', 'moon'])

export const STAR_MAP_KIND_LABELS: Record<StarMapKind, string> = {
  star: 'Star',
  planet: 'Planet',
  moon: 'Moon',
  belt: 'Asteroid Belt',
  station: 'Station',
  transit: 'Transit Point',
  landing: 'Landing Zone',
  jump_point: 'Jump Point',
  wikelo: 'Wikelo Station',
  comm_array: 'Comm Array',
  executive_hangar: 'Executive Hangar',
  supervisor: 'Supervisor Station',
  olp: 'Orbital Laser Platform',
  pa_station: "People's Alliance Station",
  qv: 'QV Station',
  outlaw: 'Outlaw Station',
  rab: 'Resource Asteroid Base',
  rmb: 'Resource Mining Base',
  cluster: 'Asteroid Cluster',
}

export const STAR_MAP_COLORS = {
  star: '#f59e5b',
  starCore: '#ffe4a8',
  planet: '#3b82f6',
  planetCore: '#93c5fd',
  moon: '#7dd3fc',
  moonCore: '#e0f2fe',
  orbit: 'rgba(148, 163, 184, 0.2)',
  belt: 'rgba(168, 184, 156, 0.06)',
  beltLabel: 'rgba(198, 206, 188, 0.8)',
  route: '#facc15',
  routeDim: 'rgba(250, 204, 21, 0.35)',
  shopping: '#4ade80',
  blink: '#facc15',
} as const

export const STAR_MAP_ICON_COLORS: Record<StarMapKind, string> = {
  star: STAR_MAP_COLORS.star,
  planet: STAR_MAP_COLORS.planet,
  moon: STAR_MAP_COLORS.moon,
  belt: '#4ade80',
  station: '#a78bfa',
  transit: '#67e8f9',
  landing: '#f0c674',
  jump_point: '#ef4444',
  wikelo: '#fbbf24',
  comm_array: '#67e8f9',
  executive_hangar: '#f472b6',
  supervisor: '#2dd4bf',
  olp: '#a3e635',
  pa_station: '#4ade80',
  qv: '#93c5fd',
  outlaw: '#fca5a5',
  rab: '#fb923c',
  rmb: '#d6a35c',
  cluster: '#f8fafc',
}

/** One row in the map key. QV stations are split so each type can be shown on its own. */
export interface StarMapPoiGroup {
  id: string
  label: string
  iconKind: StarMapKind
  color: string
  /** Off until the member clicks this row. */
  startsHidden: boolean
  /** A place a contract can send you, rather than a station you live at. */
  missionLocation: boolean
}

const QV_MISSION = 'Potential mission location. A contract can send you here.'

function uninitializedText(text: string | null | undefined): boolean {
  return !!text && text.toUpperCase().includes('UNINITIALIZED')
}

/** A marker whose text was never filled in. It stays off the map. */
export function isHiddenStarMapMarker(marker: StarMapMarker): boolean {
  return uninitializedText(marker.name) || uninitializedText(marker.description)
}

/**
 * Key row for an icon marker. Planets, moons, stars and belts are not rows.
 * Uninitialized markers are not rows. QV stations are split by the name members see.
 */
export function starMapPoiGroup(marker: StarMapMarker): StarMapPoiGroup | null {
  if (isHiddenStarMapMarker(marker) || ORB_KINDS.has(marker.kind) || marker.kind === 'belt') return null
  if (marker.kind === 'qv') {
    const name = marker.name
    if (/extraction/i.test(name)) {
      return {
        id: 'qv_extraction',
        label: 'QV Extraction Station',
        iconKind: 'qv',
        color: '#7dd3fc',
        startsHidden: true,
        missionLocation: true,
      }
    }
    if (/rockcracker/i.test(name)) {
      return {
        id: 'qv_rockcracker',
        label: 'Rockcracker Site',
        iconKind: 'qv',
        color: '#38bdf8',
        startsHidden: true,
        missionLocation: true,
      }
    }
    if (/BRK-\d+/i.test(name)) {
      return {
        id: 'qv_breaker_named',
        label: 'QV Breaker Station',
        iconKind: 'qv',
        color: '#c4b5fd',
        startsHidden: false,
        missionLocation: false,
      }
    }
    return {
      id: 'qv_breaker',
      label: 'QV Breaker Station',
      iconKind: 'qv',
      color: '#93c5fd',
      startsHidden: true,
      missionLocation: true,
    }
  }
  return {
    id: marker.kind,
    label: STAR_MAP_KIND_LABELS[marker.kind],
    iconKind: marker.kind,
    color: STAR_MAP_ICON_COLORS[marker.kind],
    startsHidden: false,
    missionLocation: false,
  }
}

/** Whether this marker is drawn. `enabled` holds key rows the member has clicked. */
export function starMapMarkerShown(marker: StarMapMarker, enabled: Readonly<Record<string, boolean>>): boolean {
  if (marker.kind === 'belt' || ORB_KINDS.has(marker.kind)) return !isHiddenStarMapMarker(marker)
  const group = starMapPoiGroup(marker)
  if (!group) return false
  if (Object.prototype.hasOwnProperty.call(enabled, group.id)) return enabled[group.id] === true
  return !group.startsHidden
}

/**
 * System a jump point opens for the member. Stanton's Magnus jump is the live
 * route to Nyx, so it reads as Nyx while the record name stays Magnus.
 * Nyx's Stanton jump still uses the Castra destination id in the game files.
 */
export function starMapJumpDestination(marker: StarMapMarker): string | null {
  if (marker.kind !== 'jump_point') return null
  if (marker.toSystem === 'magnus' || /magnus/i.test(marker.name)) return 'nyx'
  if (marker.systemId === 'nyx' && (marker.toSystem === 'castra' || /castra/i.test(marker.name))) return 'stanton'
  return marker.toSystem
}

/** Name drawn on the map. Jump points use the destination only. */
export function starMapMarkerLabel(marker: StarMapMarker): string {
  const dest = starMapJumpDestination(marker)
  if (!dest) return marker.name
  return `${dest.charAt(0).toUpperCase()}${dest.slice(1)} Jump Point`
}

export function starMapMarkerReadout(marker: StarMapMarker): { subtitle: string; mission: string | null; description: string | null } {
  const group = starMapPoiGroup(marker)
  let description = marker.description?.trim() || null
  if (description && uninitializedText(description)) description = null
  const dest = starMapJumpDestination(marker)
  if (dest && marker.toSystem && dest !== marker.toSystem) {
    const from = marker.systemId.charAt(0).toUpperCase() + marker.systemId.slice(1)
    const to = dest.charAt(0).toUpperCase() + dest.slice(1)
    description = `This jump point connects ${from} to ${to}.`
  }
  return {
    subtitle: group?.label ?? STAR_MAP_KIND_LABELS[marker.kind],
    mission: group?.missionLocation ? QV_MISSION : null,
    description,
  }
}

/** Legend order. QV types sit together. */
export const STAR_MAP_POI_ORDER = [
  'jump_point',
  'station',
  'transit',
  'landing',
  'wikelo',
  'comm_array',
  'executive_hangar',
  'supervisor',
  'olp',
  'pa_station',
  'qv_extraction',
  'qv_breaker',
  'qv_breaker_named',
  'qv_rockcracker',
  'outlaw',
  'rab',
  'rmb',
  'cluster',
]

/** Icon draw order when two icons compete for the same spot (lower wins). */
const ICON_PRIORITY: Partial<Record<StarMapKind, number>> = {
  jump_point: 0,
  wikelo: 1,
  executive_hangar: 1,
  supervisor: 2,
  landing: 2,
  station: 3,
  transit: 3,
  pa_station: 3,
  outlaw: 4,
  rab: 5,
  rmb: 5,
  qv: 6,
  olp: 7,
  cluster: 7,
  comm_array: 8,
}

// ── Blink ──────────────────────────────────────────────────────────────────

export const BLINK_FADE_IN_MS = 500
export const BLINK_FADE_OUT_MS = 750
export const BLINK_CYCLE_MS = BLINK_FADE_IN_MS + BLINK_FADE_OUT_MS

/** 0→1 over the fade-in, then 1→0 over the fade-out, repeating. */
export function blinkAlpha(timeMs: number): number {
  const phase = ((timeMs % BLINK_CYCLE_MS) + BLINK_CYCLE_MS) % BLINK_CYCLE_MS
  if (phase < BLINK_FADE_IN_MS) return phase / BLINK_FADE_IN_MS
  return 1 - (phase - BLINK_FADE_IN_MS) / BLINK_FADE_OUT_MS
}

// ── Display scale ──────────────────────────────────────────────────────────

/** Screen size for stations, jumps, clusters and every other icon. */
export const ICON_PX = 14

/**
 * Every temporary icon sent to the map (shopping, and any later telemetry).
 * Twice a normal icon. The ring and the gold link use this same size.
 */
export const TELEMETRY_ICON_PX = ICON_PX * 2

/** Who sits around which planet or moon, worked out once per system. */
interface BodyLayout {
  byName: Map<string, StarMapMarker>
  /** Body id → closest neighbour that is not riding on it (its first moon orbit for a planet), meters. */
  clearM: Map<string, number>
  /** Station / comm array / other marker id → the body it orbits close in. */
  attachedTo: Map<string, StarMapMarker>
  /** Planet id → its closest and farthest moon, meters. */
  moonSpanM: Map<string, { inner: number; outer: number }>
  /** Planet id → closest marker that is not the planet, its moons, or anything riding on them, meters. */
  neighbourM: Map<string, number>
}

export interface BodyScale {
  /** Pixels per meter of map position. */
  pxPerM: number
  /** Pixels per meter when the whole system fits the view. */
  fitPxPerM: number
  /** Largest planet radius in the system, in meters. */
  maxPlanetRadiusM: number
  /** Display radius of the largest planet at the fit zoom, in pixels. */
  maxPlanetPx: number
  /** Distance from the star to the closest planet, in meters. */
  innerOrbitM: number
  layout: BodyLayout
}

/** A planet never covers more than this share of the gap to its first moon or neighbour. */
/** Markers within this many body radii (and inside the first moon orbit) ride on that body. */
const ATTACH_RADII = 30

const layoutCache = new WeakMap<StarMapSystem, BodyLayout>()

function bodyLayout(system: StarMapSystem): BodyLayout {
  const cached = layoutCache.get(system)
  if (cached) return cached
  const byName = new Map<string, StarMapMarker>()
  const bodies = system.markers.filter((m) => m.kind === 'planet' || m.kind === 'moon')
  for (const m of system.markers) if (ORB_KINDS.has(m.kind)) byName.set(m.name, m)
  const dist = (a: StarMapMarker, b: StarMapMarker) => Math.hypot(a.x - b.x, a.y - b.y)

  const firstMoonM = new Map<string, number>()
  const moonSpanM = new Map<string, { inner: number; outer: number }>()
  for (const moon of bodies) {
    if (moon.kind !== 'moon' || !moon.parentName) continue
    const parent = byName.get(moon.parentName)
    if (!parent) continue
    const d = dist(moon, parent)
    firstMoonM.set(parent.id, Math.min(firstMoonM.get(parent.id) ?? Infinity, d))
    const span = moonSpanM.get(parent.id) ?? { inner: Infinity, outer: 0 }
    moonSpanM.set(parent.id, { inner: Math.min(span.inner, d), outer: Math.max(span.outer, d) })
  }

  const attachedTo = new Map<string, StarMapMarker>()
  for (const m of system.markers) {
    if (ORB_KINDS.has(m.kind) || m.kind === 'belt' || m.kind === 'jump_point') continue
    let best: StarMapMarker | null = null
    let bestD = Infinity
    for (const b of bodies) {
      const d = dist(m, b)
      if (d < bestD) {
        bestD = d
        best = b
      }
    }
    if (!best?.radiusM) continue
    const limit = Math.min(best.radiusM * ATTACH_RADII, (firstMoonM.get(best.id) ?? Infinity) * 0.9)
    if (bestD < limit) attachedTo.set(m.id, best)
  }

  const clearM = new Map<string, number>()
  for (const b of bodies) {
    let clear = firstMoonM.get(b.id) ?? Infinity
    for (const m of system.markers) {
      if (m.id === b.id || m.kind === 'star' || m.kind === 'belt') continue
      if (attachedTo.get(m.id)?.id === b.id) continue
      if (m.kind === 'moon' && m.parentName === b.name) continue
      if (b.kind === 'moon' && m.name === b.parentName) continue
      clear = Math.min(clear, dist(m, b))
    }
    clearM.set(b.id, clear)
  }

  const neighbourM = new Map<string, number>()
  for (const planet of bodies) {
    if (planet.kind !== 'planet' || !moonSpanM.has(planet.id)) continue
    const family = (m: StarMapMarker | undefined): boolean =>
      !!m && (m.id === planet.id || (m.kind === 'moon' && m.parentName === planet.name))
    let near = Infinity
    for (const m of system.markers) {
      if (m.kind === 'star' || m.kind === 'belt' || family(m) || family(attachedTo.get(m.id))) continue
      near = Math.min(near, dist(m, planet))
    }
    neighbourM.set(planet.id, near)
  }

  const layout = { byName, clearM, attachedTo, moonSpanM, neighbourM }
  layoutCache.set(system, layout)
  return layout
}

export function systemBodyScale(
  system: StarMapSystem,
  pxPerM: number,
  fitPxPerM: number = pxPerM,
  maxPlanetPx = 14,
): BodyScale {
  const star = system.markers.find((m) => m.kind === 'star')
  const cx = star?.x ?? 0
  const cy = star?.y ?? 0
  let maxPlanetRadiusM = 0
  let innerOrbitM = Infinity
  for (const m of system.markers) {
    if (m.kind !== 'planet') continue
    maxPlanetRadiusM = Math.max(maxPlanetRadiusM, m.radiusM || 0)
    innerOrbitM = Math.min(innerOrbitM, Math.hypot(m.x - cx, m.y - cy))
  }
  return {
    pxPerM,
    fitPxPerM: fitPxPerM > 0 ? fitPxPerM : pxPerM,
    maxPlanetRadiusM: maxPlanetRadiusM || 1,
    maxPlanetPx,
    innerOrbitM: Number.isFinite(innerOrbitM) ? innerOrbitM : Infinity,
    layout: bodyLayout(system),
  }
}

/** Gas giants read a little larger. Every other planet is the same disc. */
const GAS_GIANT_NAMES = new Set(['Crusader', 'Pyro V', 'Nyx III'])

/** Largest on-screen radius for a planet, as a multiple of the zoomed-out disc. */
const PLANET_CEILING = 3
/** A fully zoomed moon is this many times an icon across. It is never smaller than one icon. */
const MOON_MAX_ICONS = 2
/** Zoomed-out planet diameter, in icon widths. Gas giants use the full width. */
const PLANET_ICON_WIDTHS = 2
/**
 * Bodies stay at their zoomed-out size until the view is this many times the
 * system fit. A neighborhood that still shows a planet's Lagrange points is
 * inside that range, so the discs do not sit at their maximum there.
 */
const BODY_ZOOM_HOLD = 32

function heldZoom(scale: BodyScale): number {
  const zoom = Math.max(1, scale.pxPerM / scale.fitPxPerM)
  return Math.max(1, zoom / BODY_ZOOM_HOLD)
}

function planetFloorPx(marker: StarMapMarker): number {
  const full = (ICON_PX * PLANET_ICON_WIDTHS) / 2
  return full * (GAS_GIANT_NAMES.has(marker.name) ? 1 : 0.9)
}

function planetCeilingPx(marker: StarMapMarker): number {
  return planetFloorPx(marker) * PLANET_CEILING
}

/** Pixels between a planet's disc and its first moon once the moons spread out. */
const MOON_GAP_PX = 12
/** The spread moons stay inside this share of the gap to the planet's nearest neighbour. */
const MOON_SPREAD_SHARE = 0.6

/**
 * Planet radius in pixels. Positions stay true to distance. A planet is not
 * scaled against the other planets in the system — a rocky world stays a disc
 * beside a gas giant. Zooming in only makes it larger, up to the on-screen
 * ceiling. Moons spread around that disc when the gap allows; the disc is
 * never shrunk to make that gap.
 */
function planetPx(marker: StarMapMarker, scale: BodyScale): number {
  // Stay at twice an icon through the wide view, then grow. Further zoom
  // opens space around the disc instead of filling the view.
  return Math.min(planetFloorPx(marker) * Math.pow(heldZoom(scale), 0.65), planetCeilingPx(marker))
}

/**
 * Moon radius before it has to fit around its planet. Every moon is the same
 * disc: one icon across at the system view, four icons across once zoomed in.
 * Real radius does not change it.
 */
function moonWantPx(scale: BodyScale): number {
  const iconR = ICON_PX / 2
  const grow = Math.min(Math.pow(heldZoom(scale), 0.65), MOON_MAX_ICONS)
  return iconR * grow
}

/**
 * Orb radius in pixels. Every system uses this. Rocky planets share one disc.
 * Gas giants share one slightly larger disc. Every moon is the same disc and
 * grows from one icon up to four. The star is larger than any planet but
 * never past half the innermost planet orbit. True pixel size takes over for
 * the star only when the view is zoomed in that far.
 */
export function orbDisplayRadiusPx(marker: StarMapMarker, scale: BodyScale): number {
  const realPx = (marker.radiusM || 0) * scale.pxPerM
  if (marker.kind === 'star') {
    const cap = scale.innerOrbitM * scale.pxPerM * 0.5
    const want = scale.maxPlanetPx * 1.6
    return Math.max(Math.min(want, cap), realPx, 3)
  }
  if (marker.kind === 'moon') return moonWantPx(scale)
  return Math.min(Math.max(planetPx(marker, scale), 10), planetCeilingPx(marker))
}

/** How much a body is drawn larger than true size (1 = true size). */
export function bodyEnlargement(body: StarMapMarker, scale: BodyScale): number {
  if (!body.radiusM) return 1
  return Math.max(orbDisplayRadiusPx(body, scale) / (body.radiusM * scale.pxPerM), 1)
}

/**
 * Pixels per meter for a belt. A star belt uses the map scale. A planet ring
 * uses its planet's drawn scale, so the ring stays outside the enlarged planet.
 */
export function beltPxPerM(belt: StarMapMarker, parent: StarMapMarker | null, scale: BodyScale): number {
  if (!parent?.radiusM) return scale.pxPerM
  return scale.pxPerM * bodyEnlargement(parent, scale)
}

/**
 * How far a planet's moons are pushed out from it (1 = true distance). When the
 * view has room around the planet, the first moon sits just past the disc and
 * the other moons keep their distance ratios. With no room the moons stay put
 * (and hide behind the planet) until the view zooms in further.
 */
export function moonSpread(planet: StarMapMarker, scale: BodyScale): number {
  const span = scale.layout.moonSpanM.get(planet.id)
  if (!span) return 1
  const p = scale.pxPerM
  const moonR = moonWantPx(scale)
  const planetR = orbDisplayRadiusPx(planet, scale)
  const full = (planetR + moonR + MOON_GAP_PX) / (span.inner * p)
  if (full <= 1) return 1
  const room = (scale.layout.neighbourM.get(planet.id) ?? Infinity) * p * MOON_SPREAD_SHARE
  const fit = room / (span.outer * p)
  const spread = Math.min(full, fit)
  // Stay tucked until the closest moon's center can clear the planet disc.
  if (spread <= 1 || span.inner * p * spread <= planetR + 2) return 1
  return spread
}

/** Pixels of clear space between a body disc and an icon parked on its rim. */
const ICON_RIM_GAP_PX = 4

/** Closest point on a ray that sits outside every drawn planet, moon, and star. */
function clearAlongRay(
  origin: { x: number; y: number },
  ux: number,
  uy: number,
  reachM: number,
  scale: BodyScale,
  skipId: string,
): number {
  let t = reachM
  for (let n = 0; n < 8; n++) {
    const x = origin.x + ux * t
    const y = origin.y + uy * t
    let next = t
    for (const other of scale.layout.byName.values()) {
      if (other.kind !== 'planet' && other.kind !== 'moon' && other.kind !== 'star') continue
      if (other.id === skipId) continue
      const at = other.kind === 'moon' ? displayPositionM(other, scale) : { x: other.x, y: other.y }
      const need = (orbDisplayRadiusPx(other, scale) + ICON_PX / 2 + ICON_RIM_GAP_PX) / scale.pxPerM
      if (Math.hypot(x - at.x, y - at.y) >= need) continue
      const wx = origin.x - at.x
      const wy = origin.y - at.y
      const b = wx * ux + wy * uy
      const c = wx * wx + wy * wy - need * need
      const disc = b * b - c
      if (disc < 0) continue
      const exit = -b + Math.sqrt(disc)
      if (exit > next) next = exit
    }
    if (next === t) break
    t = next
  }
  return t
}

/**
 * Keep an icon on its bearing from a body. When a drawn disc covers that
 * bearing, the icon sits just outside the furthest disc on the ray, so a
 * moon growing over a station does not hide it.
 */
function besideBody(
  body: StarMapMarker,
  at: { x: number; y: number },
  dx: number,
  dy: number,
  scale: BodyScale,
): { x: number; y: number } {
  const dist = Math.hypot(dx, dy) || 1
  const need = orbDisplayRadiusPx(body, scale) + ICON_PX / 2 + ICON_RIM_GAP_PX
  const distPx = dist * scale.pxPerM
  const reach = (distPx < need ? need : distPx) / scale.pxPerM
  const t = clearAlongRay(at, dx / dist, dy / dist, reach, scale, body.id)
  return { x: at.x + (dx / dist) * t, y: at.y + (dy / dist) * t }
}

/**
 * Map position to draw a marker at. Moons follow their planet's spread. An
 * icon covered by a drawn planet, moon, or its own nearby body moves out to
 * the rim on its real bearing. Once the true spot is clear, it uses that spot.
 */
export function displayPositionM(marker: StarMapMarker, scale: BodyScale): { x: number; y: number } {
  if (marker.kind === 'planet' || marker.kind === 'star') return { x: marker.x, y: marker.y }
  if (marker.kind === 'moon' && marker.parentName) {
    const parent = scale.layout.byName.get(marker.parentName)
    if (!parent) return { x: marker.x, y: marker.y }
    const s = moonSpread(parent, scale)
    return { x: parent.x + (marker.x - parent.x) * s, y: parent.y + (marker.y - parent.y) * s }
  }
  if (marker.kind === 'moon') return { x: marker.x, y: marker.y }
  const body = scale.layout.attachedTo.get(marker.id)
  if (body) {
    const at = displayPositionM(body, scale)
    return besideBody(body, at, marker.x - body.x, marker.y - body.y, scale)
  }
  const pos = { x: marker.x, y: marker.y }
  for (const other of scale.layout.byName.values()) {
    if (other.kind !== 'planet' && other.kind !== 'moon' && other.kind !== 'star') continue
    const at = other.kind === 'moon' ? displayPositionM(other, scale) : { x: other.x, y: other.y }
    const next = besideBody(other, at, pos.x - at.x, pos.y - at.y, scale)
    if (next.x !== pos.x || next.y !== pos.y) return next
  }
  return pos
}

// ── 2D camera ──────────────────────────────────────────────────────────────

/** Map point at the view centre (meters, y up) and zoom. */
export interface StarMapCamera {
  cx: number
  cy: number
  pxPerM: number
}

/**
 * Camera after a box zoom. The middle of the rectangle becomes the middle of
 * the view, and the zoom fits the whole rectangle on screen.
 */
/** A single stop frames its planet's moons. A route frames the line between its stops. */
const FOCUS_MOON_PAD = 1.45
const FOCUS_ISOLATED_SHARE = 160

function nearestPlanet(system: StarMapSystem, marker: StarMapMarker): StarMapMarker | null {
  const planets = system.markers.filter((m) => m.kind === 'planet')
  if (marker.kind === 'planet') return marker
  if (marker.kind === 'moon' && marker.parentName) {
    return planets.find((p) => p.name === marker.parentName) ?? null
  }
  let best: StarMapMarker | null = null
  let bestD = Infinity
  for (const planet of planets) {
    const d = Math.hypot(marker.x - planet.x, marker.y - planet.y)
    if (d < bestD) {
      bestD = d
      best = planet
    }
  }
  return best
}

function singleFocusHalfM(system: StarMapSystem, marker: StarMapMarker, extentM: number): number {
  const home = nearestPlanet(system, marker)
  if (home) {
    let outer = 0
    for (const moon of system.markers) {
      if (moon.kind !== 'moon' || moon.parentName !== home.name) continue
      outer = Math.max(outer, Math.hypot(moon.x - home.x, moon.y - home.y))
    }
    if (outer > 0 && Math.hypot(marker.x - home.x, marker.y - home.y) <= outer * 4) {
      return outer * FOCUS_MOON_PAD
    }
  }
  return Math.max(extentM / FOCUS_ISOLATED_SHARE, 1)
}

/**
 * Half-width, in meters, for the opening view. Several stops use the box
 * around the route so the line fills the screen. One stop zooms in on that
 * place: the planet and its moons when the stop is there, otherwise a
 * neighborhood well inside the system.
 */
export function starMapFocusHalfM(system: StarMapSystem, markers: StarMapMarker[], extentM: number): number {
  if (!markers.length) return extentM || 1
  if (markers.length === 1) return singleFocusHalfM(system, markers[0], extentM)
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const m of markers) {
    const reach = m.kind === 'belt' ? (m.outerRadiusM ?? 0) : 0
    minX = Math.min(minX, m.x - reach)
    maxX = Math.max(maxX, m.x + reach)
    minY = Math.min(minY, m.y - reach)
    maxY = Math.max(maxY, m.y + reach)
  }
  const span = Math.max((maxX - minX) / 2, (maxY - minY) / 2)
  if (span > 1) return span
  return singleFocusHalfM(system, markers[0], extentM)
}

/** Centre of the opening view. One stop uses that stop. A route uses the middle of its box. */
export function starMapFocusCenter(markers: StarMapMarker[], fallback: { x: number; y: number }): { x: number; y: number } {
  if (!markers.length) return fallback
  if (markers.length === 1) return { x: markers[0].x, y: markers[0].y }
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const m of markers) {
    minX = Math.min(minX, m.x)
    maxX = Math.max(maxX, m.x)
    minY = Math.min(minY, m.y)
    maxY = Math.max(maxY, m.y)
  }
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }
}

export function boxZoomCamera(
  cam: StarMapCamera,
  view: { w: number; h: number },
  box: { left: number; top: number; width: number; height: number },
): StarMapCamera {
  const width = Math.max(box.width, 1)
  const height = Math.max(box.height, 1)
  const pxPerM = cam.pxPerM * Math.min(view.w / width, view.h / height)
  const midX = box.left + width / 2
  const midY = box.top + height / 2
  return {
    pxPerM,
    cx: cam.cx + (midX - view.w / 2) / cam.pxPerM,
    cy: cam.cy - (midY - view.h / 2) / cam.pxPerM,
  }
}

// ── Declutter ──────────────────────────────────────────────────────────────

export interface ProjectedMarker {
  marker: StarMapMarker
  sx: number
  sy: number
  /** Orb radius for star/planet/moon; half the icon size otherwise. */
  r: number
}

/**
 * Which markers to draw. Star and planets always show. A moon shows once it
 * clears its planet. An icon shows once it clears every visible orb and every
 * icon already placed. `forced` (highlighted / route) ids always show.
 */
export function declutterMarkers(items: ProjectedMarker[], forced: ReadonlySet<string> = new Set()): Set<string> {
  const visible = new Set<string>()
  const orbs: ProjectedMarker[] = []
  const planetsByName = new Map<string, ProjectedMarker>()

  for (const it of items) {
    if (it.marker.kind === 'star' || it.marker.kind === 'planet') {
      visible.add(it.marker.id)
      orbs.push(it)
      if (it.marker.kind === 'planet') planetsByName.set(it.marker.name, it)
    }
  }
  for (const it of items) {
    if (it.marker.kind !== 'moon') continue
    const parent = it.marker.parentName ? planetsByName.get(it.marker.parentName) : undefined
    const clear = !parent || Math.hypot(it.sx - parent.sx, it.sy - parent.sy) > parent.r + it.r + 2
    if (clear || forced.has(it.marker.id)) {
      visible.add(it.marker.id)
      orbs.push(it)
    }
  }

  const icons = items
    .filter((it) => !ORB_KINDS.has(it.marker.kind) && it.marker.kind !== 'belt')
    .sort((a, b) => {
      const fa = forced.has(a.marker.id) ? 0 : 1
      const fb = forced.has(b.marker.id) ? 0 : 1
      if (fa !== fb) return fa - fb
      return (ICON_PRIORITY[a.marker.kind] ?? 9) - (ICON_PRIORITY[b.marker.kind] ?? 9)
    })
  const placed: ProjectedMarker[] = []
  for (const it of icons) {
    if (forced.has(it.marker.id)) {
      visible.add(it.marker.id)
      placed.push(it)
      continue
    }
    const hitsOrb = orbs.some((o) => Math.hypot(it.sx - o.sx, it.sy - o.sy) < o.r + it.r + 2)
    if (hitsOrb) continue
    const hitsIcon = placed.some((p) => Math.hypot(it.sx - p.sx, it.sy - p.sy) < p.r + it.r + 2)
    if (hitsIcon) continue
    visible.add(it.marker.id)
    placed.push(it)
  }
  for (const it of items) if (it.marker.kind === 'belt') visible.add(it.marker.id)
  return visible
}
