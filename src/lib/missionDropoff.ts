import cavesData from '../data/game-caves.json'
import onyxData from '../data/game-onyx-facilities.json'
import { navMap, pathBetween, type NavMap } from './navSystems'

export type DropoffKind = 'harvestable' | 'hauling' | 'courier' | 'delivery'

export interface MissionDropoff {
  x: number
  y: number
  z: number
  generator?: string
  kind: DropoffKind
  contract?: string
  place?: string
  text?: string
  objectiveId?: string
}

export interface DropoffStop {
  place: string
  bodyName: string | null
  navId: string | null
  /** Metres from the body centre. Breaks ties when two stops share a jump. */
  surfaceM: number | null
  items: { kind: DropoffKind; label: string; missionGuid: string }[]
}

interface PlaceRow {
  bodyId: string
  name: string
  x: number
  y: number
  z: number
}

const KINDS = new Set<DropoffKind>(['harvestable', 'hauling', 'courier', 'delivery'])

const places: PlaceRow[] = [
  ...((cavesData as { places?: PlaceRow[] }).places ?? []),
  ...((onyxData as { places?: PlaceRow[] }).places ?? []),
]

const navByBody = new Map<string, string>()
const bodyNameById = new Map<string, string>()
for (const body of [
  ...((cavesData as { bodies?: { id: string; name?: string; navPointId?: string }[] }).bodies ?? []),
  ...((onyxData as { bodies?: { id: string; name?: string; navPointId?: string }[] }).bodies ?? []),
]) {
  if (body.name && !bodyNameById.has(body.id)) bodyNameById.set(body.id, body.name)
  if (body.navPointId && !navByBody.has(body.id)) navByBody.set(body.id, body.navPointId)
}

export const DROPOFF_KIND_LABEL: Record<DropoffKind, string> = {
  harvestable: 'Harvestable',
  hauling: 'Hauling',
  courier: 'Courier',
  delivery: 'Delivery',
}

export function isDropoffKind(value: string): value is DropoffKind {
  return KINDS.has(value as DropoffKind)
}

/** Interior markers sit a few metres from the origin. Surface outposts are hundreds of kilometres out. */
export function isSurfaceDropoff(dropoff: Pick<MissionDropoff, 'x' | 'y' | 'z'>): boolean {
  return Math.hypot(dropoff.x, dropoff.y, dropoff.z) >= 1000
}

export function dropoffItemLabel(dropoff: Pick<MissionDropoff, 'text' | 'contract' | 'kind'>): string {
  const text = dropoff.text?.trim()
  const delivered = text?.match(/^Deliver\s+(.+?)\s+to\s+/i)
  if (delivered?.[1]) return delivered[1]
  const contract = dropoff.contract ?? ''
  const single = contract.match(/Harvestable_Single_(.+)$/)
  if (single?.[1]) return humanizeToken(single[1])
  const haul = contract.match(/HaulCargo_(?:AToB|MultiToSingle|Multi2ToSingle)_(?:[A-Za-z]+_)?(.+?)(?:_Stanton|_Pyro|_Nyx|_Interstellar|_Cross|$)/)
  if (haul?.[1]) return humanizeToken(haul[1])
  const tail = contract.split('_').filter(Boolean).slice(-2).join(' ')
  return tail ? humanizeToken(tail) : dropoff.kind
}

function humanizeToken(token: string): string {
  return token
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function placeKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function knownPlace(name: string): PlaceRow | null {
  const key = placeKey(name)
  if (!key) return null
  return places.find((place) => placeKey(place.name) === key) ?? null
}

function placeResult(place: PlaceRow): { place: string; navId: string | null; bodyName: string | null; surfaceM: number } {
  return {
    place: place.name,
    navId: navByBody.get(place.bodyId) ?? navIdForPlace(place.name),
    bodyName: bodyNameById.get(place.bodyId) ?? null,
    surfaceM: Math.hypot(place.x, place.y, place.z),
  }
}

function nearestPlace(dropoff: MissionDropoff): PlaceRow | null {
  if (!isSurfaceDropoff(dropoff)) return null
  let best: { place: PlaceRow; dist: number } | null = null
  for (const place of places) {
    const dist = Math.hypot(place.x - dropoff.x, place.y - dropoff.y, place.z - dropoff.z)
    if (dist > 2000) continue
    if (!best || dist < best.dist) best = { place, dist }
  }
  return best?.place ?? null
}

export function resolveDropoffPlace(
  dropoff: MissionDropoff,
): { place: string; navId: string | null; bodyName: string | null; surfaceM: number | null } | null {
  const named = dropoff.place?.trim()
  if (named) {
    const hit = knownPlace(named)
    if (hit) return placeResult(hit)
    const navId = navIdForPlace(named)
    if (navId) return { place: named, navId, bodyName: null, surfaceM: null }
  }
  const near = nearestPlace(dropoff)
  if (near) return placeResult(near)
  if (named) return { place: named, navId: null, bodyName: null, surfaceM: null }
  return null
}

function navIdForPlace(name: string): string | null {
  const key = placeKey(name)
  if (!key) return null
  const point = navMap.points.find((row) => {
    const names = [row.name, ...row.aliases]
    return names.some((label) => label.toLowerCase().replace(/[^a-z0-9]+/g, '') === key)
  })
  return point?.id ?? null
}

export interface RoutedDropoff {
  missionGuid: string
  kind: DropoffKind
  label: string
  place: string
  bodyName: string | null
  navId: string | null
  surfaceM: number | null
}

export function collectRoutedDropoffs(
  rows: { missionGuid: string; dropoff: MissionDropoff | null }[],
): RoutedDropoff[] {
  const out: RoutedDropoff[] = []
  for (const row of rows) {
    if (!row.dropoff || !isDropoffKind(row.dropoff.kind)) continue
    const where = resolveDropoffPlace(row.dropoff)
    if (!where) continue
    out.push({
      missionGuid: row.missionGuid,
      kind: row.dropoff.kind,
      label: dropoffItemLabel(row.dropoff),
      place: where.place,
      bodyName: where.bodyName,
      navId: where.navId,
      surfaceM: where.surfaceM,
    })
  }
  return out
}

export function groupDropoffStops(rows: RoutedDropoff[]): DropoffStop[] {
  const order: string[] = []
  const groups = new Map<string, DropoffStop>()
  for (const row of rows) {
    const key = row.place.toLowerCase()
    let stop = groups.get(key)
    if (!stop) {
      stop = { place: row.place, bodyName: row.bodyName, navId: row.navId, surfaceM: row.surfaceM, items: [] }
      groups.set(key, stop)
      order.push(key)
    }
    stop.items.push({ kind: row.kind, label: row.label, missionGuid: row.missionGuid })
  }
  return order.map((key) => groups.get(key) as DropoffStop)
}

/** Closest to the selected start, not the order the contracts were accepted. */
export function orderDropoffStops(
  stops: DropoffStop[],
  startId: string,
  km: (from: string, to: string) => number = (from, to) => jumpKm(navMap, from, to),
): DropoffStop[] {
  const distance = (stop: DropoffStop) => (stop.navId ? km(startId, stop.navId) : Number.POSITIVE_INFINITY)
  return [...stops].sort((a, b) => {
    const gap = distance(a) - distance(b)
    if (gap !== 0 && Number.isFinite(gap)) return gap
    if (!Number.isFinite(distance(a)) && Number.isFinite(distance(b))) return 1
    if (Number.isFinite(distance(a)) && !Number.isFinite(distance(b))) return -1
    const surface = (a.surfaceM ?? Number.POSITIVE_INFINITY) - (b.surfaceM ?? Number.POSITIVE_INFINITY)
    if (surface !== 0 && Number.isFinite(surface)) return surface
    return a.place.localeCompare(b.place)
  })
}

export function jumpKm(nav: NavMap, from: string, to: string): number {
  const path = pathBetween(nav, from, to)
  return path.reachable ? path.km : Number.POSITIVE_INFINITY
}
