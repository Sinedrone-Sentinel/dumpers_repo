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
assert.equal(ct.statusLine({ status: { game: 'front_end', life: 'downed' } }), 'In menu', 'the menu is not Downed')
assert.equal(ct.heartReading(undefined, ct.shownLife({ status: { game: 'front_end', life: 'downed' } })).trace, 'unknown', 'heart is off in the menu')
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
assert.equal(ct.qtEtaText({ quantum: { state: 'traveling', eta_s: 125 } }), '2m 05s')
assert.equal(ct.qtEtaText({ quantum: { state: 'aligning', eta_s: 45 } }), '45s')
assert.equal(ct.qtEtaText({ quantum: { state: 'idle', eta_s: 45 } }), '')
assert.equal(ct.qtEtaText({ quantum: { state: 'traveling' } }), '')
assert.equal(ct.quantumLabel('traveling'), 'Traveling')
assert.equal(ct.quantumLabel('spooling_up'), 'Spooling Up')

// Wallet is off until the member turns it on; everything else starts on
assert.equal(ct.DEFAULT_SHARE_PREFS.share_wallet, false)
const others = Object.entries(ct.DEFAULT_SHARE_PREFS).filter(([key]) => key !== 'share_wallet' && key !== 'share_fields')
assert.ok(others.every(([, on]) => on === true))
assert.equal(ct.DEFAULT_SHARE_PREFS.share_enabled, true, 'sharing starts on')
assert.equal(ct.DEFAULT_SHARE_PREFS.share_environment, true)
assert.ok(Object.entries(ct.DEFAULT_VIEW_PREFS).filter(([key]) => key !== 'view_fields').every(([, on]) => on === true), 'you see every group until you hide one')
assert.equal(ct.frameForView({ status: { life: 'alive' }, ship: { name: 'Cyclone', heading: 90 }, wallet: { auec: 5 } }, { ...ct.DEFAULT_VIEW_PREFS, view_ship: false }).ship, undefined)
assert.equal(ct.frameForView({ status: { life: 'alive' }, wallet: { auec: 5 } }, ct.DEFAULT_VIEW_PREFS).wallet.auec, 5)
assert.deepEqual(
  ct.SHARE_GROUPS.map((g) => g.key).sort(),
  Object.keys(ct.DEFAULT_SHARE_PREFS).filter((k) => k !== 'share_enabled' && k !== 'share_fields').sort(),
  'every share group has a label and tooltip; the master switch sits above them'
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

// Team chain of command (mirrors the checks in migration 234)
await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/commandTentTeam.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
  plugins: [
    {
      name: 'stub-supabase',
      setup(build) {
        build.onResolve({ filter: /\/supabase$/ }, () => ({ path: 'supabase-stub', namespace: 'stub' }))
        build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const supabase = {}', loader: 'js' }))
      },
    },
  ],
})
const tm = await import(pathToFileURL(path.join(outDir, 'commandTentTeam.mjs')).href)

const team = tm.parseTeamState({
  max_members: 20,
  invites_to_me: [],
  team: {
    id: 't',
    commander_id: 'cmd',
    platoons: [
      { id: 'p1', name: 'Alpha', leader_id: 'pl1' },
      { id: 'p2', name: 'Bravo', leader_id: null },
    ],
    squads: [{ id: 's1', platoon_id: 'p1', name: 'Alpha One', leader_id: 'sl1' }],
    members: [
      { user_id: 'cmd', handle: 'Boss' },
      { user_id: 'pl1', handle: 'Lead', platoon_id: 'p1' },
      { user_id: 'sl1', handle: 'Sarge', platoon_id: 'p1', squad_id: 's1' },
      { user_id: 'm1', handle: 'Grunt', platoon_id: 'p1', squad_id: 's1' },
      { user_id: 'loose', handle: 'Loose' },
      { user_id: 'b1', handle: 'Other', platoon_id: 'p2' },
    ],
    invites: [],
  },
}).team

assert.equal(tm.postLabel(tm.postOf(team, 'cmd')), 'Commander')
assert.equal(tm.postLabel(tm.postOf(team, 'pl1')), 'Platoon Leader, Alpha')
assert.equal(tm.postLabel(tm.postOf(team, 'sl1')), 'Squad Leader, Alpha One')
assert.equal(tm.postLabel(tm.postOf(team, 'm1')), 'Alpha One')
assert.equal(tm.postLabel(tm.postOf(team, 'b1')), 'Bravo, unassigned')
assert.equal(tm.postLabel(tm.postOf(team, 'loose')), 'Unassigned')

const cmdOnLoose = tm.teamPermissions(team, 'cmd', 'loose')
assert.ok(cmdOnLoose.assignOptions.some((o) => o.role === 'platoon_leader'), 'Commander can name platoon leaders')
assert.equal(cmdOnLoose.canRemove, true)
assert.equal(cmdOnLoose.canDischarge, false, 'already unassigned at the top')

const plOnGrunt = tm.teamPermissions(team, 'pl1', 'm1')
assert.equal(plOnGrunt.canDischarge, true)
assert.equal(plOnGrunt.canRemove, false, 'only the Commander removes')
assert.ok(plOnGrunt.assignOptions.length > 0)
assert.ok(!plOnGrunt.assignOptions.some((o) => o.role === 'platoon_leader' || o.role === 'unassigned'))
assert.equal(tm.teamPermissions(team, 'pl1', 'b1').assignOptions.length, 0, 'not in their platoon')
assert.equal(tm.teamPermissions(team, 'pl1', 'b1').canDischarge, false)

const slOnGrunt = tm.teamPermissions(team, 'sl1', 'm1')
assert.equal(slOnGrunt.canDischarge, true, 'squad leader discharges their members')
assert.equal(slOnGrunt.assignOptions.length, 0, 'squad leader cannot assign')
assert.equal(tm.teamPermissions(team, 'm1', 'sl1').canDischarge, false)
assert.equal(tm.teamPermissions(team, 'pl1', 'cmd').canDischarge, false, 'no one moves the Commander')

assert.equal(tm.canRenameSquad(team, 'sl1', team.squads[0]), true)
assert.equal(tm.canEditPlatoon(team, 'sl1', team.platoons[0]), false)
assert.equal(tm.relinquishCandidates(team, 'cmd').length, 5)
assert.ok(!tm.relinquishCandidates(team, 'pl1').some((m) => m.userId === 'cmd'))
assert.equal(tm.relinquishCandidates(team, 'm1').length, 0, 'no post to hand over')
assert.deepEqual(
  tm.relinquishCandidates(team, 'pl1').map((m) => m.userId).sort(),
  ['m1', 'sl1'],
  'a platoon leader hands over only to people in their platoon',
)
assert.deepEqual(tm.relinquishCandidates(team, 'sl1').map((m) => m.userId), ['m1'], 'a squad leader only to their squad')

// Relieving is a leadership power, down your own chain
assert.equal(tm.canRelieve(team, 'pl1', 'squad', 's1'), true, 'platoon leader relieves a squad leader in their platoon')
assert.equal(tm.canRelieve(team, 'cmd', 'squad', 's1'), true)
assert.equal(tm.canRelieve(team, 'cmd', 'platoon', 'p1'), true, 'the Commander relieves a platoon leader')
assert.equal(tm.canRelieve(team, 'pl1', 'platoon', 'p1'), false, 'not yourself')
assert.equal(tm.canRelieve(team, 'sl1', 'squad', 's1'), false)
assert.equal(tm.canRelieve(team, 'm1', 'squad', 's1'), false, 'members cannot relieve')
assert.equal(tm.canRelieve(team, 'cmd', 'platoon', 'p2'), false, 'nothing to relieve on a leaderless platoon')
const cmdLeadsS1 = { ...team, squads: team.squads.map((s) => (s.id === 's1' ? { ...s, leaderId: 'cmd' } : s)) }
assert.equal(tm.canRelieve(cmdLeadsS1, 'pl1', 'squad', 's1'), true, 'platoon leader relieves the Commander in their platoon')
assert.equal(tm.canRelieve(cmdLeadsS1, 'sl1', 'squad', 's1'), false, 'a squad leader cannot')
assert.equal(tm.canRelieve(cmdLeadsS1, 'b1', 'squad', 's1'), false, 'another platoon cannot')
assert.equal(tm.holdsLowerPost(team, 'pl1'), true, 'a platoon leader can step down')
assert.equal(tm.holdsLowerPost(team, 'sl1'), true)
assert.equal(tm.holdsLowerPost(team, 'cmd'), false, 'the Commander hands over or disbands')
assert.equal(tm.holdsLowerPost(team, 'm1'), false)
const twoPerson = tm.parseTeamState({
  team: {
    id: 't2',
    commander_id: 'cmd',
    platoons: [{ id: 'p1', name: 'Alpha', leader_id: 'pl1' }],
    squads: [],
    members: [{ user_id: 'cmd' }, { user_id: 'pl1', platoon_id: 'p1' }],
    invites: [],
  },
}).team
assert.equal(tm.relinquishCandidates(twoPerson, 'pl1').length, 0, 'no one to hand to')
assert.equal(tm.holdsLowerPost(twoPerson, 'pl1'), true, 'but they can still step down')

const alphaOneSquad = (t) => t.squads.find((s) => s.id === 's1')

// Command view: top row by post, then drill down
const ids = (level) => level.cards.map((c) => (c.kind === 'member' ? c.userId : `${c.kind}:${c.kind === 'open_platoon' ? c.platoon.id : c.squad.id}`))
assert.deepEqual(ids(tm.topRow(team, 'cmd')), ['cmd', 'pl1', 'open_platoon:p2'], 'Commander: self, platoon leaders, open posts')
assert.deepEqual(tm.topRow(team, 'cmd').unassigned, ['loose'])
assert.equal(tm.topRow(team, 'cmd').cards[1].opens.id, 'p1')
assert.deepEqual(ids(tm.topRow(team, 'pl1')), ['pl1', 'cmd', 'sl1'], 'Platoon leader: self, Commander, own squad leaders')
assert.deepEqual(ids(tm.topRow(team, 'sl1')), ['sl1', 'pl1', 'm1'], 'Squad leader: self, platoon leader, squad')
assert.deepEqual(ids(tm.topRow(team, 'm1')), ['m1', 'sl1'], 'Squad member: self, squad leader, mates')
assert.deepEqual(ids(tm.topRow(team, 'b1')), ['b1'], 'unassigned in a leaderless platoon sees only themselves')
assert.deepEqual(ids(tm.topRow(team, 'loose')), ['loose', 'cmd'])
assert.deepEqual(ids(tm.platoonLevel(team, 'p1')), ['sl1'])
assert.deepEqual(tm.platoonLevel(team, 'p2').unassigned, ['b1'])
assert.deepEqual(ids(tm.squadLevel(team, 's1')), ['m1'])
assert.equal(tm.canOpenUnit(team, 'cmd', 'platoon', 'p1'), true)
assert.equal(tm.canOpenUnit(team, 'pl1', 'platoon', 'p1'), false)
assert.equal(tm.canOpenUnit(team, 'pl1', 'squad', 's1'), true)
assert.equal(tm.canOpenUnit(team, 'sl1', 'squad', 's1'), false)

assert.equal(tm.canDeleteSquad(team, 'pl1', alphaOneSquad(team)), true, 'platoon leader deletes their squads')
assert.equal(tm.canDeleteSquad(team, 'sl1', alphaOneSquad(team)), false)
assert.equal(tm.canDeleteSquad(team, 'cmd', alphaOneSquad(team)), true)

// Maximum scenario: Commander, Platoon Leader and Squad Leader at once
const stacked = {
  ...team,
  platoons: team.platoons.map((p) => (p.id === 'p2' ? { ...p, leaderId: 'cmd' } : p)),
  squads: [{ ...alphaOneSquad(team), leaderId: 'cmd' }],
}
assert.equal(tm.postLabel(tm.postOf(stacked, 'cmd')), 'Commander / Platoon Leader, Bravo / Squad Leader, Alpha One')
const stackedTop = tm.topRow(stacked, 'cmd')
assert.equal(stackedTop.cards.filter((c) => c.kind === 'member' && c.userId === 'cmd').length, 1, 'one card for the Commander')
assert.equal(stackedTop.cards[0].opens?.id, 'p2', 'the Commander card opens the platoon they lead')
assert.equal(tm.platoonLevel(stacked, 'p1').cards[0].userId, 'cmd', 'and they lead a squad inside another platoon')

// Who takes command when the Commander leaves
assert.equal(tm.nextCommander(team)?.userId, 'pl1', 'first platoon leader')
const noPlatoonLeads = { ...team, platoons: team.platoons.map((p) => ({ ...p, leaderId: null })) }
assert.equal(tm.nextCommander(noPlatoonLeads)?.userId, 'sl1', 'then the first squad leader')
const noLeads = { ...noPlatoonLeads, squads: [] }
assert.equal(tm.nextCommander(noLeads)?.userId, 'pl1', 'then whoever joined first')
assert.equal(tm.nextCommander({ ...team, members: [team.members[0]] }), null, 'alone: the team is disbanded')

// Commander and platoon leaders can lead a squad on top of their post
const alphaOne = team.squads[0]
assert.equal(tm.canLeadSquad(team, 'cmd', alphaOne), true)
assert.equal(tm.canLeadSquad(team, 'pl1', alphaOne), true, 'squad in their own platoon')
assert.equal(tm.canLeadSquad(team, 'b1', alphaOne), false)
assert.equal(tm.canLeadSquad(team, 'sl1', alphaOne), false, 'already leads it')
const bravoTeam = { ...team, platoons: team.platoons.map((p) => (p.id === 'p2' ? { ...p, leaderId: 'b1' } : p)) }
assert.equal(tm.canLeadSquad(bravoTeam, 'b1', alphaOne), false, 'not their platoon')

const dual = { ...team, squads: [{ ...alphaOne, leaderId: 'cmd' }] }
assert.equal(tm.postLabel(tm.postOf(dual, 'cmd')), 'Commander / Squad Leader, Alpha One')
assert.equal(tm.postLabel(tm.postOf(dual, 'sl1')), 'Alpha One', 'replaced leader stays as a member')
assert.equal(tm.canStepDownFromSquad(dual, 'cmd', dual.squads[0]), true)
const plDual = { ...team, squads: [{ ...alphaOne, leaderId: 'pl1' }] }
assert.equal(tm.postLabel(tm.postOf(plDual, 'pl1')), 'Platoon Leader, Alpha / Squad Leader, Alpha One')
assert.equal(tm.canStepDownFromSquad(team, 'sl1', alphaOne), false, 'a plain squad leader relinquishes instead')
// Planning (mirrors the checks in migration 240)
await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/commandTentPlan.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
  plugins: [
    {
      name: 'stub-supabase',
      setup(build) {
        build.onResolve({ filter: /\/supabase$/ }, () => ({ path: 'supabase-stub', namespace: 'stub' }))
        build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const supabase = {}', loader: 'js' }))
      },
    },
  ],
})
const tp = await import(pathToFileURL(path.join(outDir, 'commandTentPlan.mjs')).href)

const item = (row) => tp.parsePlanItem(row)
const draftPlan = {
  items: [
    item({ id: 'mis', level: 'mission', title: 'Op' }),
    item({ id: 'd1', parent_id: 'mis', level: 'directive', title: 'Hold the line', assigned_platoon_id: 'p1' }),
    item({ id: 'sd1', parent_id: 'd1', level: 'sub_directive', title: 'Guns', assigned_squad_id: 's1' }),
  ],
  tasks: [],
}
const pub = (plan, ids) => ({ ...plan, items: plan.items.map((i) => (ids.includes(i.id) ? { ...i, publishedAt: 'x' } : i)) })
const sd = (plan) => plan.items.find((i) => i.id === 'sd1')
const d1 = (plan) => plan.items.find((i) => i.id === 'd1')

assert.equal(tp.canEditItem(team, draftPlan, 'cmd', d1(draftPlan)), true, 'the Commander edits everything')
assert.equal(tp.canAddSubDirective(team, 'pl1', d1(draftPlan)), false, 'a draft directive is not the platoon leader\'s yet')
assert.equal(tp.canEditTasks(team, draftPlan, 'sl1', sd(draftPlan)), false)
const dPublished = pub(draftPlan, ['d1'])
assert.equal(tp.canAddSubDirective(team, 'pl1', d1(dPublished)), true)
assert.equal(tp.canEditItem(team, dPublished, 'pl1', sd(dPublished)), true, 'platoon leader owns its sub-directives')
assert.equal(tp.canEditItem(team, dPublished, 'pl1', d1(dPublished)), false, 'but not the directive')
assert.equal(tp.canEditTasks(team, dPublished, 'sl1', sd(dPublished)), false, 'squad leader waits for the sub-directive')
const allPublished = pub(draftPlan, ['d1', 'sd1'])
assert.equal(tp.canEditTasks(team, allPublished, 'sl1', sd(allPublished)), true)
assert.equal(tp.canEditTasks(team, allPublished, 'm1', sd(allPublished)), false, 'members do not plan')
assert.equal(tp.canAddSubDirective(team, 'b1', d1(allPublished)), false, 'another platoon cannot')

assert.deepEqual(tp.assigneeOptions(team, sd(allPublished)).map((m) => m.userId).sort(), ['m1', 'sl1'], 'the squad and its leader')
assert.equal(tp.canMarkItemDone(team, allPublished, 'sl1', sd(allPublished)), true, 'nothing under it yet')
assert.equal(tp.canMarkItemDone(team, allPublished, 'cmd', allPublished.items[0]), false, 'the mission completes on its own')

const task = (row) => tp.parsePlanTask(row)
const withTasks = {
  ...allPublished,
  tasks: [
    task({ id: 't2', plan_item_id: 'sd1', kind: 'manual', text: 'Blow the tanks', assignee_id: 'm1', sort_order: 1, published_at: 'x' }),
    task({ id: 't1', plan_item_id: 'sd1', kind: 'role', role_key: 'gunner', assignee_id: 'm1', sort_order: 0, published_at: 'x', in_role_now: true }),
    task({ id: 't3', plan_item_id: 'sd1', kind: 'manual', text: 'Draft', assignee_id: 'm1', sort_order: 2 }),
  ],
}
assert.equal(tp.canMarkItemDone(team, withTasks, 'sl1', sd(withTasks)), false, 'completes from its tasks')
assert.deepEqual(tp.ordersFor(withTasks, 'm1').map((o) => o.task.id), ['t1', 't2'], 'published only, in plan order')
assert.equal(tp.ordersFor(withTasks, 'm1')[0].subDirective, 'Guns')
assert.equal(tp.taskLabel(withTasks.tasks[1]), 'Gunner (manned turret)')
const manual = withTasks.tasks[0]
assert.equal(tp.canTickTask(team, withTasks, 'm1', manual), true, 'the assignee ticks it off')
assert.equal(tp.canTickTask(team, withTasks, 'b1', manual), false)
const finished = { ...manual, completedAt: 'x' }
assert.equal(tp.canTickTask(team, withTasks, 'm1', finished), false, 'only a leader undoes it')
assert.equal(tp.canTickTask(team, withTasks, 'sl1', finished), true)
assert.equal(tp.canTickTask(team, withTasks, 'm1', withTasks.tasks[1]), false, 'role tasks complete from telemetry')

assert.deepEqual(tp.unitOrdersFor(team, allPublished, 'm1').map((u) => [u.item.id, u.unit]), [['d1', 'Alpha'], ['sd1', 'Alpha One']])
assert.deepEqual(tp.unitOrdersFor(team, allPublished, 'pl1').map((u) => u.item.id), ['d1'], 'a platoon leader sees their directive')
assert.deepEqual(tp.unitOrdersFor(team, allPublished, 'sl1').map((u) => u.item.id), ['d1', 'sd1'], 'a squad leader sees both')
assert.equal(tp.unitOrdersFor(team, dPublished, 'm1').length, 1, 'a draft sub-directive stays off the panel')
assert.equal(tp.unitOrdersFor(team, allPublished, 'b1').length, 0)
assert.deepEqual(tp.progressOf(withTasks, sd(withTasks)), { done: 0, total: 2 }, 'draft tasks are not counted')
assert.deepEqual(tp.progressOf(allPublished, allPublished.items[0]), { done: 0, total: 1 })

assert.equal(tp.canPlan(team, 'sl1'), true)
assert.equal(tp.canPlan(team, 'm1'), false)

// Filling a starting location and aUEC from your own telemetry
await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/telemetryAutofill.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
})
const af = await import(pathToFileURL(path.join(outDir, 'telemetryAutofill.mjs')).href)
const { default: nav } = await import(pathToFileURL(path.join(root, 'src/data/nav-systems.json')).href, { with: { type: 'json' } })
const at = (...names) => ({ location: { path: names.map((name) => ({ name })) } })
assert.equal(af.navStartFromFrame(at('Stanton System', 'Hurston', 'Lorville'), nav.points), 'stanton:lorville', 'the most specific place wins')
assert.equal(af.navStartFromFrame(at('Stanton System', 'Hurston', 'Some Outpost'), nav.points), 'stanton:hurston', 'an unknown place falls back to the planet')
assert.equal(af.navStartFromFrame(at('Nyx System', 'Delamar', 'Levski'), nav.points), 'nyx:levski')
assert.equal(af.navStartFromFrame(at('Nyx System'), nav.points), null, 'open space has no start point')
assert.equal(af.navStartFromFrame(null, nav.points), null)
assert.equal(af.auecFromFrame({ wallet: { auec: 1234.9 } }), 1234)
assert.equal(af.auecFromFrame({ wallet: {} }), null)
assert.equal(af.auecFromFrame(null), null)

// Heart monitor follows the life state, not the game's resting rate
assert.deepEqual(ct.heartReading(60, 'downed'), { trace: 'weak', label: 'Weak', level: 'crit', beatSeconds: 2.5 })
assert.equal(ct.heartReading(60, 'dead').label, '0 bpm')
assert.equal(ct.heartReading(60, 'dead').trace, 'flat')
assert.equal(ct.heartReading(60, 'alive').label, '60 bpm')
assert.equal(ct.heartReading(140, 'alive').level, 'warn')
assert.equal(ct.heartReading(undefined, 'alive').trace, 'unknown')

// Live health wins over a stuck downed or dead event.
assert.equal(ct.shownLife({ status: { life: 'downed' }, vitals: { health: 100 } }), 'alive')
assert.equal(ct.shownLife({ status: { life: 'dead' }, vitals: { health: 80 } }), 'alive')
assert.equal(ct.shownLife({ status: { life: 'downed' }, vitals: { health: 0 } }), 'downed')
assert.equal(ct.statusLine({ status: { game: 'in_game', life: 'downed', locomotion: 'on_foot' }, vitals: { health: 100 } }), 'On foot')
assert.equal(ct.statusLine({ status: { game: 'in_game', life: 'downed' }, vitals: { health: 0 } }), 'Downed')
assert.equal(ct.signalState({ status: { life: 'downed' }, vitals: { health: 100 } }, '2026-12-19T11:59:50Z', now), 'live')
assert.equal(ct.signalState({ status: { game: 'front_end', life: 'downed' } }, '2026-12-19T11:59:50Z', now), 'live')

assert.deepEqual(ct.locationLines({ location: { path: [{ name: 'Nyx System' }, { name: 'Nyx' }, { name: "People's Service Station Lambda" }] } }), { above: 'Nyx System > Nyx', place: "People's Service Station Lambda" })
assert.deepEqual(ct.locationLines({ location: { path: [{ name: 'Stanton' }, { name: 'Hurston' }] } }), { above: 'Stanton > Hurston', place: 'Hurston' })
assert.equal(ct.VIEW_GROUPS.some((g) => g.key === 'view_vitals' || g.key === 'view_environment'), true)
assert.equal(ct.VIEW_GROUPS.some((g) => g.key === 'view_qt_eta'), true)
assert.equal(ct.DEFAULT_VIEW_PREFS.view_qt_eta, true)
assert.equal(ct.frameForView({ vitals: { health: 100, hunger: 40 }, environment: { breathable: true } }, { ...ct.DEFAULT_VIEW_PREFS, view_vitals: false, view_environment: false }).vitals, undefined)
assert.equal(ct.frameForView({ vitals: { health: 100, hunger: 40 } }, { ...ct.DEFAULT_VIEW_PREFS, view_fields: { 'vitals.hunger': false } }).vitals.hunger, undefined)
assert.equal(ct.frameForView({ vitals: { health: 100, hunger: 40 } }, { ...ct.DEFAULT_VIEW_PREFS, view_fields: { 'vitals.hunger': false } }).vitals.health, 100)
assert.equal(ct.groupFill({ 'vitals.hunger': false }, true, ct.SHARE_GROUPS.find((g) => g.key === 'share_vitals').fields), 'mixed')
assert.equal(ct.frameForView({ quantum: { state: 'traveling', eta_s: 12 } }, { ...ct.DEFAULT_VIEW_PREFS, view_fields: { 'quantum.state': false } }).quantum.state, undefined)
