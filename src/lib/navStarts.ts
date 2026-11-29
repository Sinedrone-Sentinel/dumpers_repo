import { navMap, type NavPoint } from './navSystems'

export const NAV_SYSTEM_ORDER = ['stanton', 'pyro', 'nyx']

function startPoints(): NavPoint[] {
  const order = new Map(NAV_SYSTEM_ORDER.map((id, index) => [id, index]))
  return [...navMap.points].sort((a, b) => {
    const system = (order.get(a.system) ?? 9) - (order.get(b.system) ?? 9)
    if (system !== 0) return system
    return a.name.localeCompare(b.name)
  })
}

/** Every quantum point Smart Hauler knows, Stanton first, then A-Z. */
export const NAV_STARTS = startPoints()
