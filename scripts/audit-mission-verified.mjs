#!/usr/bin/env node
/**
 * Verified / Unverified vs the raw game files, for every contract on the site.
 *
 * Reads the extracted records directly, without the parser. Order: the contract's Illegal
 * override, its generator's, then its template's `illegal`. Fails on any difference, on a
 * released contract with no setting, and on a pool row or prerequisite that disagrees.
 *
 * Usage: node scripts/audit-mission-verified.mjs  (run by npm run patch-audit)
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const extract = path.join(root, 'extracted-data')
const generators = path.join(extract, 'libs/foundry/records/contracts/contractgenerator')
if (!existsSync(generators)) {
  console.log('− extracted-data/ not present; Verified audit skipped')
  process.exit(0)
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const jsonFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return jsonFiles(full)
    return entry.name.endsWith('.json') ? [full] : []
  })

const setting = (params) => {
  const found = (params?.boolParamOverrides ?? []).filter((param) => param.param === 'Illegal')
  return found.length ? found[found.length - 1].value : undefined
}
const templates = new Map()
function templateSetting(ref) {
  const rel = String(ref || '').match(/libs\/foundry\/records\/.*$/)?.[0]
  if (!rel) return undefined
  if (!templates.has(rel)) {
    const file = path.join(extract, rel)
    templates.set(rel, existsSync(file) ? readJson(file)._RecordValue_?.contractDisplayInfo?.illegal : undefined)
  }
  return templates.get(rel)
}

const data = readJson(path.join(root, 'src/data/game-blueprint-missions.json'))
const site = new Map(data.allContracts.map((contract) => [contract.id, contract]))
const word = (verified) => (verified ? 'Verified' : 'Unverified')
const issues = []
const byDebugName = new Map()
let checked = 0
let unset = 0

for (const file of jsonFiles(generators)) {
  for (const generator of readJson(file)._RecordValue_?.generators ?? []) {
    for (const contract of [...(generator.introContracts ?? []), ...(generator.contracts ?? [])]) {
      const shown = site.get(contract.id)
      if (!shown) continue
      const illegal = setting(contract.paramOverrides) ?? setting(generator.contractParams) ?? templateSetting(contract.template)
      checked += 1
      if (illegal === undefined) {
        unset += 1
        if (!shown.notForRelease) issues.push(`${contract.debugName}: released, but the game files never say which it is`)
        continue
      }
      if (shown.isLawful !== !illegal) {
        issues.push(`${shown.faction}: ${shown.displayTitle} (${contract.debugName}) shows ${word(shown.isLawful)}, game says ${word(!illegal)}`)
      }
      for (const sub of contract.subContracts ?? []) {
        const own = setting(sub.paramOverrides)
        if (own !== undefined && own !== illegal) issues.push(`${contract.debugName}: variant ${sub.debugName || sub.id} has its own setting`)
      }
      const seen = byDebugName.get(contract.debugName)
      byDebugName.set(contract.debugName, seen === undefined || seen === !illegal ? !illegal : null)
    }
  }
}

const agrees = (row, where) => {
  const want = byDebugName.get(row.debugName)
  if (typeof want === 'boolean' && row.isLawful !== want) issues.push(`${where}: ${row.debugName} shows ${word(row.isLawful)}, game says ${word(want)}`)
}
for (const [pool, rows] of Object.entries(data.missionsByPool)) rows.forEach((row) => agrees(row, `Pool ${pool}`))
for (const contract of data.allContracts) {
  for (const prereq of contract.prereqMissions ?? []) prereq.missions.forEach((row) => agrees(row, `Prerequisite of ${contract.debugName}`))
}

console.log(`  Checked ${checked} contracts against the game files (${unset} unreleased ones have no setting)`)
if (issues.length) {
  for (const issue of issues.slice(0, 40)) console.error(`  ✗ ${issue}`)
  if (issues.length > 40) console.error(`  ... and ${issues.length - 40} more`)
  console.error(`\nVerified audit FAILED (${issues.length}). Fix the parser. Never decide it from the faction.`)
  process.exit(1)
}
console.log('\nVerified audit passed: every mission matches the game files.')
