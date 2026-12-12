import { findCommodityByName, getCommodityTradeInfo } from './shopLookup'
import {
  collectRoutedDropoffs,
  jumpKm,
  type MissionDropoff,
} from './missionDropoff'
import { navMap, pointById, resolveShopPlace, type NavMap } from './navSystems'

/** Boxes a freight elevator actually sells. 24 is a real crate. */
export const CRATE_SIZES = [1, 2, 4, 8, 16, 24, 32]

const PICKUP_KINDS = new Set(['hauling', 'courier', 'delivery'])

const deliverCargoRe = /^(?:deliver\s+)?(?:\d+\s*\/\s*)?(\d+)\s+scu\s+of\s+(.+)$/i

export interface SupplyCargo {
  name: string
  scu: number
}

export interface SupplyMission {
  missionGuid: string
  title: string
  place: string
  navId: string | null
  lines: SupplyCargo[]
}

export interface SupplyTerminal {
  navId: string
  name: string
  commodity: string
  pricePerScu: number
  boxes: number[]
}

export interface PlannedCrate {
  missionGuid: string
  missionTitle: string
  commodity: string
  size: number
  place: string
}

export interface PlannedStop {
  kind: 'buy' | 'drop'
  navId: string | null
  place: string
  cost: number | null
  crates: PlannedCrate[]
}

export interface SupplyMissing {
  missionGuid: string
  missionTitle: string
  commodity: string
  scu: number
  place: string
}

export interface SupplyPlan {
  stops: PlannedStop[]
  buySummary: { place: string; cost: number; crates: PlannedCrate[] }[]
  totalCost: number
  missing: SupplyMissing[]
}

export type SupplyMode = 'cheapest' | 'fewest' | 'none'

/** "Deliver 7 SCU of Iron" or "Deliver 0/7 SCU of Iron". Gem counts are not cargo. */
export function parseDeliverCargo(text: string | null | undefined): SupplyCargo | null {
  const body = text?.trim() ?? ''
  const match = deliverCargoRe.exec(body)
  if (!match) return null
  const scu = Number(match[1])
  const name = match[2].trim().replace(/[.\s]+$/, '')
  if (!Number.isInteger(scu) || scu <= 0 || scu > 100000 || !name) return null
  return { name, scu }
}

export function dropoffCargo(dropoff: Pick<MissionDropoff, 'text' | 'cargo'>): SupplyCargo[] {
  const listed = (dropoff.cargo ?? []).filter((row) => row.name.trim() && Number.isInteger(row.scu) && row.scu > 0)
  if (listed.length) return listed.map((row) => ({ name: row.name.trim(), scu: row.scu }))
  const parsed = parseDeliverCargo(dropoff.text)
  return parsed ? [parsed] : []
}

function commodityName(name: string, known: (name: string) => string | null): string | null {
  return known(name)
}

/** Every routed drop-off is SCU cargo with no pickup. Otherwise the jump-order modal stays. */
export function supplyMissionsForRoute(
  rows: { missionGuid: string; title: string; dropoff: MissionDropoff | null }[],
  known: (name: string) => string | null = (name) => findCommodityByName(name)?.name ?? null,
): SupplyMission[] | null {
  const routed = collectRoutedDropoffs(rows)
  if (routed.length < 2) return null
  const byGuid = new Map(rows.map((row) => [row.missionGuid, row]))
  const missions: SupplyMission[] = []
  for (const stop of routed) {
    const row = byGuid.get(stop.missionGuid)
    const dropoff = row?.dropoff
    if (!dropoff || dropoff.requiresPickup || PICKUP_KINDS.has(dropoff.kind)) return null
    const cargo = dropoffCargo(dropoff)
    if (!cargo.length) return null
    const lines: SupplyCargo[] = []
    for (const item of cargo) {
      const name = commodityName(item.name, known)
      if (!name) return null
      lines.push({ name, scu: item.scu })
    }
    missions.push({
      missionGuid: stop.missionGuid,
      title: row?.title?.trim() || stop.place,
      place: stop.place,
      navId: stop.navId,
      lines,
    })
  }
  return missions
}

/**
 * Crates that sum exactly to `scu`, using only sizes the station sells.
 * Fewer crates win. A tie keeps the larger boxes. 24 stays one 24 when that size is sold.
 * Returns null when no mix adds up, including when the only fit would be a larger box.
 */
export function splitExact(scu: number, boxes: number[]): number[] | null {
  if (!Number.isInteger(scu) || scu <= 0 || scu > 4096) return null
  const sizes = [...new Set(boxes.filter((size) => CRATE_SIZES.includes(size) && size > 0))].sort((a, b) => b - a)
  if (!sizes.length) return null
  const best: (number[] | null)[] = Array(scu + 1).fill(null)
  best[0] = []
  for (let have = 0; have <= scu; have++) {
    const soFar = best[have]
    if (!soFar) continue
    for (const size of sizes) {
      const next = have + size
      if (next > scu) continue
      const candidate = [...soFar, size].sort((a, b) => b - a)
      const current = best[next]
      if (!current || preferCrates(candidate, current)) best[next] = candidate
    }
  }
  return best[scu]
}

function preferCrates(candidate: number[], current: number[]): boolean {
  if (candidate.length !== current.length) return candidate.length < current.length
  for (let i = 0; i < candidate.length; i++) {
    if (candidate[i] !== current[i]) return candidate[i] > current[i]
  }
  return false
}

function sameSystem(nav: NavMap, fromId: string, toId: string): boolean {
  if (fromId === toId) return true
  const from = pointById(nav, fromId)
  const to = pointById(nav, toId)
  return !!from && !!to && from.system === to.system
}

function sameCommodity(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

interface AssignedLine {
  missionGuid: string
  missionTitle: string
  place: string
  navId: string | null
  commodity: string
  scu: number
  terminal: SupplyTerminal | null
  sizes: number[]
}

function legalTerminals(line: { commodity: string; scu: number }, terminals: SupplyTerminal[]): { terminal: SupplyTerminal; sizes: number[] }[] {
  const out: { terminal: SupplyTerminal; sizes: number[] }[] = []
  for (const terminal of terminals) {
    if (!sameCommodity(terminal.commodity, line.commodity)) continue
    const sizes = splitExact(line.scu, terminal.boxes)
    if (sizes) out.push({ terminal, sizes })
  }
  return out
}

function assignLines(
  missions: SupplyMission[],
  terminals: SupplyTerminal[],
  mode: 'cheapest' | 'fewest',
  startId: string,
  km: (from: string, to: string) => number,
): { assigned: AssignedLine[]; missing: SupplyMissing[] } {
  const flat: AssignedLine[] = []
  for (const mission of missions) {
    for (const line of mission.lines) {
      flat.push({
        missionGuid: mission.missionGuid,
        missionTitle: mission.title,
        place: mission.place,
        navId: mission.navId,
        commodity: line.name,
        scu: line.scu,
        terminal: null,
        sizes: [],
      })
    }
  }
  const options = flat.map((line) => legalTerminals(line, terminals))
  const order = flat.map((_, index) => index).sort((a, b) => options[a].length - options[b].length)
  const used = new Set<string>()
  const missing: SupplyMissing[] = []
  for (const index of order) {
    const line = flat[index]
    const choices = options[index]
    if (!choices.length) {
      missing.push({
        missionGuid: line.missionGuid,
        missionTitle: line.missionTitle,
        commodity: line.commodity,
        scu: line.scu,
        place: line.place,
      })
      continue
    }
    const ranked = [...choices].sort((a, b) => compareChoice(a, b, line, used, mode, startId, km))
    const pick = ranked[0]
    line.terminal = pick.terminal
    line.sizes = pick.sizes
    used.add(pick.terminal.navId)
  }
  return { assigned: flat, missing }
}

function compareChoice(
  a: { terminal: SupplyTerminal; sizes: number[] },
  b: { terminal: SupplyTerminal; sizes: number[] },
  line: AssignedLine,
  used: Set<string>,
  mode: 'cheapest' | 'fewest',
  startId: string,
  km: (from: string, to: string) => number,
): number {
  const usedRank = (navId: string) => (used.has(navId) ? 0 : 1)
  if (mode === 'cheapest') {
    const price = a.terminal.pricePerScu - b.terminal.pricePerScu
    if (price !== 0) return price
    const shared = usedRank(a.terminal.navId) - usedRank(b.terminal.navId)
    if (shared !== 0) return shared
    return km(startId, a.terminal.navId) - km(startId, b.terminal.navId)
  }
  const shared = usedRank(a.terminal.navId) - usedRank(b.terminal.navId)
  if (shared !== 0) return shared
  const from = line.navId || startId
  const distance = km(from, a.terminal.navId) - km(from, b.terminal.navId)
  if (distance !== 0) return distance
  return a.terminal.pricePerScu - b.terminal.pricePerScu
}

function cratesFor(line: AssignedLine): PlannedCrate[] {
  return line.sizes.map((size) => ({
    missionGuid: line.missionGuid,
    missionTitle: line.missionTitle,
    commodity: line.commodity,
    size,
    place: line.place,
  }))
}

function nearestId<T>(items: T[], from: string | null, idOf: (item: T) => string | null, km: (from: string, to: string) => number): number {
  let best = 0
  let bestKm = Number.POSITIVE_INFINITY
  for (let i = 0; i < items.length; i++) {
    const id = idOf(items[i])
    const distance = !from || !id ? Number.POSITIVE_INFINITY : km(from, id)
    if (distance < bestKm) {
      best = i
      bestKm = distance
    }
  }
  return best
}

function dropStops(lines: AssignedLine[]): PlannedStop[] {
  const groups = new Map<string, PlannedStop>()
  for (const line of lines) {
    const key = line.place.toLowerCase()
    let stop = groups.get(key)
    if (!stop) {
      stop = { kind: 'drop', navId: line.navId, place: line.place, cost: null, crates: [] }
      groups.set(key, stop)
    }
    if (line.sizes.length) stop.crates.push(...cratesFor(line))
  }
  return [...groups.values()]
}

function buyStops(lines: AssignedLine[]): PlannedStop[] {
  const groups = new Map<string, PlannedStop>()
  for (const line of lines) {
    if (!line.terminal || !line.sizes.length) continue
    let stop = groups.get(line.terminal.navId)
    if (!stop) {
      stop = { kind: 'buy', navId: line.terminal.navId, place: line.terminal.name, cost: 0, crates: [] }
      groups.set(line.terminal.navId, stop)
    }
    stop.cost = (stop.cost ?? 0) + line.terminal.pricePerScu * line.scu
    stop.crates.push(...cratesFor(line))
  }
  return [...groups.values()]
}

function orderNearest(stops: PlannedStop[], startId: string, km: (from: string, to: string) => number): PlannedStop[] {
  const remaining = [...stops]
  const ordered: PlannedStop[] = []
  let cursor: string | null = startId
  while (remaining.length) {
    const index = nearestId(remaining, cursor, (stop) => stop.navId, km)
    const [next] = remaining.splice(index, 1)
    ordered.push(next)
    if (next.navId) cursor = next.navId
  }
  return ordered
}

function orderInterleaved(
  buys: PlannedStop[],
  drops: PlannedStop[],
  lines: AssignedLine[],
  startId: string,
  km: (from: string, to: string) => number,
): PlannedStop[] {
  const buyByNav = new Map(buys.map((stop) => [stop.navId, stop]))
  const dropByPlace = new Map(drops.map((stop) => [stop.place.toLowerCase(), stop]))
  const needed = new Map<string, Set<string>>()
  for (const line of lines) {
    const key = line.place.toLowerCase()
    const set = needed.get(key) ?? new Set<string>()
    if (line.terminal) set.add(line.terminal.navId)
    needed.set(key, set)
  }
  const visited = new Set<string>()
  const remainingBuys = new Set(buys.map((stop) => stop.navId).filter((id): id is string => !!id))
  const remainingDrops = new Set(drops.map((stop) => stop.place.toLowerCase()))
  const ordered: PlannedStop[] = []
  let cursor: string | null = startId
  while (remainingBuys.size || remainingDrops.size) {
    const readyDrops = [...remainingDrops].filter((place) => {
      const need = needed.get(place)
      if (!need || need.size === 0) return true
      for (const navId of need) if (!visited.has(navId)) return false
      return true
    })
    const candidates: { kind: 'buy' | 'drop'; id: string }[] = [
      ...[...remainingBuys].map((id) => ({ kind: 'buy' as const, id })),
      ...readyDrops.map((id) => ({ kind: 'drop' as const, id })),
    ]
    if (!candidates.length) {
      const forced = [...remainingDrops][0]
      if (!forced) break
      remainingDrops.delete(forced)
      const stop = dropByPlace.get(forced)
      if (stop) ordered.push(stop)
      continue
    }
    const index = nearestId(
      candidates,
      cursor,
      (item) => (item.kind === 'buy' ? item.id : dropByPlace.get(item.id)?.navId ?? null),
      km,
    )
    const next = candidates[index]
    if (next.kind === 'buy') {
      remainingBuys.delete(next.id)
      visited.add(next.id)
      const stop = buyByNav.get(next.id)
      if (stop) {
        ordered.push(stop)
        cursor = stop.navId
      }
    } else {
      remainingDrops.delete(next.id)
      const stop = dropByPlace.get(next.id)
      if (stop) {
        ordered.push(stop)
        if (stop.navId) cursor = stop.navId
      }
    }
  }
  return ordered
}

function summarizeBuys(stops: PlannedStop[]): SupplyPlan['buySummary'] {
  return stops
    .filter((stop) => stop.kind === 'buy')
    .map((stop) => ({ place: stop.place, cost: stop.cost ?? 0, crates: stop.crates }))
    .sort((a, b) => a.place.localeCompare(b.place))
}

/** Canonical boxes when the member already has the cargo. Largest exact mix. */
function ownedLines(missions: SupplyMission[]): AssignedLine[] {
  return missions.flatMap((mission) =>
    mission.lines.map((line) => ({
      missionGuid: mission.missionGuid,
      missionTitle: mission.title,
      place: mission.place,
      navId: mission.navId,
      commodity: line.name,
      scu: line.scu,
      terminal: null,
      sizes: splitExact(line.scu, CRATE_SIZES) ?? [],
    })),
  )
}

export function planSupplyRoute(input: {
  missions: SupplyMission[]
  mode: SupplyMode
  startId: string
  terminals?: SupplyTerminal[]
  km?: (from: string, to: string) => number
}): SupplyPlan {
  const km = input.km ?? ((from, to) => jumpKm(navMap, from, to))
  if (input.mode === 'none') {
    const lines = ownedLines(input.missions)
    const stops = orderNearest(dropStops(lines), input.startId, km)
    return { stops, buySummary: [], totalCost: 0, missing: [] }
  }
  const terminals = input.terminals ?? terminalsForMissions(input.missions, input.startId, false)
  const { assigned, missing } = assignLines(input.missions, terminals, input.mode, input.startId, km)
  const buys = buyStops(assigned)
  const drops = dropStops(assigned)
  const orderedBuys = orderNearest(buys, input.startId, km)
  const lastBuy = orderedBuys.at(-1)?.navId || input.startId
  const stops = input.mode === 'cheapest'
    ? [...orderedBuys, ...orderNearest(drops, lastBuy, km)]
    : orderInterleaved(buys, drops, assigned, input.startId, km)
  const buySummary = summarizeBuys(buys)
  const totalCost = buySummary.reduce((sum, stop) => sum + stop.cost, 0)
  return { stops, buySummary, totalCost, missing }
}

/** Buy-now calls this with planet-side stations already removed. */
export function terminalsForMissions(
  missions: SupplyMission[],
  startId: string,
  noPlanetSide: boolean,
  nav: NavMap = navMap,
): SupplyTerminal[] {
  const names = new Set<string>()
  for (const mission of missions) {
    for (const line of mission.lines) names.add(line.name)
  }
  const out: SupplyTerminal[] = []
  const seen = new Set<string>()
  for (const name of names) {
    const commodity = findCommodityByName(name)
    if (!commodity) continue
    const info = getCommodityTradeInfo(commodity.id)
    if (!info) continue
    for (const loc of info.buyAt) {
      if (loc.buyPricePerScu == null || loc.buyPricePerScu <= 0) continue
      const navId = resolveShopPlace(loc.terminal, nav)
      if (!navId || !sameSystem(nav, startId, navId)) continue
      const point = pointById(nav, navId)
      if (!point) continue
      if (noPlanetSide && point.surface) continue
      const boxes = loc.boxSizes.filter((size) => CRATE_SIZES.includes(size))
      if (!boxes.length) continue
      const key = `${navId}|${commodity.name}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({
        navId,
        name: point.name,
        commodity: commodity.name,
        pricePerScu: loc.buyPricePerScu,
        boxes,
      })
    }
  }
  return out
}

export function cratePhrase(crates: Pick<PlannedCrate, 'size' | 'commodity'>[]): string {
  const byName = new Map<string, Map<number, number>>()
  for (const crate of crates) {
    const sizes = byName.get(crate.commodity) ?? new Map<number, number>()
    sizes.set(crate.size, (sizes.get(crate.size) ?? 0) + 1)
    byName.set(crate.commodity, sizes)
  }
  return [...byName.entries()].map(([commodity, sizes]) => {
    const parts = [...sizes.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([size, count]) => `${count} × ${size} SCU`)
    return `${parts.join(', ')} ${commodity}`
  }).join('; ')
}

/** Routed rows the supply modal needs, or null when the jump-order modal should open. */
export function routedSupplyMissions(
  rows: { missionGuid: string; title: string; dropoff: MissionDropoff | null }[],
): SupplyMission[] | null {
  return supplyMissionsForRoute(rows)
}
