/**
 * Drop-off grouping and nearest-neighbor order.
 */
import assert from 'node:assert/strict'
import * as esbuild from 'esbuild'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outDir = path.join(root, 'node_modules/.cache/unit-tests')

await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/missionDropoff.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
})

const drop = await import(pathToFileURL(path.join(outDir, 'missionDropoff.mjs')).href)

const kaltag = drop.resolveDropoffPlace({
  x: 205267.01,
  y: 6260.75,
  z: -124485.41,
  kind: 'harvestable',
})
assert.equal(kaltag?.place, 'Rayari Kaltag Research Outpost')
const deakins = drop.resolveDropoffPlace({
  x: 231587,
  y: -210279.3,
  z: 13277.5,
  kind: 'harvestable',
  place: 'Rayari',
})
assert.equal(deakins?.place, 'Deakins Research Outpost')
assert.equal(deakins?.bodyName, 'Yela')
assert.equal(drop.resolveDropoffPlace({ x: 37.75, y: -68, z: 0, kind: 'delivery' }), null)
assert.equal(
  drop.dropoffItemLabel({ text: 'Deliver 0/15 Heart of the Woods to Rayari Kaltag Research Outpost', kind: 'harvestable' }),
  '0/15 Heart of the Woods',
)

const stops = drop.groupDropoffStops([
  { missionGuid: 'a', kind: 'harvestable', label: 'Heart of the Woods', place: 'Rayari McGrath Research Outpost', bodyName: 'Clio', navId: 'body-a', surfaceM: 1, x: 0, y: 0, z: 0 },
  { missionGuid: 'b', kind: 'harvestable', label: 'Prota', place: 'Rayari McGrath Research Outpost', bodyName: 'Clio', navId: 'body-a', surfaceM: 1, x: 0, y: 0, z: 0 },
  { missionGuid: 'c', kind: 'hauling', label: '8 SCU of Agricium', place: 'Hickes Research Outpost', bodyName: 'Cellin', navId: 'body-b', surfaceM: 1, x: null, y: null, z: null },
])
assert.equal(stops.length, 2)
assert.equal(stops[0].items.length, 2)

const ordered = drop.orderDropoffStops(stops, 'start', (from, to) => {
  if (from === 'start' && to === 'body-b') return 10
  if (from === 'start' && to === 'body-a') return 40
  if (from === 'body-b' && to === 'body-a') return 5
  return 1000
})
assert.equal(ordered[0].place, 'Hickes Research Outpost')
assert.equal(ordered[1].place, 'Rayari McGrath Research Outpost')
assert.equal(ordered[1].items.length, 2)

const fromAberdeen = drop.orderDropoffStops([
  drop.resolveDropoffPlace({ x: -184632.3, y: -127794.3, z: 84723.9, kind: 'harvestable' }),
  drop.resolveDropoffPlace({ x: -693910, y: -648298.8, z: 316681.4, kind: 'harvestable' }),
  drop.resolveDropoffPlace({ x: 231587, y: -210279.3, z: 13277.5, kind: 'harvestable' }),
  drop.resolveDropoffPlace({ x: -217174.8, y: 215278.4, z: 142842.3, kind: 'harvestable' }),
].map((where) => ({ ...where, items: [] })), 'stanton:aberdeen')
const aberdeenNames = fromAberdeen.map((stop) => stop.place)
assert.equal(aberdeenNames[0], 'Deakins Research Outpost')
assert.ok(aberdeenNames.indexOf('Rayari Anvik Research Outpost') < aberdeenNames.indexOf('Rayari Deltana Research Outpost'))
assert.ok(aberdeenNames.indexOf('Rayari Kaltag Research Outpost') < aberdeenNames.indexOf('Rayari Deltana Research Outpost'))
assert.ok(aberdeenNames.indexOf('Rayari Deltana Research Outpost') < aberdeenNames.indexOf('Rayari Cantwell Research Outpost'))

console.log('dropoff route ok')
