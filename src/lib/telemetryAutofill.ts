import type { NavPoint } from './navSystems'
import { locationPath, type CommandTentFrame } from './commandTent'

function nameKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

/**
 * The quantum point that matches where the game says the player is.
 * Walks from the most specific place (Lorville) up to the planet or moon (Hurston).
 * Open space with only a system name has no start point.
 */
export function navStartFromFrame(frame: CommandTentFrame | null, points: readonly NavPoint[]): string | null {
  const path = locationPath(frame)
  if (path.length === 0) return null
  const systemKey = nameKey(path[0].replace(/\s*system$/i, ''))
  const inSystem = points.filter((point) => nameKey(point.system) === systemKey)
  const pool = inSystem.length > 0 ? inSystem : points
  for (let i = path.length - 1; i >= 0; i--) {
    const key = nameKey(path[i])
    if (!key) continue
    const hit = pool.find((point) => nameKey(point.name) === key || point.aliases.some((alias) => nameKey(alias) === key))
    if (hit) return hit.id
  }
  return null
}

export function auecFromFrame(frame: CommandTentFrame | null): number | null {
  const value = frame?.wallet?.auec
  if (value == null || !Number.isFinite(value) || value < 0) return null
  return Math.floor(value)
}
