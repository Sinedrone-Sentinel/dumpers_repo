/**
 * Cave tags, compass heading, and orbital-marker distance.
 * North is the body's +Z pole; the S2A3 bearing from Kota was checked in game.
 */
import assert from 'node:assert/strict'
import * as esbuild from 'esbuild'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outDir = path.join(root, 'node_modules/.cache/unit-tests')

await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/caveNav.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
})

const cave = await import(pathToFileURL(path.join(outDir, 'caveNav.mjs')).href)
const site = cave.caveSites.find((entry) => entry.id === 'RL_Stanton1a_acidic01_unoc_001_size05_002_003')
assert.ok(site, 'Arial cave is in the catalog')
assert.deepEqual(cave.caveTags(site), ['acidic - 01', 'unoccupied - 001', 'size 05x002x003'])
const acidicOnArial = cave.caveSites
  .filter((entry) => entry.bodyId === 'stanton1a' && entry.biome === 'acidic')
  .sort((a, b) => a.id.localeCompare(b.id))
const arialNumber = String(acidicOnArial.findIndex((entry) => entry.id === site.id) + 1).padStart(3, '0')
assert.equal(cave.caveDisplayName(site), `Stanton 1a Acidic Cave ${arialNumber}`)
const names = cave.caveSites.map((entry) => cave.caveDisplayName(entry))
assert.equal(new Set(names).size, names.length, 'every cave name is unique')
assert.match(cave.caveDisplayName(site), /^Stanton 1a Acidic Cave \d{3}$/)

const surface = cave.surfaceRoute(site)
const byName = Object.fromEntries(surface.markers.map((marker) => [marker.name, marker.km]))
assert.ok(Math.abs(byName['OM-1'] - 344.59) < 0.05, `OM-1 ${byName['OM-1']}`)
assert.ok(Math.abs(byName['OM-4'] - 366.93) < 0.05, `OM-4 ${byName['OM-4']}`)
assert.ok(Math.abs(byName['OM-5'] - 586.96) < 0.05, `OM-5 ${byName['OM-5']}`)
assert.equal(surface.place?.name, 'HDMS-Bezdek')
assert.ok(Math.abs(surface.place.km - 1.0) < 0.05)
assert.ok(Math.abs(surface.place.heading - 231.8) < 0.15)
assert.ok(Math.abs(surface.place.backHeading - 51.6) < 0.15)
assert.equal(surface.place.hold?.clearance, 'contract', 'HDMS sites fire without a contract')
assert.equal(surface.place.hold.holdKm, cave.TRESPASS_HOLD_KM)
assert.equal(surface.useOmDescent, false)
assert.ok(surface.place.hold.flyKm < surface.omDescent.flyKm)
assert.equal(cave.caveListTone(surface), 'short')
assert.match(cave.caveListNote(surface), /^Green\. Stop 15 km short of HDMS-Bezdek/)

// Onyx Facility S2A3 on Cellin, checked in game: about 320° from Security Post Kota.
const onyx = JSON.parse(readFileSync(path.join(root, 'src/data/game-onyx-facilities.json'), 'utf8'))
assert.equal(onyx.facilities.length, 126)
assert.equal(onyx.bodies.length, 13)
assert.equal(onyx.facilities.filter((entry) => /Farro Data Center|Lazarus Transport Hub/.test(entry.name)).length, 0)
const phoenix = onyx.facilities.find((entry) => entry.name === 'Lazarus Complex Phoenix-I')
assert.equal(phoenix?.bodyId, 'pyro1')
assert.equal(cave.caveBody(phoenix.bodyId)?.name, 'Pyro I')
assert.ok(cave.surfaceRoute(phoenix).place, 'Phoenix-I routes from a marked place on Pyro I')
assert.ok(onyx.places.some((entry) => entry.bodyId === 'pyro1' && entry.name.startsWith('Lazarus Transport Hub')))
const s2a3 = onyx.facilities.find((entry) => entry.code === 'S2A3')
assert.equal(s2a3?.name, 'Onyx Facility S2A3')
const kota = cave.cavePlaces.find((entry) => entry.name === 'Security Post Kota')
assert.ok(kota)
assert.ok(Math.abs(cave.heading360(cave.compassHeading([kota.x, kota.y, kota.z], [s2a3.x, s2a3.y, s2a3.z])) - 323.9) < 2)
const s2a3Route = cave.surfaceRoute(s2a3)
assert.equal(s2a3Route.place?.name, 'Security Post Kota')
assert.equal(s2a3Route.place.hold?.marker, 'OM-1')
assert.ok(Math.abs(s2a3Route.place.hold.heading - 313) < 2, `hold heading ${s2a3Route.place.hold.heading}`)
assert.ok(Math.abs(s2a3Route.place.hold.groundKm - 40.9) < 1, `hold ground ${s2a3Route.place.hold.groundKm}`)
assert.ok(s2a3Route.place.hold.pitchDown > 0 && s2a3Route.place.hold.pitchDown < 90)
for (const name of ['Onyx Facility S2C1', 'Onyx Facility S4B1']) {
  const facility = onyx.facilities.find((entry) => entry.name === name)
  assert.ok(facility && cave.caveBody(facility.bodyId), `${name} has a body for routing`)
}

const sand004 = cave.caveSites
  .filter((entry) => entry.bodyId === 'stanton1b' && entry.biome === 'sand')
  .sort((a, b) => a.id.localeCompare(b.id))[3]
const sandRoute = cave.surfaceRoute(sand004)
assert.equal(cave.caveListTone(sandRoute), 'long')
assert.match(cave.caveListNote(sandRoute), /^Yellow\. /)
assert.match(cave.caveListNote(sandRoute), /HDMS-Anderson/)
assert.ok(sandRoute.place.surfaceKm > 100)

for (const entry of cave.caveSites) {
  const route = cave.surfaceRoute(entry)
  const placeKm = route.place?.hold ? route.place.hold.flyKm : route.place?.km
  const markerCloser = route.place != null && placeKm < route.omDescent.flyKm
  assert.equal(route.useOmDescent, !markerCloser)
  assert.ok(route.omDescent.flyKm + 0.001 >= route.omDescent.approxKm)
}

const far = cave.caveSites.find((entry) => cave.surfaceRoute(entry).useOmDescent)
assert.ok(far, 'at least one cave is shorter from an orbital marker')
const farRoute = cave.surfaceRoute(far)
assert.ok(farRoute.place == null || (farRoute.place.hold?.flyKm ?? farRoute.place.km) >= farRoute.omDescent.flyKm)
assert.equal(cave.caveListTone(farRoute), 'om')
assert.match(cave.caveListNote(farRoute), /^Red\. /)
assert.match(farRoute.omDescent.marker, /^OM-[1-6]$/)
assert.equal(farRoute.omDescent.marker, farRoute.markers[0].name)
assert.ok(farRoute.omDescent.heading >= 0 && farRoute.omDescent.heading < 360)
assert.ok(farRoute.omDescent.approxKm >= 0)

const body = cave.caveBody('stanton1a')
assert.equal(body?.name, 'Arial')
assert.equal(body?.label, 'Stanton 1a')
assert.ok(cave.caveSites.length > 700)

console.log(`cave nav ok (${cave.caveSites.length} caves)`)
