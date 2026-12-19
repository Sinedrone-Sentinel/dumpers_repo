/**
 * Top rank of each reputation ladder, read from the scope files' ordered standingMap.
 * A standing is the top rank only when it is the last entry of every scope that lists it,
 * so a contract maxStanding there never closes the contract.
 */
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'

/** `standings/<ladder>/<file>.json`, lowercased — the shared key for any standing ref or path. */
export function standingFileKey(standingPath) {
  const match = String(standingPath || '').replace(/\\/g, '/').toLowerCase().match(/standings\/[^/]+\/[^/]+\.json$/)
  return match ? match[0] : null
}

function walkJson(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walkJson(full, out)
    else if (entry.name.endsWith('.json')) out.push(full)
  }
  return out
}

/** @returns {Set<string>} standingFileKey values that top every ladder they sit on */
export function loadTopRankStandingKeys(extractedRoot) {
  const scopesDir = join(extractedRoot, 'libs/foundry/records/reputation/scopes')
  const top = new Set()
  if (!existsSync(scopesDir)) return top

  const notTop = new Set()
  for (const file of walkJson(scopesDir)) {
    let standings
    try {
      standings = JSON.parse(readFileSync(file, 'utf-8'))?._RecordValue_?.standingMap?.standings
    } catch {
      continue
    }
    if (!Array.isArray(standings) || standings.length === 0) continue
    const keys = standings.map(standingFileKey).filter(Boolean)
    keys.forEach((key, index) => (index === keys.length - 1 ? top : notTop).add(key))
  }
  for (const key of notTop) top.delete(key)
  return top
}
