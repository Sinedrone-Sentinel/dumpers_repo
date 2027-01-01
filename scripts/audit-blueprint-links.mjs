#!/usr/bin/env node
/**
 * Blueprint links vs the raw game files.
 *
 * Reads the extracted contract, scenario and pool records directly, without the parser, and
 * fails when a mission on the site has a blueprint pool, chance or blueprint the files do not
 * give it, or is missing one they do. Also fails when the extract is not the installed build.
 *
 * Usage: node scripts/audit-blueprint-links.mjs  (run by npm run patch-audit)
 * STAR_CITIZEN_PATH overrides the install folder.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { REWARD_POOL_TRACKING_EXCLUSIONS } from './lib/orphanPoolBridges.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const records = path.join(root, 'extracted-data/libs/foundry/records')
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

if (!existsSync(records)) {
  console.log('− extracted-data/ not present; blueprint link audit skipped')
  process.exit(0)
}

const issues = []

function jsonFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return jsonFiles(full)
    return entry.name.endsWith('.json') ? [full] : []
  })
}

const fileStem = (ref) => path.posix.basename(String(ref || '').replace(/\\/g, '/')).replace(/\.json$/i, '').toLowerCase()

function collect(node, test, out = []) {
  if (!node || typeof node !== 'object') return out
  if (test(node)) out.push(node)
  for (const value of Object.values(node)) collect(value, test, out)
  return out
}

const rewardList = (node) =>
  collect(node, (n) => n._Type_ === 'BlueprintRewards')
    .map((reward) => `${fileStem(reward.blueprintPool)} @ ${reward.chance || 1}`)
    .sort()
    .join(', ')

const data = readJson(path.join(root, 'src/data/game-blueprint-missions.json'))
const rewards = readJson(path.join(root, 'src/data/game-mission-rewards.json'))
const siteList = (contract) =>
  (contract.blueprintPools || [])
    .map((pool) => `${fileStem(pool.path)} @ ${pool.chance}`)
    .sort()
    .join(', ')

// 1. The extract is the build that is installed
const install = process.env.STAR_CITIZEN_PATH || 'C:/Program Files/Roberts Space Industries/StarCitizen/LIVE'
const manifestPath = path.join(install, 'build_manifest.id')
const extractedBuildPath = path.join(root, 'extracted-data/game-build.json')
if (existsSync(manifestPath) && existsSync(extractedBuildPath)) {
  const clean = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  const live = String(clean(manifestPath).Data?.RequestedP4ChangeNum || '')
  const extracted = String(clean(extractedBuildPath).p4Change || '')
  if (live && extracted && live !== extracted) {
    issues.push(`Extract is build ${extracted}, installed game is ${live}. Run scripts/extract-game-data.ps1 and parse again`)
  } else {
    console.log(`  Extract matches the installed build (${live || 'unknown'})`)
  }
} else {
  console.log('  − No installed game found; build check skipped')
}

// 2. Every contract in the files against the site
const site = new Map(data.allContracts.map((contract) => [contract.id, contract]))
const known = new Set(rewards.noBlueprints || [])
const rawIds = new Set()
let contractCount = 0
for (const file of jsonFiles(path.join(records, 'contracts/contractgenerator'))) {
  const contracts = collect(readJson(file), (n) => !Array.isArray(n) && n.id && 'contractResults' in n && 'debugName' in n)
  for (const contract of contracts) {
    const subs = contract.subContracts || []
    if (rawIds.has(contract.id)) continue
    contractCount += 1
    rawIds.add(contract.id)
    const name = contract.debugName || contract.id
    const own = rewardList({ ...contract, subContracts: [] })
    for (const sub of subs) {
      if (!sub?.id) continue
      rawIds.add(sub.id)
      const subRewards = rewardList(sub)
      if (subRewards && subRewards !== own) issues.push(`${name}: variant ${sub.debugName || sub.id} has its own rewards (${subRewards})`)
      if (sub.id !== contract.id && !rewards.aliases[sub.id] && !known.has(sub.id)) {
        issues.push(`${name}: variant id ${sub.id} is not recorded`)
      }
    }
    const listed = site.get(contract.id)
    if (!listed) {
      if (own) issues.push(`${name}: missing from the site, gives ${own}`)
      else if (!known.has(contract.id)) issues.push(`${name}: id is not recorded`)
      continue
    }
    const shown = siteList(listed)
    if (shown !== own) issues.push(`${name}: site shows [${shown || 'none'}], game files give [${own || 'none'}]`)
  }
}

// 3. Event milestones, and nothing on the site that is in neither list
const tiers = new Map()
for (const file of jsonFiles(path.join(records, 'contracts/contractscenarios'))) {
  const json = readJson(file)
  const key = String(json._RecordName_ || '').replace(/^ScenarioProgress\./i, '')
  for (const tier of collect(json, (n) => Array.isArray(n.blueprintPool) && n.blueprintPool.length > 0)) {
    tiers.set(`${key}_tier_${tier.minPoints ?? 0}`, tier.blueprintPool.map((ref) => `${fileStem(ref)} @ 1`).sort().join(', '))
  }
}
for (const contract of data.allContracts) {
  if (rawIds.has(contract.id)) continue
  const want = tiers.get(contract.id)
  if (want === undefined) issues.push(`${contract.debugName || contract.id}: on the site, not in the game files`)
  else if (want !== siteList(contract)) issues.push(`${contract.id}: site shows [${siteList(contract)}], game files give [${want}]`)
}
for (const id of tiers.keys()) if (!site.has(id)) issues.push(`${id}: event milestone missing from the site`)

// 4. What is inside each pool
const poolKey = (name) =>
  name.replace('BlueprintPoolRecord.', '').replace(/^BP_REWARDS_/i, '').replace(/^BP_MISSIONREWARD_/i, '').toLowerCase()
const contents = (list) => list.sort().join(', ')
const rawPools = new Map()
for (const file of jsonFiles(path.join(records, 'crafting/blueprintrewards'))) {
  const json = readJson(file)
  const list = json._RecordValue_?.blueprintRewards
  if (!list) continue
  const items = list
    .filter((reward) => reward.blueprintRecord)
    .map((reward) => `${fileStem(reward.blueprintRecord).replace('bp_craft_', '').replace('_scitem', '')} x${reward.weight || 1}`)
  if (items.length) rawPools.set(poolKey(json._RecordName_ || path.basename(file, '.json')), contents(items))
}
for (const [key, want] of rawPools) {
  const pool = data.missionBlueprints[key]
  if (!pool) {
    if (!REWARD_POOL_TRACKING_EXCLUSIONS.includes(key)) issues.push(`Pool ${key} is missing from the site`)
    continue
  }
  const have = contents(pool.map((item) => `${item.name.toLowerCase()} x${item.weight}`))
  if (have !== want) issues.push(`Pool ${key}: site lists [${have}], game files list [${want}]`)
}
for (const key of Object.keys(data.missionBlueprints)) if (!rawPools.has(key)) issues.push(`Pool ${key} is not in the game files`)

console.log(`  Checked ${contractCount} contracts, ${tiers.size} event milestones and ${rawPools.size} pools against the game files`)
if (issues.length) {
  for (const issue of issues.slice(0, 40)) console.error(`  ✗ ${issue}`)
  if (issues.length > 40) console.error(`  ... and ${issues.length - 40} more`)
  console.error(`\nBlueprint link audit FAILED (${issues.length}). Fix the parser. Never attach a blueprint by name, sibling or faction.`)
  process.exit(1)
}
console.log('\nBlueprint link audit passed: every blueprint link comes from the game files.')
