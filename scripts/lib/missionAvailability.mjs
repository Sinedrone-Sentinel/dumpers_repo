/**
 * Where a contract is offered, and whether it is offered at all.
 *
 * Location: Guild Hall boards exist only on Nyx I. Everything else that carries
 * no system in its name is read from the location tags on the contract itself.
 * Availability: CIG flags whole generators Not For Release, and event contracts
 * only appear while their event runs (src/data/mission-events.json).
 */

export const SYSTEM_ORDER = ['Stanton', 'Pyro', 'Nyx']

/** Place tags that name a system. Manufacturer names (Crusader, ArcCorp) are left out on purpose. */
const TAG_SYSTEMS = [
  [/^(?:stanton|lorville|area18|orison|newbabbage)/i, 'Stanton'],
  [/^pyro/i, 'Pyro'],
  [/^(?:nyx|levski)/i, 'Nyx'],
]

/** Guild contracts for the whole system ("_S_" = solar). Every named sibling is a Nyx contract. */
const GUILD_SOLAR_RE = /^(?:CB_)?(?:MG|ITG|URW|AOS)_S_/i

/** Generators with no location data whose place is fixed in game. */
const GENERATOR_SYSTEMS = [
  [/klescher_generator\.json/i, 'Stanton'],
  [/[\\/]tutorial[\\/]/i, 'Stanton'],
]

/** Tag id → tag name from tagdatabase.tagdatabase.json. */
export function buildTagNameIndex(tagDatabase) {
  const names = new Map()
  const walk = (node) => {
    if (Array.isArray(node)) {
      for (const child of node) walk(child)
      return
    }
    if (!node || typeof node !== 'object') return
    const id = node._RecordId_ || node.id
    const name = node.tagName || node.name
    if (typeof id === 'string' && typeof name === 'string') names.set(id, name)
    for (const child of Object.values(node)) walk(child)
  }
  walk(tagDatabase)
  return names
}

/** Systems named by location tags and place records inside one game-file object. */
export function systemsFromContent(node, tagNames) {
  if (!node) return []
  const text = JSON.stringify(node)
  const found = new Set()
  for (const match of text.matchAll(/(?:system\/|missionlocality\/|starmapobject\.)(stanton|pyro|nyx)/gi)) {
    found.add(match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase())
  }
  for (const match of text.matchAll(/"_RecordId_":"([0-9a-f-]{36})"/gi)) {
    const name = tagNames.get(match[1])
    if (!name) continue
    for (const [pattern, system] of TAG_SYSTEMS) if (pattern.test(name)) found.add(system)
  }
  return SYSTEM_ORDER.filter((system) => found.has(system))
}

/** Best evidence first: the contract, then its generator, then what the board or file implies. */
export function inferContractSystems({ contract, generator, file, tagNames }) {
  const own = systemsFromContent(contract, tagNames)
  if (own.length) return own
  const { contracts: _contracts, introContracts: _intro, ...shared } = generator || {}
  const fromGenerator = systemsFromContent(shared, tagNames)
  if (fromGenerator.length) return fromGenerator
  if (GUILD_SOLAR_RE.test(String(contract?.debugName || ''))) return ['Nyx']
  for (const [pattern, system] of GENERATOR_SYSTEMS) if (pattern.test(String(file || ''))) return [system]
  return []
}

/** CIG flags single contracts and whole generators. Either one keeps the contract out of the game. */
export function isContractUnreleased(contract, generator) {
  return contract?.notForRelease === true || generator?.notForRelease === true
}

function scenarioNames(...lists) {
  return lists
    .flatMap((list) => list || [])
    .map((ref) => String(ref).split(/[\\/]/).pop().replace(/\.json$/i, '').toLowerCase())
}

/** Event id for a contract, or null when it is not tied to an event. */
export function missionEventId(config, { contract, generator, file, debugName }) {
  const scenarios = scenarioNames(generator?.required_active_scenarios, contract?.required_active_scenarios)
  const fileName = String(file || '').split(/[\\/]/).pop()
  const text = `${fileName} ${generator?.debugName || ''} ${debugName ?? contract?.debugName ?? ''}`
  for (const event of config.events) {
    if (scenarios.some((name) => event.scenarios.includes(name))) return event.id
    if (event.match.some((pattern) => new RegExp(pattern, 'i').test(text))) return event.id
  }
  return null
}

/** Scenario gates that are neither a known event nor always on. New events show up here on patch day. */
export function unknownScenarios(config, contract, generator) {
  const known = new Set([...config.alwaysOnScenarios, ...config.events.flatMap((event) => event.scenarios)])
  return scenarioNames(generator?.required_active_scenarios, contract?.required_active_scenarios).filter(
    (name) => !known.has(name)
  )
}

const COMPANY_SUFFIX_RE = /\b(?:incorporated|inc|corporation|corp|company|co|ltd|llc)\b\.?/gi

function factionMatchKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(COMPANY_SUFFIX_RE, ' ')
    .replace(/[^a-z0-9]+/g, '')
}

/**
 * One faction, one name and one key. "Rayari Inc." and "Rayari Incorporated" are the same company.
 * @param {Record<string, string>} factionNames factionreputation_<key> → display name
 */
export function buildFactionCanonicalizer(factionNames) {
  const byName = new Map()
  for (const [recordKey, name] of Object.entries(factionNames)) {
    const match = factionMatchKey(name)
    if (match && !byName.has(match)) {
      byName.set(match, { name, key: recordKey.replace(/^factionreputation_/, '') })
    }
  }
  return (name, key) => byName.get(factionMatchKey(name)) ?? { name, key }
}

/** A run-together name such as "Interstellarcartographycentre". */
export function isRunTogetherName(name) {
  return String(name || '')
    .split(/[\s/-]+/)
    .some((word) => word.length > 16)
}

/**
 * Title the offering organization supplies for `~mission(Contractor|OpenBountyTitle)`.
 * The token is a tag name, and the organization record lists one string per tag.
 */
export function organizationTitle(title, { contract, generator, localization, tagNames, readRecord }) {
  const token = String(title || '').trim().match(/^~mission\s*\(contractor\|([^)|]+)\)$/i)?.[1]
  if (!token) return null
  const overrides = [
    ...(contract?.paramOverrides?.propertyOverrides || []),
    ...(generator?.contractParams?.propertyOverrides || []),
  ]
  const organizations = overrides
    .filter((row) => /^contractor$/i.test(String(row?.extendedTextToken || '')))
    .flatMap((row) => row.value?.matchConditions || [])
    .flatMap((condition) => condition.organizations || [])
  for (const ref of organizations) {
    for (const variant of readRecord(ref)?._RecordValue_?.stringVariants?.variants || []) {
      if (String(tagNames.get(variant.tag?._RecordId_) || '').toLowerCase() !== token.toLowerCase()) continue
      const key = String(variant.string || '').replace(/^@/, '')
      const text = localization[key] || localization[`${key},P`]
      if (text && !/PLACEHOLDER|UNINITIALIZED/.test(text)) return { key: `@${key}`, text: text.trim() }
    }
  }
  return null
}

/** Real titles behind a `~mission(Title)` blank. The game picks one each time it offers the contract. */
export function titleOptions(contract, generator, localization) {
  const overrides = [
    ...(contract?.paramOverrides?.propertyOverrides || []),
    ...(generator?.contractParams?.propertyOverrides || []),
  ]
  const property = overrides.find((row) => /^title$/i.test(String(row?.extendedTextToken || '')))
  const options = []
  for (const option of property?.value?.options || []) {
    const key = String(option?.textId || '').replace(/^@/, '')
    const text = localization[key] || localization[`${key},P`]
    if (text && !text.startsWith('@')) options.push({ key: `@${key}`, text: text.trim() })
  }
  return options
}
