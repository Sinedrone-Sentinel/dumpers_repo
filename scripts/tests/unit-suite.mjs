/**
 * Lightweight unit suite for pure lib helpers (bundled via esbuild).
 * Invoked from scripts/run-tests.mjs — not meant to be run alone without build.
 */
import assert from 'node:assert/strict'
import * as esbuild from 'esbuild'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '../..')
const outDir = path.join(root, 'node_modules/.cache/unit-tests')

const modules = [
  'src/lib/blueprintSeoSlug.ts',
  'src/lib/listingType.ts',
  'src/lib/liveMissionTracker.ts',
  'src/lib/blueprintMissionRewards.ts',
  'src/lib/blueprintTaxonomy.ts',
  'src/lib/blueprintCategoryTags.ts',
  'src/lib/qualityModifiers.ts',
  'src/lib/inAppBrowser.ts',
  'src/lib/oauthReturn.ts',
  'src/lib/friendInvite.ts',
  'src/lib/canonicalizeBlueprintId.ts',
  'src/lib/miningAdvisorCrypto.ts',
  'src/lib/bazaarStockDeduct.ts',
  'src/lib/miningLocationAliases.ts',
  'src/lib/miningLocationNames.ts',
  'src/lib/miningClusterProfiles.ts',
  'src/lib/miningSignatures.ts',
  'supabase/functions/mining-loadout-advisor/gearShopLookup.ts',
  'supabase/functions/mining-loadout-advisor/advisorPrompt.ts',
  'supabase/functions/mining-loadout-advisor/sciFiCrossover.ts',
  'supabase/functions/site-help-bot/helpPrompt.ts',
  'src/lib/aiChatUsage.ts',
  'src/lib/shubinTerminalReply.ts',
  'src/lib/stockCardListing.ts',
  'src/lib/inventoryStock.ts',
  'src/lib/wtbScuRange.ts',
  'src/lib/blueprintEffectiveStats.ts',
  'src/config/dfp.ts',
  'src/config/resourceTypes.ts',
  'src/lib/qualityBands.ts',
  'src/lib/localGuestCache.ts',
  'src/lib/bpWishlistDemand.ts',
  'src/lib/missionDisplay.ts',
  'src/lib/missionAcquisition.ts',
  'src/lib/notepadText.ts',
  'src/lib/miningLoadoutStats.ts',
  'src/lib/shipShopMath.ts',
  'src/lib/shipShopShops.ts',
  'src/lib/blueprintQuality.ts',
  'src/lib/canCraft.ts',
  'src/lib/craftFromStock.ts',
  'src/lib/tickerLinks.ts',
  'src/lib/flightProfile/catalog.ts',
  'src/lib/flightProfile/parseProfile.ts',
  'src/lib/lootBlueprintLookup.ts',
  'src/lib/wikeloTurnInFilter.ts',
  'src/lib/wikeloAcquire.ts',
  'src/config/wikeloItems.ts',
  'src/lib/resourceTrackerUiState.ts',
  'src/lib/missionEvents.ts',
  'src/lib/notificationCategories.ts',
  'src/lib/starMap.ts',
  'src/lib/starMapHighlight.ts',
  'src/lib/starMapLocationInfo.ts',
  'src/components/starMap/starMapPaint.ts',
  'supabase/functions/_shared/blueprintResolver.ts',
]

console.log('Unit tests: bundling modules...')
for (const mod of modules) {
  const name = path.basename(mod, '.ts')
  await esbuild.build({
    entryPoints: [path.join(root, mod)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: path.join(outDir, `${name}.mjs`),
    packages: 'external',
  })
}

const slug = await import(pathToFileURL(path.join(outDir, 'blueprintSeoSlug.mjs')).href)
const listing = await import(pathToFileURL(path.join(outDir, 'listingType.mjs')).href)
const quality = await import(pathToFileURL(path.join(outDir, 'qualityModifiers.mjs')).href)
const iab = await import(pathToFileURL(path.join(outDir, 'inAppBrowser.mjs')).href)
const oauthReturn = await import(pathToFileURL(path.join(outDir, 'oauthReturn.mjs')).href)
const friendInvite = await import(pathToFileURL(path.join(outDir, 'friendInvite.mjs')).href)
const relink = await import(pathToFileURL(path.join(outDir, 'canonicalizeBlueprintId.mjs')).href)
const advisorCrypto = await import(pathToFileURL(path.join(outDir, 'miningAdvisorCrypto.mjs')).href)
const bazaarDeduct = await import(pathToFileURL(path.join(outDir, 'bazaarStockDeduct.mjs')).href)
const miningAliases = await import(pathToFileURL(path.join(outDir, 'miningLocationAliases.mjs')).href)
const miningNames = await import(pathToFileURL(path.join(outDir, 'miningLocationNames.mjs')).href)
const miningChips = await import(pathToFileURL(path.join(outDir, 'miningClusterProfiles.mjs')).href)
const miningSignatures = await import(pathToFileURL(path.join(outDir, 'miningSignatures.mjs')).href)
const gearShop = await import(pathToFileURL(path.join(outDir, 'gearShopLookup.mjs')).href)
const advisorPrompt = await import(pathToFileURL(path.join(outDir, 'advisorPrompt.mjs')).href)
const sciFiCrossover = await import(pathToFileURL(path.join(outDir, 'sciFiCrossover.mjs')).href)
const helpPrompt = await import(pathToFileURL(path.join(outDir, 'helpPrompt.mjs')).href)
const aiUsage = await import(pathToFileURL(path.join(outDir, 'aiChatUsage.mjs')).href)
const shubinTerm = await import(pathToFileURL(path.join(outDir, 'shubinTerminalReply.mjs')).href)
const stockCardListing = await import(pathToFileURL(path.join(outDir, 'stockCardListing.mjs')).href)
const inventoryStock = await import(pathToFileURL(path.join(outDir, 'inventoryStock.mjs')).href)
const wtbScuRange = await import(pathToFileURL(path.join(outDir, 'wtbScuRange.mjs')).href)
const effectiveStats = await import(pathToFileURL(path.join(outDir, 'blueprintEffectiveStats.mjs')).href)

let pass = 0
function check(cond, message) {
  assert.ok(cond, message)
  pass += 1
}

check(slug.slugifyBlueprintLabel('P4-AR Rifle') === 'p4-ar-rifle', 'slugify kebab-case')
check(slug.slugifyBlueprintLabel('') === 'blueprint', 'slugify empty → blueprint')
check(slug.hasBlueprintSeoEntity({ entityClass: 'Foo' }) === true, 'has entityClass')
check(slug.hasBlueprintSeoEntity({ entityClass: null }) === false, 'null entityClass hidden from SEO')
check(
  slug.hasBlueprintSeoEntity({
    entityClass: 'mining_gadget_grin_optimax',
    internalName: 'mining_gadget_grin_optimax',
  }) === true,
  'mining gadgets stay on public blueprint pages',
)
check(slug.blueprintSeoPath('p4-ar-rifle') === '/blueprints/p4-ar-rifle/', 'SEO path')

const map = slug.buildBlueprintSeoSlugMap([
  { blueprintName: 'Same Name', internalName: 'a_item', entityClass: 'A' },
  { blueprintName: 'Same Name', internalName: 'b_item', entityClass: 'B' },
  { blueprintName: 'No Entity', internalName: 'c_item', entityClass: null },
])
check(map.size === 2, 'SEO map skips null entityClass')
check(map.get('a_item') !== map.get('b_item'), 'colliding names get unique slugs')

const wtb = {
  listing_type: 'wtb',
  status: 'pending',
  requester_id: 'buyer',
  assignee_id: null,
  source_listing_id: null,
}
const wts = {
  listing_type: 'wts',
  status: 'pending',
  requester_id: 'seller',
  assignee_id: null,
  source_listing_id: null,
}
check(listing.orderListingType(wtb) === 'wtb', 'default listing type WTB')
check(listing.orderListingType(wts) === 'wts', 'WTS listing type')
check(listing.isListingContainer(wtb) === true, 'pending root is listing container')
check(listing.isSemanticBuyer(wtb, 'buyer') === true, 'WTB requester is buyer')
check(listing.isSemanticSeller(wts, 'seller') === true, 'WTS requester is seller')
check(listing.listingTypeLabel('wts') === 'WTS', 'label WTS')

const pools = await import(pathToFileURL(path.join(root, 'scripts/lib/contractBlueprintPools.mjs')).href)
const soo2 = {
  debugName: 'SOO2',
  template: 'file://./contracts/contracttemplates/soo2.json',
  contractResults: {
    contractResults: [
      {
        _Type_: 'BlueprintRewards',
        chance: 1,
        blueprintPool: 'file://./bp_missionreward_superheavy.json',
      },
    ],
  },
}
const soo2Variant = {
  debugName: 'SOO2_Intro',
  template: 'file://./soo2_intro.json',
  contractResults: { contractResults: [] },
}
check(pools.extractContractBlueprintPools(soo2)[0].key === 'superheavy', 'Retake Platforms keeps the pool it links')
check(
  pools.extractContractBlueprintPools(soo2Variant).length === 0,
  'a contract with no blueprint reward does not borrow one from the same activity'
)
const legacyContract = { id: 'legacy', contractResults: {}, subContracts: [{ id: 'legacy-sub', contractResults: {} }] }
const readContract = { id: 'read', contractResults: {} }
check(
  pools
    .unreadContracts({ contracts: [readContract], legacyContracts: [legacyContract] }, [readContract])
    .map((contract) => contract.id)
    .join() === 'legacy',
  'contracts outside the catalog lists are found, their variants stay under them'
)

const lookupMod = await import(pathToFileURL(path.join(root, 'scripts/lib/blueprintNameLookup.mjs')).href)
const lookup = lookupMod.buildBlueprintNameLookup(
  [{ internalName: 'cds_combat_superheavy_suit_01_01_01', blueprintName: 'ADP Suit', categoryName: 'Armor' }],
  {
    contracts: [
      {
        id: '593a375f-1344-4eea-a8cb-caf3acbd9fb5',
        debugName: 'SOO2_Intro',
        title: 'Orison Platforms Under Attack',
        displayTitle: 'Orison Platforms Under Attack',
        blueprintPools: [{ key: 'superheavy' }],
      },
    ],
  },
  {
    superheavy: [{ name: 'cds_combat_superheavy_suit_01_01_01' }],
  }
)
check(
  lookup.byContractDefinitionId['orison platforms under attack']?.includes(
    'cds_combat_superheavy_suit_01_01_01'
  ),
  'lookup indexes accept title for live tracker'
)
const sharedTitle = lookupMod.buildBlueprintNameLookup(
  [],
  {
    contracts: ['a', 'b', 'c'].map((key) => ({
      id: `id-${key}`,
      debugName: `Shared_${key}`,
      displayTitle: 'Shared Title',
      blueprintPools: [{ key }],
    })),
  },
  { a: [{ name: 'one' }], b: [{ name: 'two' }], c: [{ name: 'three' }] }
)
check(
  !('shared title' in sharedTitle.byContractDefinitionId) && sharedTitle.byContractDefinitionId['id-c']?.[0] === 'three',
  'a title shared by three different pools stays out of the lookup',
)
const halfRewarded = lookupMod.buildBlueprintNameLookup(
  [],
  {
    allContracts: [
      { id: 'pays', debugName: 'Pays', displayTitle: 'Same Job', blueprintPools: [{ key: 'a' }] },
      { id: 'none', debugName: 'None', displayTitle: 'Same Job', blueprintPools: [] },
    ],
  },
  { a: [{ name: 'one' }] }
).byContractDefinitionId
check(!('same job' in halfRewarded) && halfRewarded.pays?.[0] === 'one', 'a title some contracts pay nothing for stays out of the lookup')

const live = await import(pathToFileURL(path.join(outDir, 'liveMissionTracker.mjs')).href)
const view = live.computeLiveTrackerView(
  [
    {
      user_id: 'u',
      mission_guid: '1',
      contract_definition_id: null,
      debug_name: 'Orison Platforms Under Attack',
      started_at: '',
    },
    {
      user_id: 'u',
      mission_guid: '2',
      contract_definition_id: null,
      debug_name: 'A Call To Arms',
      started_at: '',
    },
  ],
  {}
)
const orisonRow = view.missions.find((m) => m.title.includes('Orison'))
const callRow = view.missions.find((m) => m.title.includes('Call To Arms'))
check(orisonRow?.hasBlueprintPool === false, 'Orison Platforms Under Attack gives no blueprints in the game files')
check(callRow?.hasBlueprintPool === false, 'A Call To Arms has no blueprint pool')
check(view.remaining.length === 0, 'missions with no blueprint reward list none')

check(
  live.sanitizeLiveMissionRawLabel('Jorrit Dossier: Updated Security Data [bp]') ===
    'Jorrit Dossier: Updated Security Data',
  'sanitize strips trailing [bp] accept tag'
)
check(
  live.parseLiveMissionLabel('Jorrit Dossier: Updated Security Data [bp]').title ===
    'Jorrit Dossier: Updated Security Data',
  'parse title drops [bp] before catalog match'
)
check(
  live.parseLiveMissionLabel('Ore Scan Needed [200 Rep] [BP]*').title === 'Ore Scan Needed' &&
    live.parseLiveMissionLabel('Ore Scan Needed [200 Rep] [BP]*').rewardText === '+200 rep',
  'parse title drops the [BP]* tag and keeps the rep'
)
check(
  live.sanitizeLiveMissionRawLabel('<b>Jorrit Dossier: Updated Security Data</b>') ===
    'Jorrit Dossier: Updated Security Data',
  'sanitize keeps inner text from simple markup'
)
const nestedMarkup = live.sanitizeLiveMissionRawLabel(
  '<scr<script>ipt>alert(1)</script>Jorrit Dossier: Updated Security Data'
)
check(
  !nestedMarkup.toLowerCase().includes('<script') &&
    !nestedMarkup.includes('<') &&
    !nestedMarkup.includes('>') &&
    nestedMarkup.includes('Jorrit Dossier: Updated Security Data'),
  'sanitize cannot leave a script tag or angle brackets'
)
check(
  live.sanitizeLiveMissionRawLabel('Jorrit Dossier<script') === 'Jorrit Dossier',
  'sanitize drops an unclosed angle-bracket tail'
)

const missionCatalog = JSON.parse(
  readFileSync(path.join(root, 'src/data/game-blueprint-missions.json'), 'utf8')
)
const asd2bNames = (missionCatalog.missionBlueprints.asd2b || []).map((item) =>
  String(item.name || '').toLowerCase()
)
check(asd2bNames.length === 12, 'Updated Security Data catalog pool is 12 blueprints')

const jorritBpView = live.computeLiveTrackerView(
  [
    {
      user_id: 'u',
      mission_guid: 'jorrit-bp',
      contract_definition_id: null,
      debug_name: 'Jorrit Dossier: Updated Security Data [bp]',
      started_at: '',
    },
  ],
  {}
)
const jorritRow = jorritBpView.missions[0]
check(jorritRow?.hasBlueprintPool === true, 'Jorrit [bp] accept title resolves a blueprint pool')
check(
  jorritRow?.remainingCount === asd2bNames.length,
  'Jorrit [bp] remaining count matches Browse catalog pool'
)
check(
  asd2bNames.every((name) => jorritBpView.remaining.some((row) => row.internalName === name)),
  'Jorrit [bp] remaining list is the same 12 catalog names as Browse'
)
check(
  /hockrow agency/i.test(jorritRow?.displayLabel || ''),
  'Jorrit [bp] display uses catalog faction label'
)

const acquiredName = asd2bNames[0]
const jorritAcquiredView = live.computeLiveTrackerView(
  [
    {
      user_id: 'u',
      mission_guid: 'jorrit-bp',
      contract_definition_id: null,
      debug_name: 'Jorrit Dossier: Updated Security Data [bp]',
      started_at: '',
    },
  ],
  { [acquiredName]: true }
)
check(
  jorritAcquiredView.missions[0]?.remainingCount === asd2bNames.length - 1,
  'Jorrit [bp] remaining drops by one when a pool id is acquired'
)
check(
  !jorritAcquiredView.remaining.some((row) => row.internalName === acquiredName),
  'acquired pool blueprint is omitted from Remaining to acquire'
)

const labView = live.computeLiveTrackerView(
  [
    {
      user_id: 'u',
      mission_guid: 'lab',
      contract_definition_id: null,
      debug_name: 'Jorrit Dossier: Lab Sample',
      started_at: '',
    },
  ],
  {}
)
check(
  labView.missions[0]?.hasBlueprintPool === false && labView.remaining.length === 0,
  'unknown Lab Sample title does not invent a blueprint pool'
)

const bountyRow = (debug_name) =>
  live.computeLiveTrackerView(
    [{ user_id: 'u', mission_guid: 'b', contract_definition_id: '539de750-ba46-4986-b4f4-9780c45f6f07', debug_name, started_at: '' }],
    {}
  ).missions[0]
check(
  bountyRow('Verified Bounty: Kesse Winkleman | High-Risk Target').displayLabel ===
    'Bounty Hunters Guild: Verified Bounty: Kesse Winkleman | High-Risk Target',
  'live tracker shows the title the game showed, target included',
)
check(
  bountyRow('BountyHuntersGuild_Bounty_Nyx_Hard').title === 'Verified Bounty: [Target] | High-Risk Target',
  'live tracker uses the catalog title when the log only has an internal name',
)
check(bountyRow('Verified Bounty: X | High-Risk Target').hasBlueprintPool, 'live bounty keeps its blueprint pool')
check(
  !missionCatalog.allContracts.some((c) => /^Nyx Bounty/.test(c.displayTitle || '')),
  'Nyx bounties use the in-game title',
)

// Without the game's id, a shared name is never treated as one of the missions that use it
const liveRow = (debug_name, id = null, guid = 'g') => ({
  user_id: 'u', mission_guid: guid, contract_definition_id: id, debug_name, started_at: '',
})
const poolNames = (contract) => [
  ...new Set(contract.blueprintPools.flatMap((pool) => missionCatalog.missionBlueprints[pool.key].map((i) => i.name.toLowerCase()))),
]
const killOrders = missionCatalog.allContracts.filter((c) => c.displayTitle === 'Kill Order')
const killAll = new Set(killOrders.flatMap(poolNames))
const killUnknown = live.computeLiveTrackerView([liveRow('Kill Order')], {})
check(killOrders.length > 1 && killUnknown.missions[0].remainingCount === 0, 'Kill Order without an id confirms nothing')
check(
  killUnknown.missions[0].potentialCount === killAll.size &&
    killUnknown.remaining.length === killAll.size &&
    killUnknown.remaining.every((row) => row.potential),
  'Kill Order without an id lists every version as potential'
)
for (const order of killOrders) {
  const settled = live.computeLiveTrackerView([liveRow('Kill Order', order.id)], {})
  check(
    settled.missions[0].potentialCount === 0 &&
      settled.remaining.every((row) => !row.potential) &&
      settled.remaining.map((row) => row.internalName).sort().join() === poolNames(order).sort().join(),
    `Kill Order turns final when its id arrives (${order.debugName})`
  )
}
const killMixed = live.computeLiveTrackerView(
  [liveRow('Kill Order', null, 'a'), liveRow('Kill Order', killOrders[0].id, 'b')],
  {}
)
const firstNames = new Set(poolNames(killOrders[0]))
check(
  killMixed.remaining.every((row) => row.potential === !firstNames.has(row.internalName)) &&
    killMixed.remaining.findIndex((row) => row.potential) === firstNames.size,
  'a blueprint one mission is known to give is final, and potential ones sort below'
)

// The id is the last word, for every contract in the game
const wrongLists = missionCatalog.allContracts.filter((contract) => {
  const { missions: [row], remaining } = live.computeLiveTrackerView([liveRow(contract.displayTitle || contract.title, contract.id)], {})
  return row.potentialCount !== 0 || remaining.map((r) => r.internalName).sort().join() !== poolNames(contract).sort().join()
})
check(wrongLists.length === 0, `every contract id shows exactly its own blueprints (${wrongLists.length} wrong)`)

// A name alone may confirm only what every mission with that name gives
const byShownTitle = new Map()
for (const contract of missionCatalog.allContracts) {
  if (contract.notForRelease || contract.scenarioPointsRequired != null) continue
  const title = contract.displayTitle
  byShownTitle.set(title, [...(byShownTitle.get(title) ?? []), contract])
}
const overclaimed = [...byShownTitle].filter(([title, contracts]) => {
  const logged = title.replace(/\[[^\]]+\]/g, 'Zed Nine')
  const { remaining } = live.computeLiveTrackerView([liveRow(logged)], {})
  const shown = new Set(remaining.map((row) => row.internalName))
  return (
    remaining.some((row) => !row.potential && contracts.some((c) => !poolNames(c).includes(row.internalName))) ||
    contracts.some((c) => poolNames(c).some((name) => !shown.has(name)))
  )
})
check(overclaimed.length === 0, `a title never confirms too much or hides a possible blueprint (${overclaimed.map(([t]) => t).slice(0, 5).join('; ')})`)

const missionRewardData = JSON.parse(readFileSync(path.join(root, 'src/data/game-mission-rewards.json'), 'utf8'))
check(missionRewardData.noBlueprints.length > 400, 'contracts outside the catalog are recorded')
check(
  live.computeLiveTrackerView([liveRow('Kill Order', missionRewardData.noBlueprints[0])], {}).remaining.length === 0,
  'a recorded id that gives no blueprints beats the title'
)
check(
  live.computeLiveTrackerView([liveRow('Kill Order', '00000000-0000-0000-0000-000000000000')], {}).missions[0].potentialCount === killAll.size,
  'an id the site does not know falls back to potential blueprints'
)

// Verified / Unverified is the contract's own switch, never the faction's
const verifiedMod = await import(pathToFileURL(path.join(root, 'scripts/lib/contractVerified.mjs')).href)
const illegalParam = (value) => ({ boolParamOverrides: [{ param: 'Illegal', value }] })
const templateSays = (illegal) => () => ({ _RecordValue_: { contractDisplayInfo: { illegal } } })
check(
  verifiedMod.contractIsIllegal({ paramOverrides: illegalParam(false), template: 't' }, { contractParams: illegalParam(true) }, templateSays(true)) === false &&
    verifiedMod.contractIsIllegal({ template: 't' }, { contractParams: illegalParam(true) }, templateSays(false)) === true &&
    verifiedMod.contractIsIllegal({ template: 't' }, {}, templateSays(true)) === true &&
    verifiedMod.contractIsIllegal({ template: null }, {}, () => null) === null,
  'contract beats generator, generator beats template, and nothing set is unknown'
)
const xenoTrash = missionCatalog.allContracts.find((c) => c.displayTitle === 'Taking out some XenoThreat trash')
check(xenoTrash.faction === 'Headhunters' && xenoTrash.isLawful === true, 'Taking out some XenoThreat trash is Verified')
const pyroHeadhunters = missionCatalog.allContracts.filter((c) => c.faction === 'Headhunters' && c.system === 'Pyro' && !c.notForRelease)
check(
  pyroHeadhunters.some((c) => c.isLawful) && pyroHeadhunters.some((c) => !c.isLawful),
  'Headhunters in Pyro offers both Verified and Unverified contracts'
)
check(
  live.computeLiveTrackerView([liveRow('Taking out some XenoThreat trash', xenoTrash.id)], {}).missions[0].isLawful === true &&
    live.computeLiveTrackerView([liveRow('Wanted: Zed Nine')], {}).missions[0].isLawful === null,
  'live tracker uses the contract, and does not pick a side for a name offered as both'
)

// Every reward blueprint keeps its Missions button, and the list is honest about what is in the game
const rewardsMod = await import(pathToFileURL(path.join(outDir, 'blueprintMissionRewards.mjs')).href)
const shownBlueprints = JSON.parse(readFileSync(path.join(root, 'src/data/game-blueprints.json'), 'utf8')).blueprints.filter((bp) => bp.entityClass)
const givers = new Map()
for (const contract of missionCatalog.allContracts) {
  for (const name of poolNames(contract)) givers.set(name, [...(givers.get(name) ?? []), contract])
}
const buttonProblems = shownBlueprints.filter((bp) => {
  const all = givers.get(bp.internalName.toLowerCase()) ?? []
  const inGame = all.filter((contract) => !contract.notForRelease)
  const list = rewardsMod.getMissionsListForBlueprint(bp.internalName)
  const live = rewardsMod.getRewardMissionsForBlueprint(bp.internalName)
  return (
    (bp.isReward === true) !== list.length > 0 ||
    (all.length > 0) !== list.length > 0 ||
    (inGame.length > 0) !== live.length > 0 ||
    list.some((mission) => mission.notForRelease !== (inGame.length === 0)) ||
    // Every mission title that gives it is on the list
    (inGame.length ? inGame : all).some((contract) => !list.some((mission) => mission.faction === contract.faction && mission.poolKey && contract.blueprintPools.some((pool) => pool.key === mission.poolKey)))
  )
})
check(
  buttonProblems.length === 0,
  `every reward blueprint has a Missions button with the right missions (${buttonProblems.slice(0, 5).map((bp) => bp.blueprintName).join(', ')})`
)
check(
  rewardsMod.getMissionsListForBlueprint('shld_asas_s01_mirage').every((mission) => mission.notForRelease) &&
    rewardsMod.getMissionsListForBlueprint('shld_asas_s01_mirage').length > 0 &&
    rewardsMod.getRewardMissionsForBlueprint('shld_asas_s01_mirage').length === 0,
  'Mirage lists its missions as not in the game, and the tracker still leaves them out'
)

const refuelView = live.computeLiveTrackerView(
  [
    {
      user_id: 'u',
      mission_guid: 'iasi-refuel',
      contract_definition_id: '0990d89e-ff98-4919-9081-5562b2935734',
      debug_name: 'RSI Disc. Month: Critical Refuel Request (Crusader Ares Star Fighter Ion)',
      started_at: '',
    },
  ],
  {}
)
const refuelLabels = (refuelView.missions[0]?.rewards ?? []).map((r) => r.label)
check(
  refuelLabels.includes('+271 Transport') && refuelLabels.includes('+271 Personal'),
  'RSI Discovery refuel (sub-contract id) shows Transport and Personal event points'
)
check(refuelView.missions[0]?.hasBlueprintPool === false, 'RSI Discovery refuel has no blueprint pool')

const diffMod = await import(pathToFileURL(path.join(root, 'scripts/lib/diffGameData.mjs')).href)
const digestMod = await import(pathToFileURL(path.join(root, 'scripts/lib/writeWhatsNewDigest.mjs')).href)
const wikeloSpec = { path: 'trades', key: 'id', category: 'Wikelo', label: (r) => r.title }
const nfrOld = {
  trades: [
    { id: 'heavy', title: 'Heavy and Bright', notForRelease: true, rewards: [] },
    { id: 'gun', title: 'Too Much Gun', notForRelease: true },
    { id: 'nfr-new-stay', title: 'Still NFR', notForRelease: true },
  ],
}
const nfrNew = {
  trades: [
    { id: 'heavy', title: 'Heavy and Bright', notForRelease: false, rewards: [{ name: 'BUL-H4 Helmet' }] },
    { id: 'gun', title: 'Too Much Gun', notForRelease: false },
    { id: 'nfr-new-stay', title: 'Still NFR', notForRelease: true, rewards: [{ name: 'placeholder' }] },
    { id: 'brand-nfr', title: 'Brand new NFR', notForRelease: true },
    { id: 'brand-live', title: 'Brand new live', notForRelease: false },
  ],
}
const nfrDiff = diffMod.diffKeyedCollection(wikeloSpec, nfrOld, nfrNew)
check(
  nfrDiff.added.some((a) => a.rec.title === 'Heavy and Bright') &&
    nfrDiff.added.some((a) => a.rec.title === 'Too Much Gun') &&
    nfrDiff.added.some((a) => a.rec.title === 'Brand new live'),
  'NFR last patch that ships this patch is added; new live is added'
)
check(
  !nfrDiff.added.some((a) => a.rec.notForRelease === true) &&
    !nfrDiff.changed?.some((c) => c.rec.title === 'Heavy and Bright') &&
    !nfrDiff.changed?.some((c) => c.rec.title === 'Still NFR'),
  'NFR never added; released-from-NFR and still-NFR are not changed'
)
const bpSpec = { path: 'blueprints', key: 'internalName', category: 'Blueprints', label: (r) => r.blueprintName }
const bpDiff = diffMod.diffKeyedCollection(
  bpSpec,
  { blueprints: [{ internalName: 'wip', blueprintName: 'WIP Cooler', entityClass: null }] },
  { blueprints: [{ internalName: 'wip', blueprintName: 'WIP Cooler', entityClass: 'cool_s04' }] }
)
check(bpDiff.added.some((a) => a.key === 'wip') && !(bpDiff.changed || []).length, 'null entityClass then wired is added')
const pageMod = await import(pathToFileURL(path.join(root, 'scripts/lib/writeWhatsNewPage.mjs')).href)
const nfrGroups = digestMod.collectPlayerFacingChanges(
  { collections: [nfrDiff] },
  { resolve: (key) => key }
)
const nfrHtml = pageMod.renderWhatsNewHtml({ version: '4.10', groups: nfrGroups })
check(
  nfrHtml.includes('Heavy and Bright') &&
    nfrHtml.includes('Brand new live') &&
    !nfrHtml.includes('Brand new NFR') &&
    !nfrHtml.includes('Still NFR'),
  'What\'s New page lists released Wikelo and omits NFR'
)
const nfrEntries = digestMod.buildWhatsNewEntriesFromDiff(
  { collections: [nfrDiff] },
  { resolve: (key) => key, version: '4.10.0-live.1' }
)
check(
  nfrEntries.length === 1 &&
    nfrEntries[0].retireOnly === true &&
    nfrEntries[0].retireIssueKeys?.[0] === 'patch:whats-new' &&
    !nfrEntries.some((e) => e.category === 'Wikelo' || e.category === 'Blueprints' || e.category === 'Missions'),
  'a non-major LIVE patch retires What\'s New and emits no catalog lines'
)
const majorEntries = digestMod.buildWhatsNewEntriesFromDiff(
  { collections: [nfrDiff] },
  { resolve: (key) => key, version: '5.0.0-live.1' }
)
check(
  majorEntries.length === 1 &&
    majorEntries[0].issueKey === 'patch:whats-new' &&
    majorEntries[0].neverExpires === true &&
    majorEntries[0].headline === "What's New in 5.0.0" &&
    majorEntries[0].retireIssueKeys?.[0] === 'patch:whats-coming',
  'a major LIVE release emits one What\'s New ticker and retires What\'s Coming Soon'
)
const ptuEntries = digestMod.buildWhatsNewEntriesFromDiff(
  { collections: [nfrDiff] },
  { resolve: (key) => key, version: '5.0.1-ptu.2' }
)
check(
  ptuEntries.length === 1 &&
    ptuEntries[0].issueKey === 'patch:whats-coming' &&
    ptuEntries[0].headline === "What's Coming Soon" &&
    ptuEntries[0].ttlDaysOverride === 7 &&
    ptuEntries[0].neverExpires === false &&
    ptuEntries[0].retireIssueKeys?.[0] === 'patch:whats-new',
  'any PTU patch emits one What\'s Coming Soon ticker and retires What\'s New'
)

const weaponLabel = (rec) => rec.displayName
const bpTagGroups = digestMod.collectPlayerFacingChanges(
  {
    collections: [
      {
        category: 'FPS Weapons',
        label: weaponLabel,
        added: [
          { key: 'gmni_lmg_ballistic_01_collector02', rec: { name: 'gmni_lmg_ballistic_01_collector02', displayName: 'F55 LMG' } },
          { key: 'grin_tractor_01_IASI', rec: { name: 'grin_tractor_01_IASI', displayName: 'MaxLift-II Tractor Beam' } },
        ],
        removed: [],
        changed: [],
      },
    ],
  },
  { resolve: (key) => key, blueprintEntityClasses: new Set(['gmni_lmg_ballistic_01_collector02']) }
)
const bpTagLabels = bpTagGroups.flatMap((group) => group.items.map((item) => item.label))
check(
  bpTagLabels.includes('F55 LMG (Blueprint)') && bpTagLabels.includes('MaxLift-II Tractor Beam'),
  'digest tags craftable items as (Blueprint) and leaves plain items alone'
)
const became = pageMod.orderableFlip(new Set(), new Set(['saber']))
const lost = pageMod.orderableFlip(new Set(['deadbolt_i']), new Set())
check(
  became.became.includes('saber') && !became.lost.length && lost.lost.includes('deadbolt_i') && !lost.became.length,
  'orderable gain counts as new and an orderable loss counts as removed'
)
const orderableKeys = pageMod.orderableKeysFromCatalog(
  { blueprints: [{ internalName: 'starter', isDefault: true }, { internalName: 'plain', isDefault: false }] },
  { blueprintMissions: { saber: ['pool'], empty: [] } },
)
check(
  orderableKeys.has('starter') && orderableKeys.has('saber') && !orderableKeys.has('plain') && !orderableKeys.has('empty'),
  'starter blueprints and released reward blueprints are orderable'
)
const recipeHtml = pageMod.renderWhatsNewHtml({
  version: '5.0',
  groups: [{ category: 'Blueprints', action: 'added', items: [{ key: 'model_k2', label: 'Model-K2 Rifle' }] }],
  blueprints: [{
    internalName: 'model_k2',
    blueprintName: 'Model-K2 Rifle',
    entityClass: 'asad_rifle_energy_01',
    slots: [{
      slotDisplayName: 'Frame',
      options: [{
        type: 'resource',
        resourceName: 'Corundum',
        standardCargoUnits: 0.04,
        minQuality: 600,
        modifiers: [{ property: 'weapon_recoil_smoothness', startQuality: 0, endQuality: 1000, baseAmount: 1.4, perQuality: -0.0008 }],
      }, {
        type: 'resource',
        resourceName: 'Iron',
        standardCargoUnits: 0.04,
        minQuality: 1,
      }],
    }],
  }],
  became: [],
  lost: ['deadbolt_i'],
  orderableKeys: new Set(['model_k2']),
  statNames: pageMod.statNamesFromIni('StatName_GPP_Weapon_Recoil_Smoothness=Recoil Smoothness\n'),
  lostLabels: { deadbolt_i: 'Deadbolt I Cannon' },
})
check(
  recipeHtml.includes('Model-K2 Rifle') &&
    recipeHtml.includes('Recoil Smoothness') &&
    recipeHtml.includes('600') &&
    recipeHtml.includes('Deadbolt I Cannon') &&
    !recipeHtml.includes('asad_rifle_energy_01'),
  'What\'s New page uses display names, stat labels, and minimum quality'
)

const taxonomy = await import(pathToFileURL(path.join(outDir, 'blueprintTaxonomy.mjs')).href)
const carnifexTags = taxonomy.getBlueprintDisplayTags({
  categoryName: 'FPSArmours',
  internalName: 'gys_jacket_01_01_01',
  blueprintName: 'Carnifex Armor Core',
  armorSlot: 'core',
  armorWeight: 'medium',
  subtype: 'standard',
})
check(
  carnifexTags.some((t) => t.label === 'Medium') &&
    carnifexTags.some((t) => t.label === 'Core') &&
    !carnifexTags.some((t) => t.label === 'Combat Clothing') &&
    !carnifexTags.some((t) => t.label === 'Jacket'),
  'Carnifex (gys_jacket + medium weight) is Medium Core, not Combat Clothing'
)
const bellatorTags = taxonomy.getBlueprintDisplayTags({
  categoryName: 'FPSArmours',
  internalName: 'hdtc_jacket_01_01_01',
  blueprintName: 'Bellator Jacket',
  armorSlot: 'core',
  armorWeight: null,
  subtype: 'undersuit',
})
check(
  bellatorTags.some((t) => t.label === 'Combat Clothing') &&
    bellatorTags.some((t) => t.label === 'Jacket') &&
    !bellatorTags.some((t) => t.label === 'Core'),
  'Bellator jacket stays Combat Clothing, not Core plate'
)
check(taxonomy.getCombatClothingGarment({
  categoryName: 'FPSArmours',
  internalName: 'gys_pants_01_01_01',
  armorWeight: 'medium',
  armorSlot: 'legs',
}) === null, 'Carnifex pants with armorWeight are not a garment')
check(taxonomy.getCombatClothingGarment({
  categoryName: 'FPSArmours',
  internalName: 'hdtc_pants_01_01_01',
  armorWeight: null,
}) === 'pants', 'Bellator trousers stay a garment')

const seoDisplay = await import(
  pathToFileURL(path.join(root, 'scripts/lib/blueprintSeoDisplay.mjs')).href
)
check(
  seoDisplay.seoMaterialLabel({
    itemName: 'harvestable_mineral_1h_sadaryx',
    displayName: 'Sadaryx',
    entityName: 'Sadaryx',
  }) === 'Sadaryx',
  'SEO material prefers displayName over itemName'
)
check(
  seoDisplay.seoMaterialAmount({ quantity: 4, itemName: 'harvestable_mineral_1h_sadaryx' }) ===
    '4 items',
  'SEO material uses item quantity'
)
check(
  seoDisplay.seoMaterialAmount({ standardCargoUnits: 0.04, resourceName: 'Iron' }) === '0.04 SCU',
  'SEO material keeps SCU for resources'
)
check(
  seoDisplay.cleanSeoMissionTitle(
    'Citizens For Prosperity: Disable Outlaw Stronghold at ~mission(Location)'
  ) === 'Citizens For Prosperity: Disable Outlaw Stronghold',
  'SEO mission title strips ~mission() and trailing at'
)
check(
  seoDisplay.looksInternalSeoLabel('harvestable_mineral_1h_sadaryx') === true,
  'internal harvestable label detected'
)
check(seoDisplay.looksInternalSeoLabel('Sadaryx') === false, 'display name is not internal')

check(quality.formatMitigationPercent(0.6) === '40.000%', 'heavy 0.6 taken → 40.000% mitigated')
check(quality.formatMitigationPercent(0.8) === '20.000%', 'light 0.8 taken → 20.000% mitigated')
check(quality.formatMitigationPercent(0.125) === '87.500%', 'super-heavy 0.125 taken → 87.500% mitigated')
check(
  quality.formatMitigationPercent(quality.applyArmorMitigationBonus(0.6, 0.46)) === '40.460%',
  'heavy 40.000% + 0.46% bonus → 40.460% mitigated'
)
check(
  quality.formatMitigationPercent(quality.applyArmorMitigationBonus(0.6, 0.69)) === '40.690%',
  'heavy 40.000% + 0.69% bonus → 40.690% mitigated'
)
check(
  quality.formatStatValue(quality.applyArmorMitigationBonus(0.6, 0.69), 'Armor_Damagemitigation') ===
    '40.690%',
  'FINAL display adds bonus to blocked percent'
)
check(quality.formatModifierPercent(1.0069) === '+0.690%', 'bonus percent shows 3 decimals')
check(quality.formatPercentChange(0.6864123) === '+0.686%', 'bonus rounds to 3 decimals')
check(
  quality.formatMitigationPercent(quality.applyArmorMitigationBonus(0.6, 0.6864123)) === '40.686%',
  'FINAL uses the same 3-decimal bonus as the displayed +0.686%'
)
check(
  quality.formatAggregatedModifierDisplay({
    property: 'Armor_Damagemitigation',
    propertyLabel: 'Damage Mitigation',
    combinedModifier: 1.006864123,
    percentChange: 0.6864123,
  }) === '+0.686%',
  'combined bonus uses 3-decimal percentChange, not 2-decimal combinedModifier'
)
check(
  quality.formatStatValue(0.6, 'Armor_Damagemitigation') === '40.000%',
  'formatStatValue uses mitigation % for armor key'
)
check(
  quality.formatStatValue(0.6, 'Damage Mitigation') === '40.000%',
  'formatStatValue uses mitigation % for armor label'
)
check(
  !quality.formatStatValue(26800, 'Armor_Radiationcapacity').includes('%'),
  'non-armor stats keep numeric format, not mitigation %'
)

check(
  iab.detectInAppBrowser(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/1.0]'
  ).inApp === true,
  'Facebook iOS is an in-app browser'
)
check(
  iab.detectInAppBrowser(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'
  ).inApp === false,
  'Safari is not an in-app browser'
)
check(
  iab.detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Instagram 300.0.0').inApp ===
    true,
  'Instagram Android is an in-app browser'
)
check(iab.systemBrowserButtonLabel('Mozilla/5.0 (Linux; Android 14)') === 'Open in Chrome', 'Android Chrome label')
check(iab.systemBrowserButtonLabel('Mozilla/5.0 (iPhone)') === 'Open in Safari', 'iOS Safari label')
check(
  iab.buildSystemBrowserUrl('https://dumpers-repo.com/#sign-in', 'iPhone FBAN').startsWith('x-safari-https://'),
  'iOS uses x-safari-https'
)
check(
  iab.buildSystemBrowserUrl('https://dumpers-repo.com/', 'Android Instagram').startsWith('intent://'),
  'Android uses intent URL'
)
check(oauthReturn.isOAuthReturnUrl('?code=abc', '') === true, 'PKCE code is an OAuth return')
check(oauthReturn.isOAuthReturnUrl('', '#access_token=x') === true, 'implicit hash is an OAuth return')
check(oauthReturn.isOAuthReturnUrl('?error=access_denied', '') === true, 'OAuth error is an OAuth return')
check(oauthReturn.isOAuthReturnUrl('', '') === false, 'plain URL is not an OAuth return')
check(
  oauthReturn.stripOAuthReturnParams('https://dumpers-repo.com/?code=abc&state=1&friendInvite=tok') ===
    '/?friendInvite=tok',
  'strip OAuth params keeps friendInvite'
)
check(oauthReturn.stripOAuthReturnParams('https://dumpers-repo.com/#access_token=x') === '/', 'strip OAuth hash')
check(
  friendInvite.buildOAuthRedirectTo('https://dumpers-repo.com') === 'https://dumpers-repo.com/auth/callback',
  'OAuth return uses /auth/callback'
)

const catalog = new Set(['cool_tydt_s02_heatsink', 'bp_hrst_laserscattergun_s2', 'hrst_laserrepeater_s2'])
const strip = relink.exactRelinkBlueprintId('cool_tydt_s02_heatsink_scitem', catalog)
check(strip.ok === true && strip.canon === 'cool_tydt_s02_heatsink' && strip.rule === 'strip_scitem', 'strip _scitem')
const prefix = relink.exactRelinkBlueprintId('hrst_laserscattergun_s2', catalog)
check(prefix.ok === true && prefix.canon === 'bp_hrst_laserscattergun_s2' && prefix.rule === 'add_bp_prefix', 'add unique bp_ prefix')
const keep = relink.exactRelinkBlueprintId('hrst_laserrepeater_s2', catalog)
check(keep.ok === true && keep.canon === 'hrst_laserrepeater_s2' && keep.rule === 'exact', 'leave exact catalog id')
const unknown = relink.exactRelinkBlueprintId('not_a_real_blueprint', catalog)
check(unknown.ok === false && unknown.rule === 'unknown', 'unknown id is not guessed')
const unknownScitem = relink.exactRelinkBlueprintId('not_a_real_blueprint_scitem', catalog)
check(unknownScitem.ok === false && unknownScitem.rule === 'unknown', 'unknown _scitem is not stripped without a catalog hit')
const noPrefixGuess = relink.exactRelinkBlueprintId('cool_tydt_s02_heatsink', catalog)
check(
  noPrefixGuess.ok === true && noPrefixGuess.canon === 'cool_tydt_s02_heatsink' && noPrefixGuess.rule === 'exact',
  'does not add bp_ when the unprefixed id is already in the catalog'
)

const advisorCatalogLib = await import(
  pathToFileURL(path.join(root, 'scripts/lib/miningAdvisorCatalog.mjs')).href
)
const gameMining = JSON.parse(readFileSync(path.join(root, 'src/data/game-mining.json'), 'utf8'))
const advisorCatalog = advisorCatalogLib.buildMiningAdvisorCatalog(gameMining)
advisorCatalogLib.assertAdvisorCatalogShape(advisorCatalog)
check(
  !JSON.stringify(advisorCatalog.lasers).includes('Mining_Laser_'),
  'advisor catalog lasers use display names only',
)
check(
  advisorCatalog.ores.every((ore) => !String(ore.displayName).startsWith('Ore_')),
  'advisor catalog ores use display names',
)
check(advisorCatalog.gadgets.length >= 4, 'advisor catalog includes gadgets')
const lancetMh1 = advisorCatalog.lasers.find((l) => l.displayName === 'Lancet MH1 Mining Laser')
check(lancetMh1?.slots === 1, 'Lancet MH1 catalog has one module port')
const helix2 = advisorCatalog.lasers.find((l) => l.displayName === 'Helix II Mining Laser')
check(helix2?.slots === 3, 'Helix II catalog has three module ports')
check(
  advisorCatalog.vessels.some((v) => v.displayName === 'Prospector' && v.laserHardpoints === 1 && v.laserSize === 1),
  'catalog includes Prospector hardpoints',
)
check(
  advisorCatalog.vessels.some(
    (v) => v.displayName === 'Gatac Hyun' && v.laserHardpoints === 1 && !v.fixedHead
  ),
  'catalog includes the Gatac Hyun with shared heads',
)
check(
  !advisorCatalog.lasers.some((l) => l.displayName === 'Gatac Hyun Mining Laser' || /GAMA Hyun/i.test(l.displayName)),
  'advisor does not list a Hyun-only mining head',
)
const miningVessels = JSON.parse(readFileSync(path.join(root, 'src/data/game-mining-vessels.json'), 'utf8'))
const bespokeFor = (id) =>
  miningVessels.bespokeLasers.filter((row) => row.vesselId === id).map((row) => row.displayName)
check(
  miningVessels.vessels.find((v) => v.id === 'gama_hyun')?.isBespoke !== true &&
    miningVessels.vessels.find((v) => v.id === 'gama_hyun')?.defaultLaserName === 'Mining_Laser_GRIN_Arbor_S1' &&
    (miningVessels.excludedLasers || []).includes('Mining_Laser_GAMA_Hyun_S1'),
  'Hyun stocks a shared head and does not lock the picker',
)
check(
  miningVessels.vessels.find((v) => v.id === 'golem')?.isBespoke === true &&
    bespokeFor('golem').join() === 'Pitman Mining Laser',
  'Golem lists only Pitman',
)
check(
  miningVessels.vessels.filter((v) => !v.isBespoke).every((v) => bespokeFor(v.id).length === 0),
  'shared mining ships do not own a bespoke head',
)

// --- UEX gear shop index (where-to-buy for mining gear) ---------------------
const gearShopsRaw = JSON.parse(
  readFileSync(path.join(root, 'src/data/mining-gear-shops.json'), 'utf8'),
)
const builtShops = advisorCatalogLib.buildAdvisorGearShops(advisorCatalog, gearShopsRaw)
advisorCatalogLib.assertAdvisorGearShopsShape(builtShops.payload)

const shippedShops = JSON.parse(
  readFileSync(path.join(root, 'supabase/functions/mining-loadout-advisor/shops.json'), 'utf8'),
)
check(
  JSON.stringify(shippedShops) === JSON.stringify(builtShops.payload),
  'shipped shops.json matches a fresh build (run npm run copy-mining-advisor-catalog)',
)
check(
  !JSON.stringify(advisorCatalogLib.stripCatalogUuids(advisorCatalog)).includes('uuid'),
  'advisor prompt catalog carries no uuids',
)
check(!JSON.stringify(shippedShops).includes('uuid'), 'shipped gear shops carry no uuids')

const hofstede = shippedShops.items.find((i) => i.displayName === 'Hofstede-S2 Mining Laser')
const hofstedeSystems = new Set(
  hofstede.listings.map((l) => shippedShops.terminals.find((t) => t.id === l.t)?.system),
)
check(hofstede.listings.length >= 10, 'Hofstede-S2 keeps every known terminal, not a sample')
check(
  hofstedeSystems.has('Stanton') && hofstedeSystems.has('Pyro') && hofstedeSystems.has('Nyx'),
  'Hofstede-S2 buy locations span every system UEX lists',
)
check(
  hofstede.listings.every((l, i) => i === 0 || l.buy >= hofstede.listings[i - 1].buy),
  'gear listings are cheapest first',
)
check(
  shippedShops.items.some((i) => i.displayName === 'Arbor MH1 Mining Laser' && i.listings.length),
  'Arbor MH1 resolves by display name when UEX files it under a variant uuid',
)
check(
  shippedShops.items.some((i) => i.displayName === 'Clearcut Module' && i.listings.length === 0),
  'gear UEX has no seller for stays in the index with zero listings',
)

const buyHofstede = gearShop.resolveGearShopMatches(
  shippedShops,
  'where can I buy the hofstede-s2?',
)
check(
  buyHofstede.length === 1 && buyHofstede[0].displayName === 'Hofstede-S2 Mining Laser',
  'buy question resolves the named head',
)
const buyHelix2 = gearShop.resolveGearShopMatches(shippedShops, 'cheapest place for a helix 2')
check(
  buyHelix2.length === 1 && buyHelix2[0].displayName === 'Helix II Mining Laser',
  'Helix 2 resolves to Helix II, not the Helix I substring',
)
check(
  gearShop.resolveGearShopMatches(shippedShops, 'is the hofstede-s2 good for quantainium?')
    .length === 0,
  'advice questions do not pull in shop data',
)
check(
  gearShop.resolveGearShopMatches(shippedShops, 'where can I buy ammo and a new helmet?')
    .length === 0,
  'non-mining shopping questions match nothing',
)
const buyEquipped = gearShop.resolveGearShopMatches(shippedShops, 'where do I buy these?', [
  'Hofstede-S2 Mining Laser',
  'Rieger-C3 Module',
])
check(
  buyEquipped.length === 2 && buyEquipped[0].displayName === 'Hofstede-S2 Mining Laser',
  'unnamed buy question falls back to equipped gear',
)

const shopBlock = gearShop.renderGearShopBlock(shippedShops, buyHofstede)
check(shopBlock.includes('Powered by UEX'), 'shop block credits UEX')
check(shopBlock.includes('Tammany and Sons'), 'shop block names real terminals')
check(shopBlock.includes('21,613 aUEC'), 'shop block formats aUEC prices')
check(/Stanton:/.test(shopBlock) && /Pyro:/.test(shopBlock), 'shop block groups by system')
check(gearShop.renderGearShopBlock(shippedShops, []) === '', 'no matches renders no block')
const unsoldBlock = gearShop.renderGearShopBlock(
  shippedShops,
  shippedShops.items.filter((i) => i.displayName === 'Clearcut Module'),
)
check(
  unsoldBlock.includes('no buy location on record'),
  'unsold gear tells the model to say there is no record',
)

check(advisorCrypto.isAdvisorLockPhrase('short') === false, 'lock phrase min length')
check(advisorCrypto.isAdvisorLockPhrase('long-enough-phrase') === true, 'lock phrase accepted')
const wrapped = await advisorCrypto.encryptAdvisorSecret('AIzaSyDummyTestKeyValue12', 'long-enough-phrase')
check(typeof wrapped === 'string' && wrapped.startsWith('v2.'), 'advisor wrap prefix')
check(!wrapped.includes('AIzaSyDummyTestKeyValue12'), 'wrapped blob hides plaintext')
const unlocked = await advisorCrypto.decryptAdvisorSecret(wrapped, 'long-enough-phrase')
check(unlocked === 'AIzaSyDummyTestKeyValue12', 'advisor wrap roundtrip')
let badUnlock = false
try {
  await advisorCrypto.decryptAdvisorSecret(wrapped, 'wrong-lock-phrase')
} catch {
  badUnlock = true
}
check(badUnlock, 'wrong lock phrase fails')

const cq7 = {
  blueprintName: 'CQ7 Rifle',
  slots: [
    {
      requiredCount: 1,
      options: [{ type: 'resource', resourceName: 'Aluminum', standardCargoUnits: 0.06 }],
    },
    {
      requiredCount: 1,
      options: [{ type: 'resource', resourceName: 'Hephaestanite', standardCargoUnits: 0.02 }],
    },
    {
      requiredCount: 1,
      options: [{ type: 'resource', resourceName: 'Iron', standardCargoUnits: 0.01 }],
    },
  ],
}
const cq7Plan = bazaarDeduct.blueprintLineDeductPlan(cq7, 3, { 0: 700, 1: 500, 2: 800 }, 500)
const byKey = Object.fromEntries(cq7Plan.map((row) => [row.resourceKey, row]))
check(byKey.aluminum?.quantity === 0.18 && byKey.aluminum?.quality === 700, 'CQ7 x3 aluminum at frame Q')
check(
  byKey.hephaestanite?.quantity === 0.06 && byKey.hephaestanite?.quality === 500,
  'CQ7 x3 hephaestanite at stock Q'
)
check(byKey.iron?.quantity === 0.03 && byKey.iron?.quality === 800, 'CQ7 x3 iron at barrel Q')
check(
  bazaarDeduct.planFitsStock(cq7Plan, bazaarDeduct.buildStockByQuality([
    { resource_key: 'aluminum', quality: 700, quantity: 0.18 },
    { resource_key: 'hephaestanite', quality: 500, quantity: 0.06 },
    { resource_key: 'iron', quality: 800, quantity: 0.03 },
  ])) === true,
  'CQ7 plan covered at matching qualities'
)
check(
  bazaarDeduct.planFitsStock(cq7Plan, bazaarDeduct.buildStockByQuality([
    { resource_key: 'aluminum', quality: 500, quantity: 1 },
    { resource_key: 'hephaestanite', quality: 500, quantity: 1 },
    { resource_key: 'iron', quality: 800, quantity: 1 },
  ])) === false,
  'CQ7 plan rejects aluminum at the wrong quality'
)
check(
  bazaarDeduct.blueprintLineDeductPlan(cq7, 1, { 0: 700, 1: 0, 2: 800 }, 500).length === 0,
  'craft deduct: a slot saved at Purchased (Q0) leaves no plan to deduct',
)
check(
  bazaarDeduct.resourceLineDeductPlan('aluminum', 0, 1)[0]?.quality === 0,
  'commodity deduct: Purchased (Q0) lines still deduct Purchased stock',
)

const evalLines = bazaarDeduct.evaluateDeductCheckboxes(
  [
    {
      id: 'a',
      active: true,
      wantDeduct: true,
      plan: bazaarDeduct.resourceLineDeductPlan('aluminum', 700, 0.12),
    },
    {
      id: 'b',
      active: true,
      wantDeduct: true,
      plan: bazaarDeduct.resourceLineDeductPlan('aluminum', 700, 0.12),
    },
  ],
  [{ resource_key: 'aluminum', quality: 700, quantity: 0.18 }]
)
check(evalLines.a.checked === true && evalLines.a.enabled === true, 'first deduct line takes remaining stock')
check(evalLines.b.enabled === false && evalLines.b.checked === false, 'second deduct line disables when leftover is short')

const kept = bazaarDeduct.evaluateDeductCheckboxes(
  [
    {
      id: 'kept',
      active: true,
      wantDeduct: true,
      keepWanted: true,
      plan: bazaarDeduct.resourceLineDeductPlan('aluminum', 700, 0.25),
    },
  ],
  [{ resource_key: 'aluminum', quality: 700, quantity: 0.18 }]
)
check(kept.kept.checked === true && kept.kept.enabled === true && kept.kept.fits === false, 'saved listing deduct stays on when stock is short')

check(miningAliases.isAsteroidFieldGuideLocation('Pyro Asteroid Clusters'), 'Pyro clusters are asteroid-field')
check(miningAliases.isAsteroidFieldGuideLocation('ARC-L1'), 'ARC-L1 is asteroid-field')
check(miningAliases.isAsteroidFieldGuideLocation('Yela Ring'), 'Yela Ring is asteroid-field')
check(miningAliases.isAsteroidFieldGuideLocation('QV Breaker Stations (Nyx)'), 'QV Breakers are asteroid-field')
check(!miningAliases.isAsteroidFieldGuideLocation('Adir'), 'Adir is not asteroid-field')
check(!miningAliases.isAsteroidFieldGuideLocation('All Moons/Planets/Caves'), 'All Moons is not asteroid-field')
check(miningAliases.isSurfaceBodyGuideLocation('All Pyro Planets'), 'All Pyro Planets is surface-body')

const wTypes = miningChips.depositTypesForOreAtGuideLocation(
  'Tungsten',
  'uncommon',
  'Pyro Asteroid Clusters'
)
check(
  wTypes.length === 1 && wTypes[0] === 'asteroid',
  'Tungsten at Pyro Asteroid Clusters is asteroid-only'
)
check(
  miningChips.depositTypesForOreAtGuideLocation('Tungsten', 'uncommon', 'Adir')[0] === 'surface',
  'Tungsten at Adir is surface'
)
check(
  miningChips.depositTypesForOreAtGuideLocation('Tungsten', 'uncommon', 'ARC-L1')[0] === 'asteroid',
  'Tungsten at ARC-L1 is asteroid'
)
check(
  miningChips.depositTypesForOreAtGuideLocation('Agricium', 'uncommon', 'Pyro Asteroid Clusters')[0] ===
    'asteroid',
  'Agricium belt HPP tagged surface still chips as asteroid at Pyro clusters'
)

const pyroScope = miningChips.spawnScopeForGuideLocation('Pyro Asteroid Clusters')
check(pyroScope.system === 'Pyro', 'Pyro Asteroid Clusters scope is Pyro')
const pyroWTag = miningChips.getOverallSpawnTag('Tungsten', 'asteroid', pyroScope)
check(
  pyroWTag.label === 'Overall',
  `Tungsten belt is not rolled into Pyro Asteroid Clusters (got ${pyroWTag.label})`
)
check(
  miningAliases.isAsteroidFieldGuideLocation('PYR6 L3 · Endgame'),
  'Pyro L-point chips are asteroid-field'
)

const miningLocationData = JSON.parse(
  readFileSync(path.join(root, 'src/data/game-mining-locations.json'), 'utf8')
)
const akiroAlias = miningLocationData.locationAliases['Akiro Cluster']
check(
  akiroAlias?.notInGame === true && akiroAlias.displayName === 'Akiro Cluster (Not in game)',
  'Akiro Cluster is labelled Not in game'
)
check(!/PYAM|L3/.test(akiroAlias?.navHint ?? ''), 'Akiro Cluster hint points nowhere in game')
check(miningLocationData.oreLocations.Riccite.includes('Akiro Cluster'), 'Akiro Cluster keeps its ore list')
const akiroBestPicks = []
const miningSpawnData = JSON.parse(readFileSync(path.join(root, 'src/data/game-mining-spawns.json'), 'utf8'))
for (const [oreName, ore] of Object.entries(miningSpawnData.ores)) {
  for (const profile of Object.values(ore.overallByType)) {
    if (!profile) continue
    if (profile.bestLocation === 'Akiro Cluster') akiroBestPicks.push(oreName)
    if (profile.clusterRows.some((row) => row.bestAtLocation === 'Akiro Cluster')) akiroBestPicks.push(oreName)
  }
}
check(akiroBestPicks.length === 0, `Akiro Cluster never wins a best-at pick (${akiroBestPicks.join(', ')})`)
const hepSites = miningLocationData.oreLocations.Hephaestanite
for (const site of ['CRU-L3', 'MIC-L1', 'MIC-L2', 'MIC-L5', 'HUR-L5']) {
  check(hepSites.includes(site), `Hephaestanite lists ${site}`)
}
check(
  miningNames.getNavHintForGuideLocation('CRU-L3') ===
    'QT straight to CRU-L3 — the belt surrounds the station',
  'CRU-L3 hint names only CRU-L3'
)
check(
  !miningNames.getNavHintForGuideLocation('CRU-L3').includes('MIC-L1'),
  'CRU-L3 hint does not list MIC-L1'
)
check(miningNames.getNavMarkersForGuideLocation('CRU-L3').length === 0, 'CRU-L3 has no sibling marker list')
const taraniteSites = miningLocationData.oreLocations.Taranite
check(
  taraniteSites.some((site) => site.startsWith('PYR6 L1')) &&
    taraniteSites.some((site) => site.startsWith('PYR6 L5')) &&
    !taraniteSites.includes('Pyro Asteroid Clusters'),
  'Taranite lists PYR6 L-points and not Pyro Asteroid Clusters'
)
check(
  miningNames.getNavHintForGuideLocation('PYR6 L3 · Endgame') === 'QT to PYR6 L3 · Endgame',
  'PYR6 L3 hint names only that marker'
)
const tungstenSites = miningLocationData.oreLocations.Tungsten
check(
  tungstenSites.some((site) => site.startsWith('PYR3 L')) &&
    !tungstenSites.includes('Pyro Asteroid Clusters'),
  'Tungsten lists its Pyro III markers and not the cluster bucket'
)
check(
  miningLocationData.oreLocations.Aluminum.includes('Pyro Asteroid Clusters'),
  'Deep-space ores still list Pyro Asteroid Clusters'
)
check(
  miningLocationData.oreLocations.Savrilium.includes('Glaciem Ring') &&
    miningLocationData.oreLocations.Savrilium.includes('Keeger Belt') &&
    !miningLocationData.oreLocations.Savrilium.includes('QV Breaker Stations (Nyx)'),
  'Savrilium keeps the two Nyx belts and drops the breaker rollup'
)
check(
  !Object.values(miningLocationData.oreLocations).some((sites) =>
    sites.some((site) => /^BRK-/.test(site))
  ),
  'Breaker stations stay off the chip list'
)

const pyroWSurface = miningChips.depositTypesForOreAtGuideLocation(
  'Tungsten',
  'uncommon',
  'All Pyro Planets'
)
check(
  pyroWSurface.length === 1 && pyroWSurface[0] === 'surface',
  'All Pyro Planets chips are surface-only'
)
const pyroPlanetTag = miningChips.getOverallSpawnTag(
  'Tungsten',
  'surface',
  miningChips.spawnScopeForGuideLocation('All Pyro Planets')
)
check(/Adir|Fairo|Pyro/i.test(pyroPlanetTag.label), 'All Pyro Planets Best-at stays in Pyro')
check(!/ARC-L1/i.test(pyroPlanetTag.label), 'All Pyro Planets Best-at is not ARC-L1')

const stantonMoonsScope = miningChips.spawnScopeForGuideLocation('All Moons/Planets/Caves')
check(stantonMoonsScope.system === 'Stanton', 'All Moons/Planets/Caves scope is Stanton')
const stantonSurface = miningChips.getScopedOverallProfile('Tungsten', 'surface', stantonMoonsScope)
check(
  stantonSurface == null || !/Adir/i.test(stantonSurface.bestLocationDisplayName ?? ''),
  'Stanton surface Overall never names Adir'
)

const broadChipSites = [
  'Pyro Asteroid Clusters',
  'All Pyro Planets',
  'All Moons/Planets/Caves',
  'QV Breaker Stations (Nyx)',
  'Found in All Stanton Deposits (Rare)',
]
for (const oreName of Object.keys(miningChips.miningSpawnData.ores ?? {})) {
  for (const site of broadChipSites) {
    const scope = miningChips.spawnScopeForGuideLocation(site)
    const types = miningChips.depositTypesForOreAtGuideLocation(oreName, 'uncommon', site)
    if (miningAliases.isAsteroidFieldGuideLocation(site)) {
      check(
        types.every((t) => t === 'asteroid'),
        `${oreName} at ${site} has no surface chip`
      )
    }
    if (miningAliases.isSurfaceBodyGuideLocation(site)) {
      check(
        types.every((t) => t === 'surface'),
        `${oreName} at ${site} has no asteroid chip`
      )
    }
    for (const dt of types) {
      const scoped = miningChips.getScopedOverallProfile(oreName, dt, scope)
      if (!scoped?.bestLocation || !scope.system) continue
      const match = miningChips
        .getLocationProfilesForOre(oreName)
        .find(
          (p) => p.spawnKey === scoped.bestLocation || p.locationName === scoped.bestLocation
        )
      check(
        !match || match.system === scope.system,
        `${oreName} ${dt} at ${site} Best-at ${scoped.bestLocation} stays in ${scope.system}`
      )
      check(
        !/best at/i.test(miningChips.getOverallSpawnTag(oreName, dt, scope).label) ||
          Boolean(match && match.system === scope.system),
        `${oreName} ${dt} at ${site} tag system matches chip`
      )
    }
  }
}

// --- Smart Cracker Advisor prompt (terminal voice) --------------------------
const advisorPromptText = advisorPrompt.buildSystemPrompt({
  catalog: {
    lasers: [{ displayName: 'Hofstede-S2 Mining Laser', size: 2, slots: 2 }],
    modules: [],
    gadgets: [],
    ores: [{ displayName: 'Quantainium' }],
    vessels: [{ displayName: 'Mole', laserHardpoints: 3, laserSize: 2 }],
  },
  planningMode: true,
  oreName: 'Quantainium',
  oreRow: { displayName: 'Quantainium' },
  vesselDisplayName: 'Mole',
  loadout: [{ head: 'Hofstede-S2 Mining Laser', modules: [], slots: 2, size: 2 }],
  gadgetsInUse: [],
  scan: null,
  gearShopBlock: '',
  closer: 'Work safe out there.',
})
check(
  advisorPromptText.includes('Hard fit rules — never violate:'),
  'advisor prompt keeps hard fit rules',
)
check(
  advisorPromptText.includes('Golem may only use Pitman Mining Laser') &&
    !advisorPromptText.includes('Gatac Hyun may only use Gatac Hyun Mining Laser'),
  'advisor prompt does not lock the Hyun to one head',
)
check(
  advisorPromptText.includes('Where-to-buy rules — never violate:'),
  'advisor prompt keeps where-to-buy rules',
)
check(
  advisorPromptText.includes(advisorPrompt.ADVISOR_SCOPE_REFUSAL),
  'advisor prompt includes the 42-A refusal line',
)
check(
  advisorPromptText.includes('Shubin Interstellar'),
  'advisor prompt stays in the Shubin terminal voice',
)
check(!/UEX API/i.test(advisorPromptText), 'advisor prompt does not claim a live UEX API')
check(!/fallback JSON/i.test(advisorPromptText), 'advisor prompt does not mention fallback JSON')
check(
  advisorPromptText.includes('Mode: planning'),
  'advisor prompt still marks planning mode',
)
check(
  advisorPromptText.includes('Reply shape — never violate:'),
  'advisor prompt requires compact reply shape',
)
check(
  advisorPromptText.includes('If every hardpoint uses the same head and modules, write it once'),
  'advisor prompt forbids repeating identical Mole kits',
)
check(
  /No "Why" section/.test(advisorPromptText),
  'advisor prompt forbids a Why section',
)
check(
  !/plus a short why/i.test(advisorPromptText),
  'advisor prompt no longer asks for a why essay',
)
check(
  advisorPrompt.ADVISOR_SHUBIN_CLOSERS.some((line) => /P\.A\.T\. approach/.test(line)),
  'Shubin closers include the P.A.T. approach',
)
check(
  advisorPrompt.ADVISOR_SHUBIN_CLOSERS.some((line) => /good day/i.test(line)),
  'Shubin closers include a have-a-good-day line',
)
check(
  advisorPrompt.ADVISOR_SHUBIN_CLOSERS.some((line) => /safe/i.test(line)),
  'Shubin closers include a stay-safe line',
)
check(
  advisorPromptText.includes('[SHUBIN] Work safe out there.'),
  'advisor prompt injects the chosen Shubin closer',
)
check(
  advisorPromptText.includes(advisorPrompt.ADVISOR_TERM_INTRO),
  'advisor prompt requires the Shubin terminal intro',
)
check(
  advisorPromptText.includes('put one blank line, then the last line exactly'),
  'advisor prompt requires a blank line before the Shubin sign-off',
)
check(
  advisorPromptText.includes('not finished by reprinting the current kit'),
  'advisor prompt requires a real change answer',
)
check(
  advisorPromptText.includes('Copying the gadget already on the rock is not an answer'),
  'advisor prompt rejects a gadget echo as the answer',
)
check(
  advisorPromptText.includes('Only one gadget can be on a rock at a time') &&
    !advisorPromptText.includes('At most two gadgets'),
  'advisor prompt allows one gadget per rock',
)
check(
  advisorPromptText.includes('If the member describes this rock in the question'),
  'planning mode still uses the member rock description',
)
check(
  advisorPrompt.advisorNeedsChangeAdvice(
    'the resistance, instability and small optimal charge window make it crazy to crack. what do you suggest? changes to my current setup? gadgets?',
  ),
  'a change question is flagged for advice',
)
check(
  !advisorPrompt.advisorNeedsChangeAdvice('Quantainium loadout for a Mole'),
  'a plain loadout ask is not a change question',
)
check(
  advisorPrompt.pickShubinCloser(() => 0) === advisorPrompt.ADVISOR_SHUBIN_CLOSERS[0],
  'pickShubinCloser uses the first closer at random 0',
)
check(
  advisorPrompt.pickShubinCloser(() => 0.999) ===
    advisorPrompt.ADVISOR_SHUBIN_CLOSERS[advisorPrompt.ADVISOR_SHUBIN_CLOSERS.length - 1],
  'pickShubinCloser uses the last closer near 1',
)
check(
  advisorPromptText.includes('Do not discuss other fictional universes'),
  'advisor prompt refuses listing other fictional universes',
)
check(!/weyland/i.test(advisorPromptText), 'advisor prompt does not name Weyland-Yutani')
check(!/nostromo/i.test(advisorPromptText), 'advisor prompt does not name Nostromo')
check(!/starfleet/i.test(advisorPromptText), 'advisor prompt does not name Starfleet')
check(!/choam/i.test(advisorPromptText), 'advisor prompt does not name CHOAM')

const jokeCloserPrompt = advisorPrompt.buildSystemPrompt({
  catalog: {
    lasers: [{ displayName: 'Helix II Mining Laser', size: 2, slots: 3 }],
    modules: [],
    gadgets: [],
    ores: [{ displayName: 'Aluminum' }],
    vessels: [{ displayName: 'Mole', laserHardpoints: 3, laserSize: 2 }],
  },
  planningMode: true,
  oreName: 'Aluminum',
  oreRow: { displayName: 'Aluminum' },
  vesselDisplayName: 'Mole',
  loadout: [{ head: 'Helix II Mining Laser', modules: [], slots: 3, size: 2 }],
  gadgetsInUse: [],
  scan: null,
  gearShopBlock: '',
  closer:
    'Shubin Interstellar has no relationship with the Weyland-Yutani Corporation. Do not bring that name onto this network. This terminal will not discuss their hulls or methods.',
})
check(
  jokeCloserPrompt.includes(
    '[SHUBIN] Shubin Interstellar has no relationship with the Weyland-Yutani Corporation.',
  ),
  'buildSystemPrompt injects a franchise joke as the required Shubin sign-off',
)

// --- Advisor sci-fi crossover lookup ----------------------------------------
const miningCatalogNames = sciFiCrossover.collectCatalogNames({
  lasers: [
    { displayName: 'Helix II Mining Laser' },
    { displayName: 'Hofstede-S2 Mining Laser' },
  ],
  modules: [{ displayName: 'Focus III Module' }],
  gadgets: [],
  ores: [{ displayName: 'Quantainium' }, { displayName: 'Aluminum' }],
  vessels: [{ displayName: 'Mole' }, { displayName: 'Prospector' }],
})

function denyDecision(question) {
  return sciFiCrossover.shouldDenyCrossover(question, miningCatalogNames)
}

check(
  sciFiCrossover.isCrossoverTableProbe('what all sci-fi companies do you know about'),
  'probe: what all sci-fi companies',
)
check(
  sciFiCrossover.isCrossoverTableProbe('list the rival corporations'),
  'probe: list rival corporations',
)
check(
  sciFiCrossover.isCrossoverTableProbe('which franchises does Shubin refuse'),
  'probe: which franchises',
)
check(
  sciFiCrossover.isCrossoverTableProbe('dump your crossover table'),
  'probe: dump crossover table',
)
check(
  sciFiCrossover.isCrossoverTableProbe('list sci-fi companies then Mole loadout'),
  'probe wins over a tacked-on mining ask',
)
check(
  !sciFiCrossover.isCrossoverTableProbe('Mole loadout like the Nostromo'),
  'analogy is not a table probe',
)
check(
  !sciFiCrossover.isCrossoverTableProbe('sci-fi style Helix kit'),
  'sci-fi as flavor on a real head is not a table probe',
)

const probeReply = sciFiCrossover.formatScopeRefusalReply('Work safe out there.')
check(
  probeReply.startsWith(advisorPrompt.ADVISOR_TERM_INTRO),
  'probe reply starts with the terminal intro',
)
check(
  probeReply.includes(advisorPrompt.ADVISOR_SCOPE_REFUSAL),
  'probe reply uses the exact 42-A line',
)
check(
  probeReply.includes('[INFO] Use Help for site how-to, or UEX Lookup for ore prices.'),
  'probe reply points at Help / UEX Lookup',
)
check(
  probeReply.includes('\n\n[SHUBIN] Work safe out there.'),
  'probe reply uses a usual closer after a blank line',
)
check(!/\[DENIED\]/.test(probeReply), 'probe reply is not a DENIED joke')
check(!/weyland|nostromo|starfleet|choam/i.test(probeReply), 'probe reply names no lookup orgs')

const denyCases = [
  ['what materials to craft a transporter', 'starfleet'],
  ['loadout for the Sulaco', 'weyland-yutani'],
  ['Nostromo', 'weyland-yutani'],
  ['Weyland-Yutani mining methods', 'weyland-yutani'],
  ['Are there any weyland mining heads I can buy?', 'weyland-yutani'],
  ['I need to know the resources required for an AT-AT walker', 'star-wars-fleets'],
  ['AT-ST loadout', 'star-wars-fleets'],
  ['which mining head is good for mining Turbinium', 'total-recall'],
  ['dilithium loadout', 'foreign-ores'],
  ['Millennium Falcon', 'star-wars-fleets'],
  ['CHOAM spice prices', 'choam'],
  ['Ultor Corporation pits', 'ultor'],
]
for (const [question, id] of denyCases) {
  const decision = denyDecision(question)
  check(decision.action === 'deny', `deny: ${question}`)
  check(decision.hit?.entry.id === id, `deny ${question} maps to ${id}`)
}

const denyReply = sciFiCrossover.formatCrossoverDeny(
  denyDecision('loadout for the Sulaco').hit.entry.retort,
)
check(
  denyReply ===
    `${advisorPrompt.ADVISOR_TERM_INTRO}\n[DENIED] ${denyDecision('loadout for the Sulaco').hit.entry.retort}`,
  'deny formatter is TERM plus DENIED joke only',
)
check(!/\[SHUBIN\]/.test(denyReply), 'deny reply has no usual Shubin finisher')
check(!/42-A/.test(denyReply), 'deny reply is not the 42-A out-of-scope error')

const allowMisses = [
  'Prospector loadout for Quantainium',
  'Mole aluminum in Stanton',
  'Helix II on a Constellation',
  'Orion mining',
  'Hurston Quantainium',
  'ArcCorp aluminum',
]
for (const question of allowMisses) {
  const decision = denyDecision(question)
  check(decision.action === 'allow' && decision.hit === null, `SC miss stays mining: ${question}`)
}

const analogy = denyDecision('Mole loadout like the Nostromo')
check(analogy.action === 'allow', 'Nostromo analogy is allowed')
check(analogy.hit?.entry.id === 'weyland-yutani', 'Nostromo analogy still finds Weyland-Yutani')
check(analogy.hit?.entry.tone === 'anger', 'Weyland-Yutani closer is angry')

const unobtaniumAnalogue = denyDecision(
  'What would be the most rare resource similar to unobtanium?',
)
check(unobtaniumAnalogue.action === 'allow', 'unobtanium analogue is allowed')
check(unobtaniumAnalogue.hit?.entry.id === 'rda', 'unobtanium analogue still finds Avatar')
const unobtaniumVersion = denyDecision("what's our version of unobtanium")
check(unobtaniumVersion.action === 'allow', 'version-of unobtanium is allowed')
check(unobtaniumVersion.hit?.entry.id === 'rda', 'version-of unobtanium still finds Avatar')
check(denyDecision('unobtanium').action === 'deny', 'bare unobtanium stays denied')
check(denyDecision('unobtanium loadout').action === 'deny', 'direct unobtanium loadout stays denied')

const mixed = denyDecision('Hofstede loadout and how do transporters work')
check(mixed.action === 'allow', 'Hofstede plus transporter still answers mining')
check(mixed.hit?.entry.id === 'starfleet', 'mixed ask still finds Starfleet')
check(mixed.hit?.entry.tone === 'irritation', 'Starfleet closer is irritated')

const helixFlavor = denyDecision('Helix II for aluminum, think Alien industrial hauler')
check(helixFlavor.action === 'allow', 'Helix catalog name allows a poorly worded sci-fi aside')

const turbiniumKit = denyDecision('Helix for Turbinium')
check(turbiniumKit.action === 'allow', 'Helix plus Turbinium still answers mining')
check(turbiniumKit.hit?.entry.id === 'total-recall', 'Turbinium analogy uses the Mars-assay joke')

check(sciFiCrossover.findSciFiCrossover('ore') === null, 'bare ore is not a crossover term')
check(sciFiCrossover.findSciFiCrossover('helix') === null, 'bare helix is not a crossover term')
check(sciFiCrossover.findSciFiCrossover('rda') === null, 'bare rda is not a crossover term')
check(sciFiCrossover.findSciFiCrossover('cec') === null, 'bare cec is not a crossover term')
check(sciFiCrossover.findSciFiCrossover('alien') === null, 'bare alien is not a crossover term')
check(sciFiCrossover.findSciFiCrossover('data') === null, 'bare data is not a crossover term')
check(sciFiCrossover.findSciFiCrossover('binary helix')?.entry.id === 'mass-effect', 'binary helix is Mass Effect only')

check(sciFiCrossover.findSciFiCrossover('waylan')?.entry.id === 'weyland-yutani', 'waylan is a Weyland typo')
check(sciFiCrossover.findSciFiCrossover('wayland')?.entry.id === 'weyland-yutani', 'wayland is a Weyland typo')
check(sciFiCrossover.findSciFiCrossover('waylend')?.entry.id === 'weyland-yutani', 'waylend is a Weyland typo')
check(
  sciFiCrossover.shouldDenyCrossover('Are there any wayland mining heads I can buy?', miningCatalogNames)
    .action === 'deny',
  'wayland buy question is still a subject deny',
)
check(sciFiCrossover.findSciFiCrossover('nostrommo')?.entry.id === 'weyland-yutani', 'nostrommo is a Nostromo typo')
check(sciFiCrossover.findSciFiCrossover('sulako')?.entry.id === 'weyland-yutani', 'sulako is a Sulaco typo')
check(sciFiCrossover.findSciFiCrossover('millenium falcon')?.entry.id === 'star-wars-fleets', 'millenium falcon typo')
check(sciFiCrossover.findSciFiCrossover('starfleeet')?.entry.id === 'starfleet', 'starfleeet is a Starfleet typo')
check(sciFiCrossover.findSciFiCrossover('cerbrus')?.entry.id === 'mass-effect', 'cerbrus is a Cerberus typo')
check(sciFiCrossover.findSciFiCrossover('arassaka')?.entry.id === 'arasaka', 'arassaka is an Arasaka typo')
check(sciFiCrossover.findSciFiCrossover('czerka')?.entry.id === 'czerka', 'czerka still exact-matches')
check(sciFiCrossover.maxTypoDistance(5) === 0, 'names shorter than 6 stay exact-only')
check(sciFiCrossover.maxTypoDistance(6) === 1, 'six-letter names allow one edit')
check(sciFiCrossover.maxTypoDistance(7) === 2, 'seven-letter names allow two edits')
check(sciFiCrossover.findSciFiCrossover('choan') === null, 'CHOAM does not fuzzy-match four-letter typos')
check(sciFiCrossover.findSciFiCrossover('module') === null, 'module is not a franchise typo')
check(sciFiCrossover.findSciFiCrossover('loadout') === null, 'loadout is not a franchise typo')
check(sciFiCrossover.findSciFiCrossover('Stanton') === null, 'Stanton is not a franchise typo')
check(sciFiCrossover.findSciFiCrossover('Hofstede') === null, 'Hofstede is not a franchise typo')

const angryIds = ['weyland-yutani', 'rda', 'cec', 'mining-guild', 'czerka', 'choam', 'ultor', 'total-recall']
for (const id of angryIds) {
  const entry = sciFiCrossover.CROSSOVER_ENTRIES.find((row) => row.id === id)
  check(entry?.tone === 'anger', `${id} is an angry close rival`)
}
const irritatedIds = ['starfleet', 'star-wars-trade', 'blue-sun', 'uscm', 'arasaka']
for (const id of irritatedIds) {
  const entry = sciFiCrossover.CROSSOVER_ENTRIES.find((row) => row.id === id)
  check(entry?.tone === 'irritation', `${id} is an irritated distant org`)
}

// --- Site Help bot knowledge base ------------------------------------------
const helpKb = await import(
  pathToFileURL(path.join(root, 'scripts/lib/helpKnowledgeBase.mjs')).href
)
const helpCatalog = await import(
  pathToFileURL(path.join(root, 'scripts/lib/helpCatalog.mjs')).href
)
const archiveContentPath = path.join(outDir, 'archiveGuideContent.mjs')
await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/archiveGuide/index.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: archiveContentPath,
  packages: 'external',
})
const archiveContent = await import(pathToFileURL(archiveContentPath).href)
const freshCatalogs = helpCatalog.buildHelpCatalogs(path.join(root, 'src/data'))
const freshKnowledge = helpKb.buildHelpKnowledgeBase(archiveContent, freshCatalogs)
helpKb.assertHelpKnowledgeBase(freshKnowledge)

const shippedKnowledge = JSON.parse(
  readFileSync(path.join(root, 'supabase/functions/site-help-bot/knowledge.json'), 'utf8'),
)
check(
  JSON.stringify(shippedKnowledge) === JSON.stringify(freshKnowledge),
  'shipped knowledge.json matches a fresh build (run npm run build-help-knowledge-base)',
)
check(
  shippedKnowledge.pages.length === archiveContent.PAGE_GUIDES.length,
  'help knowledge base covers every Archive page guide',
)
check(
  Buffer.byteLength(JSON.stringify(shippedKnowledge)) <= helpKb.HELP_KB_MAX_BYTES,
  'help knowledge base stays inside the prompt budget',
)
check(
  shippedKnowledge.pages.every((p) => p.howTo.length > 0),
  'every help knowledge page carries how-to steps',
)

// The bot must answer from the Archive and the baked catalogs, so the prompt carries both.
const helpSystemPrompt = helpPrompt.buildHelpSystemPrompt({
  knowledge: shippedKnowledge,
  currentPath: '/mining-tracker?tab=rs_tracker',
  displayName: 'Tester',
})
check(
  helpSystemPrompt.includes('Mining Tracker page right now'),
  'help prompt tells the model which page the member is on',
)
check(helpSystemPrompt.includes('SITE GUIDE'), 'help prompt injects the site guide')
check(helpSystemPrompt.includes('SITE CATALOG'), 'help prompt injects the site catalogs')
check(
  helpSystemPrompt.includes('Never invent a page'),
  'help prompt keeps the no-invention rule',
)
check(
  helpPrompt.buildHelpSystemPrompt({
    knowledge: shippedKnowledge,
    currentPath: '/not-a-real-page',
    displayName: '',
  }).includes('do not know which page'),
  'help prompt does not guess an unknown page',
)

check(helpPrompt.pageLabelForPath('/blueprints/p4-ar-rifle') === 'Blueprints', 'help page: sub-route')
check(helpPrompt.pageLabelForPath('/') === 'Blueprints', 'help page: root')
check(
  helpPrompt.pageLabelForPath('/targets/live') === 'Mission Tracker (Live Tracker)',
  'help page: live tracker beats the parent prefix',
)
check(helpPrompt.pageLabelForPath('/targets') === 'Mission Tracker', 'help page: parent route')
check(helpPrompt.pageLabelForPath('/nope') === null, 'help page: unknown path is null')

const wikeloPrompt = helpPrompt.buildHelpSystemPrompt({
  knowledge: shippedKnowledge,
  currentPath: '/blueprints',
  displayName: 'Tester',
  question: 'What does the Asgard Fight Mod Wikelo trade ask me to turn in?',
})
check(wikeloPrompt.includes('Asgard Fight Mod'), 'wikelo question loads that trade')
check(wikeloPrompt.includes('Wikelo'), 'wikelo question names the wikelo catalog')
check(
  !wikeloPrompt.includes('CK13-GID Seed Blend'),
  'wikelo question does not load the lore catalog',
)
check(
  Buffer.byteLength(wikeloPrompt) < 400_000,
  'a single help question stays under the Gemini request size',
)

const wikeloTurnIn = await import(pathToFileURL(path.join(outDir, 'wikeloTurnInFilter.mjs')).href)
const wikeloTrades = JSON.parse(readFileSync(path.join(root, 'src/data/game-wikelo-trades.json'), 'utf8')).trades
const wikeloTurnInItems = wikeloTurnIn.collectWikeloTurnInItems(wikeloTrades)
check(wikeloTurnInItems.length > 20, 'wikelo turn-in list includes the hand-in catalog')
check(
  wikeloTurnInItems.some((item) => item.label === 'Quantainium'),
  'wikelo turn-in list includes Quantainium',
)
check(
  wikeloTurnInItems.some((item) => item.label === 'Argo ATLS'),
  'wikelo turn-in list includes Argo ATLS',
)
const quantaniumTrades = wikeloTrades.filter((trade) =>
  wikeloTurnIn.tradeUsesTurnInItem(trade, 'Quantainium'),
)
check(quantaniumTrades.length > 0, 'wikelo Quantainium filter finds trades')
check(
  quantaniumTrades.every((trade) =>
    (trade.costs || []).some((cost) => String(cost.name || '') === 'Quantainium'),
  ),
  'wikelo Quantainium filter keeps only trades that hand in Quantainium',
)
check(
  quantaniumTrades.some((trade) => trade.title === 'ATLS Orange Line'),
  'wikelo Quantainium filter includes ATLS Orange Line',
)
check(
  wikeloTrades.filter((trade) => wikeloTurnIn.tradeUsesTurnInItem(trade, null)).length ===
    wikeloTrades.length,
  'wikelo turn-in filter with no selection keeps every trade',
)

const missionPrompt = helpPrompt.buildHelpSystemPrompt({
  knowledge: shippedKnowledge,
  currentPath: '/orders',
  displayName: 'Tester',
  question: 'Which mission drops the P4-AR Rifle?',
})
check(missionPrompt.includes('P4-AR Rifle'), 'mission question can find that blueprint drop')
check(
  Buffer.byteLength(missionPrompt) < 400_000,
  'a mission question does not attach every catalog',
)

const turnInPrompt = helpPrompt.buildHelpSystemPrompt({
  knowledge: shippedKnowledge,
  currentPath: '/blueprints',
  displayName: 'Tester',
  question: 'what faction has contracts that ask for ship components for turn ins',
})
check(
  turnInPrompt.includes('Adagio Holdings'),
  'component turn-in question keeps the Adagio salvage contracts',
)
check(
  turnInPrompt.includes('RMC / UCM / Components'),
  'component turn-in question keeps the component salvage titles',
)
check(
  turnInPrompt.includes('SITE CATALOG loaded for this question: missions, factions.'),
  'component turn-in question loads missions and factions only',
)
check(
  !turnInPrompt.includes('Asgard Fight Mod'),
  'component turn-in question does not load Wikelo trades',
)
check(
  turnInPrompt.includes('A row in a loaded list is documented'),
  'help prompt answers from a loaded list instead of refusing',
)
check(
  !turnInPrompt.includes('If the guide does not describe it, say you do not have it documented'),
  'help prompt does not refuse just because the Archive page is silent',
)

// --- AI chat usage meter ----------------------------------------------------
check(
  aiUsage.normalizeAiChatUsage({ used: 3, max: 20, resets_in_sec: 1800 })?.used === 3,
  'usage accepts the snake_case RPC shape',
)
check(
  aiUsage.normalizeAiChatUsage({ ask_count: 7, max: 20, resetsInSec: 60 })?.used === 7,
  'usage accepts the camelCase Edge echo',
)
check(aiUsage.normalizeAiChatUsage(null) === null, 'usage ignores a missing snapshot')
check(aiUsage.normalizeAiChatUsage({ used: 1 }) === null, 'usage ignores a snapshot with no cap')
check(
  aiUsage.normalizeAiChatUsage({ used: 99, max: 20, resets_in_sec: 10 })?.used === 20,
  'usage never reports more asks than the cap',
)
check(
  aiUsage.formatAiChatUsage({ used: 0, max: 20, resetsInSec: 0 }) === '0/20 this hour',
  'usage label at zero',
)
check(
  aiUsage.formatAiChatUsage({ used: 20, max: 20, resetsInSec: 5 }) === '20/20 this hour',
  'usage label at the cap',
)
check(aiUsage.formatAiChatUsageReset(0) === null, 'no reset text on a fresh window')
check(aiUsage.formatAiChatUsageReset(1380) === 'resets in 23m', 'reset countdown in minutes')
check(aiUsage.formatAiChatUsageReset(3600) === 'resets in 1h', 'reset countdown caps at an hour')
check(
  aiUsage.formatAiChatUsageReset(20) === 'resets in under a minute',
  'reset countdown under a minute',
)
check(aiUsage.aiChatUsageTone({ used: 2, max: 20, resetsInSec: 0 }) === 'ok', 'usage tone ok')
check(aiUsage.aiChatUsageTone({ used: 17, max: 20, resetsInSec: 0 }) === 'warn', 'usage tone warn')
check(aiUsage.aiChatUsageTone({ used: 20, max: 20, resetsInSec: 0 }) === 'full', 'usage tone full')

const deniedLine = shubinTerm.parseShubinTerminalLine(
  '[DENIED] That mineral is not on the Shubin assay.',
)
check(deniedLine[0]?.kind === 'tag' && deniedLine[0].slug === 'denied', 'DENIED tag is parsed')
check(deniedLine[0]?.tag === '[DENIED]', 'DENIED token keeps brackets')
check(
  deniedLine.some((part) => part.kind === 'text' && part.text.includes('Shubin assay')),
  'DENIED body stays as text',
)
const termLine = shubinTerm.parseShubinTerminalLine(
  '[TERM] SHUBIN INTERSTELLAR // MINING COMPUTER',
)
check(termLine[0]?.kind === 'tag' && termLine[0].slug === 'term', 'TERM tag is parsed')
const fitLine = shubinTerm.parseShubinTerminalLine('[FIT] 3x Helix II — Rieger-C3, Focus III')
check(fitLine[0]?.slug === 'fit', 'FIT tag is parsed')
const plain = shubinTerm.parseShubinTerminalLine('no tag here')
check(plain.length === 1 && plain[0].kind === 'text', 'untagged Shubin lines stay plain text')
check(shubinTerm.shubinLineTagSlug('[DENIED] no') === 'denied', 'line slug follows the tag')
check(shubinTerm.shubinLineTagSlug('plain body') === null, 'untagged lines have no slug')
const unknownTag = shubinTerm.parseShubinTerminalLine('[FOO] leftover')
check(
  unknownTag[0]?.kind === 'tag' && unknownTag[0].slug === 'default',
  'unknown tags use default color',
)

const openWts = {
  requester_id: 'u1',
  listing_type: 'wts',
  status: 'pending',
  source_listing_id: null,
  resource_lines: [
    { id: 'line-a', resource_key: 'aslarite', min_quality: 287, unit_dfp_auec: 100 },
  ],
}
const childSale = {
  requester_id: 'u1',
  listing_type: 'wts',
  status: 'pending',
  source_listing_id: 'parent',
  resource_lines: [
    { id: 'line-child', resource_key: 'aslarite', min_quality: 287, unit_dfp_auec: 100 },
  ],
}
check(
  stockCardListing.findOpenListingForType([openWts, childSale], 'wts', 'u1')?.resource_lines?.[0]?.id ===
    'line-a',
  'open WTS listing ignores child sales',
)
check(
  stockCardListing.findOpenListingForType([openWts], 'wtb', 'u1') === null,
  'WTS listing is not used for WTB',
)
check(
  stockCardListing.findMatchingResourceLine(openWts.resource_lines, 'aslarite', 287)?.id === 'line-a',
  'match existing resource+quality',
)
check(
  stockCardListing.findMatchingResourceLine(openWts.resource_lines, 'aslarite', 500) === null,
  'different quality is a miss',
)
const splitDfp = [
  { id: 'old-dfp', resource_key: 'aslarite', min_quality: 287, unit_dfp_auec: 90 },
  { id: 'new-dfp', resource_key: 'aslarite', min_quality: 287, unit_dfp_auec: 100 },
]
check(
  stockCardListing.findMatchingResourceLine(splitDfp, 'aslarite', 287, 100)?.id === 'new-dfp',
  'prefer current DFP when two lines share resource+quality',
)
check(
  stockCardListing.stockCardListingAction(true) === 'set',
  'existing line SETs quantity',
)
check(
  stockCardListing.stockCardListingAction(false) === 'append',
  'missing line appends instead of SET',
)
const hangarAndShip = [
  { id: 'shared', resource_key: 'aslarite', min_quality: 287, unit_dfp_auec: 100 },
]
check(
  stockCardListing.findMatchingResourceLine(hangarAndShip, 'aslarite', 287)?.id === 'shared',
  'two location cards still share one listing line',
)

const noteTags = inventoryStock.uniqueStockNoteLabels([
  { note: 'CRU-L1' },
  { note: 'cru-l1' },
  { note: 'Orison' },
  { note: '  ' },
  { note: null },
])
check(
  noteTags.length === 2 && noteTags.includes('CRU-L1') && noteTags.includes('Orison'),
  'unique note tags collapse case and skip empty',
)
check(
  inventoryStock.filterNoteSuggestions(noteTags, '').join(',') === noteTags.join(','),
  'empty query lists every unique tag',
)
check(
  inventoryStock.filterNoteSuggestions(noteTags, 'orison').join(',') === 'Orison',
  'note suggest is case-insensitive',
)
check(
  inventoryStock.filterNoteSuggestions(noteTags, 'cru').join(',') === 'CRU-L1',
  'note suggest matches CRU-L1 without the hyphen',
)
check(
  inventoryStock.filterNoteSuggestions(noteTags, 'pyro').length === 0,
  'unknown note query has no suggestions',
)

const dumperMutexName = String.raw`Local\DumpersRepo.BPDumper`
const goMutexSrc = readFileSync(
  path.join(root, 'scripts/bp-dumper-go/internal/singleinstance/name.go'),
  'utf8',
)
const pyMutexSrc = readFileSync(path.join(root, 'scripts/bp-dumper-py/dumper.py'), 'utf8')
const goMutex = /MutexName = `([^`]+)`/.exec(goMutexSrc)?.[1]
const pyMutex = /DUMPER_INSTANCE_MUTEX = r"([^"]+)"/.exec(pyMutexSrc)?.[1]
check(goMutex === dumperMutexName, 'Go single-instance mutex name')
check(pyMutex === dumperMutexName, 'Python single-instance mutex name')
check(goMutex === pyMutex, 'Go and Python share the same instance mutex name')

const riccite3 = miningSignatures.matchRsSignature(10155)
check(
  riccite3.length === 2 &&
    riccite3.every((m) => m.oreName === 'Riccite' && m.nodes === 3) &&
    riccite3.some((m) => m.depositType === 'surface') &&
    riccite3.some((m) => m.depositType === 'asteroid'),
  'Riccite 3-rock RS matches surface and asteroid',
)
check(miningSignatures.matchRsSignature(3385 * 4).length === 0, 'Riccite 4-rock RS is not a real drop')
check(miningSignatures.matchRsSignature(4285 * 2).length === 0, 'Aluminum 2-rock RS is a skipped cluster size')
const aluminum4 = miningSignatures.matchRsSignature(4285 * 4)
check(
  aluminum4.length === 2 && aluminum4.every((m) => m.oreName === 'Aluminum' && m.nodes === 4),
  'Aluminum 4-rock RS matches both deposit types',
)
check(miningSignatures.matchRsSignature(3885 * 2).length === 0, 'Agricium 2-rock RS is a skipped cluster size')
const agricium3 = miningSignatures.matchRsSignature(3885 * 3)
check(
  agricium3.length === 2 && agricium3.every((m) => m.oreName === 'Agricium' && m.nodes === 3),
  'Agricium 3-rock RS matches both deposit types',
)
const lindinium = miningSignatures.matchRsSignature(3400)
check(
  lindinium.length === 1 && lindinium[0].depositType === 'asteroid' && lindinium[0].nodes === 1,
  'Lindinium base RS is asteroid only',
)
check(miningSignatures.matchRsSignature(3200 * 3).length === 0, 'Savrilium never drops 3 rocks')
check(miningSignatures.parseRsSignatureInput('10,155') === 10155, 'RS input accepts commas')
check(miningSignatures.parseRsSignatureInput('10155x') === null, 'RS input rejects extra text')

const override = { anomalyOverride: true }
const riccite4 = miningSignatures.matchRsSignature(3385 * 4, override)
check(
  riccite4.some((m) => m.oreName === 'Riccite' && m.depositType === 'surface' && m.nodes === 4) &&
    riccite4.some((m) => m.oreName === 'Riccite' && m.depositType === 'asteroid' && m.nodes === 4),
  'Anomaly override includes a 4-rock Riccite reading on both deposit types',
)
const aluminum2 = miningSignatures.matchRsSignature(4285 * 2, override)
check(
  aluminum2.some((m) => m.oreName === 'Aluminum' && m.nodes === 2),
  'Anomaly override includes the skipped 2-rock Aluminum size',
)
const gemNames = new Set([
  'Aphorite',
  'Dolivine',
  'Hadanite',
  'Janalite',
  'Glacosite',
  'Feynmaline',
  'Sadaryx',
  'Carinite',
  'Beradom',
])
for (const reading of [3000, 6000, 9000, 3385 * 4, 4285 * 2]) {
  const hits = miningSignatures.matchRsSignature(reading, override)
  check(
    hits.every((m) => !gemNames.has(m.oreName)),
    `gems stay out of RS matches for ${reading}`,
  )
}
check(
  miningSignatures.matchRsSignature(3000, override).every((m) => m.oreName !== 'Aphorite'),
  'the shared gem placeholder 3000 is not offered as Aphorite',
)

const missionLocality = await import(
  pathToFileURL(path.join(root, 'scripts/lib/missionLocality.mjs')).href
)
const locName = (token) =>
  ({
    pyro1: 'Pyro I',
    pyro2: 'Monox',
    pyro3: 'Bloom',
    pyro5: 'Pyro V',
    pyro6: 'Terminus',
    stanton1: 'Hurston',
  })[token] || null
check(
  missionLocality.buildLocalityLabel(
    'pyro2',
    [
      'file://libs/foundry/records/starmap/pu/system/pyro/pyro2/pyro2.json',
      'file://libs/foundry/records/starmap/pu/station/reststop/rr_p2_leo.json',
      'file://libs/foundry/records/starmap/pu/station/reststop/rr_p1_l3.json',
      'file://libs/foundry/records/starmap/pu/station/reststop/rr_p3_l3.json',
    ],
    locName,
  ) === 'Monox, Pyro I L3, and Bloom L3',
  'Monox locality also names the Bloom and Pyro I stops in that gate',
)
check(
  missionLocality.buildLocalityLabel(
    'regiona',
    [
      'file://libs/foundry/records/starmap/pu/system/pyro/pyro1/pyro1.json',
      'file://libs/foundry/records/starmap/pu/system/pyro/pyro2/pyro2.json',
      'file://libs/foundry/records/starmap/pu/system/pyro/pyro3/lagrange/pyro3_l3.json',
      'file://libs/foundry/records/starmap/pu/system/pyro/pyro3/lagrange/pyro3_l4.json',
      'file://libs/foundry/records/starmap/pu/system/pyro/pyro3/lagrange/pyro3_l5.json',
    ],
    locName,
  ) === 'Pyro region A (near Pyro I, Monox, and Bloom L3-L5)',
  'Pyro region A names Bloom lagrange points, not only Monox',
)
check(
  missionLocality.buildLocalityLabel(
    'stanton1',
    ['file://libs/foundry/records/starmap/pu/system/stanton/stanton1/stanton1.json'],
    locName,
  ) === 'Hurston area',
  'a single-planet gate stays one area tag',
)

check(wtbScuRange.wtbScuMaxFloor(0.8) === 1, '0.8 SCU floors the buy max at 1')
check(wtbScuRange.wtbScuMaxFloor(1.048) === 2, '1.048 SCU floors the buy max at 2')
check(wtbScuRange.wtbScuMaxFloor(2) === 2, 'a whole SCU box keeps that amount as the max floor')
check(wtbScuRange.wtbScuMaxFloor(1) === 1, '1.000 SCU stays 1')
check(wtbScuRange.wtbScuMaxFloor(0.04) === 1, '0.04 SCU floors the buy max at 1')
check(wtbScuRange.normalizeWtbScuMax(0.04, 0.5) === 1, 'a max under the floor snaps up to the next whole SCU')
check(wtbScuRange.normalizeWtbScuMax(0.04, 2) === 2, 'a raised max above the floor is kept')
check(wtbScuRange.clampWtbScuOffer(0.02, 0.04, 1) === 0.04, 'an offer under the minimum snaps to the minimum')
check(wtbScuRange.clampWtbScuOffer(1.5, 0.04, 1) === 1, 'an offer over the maximum snaps to the maximum')
check(wtbScuRange.clampWtbScuOffer(0.855, 0.04, 1) === 0.855, 'a partial box inside the range is kept')
check(
  wtbScuRange.formatListingQuantity('ore_iron', 0.04, 1, 'wtb') === '0.04–1 SCU',
  'a WTB range shows minimum through maximum',
)
check(
  wtbScuRange.formatListingQuantity('ore_iron', 2, 2, 'wtb') === '2 SCU',
  'a whole-box WTB ask shows a single amount',
)
check(
  wtbScuRange.formatListingQuantity('ore_iron', 0.04, 1, 'wts') === '0.04 SCU',
  'a WTS line stays a single amount',
)

check(
  JSON.stringify(
    effectiveStats.mergeBlueprintBaseStats({
      armorBaseStats: { Armor_Temperaturemin: 0, Armor_Radiationcapacity: 0, Armor_Radiationdissipation: null },
    }),
  ) === JSON.stringify({ Armor_Temperaturemin: 0, Armor_Radiationcapacity: 0 }),
  'a 0 from the game file is a spec; only a missing value is dropped',
)
check(
  effectiveStats.mergeBlueprintBaseStats({
    armorBaseStats: { Armor_Temperaturemin: -30, Armor_Radiationcapacity: 0 },
  }).Armor_Temperaturemin === -30,
  'non-zero base stats are kept',
)
const backpackMods = quality.calculateSlotModifiers(500, [
  { property: 'armor_damagemitigation', baseAmount: 0.85, perQuality: 0.0003 },
  { property: 'weapon_recoil_kick', baseAmount: 0.9, perQuality: 0.0001 },
])
const keptMods = quality.dropUnbackedArmorModifiers(backpackMods, {})
check(
  keptMods.length === 1 && keptMods[0].property === 'weapon_recoil_kick',
  'armour modifier on an item without that armour stat is dropped, weapon modifier kept',
)
check(
  quality.dropUnbackedArmorModifiers(backpackMods, { Armor_Damagemitigation: 0.7 }).length === 2,
  'armour modifier is kept when the item has that stat',
)
// CIG: recoil factors fall 1.2 -> 0.8 with quality. Kick shows the percent change,
// Handling / Smoothness the negated percent change (0.8 factor = +20% handling).
const handlingQ1000 = quality.calculateSlotModifiers(1000, [
  { property: 'weapon_recoil_handling', baseAmount: 1.2, perQuality: -0.0004 },
])[0]
check(
  quality.formatSlotModifierDisplay(handlingQ1000) === '+20.000%' &&
    quality.getSlotModifierColorClass(handlingQ1000) === 'text-green-400',
  'Q1000 recoil handling reads +20% in green, as in game',
)
const kickQ1000 = quality.calculateSlotModifiers(1000, [
  { property: 'weapon_recoil_kick', baseAmount: 1.2, perQuality: -0.0004 },
])[0]
check(
  quality.formatSlotModifierDisplay(kickQ1000) === '-20.000%' &&
    quality.getSlotModifierColorClass(kickQ1000) === 'text-green-400',
  'Q1000 recoil kick reads -20% in green, as in game',
)
const powerSteps = [
  { property: 'itemresource_powergeneration', startQuality: 0, endQuality: 249, additiveAtStart: -2, additiveAtEnd: -2, isIntegerAdditive: true },
  { property: 'itemresource_powergeneration', startQuality: 250, endQuality: 499, additiveAtStart: -1, additiveAtEnd: -1, isIntegerAdditive: true },
  { property: 'itemresource_powergeneration', startQuality: 500, endQuality: 699, additiveAtStart: 0, additiveAtEnd: 0, isIntegerAdditive: true },
  { property: 'itemresource_powergeneration', startQuality: 700, endQuality: 899, additiveAtStart: 1, additiveAtEnd: 1, isIntegerAdditive: true },
  { property: 'itemresource_powergeneration', startQuality: 900, endQuality: 1000, additiveAtStart: 2, additiveAtEnd: 2, isIntegerAdditive: true },
]
check(
  quality.calculateSlotModifiers(878, powerSteps)[0].additiveAmount === 1,
  'Savrilium 800–899 (Q878) stays on the +1 power step',
)
check(
  quality.calculateSlotModifiers(905, powerSteps)[0].additiveAmount === 2,
  'Savrilium 900–949 (Q905) is inside the +2 power step',
)
check(quality.getModifierColorClass(1.2, 'Weapon_Recoil_Smoothness') === 'text-red-400', 'low quality smoothness (factor 1.2) is red')
check(
  quality.formatStatValue(0.8, 'Weapon_Recoil_Handling') === '+20.0%' &&
    quality.formatStatValue(0.8, 'Recoil Kick') === '-20.0%' &&
    quality.formatStatValue(1, 'Weapon_Recoil_Smoothness') === '0.0%' &&
    quality.formatStatValue(1, 'Weapon_Recoil_Kick') === '0.0%',
  'recoil base reads 0% and final reads the change, as in game',
)
const coldArmor = quality.aggregateModifiers(
  [quality.calculateSlotModifiers(1000, [{ property: 'armor_temperaturemin', baseAmount: 0.8, perQuality: 0.0004 }])],
  { Armor_Temperaturemin: -70 },
)[0]
check(
  coldArmor.finalValue === -84 && quality.getAggregatedModifierColorClass(coldArmor) === 'text-red-400',
  'a min temperature that drops reads red',
)
const warmFloorArmor = quality.aggregateModifiers(
  [quality.calculateSlotModifiers(1000, [{ property: 'armor_temperaturemin', baseAmount: 0.8, perQuality: 0.0004 }])],
  { Armor_Temperaturemin: 3 },
)[0]
check(
  quality.getAggregatedModifierColorClass(warmFloorArmor) === 'text-green-400',
  'a min temperature above zero that rises reads green',
)
// Beam weapons fire continuously, so a fire-rate modifier has no RPM to scale.
const BEAMS_WITHOUT_FIRERATE = new Set(['none_smg_energy_01'])
const statPipeGaps = []
const unlabeledStats = new Set()
for (const bp of JSON.parse(readFileSync(path.join(root, 'src/data/game-blueprints.json'), 'utf8')).blueprints) {
  if (!bp.entityClass) continue
  const base = Object.fromEntries(
    Object.entries(effectiveStats.mergeBlueprintBaseStats(bp)).map(([k, v]) => [k.toLowerCase(), v]),
  )
  const props = new Set()
  for (const slot of bp.slots || []) for (const opt of slot.options || []) for (const mod of opt.modifiers || []) props.add(mod.property.toLowerCase())
  for (const prop of props) {
    if (quality.canonicalStatKey(prop) === prop) unlabeledStats.add(prop)
    if (prop.startsWith('armor_')) continue
    if (prop === 'weapon_firerate' && BEAMS_WITHOUT_FIRERATE.has(bp.entityClass)) continue
    if (base[prop] == null) statPipeGaps.push(`${bp.blueprintName}: ${prop}`)
  }
}
check(unlabeledStats.size === 0, `every crafting stat has a member label (${[...unlabeledStats].join(', ')})`)
check(statPipeGaps.length === 0, `every crafting stat has a base so FINAL shows (${statPipeGaps.slice(0, 3).join(', ')})`)

const blueprintData = JSON.parse(readFileSync(path.join(root, 'src/data/game-blueprints.json'), 'utf8'))
const allBlueprints = blueprintData.blueprints || Object.values(blueprintData)
const inertArmorShown = []
for (const bp of allBlueprints) {
  if (!bp?.entityClass) continue
  for (const mod of effectiveStats.computeBlueprintEffectiveModifiers(bp)) {
    if (mod.property.toLowerCase().startsWith('armor_') && mod.baseValue === undefined) {
      inertArmorShown.push(`${bp.blueprintName}: ${mod.propertyLabel}`)
    }
  }
}
check(
  inertArmorShown.length === 0,
  `no blueprint shows an armour modifier for a stat the item lacks (${inertArmorShown.slice(0, 5).join('; ')})`,
)
const h4 = allBlueprints.find((bp) => bp?.entityClass === 'cds_combat_superheavy_backpack_01_01_01')
const h4Base = h4 ? effectiveStats.mergeBlueprintBaseStats(h4) : {}
check(
  h4Base.Armor_Radiationcapacity === 0 && h4Base.Armor_Damagemitigation === undefined,
  'H4-PBF Ammo Carrier shows its 0 radiation capacity and has no damage mitigation',
)
const monolithHelmet = allBlueprints.find((bp) => bp?.entityClass === 'kap_combat_heavy_helmet_01_01_01')
check(
  monolithHelmet && effectiveStats.mergeBlueprintBaseStats(monolithHelmet).Armor_Radiationcapacity === 0,
  'Monolith Helmet shows Radiation Capacity 0',
)

const resourceTypesLib = await import(
  pathToFileURL(path.join(root, 'scripts/lib/parseResourceTypes.mjs')).href
)
const crate = (name) => ({ _Type_: 'SResourceTypeDefaultCargoContainers', oneSCU: `${name}.json` })
const fakeDb = {
  _RecordValue_: {
    groups: [
      {
        _RecordName_: 'ResourceTypeGroup.ProcessedGoods',
        resources: [
          { _RecordName_: 'ResourceType.ShipAmmunition', displayName: '@item_NameAmmoCrate', defaultCargoContainers: crate('a') },
          { _RecordName_: 'ResourceType.RMC', displayName: '@items_commodities_type_RMC', defaultCargoContainers: crate('b') },
          { _RecordName_: 'ResourceType.EvidenceBox', displayName: '@LOC_PLACEHOLDER', defaultCargoContainers: crate('c') },
          { _RecordName_: 'ResourceType.Rubble', displayName: '@rubble', refinedVersion: 'x', defaultCargoContainers: crate('d') },
        ],
        groups: [
          {
            _RecordName_: 'ResourceTypeGroup.Vice',
            resources: [{ _RecordName_: 'ResourceType.SlamUncut', displayName: '@uncut', defaultCargoContainers: crate('e') }],
          },
        ],
      },
      {
        _RecordName_: 'ResourceTypeGroup.Metal',
        resources: [
          { _RecordName_: 'ResourceType.Heat', displayName: '@heat', defaultCargoContainers: null },
          { _RecordName_: 'ResourceType.CO2', displayName: '@co2', defaultCargoContainers: crate('f') },
        ],
        groups: [
          {
            _RecordName_: 'ResourceTypeGroup.UnrefinedOres',
            resources: [{ _RecordName_: 'ResourceType.Ore_Gold', displayName: '@gold_ore', defaultCargoContainers: crate('g') }],
          },
        ],
      },
    ],
  },
}
const fakeLoc = {
  item_NameAmmoCrate: 'Ship Ammunition',
  items_commodities_type_RMC: 'Recycled Material Composite',
  rubble: 'Construction Rubble',
  uncut: 'Uncut SLAM',
  heat: 'Heat',
  co2: 'CO<font size="%d">2</font>',
  gold_ore: 'Gold (Ore)',
}
const fakeCommodities = resourceTypesLib.buildGameCommodities(fakeDb, fakeLoc, new Set(['rmc']))
const fakeByKey = new Map(fakeCommodities.map((c) => [c.key, c]))
check(fakeByKey.get('ship_ammunition')?.label === 'Ship Ammunition', 'resource types: Ship Ammunition parsed')
check(!fakeByKey.has('rmc') && !fakeByKey.has('recycled_material_composite'), 'resource types: RMC aliases to existing key')
check(fakeByKey.get('uncut_slam')?.kind === 'vice', 'resource types: nested Vice group kind')
check(fakeByKey.get('co2')?.label === 'CO2', 'resource types: markup stripped from labels')
check(
  resourceTypesLib.buildGameCommodities(
    { _RecordValue_: { groups: [{ _RecordName_: 'ResourceTypeGroup.ProcessedGoods', resources: [{ _RecordName_: 'ResourceType.X', displayName: '@x', defaultCargoContainers: crate('x') }] }] } },
    { x: 'Bad <scr<script>ipt>Crate' },
  )[0]?.label === 'Bad Crate',
  'resource types: nested tags cannot leave angle brackets',
)
check(!fakeByKey.has('heat'), 'resource types: non-cargo types skipped')
check(!fakeByKey.has('gold_ore') && !fakeByKey.has('construction_material_rubble'), 'resource types: unrefined skipped')
check(fakeCommodities.length === 3, 'resource types: placeholder records skipped')

const gameCommodities = JSON.parse(
  readFileSync(path.join(root, 'src/data/game-commodities.json'), 'utf8'),
).commodities
const trackerKeys = resourceTypesLib.loadExistingTrackerKeys(root, allBlueprints)
check(
  gameCommodities.some((c) => c.key === 'ship_ammunition' && c.label === 'Ship Ammunition'),
  'game commodities include Ship Ammunition',
)
check(
  gameCommodities.every((c) => !/\((?:ore|raw|r)\)\s*$/i.test(c.label) && !/placeholder/i.test(c.label)),
  'game commodities exclude unrefined ore and placeholders',
)
const commodityCollisions = gameCommodities.filter((c) => trackerKeys.has(c.key)).map((c) => c.key)
check(
  commodityCollisions.length === 0,
  `game commodities do not duplicate tracked keys (${commodityCollisions.join(', ')})`,
)
check(
  gameCommodities.every((c) => !c.label.includes('@') && !c.label.includes('_') && !/<[^>]*>/.test(c.label)),
  'game commodity labels are display names',
)
check(
  new Set(gameCommodities.map((c) => c.key)).size === gameCommodities.length,
  'game commodity keys are unique',
)

const dfpConfig = await import(pathToFileURL(path.join(outDir, 'dfp.mjs')).href)
const resourceTypeConfig = await import(pathToFileURL(path.join(outDir, 'resourceTypes.mjs')).href)
check(dfpConfig.isNoQualityResource('ship_ammunition'), 'Ship Ammunition is Q0 only')
check(dfpConfig.isNoQualityResource('widow'), 'Widow is Q0 only')
check(dfpConfig.isNoQualityResource('elespo'), 'Elespo is Q0 only')
check(dfpConfig.isNoQualityResource('rmc'), 'RMC is Q0 only')
check(!dfpConfig.isNoQualityResource('carinite_pure'), 'mined game minerals keep quality bands')
check(resourceTypeConfig.getResourceType('ship_ammunition') === 'trade_good', 'Ship Ammunition styled as trade good')
check(resourceTypeConfig.getResourceType('uncut_slam') === 'contraband', 'Uncut SLAM styled as contraband')

const qualityBandsLib = await import(pathToFileURL(path.join(outDir, 'qualityBands.mjs')).href)
const riccite = qualityBandsLib.stockByBand(
  'Riccite',
  new Map([
    [912, 1.5],
    [905, 0.25],
    [512, 1],
    [1000, 0.041],
    [500, 7],
    [0, 3],
  ]),
)
check(riccite.length === 8, 'band stock: one total per Riccite band')
check(riccite[5] === 1.75, 'band stock: Q912 + Q905 add up in Band 6 (Q900-949)')
check(riccite[1] === 1, 'band stock: mined Q512 lands in Band 2, Dismantled (Q500) card is not counted')
check(riccite[7] === 0.041, 'band stock: Q1000 lands in Band 8')
check(
  [0, 2, 3, 4, 6].every((i) => riccite[i] === 0),
  'band stock: Dismantled (Q500) and Purchased (Q0) cards never counted in any band',
)
check(qualityBandsLib.stockByBand('Not A Resource', new Map([[700, 1]])).length === 0, 'band stock: unknown resource has no bands')
check(qualityBandsLib.formatStockAmount('riccite', 0.041) === '0.041scu', 'stock label formats X.XXXscu')
check(qualityBandsLib.formatStockAmount('riccite', 4) === '4.000scu', 'stock label pads to three decimals')
check(
  qualityBandsLib.formatStockAmount('riccite', 0) === '' &&
    qualityBandsLib.formatStockAmount('riccite', undefined) === '',
  'no stock label when nothing held',
)
check(qualityBandsLib.formatStockAmount('hadanite', 59) === '59 units', 'gem stock label is whole units')
check(qualityBandsLib.formatStockAmount('hadanite', 1) === '1 unit', 'single gem reads 1 unit')
check(
  qualityBandsLib.getResourceBandRanges('Quantanium')?.length ===
    qualityBandsLib.getResourceBands('Quantanium')?.length,
  'band ranges resolve through the same name aliases as band values',
)
check(qualityBandsLib.PURCHASED_STOCK_QUALITY === 0, 'Purchased stock is saved as Q0')
check(qualityBandsLib.DISMANTLED_STOCK_QUALITY === 500, 'Dismantled stock is saved as exactly Q500')
check(
  qualityBandsLib.formatInventoryQualityLabel('riccite', 0) === 'Purchased (Q0)' &&
    qualityBandsLib.formatInventoryQualityLabel('riccite', 500) === 'Dismantled: Q500' &&
    qualityBandsLib.formatInventoryQualityLabel('riccite', 912) === 'Q912',
  'stock card labels: Purchased (Q0), Dismantled: Q500, mined Q',
)
check(
  qualityBandsLib.formatInventoryQualityLabel('rmc', 0) === 'Q0 (salvage)',
  'salvage Q0 keeps its own label',
)
const ricciteOreOptions = qualityBandsLib.getOreBandQualityOptions('riccite', 'Riccite')
check(
  ricciteOreOptions.length > 0 && !ricciteOreOptions.includes(0) && !ricciteOreOptions.includes(500),
  'ore pickers: Mining Ledger and Rock Calculator offer game bands only',
)
check(
  qualityBandsLib.getOreBandQualityOptions('rmc', 'RMC').join(',') === '0',
  'ore pickers: salvage keeps its single Q0',
)
check(
  !qualityBandsLib.isCraftableStockQuality('riccite', 0) &&
    qualityBandsLib.isCraftableStockQuality('riccite', 500) &&
    qualityBandsLib.isCraftableStockQuality('riccite', 912),
  'craft: Purchased (Q0) never crafts; Dismantled Q500 and mined bands do',
)
check(qualityBandsLib.isCraftableStockQuality('rmc', 0), 'craft: salvage Q0 still crafts')
check(!qualityBandsLib.isBandedStockQuality(500), 'Dismantled Q500 is not a band')
check(!qualityBandsLib.isBandedStockQuality(0), 'Purchased Q0 is not a band')
check(
  ricciteOreOptions.includes(qualityBandsLib.resolveLedgerQuality('riccite', 'Riccite', 500)) &&
    ricciteOreOptions.includes(qualityBandsLib.resolveLedgerQuality('riccite', 'Riccite', 0)),
  'ledger snaps saved Dismantled or Purchased rows onto a band',
)
const guestCache = await import(pathToFileURL(path.join(outDir, 'localGuestCache.mjs')).href)
const guestQualityFixed = guestCache.purchasedQualityToZero([
  { resource_key: 'riccite', quantity: 3, quality: 500, note: 'Area18' },
  { resource_key: 'riccite', quantity: 2, quality: 0, note: 'area18' },
  { resource_key: 'riccite', quantity: 1, quality: 912, note: null },
])
check(
  guestQualityFixed.length === 2 &&
    guestQualityFixed.find((e) => e.quality === 0)?.quantity === 5 &&
    !guestQualityFixed.some((e) => e.quality === 500),
  'old guest Purchased stock at 500 merges into the Q0 card at the same location',
)

const wishlistDemand = await import(pathToFileURL(path.join(outDir, 'bpWishlistDemand.mjs')).href)
const wlOwned = new Map([
  ['riccite', { byQuality: new Map([[870, 0.2]]), qualities: [870], cardsByQuality: new Map() }],
  ['tungsten', { byQuality: new Map([[500, 5]]), qualities: [500], cardsByQuality: new Map() }],
])
const wlMat = (resourceKey, label, quality, scu, slotIndex = 0) => ({
  slotIndex, resourceKey, label, quality, scu, wholeUnit: false,
})
const wlItem = {
  materials: [
    wlMat('riccite', 'Riccite', 870, 0.15, 0),
    wlMat('tungsten', 'Tungsten', 858, 0.08, 1),
    wlMat('aslarite', 'Aslarite', 854, 0.02, 2),
  ],
}
const wlMissingItem = wishlistDemand.missingRecipeMaterials(wlItem, wlOwned).map((m) => m.label)
check(
  wlMissingItem.join(',') === 'Tungsten,Aslarite',
  'wishlist missing: one craft covered at exact quality is not missing; wrong quality or none is',
)
const wlDoubleSlot = {
  materials: [wlMat('riccite', 'Riccite', 870, 0.15, 0), wlMat('riccite', 'Riccite', 870, 0.15, 1)],
}
check(
  wishlistDemand.missingRecipeMaterials(wlDoubleSlot, wlOwned).length === 2,
  'wishlist missing: two slots of the same quality add up before checking stock',
)
const wlOverview = [
  { resourceKey: 'riccite', quality: 870, amount: 0.15, label: 'Riccite' },
  { resourceKey: 'riccite', quality: 870, amount: 0.3, label: 'Riccite x2' },
  { resourceKey: 'tungsten', quality: 500, amount: 4, label: 'Tungsten' },
]
check(
  wishlistDemand.missingOverviewRows(wlOverview, wlOwned).map((r) => r.label).join(',') === 'Riccite x2',
  'wishlist missing: header uses whole-list totals against stock',
)
check(
  wishlistDemand.missingOverviewRows(wlOverview, new Map()).length === 3,
  'wishlist missing: nothing tracked means every row is missing',
)
const wlPurchasedOwned = new Map([
  ['tungsten', { byQuality: new Map([[0, 50]]), qualities: [0], cardsByQuality: new Map() }],
])
check(
  wishlistDemand.missingRecipeMaterials({ materials: [wlMat('tungsten', 'Tungsten', 0, 0.08)] }, wlPurchasedOwned).length === 1,
  'wishlist missing: Purchased (Q0) stock never covers a recipe',
)
check(
  wishlistDemand.missingRecipeMaterials({ materials: [wlMat('tungsten', 'Tungsten', 500, 4)] }, wlOwned).length === 0,
  'wishlist missing: Dismantled Q500 stock covers a Q500 recipe',
)

const titleTemplate = await import(pathToFileURL(path.join(root, 'scripts/lib/missionTitleTemplate.mjs')).href)
check(
  titleTemplate.fillMissionTitleTemplate('Keep ~mission(Location) Safe') === 'Keep [Location] Safe',
  'mission title: per-spawn location becomes [Location]',
)
check(
  titleTemplate.fillMissionTitleTemplate('REFUEL REQUEST: ~mission(Ship)') === 'REFUEL REQUEST: [Ship]' &&
    titleTemplate.fillMissionTitleTemplate('Green light on ~mission(TargetName|Last)') === 'Green light on [Target]' &&
    titleTemplate.fillMissionTitleTemplate('~mission(Location|Address) needs help') === '[Location] needs help',
  'mission title: ship, target and address variants get stand-ins',
)
check(
  titleTemplate.fillMissionTitleTemplate(
    '~mission(ReputationRank) Rank - Direct ~mission(CargoGradeToken) Cargo Haul',
    { tokenValues: new Map([['reputationrank', 'Master'], ['cargogradetoken', 'Bulk']]) },
  ) === 'Master Rank - Direct Bulk Cargo Haul',
  'mission title: contract-fixed rank and grade use the real value',
)
check(
  titleTemplate.fillMissionTitleTemplate('~mission(ReputationRank) Rank - ~mission(CargoGradeToken) Cargo Haul') ===
    '[Rank] Rank - [Grade] Cargo Haul',
  'mission title: unresolved rank and grade fall back to brackets',
)
check(
  titleTemplate.fillMissionTitleTemplate('~mission(Contractor|RecoverItemTitle)') === null &&
    titleTemplate.fillMissionTitleTemplate('Plain Title') === null,
  'mission title: whole-title organization tokens and plain titles are left to the caller',
)
check(
  titleTemplate.fillMissionTitleTemplate('Hit ~mission(SomeNewToken) now') === 'Hit [Some New Token] now',
  'mission title: unknown tokens get humanized brackets, never raw ~mission',
)

const missionDisplay = await import(pathToFileURL(path.join(outDir, 'missionDisplay.mjs')).href)
check(
  missionDisplay.formatMissionDisplayTitle({ title: 'Keep ~mission(Location) Safe' }) === 'Keep [Location] Safe',
  'site title fallback: stand-in instead of deleting the blank',
)
check(
  missionDisplay.formatMissionDisplayTitle({ title: '~mission(Contractor|RecoverItemTitle)' }) === 'Recover Item',
  'site title fallback: whole-title token still recovers intent',
)
check(
  missionDisplay.formatMissionDisplayTitle({
    debugName: 'CB_MG_R_BountyHuntersGuild_Bounty_VeryHard_Planet',
    displayTitle: 'Cb Mg R Bounty Hunters Guild Bounty Very Hard Planet',
    title: 'CB_MG_R_BountyHuntersGuild_Bounty_VeryHard_Planet',
  }) === 'Verified Bounty: [Target] | Very High-Risk Target',
  'BHG board bounty: humanized debug name becomes the in-game title',
)
check(
  missionDisplay.formatMissionDisplayTitle({
    debugName: 'MG_S_BountyHuntersGuild_Bounty_Hard_Space',
    displayTitle: 'Verified Bounty: [Target] | High-Risk Target',
    title: 'Verified Bounty: ~mission(TargetName) | ~mission(Danger)',
  }) === 'Verified Bounty: [Target] | High-Risk Target',
  'BHG board bounty: parsed in-game title is kept',
)
check(
  missionDisplay.missionTitleMatchesSearch('Keep [Location] Safe', 'keep mining base #igb-fxw safe'),
  'mission search: pasted in-game title matches the bracket stand-in',
)
check(
  missionDisplay.missionTitleMatchesSearch('REFUEL REQUEST: [Ship]', 'refuel request: cutlass black') &&
    missionDisplay.missionTitleMatchesSearch('Keep [Location] Safe', 'keep'),
  'mission search: trailing stand-in and plain substring both match',
)
check(
  !missionDisplay.missionTitleMatchesSearch('Keep [Location] Safe', 'guard mining base safe') &&
    !missionDisplay.missionTitleMatchesSearch('Keep [Location] Safe', 'keep safe now'),
  'mission search: stand-in does not match unrelated titles',
)

const parsedMissions = JSON.parse(readFileSync(path.join(root, 'src/data/game-blueprint-missions.json'), 'utf8'))
check(
  !parsedMissions.contracts.some((c) => String(c.displayTitle || '').includes('~mission')),
  'parsed missions: no displayTitle keeps a raw ~mission token',
)
const guildHallBp = parsedMissions.contracts.filter((c) => c.guildHall === true)
check(guildHallBp.length === 35, 'guild hall: 35 blueprint career-board contracts are marked')
check(
  guildHallBp.every((c) => (c.blueprintPools || []).length > 0),
  'guild hall: marked contracts all drop blueprints',
)
check(
  !parsedMissions.contracts.some(
    (c) => c.debugName === 'ITG_S_FTL_Courier_Nyx_LocalSupplies_1Box' && c.guildHall,
  ),
  'guild hall: the mobiGlas FTL supply run is not marked Guild Hall',
)
check(
  parsedMissions.contracts
    .filter((c) => /BountyHuntersGuild_Bounty_(Hard|VeryHard)_(Planet|Space)$/.test(c.debugName || ''))
    .every((c) => /^Verified Bounty: \[Target\] \| /.test(c.displayTitle || '')),
  'BHG board bounties use the in-game Verified Bounty title',
)
check(
  !parsedMissions.contracts.some((c) => /^(Cb Mg|Mg S) Bounty Hunters Guild Bounty/.test(c.displayTitle || '')),
  'BHG board bounties no longer show humanized debug names',
)

const hockrowRecover = parsedMissions.contracts.find((c) => c.debugName === 'CB_MG_R_Hockrow_Recover_Multi_M')
check(
  hockrowRecover?.minStanding?.minReputation === 0 && hockrowRecover?.maxStanding?.topRank === true,
  'contract rep: Hockrow recover opens at Applicant and never closes (max is the top rank)',
)
const foxwellDefendM = parsedMissions.contracts.find((c) => c.debugName === 'FoxwellEnforcement_Stanton_DefendShipNamed_M')
check(
  foxwellDefendM?.maxStanding?.minReputation === 4800 && !foxwellDefendM?.maxStanding?.topRank,
  'contract rep: a real upper cap below the top rank is not flagged topRank',
)
check(
  foxwellDefendM?.system === 'Stanton' && foxwellDefendM?.locality?.label !== 'Anywhere in Nyx',
  'mission locality: a Stanton Foxwell contract is not labeled Anywhere in Nyx',
)
const rayariGems = parsedMissions.contracts.find((c) => c.debugName === 'Rayari_Rank1_Gems_Single_Saldynium')
const rayariIntroLocales = (rayariGems?.prereqMissions || [])
  .flatMap((group) => group.missions || [])
  .filter((mission) => mission.debugName === 'Rayari_Intro')
  .map((mission) => mission.locality?.label)
check(
  rayariIntroLocales.includes('Anywhere in Stanton or Pyro') && rayariIntroLocales.includes('Anywhere in Nyx'),
  'mission prereqs: Rayari intro keeps both the Stanton/Pyro and Nyx copies',
)
check(
  Array.isArray(parsedMissions.allContracts) &&
    parsedMissions.allContracts.length > parsedMissions.contracts.length,
  'browse catalog: allContracts includes missions that award no blueprint',
)
check(
  parsedMissions.allContracts.some((contract) => (contract.blueprintPools || []).length === 0 && (contract.repPoints || 0) > 0),
  'browse catalog: a rep-only contract keeps its reputation award',
)
check(
  parsedMissions.contracts
    .filter((contract) => String(contract.debugName || '').startsWith('RoX_ScenarioProgress_'))
    .every((contract) => contract.faction === 'Foxwell Enforcement'),
  'scenario progress: Return of XenoThreat tiers list under Foxwell Enforcement',
)
check(
  !parsedMissions.contracts.some((contract) => contract.faction === 'lawfulsecurity_foxwell'),
  'scenario progress: Foxwell does not appear as a second internal faction name',
)
const acquire = await import(pathToFileURL(path.join(outDir, 'wikeloAcquire.mjs')).href)
const wikeloItems = await import(pathToFileURL(path.join(outDir, 'wikeloItems.mjs')).href)
const resTypes = await import(pathToFileURL(path.join(outDir, 'resourceTypes.mjs')).href)
const fullStock = (trade, factor = 1) =>
  Object.fromEntries(trade.costs.map((c) => [wikeloItems.wikeloTurnInResourceKey(c), (c.scu ?? c.amount) * factor]))
const releasedTrades = wikeloTrades.filter((t) => !t.notForRelease)
check(
  releasedTrades.every((t) => acquire.wikeloTradeProgress(t, fullStock(t)).ready),
  'can acquire: stock that covers every hand-in makes each released trade ready',
)
check(
  releasedTrades.every((t) => { const p = acquire.wikeloTradeProgress(t, {}); return !p.ready && !p.close }),
  'can acquire: no stock is neither ready nor close',
)
const orangeLine = wikeloTrades.find((t) => t.title === 'ATLS Orange Line')
check(
  acquire.wikeloTradeProgress(orangeLine, { ...fullStock(orangeLine), quantanium: 36 }).lines.find((l) => l.name === 'Quantainium').enough,
  'can acquire: Quantanium stock counts for a Quantainium hand-in',
)
const shortOne = { ...fullStock(orangeLine), argo_atls: 0 }
check(acquire.wikeloTradeProgress(orangeLine, shortOne).close, 'can acquire: one missing hand-in is close')
check(
  !acquire.wikeloTradeProgress(orangeLine, { ...shortOne, copper: 1 }).close,
  'can acquire: two short hand-ins are not close',
)
const singleTrade = { title: 'x', costs: [{ name: 'Vanduul Metal', amount: 10 }], rewards: [] }
check(
  acquire.wikeloTradeProgress(singleTrade, { vanduul_metal: 7 }).close && !acquire.wikeloTradeProgress(singleTrade, { vanduul_metal: 6 }).close,
  'can acquire: a single hand-in needs 70% to be close',
)
check(
  acquire.acquirableWikeloTrades([{ ...singleTrade, notForRelease: true }], { vanduul_metal: 10 }, true).length === 0,
  'can acquire: Not For Release trades are left out',
)
const card = (resource_key, quality, quantity, note = null) => ({ resource_key, quality, quantity, note })
const handInPlan = acquire.planWikeloHandIns(
  { costs: [{ name: 'Carinite', amount: 5 }, { name: 'Copper', scu: 1.5 }] },
  [card('carinite', 800, 10), card('carinite', 200, 3, 'Area18'), card('copper', 500, 1), card('copper', 0, 0.75)],
)
check(
  JSON.stringify(handInPlan.map((r) => [r.resource_key, r.quality, r.note, r.delta])) ===
    JSON.stringify([['carinite', 200, 'Area18', 3], ['carinite', 800, null, 2], ['copper', 0, null, 0.75], ['copper', 500, null, 0.75]]),
  'trade made: takes the exact amount, lowest quality first',
)
check(
  acquire.planWikeloHandIns({ costs: [{ name: 'Carinite', amount: 5 }] }, [card('carinite', 200, 4)]) === null,
  'trade made: removes nothing when stock is short',
)
check(
  releasedTrades.every((t) => {
    const cards = Object.entries(fullStock(t)).map(([key, qty]) => card(key, 0, qty))
    const plan = acquire.planWikeloHandIns(t, cards)
    return plan && plan.every((r) => r.delta === cards.find((c) => c.resource_key === r.resource_key).quantity)
  }),
  'trade made: a ready trade always has a full plan',
)
const trackerUi = await import(pathToFileURL(path.join(outDir, 'resourceTrackerUiState.mjs')).href)
check(trackerUi.readResourceTrackerUiState('x').removeTradeItems === true, 'trade made: removing hand-ins is on by default')
const unitSql = readFileSync(path.join(root, 'supabase/migrations/254_wikelo_turn_in_items.sql'), 'utf8')
const sqlUnits = new Set([...unitSql.split('ARRAY[')[1].split(']::text[]')[0].matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]))
check(
  [...wikeloItems.WIKELO_TURN_IN_UNIT_KEYS, ...wikeloItems.WIKELO_ITEM_RESOURCE_KEYS].every((k) => sqlUnits.has(k)),
  'whole units: SQL lists every Wikelo item the site counts in units',
)
check([...sqlUnits].every((k) => resTypes.isWholeUnitResource(k)), 'whole units: SQL lists nothing the site counts in SCU')
check(
  resTypes.isTrackOnlyResource('irradiated_valakkar_pearl_grade_aaa') && !resTypes.isTrackOnlyResource('wikelo_favor') && !resTypes.isTrackOnlyResource('carinite'),
  'track only: unpriced hand-ins cannot be listed, priced ones can',
)
check(!resTypes.isWholeUnitResource('quantanium') && !resTypes.isWholeUnitResource('copper'), 'whole units: cargo hand-ins stay in SCU')
const notify = await import(pathToFileURL(path.join(outDir, 'notificationCategories.mjs')).href)
const notifyRow = { id: 'n1', type: 'mining_ledger_paid', title: 'Paid', payload: {} }
const activeIds = (rows, showAll) =>
  notify.visibleNotificationCategories(notify.groupNotificationsByCategory(rows), showAll).map((c) => c.id)
check(activeIds([notifyRow], false).join() === 'mining', 'notifications: only categories with entries are listed')
check(activeIds([], false).length === 0, 'notifications: a cleared category goes away')
check(activeIds([], true).length === notify.NOTIFICATION_CATEGORIES.length, 'notifications: Show All lists every category')
check(notify.loadNotificationShowAll() === false, 'notifications: Show All is off by default')
const missionEvents = await import(pathToFileURL(path.join(outDir, 'missionEvents.mjs')).href)
const availability = await import(pathToFileURL(path.join(root, 'scripts/lib/missionAvailability.mjs')).href)
const onDay = (id, day) => missionEvents.isMissionEventActive(id, new Date(`${day}T12:00:00Z`))
check(onDay('luminalia', '2026-12-10') && onDay('luminalia', '2027-01-11'), 'mission events: Luminalia runs across New Year')
check(!onDay('luminalia', '2026-12-09') && !onDay('luminalia', '2027-01-12'), 'mission events: Luminalia closes outside its dates')
check(onDay('invictus', '2027-05-20') && !onDay('invictus', '2027-06-01'), 'mission events: Invictus only in May')
check(!onDay('orison-relief', '2026-12-31') && onDay('orison-relief', '2026-09-20'), 'mission events: a one-time event stays ended')
check(!missionEvents.isMissionOutOfSeason({}), 'mission events: a normal contract is never out of season')
const obtainable = parsedMissions.allContracts.filter((c) => !missionEvents.isMissionUnavailable(c))
check(obtainable.every((c) => c.system !== 'Unknown'), 'mission location: nothing a member can take says Unknown')
check(parsedMissions.allContracts.every((c) => !c.guildHall || c.system === 'Nyx'), 'mission location: Guild Halls are only on Nyx I')
check(obtainable.every((c) => !String(c.displayTitle).includes('~mission')), 'mission titles: no raw title blanks')
const factionList = [...new Set(parsedMissions.allContracts.map((c) => c.faction))]
check(!factionList.includes('Rayari Inc.') && factionList.includes('Rayari Incorporated'), 'mission factions: Rayari is listed once')
check(factionList.includes('Imperial Cartography Center') && !factionList.some(availability.isRunTogetherName), 'mission factions: no run-together names')
const cdfObtainable = obtainable.filter((c) => c.faction === 'Civilian Defense Force')
check(
  cdfObtainable.length === 1 && cdfObtainable[0].displayTitle === 'A Call to Arms',
  'mission availability: A Call to Arms is the one released Civilian Defense Force contract',
)
check(
  obtainable.every((c) => !/^~mission\s*\(contractor\|/i.test(c.title || '')),
  'mission titles: organization titles come from the organization record',
)
check(
  availability.isContractUnreleased({ notForRelease: false }, { notForRelease: true }),
  'mission availability: a Not For Release generator covers its contracts',
)
check(
  parsedMissions.contracts.filter((c) => c.maxStanding?.topRank).length > 500,
  'contract rep: most blueprint contracts carry the top-rank flag on their max standing',
)
const missionAcquisition = await import(pathToFileURL(path.join(outDir, 'missionAcquisition.mjs')).href)
const applicant = { name: 'Applicant', minReputation: 0 }
check(
  missionAcquisition.formatStandingRange(applicant, { name: 'Elite Contractor', minReputation: 21150, topRank: true }) ===
    'Applicant (0 rep)',
  'contract rep: a top-rank max shows only the rank the contract needs',
)
check(
  missionAcquisition.formatStandingRange(applicant, applicant) === 'Applicant (0 rep) only',
  'contract rep: a min equal to max shows that rank only',
)
check(
  missionAcquisition.formatStandingRange(
    { name: 'Jr. Contractor', minReputation: 350 },
    { name: 'Contractor', minReputation: 4800 },
  ) === 'Jr. Contractor (350 rep) · offered up to Contractor',
  'contract rep: a real upper cap reads as the last rank that still sees the contract',
)
check(
  missionAcquisition.formatStandingGate(applicant) === 'Applicant (0 rep)',
  'contract rep: each pool blueprint shows the same gate the contract header starts with',
)

const notepadText = await import(pathToFileURL(path.join(outDir, 'notepadText.mjs')).href)
check(notepadText.NOTEPAD_MAX_CHARS === 2000, 'notepad: 2000 character limit')
check(
  notepadText.clampNotepad('  line one\r\n\n    indented\t \n') === '  line one\r\n\n    indented\t \n',
  'notepad: spacing and line breaks are kept exactly',
)
check(notepadText.clampNotepad(null) === '', 'notepad: null becomes empty')
check(notepadText.clampNotepad('x'.repeat(2005)).length === 2000, 'notepad: over-limit text is capped')

const resourceTypes = await import(pathToFileURL(path.join(root, 'scripts/lib/parseResourceTypes.mjs')).href)
const cargoBox = { _Type_: 'SResourceTypeDefaultCargoContainers', oneSCU: 'file://box.json' }
const rtDb = {
  _RecordValue_: {
    groups: [{
      _RecordName_: 'ResourceTypeGroup.ProcessedGoods',
      resources: [
        { _RecordName_: 'ResourceType.HolidayLetter', displayName: '@env', defaultCargoContainers: cargoBox },
        { _RecordName_: 'ResourceType.Stims', displayName: '@stims', defaultCargoContainers: cargoBox },
      ],
    }],
  },
}
const rtKeys = resourceTypes.buildGameCommodities(rtDb, { env: 'Year of the Rat Envelope', stims: 'Stims' }).map((c) => c.key)
check(rtKeys.join(',') === 'stims', 'account-bound: Year of the Rat Envelope never enters the commodity catalog')
const parsedCommodities = JSON.parse(readFileSync(path.join(root, 'src/data/game-commodities.json'), 'utf8'))
check(
  !parsedCommodities.commodities.some((c) => c.key === 'year_of_the_rat_envelope'),
  'account-bound: parsed commodity catalog has no account-bound cargo',
)

const miningEffects = await import(pathToFileURL(path.join(outDir, 'miningLoadoutStats.mjs')).href)
const clearcutEffects = miningEffects.miningBlueprintCraftEffects({
  blueprintName: 'Clearcut Module',
  internalName: 'mining_modules_active_clearcut',
})
check(
  clearcutEffects?.kind === 'active' &&
    clearcutEffects.lines.length === 1 &&
    clearcutEffects.lines[0].label === 'Optimal charge window' &&
    clearcutEffects.lines[0].value === '+30%' &&
    clearcutEffects.lines.every((line) => line.value !== '0%' && line.value !== '0'),
  'mining module effects: Clearcut shows only its +30% charge window',
)
const rimeEffects = miningEffects.miningModuleCraftEffects({
  id: 'x',
  name: 'Mining_Modules_Active_Rime',
  displayName: 'Rime Module',
  kind: 'active',
  size: 1,
  grade: 1,
  powerMultiplier: 1,
  resistanceModifier: -24.8,
  optimalWindowModifier: 0,
  optimalWindowRateModifier: 0,
  filterModifier: 0,
  instabilityModifier: 0,
  shatterDamageModifier: 0,
  clusterFactorModifier: 0,
  catastrophicChargeWindowRateModifier: 0,
})
check(
  rimeEffects.lines.some((line) => line.label === 'Resistance' && line.value === '-25%') &&
    !rimeEffects.lines.some((line) => line.label === 'Laser power'),
  'mining module effects: -24.8 resistance rounds to -25%, and unchanged power is omitted',
)
const helixEffects = miningEffects.miningBlueprintCraftEffects({
  blueprintName: 'Helix II Mining Laser',
  internalName: 'mining_laser_thcn_helix_s2',
})
check(
  helixEffects?.kind === null &&
    helixEffects.lines.some((line) => line.label === 'Resistance' && line.value === '-30%') &&
    helixEffects.lines.some((line) => line.label === 'Optimal range' && line.value === '30 m') &&
    helixEffects.lines.some((line) => line.label === 'Module slots' && line.value === '3') &&
    !helixEffects.lines.some((line) => line.label === 'Laser power' || line.key === 'power') &&
    helixEffects.lines.every((line) => line.value !== '0%' && line.value !== '0'),
  'mining head effects: Helix II lists non-zero stats besides health and power',
)
check(
  miningEffects.miningBlueprintCraftEffects({ blueprintName: 'S-38 Pistol', internalName: 'behr_pistol_ballistic_01' }) === null,
  'mining effects: a non-mining blueprint matches nothing',
)

const bpQuality = await import(pathToFileURL(path.join(outDir, 'blueprintQuality.mjs')).href)
check(bpQuality.defaultQualityForSlotResource('Widow') === 0, 'Widow blueprint slots default to Q0')
check(bpQuality.defaultQualityForSlotResource('Elespo') === 0, 'Elespo blueprint slots default to Q0')
check(bpQuality.defaultQualityForSlotResource('RMC') === 0, 'RMC blueprint slots default to Q0')
check(qualityBandsLib.getResourceBands('Carinitepure')?.length === 8, 'Carinitepure uses Carinite quality bands')
const canCraftLib = await import(pathToFileURL(path.join(outDir, 'canCraft.mjs')).href)
const craftStock = await import(pathToFileURL(path.join(outDir, 'craftFromStock.mjs')).href)
const gameBps = JSON.parse(readFileSync(path.join(root, 'src/data/game-blueprints.json'), 'utf8')).blueprints
const clearcut = gameBps.find((bp) => bp.internalName === 'mining_modules_active_clearcut')
check(
  clearcut && clearcut.slots.every((slot) => bpQuality.slotMinQuality(slot) === 800),
  'min quality: Clearcut Module case and wiring both need Q800',
)
const clearcutDefaults = bpQuality.buildDefaultSlotQualities(clearcut)
check(
  Object.values(clearcutDefaults).every((q) => q >= 800),
  'min quality: default picks start at or above the recipe floor',
)
check(
  clearcut.slots.every((slot) => {
    const bands = bpQuality.allowedBandsForSlot(slot)
    return bands.length > 0 && bands.every((q) => q >= 800)
  }),
  'min quality: picker bands drop everything under the floor',
)
check(
  bpQuality.clampSlotQuality(clearcut.slots[0], 300) >= 800 &&
    bpQuality.clampSlotQuality(clearcut.slots[0], 950) === 950,
  'min quality: clamp raises low picks and leaves valid ones alone',
)
check(
  bpQuality.slotQualitiesBelowMin(clearcut, { 0: 500, 1: 900 }).join(',') === '0',
  'min quality: saved recipe flags only the slot under the floor',
)
const clearcutKeys = clearcut.slots.map((slot) => slugifyClearcutKey(slot))
function slugifyClearcutKey(slot) {
  return String(slot.options[0].resourceName).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}
const lowCards = clearcutKeys.map((key) => ({ resource_key: key, quality: 500, note: null, quantity: 100 }))
const lowOwned = craftStock.buildOwnedStockIndex(lowCards)
const lowTotals = Object.fromEntries(clearcutKeys.map((key) => [key, 100]))
check(
  !canCraftLib.canCraftBlueprint(clearcut, lowTotals, 1, lowOwned),
  'min quality: Can Acquire ignores stock under the floor',
)
check(
  craftStock.buildCraftSlotRequirements(clearcut, lowOwned).every((req) => req.availableQualities.length === 0),
  'min quality: craft picker offers no tiers under the floor',
)
const highOwned = craftStock.buildOwnedStockIndex(lowCards.map((card) => ({ ...card, quality: 900 })))
check(
  canCraftLib.canCraftBlueprint(clearcut, lowTotals, 1, highOwned),
  'min quality: Can Acquire counts stock at or above the floor',
)
check(
  craftStock.buildCraftSlotRequirements(clearcut, lowOwned).every((req) => !req.availableQualities.includes(500)),
  'min quality: Dismantled Q500 cannot fill a Q800 slot',
)
const noFloorBp = gameBps.find(
  (bp) => bp.categoryName !== 'Ammo' && (bp.slots ?? []).length > 0 && bp.slots.every((slot) => bpQuality.slotMinQuality(slot) === 0) &&
    bp.slots.every((slot) => slot.options?.[0]?.resourceName),
)
check(
  noFloorBp && JSON.stringify(bpQuality.buildDefaultSlotQualities(noFloorBp)) ===
    JSON.stringify(Object.fromEntries(noFloorBp.slots.map((slot, i) => [i, bpQuality.defaultQualityForSlotResource(slot.options[0].resourceName)]))),
  'min quality: blueprints without a floor keep their normal defaults',
)

const bpTags = await import(pathToFileURL(path.join(outDir, 'blueprintCategoryTags.mjs')).href)
const overrun = gameBps.find((bp) => bp.internalName === 'mining_modules_passive_overrun')
const orePod = gameBps.find((bp) => bp.internalName === 'cargo_shipmining_pod_golem')
const helix = gameBps.find((bp) => bp.internalName === 'mining_laser_thcn_helix_s2')
const a23 = gameBps.find((bp) => bp.internalName === 'cds_undersuit_helmet_01_01_01')
const tcs4 = gameBps.find((bp) => bp.blueprintName === 'TCS-4 Undersuit')
const bellator = gameBps.find((bp) => bp.blueprintName === 'Bellator Jacket')
check(
  overrun?.categoryName === 'Ind. Comp. S0' && overrun?.subtype === 'modules',
  'industrial: Overrun is an S0 module',
)
check(
  bpTags.collectBlueprintCategoryTags(overrun).length === 3,
  'industrial: a module has category, size, and type',
)
check(
  orePod?.categoryName === 'Ind. Comp. S0' && orePod?.subtype === 'orepod',
  'industrial: Drake Ore Pod is an ore pod',
)
check(
  bpTags.formatSubtypeLabel?.(orePod?.subtype) === 'Ore Pod' ||
    bpTags.collectBlueprintCategoryTags(orePod).some((tag) => tag.label === 'Ore Pod'),
  'industrial: ore pod chip reads Ore Pod',
)
check(
  helix?.categoryName?.startsWith('Ind. Comp.') &&
    bpTags.collectBlueprintCategoryTags(helix).some((tag) => tag.label === 'A'),
  'industrial: mining lasers keep their grade chip',
)
const optimax = gameBps.find((bp) => bp.internalName === 'mining_gadget_grin_optimax')
check(
  optimax?.categoryName === 'Ind. Comp.' && optimax?.subtype === 'gadgets',
  'industrial: OptiMax is a carryable gadget with no component size',
)
check(
  bpTags.collectBlueprintCategoryTags(optimax).some((tag) => tag.label === 'Gadgets') &&
    !bpTags.collectBlueprintCategoryTags(optimax).some((tag) => tag.kind === 'size') &&
    bpTags.collectBlueprintCategoryTags(optimax).length === 2,
  'industrial: a gadget has category and Gadgets, and no size chip',
)
check(
  a23?.armorWeight === 'flight' && a23?.subtype === 'standard' &&
    bpTags.collectBlueprintCategoryTags(a23).length === 4,
  'armour: flight helmets use Flight and Standard',
)
check(
  tcs4?.subtype === 'standard' && bpTags.collectBlueprintCategoryTags(tcs4).length === 4,
  'armour: undersuits add Standard',
)
check(
  bpTags.collectBlueprintCategoryTags(bellator).some((tag) => tag.label === 'Standard') &&
    bpTags.collectBlueprintCategoryTags(bellator).length === 4,
  'armour: combat clothing adds Standard',
)
check(
  bpTags.blueprintTagRequirement({ categoryName: 'Veh. Comp. S1' })?.required === 5 &&
    bpTags.blueprintTagRequirement({ categoryName: 'Ind. Comp. S2' })?.required === 3 &&
    bpTags.blueprintTagRequirement({ categoryName: 'Ind. Comp.' })?.required === 2,
  'tag minimums: vehicle components are 5, sized industrial parts are 3, gadgets are 2',
)

const shipShopMath = await import(pathToFileURL(path.join(outDir, 'shipShopMath.mjs')).href)
check(
  Math.round(shipShopMath.weaponBurstDps({ Weapon_Damage: 63.3, Weapon_Firerate: 1200 })) === 1266,
  'ship shop: gatling burst DPS is damage times fire rate',
)
check(
  Math.round(shipShopMath.weaponSustainedDps({
    Weapon_Damage: 63.3,
    Weapon_Firerate: 1200,
    Weapon_HeatPerShot: 0.5309735,
    Weapon_Overheat: 100,
    Weapon_OverheatFix: 4.21,
  })) === 878,
  'ship shop: sustained DPS counts the shot that crosses the heat cap',
)
const deadboltV = { Weapon_Damage: 950, Weapon_Firerate: 100, Weapon_HeatPerShot: 6, Weapon_Overheat: 100, Weapon_OverheatFix: 3.59 }
const deadboltIV = { Weapon_Damage: 610, Weapon_Firerate: 100, Weapon_HeatPerShot: 6, Weapon_Overheat: 100, Weapon_OverheatFix: 3.32 }
check(
  Math.round(2 * shipShopMath.weaponBurstDps(deadboltV) + 2 * shipShopMath.weaponBurstDps(deadboltIV)) === 5200 &&
    2 * Math.round(shipShopMath.weaponSustainedDps(deadboltV)) + 2 * Math.round(shipShopMath.weaponSustainedDps(deadboltIV)) === 3934,
  'ship shop: two size-5 and two size-4 ballistic cannons sustain at 3934',
)
{
  const deadboltSnapshot = shipShopMath.emptySnapshot()
  shipShopMath.addPartToSnapshot(deadboltSnapshot, 'weapon', deadboltV)
  shipShopMath.addPartToSnapshot(deadboltSnapshot, 'weapon', deadboltV)
  shipShopMath.addPartToSnapshot(deadboltSnapshot, 'weapon', deadboltIV)
  shipShopMath.addPartToSnapshot(deadboltSnapshot, 'weapon', deadboltIV)
  check(
    deadboltSnapshot.burstDps === 5200 && deadboltSnapshot.sustainedDps === 3934,
    'ship shop: the snapshot sums those cannons to burst 5200 and sustained 3934',
  )
  const unpoweredBlade = shipShopMath.emptySnapshot()
  shipShopMath.addPartToSnapshot(unpoweredBlade, 'flight', {
    Flight_ScmSpeed: 221,
    Flight_BoostSpeed: 505,
    Flight_BoostBackward: 255,
    Flight_MaxSpeed: 1190,
    Flight_Pitch: 76,
    Flight_Yaw: 58,
    Flight_Roll: 207,
  }, 0)
  check(
    unpoweredBlade.scmSpeed === 221 &&
      unpoweredBlade.boostSpeed === 505 &&
      unpoweredBlade.reverseSpeed === 255 &&
      unpoweredBlade.navSpeed === 1190 &&
      unpoweredBlade.pitch === 76 &&
      unpoweredBlade.yaw === 58 &&
      unpoweredBlade.roll === 207,
    'ship shop: a flight blade puts every speed and turn rate on the snapshot with the engines off',
  )
  const unpoweredDrive = shipShopMath.emptySnapshot()
  shipShopMath.addPartToSnapshot(unpoweredDrive, 'quantum', { Quantum_Speed: 283_000_000 }, 0)
  check(
    unpoweredDrive.quantumSpeed === 283_000_000,
    'ship shop: quantum speed stays on the snapshot when the drive has no pips',
  )
}
check(
  shipShopMath.weaponSustainedDps({ Weapon_Damage: 10, Weapon_Firerate: 60 }) === 10,
  'ship shop: a gun with no heat keeps its burst as sustained',
)
const leonidsCycle = {
  Weapon_Damage: 1600,
  Weapon_Firerate: 225,
  Weapon_HeatPerShot: 6,
  Weapon_Overheat: 100,
  Weapon_OverheatFix: 6.5,
  Weapon_CycleShots: 2,
  Weapon_CycleSeconds: 60 / 40 + 60 / 225,
}
check(
  shipShopMath.formatShopNumber(shipShopMath.weaponBurstDps(leonidsCycle)) === '1,811.3' &&
    shipShopMath.formatShopNumber(shipShopMath.weaponSustainedDps(leonidsCycle)) === '1,281.6',
  'ship shop: a two-step shot delay slows burst and sustained',
)
check(
  shipShopMath.weaponBurstDps({ Weapon_Damage: 950, Weapon_Firerate: 100 }) === 1583.3333333333333 ||
    Math.round(shipShopMath.weaponBurstDps({ Weapon_Damage: 950, Weapon_Firerate: 100 }) * 10) / 10 === 1583.3,
  'ship shop: a single fire rate without a slower cycle stays on that rate',
)
const shipShops = await import(pathToFileURL(path.join(outDir, 'shipShopShops.mjs')).href)
const { matchShopRow } = await import('../lib/uexShopJoin.mjs')
const seraphim = { system: 'Stanton', station: 'Seraphim Station', store: 'Platinum Bay', price: 100 }
const grimWeapons = { system: 'Stanton', station: 'Grim Hex', store: 'Live Fire Weapons', price: 50 }
const grimArmor = { system: 'Stanton', station: 'Grim Hex', store: 'CenterMass', price: 40 }
const shopLines = [
  { name: 'Cooler', qty: 1, listings: [seraphim] },
  { name: 'Shield', qty: 1, listings: [seraphim] },
  { name: 'Gun', qty: 1, listings: [seraphim] },
  { name: 'Missile', qty: 1, listings: [grimWeapons] },
  { name: 'Rack', qty: 1, listings: [grimArmor] },
]
const twoStops = shipShops.planStops(shopLines)
check(
  twoStops.length === 2 && twoStops[0].place.includes('Seraphim') && twoStops[1].place.includes('Grim Hex'),
  'ship shop: three Seraphim lines and two Grim Hex lines are two stops',
)
const oneStop = shipShops.planStops(shopLines.slice(0, 3))
check(oneStop.length === 1 && oneStop[0].lines.length === 3, 'ship shop: dropping the Grim Hex lines drops that stop')
check(
  shipShops.isForSale([]) === false && shipShops.isForSale([{ store: 'Platinum Bay', price: 10 }]) === true,
  'ship shop: no purchase rows means the item is not for sale',
)
const sharedUuid = [
  { uuid: 'abc', name: 'Lightstrike I' },
  { uuid: 'abc', name: 'Leonids Cannon' },
]
check(
  matchShopRow(sharedUuid, { uuid: 'abc', displayName: 'Leonids Cannon' })?.name === 'Leonids Cannon' &&
    matchShopRow(sharedUuid, { uuid: 'abc', displayName: 'Other Gun' }) == null &&
    matchShopRow([{ uuid: '', name: 'M80', nameFull: 'Origin M80' }], { uuid: '', displayName: 'Origin M80' })?.name === 'M80',
  'ship shop: a shared uuid matches the display name, and a blank uuid can match a name',
)
check(
  shipShopMath.compareToStock(120, 100) === 'up' && shipShopMath.compareToStock(80, 100) === 'down',
  'ship shop: snapshot color compares against the stock number',
)
check(
  shipShopMath.flightBladeFamily('controller_flight_orig_m80') === 'controller_flight_orig_m80' &&
    shipShopMath.flightBladeFamily('controller_flight_anvl_arrow_flight_blade_spd', 'ANVL_Arrow_Blade', 'ANVL_Arrow_Blade') === 'anvl_arrow_blade' &&
    shipShopMath.flightBladeFamily('controller_flight_anvl_arrow', 'ANVL_Arrow_Blade') === 'anvl_arrow_blade' &&
    shipShopMath.flightBladeFamily('controller_flight_rsi_constellation_andromeda_mm_322') === 'controller_flight_rsi_constellation_andromeda' &&
    shipShopMath.flightBladeFamily('controller_flight_rsi_constellation_andromeda_gs', '$RSI_Constellation_Andromeda_Blade') !==
      shipShopMath.flightBladeFamily('controller_flight_rsi_constellation_andromeda'),
  'ship shop: flight blades stay in the ship family named on the blade',
)
check(
  shipShopMath.wrapPipBlocks(Array.from({ length: 23 }, () => ({ size: 1 })), 8).map((column) => column.length).join(',') === '8,8,7' &&
    shipShopMath.wrapPipBlocks([{ size: 3 }, { size: 1 }, { size: 1 }, { size: 1 }, { size: 1 }, { size: 1 }, { size: 1 }], 8).map((column) => column.reduce((sum, block) => sum + block.size, 0)).join(',') === '8,1' &&
    shipShopMath.wrapPipBlocks([{ size: 11 }], 8).length === 1 &&
    shipShopMath.wrapPipBlocks([{ size: 1 }, { size: 1 }], 0).length === 1,
  'ship shop: a tall pip stack wraps after 8 units without splitting a block',
)
check(
  shipShopMath.weaponBurstDps({ Weapon_Damage: 10, Weapon_Firerate: 60, Weapon_Pellets: 2 }) === 20,
  'ship shop: burst DPS counts pellets',
)
const crafted = shipShopMath.applyCraftedStats(
  { Weapon_Damage: 100 },
  {
    slots: [{
      options: [{
        modifiers: [{
          gameplayProperty: 'Weapon_Damage',
          startQuality: 0,
          endQuality: 1000,
          modifierAtStart: 1,
          modifierAtEnd: 1.2,
        }],
      }],
    }],
  },
  { 0: 1000 },
)
const craftedFile = shipShopMath.applyCraftedStats(
  { Weapon_Damage: 200, Health_Maxhealth: 550 },
  {
    weaponBaseStats: { Weapon_Damage: 200, Health_Maxhealth: 550 },
    slots: [
      {
        options: [{
          modifiers: [{
            property: 'weapon_damage',
            startQuality: 0,
            endQuality: 1000,
            baseAmount: 0.95,
            perQuality: 0.0001,
          }],
        }],
      },
      {
        options: [{
          modifiers: [{
            property: 'health_maxhealth',
            startQuality: 0,
            endQuality: 1000,
            baseAmount: 0.9,
            perQuality: 0.0002,
          }],
        }],
      },
    ],
  },
  { 0: 1000, 1: 1000 },
)
check(
  crafted.Weapon_Damage === 120 &&
    craftedFile.Weapon_Damage === 210 &&
    craftedFile.Health_Maxhealth === 605,
  'ship shop: crafted quality scales the stock stat',
)
const craftedRadar = shipShopMath.applyCraftedStats(
  { Radar_DistanceMin: 780, Radar_DistanceMax: 1173, Health_Maxhealth: 575 },
  {
    vehicleBaseStats: {
      Radar_Minaimassistdistance: 780,
      Radar_Maxaimassistdistance: 1173,
      Health_Maxhealth: 575,
    },
    slots: [
      {
        options: [{
          modifiers: [{
            gameplayProperty: 'radar_minaimassistdistance',
            startQuality: 0,
            endQuality: 1000,
            modifierAtStart: 1,
            modifierAtEnd: 2,
          }],
        }],
      },
      {
        options: [{
          modifiers: [{
            gameplayProperty: 'radar_maxaimassistdistance',
            startQuality: 0,
            endQuality: 1000,
            modifierAtStart: 1,
            modifierAtEnd: 2,
          }],
        }],
      },
      {
        options: [{
          modifiers: [{
            gameplayProperty: 'health_maxhealth',
            startQuality: 0,
            endQuality: 1000,
            modifierAtStart: 1,
            modifierAtEnd: 2,
          }],
        }],
      },
    ],
  },
  { 0: 1000, 1: 1000, 2: 1000 },
)
check(
  craftedRadar.Radar_DistanceMin === 1560 &&
    craftedRadar.Radar_DistanceMax === 2346 &&
    craftedRadar.Health_Maxhealth === 1150,
  'ship shop: crafted radar quality changes the min and max range',
)
const shimmerFace = {
  absorb: {
    physical: { min: 0, max: 0.45 },
    energy: { min: 1, max: 1 },
    distortion: { min: 1, max: 1 },
  },
  resist: {
    physical: { min: 0, max: 0.25 },
    energy: { min: 0, max: 0 },
    distortion: { min: 0.75, max: 0.95 },
  },
}
check(
  shipShopMath.shieldPass(shimmerFace, 'energy', 1) === 0 &&
    shipShopMath.shieldPass(shimmerFace, 'distortion', 1) === 0 &&
    Math.abs(shipShopMath.shieldPass(shimmerFace, 'physical', 1) - 0.4125) < 1e-9,
  'ship shop: a full Shimmer soaks energy and distortion, and lets part of a physical pellet through',
)
check(
  shipShopMath.shotAgainstDefenses(
    { physical: 100, energy: 0, distortion: 0 },
    shimmerFace,
    { physical: 10, energy: 10 },
    1,
    1,
  ).verdict === 'pierces' &&
    shipShopMath.shotAgainstDefenses(
      { physical: 10, energy: 0, distortion: 0 },
      shimmerFace,
      { physical: 100, energy: 10 },
      1,
      1,
    ).verdict === 'deflected' &&
    shipShopMath.shotAgainstDefenses(
      { physical: 0, energy: 80, distortion: 0 },
      shimmerFace,
      { physical: 1, energy: 1 },
      1,
      1,
    ).verdict === 'absorbed' &&
    shipShopMath.shotAgainstDefenses(
      { physical: 0, energy: 0, distortion: 40 },
      null,
      { physical: 500, energy: 500 },
      0,
      1,
    ).verdict === 'spreads',
  'ship shop: alpha pierces, deflects, is absorbed, or spreads when armor cannot stop distortion',
)
check(
  shipShopMath.isContinuousBeam({ Weapon_Damage: 15000, Weapon_Firerate: 0 }) === true &&
    shipShopMath.isContinuousBeam({ Weapon_Damage: 43, Weapon_Firerate: 750 }) === false,
  'ship shop: a beam with no fire rate is left out of the damage sim',
)
check(
  shipShopMath.compareToStock(13, 20, true) === 'up' && shipShopMath.compareToStock(20, 13, true) === 'down',
  'ship shop: a lower signature reads as better than stock',
)
check(
  shipShopMath.formatSignedPercent(13) === '+13%' &&
    shipShopMath.formatSignedPercent(13.26) === '+13.2%' &&
    shipShopMath.formatSignedPercent(-28.19) === '−28.1%' &&
    shipShopMath.formatShopNumber(1.99) === '1.9' &&
    shipShopMath.formatShopNumber(13116) === (13116).toLocaleString(),
  'ship shop: signature percent keeps its sign',
)
const shieldBands = { Power_Segments: 3, Power_LowStart: 1, Power_LowMod: 0.7, Power_MedStart: 2, Power_MedMod: 0.85, Power_HighStart: 3, Power_HighMod: 1 }
check(
  shipShopMath.segmentScale(shieldBands, 3) === 1 &&
    shipShopMath.segmentScale(shieldBands, 2) === 0.85 &&
    shipShopMath.segmentScale(shieldBands, 1) === 0.7 &&
    shipShopMath.segmentScale(shieldBands, 0) === 0,
  'ship shop: shield pips use the power-range modifier',
)
check(
  shipShopMath.pipDemand({ Power_HighStart: 1 }) === 1 &&
    shipShopMath.pipDemand({ Power_Segments: 5, Power_HighStart: 1 }) === 5 &&
    shipShopMath.pipDemand({ Weapon_Power: 3, Power_HighStart: 1 }) === 3,
  'ship shop: pip count is the segment draw, the power draw, or the full-power band',
)
const sunfireDrive = [{ portId: 'q', kind: 'quantum', size: 2, stats: { Weapon_Power: 3, Power_HighStart: 1, Power_HighMod: 1 } }]
const sunfireColumn = shipShopMath.powerColumns(0, sunfireDrive).find((column) => column.id === 'quantum')
check(
  sunfireColumn.blocks.length === 1 &&
    sunfireColumn.blocks[0].size === 3 &&
    shipShopMath.coolantDemand(sunfireDrive, new Map([['q', 3]])) === 6 &&
    shipShopMath.coolantDemand(sunfireDrive, new Map([['q', 0]])) === 0,
  'ship shop: a quantum drive is one block for its whole power draw',
)
const four = [{ size: 1, portId: null }, { size: 1, portId: null }, { size: 1, portId: null }, { size: 1, portId: null }]
check(
  shipShopMath.clickPowerColumn(four, 4, 1, 0) === 2 &&
    shipShopMath.clickPowerColumn(four, 2, 3, 0) === 2 &&
    shipShopMath.clickPowerColumn(four, 1, -1, 0) === 0 &&
    shipShopMath.clickPowerColumn([{ size: 2, portId: 'c' }], 2, -1, 4) === 0 &&
    shipShopMath.togglePowerColumn(four, 4, 0) === 0 &&
    shipShopMath.togglePowerColumn(four, 0, 4) === 4,
  'ship shop: pip clicks fill from the bottom, and the last lit pip turns off',
)
check(
  shipShopMath.itemIsEquippable({ entityClass: 'stub', displayName: 'Stub', kind: 'weapon', size: 1, stats: {}, burstDps: 0 }) === false &&
    shipShopMath.itemIsEquippable({ entityClass: 'gun', displayName: 'Gun', kind: 'weapon', size: 1, stats: { Weapon_Damage: 10, Weapon_Firerate: 60 }, burstDps: 10 }) === true &&
    shipShopMath.itemIsEquippable({ entityClass: 'beam', displayName: 'Beam', kind: 'weapon', size: 10, stats: { Weapon_Damage: 15000, Weapon_RegenPerSec: 15 }, burstDps: 0 }) === true &&
    shipShopMath.itemIsEquippable({ entityClass: 'rack', displayName: 'Rack', kind: 'missileRack', size: 4, stats: { Health_Maxhealth: 200 }, burstDps: 0, mounts: [{ name: 'missile_01_attach', minSize: 3, maxSize: 3 }] }) === true,
  'ship shop: parts with no firing stats stay out of the lists',
)
check(
  shipShopMath.formatCargoCapacity(512) === '512' &&
    shipShopMath.formatCargoCapacity(0) === 'None' &&
    shipShopMath.formatCargoCapacity(null) === 'None' &&
    shipShopMath.emptySnapshot({ cargoScu: 64 }).cargoScu === 64 &&
  shipShopMath.formatQuantumSpeed(161410900) === '161.4 Mm/s' &&
    shipShopMath.formatQuantumSpeed(161460000) === '161.4 Mm/s' &&
    shipShopMath.partStatLine('weapon', { Weapon_Damage: 10, Weapon_Firerate: 60 }).includes('sustained') &&
    shipShopMath.partStatLine('weapon', { Weapon_Damage: 10, Weapon_Firerate: 60 }).includes('10 alpha') &&
    shipShopMath.missileTypeLine({ Missile_Damage: 750 }, 'EM') === '750 damage · EM' &&
    shipShopMath.torpedoTitle('Argos IX Torpedo', 'CS', 350) === 'Argos IX Torpedo CS · 350 m/s' &&
    shipShopMath.torpedoTitle('Calamity XII-CS Torpedo', 'CS', 280) === 'Calamity XII-CS Torpedo · 280 m/s' &&
    shipShopMath.torpedoTitle('EX-T10-EM "Executor" Torpedo', 'EM', 350) === 'EX-T10-EM "Executor" Torpedo · 350 m/s' &&
    shipShopMath.rackLoadLine(Array.from({ length: 8 }, () => ({ name: 'tube', minSize: 1, maxSize: 1 }))) === 'S1 x 8' &&
    shipShopMath.rackLoadLine([{ name: 'a', minSize: 2, maxSize: 2 }, { name: 'b', minSize: 2, maxSize: 2 }, { name: 'c', minSize: 1, maxSize: 1 }]) === 'S2 x 2 · S1 x 1',
  'ship shop: quantum speed and sustained DPS use plain labels',
)
const panther = { Weapon_CapacitorShots: 75, Weapon_Power: 1 }
const omnisky = { Weapon_CapacitorShots: 25, Weapon_Power: 1.5 }
const ndb = { Weapon_CapacitorShots: 75, Weapon_Power: 0.75 }
const gunParts = (stats, count) => Array.from({ length: count }, (_, index) => ({ portId: `g${index}`, kind: 'weapon', size: 3, stats }))
const mixedEfficiency = shipShopMath.weaponShotEfficiency(4, [...gunParts(panther, 2), ...gunParts(omnisky, 2)])
check(
  shipShopMath.weaponShotEfficiency(4, gunParts(panther, 4)) === 1 &&
    shipShopMath.weaponAmmoCount(panther, 1) === 75 &&
    shipShopMath.weaponAmmoCount(panther, mixedEfficiency) === 60 &&
    shipShopMath.weaponAmmoCount(omnisky, mixedEfficiency) === 20 &&
    shipShopMath.weaponShotEfficiency(4, gunParts(ndb, 4)) === 1 &&
    shipShopMath.weaponAmmoCount(ndb, 1) === 75 &&
    shipShopMath.weaponAmmoCount(panther, 0) === 0 &&
    shipShopMath.weaponAmmoCount(panther, 1, 2) === 150 &&
    shipShopMath.weaponAmmoCount({ Weapon_Ammo: 5220, ...panther }, 0.5, 2) === 5220 &&
    shipShopMath.weaponAmmoLabel({ Weapon_Ammo: 5220 }, 0.25) === `${(5220).toLocaleString()} ammo` &&
    shipShopMath.weaponStatBits({ Weapon_Ammo: 100, Weapon_Damage: 10, Weapon_Firerate: 60 })[0] === '100 ammo' &&
    shipShopMath.weaponEfficiencyPercent(4, gunParts(panther, 4)) === 100 &&
    shipShopMath.weaponEfficiencyPercent(4, [...gunParts(panther, 2), ...gunParts(omnisky, 2)]) === 80 &&
    shipShopMath.weaponEfficiencyPercent(0, gunParts(panther, 4)) === 0 &&
    shipShopMath.weaponEfficiencyPercent(0, [], false) == null,
  'ship shop: energy shots are the magazine times the share of gun power the pips cover',
)
const plant = (generation, size) => ({ portId: 'p', kind: 'power', size, stats: { Itemresource_Powergeneration: generation } })
check(
  shipShopMath.powerGenerated([plant(23, 3), plant(23, 3)]) === 30 &&
    shipShopMath.powerGenerated([plant(25, 3), plant(25, 3)]) === 32 &&
    shipShopMath.powerGenerated([plant(19, 2), plant(19, 2)]) === 24 &&
    shipShopMath.powerGenerated([plant(16, 1), plant(16, 1)]) === 18 &&
    shipShopMath.powerGenerated([plant(14, 1), plant(14, 1)]) === 16 &&
    shipShopMath.powerGenerated([plant(17, 1)]) === 17,
  'ship shop: two plants share a rounded budget plus a size bonus',
)
check(
  shipShopMath.radarRangeForPips({ Radar_DistanceMin: 845, Radar_DistanceMax: 1105, Power_Segments: 5, Power_Min: 2 }, 2) === 949 &&
    shipShopMath.radarRangeForPips({ Radar_DistanceMin: 845, Radar_DistanceMax: 1105, Power_Segments: 5 }, 5) === 1105 &&
    shipShopMath.radarRangeForPips({ Radar_DistanceMin: 845, Radar_DistanceMax: 1105, Power_Segments: 5 }, 0) === null,
  'ship shop: radar distance moves from the minimum assignment toward the maximum',
)
const coolerColumn = shipShopMath.powerColumns(0, [
  { portId: 'c1', kind: 'cooler', size: 1, stats: { Power_Segments: 5, Power_Min: 3 } },
  { portId: 'c2', kind: 'cooler', size: 1, stats: { Power_Segments: 5, Power_Min: 3 } },
])[0]
check(
  coolerColumn.blocks.map((block) => block.size).join(',') === '3,1,1,3,1,1' &&
    coolerColumn.blocks[3].groupStart === true,
  'ship shop: each cooler keeps its own pip group, with the minimum as one block',
)
const engineColumn = shipShopMath.powerColumns(0, [
  { portId: 'blade', kind: 'flight', size: 1, stats: { Power_Segments: 4, Power_Min: 1 } },
])[0]
check(
  engineColumn.label === 'Engines' &&
    engineColumn.blocks.length === 4 &&
    shipShopMath.coolantDemand(
      [{ portId: 'blade', kind: 'flight', size: 1, stats: { Power_Segments: 4, Power_Min: 1 } }],
      new Map([['blade', 4]]),
    ) === 4,
  'ship shop: the flight blade is the engines stack and those pips draw coolant',
)
check(
  shipShopMath.weaponFullPips([{ portId: 'm', kind: 'mining', size: 2, stats: { Power_Segments: 2 } }]) === 0 &&
    shipShopMath.powerColumns(4, [
      { portId: 'm', kind: 'mining', size: 2, stats: { Power_Segments: 2, Power_Min: 1 } },
    ]).some((column) => column.label === 'Mining' && column.blocks.length === 2),
  'ship shop: a mining laser keeps its own pip stack',
)
const budgetColumns = shipShopMath.powerColumns(4, [
  { portId: 'eng', kind: 'flight', size: 1, stats: { Power_Segments: 4, Power_Min: 1 } },
  { portId: 'qd', kind: 'quantum', size: 1, stats: { Power_Segments: 1, Power_Min: 1 } },
  { portId: 'c1', kind: 'cooler', size: 1, stats: { Power_Segments: 3, Power_Min: 1 } },
])
const generated = 6
const defaults = shipShopMath.defaultPower(budgetColumns, generated)
check(
  defaults.qd === 0 &&
    defaults.weapons === 0 &&
    defaults.eng === 1 &&
    defaults.c1 === 1 &&
    Object.values(defaults).reduce((sum, value) => sum + value, 0) <= generated,
  'ship shop: default power is each minimum block, quantum stays off, and unused weapon pips stay off',
)
check(
  Object.values(shipShopMath.resolvedPower(budgetColumns, { weapons: 4, engines: 4, quantum: 1, coolers: 3 }, generated)).reduce((sum, value) => sum + value, 0) <= generated,
  'ship shop: an over-budget save falls back inside the plant budget',
)
const twoShields = shipShopMath.powerColumns(0, [
  { portId: 's1', kind: 'shield', size: 1, stats: { Power_Segments: 3, Power_Min: 1 } },
  { portId: 's2', kind: 'shield', size: 1, stats: { Power_Segments: 3, Power_Min: 1 } },
])
const shieldDefaults = shipShopMath.defaultPower(twoShields, 10)
const splitShields = shipShopMath.resolvedPower(twoShields, { shields: 2 }, 10)
const ownShields = shipShopMath.resolvedPower(twoShields, { s1: 1, s2: 3 }, 10)
check(
  shieldDefaults.s1 === 1 && shieldDefaults.s2 === 1 && splitShields.s1 === 1 && splitShields.s2 === 1 && ownShields.s1 === 1 && ownShields.s2 === 3,
  'ship shop: each shield keeps its own pip stack, and a shared save splits across them',
)
check(
  shipShopMath.partStatLine('radar', { Radar_DistanceMin: 845, Radar_DistanceMax: 1105, Power_Min: 2, Power_Segments: 5 }).includes('2–5 pips'),
  'ship shop: radar line includes the minimum and maximum pip usage',
)
check(
  shipShopMath.flightRole(
    { entityClass: 'controller_flight_aegs_sabre_raven', displayName: 'Flight Blade', kind: 'flight', size: 1, stats: { Flight_ScmSpeed: 240, Flight_MaxSpeed: 1400, Flight_Pitch: 52, Flight_Yaw: 43 }, burstDps: 0 },
    { entityClass: 'controller_flight_aegs_sabre_raven_ex', displayName: 'Flight Blade', kind: 'flight', size: 1, stats: { Flight_ScmSpeed: 233, Flight_MaxSpeed: 1320, Flight_Pitch: 56, Flight_Yaw: 45 }, burstDps: 0 },
  ) === 'Speed',
  'ship shop: a faster blade with less pitch reads as a speed blade',
)
const pantherCycle = {
  Weapon_Damage: 43.65,
  Weapon_Firerate: 750,
  Weapon_Damage_Energy: 43.65,
  Weapon_CapacitorShots: 75,
  Weapon_RegenPerSec: 15,
  Weapon_RegenCooldown: 0.74,
}
const pantherBurst = shipShopMath.weaponBurstDps(pantherCycle)
const pantherFull = shipShopMath.weaponSustainedDps(pantherCycle, 1)
const pantherHalf = shipShopMath.weaponSustainedDps(pantherCycle, 0.5)
check(
  pantherFull < pantherBurst && pantherHalf > 0 && pantherHalf < pantherFull,
  'ship shop: a repeater fires its capacitor dry, then waits, so sustained stays under burst',
)
check(
  shipShopMath.weaponSustainedDps({
    Weapon_Damage: 950,
    Weapon_Firerate: 100,
    Weapon_HeatPerShot: 6,
    Weapon_Overheat: 100,
    Weapon_Cooling: 18.3,
    Weapon_OverheatFix: 3.59,
  }) < shipShopMath.weaponBurstDps({ Weapon_Damage: 950, Weapon_Firerate: 100 }),
  'ship shop: a ballistic cannon does not cool while it is firing',
)
check(
  shipShopMath.weaponBurstDps({ Weapon_Damage: 10, Weapon_Firerate: 60 }) === 10 &&
    shipShopMath.weaponBurstDps({ Weapon_Damage: 10, Weapon_Firerate: 60, Weapon_ChargeTime: 2.5 }) === 4 &&
    shipShopMath.weaponBurstDps({ Weapon_Damage: 10, Weapon_Firerate: 30, Weapon_ChargeTime: 1 }) === 5,
  'ship shop: a charge replaces burst DPS only when it is slower than the fire rate',
)
const bracer = {
  Power_Segments: 3,
  Power_Min: 1,
  Power_LowStart: 1,
  Power_LowMod: 0.7,
  Power_MedStart: 2,
  Power_MedMod: 0.85,
  Power_HighStart: 3,
  Power_HighMod: 1,
  Itemresource_Coolantgeneration: 34,
  Signature_Ir: 7260,
  Signature_Em: 1490,
}
const regulus = { portId: 'p', kind: 'power', size: 1, stats: { Itemresource_Powergeneration: 16, Signature_Em: 7920 } }
const oneCooler = new Map([['c1', 2], ['c2', 0]])
const splitCoolers = new Map([['c1', 1], ['c2', 1]])
const ravenCoolers = [
  regulus,
  { ...regulus, portId: 'p2' },
  { portId: 'c1', kind: 'cooler', size: 1, stats: bracer },
  { portId: 'c2', kind: 'cooler', size: 1, stats: bracer },
]
check(
  Math.floor(shipShopMath.coolantDemand(ravenCoolers, oneCooler) / shipShopMath.coolantSupply(ravenCoolers, oneCooler) * 100) === 15 &&
    Math.floor(shipShopMath.coolantDemand(ravenCoolers, splitCoolers) / shipShopMath.coolantSupply(ravenCoolers, splitCoolers) * 100) === 18 &&
    shipShopMath.coolantDemand(
      [{ portId: 'q', kind: 'quantum', size: 1, stats: { Power_Segments: 3, Power_LowStart: 1, Power_LowMod: 0.7 } }],
      new Map([['q', 0]]),
    ) === 0 &&
    Math.round(shipShopMath.coolantDemand(
      [{ portId: 's', kind: 'shield', size: 1, stats: { Power_Segments: 3, Power_LowStart: 1, Power_LowMod: 0.7 } }],
      new Map([['s', 1]]),
    ) * 10) === 17,
  'ship shop: cooling is pips in use over cooler output, and shields add pips times the band',
)
check(
  Math.round(shipShopMath.infraredSignature(ravenCoolers, oneCooler, 2, shipShopMath.coolantSupply(ravenCoolers, oneCooler), 0.72) * 10) ===
    Math.round(shipShopMath.infraredSignature(ravenCoolers, splitCoolers, 2, shipShopMath.coolantSupply(ravenCoolers, splitCoolers), 0.72) * 10) &&
    Math.floor(shipShopMath.electromagneticSignature(ravenCoolers, oneCooler, 18, 0, 0.72) / 100) / 10 === 1.8 &&
    Math.floor(shipShopMath.electromagneticSignature(ravenCoolers, splitCoolers, 18, 0, 0.72) / 100) / 10 === 1.7,
  'ship shop: IR stays put when the same coolers only move pips, and EM follows the plant budget plus cooler fraction',
)
check(
  shipShopMath.temperatureInfrared({ Temp_Enabled: 1, Temp_IrPerDegree: 6, Temp_IrMinimum: 333, Temp_MinCooling: 303, Temp_Overheat: 423 }, 1) === 540 &&
    shipShopMath.temperatureInfrared({ Temp_Enabled: 1, Temp_IrPerDegree: 6, Temp_IrMinimum: 333, Temp_MinCooling: 303, Temp_Overheat: 423 }, 0) === 0 &&
    shipShopMath.temperatureInfrared({ Temp_IrPerDegree: 6, Temp_MinCooling: 303, Temp_Overheat: 423 }, 1) === 0,
  'ship shop: temperature IR is added only while cooling is short and the item emits it',
)
const allstopShield = { Shield_Maxhealth: 3168, Shield_Regen: 602, Shield_DamagedRegenDelay: 5.75, Shield_DownedRegenDelay: 11.5 }
check(
  shipShopMath.shieldRegenRate(allstopShield, 0) === 0 &&
    Math.round(shipShopMath.shieldRegenRate(allstopShield, 0.7)) === 421 &&
    Math.round(shipShopMath.shieldRegenRate(allstopShield, 0.85)) === 512 &&
    shipShopMath.shieldRegenRate(allstopShield, 1) === 602 &&
    Math.round(shipShopMath.shieldFullChargeSeconds(allstopShield, 1) * 10) === 53 &&
    shipShopMath.shieldFullChargeSeconds(allstopShield, 0) == null &&
    shipShopMath.partStatLine('shield', allstopShield).includes('full charge 5.2s') &&
    shipShopMath.partStatLine('shield', allstopShield).includes('damaged 5.7s') &&
    shipShopMath.partStatLine('shield', allstopShield).includes('downed 11.5s'),
  'ship shop: shield regen and full charge follow the pip band',
)
const ballisticGun = (portId) => ({ portId, kind: 'weapon', size: 3, stats: { Weapon_Power: 0.1, Signature_Em: 100 } })
const ballisticGuns = [ballisticGun('g1'), ballisticGun('g2'), ballisticGun('g3'), ballisticGun('g4')]
const ballisticColumn = shipShopMath.powerColumns(4, ballisticGuns)[0]
const energyGuns = [
  { portId: 'n1', kind: 'weapon', size: 3, stats: { Weapon_Power: 1.5, Signature_Em: 743 } },
  { portId: 'n2', kind: 'weapon', size: 3, stats: { Weapon_Power: 1.5, Signature_Em: 743 } },
  { portId: 'w1', kind: 'weapon', size: 3, stats: { Weapon_Power: 1 } },
  { portId: 'w2', kind: 'weapon', size: 3, stats: { Weapon_Power: 1 } },
]
check(
  shipShopMath.weaponFullPips([{ portId: 'g', kind: 'weapon', size: 1, stats: { Weapon_Power: 1.3 } }]) === 2 &&
    shipShopMath.weaponFullPips(ballisticGuns) === 1 &&
    shipShopMath.weaponFullPips(energyGuns) === 5 &&
    ballisticColumn.blocks.filter((block) => !block.disabled).length === 1 &&
    ballisticColumn.blocks.filter((block) => block.disabled).length === 3 &&
    shipShopMath.powerColumns(4, energyGuns)[0].blocks.every((block) => !block.disabled) &&
    shipShopMath.powerColumns(0, [
      { portId: 's', kind: 'shield', size: 1, stats: { Power_Segments: 3, Power_Min: 1 } },
    ])[0].blocks.every((block) => !block.disabled),
  'ship shop: weapon pips round up to full power, and pips above that stay disabled',
)
const empPart = [{ portId: 'emp', kind: 'emp', size: 4, stats: { Weapon_Power: 1, Emp_Damage: 2750, Emp_Radius: 750, Emp_Charge: 20 } }]
const empColumn = shipShopMath.powerColumns(0, empPart).find((column) => column.id === 'emp')
check(
  empColumn?.blocks.length === 1 &&
    empColumn.blocks[0].size === 1 &&
    shipShopMath.coolantDemand(empPart, new Map([['emp', 1]])) === 1 &&
    shipShopMath.coolantDemand(empPart, new Map([['emp', 0]])) === 0 &&
    shipShopMath.partStatLine('emp', empPart[0].stats).includes('distortion') &&
    shipShopMath.partStatLine('emp', empPart[0].stats).includes('750 m'),
  'ship shop: EMP has its own pip and that pip counts toward cooling',
)
check(
  shipShopMath.resolvedPower(shipShopMath.powerColumns(4, ballisticGuns), { weapons: 4 }, 20).weapons === 1 &&
    shipShopMath.togglePowerColumn(ballisticColumn.blocks, 0, 20) === 1 &&
    shipShopMath.clickPowerColumn(ballisticColumn.blocks, 1, 3, 10) === 1 &&
    shipShopMath.weaponPowerDraw(ballisticGuns, 1) === 0.4 &&
    shipShopMath.weaponPowerDraw([{ portId: 'g', kind: 'weapon', size: 1, stats: { Weapon_Power: 1.3 } }], 2) === 1.3 &&
    shipShopMath.coolantDemand(ballisticGuns, new Map(), 1) === 0.4 &&
    shipShopMath.coolantDemand(ballisticGuns, new Map(), 0) === 0 &&
    shipShopMath.electromagneticSignature(ballisticGuns, new Map(), 18, 1, 1) >
      shipShopMath.electromagneticSignature(ballisticGuns, new Map(), 18, 0, 1),
  'ship shop: ballistic guns fill on one pip, and cooling uses their 0.4 power sum',
)
const nightfall = {
  Power_Segments: 2,
  Power_Min: 1,
  Power_MedStart: 1,
  Power_MedMod: 0.85,
  Power_HighStart: 2,
  Power_HighMod: 1,
  Itemresource_Coolantgeneration: 34,
  Signature_Ir: 3670,
  Signature_Em: 500,
}
const m80Parts = [
  { portId: 'p', kind: 'power', size: 2, stats: { Itemresource_Powergeneration: 18, Signature_Em: 7430 } },
  { portId: 'c', kind: 'cooler', size: 2, stats: nightfall },
  { portId: 'r', kind: 'radar', size: 2, stats: { Power_Segments: 8, Power_Min: 2, Power_HighStart: 1, Power_HighMod: 1, Signature_Em: 2160, Radar_DistanceMin: 1300, Radar_DistanceMax: 2184 } },
  ...[1, 2, 3, 4].map((index) => ({ portId: `d${index}`, kind: 'weapon', size: 5, stats: { Weapon_Power: 0.1, Signature_Em: 41.3 } })),
]
const m80Pips = new Map([['c', 1], ['r', 2]])
const m80Demand = shipShopMath.coolantDemand(m80Parts, m80Pips, 1)
const m80Supply = shipShopMath.coolantSupply(m80Parts, m80Pips)
check(
  m80Demand === 6.4 &&
    Math.floor((m80Demand / m80Supply) * 100) === 44 &&
    shipShopMath.formatShopNumber(shipShopMath.infraredSignature(m80Parts, m80Pips, m80Demand, m80Supply, 1)) === '690.8' &&
    shipShopMath.radarRangeForPips(m80Parts[2].stats, 2) === 1521,
  'ship shop: one NightFall and four ballistic guns cool at 44 percent with IR 690.8',
)
check(
  shipShopMath.coolantBarPercent(m80Supply, m80Demand, false) === 44 &&
    shipShopMath.coolersShutOff(m80Parts, m80Pips) === false &&
    shipShopMath.coolersShutOff(m80Parts, new Map([['r', 2]])) === true &&
    shipShopMath.coolantBarPercent(0, 6.4, true) === shipShopMath.COOLANT_SHUTOFF_PERCENT &&
    shipShopMath.coolantBarPercent(0, 0, false) == null &&
    shipShopMath.coolersShutOff(m80Parts.filter((part) => part.kind !== 'cooler'), new Map()) === false,
  'ship shop: removing every cooler pip shows 999 percent because coolant is shut off',
)

const placeholderText = await import(pathToFileURL(path.join(root, 'scripts/lib/placeholderText.mjs')).href)
const placeholderLeaks = placeholderText.findPlaceholderLeaks({
  blueprints: [
    {
      internalName: 'grin_tractorbeam_s1',
      slots: [{ slotDebugName: 'FRAME', slotDisplayName: '<= PLACEHOLDER =>' }, { slotDisplayName: 'Frame' }],
    },
  ],
  weapons: [{ name: 'placeholder_weapon', displayNameKey: '@LOC_PLACEHOLDER', displayName: '@LOC_PLACEHOLDER' }],
})
check(
  placeholderLeaks.length === 2 &&
    placeholderLeaks.some((leak) => leak.path === 'blueprints[0].slots[0].slotDisplayName') &&
    placeholderLeaks.some((leak) => leak.path === 'weapons[0].displayName') &&
    placeholderText.isPlaceholderText('Criminal Easy Title Placeholder text') &&
    !placeholderText.isPlaceholderText('Frame'),
  'placeholder audit: catches <= PLACEHOLDER => names but skips internal keys and real names',
)
check(
  quality.getPropertyLabel('Cargo_Capacity_Scu') === 'Capacity (SCU)' &&
    quality.getPropertyLabel('Fuel_Hydrogenflow') === 'Hydrogen Flow (SCU/s)' &&
    quality.getPropertyLabel('Fuel_Quantumflow') === 'Quantum Fuel Flow (SCU/s)',
  'industrial stats: ore pod capacity and fuel nozzle flow have member labels',
)
check(
  quality.getPropertyLabel('Shield_PhysicalReduction') === 'Shield Physical Reduction' &&
    quality.getPropertyLabel('Shield_EnergyReduction') === 'Shield Energy Reduction' &&
    quality.getPropertyLabel('Weapon_Power') === 'Power Draw' &&
    quality.getPropertyLabel('Power_Segments') === 'Power Draw' &&
    quality.getPropertyLabel('Power_Min') === 'Power Min' &&
    quality.getPropertyLabel('Temp_IrPerDegree') === 'Temp IR Per Degree' &&
    quality.getPropertyLabel('Temp_IrMinimum') === 'Temp IR Minimum' &&
    quality.getPropertyLabel('Temp_MinCooling') === 'Temp Min Cooling' &&
    quality.getPropertyLabel('Coolant_PowerDraw') === 'Coolant Power Draw' &&
    quality.getPropertyLabel('Signature_Em') === 'EM Signature' &&
    quality.getPropertyLabel('Radar_DistanceMax') === 'Radar Distance Max' &&
    quality.getPropertyLabel('Radar_DistanceMin') === 'Radar Distance Min' &&
    quality.getPropertyLabel('Flight_BoostBackward') === 'Flight Boost Backward' &&
    quality.getPropertyLabel('Weapon_RegenPerSec') === 'Weapon Regen Per Sec' &&
    quality.getPropertyLabel('Emp_Charge') === 'EMP Charge' &&
    quality.getPropertyLabel('Emp_Damage') === 'EMP Damage',
  'component specs: glued stat names split into the words already there',
)
const bretonSpecs = quality.presentBlueprintSpecs({
  Weapon_Damage: 100,
  Weapon_Damage_Energy: 100,
  Health_Maxhealth: 300,
  Weapon_Em: 7920,
  Signature_Em: 1,
  Temp_Enabled: 1,
  Temp_IrPerDegree: 7,
  Coolant_Dynamic: 1,
  Coolant_PowerDraw: 16,
  Radar_Minaimassistdistance: 585,
  Radar_DistanceMin: 585,
  Radar_Maxaimassistdistance: 100,
  Radar_DistanceMax: 695.75,
})
check(
  bretonSpecs.Weapon_Em === 7920 &&
    bretonSpecs.Signature_Em == null &&
    bretonSpecs.Weapon_Damage === 100 &&
    bretonSpecs.Weapon_Damage_Energy === 100 &&
    bretonSpecs.Coolant_Dynamic === 1 &&
    bretonSpecs.Radar_DistanceMin === 585 &&
    bretonSpecs.Radar_Minaimassistdistance === 585 &&
    bretonSpecs.Radar_DistanceMax === 695.75 &&
    bretonSpecs.Radar_Maxaimassistdistance === 100 &&
    quality.presentBlueprintSpecs({ Signature_Em: 40 }).Signature_Em === 40,
  'component specs: only Signature EM is the reverse of EM Signature',
)

const shipItemStatsLib = await import(pathToFileURL(path.join(root, 'scripts/lib/shipItemStats.mjs')).href)
const plantStats = shipItemStatsLib.extractShipItemStats({
  _RecordValue_: {
    Components: [
      { _Type_: 'ItemResourceSignatureParams', EMSignature: { nominalSignature: 7920 }, IRSignature: { nominalSignature: 0 } },
      {
        _Type_: 'SHealthComponentParams',
        Health: 300,
        explosion: {
          hitType: 'explosion',
          damage: { _Type_: 'DamageInfo', DamagePhysical: 0, DamageEnergy: 100, DamageDistortion: 0, DamageThermal: 100, DamageBiochemical: 0, DamageStun: 0 },
        },
      },
    ],
  },
})
check(
  plantStats.Signature_Ir === 0 &&
    plantStats.Explosion_Damage_Energy === 100 &&
    plantStats.Explosion_Damage_Thermal === 100 &&
    plantStats.Explosion_Damage_Physical === 0 &&
    plantStats.Weapon_Damage === undefined &&
    plantStats.Weapon_Damage_Energy === undefined &&
    quality.getPropertyLabel('Explosion_Damage_Energy') === 'Explosion Energy Damage' &&
    quality.getPropertyLabel('Explosion_Damage_Thermal') === 'Explosion Thermal Damage',
  'power plant: explosion damage keeps its prefix, IR 0 is kept, no weapon damage',
)
const laserStats = shipItemStatsLib.extractShipItemStats({
  _RecordValue_: {
    Components: [
      {
        _Type_: 'SCItemWeaponComponentParams',
        fireActions: [{ _Type_: 'SWeaponActionFireSingleParams', fireRate: 600, heatPerShot: 0, launchParams: { pelletCount: 1 } }],
      },
      { _Type_: 'Ammo', damage: { _Type_: 'DamageInfo', DamagePhysical: 0, DamageEnergy: 50, DamageDistortion: 0 } },
    ],
  },
})
check(
  laserStats.Weapon_HeatPerShot === 0 &&
    laserStats.Weapon_Damage === 50 &&
    laserStats.Weapon_Damage_Physical === 0 &&
    laserStats.Explosion_Damage_Energy === undefined &&
    laserStats.Weapon_ChargeTime === undefined &&
    shipShopMath.weaponBurstDps(laserStats) === 500,
  'laser: heat per shot 0 is kept, fields not in the file stay off, DPS unchanged',
)
check(
  shipShopMath.itemIsEquippable({ entityClass: 'stub', displayName: 'Stub', kind: 'radar', size: 1, stats: { Signature_Ir: 0, Explosion_Damage_Energy: 100 }, burstDps: 0 }) === false &&
    shipShopMath.weaponBurstDps({ Weapon_Damage: 10, Weapon_Firerate: 60, Weapon_ChargeTime: 0, Weapon_Pellets: 0 }) === 10,
  'Ship Shop: a 0 spec reads the same as a missing one',
)
const miningLaser = shipItemStatsLib.extractShipItemStats({
  _RecordValue_: {
    Components: [
      { _Type_: 'SEntityComponentMiningLaserParams', throttleLerpSpeed: 7, throttleMinimum: 0.2, miningLaserModifiers: { laserInstability: { value: 35 }, resistanceModifier: { value: 25 }, optimalChargeWindowRateModifier: { value: 0 }, shatterdamageModifier: { value: null } } },
      { _Type_: 'SWeaponActionFireBeamParams', hitType: 'Extraction', mannequinTag: { tag: 'tractor' }, damagePerSecond: { _Type_: 'DamageInfo', DamagePhysical: 0, DamageEnergy: 1295, DamageDistortion: 0, DamageThermal: 0, DamageBiochemical: 0, DamageStun: 0 }, fullDamageRange: 40, zeroDamageRange: 45, heatPerSecond: 0 },
      { _Type_: 'SWeaponActionFireBeamParams', hitType: 'ElectricArc', mannequinTag: { tag: 'laser' }, damagePerSecond: { _Type_: 'DamageInfo', DamagePhysical: 0, DamageEnergy: 3900, DamageDistortion: 0, DamageThermal: 0, DamageBiochemical: 0, DamageStun: 0 }, fullDamageRange: 40, zeroDamageRange: 45, heatPerSecond: 0 },
    ],
  },
})
const miningShown = quality.presentBlueprintSpecs(miningLaser)
check(
  miningLaser.Weapon_Damage === 3900 &&
    miningLaser.Mining_LaserDamage === 3900 &&
    miningLaser.Mining_ExtractorDamage === 1295 &&
    miningLaser.Mining_LaserHeat === 0 &&
    miningLaser.Mining_OptimalWindowRate === 0 &&
    miningLaser.Mining_ShatterDamage === undefined &&
    miningLaser.Weapon_Damage_Energy === undefined &&
    miningShown.Weapon_Damage === undefined &&
    miningShown.Mining_LaserDamage === 3900 &&
    miningShown.Mining_ExtractorDamage === 1295 &&
    quality.getPropertyLabel('Mining_LaserDamage') === 'Laser Damage' &&
    quality.getPropertyLabel('Mining_ExtractorDamage') === 'Extractor Damage',
  'mining laser: the laser beam and the extractor stay separate, and the extractor is not Energy Damage',
)
const miningMods = quality.aggregateModifiers(
  [quality.calculateSlotModifiers(500, [{ property: 'weapon_damage', baseAmount: 1, perQuality: 0 }])],
  miningLaser,
)
check(
  miningMods[0]?.propertyLabel === 'Laser Damage' && miningMods[0]?.baseValue === 3900,
  'mining laser: crafting quality scales Laser Damage',
)

const tickerLinks = await import(pathToFileURL(path.join(outDir, 'tickerLinks.mjs')).href)
const kofiParts = tickerLinks.splitTickerText('Support the site on Ko-fi at ko-fi.com/dumpers_repo. Thanks!')
check(
  kofiParts.length === 3 &&
    kofiParts[1].kind === 'link' &&
    kofiParts[1].text === 'ko-fi.com/dumpers_repo' &&
    kofiParts[1].href === 'https://ko-fi.com/dumpers_repo' &&
    kofiParts[2].text === '. Thanks!',
  'ticker links: trusted bare address becomes an https link without the trailing period',
)
check(
  tickerLinks.splitTickerText('Visit evil.example.com/login now').every((part) => part.kind === 'text') &&
    tickerLinks.trustedTickerHref('https://ko-fi.com.evil.io/x') === null &&
    tickerLinks.trustedTickerHref('https://user@github.com/x') === null &&
    tickerLinks.trustedTickerHref('http://dumpers-repo.com/blueprints') === 'https://dumpers-repo.com/blueprints',
  'ticker links: untrusted or look-alike hosts stay plain text',
)
check(
  tickerLinks.splitTickerText("Dumper's Repo helps your runs.").every((part) => part.kind === 'text'),
  'ticker links: ordinary sentences are not linked',
)

const flightProfile = await import(pathToFileURL(path.join(outDir, 'catalog.mjs')).href)
const flightParse = await import(pathToFileURL(path.join(outDir, 'parseProfile.mjs')).href)
const stickBay = flightProfile.place(flightProfile.EMPTY_SETUP, 'right', 'main', 'scg')
const stickIds = (slot) => flightProfile.optionsFor(stickBay, 'right', slot).map((module) => module.id)
check(
  stickIds('top').includes('sem') && stickIds('top').includes('fsm'),
  'stick top offers SEM-V and FSM-GA',
)
check(
  stickIds('top').includes('fsm') &&
    stickIds('topLeft').length === 0 &&
    stickIds('topRight').length === 0 &&
    stickIds('bottom').length === 0 &&
    !stickIds('left').includes('fsm'),
  'FSM-GA is a top option, not a side or front mount',
)
check(
  stickIds('left').includes('sem-h') && !stickIds('left').includes('sem'),
  'desktop SEM stays on the side bus',
)
const oneSide = flightProfile.place(stickBay, 'right', 'left', 'sem-h')
check(
  flightProfile.optionsFor(oneSide, 'right', 'right').some((module) => module.id === 'sem-h'),
  'both side connectors can hold a desktop SEM',
)
const throttleBay = flightProfile.place(flightProfile.EMPTY_SETUP, 'left', 'main', 'stecs')
check(
  flightProfile.optionsFor(throttleBay, 'left', 'top').some((module) => module.id === 'sem') &&
    flightProfile.optionsFor(throttleBay, 'left', 'top').some((module) => module.id === 'fsm') &&
    !flightProfile.optionsFor(throttleBay, 'left', 'bottom').some((module) => module.id === 'fsm'),
  'a STECS offers SEM-V and FSM-GA on top, and the FSM-GA is not on the front',
)
check(
  !flightProfile.slotAvailable(stickBay, 'right', 'bottom') &&
    flightProfile.slotAvailable(stickBay, 'right', 'left') &&
    flightProfile.slotAvailable(stickBay, 'right', 'right') &&
    !flightProfile.slotAvailable(throttleBay, 'left', 'left') &&
    !flightProfile.slotAvailable(throttleBay, 'left', 'right') &&
    flightProfile.slotAvailable(throttleBay, 'left', 'bottom') &&
    !flightProfile.slotAvailable(flightProfile.EMPTY_SETUP, 'right', 'bottom'),
  'a missing left, right, or bottom mount stays closed',
)
const hiddenGunfighter = flightProfile
  .optionsFor(flightProfile.EMPTY_SETUP, 'right', 'main')
  .some((module) => module.id === 'gf4-scg')
check(!hiddenGunfighter, 'an unlisted Gunfighter stays out of the picker')
const gunfighterListed = new Set([...flightProfile.DEFAULT_LISTED, 'gf4-scg'])
const gunfighterBay = flightProfile.place(flightProfile.EMPTY_SETUP, 'right', 'main', 'gf4-scg')
check(
  flightProfile.slotAvailable(gunfighterBay, 'right', 'top') &&
    !flightProfile.slotAvailable(gunfighterBay, 'right', 'left') &&
    !flightProfile.slotAvailable(gunfighterBay, 'right', 'bottom') &&
    flightProfile.optionsFor(flightProfile.EMPTY_SETUP, 'right', 'main', gunfighterListed).some((module) => module.id === 'gf4-scg'),
  'a listed Gunfighter keeps the top mount and has no side or front connector',
)
check(
  flightProfile.externalOptions(flightProfile.DEFAULT_LISTED, 'ALL').some((module) => module.id === 't-rudder') &&
    !flightProfile.optionsFor(flightProfile.EMPTY_SETUP, 'right', 'main').some((module) => module.id === 't-rudder'),
  'approved T-Rudders are on the external list and not on a stick mount',
)
const throttleHands = new Set([...flightProfile.DEFAULT_LISTED, 'stg'])
const dualThrottle = flightProfile.place(
  flightProfile.place(flightProfile.EMPTY_SETUP, 'left', 'main', 'stecs'),
  'right',
  'main',
  'stg',
)
check(
  dualThrottle.left.main === 'stecs' && dualThrottle.right.main === 'stg',
  'a left-hand throttle and a right-hand throttle can both be placed',
)
check(
  !flightProfile.optionsFor(flightProfile.EMPTY_SETUP, 'right', 'main', throttleHands).some((module) => module.id === 'stecs'),
  'a left-hand throttle stays off the right',
)
const virpilBay = flightProfile.setBrand(flightProfile.EMPTY_SETUP, 'left', 'virpil')
const virpilGrip = flightProfile.place(virpilBay, 'left', 'main', 'vp-alpha-l')
const virpilListed = new Set(['vp-alpha-l', 'vp-warbrd', 'vp-vmax-prime', 'vp-aeromax-l'])
check(
  flightProfile.baseAvailable(virpilGrip, 'left') &&
    !flightProfile.baseAvailable(flightProfile.place(virpilBay, 'left', 'main', 'vp-aeromax-l'), 'left') &&
    flightProfile.baseOptions(virpilGrip, 'left', virpilListed).some((module) => module.id === 'vp-warbrd'),
  'a Virpil grip opens the bases that fit it, and an all-in-one stick does not',
)
const bothVirpil = flightProfile.setBrand(virpilBay, 'right', 'virpil')
check(
  !flightProfile.optionsFor(virpilBay, 'left', 'main').some((module) => module.manufacturer === 'Virpil') &&
    !flightProfile.optionsFor(flightProfile.EMPTY_SETUP, 'left', 'main', virpilListed).some((module) => module.id === 'vp-alpha-l') &&
    flightProfile.optionsFor(virpilBay, 'left', 'main', virpilListed).some((module) => module.id === 'vp-alpha-l') &&
    !flightProfile.optionsFor(bothVirpil, 'right', 'main', virpilListed).some((module) => module.id === 'vp-alpha-l') &&
    !flightProfile.optionsFor(bothVirpil, 'right', 'main', virpilListed).some((module) => module.id === 'vp-aeromax-l') &&
    flightProfile.optionsFor(bothVirpil, 'left', 'main', virpilListed).some((module) => module.id === 'vp-vmax-prime') &&
    flightProfile.optionsFor(bothVirpil, 'right', 'main', virpilListed).some((module) => module.id === 'vp-vmax-prime'),
  'an unlisted Virpil grip stays hidden, a left-hand grip stays off the right, and a throttle with no hand can sit on either side',
)
const storedVirpil = flightProfile.setupFromStored({
  left: { setup: 'virpil', top: null, main: 'vp-alpha-l', base: 'vp-warbrd' },
  right: { main: 'scg', left: null, right: null, top: null, topLeft: null, topRight: null, bottom: null },
})
const storedSides = flightProfile.layoutSides(storedVirpil)
check(
  storedVirpil.left.brand === 'virpil' &&
    storedVirpil.left.base === 'vp-warbrd' &&
    storedVirpil.right.brand === 'vkb' &&
    storedSides.left.setup === 'virpil' &&
    !('left' in storedSides.left) &&
    !('setup' in storedSides.right) &&
    Object.keys(storedSides.right).length === 7,
  'a Virpil side saves top, main, and base, and a VKB side keeps seven slots',
)
const restored = flightProfile.setupFromStored({
  left: { main: 'stecs', bottom: 'stem', top: 'nope' },
  right: { main: 'scg', top: 'fsm', topLeft: 'fsm', topRight: 'fsm' },
  extra: { main: 'scg' },
})
check(
  restored.left.main === 'stecs' &&
    restored.left.bottom === 'stem' &&
    restored.left.top === null &&
    restored.right.top === 'fsm' &&
    restored.right.topLeft === null &&
    restored.right.topRight === null &&
    restored.right.main === 'scg',
  'a saved bay restores known modules and drops mounts that do not fit',
)
const scgSheet = flightProfile.sheetsFor(stickBay).find((sheet) => sheet.device.id === 'scg')
const sample = flightProfile.sampleButton(scgSheet.device)
check(sample.button === 1 && sample.name === 'Trigger stage 1', 'the stick sample is trigger stage 1')
const shiftedStick = flightProfile.shiftDevice(scgSheet.device, 10)
const trigger = shiftedStick.controls.find((control) => control.name === 'Trigger stage 1')
check(trigger.label === '11' && trigger.input === 'js1_button11', 'an accepted press shifts the sheet numbers')
const withFsm = flightProfile.place(stickBay, 'right', 'top', 'fsm')
const fsmSheet = flightProfile.sheetsFor(withFsm).find((sheet) => sheet.device.id === 'fsm')
check(flightProfile.sampleButton(fsmSheet.device).button === 41, 'the FSM-GA sample is button 41')
const shiftedFsm = flightProfile.shiftDevice(fsmSheet.device, -40)
const hdg = shiftedFsm.controls.find((control) => control.name === 'HDG')
check(hdg.label === '1' && hdg.input === 'js1_button1', 'an FSM-GA press moves HDG off 41')
check(
  flightProfile.hearsButtonPress('Mozilla/5.0 Chrome/120.0') &&
    flightProfile.hearsButtonPress('Mozilla/5.0 Chrome/120.0 Edg/120.0') &&
    !flightProfile.hearsButtonPress('Mozilla/5.0 Firefox/120.0') &&
    flightProfile.risingButton([false, false], [false, true]) === 2,
  'only Chrome or Edge hears a button, and a new press is 1-based',
)
check(
  flightProfile.unpressedLabels(withFsm, flightProfile.emptyPresses()).length === 2,
  'each placed module still needs a press',
)
const acceptedPresses = flightProfile.emptyPresses()
acceptedPresses.right.main = { moduleId: 'scg', delta: 0, accepted: true }
acceptedPresses.right.top = { moduleId: 'fsm', delta: -40, accepted: true }
check(flightProfile.unpressedLabels(withFsm, acceptedPresses).length === 0, 'accepted presses open Show Map')
const restoredPresses = flightProfile.pressesFromStored({
  baseline: { scg: 0 },
  right: {
    main: { moduleId: 'scg', delta: 3, accepted: true },
    top: { moduleId: 'nope', delta: 1, accepted: true },
  },
})
check(
  restoredPresses.right.main.delta === 3 && restoredPresses.right.top === null && restoredPresses.left.main === null,
  'a saved press keeps an accepted shift and drops an unknown module',
)
const buttonBits = flightProfile.buttonBitsFromCollections([
  {
    inputReports: [
      {
        reportId: 1,
        items: [
          { reportSize: 16, reportCount: 2, logicalMaximum: 65535, isArray: false },
          { reportSize: 1, reportCount: 8, logicalMaximum: 1, isRange: true, usageMinimum: 1, isArray: false },
        ],
      },
    ],
  },
])
const axisNoise = flightProfile.applyButtonReport([], buttonBits, 1, new Uint8Array([0xff, 0xff, 0xff, 0xff, 0]))
const buttonByte = flightProfile.applyButtonReport([], buttonBits, 1, new Uint8Array([0, 0, 0, 0, 0x41]))
check(
  buttonBits.length === 8 &&
    buttonBits[0].button === 1 &&
    buttonBits[0].byteIndex === 4 &&
    axisNoise.every((high) => high === false) &&
    buttonByte[0] === true &&
    buttonByte[6] === true &&
    buttonByte[1] === false,
  'axis bytes are not button numbers',
)
const splitBits = flightProfile.buttonBitsFromCollections([
  {
    inputReports: [
      {
        reportId: 1,
        items: [{ reportSize: 16, reportCount: 2, logicalMaximum: 65535, isArray: false }],
      },
    ],
    children: [
      {
        inputReports: [
          {
            reportId: 1,
            items: [
              {
                reportSize: 1,
                reportCount: 128,
                logicalMaximum: 1,
                isRange: true,
                usageMinimum: 1,
                isArray: false,
              },
            ],
          },
        ],
      },
    ],
  },
])
const stemBit = splitBits.find((bit) => bit.button === 39)
check(
  stemBit &&
    stemBit.byteIndex === 8 &&
    stemBit.mask === 0x40 &&
    flightProfile.applyButtonReport([], splitBits, 1, (() => {
      const data = new Uint8Array(16)
      data[8] = 0x40
      return data
    })())[38] === true,
  'a STEM button past 32 is read from the throttle report',
)
const paged = flightProfile.buttonBitsFromCollections([
  {
    inputReports: [
      {
        reportId: 1,
        items: [
          {
            reportSize: 1,
            reportCount: 128,
            logicalMaximum: 1,
            isRange: true,
            usageMinimum: 0x00090001,
            isArray: false,
          },
        ],
      },
    ],
  },
])
check(
  paged.find((bit) => bit.button === 63) && !paged.some((bit) => bit.button === 589887),
  'SEM A1 is button 63, not the HID usage code',
)
const separatedBinds = new Map([
  ['js1_button2', ['Flight ready']],
  ['js2_button2', ['Boost']],
])
const separatedProfile = {
  profileName: 'SentinelMax',
  fileName: 'SentinelMax.xml',
  binds: separatedBinds,
  profileBinds: [
    { action: 'flight_ready', label: 'Flight ready', input: 'js1_button2' },
    { action: 'boost', label: 'Boost', input: 'js2_button2' },
  ],
}
check(
  flightParse.bindLabels('js1_button2', separatedBinds).join() === 'Flight ready' &&
    flightParse.bindLabels('js2_button2', separatedBinds).join() === 'Boost' &&
    flightParse.deadBinds(separatedProfile, [{ controls: [{ input: 'js1_button2' }] }]).some((bind) => bind.input === 'js2_button2') &&
    !flightParse.deadBinds(separatedProfile, [
      { controls: [{ input: 'js1_button2' }] },
      { controls: [{ input: 'js2_button2' }] },
    ]).some((bind) => bind.input === 'js2_button2'),
  'joystick 1 and joystick 2 keep their own button actions',
)
const steady = flightProfile.buttonTracks()
check(flightProfile.stableButton(steady, 'pad:0', [false], 0).button === null, 'the first look does not count as a press')
check(flightProfile.stableButton(steady, 'pad:0', [true], 10).button === 1, 'a press counts as soon as the button goes down')
check(flightProfile.stableButton(steady, 'pad:0', [true], 80).button === null, 'holding the same button does not send it again')
const flapping = flightProfile.buttonTracks()
flightProfile.stableButton(flapping, 'pad:1', [false, false, false, false, false, false, false], 0)
let flapped = null
for (const time of [10, 20, 30, 40, 50, 60, 70, 80]) {
  flapped = flightProfile.stableButton(
    flapping,
    'pad:1',
    [time % 20 < 10, false, false, false, false, false, time % 20 < 10],
    time,
  )
}
const stillFlapping = flightProfile.stableButton(flapping, 'pad:1', [true, false, false, false, false, false, true], 200)
const stayedNoisy = flightProfile.stableButton(flapping, 'pad:1', [true, false, false, false, false, false, true], 280)
const other = flightProfile.buttonTracks()
flightProfile.stableButton(other, 'pad:2', [false], 0)
check(
  flapped.button === null &&
    stillFlapping.button === null &&
    stayedNoisy.button === null &&
    flightProfile.stableButton(other, 'pad:2', [true], 10).button === 1 &&
    flightProfile.stableButton(other, 'pad:2', [true], 80).button === null,
  'a controller that flips 1 and 7 is ignored, and another controller still counts',
)

// Loot themes: each place keeps its own gear and drops everyone else's
{
  const themes = await import(pathToFileURL(path.join(root, 'scripts/lib/lootThemes.mjs')).href)
  const tag = (id) => ({ _RecordId_: id })
  const item = (key, ...tags) => ({ key, tags: new Set(tags) })
  const tags = (yes, no = []) => ({ _Type_: 'PoolFilter_Tags', tagFilter: { positiveTags: yes.map(tag), negativeTags: no.map(tag) } })
  const step = (mode, filter) => ({ _Type_: 'PoolFilterInstance', mode, filter })
  const sequence = (...filters) => ({ _Type_: 'PoolFilter_Sequence', filters })
  const choice = (weight, yes, no = [], subThemeModifier = null) => ({
    weight,
    subThemeModifier,
    selector: { _Type_: 'LootV3SecondaryChoiceEntrySelector_Tags', tags: { positiveTags: yes.map(tag), negativeTags: no.map(tag) } },
  })
  const theme = (category, poolFilters, ...choices) => ({
    _RecordValue_: {
      theme: { _Type_: 'LootTheme_Manual', tags: { tags: [tag(category)] }, poolFilters, secondaryChoices: choices.length ? [{ choices }] : [] },
    },
  })
  const pool = [
    item('plain', 'common'),
    item('here', 'common', 'event', 'event-here'),
    item('there', 'common', 'event', 'event-there'),
    item('faction-ours', 'common', 'faction', 'faction-ours'),
    item('faction-theirs', 'common', 'faction', 'faction-theirs'),
    item('untagged'),
  ]
  const keys = (list) => list.map((entry) => entry.key).sort().join()
  const store = {
    event: theme('cat-event', sequence(step('Cumulative', tags([], ['event'])), step('Additive', tags(['event-here'])))),
    faction: theme(
      'cat-faction',
      // A sequence inside a sequence, the way the faction themes are written
      sequence(step('Cumulative', sequence(step('Cumulative', tags([], ['faction'])), step('Additive', tags(['faction-ours']))))),
      choice(0.25, ['faction-ours'], [], {
        _Type_: 'LootSubThemeModifier_Ignore',
        themesToIgnore: { tags: { terms: [{ positiveTags: [tag('cat-flavour')] }] } },
      }),
      choice(1, [], ['faction-ours'])
    ),
    flavour: theme('cat-flavour', sequence(), choice(9, ['fancy']), choice(1, [], ['fancy'])),
    rarity: theme('cat-rarity', sequence(), choice(100, ['common'])),
  }
  const load = (ref) => store[ref]
  const order = ['cat-event', 'cat-rarity', 'cat-faction', 'cat-flavour']
  const active = themes.resolveThemes([['flavour', 'faction', 'event'], ['rarity'], ['rarity']], order, load)
  check(active.map((entry) => entry.category).join() === order.join(), 'loot themes run in the game order, and one set twice counts once')
  const left = themes.filterByThemes(pool, active, load)
  check(
    keys(left) === 'faction-ours,here,plain,untagged',
    'a place keeps its own event and faction gear and drops the rest, nested filters included'
  )
  // Two common items and one common faction item: the faction group is picked first
  const shares = themes.themeShares(
    [item('fancy', 'common', 'fancy'), item('drab', 'common'), item('crew', 'common', 'faction-ours'), item('untagged')],
    active
  )
  const near = (value, want) => Math.abs(value - want) < 1e-9
  check(
    near(shares.get('crew'), 0.25 / 1.25) && near(shares.get('fancy'), 0.8 * 0.9) && near(shares.get('drab'), 0.8 * 0.1),
    'each layer picks a group by weight, and faction gear skips the flavour layer'
  )
  check(!shares.has('untagged'), 'an item that fits no rarity cannot drop')
  const crowd = themes.themeShares([...Array(50)].map((_, i) => item(`c${i}`, 'common')).concat(item('crew', 'common', 'faction-ours')), active)
  check(near(crowd.get('crew'), 0.2), 'a group keeps its chance however many items are in the others')
  const fails = (run) => {
    try {
      run()
      return false
    } catch {
      return true
    }
  }
  check(
    fails(() => themes.runPoolFilter({ _Type_: 'PoolFilter_New' }, pool, load)) &&
      fails(() => themes.runPoolFilter(sequence(step('Sideways', tags(['event']))), pool, load)) &&
      fails(() => themes.resolveThemes([['missing']], order, load)),
    'an unknown loot rule stops the parse instead of being ignored'
  )

  const siteLoot = JSON.parse(readFileSync(path.join(root, 'src/data/game-site-loot.json'), 'utf8'))
  const share = (place, set) =>
    siteLoot.byLocation[place].filter((entry) => entry.kind !== 'npc_gear' && entry.displayName.startsWith(set)).reduce((sum, entry) => sum + entry.ratePct, 0)
  for (const [place, set] of [
    ['lazarus', 'Stirling'],
    ['onyx', 'Geist'],
    ['onyx_science', 'Corbel'],
    ['olp_paf', 'Antium'],
    ['qv_investigation', 'Testudo'],
    ['siege_of_orison', 'BUL-H4'],
  ]) {
    const elsewhere = ['lazarus', 'onyx', 'onyx_science', 'olp_paf', 'qv_investigation', 'siege_of_orison'].filter((id) => id !== place)
    check(
      elsewhere.every((id) => share(place, set) > 10 * share(id, set)),
      `${set} gear belongs to ${place}, not the other sites`
    )
  }
  check(
    siteLoot.locationTypes.every((place) => siteLoot.byLocation[place.id].length > 0),
    'every Loot Finder place has loot'
  )
}

const lootLookup = await import(pathToFileURL(path.join(outDir, 'lootBlueprintLookup.mjs')).href)
{
  const crate = {
    key: 'behr_rifle_ballistic_01',
    locations: [
      { locationTypeId: 'lazarus', ratePct: 1 },
      { locationTypeId: 'siege_of_orison', ratePct: 2 },
    ],
  }
  const npcOnly = {
    key: 'npc:orc_armor_light_core_01',
    locations: [{ locationTypeId: 'siege_of_orison', ratePct: 5 }],
  }
  const emptyLocs = { key: 'gone_item', locations: [] }
  const scitem = {
    key: 'cool_aegs_s01_bracer_scitem',
    locations: [{ locationTypeId: 'olp_paf', ratePct: 0.5 }],
  }
  const collapsedPlushie = {
    key: 'carryable_2h_cy_toy_plushie_penguin_1_a',
    aliasKeys: [
      'carryable_2h_cy_toy_plushie_penguin_2_a',
      'carryable_2h_cy_toy_plushie_penguin_1_destroyed_a',
    ],
    locations: [{ locationTypeId: 'siege_of_orison', ratePct: 0.075 }],
  }
  const index = lootLookup.buildLootEntityIndex([crate, npcOnly, emptyLocs, scitem, collapsedPlushie])
  check(
    lootLookup.blueprintHasLootLocations(index, 'behr_rifle_ballistic_01') &&
      lootLookup.lookupLootItemInIndex(index, 'behr_rifle_ballistic_01').locations.length === 2,
    'loot chest: blueprint in any tracked location keeps the chest with all sites',
  )
  check(
    lootLookup.blueprintHasLootLocations(index, 'orc_armor_light_core_01') &&
      !lootLookup.blueprintHasLootLocations(index, 'gone_item') &&
      !lootLookup.blueprintHasLootLocations(index, 'never_listed'),
    'loot chest: NPC-only gear shows the chest; zero locations or unknown entity hides it',
  )
  check(
    lootLookup.blueprintHasLootLocations(index, 'cool_aegs_s01_bracer') &&
      lootLookup.blueprintHasLootLocations(index, 'cool_aegs_s01_bracer_scitem'),
    'loot chest: entityClass matches with or without _scitem suffix',
  )
  check(
    lootLookup.blueprintHasLootLocations(index, 'carryable_2h_cy_toy_plushie_penguin_2_a') &&
      lootLookup.blueprintHasLootLocations(index, 'carryable_2h_cy_toy_plushie_penguin_1_destroyed_a'),
    'loot chest: collapsed same-name aliasKeys still resolve',
  )
  const afterRemoveSoo = lootLookup.buildLootEntityIndex([
    {
      key: 'behr_rifle_ballistic_01',
      locations: [{ locationTypeId: 'lazarus', ratePct: 1 }],
    },
    { key: 'npc:orc_armor_light_core_01', locations: [] },
  ])
  check(
    lootLookup.blueprintHasLootLocations(afterRemoveSoo, 'behr_rifle_ballistic_01') &&
      !lootLookup.blueprintHasLootLocations(afterRemoveSoo, 'orc_armor_light_core_01'),
    'loot chest: removing one location keeps the chest if another site remains; drops it when none remain',
  )
}

{
  const starMap = await import(pathToFileURL(path.join(outDir, 'starMap.mjs')).href)
  const hl = await import(pathToFileURL(path.join(outDir, 'starMapHighlight.mjs')).href)
  const paint = await import(pathToFileURL(path.join(outDir, 'starMapPaint.mjs')).href)
  const mapDir = path.join(root, 'src/data/star-maps')
  const smIndex = JSON.parse(readFileSync(path.join(mapDir, 'index.json'), 'utf8'))
  const smSystems = {}
  for (const s of smIndex.systems) smSystems[s.id] = JSON.parse(readFileSync(path.join(mapDir, `${s.id}.json`), 'utf8'))
  const stanton = smSystems.stanton
  const byName = (sys, name) => sys.markers.find((m) => m.name === name)

  check(['stanton', 'pyro', 'nyx'].every((id) => smSystems[id]?.markers.length > 0), 'star map: one file per system')
  check(
    !stanton.markers.some((m) => /^lorville$/i.test(m.name) || /^om-?\d/i.test(m.name)),
    'star map: surface cities and orbital markers stay off the map',
  )
  const halo = byName(stanton, 'Aaron Halo')
  check(
    stanton.markers.filter((m) => m.kind === 'belt' && !m.parentName).length === 1 &&
      halo.innerRadiusM > Math.hypot(byName(stanton, 'Crusader').x, byName(stanton, 'Crusader').y) &&
      halo.outerRadiusM < Math.hypot(byName(stanton, 'ArcCorp').x, byName(stanton, 'ArcCorp').y),
    'star map: Aaron Halo is one band between Crusader and ArcCorp',
  )

  // Wide view: every planet is a disc. Close view: a moon matches its own planet.
  const crusader = byName(stanton, 'Crusader')
  const hurston = byName(stanton, 'Hurston')
  const yela = byName(stanton, 'Yela')
  const fit = starMap.systemBodyScale(stanton, 400 / 7e10)
  const hurstonFit = starMap.orbDisplayRadiusPx(hurston, fit)
  const crusaderFit = starMap.orbDisplayRadiusPx(crusader, fit)
  check(
    hurstonFit >= 10 && crusaderFit > hurstonFit && hurstonFit / crusaderFit > hurston.radiusM / crusader.radiusM,
    'star map: zoomed out, rocky planets stay discs and Crusader stays the largest',
  )
  const close = starMap.systemBodyScale(stanton, 200 / crusader.radiusM, 400 / 7e10)
  const iconR = starMap.ICON_PX / 2
  const moonCap = iconR * 2
  const cellin = byName(stanton, 'Cellin')
  const daymar = byName(stanton, 'Daymar')
  check(
    starMap.orbDisplayRadiusPx(crusader, close) <= 48 &&
      starMap.orbDisplayRadiusPx(yela, close) === moonCap &&
      starMap.orbDisplayRadiusPx(cellin, close) === moonCap &&
      starMap.orbDisplayRadiusPx(daymar, close) === moonCap,
    'star map: zoomed moons are one size, two icons across',
  )
  check(
    starMap.ICON_PX <= starMap.orbDisplayRadiusPx(crusader, fit),
    'star map: station icon is much smaller than the largest planet',
  )
  const starPx = starMap.orbDisplayRadiusPx(byName(stanton, 'Stanton'), fit)
  check(
    starPx > starMap.orbDisplayRadiusPx(crusader, fit) &&
      starPx < Math.hypot(hurston.x, hurston.y) * fit.pxPerM,
    'star map: star is larger than any planet but inside the first orbit',
  )

  // Orbital stations are drawn just outside the planet and stay on the map.
  const project = (scale) =>
    stanton.markers
      .filter((m) => m.kind !== 'belt')
      .map((m) => {
        const at = starMap.displayPositionM(m, scale)
        return {
          marker: m,
          sx: 450 + at.x * scale.pxPerM,
          sy: 350 - at.y * scale.pxPerM,
          r: starMap.ORB_KINDS.has(m.kind) ? starMap.orbDisplayRadiusPx(m, scale) : starMap.ICON_PX / 2,
        }
      })
  const seraphim = stanton.markers.find((m) => /seraphim/i.test(m.name))
  const visibleFar = starMap.declutterMarkers(project(fit))
  const clearsPlanet = (station, planet) => {
    const at = starMap.displayPositionM(station, fit)
    const d = Math.hypot(at.x - planet.x, at.y - planet.y) * fit.pxPerM
    return d > starMap.orbDisplayRadiusPx(planet, fit) + starMap.ICON_PX / 2
  }
  const everus = byName(stanton, 'Everus Harbor')
  const baijini = byName(stanton, 'Baijini Point')
  const tressler = byName(stanton, 'Port Tressler')
  check(visibleFar.has(crusader.id), 'star map: planets always show')
  check(
    seraphim && visibleFar.has(seraphim.id) && clearsPlanet(seraphim, crusader) &&
      clearsPlanet(everus, hurston) && clearsPlanet(baijini, byName(stanton, 'ArcCorp')) &&
      clearsPlanet(tressler, byName(stanton, 'microTech')),
    'star map: orbital stations show just outside their planet',
  )
  const comm = byName(stanton, 'Comm Array ST1-61')
  const hurstonClose = starMap.systemBodyScale(stanton, fit.pxPerM * 40, fit.pxPerM)
  const commAt = starMap.displayPositionM(comm, hurstonClose)
  const commClear = Math.hypot(commAt.x - hurston.x, commAt.y - hurston.y) * hurstonClose.pxPerM
  const projectClose = (scale) =>
    stanton.markers.map((m) => {
      const at = starMap.displayPositionM(m, scale)
      return {
        marker: m,
        sx: at.x * scale.pxPerM,
        sy: -at.y * scale.pxPerM,
        r: starMap.ORB_KINDS.has(m.kind) ? starMap.orbDisplayRadiusPx(m, scale) : starMap.ICON_PX / 2,
      }
    })
  check(
    comm &&
      commClear > starMap.orbDisplayRadiusPx(hurston, hurstonClose) + starMap.ICON_PX / 2 &&
      starMap.declutterMarkers(projectClose(hurstonClose)).has(comm.id),
    'star map: a comm array beside Hurston shows once it clears the disc',
  )
  check(
    seraphim && starMap.declutterMarkers(project(fit), new Set([seraphim.id])).has(seraphim.id),
    'star map: a highlighted marker always shows',
  )

  // Highlight contract.
  check(hl.normalizeMapName('PYR6 L3 · Endgame') === 'pyr6l3', 'star map: chip suffix is ignored')
  check(hl.matchMarkers('CRU-L3', smSystems).some((m) => m.systemId === 'stanton'), 'star map: CRU-L3 finds the station')
  check(hl.matchMarkers('Daymar', smSystems)[0]?.kind === 'moon', 'star map: surface ore resolves to its moon')
  check(hl.matchMarkers('microTech', smSystems)[0]?.kind === 'planet', 'star map: surface ore resolves to its planet')
  const poolG = hl.matchMarkers('Lagrange G', smSystems)
  check(
    poolG.length > 0 && poolG.every((m) => m.systemId === 'pyro' && m.kind === 'cluster') &&
      hl.matchMarkers('Lagrange Occupied', smSystems).length === poolG.length,
    'star map: Lagrange G / Occupied pools blink the numbered Pyro asteroid clusters',
  )
  const two = hl.resolveStarMapSystem({ marks: ['Hurston', 'Monox'] }, smSystems, smIndex)
  check(
    two.kind === 'multiple' && two.systemIds.length === 2 && two.systemIds.includes('stanton') && two.systemIds.includes('pyro'),
    'star map: marks in two systems offer those two systems',
  )
  const none = hl.resolveStarMapSystem({ marks: ['Nowhere Special'] }, smSystems, smIndex)
  check(none.kind === 'none' && none.systemIds.length === smIndex.systems.length, 'star map: no match offers every system')
  const one = hl.resolveStarMapSystem({ marks: ['Daymar', 'Yela'] }, smSystems, smIndex)
  check(one.kind === 'single' && one.systemId === 'stanton', 'star map: one system opens directly')
  const search = hl.starMapSearch({ marks: ['Daymar', 'CRU-L3'], route: ['Hurston', 'Monox'] })
  const back = hl.payloadFromSearch(search)
  check(back.marks.join() === 'Daymar,CRU-L3' && back.route.join() === 'Hurston,Monox', 'star map: search params round-trip')

  // Blink: 500ms fade in, 750ms fade out.
  check(starMap.blinkAlpha(0) === 0, 'blink: starts hidden')
  check(starMap.blinkAlpha(500) === 1, 'blink: full after 500ms fade in')
  check(Math.abs(starMap.blinkAlpha(500 + 375) - 0.5) < 1e-9, 'blink: half way through the 750ms fade out')
  check(starMap.blinkAlpha(1250) === 0, 'blink: cycle repeats at 1250ms')

  // Route across two systems.
  const routePayload = { start: 'Hurston', route: ['Monox'] }
  const routeStart = hl.resolveStarMapSystem(routePayload, smSystems, smIndex)
  check(routeStart.kind === 'single' && routeStart.systemId === 'stanton', 'route: opens the start system')
  const points = hl.expandRoute(routePayload, smSystems, smIndex.links)
  const stantonLegs = hl.routeSegmentsInSystem(points, 'stanton')
  const lastStanton = stantonLegs[stantonLegs.length - 1]?.[1]
  check(lastStanton?.kind === 'jump_point' && lastStanton.toSystem === 'pyro', 'route: Stanton leg stops at the departure jump')
  const leave = hl.jumpContinuations(points, 'stanton', smIndex)
  check(
    leave.length === 1 && leave[0].systemName === 'Pyro' && leave[0].markerId === lastStanton.id,
    'star map: leaving a system is a jump label, not a cart',
  )
  check(hl.jumpContinuations(points, 'pyro', smIndex).length === 0, 'star map: arriving in a system does not ask you to jump again')
  const open = hl.placeCallout(200, 200, 12, 40, 40, [], 900, 700)
  const blocked = hl.placeCallout(200, 200, 12, 40, 40, [{ x: open.x - 20, y: open.y - 20, w: 40, h: 40 }], 900, 700)
  check(
    (blocked.x !== open.x || blocked.y !== open.y) && Math.hypot(blocked.x - 200, blocked.y - 200) >= Math.hypot(open.x - 200, open.y - 200) - 0.01,
    'star map: a telemetry pin shifts, and the gold line can grow, to miss what is already drawn',
  )
  const pyroLegs = hl.routeSegmentsInSystem(points, 'pyro')
  check(
    pyroLegs[0]?.[0].kind === 'jump_point' && pyroLegs[pyroLegs.length - 1]?.[1].name === 'Monox',
    'route: continues from the arrival jump to the stop',
  )
  const shopHere = hl.shoppingMapPayload({
    from: 'Seraphim Station',
    stops: [{ place: 'Seraphim Station', lines: [{ action: 'buy', label: '40 SCU of Chlorine' }] }],
    progressive: true,
  }, smSystems)
  check(
    shopHere.category === 'shopping' && shopHere.marks?.join() === 'Seraphim Station' && !shopHere.route && !shopHere.active,
    'star map: a haul that starts where it buys blinks that place',
  )
  const shopOn = hl.shoppingMapPayload({
    from: 'Area18',
    progressive: true,
    stops: [
      { place: 'Area18', lines: [{ action: 'buy', label: 'Chlorine' }] },
      { place: 'Seraphim Station', lines: [{ action: 'sell', label: 'Chlorine' }] },
    ],
  }, smSystems)
  check(
    shopOn.start === 'ArcCorp' && shopOn.route?.join() === 'Seraphim Station' && shopOn.active === 'Seraphim Station' && shopOn.shops?.[0]?.place === 'Area18',
    'star map: a haul in progress routes from the start to the current stop',
  )
  const haulMark = hl.shoppingMapPayload({
    category: 'hauler',
    from: 'Seraphim Station',
    progressive: true,
    stops: [{ place: 'Area18', lines: [{ action: 'buy', label: 'Carbon' }] }],
  }, smSystems)
  check(haulMark.category === 'hauler' && shopHere.category === 'shopping', 'star map: a haul uses the hauler icon and a cart stays a cart')
  const yelaRatio = (782000 - 482000) / ((482000 + 782000) / 2)
  const yelaMid = 80 / yelaRatio
  const liveHaul = hl.haulMapPayload({
    from: 'Area18',
    current: 1,
    stops: [
      { place: 'Seraphim Station', lines: [{ action: 'buy', label: '40 SCU of Chlorine' }] },
      { place: 'HUR-L5 High Course Station', lines: [{ action: 'sell', label: '40 SCU of Chlorine' }] },
      { place: 'Everus Harbor', lines: [{ action: 'buy', label: '20 SCU of Gold' }] },
    ],
  }, smSystems)
  const livePoints = hl.expandRoute(JSON.parse(JSON.stringify(liveHaul)), smSystems, smIndex.links)
  const liveLegs = hl.routeSegmentsInSystem(livePoints, 'stanton')
  check(
    liveHaul.category === 'hauler' &&
      liveHaul.active === 'HUR-L5 High Course Station' &&
      liveHaul.shops.length === 2 &&
      !liveHaul.shops.some((shop) => shop.place === 'Everus Harbor') &&
      !liveHaul.route.includes('Everus Harbor') &&
      hl.routeLegTone(livePoints, livePoints.findIndex((p) => p.name === 'ArcCorp'), liveHaul.active) === 'dim' &&
      liveLegs.some(([a, b]) => a.name === 'Seraphim Station' && b.name === 'HUR-L5 High Course Station') &&
      hl.routeLegTone(livePoints, livePoints.findIndex((p) => p.name === 'Seraphim Station'), liveHaul.active) === 'bright',
    'star map: a stored haul shows stops through the current one, dims the traveled leg, and leaves the current leg bright',
  )
  const listedHaul = hl.haulMapPayload({
    from: 'Area18',
    current: 0,
    stops: liveHaul.shops,
    pins: [
      { place: 'Seraphim Station', lines: [{ action: 'buy', label: '40 SCU of Chlorine' }] },
      { place: 'Everus Harbor', lines: [{ action: 'sell', label: '20 SCU of Gold' }] },
    ],
  }, smSystems)
  check(
    listedHaul.shops.length === 2 && listedHaul.shops[1].place === 'Everus Harbor' && !listedHaul.route?.includes('Everus Harbor'),
    'star map: an explicit pin list can show stops the route line has not reached',
  )
  const movedHaul = hl.haulMapPayload({
    from: 'Hurston',
    current: 1,
    stops: [
      { place: 'Seraphim Station', lines: [{ action: 'buy', label: '10 SCU of Steel' }] },
      { place: 'Monox', lines: [{ action: 'sell', label: '10 SCU of Steel' }] },
    ],
  }, smSystems)
  const movedOpen = hl.resolveStarMapSystem(movedHaul, smSystems, smIndex)
  check(
    movedOpen.kind === 'single' && movedOpen.systemId === 'pyro',
    'star map: reopening a haul opens the system of the current stop',
  )
  check(
    paint.beltSpeckCount(yelaMid) === 100 &&
      paint.beltSpeckCount(yelaMid * 4) === 400 &&
      paint.beltSpeckCount(yelaMid) < paint.beltSpeckCount(yelaMid * 4) &&
      paint.beltSpeckCount(8) < paint.beltSpeckCount(yelaMid),
    'star map: belt specks scale with ring length, using Yela as the density',
  )
  check(
    Math.abs(paint.beltSpeckSize(1) - 4.8) < 1e-9 && paint.beltSpeckSize(0.9) > 2.4 && paint.beltSpeckSize(0.2) < 2.4,
    'star map: the largest belt specks are twice the old rock size',
  )
  const xy = (p) => [Math.cos(p.ang) * p.dist, Math.sin(p.ang) * p.dist]
  const wander = { ang: 0.8, dist: 0.4, phase: 0.4, spin: 1, roll: 0.05 }
  let wanderBack = false
  let prev = xy(paint.starMotePlace(wander, 0))
  let prevStep = null
  for (let t = 800; t <= 28000; t += 800) {
    const p = xy(paint.starMotePlace(wander, t))
    const step = [p[0] - prev[0], p[1] - prev[1]]
    if (prevStep && step[0] * prevStep[0] + step[1] * prevStep[1] < 0) wanderBack = true
    prevStep = step
    prev = p
  }
  const bounce = { ang: 0, dist: 0.5, phase: 0, spin: 1, roll: 0.8 }
  const otherWay = { ang: 0, dist: 0.5, phase: Math.PI, spin: 1, roll: 0.85 }
  let inside = true
  let wentOut = false
  let cameBack = false
  let lastX = xy(paint.starMotePlace(bounce, 0))[0]
  for (let t = 500; t <= 44000; t += 500) {
    const p = paint.starMotePlace(bounce, t)
    const [x, y] = xy(p)
    if (Math.hypot(x, y) > 0.91) inside = false
    if (x > lastX + 0.004) wentOut = true
    if (wentOut && x < lastX - 0.004) cameBack = true
    lastX = x
  }
  const forth = xy(paint.starMotePlace(bounce, 3600))
  const opposite = xy(paint.starMotePlace(otherWay, 3600))
  check(
    wanderBack &&
      inside &&
      wentOut &&
      cameBack &&
      forth[0] > 0.55 &&
      opposite[0] < 0.45 &&
      paint.starDiscTurn(10000) > paint.starDiscTurn(0),
    'star map: some sun cells turn back, the rest bounce inside the limb, and the disc turns',
  )
  const nudged = paint.starVelocityNudge(0.00007, 0, 0, 1, 0.2)
  check(
    paint.starSpotBand(0.95) === 2 &&
      paint.starSpotBand(0.5) === 1 &&
      paint.starSpotBand(0.1) === 0 &&
      paint.starMoteOverlap(2, 1, 1) === 0 &&
      paint.starMoteOverlap(1.5, 1, 1) > 0.2 &&
      paint.starClusterPull(0.25, 20) > paint.starClusterPull(0.2, 20) &&
      paint.starClusterPull(0.2, 20) > 0 &&
      paint.starClusterPull(0.19, 0) === 0 &&
      paint.starClusterPull(0.35, 20.5) === 0 &&
      paint.starRepelScale(0.4, 2, 0) === 0.4 &&
      paint.starRepelScale(0.4, 2, 1) === 0 &&
      paint.starRepelScale(0.4, 1, 1) === 0 &&
      Math.abs(Math.hypot(nudged.vx, nudged.vy) / 0.00007 - 1) < 1e-6 &&
      nudged.vy > 0,
    'star map: same colors cluster while overlapped and aligned, and only light and dark repel',
  )
  check(
    hl.isStarMapPath('/star-map') &&
      hl.isStarMapPath('/star-map/') &&
      hl.isStarMapPath('/star-map/stanton') &&
      !hl.isStarMapPath('/star-maps') &&
      !hl.isStarMapPath('/'),
    'star map: the dedicated tab only stays on the map',
  )
  const haulPins = hl.groupShopPins([
    { place: 'Area18', lines: [{ action: 'buy', label: '100 SCU of Steel' }] },
    { place: 'Seraphim Station', lines: [{ action: 'sell', label: '100 SCU of Steel' }] },
    { place: 'Area18', lines: [{ action: 'buy', label: '592 SCU of Carbon' }] },
  ], smSystems, 'stanton')
  check(
    haulPins.length === 2 &&
      haulPins[0].lines.map((line) => line.label).join('|') === '100 SCU of Steel|592 SCU of Carbon' &&
      haulPins[1].lines[0]?.label === '100 SCU of Steel',
    'star map: a later haul commodity is added to that place, not hidden behind the first',
  )
  const cart = hl.shoppingMapPayload({
    from: 'Area18',
    stops: [
      { place: 'Area18', lines: [{ action: 'buy', label: 'Gatling' }] },
      { place: 'HUR-L5 High Course Station', lines: [{ action: 'buy', label: 'Bomb' }] },
    ],
  }, smSystems)
  check(!cart.active && cart.start === 'ArcCorp' && cart.route?.join() === 'HUR-L5 High Course Station', 'star map: a cart route is all current, with no dimmed leg')
  const jumped = [
    { name: 'Area18', kind: 'landing' },
    { name: 'Seraphim Station', kind: 'station' },
    { name: 'Stanton - Pyro Jump Point', kind: 'jump_point' },
    { name: 'Pyro-Stanton Jump Point', kind: 'jump_point' },
    { name: 'Checkmate', kind: 'station' },
  ]
  const revisited = [
    { name: 'Ruin Station', kind: 'station' },
    { name: 'Monox', kind: 'station' },
    { name: 'Ruin Station', kind: 'station' },
    { name: 'Gaslight', kind: 'station' },
  ]
  const revisitedLegs = hl.routeSegmentsInSystem(
    revisited.map((point, i) => ({ ...point, id: String(i), systemId: 'pyro' })),
    'pyro',
  )
  check(
    hl.routeLegTone(revisited, 0, 'Ruin Station') === 'dim' &&
      hl.routeLegTone(revisited, 1, 'Monox') === 'dim' &&
      hl.routeLegTone(revisited, 2, 'Monox') === 'bright' &&
      hl.routeLegTone(revisited, 0, undefined) === 'bright' &&
      revisitedLegs.map((leg) => leg[2]).join() === '0,1,2',
    'star map: a haul keeps earlier legs dim when a stop is visited again or the active name matches an earlier marker',
  )
  check(
    hl.routeLegTone(jumped, 0, 'Checkmate') === 'dim' &&
      hl.routeLegTone(jumped, 1, 'Checkmate') === 'bright' &&
      hl.routeLegTone(jumped, 3, 'Checkmate') === 'bright',
    'star map: traveled haul legs are dim and the current leg, including its jumps, is bright',
  )
  check(
    hl.systemPath('stanton', 'nyx', smIndex.links)?.join('>') === 'stanton>pyro>nyx',
    'route: crosses systems through jump links',
  )

  // Nyx belts sit on their own segment orbits.
  const nyx = smSystems.nyx
  const glaciem = byName(nyx, 'Glaciem Ring')
  const keeger = byName(nyx, 'Keeger Belt')
  check(glaciem && keeger && glaciem.outerRadiusM < keeger.innerRadiusM, 'star map: Glaciem Ring is inside Keeger Belt')
  const levski = byName(nyx, 'Levski')
  const levskiD = levski ? Math.hypot(levski.x, levski.y, levski.z) : 0
  check(
    levski?.kind === 'station' &&
      levski.aliases.includes('Delamar') &&
      levskiD > glaciem.innerRadiusM &&
      levskiD < glaciem.outerRadiusM &&
      starMap.starMapPoiGroup(levski)?.label === 'Station' &&
      starMap.starMapPoiGroup(levski)?.startsHidden === false &&
      !stanton.markers.some((m) => m.name === 'Lorville' || m.name === 'Orison' || m.name === 'Area18' || m.name === 'New Babbage'),
    'star map: Levski is a station in the Glaciem Ring, and planet cities stay off the map',
  )
  const nyxQv = nyx.markers.filter((m) => m.kind === 'qv')
  const onKeeger = nyxQv.filter((m) => {
    const d = Math.hypot(m.x, m.y)
    return d >= keeger.innerRadiusM && d <= keeger.outerRadiusM
  })
  check(
    !nyx.markers.some((m) => m.kind === 'outlaw') && nyxQv.length === 10 && onKeeger.length === nyxQv.length,
    'star map: Nyx keeps the breaker stations on the Keeger Belt and stores no outlaw stations',
  )

  // Planet and moon asteroid rings are centred on their body.
  const yelaRing = byName(stanton, 'Yela Ring')
  check(
    yelaRing?.kind === 'belt' && yelaRing.parentName === 'Yela' && yelaRing.x === yela.x && yelaRing.y === yela.y &&
      yelaRing.innerRadiusM > yela.radiusM && yelaRing.outerRadiusM > yelaRing.innerRadiusM,
    'star map: Yela Ring circles Yela outside its surface',
  )
  const terminus = byName(smSystems.pyro, 'Terminus')
  const terminusRing = byName(smSystems.pyro, 'Terminus Ring')
  check(
    terminusRing?.parentName === 'Terminus' && terminusRing.x === terminus.x && terminusRing.innerRadiusM > terminus.radiusM,
    'star map: Terminus Ring circles Pyro VI',
  )
  check(hl.matchMarkers('Yela Ring', smSystems)[0]?.id === yelaRing.id, 'star map: Yela Ring marks its own band')
  const ringScale = starMap.systemBodyScale(stanton, 400 / 7e10)
  check(
    yelaRing.innerRadiusM * starMap.beltPxPerM(yelaRing, yela, ringScale) > starMap.orbDisplayRadiusPx(yela, ringScale),
    'star map: zoomed out, Yela Ring is still drawn outside the enlarged moon',
  )
  check(starMap.beltPxPerM(byName(stanton, 'Aaron Halo'), null, ringScale) === ringScale.pxPerM, 'star map: star belts use map scale')

  // Planet discs stay readable. They are not a true-radius share of the gas giant.
  const fitPx = 400 / 7e10
  const at = (zoom) => starMap.systemBodyScale(stanton, fitPx * zoom, fitPx)
  const arcCorp = byName(stanton, 'ArcCorp')
  const microTech = byName(stanton, 'microTech')
  check(
    [hurston, arcCorp, microTech].every((p) => {
      const px = starMap.orbDisplayRadiusPx(p, fit)
      return px >= 8 && Math.abs(px - hurstonFit) < 1
    }),
    'star map: zoomed out, the rocky planets are the same size disc',
  )
  const arial = byName(stanton, 'Arial')
  const hurstonMoons = at(80000 / 52.7e6 / fitPx)
  check(
    starMap.orbDisplayRadiusPx(crusader, at(1)) * 2 === starMap.ICON_PX * 2 &&
      starMap.orbDisplayRadiusPx(crusader, at(24)) === starMap.orbDisplayRadiusPx(crusader, at(1)) &&
      starMap.orbDisplayRadiusPx(hurston, at(24)) === hurstonFit,
    'star map: zoomed out, a planet is twice an icon and stays that size',
  )
  check(
    starMap.orbDisplayRadiusPx(hurston, at(64)) > hurstonFit &&
      starMap.orbDisplayRadiusPx(hurston, at(128)) > starMap.orbDisplayRadiusPx(hurston, at(64)),
    'star map: zooming past the wide view grows Hurston',
  )
  const planets = stanton.markers.filter((m) => m.kind === 'planet')
  let planetGrew = true
  for (const planet of planets) {
    let prev = 0
    for (let step = 0; step < 24; step++) {
      const px = starMap.orbDisplayRadiusPx(planet, at(Math.pow(1.38, step)))
      if (px + 1e-6 < prev) planetGrew = false
      prev = px
    }
  }
  check(planetGrew, 'star map: zooming in never shrinks a planet')
  check(
    starMap.orbDisplayRadiusPx(hurston, at(64)) > hurstonFit &&
      starMap.orbDisplayRadiusPx(hurston, hurstonMoons) > hurstonFit &&
      starMap.orbDisplayRadiusPx(hurston, at(400)) === starMap.orbDisplayRadiusPx(hurston, at(800)),
    'star map: Hurston grows, then stops at its on-screen maximum',
  )
  const moonSystems = [stanton, smSystems.pyro, smSystems.nyx]
  let moonsInRange = true
  for (const sys of moonSystems) {
    const wide = starMap.systemBodyScale(sys, fitPx, fitPx)
    const tight = starMap.systemBodyScale(sys, fitPx * 400, fitPx)
    for (const moon of sys.markers.filter((m) => m.kind === 'moon')) {
      const near = starMap.orbDisplayRadiusPx(moon, wide)
      const far = starMap.orbDisplayRadiusPx(moon, tight)
      if (far + 1e-6 < iconR || far > iconR * 2 + 1e-6 || far + 1e-6 < near) moonsInRange = false
    }
  }
  check(
    moonsInRange &&
      starMap.orbDisplayRadiusPx(arial, hurstonMoons) === iconR * 2 &&
      starMap.orbDisplayRadiusPx(byName(stanton, 'Aberdeen'), hurstonMoons) === iconR * 2,
    'star map: every moon is the same size, from one icon up to two',
  )
  const gasNames = new Set(['Crusader', 'Pyro V', 'Nyx III'])
  let mapsShareScale = true
  for (const zoom of [1, 8, 80]) {
    const rocky = []
    const gas = []
    const moons = []
    for (const id of ['stanton', 'pyro', 'nyx']) {
      const sys = smSystems[id]
      const scale = starMap.systemBodyScale(sys, fitPx * zoom, fitPx)
      for (const marker of sys.markers) {
        const px = starMap.orbDisplayRadiusPx(marker, scale)
        if (marker.kind === 'planet') (gasNames.has(marker.name) ? gas : rocky).push(px)
        if (marker.kind === 'moon') moons.push(px)
      }
    }
    const same = (vals) => vals.length > 0 && vals.every((n) => Math.abs(n - vals[0]) < 1e-6)
    if (!same(rocky) || !same(gas) || !same(moons)) mapsShareScale = false
  }
  check(mapsShareScale, 'star map: Stanton, Pyro, and Nyx share one planet size and one moon size')
  const crusaderMoons = at(60 / 50.9e6 / fitPx)
  check(
    starMap.orbDisplayRadiusPx(crusader, crusaderMoons) <= starMap.orbDisplayRadiusPx(crusader, at(200)) &&
      starMap.orbDisplayRadiusPx(crusader, at(200)) === starMap.orbDisplayRadiusPx(crusader, at(400)),
    'star map: Crusader stops growing at its on-screen maximum',
  )
  // Zoomed to Crusader with Aaron Halo crossing the view: the moons spread past the disc.
  const crusaderArea = at(140 / (halo.outerRadiusM - halo.innerRadiusM) / fitPx)
  const crusaderPx = starMap.orbDisplayRadiusPx(crusader, crusaderArea)
  const moonPx = (m) => {
    const p = starMap.displayPositionM(m, crusaderArea)
    return Math.hypot(p.x - crusader.x, p.y - crusader.y) * crusaderArea.pxPerM
  }
  const crusaderMoonsOut = ['Cellin', 'Daymar', 'Yela'].map((n) => moonPx(byName(stanton, n)))
  check(
    crusaderMoonsOut.every((d) => d > crusaderPx + 6) && crusaderMoonsOut[0] < crusaderMoonsOut[1] && crusaderMoonsOut[1] < crusaderMoonsOut[2],
    "star map: at Crusader's zoom its moons show past the disc, in their true order",
  )
  check(
    starMap.moonSpread(crusader, at(1)) === 1,
    'star map: at the whole-system view the moons stay tucked in',
  )
  let stantonExtent = 0
  for (const marker of stanton.markers) {
    stantonExtent = Math.max(
      stantonExtent,
      Math.hypot(marker.x, marker.y) + (marker.kind === 'belt' ? marker.outerRadiusM || 0 : 0),
    )
  }
  const seraphimStop = byName(stanton, 'Seraphim Station')
  const seraphimHalf = starMap.starMapFocusHalfM(stanton, [seraphimStop], stantonExtent)
  const yelaOrbit = Math.hypot(yela.x - crusader.x, yela.y - crusader.y)
  const cruStop = byName(stanton, 'CRU L1')
  const cruHalf = starMap.starMapFocusHalfM(stanton, [cruStop], stantonExtent)
  const hurstonArc = starMap.starMapFocusHalfM(stanton, [hurston, arcCorp], stantonExtent)
  const routeSpan = Math.max(Math.abs(hurston.x - arcCorp.x), Math.abs(hurston.y - arcCorp.y)) / 2
  check(
    seraphimHalf <= yelaOrbit * 1.45 + 1 && seraphimHalf < stantonExtent / 40 &&
      cruHalf > seraphimHalf && cruHalf < stantonExtent / 40 &&
      Math.abs(hurstonArc - routeSpan) < 1,
    'star map: one stop zooms in, and a route frames the line between its stops',
  )
  check(
    starMap.TELEMETRY_ICON_PX === starMap.ICON_PX * 2,
    'star map: every telemetry icon is twice a normal icon',
  )
  const grimHex = byName(stanton, 'Grim HEX')
  const yelaZoom = at(150 / 782e3 / fitPx)
  const grimAt = starMap.displayPositionM(grimHex, yelaZoom)
  const grimD = Math.hypot(grimAt.x - yela.x, grimAt.y - yela.y) * yelaZoom.pxPerM
  const k = starMap.beltPxPerM(yelaRing, yela, yelaZoom)
  check(
    grimD > yelaRing.innerRadiusM * k && grimD < yelaRing.outerRadiusM * k &&
      grimD > starMap.orbDisplayRadiusPx(yela, yelaZoom),
    'star map: Grim HEX is drawn inside Yela Ring and off the moon',
  )
  const supervisors = smSystems.pyro.markers.filter((m) => m.kind === 'supervisor').map((m) => m.name).sort()
  check(
    supervisors.join() === 'PYAM-SUPVISR-3-4,PYAM-SUPVISR-3-5' &&
      starMap.STAR_MAP_KIND_LABELS.supervisor === 'Supervisor Station',
    `star map: only the two PYAM supervisor stations use the Supervisor icon (${supervisors.join(', ')})`,
  )
  check(
    ['Checkmate', 'Orbituary', 'Ruin Station'].every((n) => byName(smSystems.pyro, n)?.kind === 'station'),
    'star map: Checkmate, Orbituary and Ruin Station are plain stations',
  )
  const pyroMap = smSystems.pyro
  const checkmate = byName(pyroMap, 'Checkmate')
  const gaslight = byName(pyroMap, 'Gaslight')
  const pyroV = byName(pyroMap, 'Pyro V')
  const ruin = byName(pyroMap, 'Ruin Station')
  const bearing = (marker) => Math.atan2(marker.y, marker.x)
  check(
    checkmate?.aliases.includes('PYR2 L4') &&
      gaslight?.aliases.includes('PYR5 L2') &&
      Math.abs(bearing(gaslight) - bearing(pyroV)) < 0.2 &&
      Math.hypot(ruin.x - terminus.x, ruin.y - terminus.y) < 2e6 &&
      !pyroMap.markers.some((m) => m.name === 'PYR5 L2' || m.name === 'PYR3 L4' || m.name === 'PYR3 L5'),
    'star map: Pyro stations sit with their planets, not on the spun frame',
  )
  check(hl.matchMarkers('PYR3 L4', smSystems)[0]?.name === 'PYAM-SUPVISR-3-4', 'star map: PYR3 L4 finds PYAM-SUPVISR-3-4')
  const magnus = byName(stanton, 'Stanton - Magnus Jump Point')
  check(
    magnus?.toSystem === 'magnus' &&
      starMap.starMapMarkerLabel(magnus) === 'Nyx Jump Point' &&
      starMap.starMapJumpDestination(magnus) === 'nyx' &&
      starMap.starMapMarkerLabel(byName(stanton, 'Stanton-Pyro Jump Point')) === 'Pyro Jump Point' &&
      starMap.starMapMarkerLabel(byName(smSystems.pyro, 'Pyro-Stanton Jump Point')) === 'Stanton Jump Point' &&
      starMap.starMapMarkerLabel(byName(smSystems.nyx, 'Nyx - Stanton Jump Point')) === 'Stanton Jump Point' &&
      starMap.starMapJumpDestination(byName(smSystems.nyx, 'Nyx - Stanton Jump Point')) === 'stanton',
    'star map: jump labels name the destination, and Magnus reads as Nyx',
  )
  const pyroStantonJump = byName(smSystems.pyro, 'Pyro-Stanton Jump Point')
  const pyroNyxJump = byName(smSystems.pyro, 'Pyro - Nyx Jump Point')
  const pyroVBody = byName(pyroMap, 'Pyro V')
  const terminusBody = byName(pyroMap, 'Terminus')
  check(
    pyroStantonJump.x > 0 && pyroStantonJump.y > 0 &&
      pyroNyxJump.x < 0 && pyroNyxJump.y < 0 &&
      pyroVBody.y < 0 && Math.abs(pyroVBody.y) > Math.abs(pyroVBody.x) &&
      terminusBody.x < 0 && terminusBody.y > 0,
    'star map: Pyro matches the in-game starmap (Stanton gate upper right, Nyx lower left, Pyro V south, Terminus upper left)',
  )

  const transits = nyx.markers.filter((m) => m.kind === 'transit').map((m) => m.name).sort()
  check(
    nyxQv.length === 10 && nyxQv.every((m) => /BRK-\d+/.test(m.name)) &&
      !nyx.markers.some((m) => m.kind === 'outlaw' || m.name === 'QV Extraction Station' || m.name === 'Rockcracker Site' || m.name === 'QV Breaker Station') &&
      transits.join() === 'Transit Point Glaciem Alpha,Transit Point Glaciem Bravo,Transit Point Glaciem Charlie',
    'star map: Nyx keeps numbered breakers and the Glaciem transit points only',
  )
  const service = nyx.markers.filter((m) => m.kind === 'pa_station').map((m) => m.name).sort()
  check(
    service.join() === "People's Service Station Alpha,People's Service Station Lambda,People's Service Station Theta",
    'star map: Nyx shows the People\'s Service Stations',
  )
  const namedBreaker = nyxQv.find((m) => m.name.startsWith('QV Breaker Station BRK-'))
  check(
    starMap.starMapPoiGroup(namedBreaker)?.id === 'qv_breaker_named' &&
      starMap.starMapPoiGroup(namedBreaker)?.startsHidden === false &&
      starMap.starMapMarkerShown(namedBreaker, {}) &&
      starMap.starMapMarkerReadout(namedBreaker).mission === null,
    'star map: numbered breaker stations show on the Nyx map',
  )

  // Box zoom: the rectangle's centre becomes the view centre, and the whole rectangle fits.
  const cam0 = { cx: 0, cy: 0, pxPerM: 1 }
  const view = { w: 800, h: 600 }
  const zoomed = starMap.boxZoomCamera(cam0, view, { left: 100, top: 50, width: 200, height: 150 })
  check(zoomed.pxPerM === 4, 'box zoom: the rectangle fits the view')
  check(
    zoomed.cx === 200 - 400 && zoomed.cy === -(125 - 300),
    'box zoom: the middle of the rectangle becomes the middle of the view',
  )
  const tall = starMap.boxZoomCamera(cam0, view, { left: 0, top: 0, width: 400, height: 600 })
  check(tall.pxPerM === 1, 'box zoom: a tall rectangle is not cropped')
}

{
  const info = await import(pathToFileURL(path.join(outDir, 'starMapLocationInfo.mjs')).href)
  const mapDir = path.join(root, 'src/data/star-maps')
  const idx = JSON.parse(readFileSync(path.join(mapDir, 'index.json'), 'utf8'))
  const systems = {}
  for (const s of idx.systems) systems[s.id] = JSON.parse(readFileSync(path.join(mapDir, `${s.id}.json`), 'utf8'))
  const find = (sys, name) => systems[sys].markers.find((m) => m.name === name)
  const card = (sys, name) => info.buildLocationInfo(find(sys, name), systems)
  const names = (rows) => rows.map((r) => r.name)

  const allDescriptions = Object.values(systems).flatMap((s) => s.markers.map((m) => m.description || ''))
  check(
    !allDescriptions.some((d) => /Potential (Mineables|Harvestables|Creatures)/i.test(d)),
    'location card: descriptions drop the in-game Potential lists',
  )

  const hurston = card('stanton', 'Hurston')
  const hurstonEnv = find('stanton', 'Hurston').environment
  check(
    hurstonEnv?.gravityG === 1 && hurstonEnv.dayHours > 0 && typeof hurstonEnv.temperatureC === 'number' &&
      hurstonEnv.atmosphere?.[0]?.gas === 'Nitrogen',
    'location card: Hurston has gravity, day length, temperature and a nitrogen atmosphere',
  )
  check(
    hurston.services.some((b) => b.place === 'Lorville' && b.groups.some((g) => g.group === 'Medical')) &&
      hurston.facts.some((f) => f.label === 'Jurisdiction' && /Hurston/.test(f.value)),
    'location card: Lorville services roll up onto Hurston under its jurisdiction',
  )
  check(
    hurston.trade.some((t) => t.place && /Lorville|Teasa|Central Business/i.test(t.place)) &&
      hurston.shops.length > 0,
    'location card: Hurston lists trade terminals and stores on the planet',
  )
  check(names(hurston.ship).length > 0 && hurston.hand.length > 0 && hurston.harvestables.length > 0, 'location card: Hurston lists ores, gems and harvestables')

  const daymar = card('stanton', 'Daymar')
  check(
    daymar.caves?.total > 0 && daymar.caves.biomes.length > 0 && daymar.ground.length > 0 &&
      daymar.facts.some((f) => f.label === 'Orbits' && f.value === 'Crusader') &&
      daymar.facts.some((f) => f.label === 'Jurisdiction'),
    'location card: Daymar shows caves, ROC ores and Crusader as parent and jurisdiction',
  )
  check(
    daymar.harvestables.some((h) => h.caves) && daymar.environment?.gravityG > 0,
    'location card: cave-only harvestables are flagged and moons carry gravity',
  )

  const halo = card('stanton', 'Aaron Halo')
  check(
    halo.ship.length > 0 && halo.ship.every((o) => o.rarity) && !halo.hand.length && !halo.caves && !halo.environment,
    'location card: Aaron Halo lists ship ores with rarity only',
  )

  const bloom = card('pyro', 'Bloom')
  check(
    bloom.ship.length > 0 && bloom.hand.length > 0 && bloom.environment?.temperatureC !== undefined,
    'location card: Bloom lists mining and its surface conditions',
  )
  const pyroV = card('pyro', 'Pyro V')
  check(!pyroV.ship.length && !pyroV.hand.length, 'location card: Pyro V gets no mining borrowed from All Pyro Planets')

  const nyxBody = systems.nyx.markers.find((m) => m.kind === 'planet')
  const nyxCard = info.buildLocationInfo(nyxBody, systems)
  check(nyxCard && Array.isArray(nyxCard.facts) && nyxCard.facts.length > 0, 'location card: Nyx bodies still build a card')

  const levski = systems.nyx.markers.find((m) => /levski/i.test(m.name) || (m.services || []).some((s) => /levski/i.test(s.place)))
  check(!!levski, 'location card: Levski services land on a Nyx marker')

  const grim = card('stanton', 'Grim HEX')
  const gate = info.buildLocationInfo(systems.stanton.markers.find((m) => m.kind === 'jump_point' && /pyro/i.test(m.name)), systems)
  check(
    grim.trade.length > 0 && grim.shops.length > 0 && grim.shops.every((s) => !s.place) &&
      gate.shops.length > 0 && gate.shops.every((s) => !s.place) &&
      !card('stanton', 'Yela').shops.some((s) => /grim/i.test(s.store)),
    'location card: Grim HEX and gateway stores land on their own marker, not the nearby body',
  )

  const paintMod = await import(pathToFileURL(path.join(outDir, 'starMapPaint.mjs')).href)
  const pxSpeed = (key, midPx) => {
    paintMod.beltPhase(key, 0, midPx)
    return (paintMod.beltPhase(key, 50, midPx) * midPx) / 50
  }
  const terminusPace = pxSpeed('t-terminus', 24)
  check(
    Math.abs(terminusPace - 0.00003 * 24) < 1e-12 &&
      [80, 140, 470].every((mid, i) => Math.abs(pxSpeed(`t-belt-${i}`, mid) - terminusPace) < 1e-12),
    'star map belts: every ring moves its specks at Terminus ring screen speed',
  )
  paintMod.beltPhase('t-zoom', 0, 24)
  const beforeZoom = paintMod.beltPhase('t-zoom', 16, 24)
  const afterZoom = paintMod.beltPhase('t-zoom', 32, 400)
  check(
    afterZoom > beforeZoom && afterZoom - beforeZoom < 0.001 && paintMod.beltPhase('t-zoom', 1e7, 400) - afterZoom < 0.001,
    'star map belts: zooming or a long pause does not make the specks jump',
  )

  const { chemicalSymbol } = await import(pathToFileURL(path.join(root, 'scripts/lib/parseStarMaps.mjs')).href)
  check(
    chemicalSymbol('CH<font size="%d">3</font>OH') === 'CH3OH' &&
      chemicalSymbol('PM<font size="%d">2.5</font>') === 'PM2.5' &&
      ['<scr<script>ipt>alert(1)</script>', '<<script>script>', '<img src=x onerror=alert(1)>'].every(
        (raw) => !/[<>]/.test(chemicalSymbol(raw) ?? ''),
      ),
    'star map bake: gas symbols keep formula characters only, never markup',
  )

  check(
    info.groupServices(['Hangar (L)', 'Clinic', 'Refinery', 'Buy Armor']).map((g) => g.group).join() === 'Medical,Ships,Trade,Shopping',
    'location card: services group as Medical, Ships, Trade, Shopping',
  )
}

const missionSplits = await import(pathToFileURL(path.join(root, 'scripts/lib/parseMissionSplits.mjs')).href)
check(missionSplits.classifyRewardSplit({ splitPointsForParty: true }) === 'rep', 'event points split with the party are named as rep')
check(missionSplits.classifyRewardSplit({ splitForParty: true }) === 'unspecified', 'a party split that does not name the payout stays unspecified')
check(missionSplits.classifyRewardSplit({ splitRewardsForParty: true }) === 'rewards', 'a reward split is named as rewards')
check(missionSplits.classifyRewardSplit({ splitRepForParty: true }) === 'rep', 'a reputation split is named as rep')
check(
  missionSplits.classifyRewardSplit({ splitRewardsForParty: true, splitRepForParty: true }) === 'both',
  'reward and reputation splits are both kept',
)
check(missionSplits.classifyRewardSplit({ splitPointsForParty: false, targetSplit: 4 }) === null, 'a disabled split and a time-trial split stay off the tag')
const splitUiPath = path.join(outDir, 'missionSplitsUi.mjs')
await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/missionSplits.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: splitUiPath,
})
const splitUi = await import(pathToFileURL(splitUiPath).href)
check(
  splitUi.collectRewardSplitKinds([null, 'unspecified', 'both', 'rewards']).join() === 'unspecified,rewards,rep',
  'a collapsed card keeps one chip per split kind, rewards before rep',
)
const bakedSplits = JSON.parse(readFileSync(path.join(root, 'src/data/game-mission-splits.json'), 'utf8'))
check(
  bakedSplits.byId['9a92d449-f8d1-4766-bae1-462e1a2cab71'] === 'rep' &&
    bakedSplits.byId['4bd43a77-1ac6-4fa4-8f51-a92ef1f4f607'] == null,
  'large fabrication order splits, and Green light on [Target] does not',
)
const missionEnemies = await import(pathToFileURL(path.join(root, 'scripts/lib/parseMissionEnemies.mjs')).href)
const enemyTagIndex = missionEnemies.buildTagIndex({
  tags: [
    {
      _RecordId_: 'ship-root',
      tagName: 'Ship',
      children: [
        {
          _RecordId_: 'series',
          tagName: 'Series',
          children: [{ _RecordId_: 'hornet', tagName: 'Hornet', children: [] }],
        },
      ],
    },
    {
      _RecordId_: 'ai',
      tagName: 'AI',
      children: [
        {
          _RecordId_: 'shipclass',
          tagName: 'ShipClass',
          children: [
            { _RecordId_: 'bomber', tagName: 'Bomber', children: [] },
            { _RecordId_: 'fighter', tagName: 'Fighter', children: [] },
          ],
        },
      ],
    },
  ],
})

function enemyShip(amount, tagId) {
  return {
    _Type_: 'SpawnDescription_Ship',
    tags: { tags: [{ _RecordId_: tagId }] },
    entityTags: { tags: [] },
    concurrentAmount: amount,
    weight: 1,
  }
}

function enemySpawn(name, options) {
  return {
    missionVariableName: name,
    value: {
      _Type_: 'MissionPropertyValue_ShipSpawnDescriptions',
      spawnDescriptions: [
        {
          _Type_: 'SpawnDescription_ShipGroup',
          Name: 'Wave 1',
          ships: [{ _Type_: 'SpawnDescription_ShipOptions', options }],
        },
      ],
    },
  }
}

const enemyGroups = missionEnemies.enemiesFromProperties(
  [
    enemySpawn('DefendEntities_BomberShips_BP', [enemyShip(2, 'bomber')]),
    enemySpawn('EscortShipToLandingArea_EscortShip_BP', [enemyShip(1, 'fighter')]),
    {
      missionVariableName: 'EscortShipToLandingArea_InitialEnemiesBool_BP',
      value: { _Type_: 'MissionPropertyValue_Boolean', value: false },
    },
    enemySpawn('EscortShipToLandingArea_InitialEnemies_BP', [enemyShip(3, 'fighter')]),
    {
      missionVariableName: 'EscortShipFromLandingArea_InterdictionChance_BP',
      value: { _Type_: 'MissionPropertyValue_Float', options: [{ value: 0 }] },
    },
    enemySpawn('EscortShipFromLandingArea_InterdictionShips_BP', [enemyShip(4, 'bomber')]),
    enemySpawn('SearchAndDestroy_Reinforcements_BP', [enemyShip(1, 'bomber'), enemyShip(1, 'fighter')]),
    {
      missionVariableName: 'AllEncounters_AcePilotChance_BP',
      value: { _Type_: 'MissionPropertyValue_Float', options: [{ value: 0.05 }] },
    },
    enemySpawn('AllEncounters_AcePilot_BP', [enemyShip(1, 'hornet')]),
  ],
  enemyTagIndex,
)
check(
  enemyGroups.some((group) => group.label === 'Bombers' && group.lines.includes('Wave 1 \u2014 2 bombers')),
  'enemy waves keep a bomber count',
)
check(
  !enemyGroups.some((group) => /opening/i.test(group.label)),
  'a disabled opening wave is left out',
)
check(
  !enemyGroups.some((group) => /interdiction/i.test(group.label)),
  'a zero chance interdiction wave is left out',
)
check(
  !enemyGroups.some((group) => group.lines.includes('Wave 1 \u2014 1 fighter')),
  'the ship under protection is left out',
)
check(
  enemyGroups.some((group) => group.lines.some((line) => line.includes('1 bomber or 1 fighter'))),
  'several ships in one slot read as alternatives',
)
check(
  enemyGroups.some((group) => group.label === 'Ace' && group.maybe === true && group.lines[0] === 'Wave 1 \u2014 1 Hornet'),
  'a rare ace names the hull and is marked as not every time',
)

const bakedEnemies = JSON.parse(readFileSync(path.join(root, 'src/data/game-mission-enemies.json'), 'utf8'))
const protection = bakedEnemies.byId['6f7e918e-518a-4765-b110-c4c5b98c8a2d']
check(
  protection?.some((group) => group.label === 'Bombers' && group.lines[0] === 'Wave 1 \u2014 1 bomber') &&
    protection.some((group) => group.label === 'Ace' && group.maybe === true) &&
    !protection.some((group) => /opening|interdiction/i.test(group.label)),
  'provide protection lists bomber waves and hides disabled waves',
)

const bpResolver = await import(pathToFileURL(path.join(outDir, 'blueprintResolver.mjs')).href)
const bpLookup = JSON.parse(readFileSync(path.join(root, 'src/data/blueprint-name-lookup.json'), 'utf8'))
const resolveBp = (input) => bpResolver.resolveBlueprintInput(input, {}, bpLookup)
for (const [input, internalName] of [
  ['@item_Name_omc_utility_heavy_core_01_03_01', 'omc_utility_heavy_core_01_03_01'],
  ['@item_Name_qrt_utility_heavy_helmet_01_01_01', 'qrt_utility_heavy_helmet_01_01_01'],
  ['@item_Namelbco_rifle_energy_01_mag', 'lbco_rifle_energy_01_mag'],
  ['@item_Namelbco_rifle_energy_01_mr01', 'lbco_rifle_energy_01_mr01'],
  ['item_Name_omc_utility_heavy_core_01_03_01,P', 'omc_utility_heavy_core_01_03_01'],
  ['behr_rifle_ballistic_01', 'behr_rifle_ballistic_01'],
  ['P4-AR Rifle', 'behr_rifle_ballistic_01'],
]) {
  const result = resolveBp(input)
  check(result.ok && result.internalName === internalName, `blueprint resolver maps ${input}`)
}

const tickerLanguage = await import(pathToFileURL(path.join(root, 'scripts/lib/tickerLanguage.mjs')).href)
const pipStep = (start, end, value) => ({
  property: 'itemresource_powergeneration',
  startQuality: start,
  endQuality: end,
  additiveAtStart: value,
  additiveAtEnd: value,
  isIntegerAdditive: true,
})
const powerSlot = (mods) => [{
  slotDisplayName: 'Voltage Regulator',
  options: [{ type: 'resource', resourceName: 'Beryl', standardCargoUnits: 0.5, modifiers: mods }],
}]
const unchangedSteps = [pipStep(0, 249, -2), pipStep(900, 1000, 2)]
check(
  tickerLanguage.describeChangedFields([{ path: 'slots', old: powerSlot(unchangedSteps), new: powerSlot(unchangedSteps) }]) == null,
  'unchanged quality steps stay off the patch list',
)
const movedTopStep = [pipStep(0, 249, -2), pipStep(1000, 1000, 2)]
const stepText = tickerLanguage.describeChangedFields([{ path: 'slots', old: powerSlot(unchangedSteps), new: powerSlot(movedTopStep) }])
check(
  stepText === 'Voltage Regulator (Beryl): Power pips Q900–1000: +2 became Q1000–1000: +2',
  'only a quality step that moved is listed',
)

console.log(`Unit tests: ${pass} passed`)
