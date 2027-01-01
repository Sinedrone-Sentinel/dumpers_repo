import blueprintMissionData from '../data/game-blueprint-missions.json'
import { isAcceptedTitle, parseLiveMissionLabel } from './liveMissionLabel'
import { formatMissionDisplayTitle, isValidBrowseMissionTitle } from './missionDisplay'
import type { MissionFrequency } from './missionFrequency'
import { rewardSplitForContract, type RewardSplit } from './missionSplits'
import { isMissionUnavailable } from './missionEvents'

export { formatMissionDisplayTitle, isValidBrowseMissionTitle } from './missionDisplay'
export type { MissionFrequency } from './missionFrequency'

/** Reputation change on mission completion. Negative amounts are cross-faction losses. */
export interface MissionRepEffect {
  factionKey: string
  faction: string
  amount: number
}

/** A mission that must be completed before a gated mission starts appearing. */
export interface PrereqMissionRef {
  debugName?: string
  title: string
  faction: string
  factionKey?: string
  system?: string | null
  region?: string | null
  category?: string | null
  isLawful?: boolean
  /** False = starter/intro mission with no blueprint reward of its own. Still listed. */
  hasBlueprints?: boolean
  /** True = faction intro/invite mission (game's introContracts list). */
  isIntro?: boolean
  /** Where you must be for this prerequisite mission to appear. */
  locality?: MissionLocality | null
  /** Offer/share settings — present even when this prereq is not a BP-reward contract. */
  frequency?: MissionFrequency | null
}

/** One prerequisite group: complete `requiredCount` of the listed missions. */
export interface MissionPrereq {
  requiredCount: number
  missions: PrereqMissionRef[]
  totalEmitters: number
}

/** Where the player must be for the mission to appear in Contracts. */
export interface MissionLocality {
  key: string
  label: string
  systems: string[]
}

export interface BlueprintRewardMission {
  /** Game contract id. Opens the exact mission in Browse Missions. */
  contractId?: string
  mission: string
  /** Effective per-completion probability this blueprint is selected from this contract's pools. */
  chance: number
  poolChance: number
  poolKey: string
  locations: string[]
  system: string | null
  region: string | null
  category: string | null
  repPoints: number
  minReputation: number | null
  maxReputation: number | null
  standingName: string | null
  maxStandingName: string | null
  /** mobiGlas career tab this standing belongs to (e.g. Security, Bounty, Standing). */
  repCareerLabel?: string | null
  repScopeKey?: string | null
  /** Clear Air / scenario milestone points — not faction rep. */
  scenarioPointsRequired?: number | null
  scenarioProgressLabel?: string | null
  faction: string
  factionKey?: string
  debugName?: string
  isLawful: boolean
  title: string
  /** Localization key shared with the mission broker payout. */
  titleKey?: string
  /** All rep changes on completion (gains + any cross-faction losses). */
  repEffects: MissionRepEffect[]
  /** Intro/starter missions that must be completed before this mission appears. */
  prereqMissions: MissionPrereq[]
  /** Locality gate: where you must be for this mission to appear. */
  locality: MissionLocality | null
  /** Offer count / board refresh (and related cooldown fields). */
  frequency: MissionFrequency | null
  /** Party split, when the contract says the payout is shared. */
  rewardSplit?: RewardSplit | null
  /** CIG notForRelease flag — listed with an NFR tag when true. */
  notForRelease?: boolean
  /** Event that has to be running for this contract to appear. */
  eventId?: string | null
  /** Offered only on a Guild Hall terminal on Nyx I. */
  guildHall?: boolean
  /** Guild board that lists it (Mercenary Guild, United Resource Workers, …). */
  guildHallGuild?: string | null
}

type MissionPoolBlueprint = {
  name: string
  weight: number
  path: string
}

type ContractBlueprintPool = {
  key: string
  chance: number
  path?: string
}

export type ContractEntry = {
  id?: string
  debugName?: string
  title: string
  displayTitle?: string
  titleKey?: string
  /** In-game Contracts mission body text (localized). */
  description?: string | null
  descriptionKey?: string | null
  faction: string
  factionKey?: string
  /** Verified (true) or Unverified (false), from the game's own switch on the contract. */
  isLawful: boolean
  /** Other titles the game can give the same contract. */
  altTitles?: string[]
  system: string
  /** Set when the contract is offered in more than one system. */
  systems?: string[]
  region: string | null
  category: string | null
  blueprintPools: ContractBlueprintPool[]
  minStanding: { name: string; minReputation: number } | null
  maxStanding: { name: string; minReputation: number; topRank?: boolean } | null
  repCareerLabel?: string | null
  repScopeKey?: string | null
  scenarioPointsRequired?: number | null
  scenarioProgressLabel?: string | null
  repPoints: number
  repEffects?: MissionRepEffect[]
  prereqMissions?: MissionPrereq[]
  locality?: MissionLocality | null
  frequency?: MissionFrequency | null
  notForRelease?: boolean
  eventId?: string | null
  guildHall?: boolean
  /** Guild board that lists it (Mercenary Guild, United Resource Workers, …). */
  guildHallGuild?: string | null
}

const missionBlueprints = blueprintMissionData.missionBlueprints as Record<string, MissionPoolBlueprint[]>
const contracts = blueprintMissionData.contracts as ContractEntry[]
const browseContracts = (
  (blueprintMissionData as { allContracts?: ContractEntry[] }).allContracts ?? contracts
) as ContractEntry[]

function resolveBlueprintInternalName(blueprintId: string | null | undefined): string | null {
  if (!blueprintId?.trim()) return null

  const normalized = blueprintId.replace(/\\/g, '/').toLowerCase()

  const scitemMatch = normalized.match(/bp_craft_([^/]+?)_scitem\.json$/i)
  if (scitemMatch) return scitemMatch[1]

  const simpleMatch = normalized.match(/bp_craft_([^/]+?)\.json$/i)
  if (simpleMatch) return simpleMatch[1]

  return normalized.trim()
}

function _normalizeMissionTitle(title: string): string {
  return title.replace(/\\n/g, '').replace(/\n/g, '').trim()
}

function contractDisplayTitle(contract: ContractEntry): string {
  return formatMissionDisplayTitle({
    title: contract.title,
    displayTitle: contract.displayTitle,
    titleKey: contract.titleKey,
    debugName: contract.debugName,
  })
}

function contractMissionLabel(contract: ContractEntry): string {
  return `${contract.faction}: ${contractDisplayTitle(contract)}`
}

function poolTotalWeight(poolKey: string): number {
  const items = missionBlueprints[poolKey] ?? []
  return items.reduce((sum, item) => sum + (item.weight || 1), 0)
}

function buildBlueprintRewardIndex(): Map<string, BlueprintRewardMission[]> {
  const index = new Map<string, BlueprintRewardMission[]>()

  for (const contract of contracts) {
    for (const poolRef of contract.blueprintPools ?? []) {
      const poolItems = missionBlueprints[poolRef.key]
      if (!poolItems?.length) continue

      const totalWeight = poolItems.reduce((sum, item) => sum + (item.weight || 1), 0)
      const poolChance = poolRef.chance ?? 1

      for (const item of poolItems) {
        const bpName = (item.name || '').toLowerCase()
        if (!bpName) continue

        const itemWeight = item.weight || 1
        const dropChance = totalWeight > 0 ? poolChance * (itemWeight / totalWeight) : 0

        const reward: BlueprintRewardMission = {
          contractId: contract.id,
          mission: contractMissionLabel(contract),
          chance: dropChance,
          poolChance,
          poolKey: poolRef.key,
          locations: contract.system ? [contract.system] : [],
          system: contract.system || null,
          region: contract.region ?? null,
          category: contract.category ?? null,
          repPoints: contract.repPoints ?? 0,
          repEffects: contract.repEffects ?? [],
          prereqMissions: contract.prereqMissions ?? [],
          locality: contract.locality ?? null,
          frequency: contract.frequency ?? null,
          rewardSplit: rewardSplitForContract(contract.id),
          notForRelease: contract.notForRelease === true,
          eventId: contract.eventId ?? null,
          guildHall: contract.guildHall === true,
          guildHallGuild: contract.guildHallGuild ?? null,
          minReputation: contract.minStanding?.minReputation ?? null,
          maxReputation: contract.maxStanding?.minReputation ?? null,
          standingName: contract.minStanding?.name ?? null,
          maxStandingName: contract.maxStanding?.topRank ? null : (contract.maxStanding?.name ?? null),
          repCareerLabel: contract.repCareerLabel ?? null,
          repScopeKey: contract.repScopeKey ?? null,
          scenarioPointsRequired: contract.scenarioPointsRequired ?? null,
          scenarioProgressLabel: contract.scenarioProgressLabel ?? null,
          faction: contract.faction,
          factionKey: contract.factionKey,
          debugName: contract.debugName,
          isLawful: contract.isLawful,
          title: contractDisplayTitle(contract),
          titleKey: contract.titleKey,
        }

        if (!index.has(bpName)) index.set(bpName, [])
        index.get(bpName)!.push(reward)
      }
    }
  }

  return index
}

const blueprintRewardIndex = buildBlueprintRewardIndex()

function rewardGroupKey(reward: BlueprintRewardMission): string {
  // Keep regional / pool variants distinct — merging only by mission+standing
  // made SnowBlind (Region D) navigate to Needs stomping Region A in Browse.
  return [
    reward.mission,
    reward.minReputation ?? 'null',
    reward.maxReputation ?? 'null',
    reward.scenarioPointsRequired ?? 'null',
    reward.region ?? 'null',
    reward.poolKey || 'null',
    reward.locality?.key ?? 'null',
    reward.isLawful ? 'verified' : 'unverified',
  ].join('|')
}

/** Missions in the game now that give this blueprint. Not For Release ones are left out. */
export function getRewardMissionsForBlueprint(blueprintId: string): BlueprintRewardMission[] {
  return groupRewardMissions(rewardsForBlueprint(blueprintId).filter((reward) => !isMissionUnavailable(reward)))
}

/**
 * Missions for the Missions button. When every mission that gives the blueprint is Not For
 * Release, those are listed with their tag, so a reward blueprint never loses its button.
 */
export function getMissionsListForBlueprint(blueprintId: string): BlueprintRewardMission[] {
  const live = getRewardMissionsForBlueprint(blueprintId)
  return live.length > 0 ? live : groupRewardMissions(rewardsForBlueprint(blueprintId))
}

function rewardsForBlueprint(blueprintId: string): BlueprintRewardMission[] {
  const internalName = resolveBlueprintInternalName(blueprintId)
  return internalName ? (blueprintRewardIndex.get(internalName) ?? []) : []
}

/** One row per mission variant (region/pool/locality), sorted for the reward modal. */
function groupRewardMissions(raw: BlueprintRewardMission[]): BlueprintRewardMission[] {
  const grouped = new Map<string, BlueprintRewardMission>()

  for (const reward of raw) {
    const key = rewardGroupKey(reward)
    const existing = grouped.get(key)
    if (!existing) {
      grouped.set(key, {
        ...reward,
        locations: [...reward.locations],
        chance: reward.chance,
      })
      continue
    }

    for (const loc of reward.locations) {
      if (!existing.locations.includes(loc)) existing.locations.push(loc)
    }
    if (reward.chance > existing.chance) existing.chance = reward.chance
  }

  return [...grouped.values()]
    .sort((a, b) => {
    const repDiff = (a.minReputation ?? 0) - (b.minReputation ?? 0)
    if (repDiff !== 0) return repDiff
    const regionDiff = (a.region || '').localeCompare(b.region || '')
    if (regionDiff !== 0) return regionDiff
    return a.mission.localeCompare(b.mission)
  })
}

export interface BlueprintUnlockStanding {
  standingName: string
  minReputation: number | null
  scenarioPointsRequired?: number | null
  isExactTierLock: boolean
  isScenarioProgress: boolean
}

/**
 * Required standing to farm this blueprint from mission rewards.
 * Uses exact-tier-locked contracts first (minStanding === maxStanding), then lowest rep.
 * Scenario progress tiers use scenarioPointsRequired instead of faction rep.
 */
export function getBlueprintUnlockStanding(blueprintId: string): BlueprintUnlockStanding | null {
  const rewards = getRewardMissionsForBlueprint(blueprintId)
  if (rewards.length === 0) return null

  const scenarioRewards = rewards.filter((r) => r.scenarioPointsRequired != null)
  if (scenarioRewards.length > 0) {
    let best = scenarioRewards[0]
    for (const reward of scenarioRewards) {
      if (
        reward.scenarioPointsRequired != null &&
        (best.scenarioPointsRequired == null || reward.scenarioPointsRequired < best.scenarioPointsRequired)
      ) {
        best = reward
      }
    }
    return {
      standingName: best.scenarioProgressLabel || 'Clear Air progress',
      minReputation: null,
      scenarioPointsRequired: best.scenarioPointsRequired ?? null,
      isExactTierLock: true,
      isScenarioProgress: true,
    }
  }

  const exactTier = rewards.filter(
    (reward) =>
      reward.minReputation != null &&
      reward.maxReputation != null &&
      reward.minReputation === reward.maxReputation
  )
  const candidates = exactTier.length > 0 ? exactTier : rewards

  let best = candidates[0]
  for (const reward of candidates) {
    if (reward.minReputation == null) continue
    if (best.minReputation == null || reward.minReputation < best.minReputation) {
      best = reward
    }
  }

  if (best.minReputation == null) return null

  return {
    standingName: best.standingName ?? 'Unknown',
    minReputation: best.minReputation,
    isExactTierLock: exactTier.length > 0,
    isScenarioProgress: false,
  }
}

export function getContractsForMissionLabel(missionLabel: string): ContractEntry[] {
  const trimmed = missionLabel.trim()
  return contracts.filter((contract) => contractMissionLabel(contract) === trimmed)
}

/** Blueprint ids in one mission reward pool. */
export function blueprintIdsInPool(poolKey: string | null | undefined): string[] {
  if (!poolKey) return []
  const names = new Set<string>()
  for (const item of missionBlueprints[poolKey] ?? []) {
    const name = (item.name || '').toLowerCase()
    if (name) names.add(name)
  }
  return [...names]
}

/** Unique pool blueprint ids for a catalog contract (same join Browse Missions uses). */
export function getContractPoolInternalNames(contract: {
  blueprintPools?: ContractBlueprintPool[]
}): string[] {
  const names = new Set<string>()
  for (const poolRef of contract.blueprintPools ?? []) {
    for (const item of missionBlueprints[poolRef.key] ?? []) {
      const name = (item.name || '').toLowerCase()
      if (name) names.add(name)
    }
  }
  return [...names]
}

const liveContractsById = new Map<string, ContractEntry>()
const liveContractsByDebugName = new Map<string, ContractEntry[]>()
const liveContractsByTitle = new Map<string, ContractEntry[]>()
const liveTitlePatterns: { pattern: RegExp; contracts: ContractEntry[] }[] = []

/** Blanks the game fills per offer: `~mission(Location)` in the files, `[Location]` in our titles. */
const TITLE_BLANK_RE = /~mission\s*\([^)]*\)|\[[^\]]+\]/gi

function titlePattern(title: string): RegExp | null {
  const parts = title.split(TITLE_BLANK_RE)
  if (parts.length < 2) return null
  // A title that is nearly all blank would match every mission.
  if (parts.join('').replace(/[^a-z0-9]/gi, '').length < 4) return null
  const literal = parts.map((part) =>
    part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  )
  return new RegExp(`^${literal.join('.+')}$`, 'i')
}

/** Every title the game can show for a contract, blanks included. */
function offeredTitles(contract: ContractEntry): string[] {
  const shown = contractDisplayTitle(contract)
  const titles = [shown, ...(contract.altTitles ?? [])]
  const raw = _normalizeMissionTitle(contract.title || '')
  // The file title adds something only when ours is not just that title with its blanks filled.
  if (raw && raw !== contract.debugName && !raw.startsWith('@') && !titlePattern(raw)?.test(shown)) {
    titles.push(raw)
  }
  return [...new Set(titles.map((title) => _normalizeMissionTitle(title).toLowerCase()).filter(Boolean))]
}

function pushTo(map: Map<string, ContractEntry[]>, key: string, contract: ContractEntry) {
  const list = map.get(key)
  if (list) list.push(contract)
  else map.set(key, [contract])
}

for (const contract of browseContracts) {
  if (contract.id) liveContractsById.set(contract.id.toLowerCase(), contract)
  if (contract.debugName) pushTo(liveContractsByDebugName, contract.debugName.toLowerCase(), contract)
  // Event milestones are not contracts a member accepts.
  if (contract.scenarioPointsRequired != null) continue
  for (const title of offeredTitles(contract)) pushTo(liveContractsByTitle, title, contract)
}
for (const [title, list] of liveContractsByTitle) {
  const pattern = titlePattern(title)
  if (pattern) liveTitlePatterns.push({ pattern, contracts: list })
}

export interface LiveMissionMatch {
  /** Every contract this mission could be. */
  contracts: ContractEntry[]
  /** True when the game logged the contract's own id, so there is exactly one. */
  confirmed: boolean
}

/**
 * Contracts an accepted mission could be. The game's contract id names exactly one. Without it,
 * every contract that shares the logged title is returned: never pick one of them.
 */
export function matchLiveMission(
  contractDefinitionId: string | null | undefined,
  debugName: string | null | undefined
): LiveMissionMatch {
  const byId = liveContractsById.get(contractDefinitionId?.trim().toLowerCase() ?? '')
  if (byId) return { contracts: [byId], confirmed: true }

  const raw = debugName?.trim() ?? ''
  if (!raw) return { contracts: [], confirmed: false }
  const byDebugName = liveContractsByDebugName.get(raw.toLowerCase())
  if (byDebugName) return { contracts: byDebugName, confirmed: false }
  if (!isAcceptedTitle(raw)) return { contracts: [], confirmed: false }

  const title = _normalizeMissionTitle(parseLiveMissionLabel(raw).title).toLowerCase()
  const found = new Set(liveContractsByTitle.get(title) ?? [])
  for (const entry of liveTitlePatterns) {
    if (entry.pattern.test(title)) entry.contracts.forEach((contract) => found.add(contract))
  }
  // A Not For Release contract is not offered, so it cannot be the one that was accepted.
  const offered = [...found].filter((contract) => !contract.notForRelease)
  return { contracts: offered.length > 0 ? offered : [...found], confirmed: false }
}

/** `final` is on every contract the mission could be. `potential` is on only some of them. */
export function splitLiveMissionBlueprints(match: LiveMissionMatch): { final: string[]; potential: string[] } {
  const rewards = match.contracts.map((contract) => new Set(getContractPoolInternalNames(contract)))
  const all = [...new Set(rewards.flatMap((names) => [...names]))]
  const final = all.filter((name) => rewards.every((names) => names.has(name)))
  return { final, potential: all.filter((name) => !final.includes(name)) }
}

export function getContractTitle(contract: ContractEntry): string {
  return contractDisplayTitle(contract)
}

export interface ContractBlueprintDrop {
  name: string
  dropChance: number
  poolKey: string
}

export interface ContractMissionBrowseEntry {
  entryKey: string
  /** Contract id, used to look up enemy ship waves. */
  id?: string
  mission: string
  title: string
  /** Localized Contracts mission body text, when available. */
  description?: string | null
  faction: string
  factionKey?: string
  debugName?: string
  titleKey?: string
  isLawful: boolean
  altTitles: string[]
  system: string | null
  systems: string[]
  region: string | null
  category: string | null
  minStanding: { name: string; minReputation: number } | null
  maxStanding: { name: string; minReputation: number; topRank?: boolean } | null
  repCareerLabel?: string | null
  repScopeKey?: string | null
  repPoints: number
  repEffects: MissionRepEffect[]
  prereqMissions: MissionPrereq[]
  locality: MissionLocality | null
  frequency: MissionFrequency | null
  rewardSplit?: RewardSplit | null
  notForRelease?: boolean
  eventId?: string | null
  guildHall?: boolean
  /** Guild board that lists it (Mercenary Guild, United Resource Workers, …). */
  guildHallGuild?: string | null
  poolKeys: string[]
  /** Lowest pool roll chance when any attached pool is < 100%. */
  minPoolChance: number
  hasPartialPoolRoll: boolean
  blueprints: ContractBlueprintDrop[]
}

function isValidBrowseContract(contract: ContractEntry): boolean {
  // Only the member-facing display title must be valid. The raw game title is
  // sometimes an unresolved @key / "<= UNINITIALIZED =>" even when a clean
  // humanized display title exists — hiding those would drop real contracts
  // (and their blueprints) from Browse for no member-visible reason.
  return isValidBrowseMissionTitle(contractDisplayTitle(contract))
}

function buildContractBrowseCatalog(): ContractMissionBrowseEntry[] {
  const entries: ContractMissionBrowseEntry[] = []

  for (const contract of browseContracts) {
    if (!isValidBrowseContract(contract)) continue

    const poolKeys = (contract.blueprintPools ?? []).map((pool) => pool.key)
    const blueprints: ContractBlueprintDrop[] = []
    const seenBp = new Set<string>()

    for (const poolRef of contract.blueprintPools ?? []) {
      const poolItems = missionBlueprints[poolRef.key]
      if (!poolItems?.length) continue

      const totalWeight = poolTotalWeight(poolRef.key)
      const poolChance = poolRef.chance ?? 1

      for (const item of poolItems) {
        const name = (item.name || '').toLowerCase()
        if (!name || seenBp.has(name)) continue
        seenBp.add(name)

        const itemWeight = item.weight || 1
        const dropChance = totalWeight > 0 ? poolChance * (itemWeight / totalWeight) : 0
        blueprints.push({ name, dropChance, poolKey: poolRef.key })
      }
    }

    const poolChances = (contract.blueprintPools ?? []).map((pool) => pool.chance ?? 1)
    const minPoolChance = poolChances.length > 0 ? Math.min(...poolChances) : 1

    entries.push({
      id: contract.id,
      entryKey: [
        contract.id || contract.debugName || contract.title,
        contract.minStanding?.minReputation ?? 'null',
        contract.maxStanding?.minReputation ?? 'null',
        contract.system || 'unknown',
      ].join('|'),
      mission: contractMissionLabel(contract),
      title: contractDisplayTitle(contract),
      description: contract.description?.trim() || null,
      faction: contract.faction,
      factionKey: contract.factionKey,
      debugName: contract.debugName,
      titleKey: contract.titleKey,
      isLawful: contract.isLawful,
      altTitles: contract.altTitles ?? [],
      system: contract.system || null,
      systems: contract.systems ?? (contract.system && contract.system !== 'Unknown' ? [contract.system] : []),
      region: contract.region ?? null,
      category: contract.category ?? null,
      minStanding: contract.minStanding,
      maxStanding: contract.maxStanding,
      repCareerLabel: contract.repCareerLabel ?? null,
      repScopeKey: contract.repScopeKey ?? null,
      repPoints: contract.repPoints ?? 0,
      repEffects: contract.repEffects ?? [],
      prereqMissions: contract.prereqMissions ?? [],
      locality: contract.locality ?? null,
      frequency: contract.frequency ?? null,
      rewardSplit: rewardSplitForContract(contract.id),
      notForRelease: contract.notForRelease === true,
      eventId: contract.eventId ?? null,
      guildHall: contract.guildHall === true,
      guildHallGuild: contract.guildHallGuild ?? null,
      poolKeys,
      minPoolChance,
      hasPartialPoolRoll: minPoolChance < 1,
      blueprints,
    })
  }

  return entries.sort((a, b) => a.title.localeCompare(b.title))
}

export const contractMissionBrowseCatalog = buildContractBrowseCatalog()

export function getContractMissionBrowseCatalog(): ContractMissionBrowseEntry[] {
  return contractMissionBrowseCatalog
}

export function findBrowseMissionEntry(
  missionLabel: string,
  options?: {
    contractId?: string | null
    system?: string | null
    faction?: string | null
    region?: string | null
    poolKey?: string | null
    debugName?: string | null
    localityKey?: string | null
  }
): ContractMissionBrowseEntry | null {
  const catalog = getContractMissionBrowseCatalog()
  const trimmed = missionLabel.trim()
  if (!trimmed) return null

  if (options?.contractId) {
    const byId = catalog.find((entry) => entry.id === options.contractId)
    if (byId) return byId
  }

  // Prefer exact contract debugName when the reward row carries it.
  if (options?.debugName) {
    const byDebug = catalog.find(
      (entry) => entry.debugName?.toLowerCase() === options.debugName!.toLowerCase()
    )
    if (byDebug) return byDebug
  }

  let matches = catalog.filter((entry) => entry.mission === trimmed)

  if (matches.length === 0 && options?.faction) {
    const title = trimmed.startsWith(`${options.faction}: `)
      ? trimmed.slice(options.faction.length + 2).trim()
      : trimmed
    matches = catalog.filter(
      (entry) => entry.faction === options.faction && entry.title === title
    )
  }

  if (matches.length === 0) {
    const colon = trimmed.indexOf(':')
    if (colon > 0) {
      const faction = trimmed.slice(0, colon).trim()
      const title = trimmed.slice(colon + 1).trim()
      matches = catalog.filter((entry) => entry.faction === faction && entry.title === title)
    }
  }

  if (matches.length === 0) {
    matches = catalog.filter((entry) => entry.title === trimmed)
  }

  if (options?.system && matches.length > 1) {
    const bySystem = matches.filter(
      (entry) => entry.system?.toLowerCase() === options.system!.toLowerCase()
    )
    if (bySystem.length > 0) matches = bySystem
  }

  if (options?.region && matches.length > 1) {
    const want = options.region.toUpperCase()
    const byRegion = matches.filter((entry) => (entry.region || '').toUpperCase() === want)
    if (byRegion.length > 0) matches = byRegion
  }

  if (options?.poolKey && matches.length > 1) {
    const want = options.poolKey.toLowerCase()
    const byPool = matches.filter((entry) =>
      entry.poolKeys.some((key) => key.toLowerCase() === want)
    )
    if (byPool.length > 0) matches = byPool
  }

  if (options?.localityKey && matches.length > 1) {
    const want = options.localityKey.toLowerCase()
    const byLocality = matches.filter(
      (entry) => (entry.locality?.key || '').toLowerCase() === want
    )
    if (byLocality.length > 0) matches = byLocality
  }

  return matches[0] ?? null
}
