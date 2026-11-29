import cavesData from '../data/game-caves.json'
import onyxData from '../data/game-onyx-facilities.json'
import placeSecurityData from '../data/game-place-security.json'
import { describeJumps, navMap, pathBetween, pointById, type NavMap } from './navSystems'

export interface CaveBody {
  id: string
  name: string
  label: string
  systemId: string
  systemName: string
  navPointId: string
  radiusM: number
  omRadiusM: number
}

/** A spot on a planet or moon surface, in body-local metres. */
export interface SurfacePoint {
  bodyId: string
  x: number
  y: number
  z: number
}

export interface CaveSite extends SurfacePoint {
  id: string
  biome: string
  biomeNum: string
  occupied: boolean
  occNum: string
  size: string
  sizeRest: string[]
}

export interface CavePlace extends SurfacePoint {
  name: string
}

/** Onyx (ASD) facility. Not marked on the in-game map. */
export interface OnyxFacility extends SurfacePoint {
  id: string
  code: string
  name: string
}

type Vec = [number, number, number]

const AXES: { name: string; axis: Vec }[] = [
  { name: 'OM-1', axis: [0, 0, 1] },
  { name: 'OM-2', axis: [0, 0, -1] },
  { name: 'OM-3', axis: [0, 1, 0] },
  { name: 'OM-4', axis: [0, -1, 0] },
  { name: 'OM-5', axis: [1, 0, 0] },
  { name: 'OM-6', axis: [-1, 0, 0] },
]

/** Hostile sites: stop this far out on the line from the orbital marker, then turn. */
export const TRESPASS_HOLD_KM = 15

const caveBodyIds = new Set((cavesData.bodies as CaveBody[]).map((body) => body.id))
export const caveBodies = cavesData.bodies as CaveBody[]
export const caveSites = cavesData.caves as CaveSite[]
export const cavePlaces = cavesData.places as CavePlace[]
export const onyxFacilities = onyxData.facilities as OnyxFacility[]

/** Cave bodies keep their published orbital-marker fits; moons with only Onyx facilities add theirs. */
const allBodies: CaveBody[] = [
  ...caveBodies,
  ...(onyxData.bodies as CaveBody[]).filter((body) => !caveBodyIds.has(body.id)),
]
const allPlaces: CavePlace[] = [
  ...cavePlaces,
  ...(onyxData.places as CavePlace[]).filter((place) => !caveBodyIds.has(place.bodyId)),
]

const hostilePlaces = placeSecurityData.hostile as Record<string, { clearance: 'contract' | 'reputation' | null }>

/** How a member clears a hostile site, or null when it is not hostile. */
export function placeHostility(name: string): { clearance: 'contract' | 'reputation' | null } | null {
  return hostilePlaces[name] ?? null
}

const bodyById = new Map(allBodies.map((body) => [body.id, body]))
const placesByBody = new Map<string, CavePlace[]>()
for (const place of allPlaces) {
  const list = placesByBody.get(place.bodyId)
  if (list) list.push(place)
  else placesByBody.set(place.bodyId, [place])
}

export function caveBody(id: string): CaveBody | null {
  return bodyById.get(id) ?? null
}

const caveIndex = new Map<string, number>()
{
  const groups = new Map<string, CaveSite[]>()
  for (const cave of caveSites) {
    const key = `${cave.bodyId}\0${cave.biome}`
    const list = groups.get(key)
    if (list) list.push(cave)
    else groups.set(key, [cave])
  }
  for (const list of groups.values()) {
    list.sort((a, b) => a.id.localeCompare(b.id))
    list.forEach((cave, index) => caveIndex.set(cave.id, index + 1))
  }
}

function biomeLabel(biome: string): string {
  if (!biome) return 'Unknown'
  return biome.charAt(0).toUpperCase() + biome.slice(1)
}

/** Stable catalog name: "Stanton 1b Sand Cave 023". The number is that body's count of this kind. */
export function caveDisplayName(cave: CaveSite): string {
  const where = bodyById.get(cave.bodyId)?.label ?? cave.bodyId
  const number = String(caveIndex.get(cave.id) ?? 0).padStart(3, '0')
  return `${where} ${biomeLabel(cave.biome)} Cave ${number}`
}

export function caveTags(cave: CaveSite): string[] {
  const size = [cave.size, ...cave.sizeRest].join('x')
  const tags = [
    `${cave.biome} - ${cave.biomeNum}`,
    `${cave.occupied ? 'occupied' : 'unoccupied'} - ${cave.occNum}`,
    `size ${size}`,
  ]
  if (cave.id.endsWith('_fauna')) tags.push('fauna')
  return tags
}

function vecOf(point: { x: number; y: number; z: number }): Vec {
  return [point.x, point.y, point.z]
}

function distanceM(a: Vec, b: Vec): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

function unit(v: Vec): Vec {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

/**
 * Initial great-circle bearing. In-game north is the body's +Z pole (OM-1).
 * Checked in game: from Security Post Kota, Onyx Facility S2A3 lies on about 320°.
 */
export function compassHeading(from: Vec, to: Vec): number {
  const ar = Math.hypot(from[0], from[1], from[2])
  const br = Math.hypot(to[0], to[1], to[2])
  const lat1 = Math.asin(from[2] / ar)
  const lon1 = Math.atan2(from[1], from[0])
  const lat2 = Math.asin(to[2] / br)
  const lon2 = Math.atan2(to[1], to[0])
  const dlon = lon2 - lon1
  const y = Math.sin(dlon) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dlon)
  return (Math.atan2(y, x) * 180) / Math.PI
}

export function heading360(degrees: number): number {
  return (degrees + 360) % 360
}

/** Heading you are flying when you reach `to` along the great circle from `from`. */
export function arrivalHeading(from: Vec, to: Vec): number {
  return heading360(compassHeading(to, from) + 180)
}

export function headingCardinal(degrees: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return names[Math.round(heading360(degrees) / 45) % 8]
}

export function formatKm(km: number): string {
  const digits = km < 100 ? 1 : 0
  return `${km.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits })} km`
}

export interface CaveMarker {
  name: string
  km: number
}

export interface CaveOmDescent {
  marker: string
  heading: number
  arrivalHeading: number
  /** Surface distance from the point under the marker to the site. */
  approxKm: number
  /** Flight from the marker down to the surface, then across to the site. */
  flyKm: number
}

/** Surface travel at or under this stays a short run from a marked location. */
export const CAVE_SHORT_SURFACE_KM = 100

/** Hostile anchor: quantum from `marker` toward the place and stop `holdKm` short. */
export interface CaveHold {
  marker: string
  holdKm: number
  clearance: 'contract' | 'reputation' | null
  /** Height of the stop point above the surface. */
  altitudeKm: number
  heading: number
  arrivalHeading: number
  /** Degrees below the horizon from the stop point to the site. */
  pitchDown: number
  /** Surface distance from under the stop point to the site. */
  groundKm: number
  /** Straight-line flight from the stop point to the site. */
  flyKm: number
}

export interface CaveApproach {
  name: string
  km: number
  /** Surface distance from this location to the site. */
  surfaceKm: number
  heading: number
  backHeading: number
  arrivalHeading: number
  /** Set when the location fires on visitors; route from the stop point instead. */
  hold: CaveHold | null
}

export type CaveListTone = 'short' | 'long' | 'om'

export interface CaveSurfaceRoute {
  markers: CaveMarker[]
  place: CaveApproach | null
  /** True when the orbital-marker flight is shorter than the best named location, or there is none. */
  useOmDescent: boolean
  omDescent: CaveOmDescent
}

function surfaceArcKm(from: Vec, to: Vec, radiusM: number): number {
  const fromLen = Math.hypot(from[0], from[1], from[2])
  const toLen = Math.hypot(to[0], to[1], to[2])
  if (fromLen === 0 || toLen === 0 || radiusM <= 0) return distanceM(from, to) / 1000
  const dot = (from[0] * to[0] + from[1] * to[1] + from[2] * to[2]) / (fromLen * toLen)
  const clamped = Math.min(1, Math.max(-1, dot))
  return (Math.acos(clamped) * radiusM) / 1000
}

/** True when the straight line a→b stays above the surface (quantum cannot pass through the body). */
function clearsSurface(a: Vec, b: Vec, radiusM: number): boolean {
  const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const len2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]
  if (len2 === 0) return true
  const t = Math.min(1, Math.max(0, -(a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / len2))
  const closest: Vec = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]
  return Math.hypot(closest[0], closest[1], closest[2]) >= radiusM * 0.999
}

function holdFor(
  body: CaveBody,
  place: Vec,
  target: Vec,
  clearance: CaveHold['clearance']
): CaveHold {
  const holdM = TRESPASS_HOLD_KM * 1000
  const options = AXES.map(({ name, axis }) => {
    const beacon: Vec = [axis[0] * body.omRadiusM, axis[1] * body.omRadiusM, axis[2] * body.omRadiusM]
    const toward = unit([beacon[0] - place[0], beacon[1] - place[1], beacon[2] - place[2]])
    const stop: Vec = [place[0] + toward[0] * holdM, place[1] + toward[1] * holdM, place[2] + toward[2] * holdM]
    return {
      name,
      stop,
      clear: clearsSurface(beacon, place, body.radiusM),
      groundKm: surfaceArcKm(stop, target, body.radiusM),
      beaconKm: distanceM(beacon, place) / 1000,
    }
  })
  const clear = options.filter((option) => option.clear)
  const pick = clear.length
    ? clear.sort((a, b) => a.groundKm - b.groundKm)[0]
    : options.sort((a, b) => a.beaconKm - b.beaconKm)[0]
  const stop = clear.length
    ? pick.stop
    : (() => {
        const up = unit(place)
        return [place[0] + up[0] * holdM, place[1] + up[1] * holdM, place[2] + up[2] * holdM] as Vec
      })()
  const altitudeKm = Math.max(0, (Math.hypot(stop[0], stop[1], stop[2]) - body.radiusM) / 1000)
  const groundKm = surfaceArcKm(stop, target, body.radiusM)
  return {
    marker: pick.name,
    holdKm: TRESPASS_HOLD_KM,
    clearance,
    altitudeKm,
    heading: heading360(compassHeading(stop, target)),
    arrivalHeading: arrivalHeading(stop, target),
    pitchDown: groundKm > 0 ? (Math.atan2(altitudeKm, groundKm) * 180) / Math.PI : 90,
    groundKm,
    flyKm: distanceM(stop, target) / 1000,
  }
}

/** Flight distance the member actually covers from this location to the site. */
function approachFlyKm(place: CaveApproach): number {
  return place.hold ? place.hold.flyKm : place.km
}

export function surfaceRoute(site: SurfacePoint): CaveSurfaceRoute {
  const body = bodyById.get(site.bodyId)
  const here = vecOf(site)
  const radius = body?.omRadiusM ?? 0
  const ranked = AXES.map(({ name, axis }) => {
    const beacon: Vec = [axis[0] * radius, axis[1] * radius, axis[2] * radius]
    return { name, axis, km: distanceM(here, beacon) / 1000 }
  }).sort((a, b) => a.km - b.km)
  const nearest = ranked[0]
  const surfaceRadius = body?.radiusM ?? 0
  const surfacePoint: Vec = [
    nearest.axis[0] * surfaceRadius,
    nearest.axis[1] * surfaceRadius,
    nearest.axis[2] * surfaceRadius,
  ]
  const approxKm = surfaceArcKm(surfacePoint, here, surfaceRadius)
  const descentKm = Math.max(0, (radius - surfaceRadius) / 1000)
  const omDescent: CaveOmDescent = {
    marker: nearest.name,
    heading: heading360(compassHeading(surfacePoint, here)),
    arrivalHeading: arrivalHeading(surfacePoint, here),
    approxKm,
    flyKm: descentKm + approxKm,
  }
  const markers = ranked.slice(0, 3).map(({ name, km }) => ({ name, km }))

  let place: CaveApproach | null = null
  for (const candidate of placesByBody.get(site.bodyId) ?? []) {
    const from = vecOf(candidate)
    const hostility = placeHostility(candidate.name)
    const option: CaveApproach = {
      name: candidate.name,
      km: distanceM(from, here) / 1000,
      surfaceKm: surfaceArcKm(from, here, surfaceRadius),
      heading: heading360(compassHeading(from, here)),
      backHeading: heading360(compassHeading(here, from)),
      arrivalHeading: arrivalHeading(from, here),
      hold: hostility && body ? holdFor(body, from, here, hostility.clearance) : null,
    }
    if (!place || approachFlyKm(option) < approachFlyKm(place)) place = option
  }
  const useOmDescent = place == null || approachFlyKm(place) >= omDescent.flyKm
  return { markers, place, useOmDescent, omDescent }
}

export function caveListTone(route: CaveSurfaceRoute): CaveListTone {
  if (route.useOmDescent || !route.place) return 'om'
  const km = route.place.hold ? route.place.hold.groundKm : route.place.surfaceKm
  return km > CAVE_SHORT_SURFACE_KM ? 'long' : 'short'
}

export function caveListNote(route: CaveSurfaceRoute, what = 'The cave'): string {
  const tone = caveListTone(route)
  if (tone === 'om') {
    return `Red. Fly down from ${route.omDescent.marker}. ${what} is about ${formatKm(route.omDescent.approxKm)} across the surface from there.`
  }
  const place = route.place
  if (!place) return 'Red. Fly down from an orbital marker.'
  if (place.hold) {
    const lead = tone === 'long' ? 'Yellow' : 'Green'
    return `${lead}. Stop ${place.hold.holdKm} km short of ${place.name} (hostile), then about ${formatKm(place.hold.groundKm)} across the surface.`
  }
  if (tone === 'long') {
    return `Yellow. Surface travel from ${place.name} is over 100 km, about ${formatKm(place.surfaceKm)}.`
  }
  return `Green. A short surface run from ${place.name}, about ${formatKm(place.surfaceKm)}.`
}

export interface CaveSmartRoute {
  reachable: boolean
  jumps: string[]
  alreadyThere: boolean
  bodyName: string
  surface: CaveSurfaceRoute
}

export function smartCaveRoute(startId: string | null, site: SurfacePoint, nav: NavMap = navMap): CaveSmartRoute {
  const body = bodyById.get(site.bodyId)
  const bodyName = body?.name ?? site.bodyId
  const surface = surfaceRoute(site)
  if (!body) return { reachable: false, jumps: [], alreadyThere: false, bodyName, surface }
  const start = pointById(nav, startId)
  if (!start) return { reachable: false, jumps: [], alreadyThere: false, bodyName, surface }
  if (start.id === body.navPointId) {
    return { reachable: true, jumps: [], alreadyThere: true, bodyName, surface }
  }
  const path = pathBetween(nav, start.id, body.navPointId)
  return {
    reachable: path.reachable,
    jumps: describeJumps(path.hops),
    alreadyThere: false,
    bodyName,
    surface,
  }
}
