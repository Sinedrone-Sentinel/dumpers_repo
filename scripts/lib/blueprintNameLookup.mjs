import { writeFileSync, mkdirSync, copyFileSync, existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..')

function sameNameSet(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
  const left = [...a].map((n) => String(n).toLowerCase()).sort()
  const right = [...b].map((n) => String(n).toLowerCase()).sort()
  return left.every((name, i) => name === right[i])
}

/**
 * Build display-name → internalName lookup (+ contract disambiguation map).
 */
export function buildBlueprintNameLookup(blueprints, contractData, missionBlueprints) {
  const byInternalName = {}
  const displayGroups = new Map()

  for (const bp of blueprints) {
    const internalName = (bp.internalName || '').toLowerCase().trim()
    if (!internalName) continue
    const blueprintName = bp.blueprintName || internalName
    byInternalName[internalName] = {
      blueprintName,
      categoryName: bp.categoryName || null,
    }
    const key = blueprintName.toLowerCase().trim()
    if (!displayGroups.has(key)) displayGroups.set(key, [])
    displayGroups.get(key).push({
      internalName,
      blueprintName,
      categoryName: bp.categoryName || null,
    })
  }

  const byDisplayName = {}
  for (const [key, entries] of displayGroups) {
    if (entries.length === 1) {
      byDisplayName[key] = {
        internalName: entries[0].internalName,
        blueprintName: entries[0].blueprintName,
      }
    } else {
      byDisplayName[key] = {
        ambiguous: true,
        displayName: entries[0].blueprintName,
        candidates: entries,
      }
    }
  }

  // A contract id is exact. An internal name or title counts only when every contract that
  // uses it, including ones that give no blueprints, has the same rewards.
  const byContractDefinitionId = {}
  const byName = new Map()
  for (const contract of contractData?.allContracts || contractData?.contracts || []) {
    const names = [
      ...new Set(
        (contract.blueprintPools || [])
          .flatMap((pool) => missionBlueprints[pool.key] || [])
          .map((item) => (item.name || '').toLowerCase())
          .filter(Boolean)
      ),
    ]
    const id = String(contract.id || '').trim().toLowerCase()
    if (id && names.length) byContractDefinitionId[id] = names
    for (const name of new Set([contract.debugName, contract.displayTitle, contract.title, ...(contract.altTitles || [])])) {
      const key = String(name || '').trim().toLowerCase()
      if (!key || key === id) continue
      if (!byName.has(key)) byName.set(key, names)
      else if (!sameNameSet(byName.get(key), names)) byName.set(key, null)
    }
  }
  for (const [key, names] of byName) {
    if (names?.length && !byContractDefinitionId[key]) byContractDefinitionId[key] = names
  }

  const ambiguousCount = Object.values(byDisplayName).filter((e) => e.ambiguous).length

  return {
    _source: 'Generated from game-blueprints.json + contract data',
    _extracted: new Date().toISOString(),
    stats: {
      internalNames: Object.keys(byInternalName).length,
      displayNames: Object.keys(byDisplayName).length,
      ambiguousDisplayNames: ambiguousCount,
      contractDefinitions: Object.keys(byContractDefinitionId).length,
    },
    byInternalName,
    byDisplayName,
    byContractDefinitionId,
  }
}

const CANONICAL_LOOKUP = 'src/data/blueprint-name-lookup.json'

const LOOKUP_COPY_TARGETS = [
  'scripts/bp-dumper-py/lookup.json',
  'scripts/bp-dumper-go/lookup.json',
  'supabase/functions/log-watcher-webhook/lookup.json',
  'supabase/functions/third-party-blueprints/lookup.json',
]

const DUMPER_VERSION_SOURCE = 'scripts/bp-dumper/version.json'

const DUMPER_VERSION_COPY_TARGETS = [
  'scripts/bp-dumper-py/dumper-version.json',
  'supabase/functions/log-watcher-webhook/dumper-version.json',
]

export function copyBlueprintLookupTargets(rootDir = repoRoot) {
  const source = join(rootDir, CANONICAL_LOOKUP)
  if (!existsSync(source)) {
    throw new Error(`Missing canonical lookup: ${source}`)
  }
  for (const rel of LOOKUP_COPY_TARGETS) {
    const dest = join(rootDir, rel)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(source, dest)
  }
}

export function copyDumperVersionTargets(rootDir = repoRoot) {
  const source = join(rootDir, DUMPER_VERSION_SOURCE)
  if (!existsSync(source)) {
    throw new Error(`Missing dumper version file: ${source}`)
  }
  for (const rel of DUMPER_VERSION_COPY_TARGETS) {
    const dest = join(rootDir, rel)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(source, dest)
  }
}

export function saveBlueprintNameLookup(lookup, rootDir = repoRoot) {
  const json = `${JSON.stringify(lookup, null, 2)}\n`
  const dest = join(rootDir, CANONICAL_LOOKUP)
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, json, 'utf8')
  copyBlueprintLookupTargets(rootDir)
  console.log(
    `  Saved ${CANONICAL_LOOKUP} (${lookup.stats.internalNames} internal, ${lookup.stats.ambiguousDisplayNames} ambiguous display names)`
  )
}
