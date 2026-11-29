/**
 * Which marked places fire on visitors who have no clearance (a contract or
 * faction reputation). Mission location templates name their security network
 * manifest; a manifest whose default protocol marks un-cleared visitors as
 * trespassing is hostile.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

/**
 * HDMS outposts have no security network in the game files, but members are
 * fired on there without a Hurston contract.
 */
const REPORTED_HOSTILE = [{ pattern: /^HDMS-/, clearance: 'contract' }]

function walkJson(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walkJson(path, out)
    else if (name.endsWith('.json')) out.push(path)
  }
  return out
}

function recordFile(extractedRoot, ref) {
  const rel = String(ref).split('libs/foundry/records/')[1]
  return rel ? join(extractedRoot, 'libs', 'foundry', 'records', rel) : null
}

function readManifest(extractedRoot, ref, cache) {
  if (cache.has(ref)) return cache.get(ref)
  const file = recordFile(extractedRoot, ref)
  let result = null
  if (file && existsSync(file)) {
    const value = JSON.parse(readFileSync(file, 'utf8'))._RecordValue_
    const protocol = value?.defaultProtocol
    const tokens = (protocol?.acceptedClearance?.tokens ?? []).map((t) => basename(String(t), '.json'))
    result = {
      manifest: basename(file, '.json'),
      hostile: protocol?.permissionsWithoutClearance?.trespass === 'Yes',
      clearance: tokens.length === 0 ? null : tokens.some((t) => t.endsWith('_rep')) ? 'reputation' : 'contract',
    }
  }
  cache.set(ref, result)
  return result
}

function placeNames(locationData, localization) {
  const names = []
  for (const variant of locationData?.stringVariants?.variants ?? []) {
    const key = String(variant?.string ?? '').replace(/^@/, '')
    if (!key || /desc/i.test(key)) continue
    const text = localization[key]
    if (!text || / on /.test(text)) continue
    names.push(text.trim())
  }
  return [...new Set(names)]
}

export function parsePlaceSecurity({ extractedRoot, localization }) {
  const root = join(extractedRoot, 'libs', 'foundry', 'records', 'missiondata', 'pu_locations')
  if (!existsSync(root)) return { places: {} }
  const cache = new Map()
  const places = {}
  for (const file of walkJson(root, [])) {
    const data = JSON.parse(readFileSync(file, 'utf8'))?._RecordValue_?.locationData
    if (!data?.isSecurityNetworkHost || !data.defaultSecurityNetworkManifest) continue
    const security = readManifest(extractedRoot, data.defaultSecurityNetworkManifest, cache)
    if (!security) continue
    for (const name of placeNames(data, localization)) {
      const prior = places[name]
      if (prior?.hostile && !security.hostile) continue
      places[name] = { ...security, source: 'game' }
    }
  }
  return { places }
}

/** Hostility for one marked place name, including member-reported overrides. */
export function placeSecurityFor(name, places) {
  if (places[name]) return places[name]
  const reported = REPORTED_HOSTILE.find((row) => row.pattern.test(name))
  if (reported) return { manifest: null, hostile: true, clearance: reported.clearance, source: 'reported' }
  return null
}

/**
 * Writes the hostile marked places the cave and ASD finders anchor on.
 * Only names in `anchorNames` are kept so the bundle stays small.
 */
export function writePlaceSecurity({ extractedRoot, localization, anchorNames, outFile }) {
  const { places } = parsePlaceSecurity({ extractedRoot, localization })
  const hostile = {}
  const unmatched = []
  for (const name of [...new Set(anchorNames)].sort()) {
    const security = placeSecurityFor(name, places)
    if (!security) {
      unmatched.push(name)
      continue
    }
    if (!security.hostile) continue
    hostile[name] = { clearance: security.clearance, manifest: security.manifest, source: security.source }
  }
  writeFileSync(
    outFile,
    `${JSON.stringify({ generatedAt: new Date().toISOString(), hostile }, null, 2)}\n`,
    'utf8'
  )
  return { hostileCount: Object.keys(hostile).length, unmatched }
}
