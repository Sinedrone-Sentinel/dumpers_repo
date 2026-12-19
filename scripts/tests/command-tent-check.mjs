/**
 * Command Tent: what a monitor says, when the signal drops, and the exposure warning.
 */
import assert from 'node:assert/strict'
import * as esbuild from 'esbuild'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outDir = path.join(root, 'node_modules/.cache/unit-tests')

await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/commandTent.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
})

const ct = await import(pathToFileURL(path.join(outDir, 'commandTent.mjs')).href)

// Signal light
const now = Date.parse('2026-12-19T12:00:00Z')
const live = { status: { game: 'in_game', life: 'alive' } }
assert.equal(ct.signalState(live, '2026-12-19T11:59:50Z', now), 'live')
assert.equal(ct.signalState(live, '2026-12-19T11:59:20Z', now), 'offline', 'no frame for over 30s is no signal')
assert.equal(ct.signalState(null, '2026-12-19T11:59:59Z', now), 'offline')
assert.equal(ct.signalState(live, null, now), 'offline')
assert.equal(ct.signalState({ status: { life: 'downed' } }, '2026-12-19T11:59:59Z', now), 'downed')
assert.equal(ct.signalState({ status: { life: 'dead' } }, '2026-12-19T11:59:59Z', now), 'downed')

// The big line on a monitor
assert.equal(ct.statusLine(null), 'No signal')
assert.equal(ct.statusLine({ status: { game: 'front_end' } }), 'In menu')
assert.equal(ct.statusLine({ status: { game: 'loading' } }), 'Loading')
assert.equal(ct.statusLine({ status: { game: 'in_game', life: 'downed' } }), 'Downed')
assert.equal(ct.statusLine({ status: { game: 'in_game', menu_open: true } }), 'Paused')
assert.equal(ct.statusLine({ status: { game: 'in_game', locomotion: 'on_foot' } }), 'On foot')
assert.equal(ct.statusLine({ status: { game: 'in_game', locomotion: 'eva' } }), 'EVA')
assert.equal(
  ct.statusLine({ status: { game: 'in_game', locomotion: 'seated', crew_role: 'pilot' }, ship: { name: 'Cutlass Black' } }),
  'Pilot - Cutlass Black'
)
assert.equal(
  ct.statusLine({ status: { game: 'in_game', locomotion: 'seated', crew_role: 'gunner' } }),
  'Gunner'
)

// Location is shown most general first
assert.equal(
  ct.locationLabel({ location: { path: [{ name: 'Stanton' }, { name: 'Crusader' }, { name: ' ' }, { name: 'Seraphim Station' }] } }),
  'Stanton > Crusader > Seraphim Station'
)
assert.equal(ct.locationLabel(null), '')

// Gauges
assert.equal(ct.fillLevel(80), 'ok')
assert.equal(ct.fillLevel(30), 'warn')
assert.equal(ct.fillLevel(10), 'crit')
assert.equal(ct.fillLevel(undefined), 'ok')
assert.deepEqual(ct.temperatureLevel(37), { level: 'ok', cold: false })
assert.deepEqual(ct.temperatureLevel(33), { level: 'warn', cold: true })
assert.deepEqual(ct.temperatureLevel(30), { level: 'crit', cold: true })
assert.deepEqual(ct.temperatureLevel(42), { level: 'crit', cold: false })
assert.equal(ct.clampPercent(140), 100)
assert.equal(ct.clampPercent(-5), 0)
assert.equal(ct.clampPercent(undefined), 0)
assert.equal(ct.fullnessPercent(72), 72)
assert.equal(ct.fullnessPercent(undefined), undefined)

// Numbers
assert.equal(ct.formatAuec(1234567), '1,234,567 aUEC')
assert.equal(ct.formatAuec(undefined), '-')
assert.equal(ct.formatEta(45), '45s')
assert.equal(ct.formatEta(125), '2m 05s')
assert.equal(ct.formatEta(-1), '')
assert.equal(ct.quantumLabel('traveling'), 'Traveling')
assert.equal(ct.quantumLabel('spooling_up'), 'Spooling Up')

// Wallet is off until the member turns it on; everything else starts on
assert.equal(ct.DEFAULT_SHARE_PREFS.share_wallet, false)
const others = Object.entries(ct.DEFAULT_SHARE_PREFS).filter(([key]) => key !== 'share_wallet')
assert.ok(others.every(([, on]) => on === true))
assert.deepEqual(
  ct.SHARE_GROUPS.map((g) => g.key).sort(),
  Object.keys(ct.DEFAULT_SHARE_PREFS).sort(),
  'every share toggle has a label and tooltip'
)

// Parse guard
assert.equal(ct.parseFrame('x'), null)
assert.equal(ct.parseFrame([1]), null)
assert.deepEqual(ct.parseFrame({ status: {} }), { status: {} })

// Network exposure warning
assert.equal(ct.exposureBanner(null), 'none')
assert.equal(ct.exposureBanner({ exposure: 'local', actions_enabled: 'true' }), 'none')
assert.equal(ct.exposureBanner({ exposure: 'external', actions_enabled: 'false' }), 'external')
assert.equal(ct.exposureBanner({ exposure: 'external', actions_enabled: 'true' }), 'external_actions')