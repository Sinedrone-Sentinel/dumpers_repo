/**
 * Resolve contract standing requirements to the correct reputation scope + tier labels.
 * Contracts may gate on FactionReputationScope (pyro ranks), Security, Hired Muscle, etc.
 */

import { standingFileKey } from './reputationTopRanks.mjs'

const STANDING_PATH_CATEGORY_TO_SCOPE = {
  faction_reputation_pyro: 'FactionReputationScope',
  security: 'ReputationScope_Security',
  hiredmuscle: 'ReputationScope_HiredMuscle',
  bounty: 'ReputationScope_Bounty',
  courier: 'ReputationScope_Courier',
  salvage: 'ReputationScope_Salvage',
  guild: 'ReputationScope_Guild',
  assassination: 'ReputationScope_Assassination',
  transport: 'ReputationScope_Transport',
  racing: 'ReputationScope_Racing',
  ship_combat: 'ReputationScope_Ship_Combat',
  fps_combat: 'ReputationScope_FPS_Combat',
  worker: 'ReputationScope_Worker',
  technician: 'ReputationScope_Technician',
  handyman: 'ReputationScope_Handyman',
  smuggling: 'ReputationScope_Smuggling',
  theft: 'ReputationScope_Theft',
  delivery: 'ReputationScope_Hauling',
  emergency: 'ReputationScope_Emergency',
  maintenance: 'ReputationScope_Maintenance',
}

function normalizePath(standingPath) {
  return String(standingPath || '').replace(/\\/g, '/').toLowerCase()
}

function basenameFromPath(filePath) {
  if (!filePath) return null
  const normalized = String(filePath).replace(/\\/g, '/')
  const match = normalized.match(/([^/]+)\.json$/i)
  return match ? match[1].toLowerCase() : null
}

function extractRankSuffix(standingPath) {
  const base = basenameFromPath(standingPath)
  if (!base) return null
  const rankMatch = base.match(/rank(\d+)/i)
  if (rankMatch) return rankMatch[1]
  if (base.includes('noteligible')) return 'noteligible'
  if (base.includes('negativerep') || base.includes('hostile')) return 'negative'
  if (base.includes('allied_border')) return 'allied'
  return null
}

function inferScopeKeyFromStandingPath(standingPath) {
  const normalized = normalizePath(standingPath)
  const categoryMatch = normalized.match(/standings\/([^/]+)\//)
  if (categoryMatch) {
    const category = categoryMatch[1]
    if (STANDING_PATH_CATEGORY_TO_SCOPE[category]) {
      return STANDING_PATH_CATEGORY_TO_SCOPE[category]
    }
  }
  return null
}

function resolveScopeKeyFromRef(scopePath, scopes) {
  if (!scopePath) return null
  const base = basenameFromPath(scopePath)
  if (!base) return null

  const direct = Object.keys(scopes).find((key) => key.toLowerCase() === base)
  if (direct) return direct

  const scopeSuffix = base.replace(/^reputationscope_/, '')
  return (
    Object.keys(scopes).find((key) => {
      const normalized = key.toLowerCase().replace(/^reputationscope_/, '')
      return normalized === scopeSuffix || key.toLowerCase().includes(scopeSuffix)
    }) ?? null
  )
}

export function resolveScopeDisplayName(scopeKey, scopes, localization) {
  if (!scopeKey) return null
  const scope = scopes[scopeKey]
  if (!scope?.displayName) return null

  const raw = scope.displayName
  if (typeof raw === 'string' && raw.startsWith('@')) {
    const key = raw.slice(1)
    return localization[key] || localization[key.toLowerCase()] || key
  }
  return raw
}

/** HiredMuscle scopes mirror Security thresholds; mobiGlas shows Security labels for merc factions. */
export function getPreferredDisplayScopeKey(scopeKey, scopes) {
  if (scopeKey !== 'ReputationScope_HiredMuscle' || !scopes.ReputationScope_Security) {
    return scopeKey
  }

  const hired = scopes.ReputationScope_HiredMuscle?.standings || []
  const security = scopes.ReputationScope_Security?.standings || []
  if (hired.length !== security.length) return scopeKey

  const thresholdsMatch = hired.every(
    (standing, index) => standing.minReputation === security[index]?.minReputation
  )
  return thresholdsMatch ? 'ReputationScope_Security' : scopeKey
}

function findStandingInScope(scope, standingPath, standingsByPath) {
  if (!scope?.standings?.length) return null

  const normalizedTarget = normalizePath(standingPath)
  const targetBase = basenameFromPath(standingPath)

  for (const standing of scope.standings) {
    const standingPathNorm = normalizePath(standing.filePath || '')
    if (normalizedTarget && standingPathNorm.endsWith(normalizedTarget.split('libs/foundry/records/').pop() || '')) {
      return standing
    }
    if (targetBase && basenameFromPath(standing.filePath) === targetBase) {
      return standing
    }
  }

  const rankSuffix = extractRankSuffix(standingPath)
  if (rankSuffix == null) return null

  for (const standing of scope.standings) {
    const standingRank = extractRankSuffix(standing.filePath || standing.name || '')
    if (standingRank === rankSuffix) return standing
  }

  if (standingsByPath && targetBase) {
    for (const [path, standing] of Object.entries(standingsByPath)) {
      if (basenameFromPath(path) === targetBase) return standing
    }
  }

  return null
}

export function resolveStandingForScope(standingPath, scopeKey, reputationSystem, localization) {
  if (!standingPath || !scopeKey) return null

  const { scopes, standingsByPath } = reputationSystem
  const displayScopeKey = getPreferredDisplayScopeKey(scopeKey, scopes)
  const scope = scopes[displayScopeKey] || scopes[scopeKey]
  const standing = findStandingInScope(scope, standingPath, standingsByPath)
  if (!standing) return null

  return {
    name: standing.displayName,
    minReputation: standing.minReputation,
    scopeKey,
    scopeLabel: resolveScopeDisplayName(displayScopeKey, scopes, localization)
      || resolveScopeDisplayName(scopeKey, scopes, localization),
  }
}

export function extractContractReputationPrerequisite(contract) {
  if (contract.minStanding || contract.maxStanding) {
    return {
      minStandingPath: contract.minStanding,
      maxStandingPath: contract.maxStanding,
      scopePath: null,
      factionReputationPath: null,
    }
  }

  for (const prereq of contract.additionalPrerequisites || []) {
    if (prereq?._Type_ !== 'ContractPrerequisite_Reputation' || prereq.exclude) continue
    return {
      minStandingPath: prereq.minStanding,
      maxStandingPath: prereq.maxStanding,
      scopePath: prereq.scope,
      factionReputationPath: prereq.factionReputation,
    }
  }

  return null
}

export function resolveContractStandingRequirement(
  standingPath,
  { scopePath, factionKey } = {},
  reputationSystem,
  localization
) {
  if (!standingPath) return null

  const { scopes } = reputationSystem
  let scopeKey = resolveScopeKeyFromRef(scopePath, scopes)
  if (!scopeKey) {
    scopeKey = inferScopeKeyFromStandingPath(standingPath)
  }

  if (scopeKey) {
    const scoped = resolveStandingForScope(standingPath, scopeKey, reputationSystem, localization)
    if (scoped) return scoped
  }

  // Fallback: raw standing file lookup
  const normalized = normalizePath(standingPath)
  const standing =
    Object.entries(reputationSystem.standingsByPath || {}).find(([path]) =>
      normalized.endsWith(path.replace(/\\/g, '/').toLowerCase())
    )?.[1] ??
    Object.entries(reputationSystem.standingsByPath || {}).find(([path]) =>
      basenameFromPath(path) === basenameFromPath(standingPath)
    )?.[1]

  if (standing) {
    return {
      name: standing.displayName,
      minReputation: standing.minReputation,
      scopeKey: scopeKey ?? null,
      scopeLabel: scopeKey ? resolveScopeDisplayName(scopeKey, scopes, localization) : null,
    }
  }

  return null
}

/**
 * @param {Set<string>} [topRankKeys] from loadTopRankStandingKeys — a maxStanding on one of
 *   these never closes the contract, so it is flagged topRank and shown as no upper limit.
 */
export function enrichContractStandingFields(contract, reputationSystem, localization, topRankKeys) {
  const minStandingPath = contract.__minStandingPath ?? contract.minStanding
  const maxStandingPath = contract.__maxStandingPath ?? contract.maxStanding
  const scopePath = contract.__repScopePath ?? null

  if (
    typeof minStandingPath !== 'string' &&
    typeof maxStandingPath !== 'string' &&
    !scopePath
  ) {
    return { minStanding: null, maxStanding: null, repScopeKey: null, repCareerLabel: null }
  }

  const context = { scopePath, factionKey: contract.factionKey }
  const minStanding = typeof minStandingPath === 'string'
    ? resolveContractStandingRequirement(minStandingPath, context, reputationSystem, localization)
    : null
  const maxStanding = typeof maxStandingPath === 'string'
    ? resolveContractStandingRequirement(maxStandingPath, context, reputationSystem, localization)
    : null

  const repScopeKey = minStanding?.scopeKey ?? maxStanding?.scopeKey ?? null
  const aligned = alignContractStandings(
    minStanding ? { name: minStanding.name, minReputation: minStanding.minReputation } : null,
    maxStanding ? { name: maxStanding.name, minReputation: maxStanding.minReputation } : null,
    lookupFactionStanding(contract.factionKey, reputationSystem?.factionStandings),
    {
      category: contract.category,
      repScopeKey,
      scopeLabel: minStanding?.scopeLabel ?? maxStanding?.scopeLabel ?? null,
    },
  )

  const maxIsTopRank =
    aligned.maxStanding != null &&
    typeof maxStandingPath === 'string' &&
    topRankKeys?.has(standingFileKey(maxStandingPath)) === true

  return {
    minStanding: aligned.minStanding,
    maxStanding: maxIsTopRank ? { ...aligned.maxStanding, topRank: true } : aligned.maxStanding,
    repScopeKey: aligned.repScopeKey ?? repScopeKey,
    repCareerLabel: aligned.repCareerLabel,
  }
}

/**
 * A faction can have several job lines (Hauling, Courier, Standing, …).
 * Keep every line that already has a real display name. The Standing line
 * stays the default on the faction card. Missions pick a line from mission type.
 */
export function playerFacingCareers(careers) {
  return careers || {}
}

const MISSION_TYPE_CAREERS = [
  { type: /hauling/i, careers: [/hauling/i] },
  { type: /courier/i, careers: [/courier/i] },
  { type: /salvag/i, careers: [/salvag/i] },
  { type: /bounty/i, careers: [/bounty/i] },
  { type: /mercenary|security/i, careers: [/security/i, /hired muscle/i] },
  { type: /assassin/i, careers: [/assassin/i] },
  { type: /racing/i, careers: [/spaceship/i, /racing/i] },
  { type: /wikelo|barter/i, careers: [/barter/i] },
]

function sortedRanks(career) {
  return usableRanks(career?.standings, career?.name || null)
    .sort((a, b) => a.minReputation - b.minReputation)
}

function careerMatchesName(career, pattern) {
  return pattern.test(career?.name || '') || pattern.test(career?.scopeKey || '')
}

/** Job line for this mission. Mission type wins when that faction has the line. */
export function careerForMissionType(careers, { category, repScopeKey } = {}) {
  const list = careers || []
  const cat = String(category || '')
  for (const row of MISSION_TYPE_CAREERS) {
    if (!row.type.test(cat)) continue
    for (const pattern of row.careers) {
      const hit = list.find((career) => careerMatchesName(career, pattern))
      if (hit) return hit
    }
  }
  const scope = String(repScopeKey || '')
  if (/hauling|delivery/i.test(scope)) {
    const hauling = list.find((career) => careerMatchesName(career, /hauling/i))
    if (hauling) return hauling
  }
  if (scope && !/factionreputation/i.test(scope)) {
    const hit = list.find((career) => career.scopeKey === scope)
    if (hit) return hit
  }
  return null
}

function careerHasRank(career, standing) {
  return sortedRanks(career).some(
    (rank) => rank.displayName === standing.name && rank.minReputation === standing.minReputation,
  )
}

export function lookupFactionStanding(factionKey, factionStandings) {
  if (!factionKey || !factionStandings) return null
  const key = String(factionKey)
  return (
    factionStandings[key]
    || factionStandings[`factionreputation_${key}`]
    || factionStandings[key.toLowerCase()]
    || factionStandings[`factionreputation_${key.toLowerCase()}`]
    || null
  )
}

function usableRanks(standings, careerName) {
  const ranks = []
  for (const standing of standings || []) {
    const displayName = standing.displayName || standing.name
    if (!displayName || displayName.includes('PLACEHOLDER') || displayName.startsWith('@')) continue
    if (typeof standing.minReputation !== 'number' || standing.minReputation < 0) continue
    ranks.push({ displayName, minReputation: standing.minReputation, careerName })
  }
  return ranks
}

function ladderCareersForFaction(factionRow) {
  if (!factionRow) return []
  const facing = playerFacingCareers(factionRow.careers)
  const careers = Object.values(facing)
  if (careers.length > 0) return careers
  if (!factionRow.standings?.length) return []
  const name = factionRow.scopeName === 'ReputationScope_Affinity'
    ? 'Affinity'
    : (factionRow.scopeName === 'FactionReputationScope' ? 'Standing' : null)
  return [{
    name,
    scopeKey: factionRow.scopeName || null,
    standings: factionRow.standings,
  }]
}

/**
 * Pick the job line a contract's ranks sit on. Rank names never change here:
 * a contract shows the rank its own standing record names. A job line is only
 * chosen when it has that exact rank name at that exact amount.
 */
export function alignContractStandings(
  minStanding,
  maxStanding,
  factionRow,
  { category, repScopeKey, scopeLabel } = {},
) {
  const given = [minStanding, maxStanding].filter(Boolean)
  const keep = (standing) => (standing ? { name: standing.name, minReputation: standing.minReputation } : null)
  const careers = ladderCareersForFaction(factionRow).filter((career) =>
    given.every((standing) => careerHasRank(career, standing)),
  )
  const career =
    careerForMissionType(careers, { category, repScopeKey })
    || careers.find((row) => row.scopeKey === repScopeKey)
    || careers.find((row) => row.scopeKey === 'FactionReputationScope')
    || careers[0]
    || null

  return {
    minStanding: keep(minStanding),
    maxStanding: keep(maxStanding),
    repScopeKey: career?.scopeKey || repScopeKey || null,
    repCareerLabel: career?.name || scopeLabel || null,
  }
}

/**
 * The Affinity scope is the one-word relationship shown under a faction's name,
 * not a rank ladder. Factions whose UI context lists no job lines still show a
 * ladder in game once their contracts award it, so add each scope the
 * faction's own contracts gate on. Factions with no such contract stay blank.
 */
export function addContractScopesToFactions(factionStandings, factions, contracts, reputationSystem, localization) {
  const keyByName = {}
  for (const [factionKey, faction] of Object.entries(factions || {})) {
    if (faction?.name) keyByName[faction.name] = factionKey
  }

  const scopesByFaction = {}
  for (const contract of contracts || []) {
    const factionKey = contract.factionKey
      ? (lookupFactionKey(contract.factionKey, factions) ?? keyByName[contract.faction])
      : keyByName[contract.faction]
    const scopeKey = contract.repScopeKey
    if (!factionKey || !scopeKey || scopeKey === 'ReputationScope_Affinity') continue
    ;(scopesByFaction[factionKey] ??= new Set()).add(scopeKey)
  }

  let added = 0
  for (const [factionKey, scopeKeys] of Object.entries(scopesByFaction)) {
    const faction = factions[factionKey]
    const row = factionStandings[factionKey] ?? {
      faction: faction?.name ?? factionKey,
      factionKey,
      scopeName: null,
      standings: [],
    }
    const careers = { ...(row.careers || {}) }
    if (!row.careers && row.scopeName && row.standings?.length) {
      careers[row.scopeName] = {
        scopeKey: row.scopeName,
        displayScopeKey: row.scopeName,
        name: resolveScopeDisplayName(row.scopeName, reputationSystem.scopes, localization),
        standings: row.standings,
      }
    }
    const hasScope = (scopeKey) => Object.values(careers).some(
      (career) => career.scopeKey === scopeKey || career.displayScopeKey === scopeKey,
    )

    let changed = false
    for (const scopeKey of scopeKeys) {
      if (hasScope(scopeKey)) continue
      const scope = reputationSystem.scopes[scopeKey]
      const name = resolveScopeDisplayName(scopeKey, reputationSystem.scopes, localization)
      const standings = usableRanks(scope?.standings, name).map((rank) => ({
        displayName: rank.displayName,
        minReputation: rank.minReputation,
      }))
      if (!name || name.startsWith('@') || standings.length === 0) continue
      careers[scopeKey] = { scopeKey, displayScopeKey: scopeKey, name, standings }
      changed = true
    }
    if (!changed) continue

    const list = Object.values(careers)
    const defaultCareer = list.find((career) => career.scopeKey === 'FactionReputationScope') || list[0]
    factionStandings[factionKey] = {
      faction: row.faction,
      factionKey,
      careers: list.length > 1 ? careers : undefined,
      scopeName: defaultCareer.displayScopeKey || defaultCareer.scopeKey,
      standings: defaultCareer.standings,
    }
    added++
  }
  return added
}

function lookupFactionKey(factionKey, factions) {
  const key = String(factionKey)
  for (const candidate of [key, `factionreputation_${key}`, key.toLowerCase(), `factionreputation_${key.toLowerCase()}`]) {
    if (factions?.[candidate]) return candidate
  }
  return null
}

export function buildFactionContextMap(factions, factionContexts) {
  const byContextFile = {}
  for (const [contextName, context] of Object.entries(factionContexts)) {
    byContextFile[`reputationcontext_${contextName}.json`] = context
    byContextFile[contextName] = context
  }

  const factionToContext = {}
  for (const [factionKey, faction] of Object.entries(factions)) {
    const contextFile = faction.reputationContextFile
    if (!contextFile) continue
    const base = basenameFromPath(contextFile)?.replace(/\.json$/i, '') ?? contextFile
    const contextName = base.replace(/^reputationcontext_/, '')
    factionToContext[factionKey] = factionContexts[contextName] ?? byContextFile[base] ?? null
  }
  return factionToContext
}
