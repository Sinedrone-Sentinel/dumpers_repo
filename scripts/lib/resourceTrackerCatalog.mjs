/**
 * Inventory Tracker Q0 catalog — mirrors src/config/extraResources.ts, game-commodities.json + isNoQualityResource().
 * Used by fetch-commodity-dfp-bases.mjs so DFP commodity entries match tracker dropdown items.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { isAccountBoundResourceKey } from './accountBoundResources.mjs'

const SALVAGE_KEYS = new Set([
  'rmc',
  'construction_material',
  'construction_material_pebbles',
  'construction_material_rubble',
  'construction_material_salvage',
  'compboard',
  'scrap',
  'waste',
  'inert_materials',
])

const HARVEST_KEYS = new Set(['yormandi_eye', 'yormandi_tongue'])

/** Parse EXTRA_CATALOG_RESOURCES from extraResources.ts */
export function parseExtraCatalog(extraResourcesPath) {
  const tsSource = fs.readFileSync(extraResourcesPath, 'utf8')
  const entries = []
  const re = /\{\s*resourceKey:\s*'([^']+)',\s*label:\s*(['"])([\s\S]*?)\2\s*\}/g
  let match
  while ((match = re.exec(tsSource)) !== null) {
    entries.push({ resourceKey: match[1], label: match[3] })
  }
  return entries
}

/** Q0 game commodities from src/data/game-commodities.json (minerals keep quality bands). */
export function parseGameCommodityCatalog(gameCommoditiesPath) {
  if (!fs.existsSync(gameCommoditiesPath)) return []
  const data = JSON.parse(fs.readFileSync(gameCommoditiesPath, 'utf8'))
  return (data.commodities ?? [])
    .filter((c) => c.kind !== 'mineral')
    .map((c) => ({ resourceKey: c.key, label: c.label }))
}

/** Q0-only Inventory Tracker extras (same scope as isNoQualityResource in dfp.ts). */
export function getResourceTrackerQ0Catalog(repoRoot) {
  const extraResourcesPath = path.join(repoRoot, 'src/config/extraResources.ts')
  const extras = parseExtraCatalog(extraResourcesPath)
  const extraKeys = new Set(extras.map((e) => e.resourceKey))
  const commodities = parseGameCommodityCatalog(
    path.join(repoRoot, 'src/data/game-commodities.json')
  ).filter((c) => !extraKeys.has(c.resourceKey))
  const catalog = [...extras, ...commodities]
  return catalog
    .filter(({ resourceKey }) => !HARVEST_KEYS.has(resourceKey) && !isAccountBoundResourceKey(resourceKey))
    .map(({ resourceKey, label }) => ({
      internalName: resourceKey,
      displayName: label,
      category: SALVAGE_KEYS.has(resourceKey) ? 'salvage' : 'commodity',
    }))
}

export function resolveRepoRoot(fromDir = path.dirname(fileURLToPath(import.meta.url))) {
  const base = path.basename(fromDir)
  if (base === 'lib') return path.resolve(fromDir, '..', '..')
  if (base === 'scripts') return path.resolve(fromDir, '..')
  return fromDir
}
