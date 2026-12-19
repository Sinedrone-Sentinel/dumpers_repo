/**
 * Compare each blueprint contract's parsed rank gate with the contract generator files.
 * minStanding is the rank the contract needs; maxStanding is the last rank that still
 * sees it. topRank must be set exactly when maxStanding tops every scope ladder it sits on.
 */
import { existsSync, readdirSync, readFileSync } from 'fs'
import { dirname, join, resolve } from 'path'

import { loadTopRankStandingKeys, standingFileKey } from './reputationTopRanks.mjs'

function walkJson(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walkJson(full, out)
    else if (entry.name.endsWith('.json')) out.push(full)
  }
  return out
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf-8'))
  } catch {
    return null
  }
}

function resolveRecordRef(extractedRoot, fromFile, ref) {
  if (typeof ref !== 'string' || !ref) return null
  const rel = ref.replace(/^file:\/\//, '')
  const idx = rel.indexOf('libs/foundry/records/')
  return idx >= 0 ? join(extractedRoot, rel.slice(idx)) : resolve(dirname(fromFile), rel)
}

function standingRefs(contract) {
  if (contract.minStanding || contract.maxStanding) {
    return { min: contract.minStanding, max: contract.maxStanding }
  }
  for (const prereq of contract.additionalPrerequisites ?? []) {
    if (prereq?.minStanding || prereq?.maxStanding) {
      return { min: prereq.minStanding, max: prereq.maxStanding }
    }
  }
  return { min: null, max: null }
}

/**
 * @param {string} extractedRoot absolute path to extracted-data/
 * @param {Array<object>} contracts parsed contracts from game-blueprint-missions.json
 * @returns {{ checked: number, issues: string[] } | null} null when game files are absent
 */
export function auditContractStandings(extractedRoot, contracts) {
  const generatorDir = join(extractedRoot, 'libs/foundry/records/contracts/contractgenerator')
  if (!existsSync(generatorDir)) return null

  const parsedByDebug = new Map()
  for (const contract of contracts) {
    if (!contract.debugName) continue
    if (!parsedByDebug.has(contract.debugName)) parsedByDebug.set(contract.debugName, [])
    parsedByDebug.get(contract.debugName).push(contract)
  }

  const standingCache = new Map()
  const readStanding = (file) => {
    if (!file) return null
    if (!standingCache.has(file)) standingCache.set(file, readJson(file)?._RecordValue_ ?? null)
    return standingCache.get(file)
  }
  const topRankKeys = loadTopRankStandingKeys(extractedRoot)
  const isTopRank = (file) => topRankKeys.has(standingFileKey(file))

  const issues = []
  let checked = 0
  for (const file of walkJson(generatorDir)) {
    const generators = readJson(file)?._RecordValue_?.generators ?? []
    for (const generator of generators) {
      for (const contract of generator.contracts ?? []) {
        const results = contract.contractResults?.contractResults ?? []
        if (!results.some((r) => r?._Type_ === 'BlueprintRewards')) continue
        const rows = parsedByDebug.get(contract.debugName)
        if (!rows) continue
        checked++

        const refs = standingRefs(contract)
        const minFile = resolveRecordRef(extractedRoot, file, refs.min)
        const maxFile = resolveRecordRef(extractedRoot, file, refs.max)
        const gameMin = readStanding(minFile)?.minReputation ?? null
        const gameMax = readStanding(maxFile)?.minReputation ?? null
        const gameTop = maxFile ? isTopRank(maxFile) : false

        for (const row of rows) {
          const parsedMin = row.minStanding?.minReputation ?? null
          const parsedMax = row.maxStanding?.minReputation ?? null
          if (parsedMin !== gameMin || parsedMax !== gameMax) {
            issues.push(
              `Rank gate mismatch ${contract.debugName}: parsed ${parsedMin}–${parsedMax}, game files ${gameMin}–${gameMax}`
            )
          } else if (row.maxStanding && Boolean(row.maxStanding.topRank) !== gameTop) {
            issues.push(
              `Top-rank flag wrong ${contract.debugName}: parsed ${Boolean(row.maxStanding.topRank)}, game files ${gameTop}`
            )
          }
        }
      }
    }
  }
  return { checked, issues }
}
