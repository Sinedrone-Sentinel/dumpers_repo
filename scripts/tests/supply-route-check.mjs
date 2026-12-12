/**
 * Supply-route crate splits. A drop-off destroys anything over the mission amount.
 */
import assert from 'node:assert/strict'
import * as esbuild from 'esbuild'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outDir = path.join(root, 'node_modules/.cache/unit-tests')

await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/supplyRoute.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
})

const route = await import(pathToFileURL(path.join(outDir, 'supplyRoute.mjs')).href)

assert.deepEqual(route.parseDeliverCargo('Deliver 7 SCU of Iron'), { name: 'Iron', scu: 7 })
assert.deepEqual(route.parseDeliverCargo('Deliver 0/10 SCU of Pressurized Ice'), { name: 'Pressurized Ice', scu: 10 })
assert.equal(route.parseDeliverCargo('Deliver 0/15 Heart of the Woods'), null)

assert.deepEqual(route.splitExact(7, route.CRATE_SIZES), [4, 2, 1])
assert.deepEqual(route.splitExact(24, route.CRATE_SIZES), [24])
assert.deepEqual(route.splitExact(24, [1, 2, 4, 8, 16, 32]), [16, 8])
assert.deepEqual(route.splitExact(11, route.CRATE_SIZES), [8, 2, 1])
assert.equal(route.splitExact(11, [16, 32]), null)
assert.equal(route.splitExact(3, [4, 8]), null)

const known = (name) => name
const iron = (guid, place, navId) => ({
  missionGuid: guid,
  title: place,
  dropoff: {
    x: 2000, y: 0, z: 0, kind: 'supply', place, cargo: [{ name: 'Iron', scu: 4 }],
  },
})
assert.equal(route.supplyMissionsForRoute([
  iron('a', 'Hickes Research Outpost', 'h'),
  { missionGuid: 'b', title: 'Haul', dropoff: { x: 2000, y: 0, z: 0, kind: 'hauling', place: 'Hickes Research Outpost', text: 'Deliver 8 SCU of Iron' } },
], known), null)
assert.equal(route.supplyMissionsForRoute([
  { ...iron('a', 'Hickes Research Outpost', 'h'), dropoff: { ...iron('a', 'Hickes Research Outpost', 'h').dropoff, requiresPickup: true } },
  iron('b', 'Shubin Processing', 's'),
], known), null)

const km = (from, to) => {
  const grid = {
    start: { a: 5, b: 30, d1: 1, d2: 40 },
    a: { start: 5, b: 20, d1: 12, d2: 8 },
    b: { start: 30, a: 20, d1: 25, d2: 4 },
    d1: { start: 1, a: 12, b: 25, d2: 15 },
    d2: { start: 40, a: 8, b: 4, d1: 15 },
  }
  if (from === to) return 0
  return grid[from]?.[to] ?? 1000
}

const missions = [
  { missionGuid: 'alu', title: 'Aluminum run', place: 'Outpost A', navId: 'd1', lines: [{ name: 'Aluminum', scu: 11 }] },
  { missionGuid: 'bor', title: 'Borase run', place: 'Outpost B', navId: 'd2', lines: [{ name: 'Borase', scu: 24 }] },
]
const terminals = [
  { navId: 'a', name: 'Station A', commodity: 'Aluminum', pricePerScu: 10, boxes: [1, 2, 4, 8, 16] },
  { navId: 'a', name: 'Station A', commodity: 'Borase', pricePerScu: 20, boxes: [1, 2, 4, 8, 16] },
  { navId: 'b', name: 'Station B', commodity: 'Borase', pricePerScu: 5, boxes: [24] },
]

const fewest = route.planSupplyRoute({ missions, mode: 'fewest', startId: 'start', terminals, km })
const boraseBuy = fewest.stops.find((stop) => stop.kind === 'buy' && stop.crates.some((crate) => crate.commodity === 'Borase'))
assert.equal(boraseBuy?.navId, 'a')
assert.deepEqual(boraseBuy.crates.filter((crate) => crate.commodity === 'Borase').map((crate) => crate.size).sort((a, b) => b - a), [16, 8])
const alu = fewest.stops.find((stop) => stop.kind === 'buy')?.crates.filter((crate) => crate.commodity === 'Aluminum').map((crate) => crate.size)
assert.deepEqual(alu, [8, 2, 1])
const boraseDrop = fewest.stops.find((stop) => stop.kind === 'drop' && stop.place === 'Outpost B')
assert.ok(fewest.stops.findIndex((stop) => stop.kind === 'drop' && stop.place === 'Outpost B') > fewest.stops.findIndex((stop) => stop.navId === 'a' && stop.kind === 'buy'))
assert.equal(route.cratePhrase(boraseDrop.crates), '1 × 16 SCU, 1 × 8 SCU Borase')

const cheapest = route.planSupplyRoute({ missions, mode: 'cheapest', startId: 'start', terminals, km })
const cheapBorase = cheapest.stops.find((stop) => stop.kind === 'buy' && stop.navId === 'b')
assert.ok(cheapBorase)
assert.deepEqual(cheapBorase.crates.map((crate) => crate.size), [24])
const firstDrop = cheapest.stops.findIndex((stop) => stop.kind === 'drop')
const lastBuy = cheapest.stops.reduce((at, stop, index) => (stop.kind === 'buy' ? index : at), -1)
assert.ok(lastBuy < firstDrop)

const separate = route.planSupplyRoute({
  missions: [
    { missionGuid: 'one', title: 'One', place: 'Alpha', navId: 'd1', lines: [{ name: 'Iron', scu: 4 }] },
    { missionGuid: 'two', title: 'Two', place: 'Beta', navId: 'd2', lines: [{ name: 'Iron', scu: 4 }] },
  ],
  mode: 'cheapest',
  startId: 'start',
  terminals: [{ navId: 'a', name: 'Station A', commodity: 'Iron', pricePerScu: 3, boxes: [1, 2, 4, 8, 16, 32] }],
  km,
})
const ironCrates = separate.stops.filter((stop) => stop.kind === 'buy').flatMap((stop) => stop.crates)
assert.deepEqual(ironCrates.map((crate) => crate.size), [4, 4])
assert.equal(new Set(ironCrates.map((crate) => crate.missionGuid)).size, 2)

const owned = route.planSupplyRoute({ missions, mode: 'none', startId: 'start', km })
assert.equal(owned.stops.some((stop) => stop.kind === 'buy'), false)
assert.equal(route.cratePhrase(owned.stops.find((stop) => stop.place === 'Outpost A').crates), '1 × 8 SCU, 1 × 2 SCU, 1 × 1 SCU Aluminum')
assert.equal(route.cratePhrase(owned.stops.find((stop) => stop.place === 'Outpost B').crates), '1 × 24 SCU Borase')

console.log('supply route ok')
