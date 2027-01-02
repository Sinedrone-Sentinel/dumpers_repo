#!/usr/bin/env node
/**
 * Loot Finder pools vs the raw game files. Does not use the parser.
 *
 * Fails when:
 *  - game-site-loot.json was not built for the current game build
 *  - a place's map file no longer names the loot table we use for it
 *  - a place lists crate gear tagged for another place's event
 *  - a place lists crate gear the game tags as never generated as loot
 *  - a place does not list, or does not favour, its own event armour
 * Prints what each place gained and lost since the last commit.
 *
 * Usage: node scripts/audit-site-loot.mjs  (run by npm run patch-audit)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const extract = path.join(root, 'extracted-data')
const records = path.join(extract, 'libs/foundry/records')
const presetsDir = path.join(records, 'harvestable/slotpresets')
if (!existsSync(presetsDir)) {
  console.log('− extracted-data/ not present; loot audit skipped')
  process.exit(0)
}
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const issues = []
const lootRel = 'src/data/game-site-loot.json'
const loot = readJson(path.join(root, lootRel))
const tables = readJson(path.join(root, 'scripts/lib/lootLocationTables.json'))

// 1. Built for this patch
const build = readJson(path.join(root, 'src/data/game-build-version.json'))
const current = build.launcherVersion || build.version
if (loot.gameBuild !== current) issues.push(`Loot is from ${loot.gameBuild || 'an unknown build'}, game data is ${current}. Run npm run bake-site-loot`)

// 2. Each map file still names the table we use
function* entityFiles(file) {
  const buf = readFileSync(file)
  let at = buf.length - 22
  while (at >= 0 && buf.readUInt32LE(at) !== 0x06054b50) at -= 1
  if (at < 0) throw new Error(`Not a container: ${file}`)
  let pos = buf.readUInt32LE(at + 16)
  for (let i = buf.readUInt16LE(at + 10); i > 0; i -= 1) {
    const method = buf.readUInt16LE(pos + 10)
    const size = buf.readUInt32LE(pos + 20)
    const nameLength = buf.readUInt16LE(pos + 28)
    const local = buf.readUInt32LE(pos + 42)
    const name = buf.toString('latin1', pos + 46, pos + 46 + nameLength)
    if (name.endsWith('.entxml')) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
      const body = buf.subarray(start, start + size)
      if (method !== 0 && method !== 8) throw new Error(`Unreadable entry ${name} (method ${method})`)
      yield (method === 8 ? inflateRawSync(body) : body).toString('latin1').toLowerCase()
    }
    pos += 46 + nameLength + buf.readUInt16LE(pos + 30) + buf.readUInt16LE(pos + 32)
  }
}
const presetNames = new Map()
const listJson = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return listJson(full)
    return entry.name.endsWith('.json') ? [full] : []
  })
for (const file of listJson(presetsDir)) {
  presetNames.set(readJson(file)._RecordId_.toLowerCase(), path.relative(presetsDir, file).replace(/\\/g, '/'))
}
let proven = 0
for (const place of loot.locationTypes) {
  const rows = tables[place.id] || []
  if (!rows.length) issues.push(`${place.label}: no proven loot table`)
  for (const row of rows) {
    const file = path.join(extract, 'Data/ObjectContainers/PU', `${row.container}.socpak`)
    if (!existsSync(file)) {
      issues.push(`${place.label}: map file ${row.container} is not extracted. Run scripts/extract-game-data.ps1`)
      continue
    }
    const entities = [...entityFiles(file)]
    for (const area of row.areas) {
      const named = new Set()
      for (const text of entities) {
        if (area && !text.includes(`/${area}.socpak`)) continue
        for (const [id, name] of presetNames) if (text.includes(id)) named.add(name)
      }
      if (named.has(row.preset)) proven += 1
      else issues.push(`${place.label}: ${row.container} ${area} names ${[...named].join(', ') || 'no table'}, we use ${row.preset}`)
    }
  }
}

// 3 and 4. Event gear only where its theme allows it
const tagNames = new Map()
const parents = new Map()
const walkTags = (nodes, parent) => {
  for (const node of nodes || []) {
    tagNames.set(node._RecordId_, `${parent ? `${tagNames.get(parent)}/` : ''}${node.tagName}`)
    parents.set(node._RecordId_, parent)
    walkTags(node.children, node._RecordId_)
  }
}
walkTags(readJson(path.join(records, 'tagdatabase/tagdatabase.tagdatabase.json'))._RecordValue_.tags, null)
const EVENT = 'LootGeneration/Event'
const eventTags = new Map()
const NEVER = 'LootGeneration/CannotGenerateAsLoot'
const neverLoot = new Set()
for (const file of listJson(path.join(records, 'entities/scitem'))) {
  const tags = (readJson(file)._RecordValue_?.tags || []).map((tag) => tagNames.get(tag?._RecordId_) || '')
  const events = tags.filter((name) => name === EVENT || name.startsWith(`${EVENT}/`))
  if (events.length) eventTags.set(path.basename(file, '.json'), events)
  if (tags.some((name) => name === NEVER || name.startsWith(`${NEVER}/`))) neverLoot.add(path.basename(file, '.json'))
}
const under = (tag, parent) => tag === parent || tag.startsWith(`${parent}/`)
const refFile = (ref) => {
  const rel = String(ref || '').match(/libs\/foundry\/records\/.*$/)?.[0]
  return rel ? path.join(extract, rel) : null
}

for (const place of loot.locationTypes) {
  const list = loot.byLocation[place.id]
  const keysOf = new Map(loot.items.map((item) => [item.key, [item.key, ...(item.aliasKeys || [])]]))
  const allowed = []
  const fixed = new Set()
  let themed = false
  for (const row of tables[place.id] || []) {
    const multi = readJson(path.join(presetsDir, row.preset))._RecordValue_.multiConfig
    for (const ref of multi.lootThemes || []) {
      if (!/theme_event_/i.test(ref)) continue
      themed = true
      for (const step of readJson(refFile(ref))._RecordValue_.theme.poolFilters?.filters || []) {
        if (step.mode !== 'Additive') continue
        const names = (terms) => (terms || []).map((tag) => tagNames.get(tag._RecordId_))
        allowed.push({ yes: names(step.filter.tagFilter.positiveTags), no: names(step.filter.tagFilter.negativeTags) })
      }
    }
    // Racks, components and dispensers place one named item and skip the themes
    const collect = (node, depth = 0) => {
      if (!node || typeof node !== 'object' || depth > 14) return
      for (const [key, value] of Object.entries(node)) {
        if (typeof value === 'string' && /^(harvestable|harvestableEntityClass|entityClass|subConfigRef)$/.test(key)) {
          const file = refFile(value)
          if (!file || !existsSync(file)) continue
          if (/entities\/scitem/.test(value)) {
            fixed.add(path.basename(value, '.json'))
            for (const hit of readFileSync(file, 'utf8').matchAll(/entities\/scitem\/[^"]+\/([^"/]+)\.json/g)) fixed.add(hit[1])
          } else collect(readJson(file)._RecordValue_, depth + 1)
        } else if (value && typeof value === 'object') collect(value, depth + 1)
      }
    }
    collect(multi.taggedConfigs)
  }
  const never = list.filter((item) => item.kind !== 'npc_gear' && keysOf.get(item.key).every((key) => neverLoot.has(key) && !fixed.has(key)))
  for (const item of never.slice(0, 5)) issues.push(`${place.label}: lists ${item.displayName}, which the game never generates as loot`)
  if (never.length > 5) issues.push(`${place.label}: and ${never.length - 5} more the game never generates`)
  if (!themed) {
    console.log(`  ${place.label}: ${list.length} items (older table, no themes)`)
    continue
  }
  const ok = (key) => {
    const events = eventTags.get(key)
    if (!events || fixed.has(key)) return true
    return allowed.some((rule) => rule.yes.every((tag) => events.some((e) => under(e, tag))) && !rule.no.some((tag) => events.some((e) => under(e, tag))))
  }
  const own = (key) => eventTags.has(key) && !fixed.has(key) && ok(key)
  const wrong = list.filter((item) => item.kind !== 'npc_gear' && !keysOf.get(item.key).some(ok))
  for (const item of wrong.slice(0, 5)) issues.push(`${place.label}: lists ${item.displayName}, which is another place's event gear`)
  if (wrong.length > 5) issues.push(`${place.label}: and ${wrong.length - 5} more items from other events`)
  const armour = list.filter((item) => item.kind === 'armour')
  const ownArmour = armour.filter((item) => keysOf.get(item.key).some(own))
  if (!ownArmour.length) issues.push(`${place.label}: none of its own event armour is listed`)
  else if (!ownArmour.includes(armour[0])) issues.push(`${place.label}: ${armour[0].displayName} outranks its own event armour`)
  console.log(`  ${place.label}: ${list.length} items, ${ownArmour.length} pieces of its own event armour, led by ${armour[0]?.displayName}`)
}

// 5. What changed since the last commit
try {
  const previous = JSON.parse(execFileSync('git', ['show', `HEAD:${lootRel}`], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }))
  for (const place of loot.locationTypes) {
    const before = new Set((previous.byLocation[place.id] || []).map((item) => item.displayName))
    const now = new Set(loot.byLocation[place.id].map((item) => item.displayName))
    const added = [...now].filter((name) => !before.has(name)).length
    const removed = [...before].filter((name) => !now.has(name)).length
    if (added || removed) console.log(`  vs last commit, ${place.label}: ${added} added, ${removed} removed`)
  }
} catch {
  console.log('  vs last commit: nothing to compare')
}

console.log(`  ${proven} map areas name the loot table we use`)
if (issues.length) {
  for (const issue of issues.slice(0, 40)) console.error(`  ✗ ${issue}`)
  if (issues.length > 40) console.error(`  ... and ${issues.length - 40} more`)
  console.error(`\nLoot audit FAILED (${issues.length}).`)
  process.exit(1)
}
console.log('\nLoot audit passed: every place uses its own loot table.')
