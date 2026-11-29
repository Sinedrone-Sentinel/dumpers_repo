import data from '../data/ship-rentals.json'

export interface RentalShip {
  id?: string
  name: string
  price: number
}

export interface RentalShop {
  name: string
  ships: RentalShip[]
}

export interface RentalSystem {
  name: string
  shops: RentalShop[]
}

const index = data as { attribution?: string; systems?: RentalSystem[] }

export const RENTAL_SYSTEMS: RentalSystem[] = index.systems ?? []
export const RENTAL_ATTRIBUTION = index.attribution || 'Powered by UEX'

/** Systems and shops that still have a ship matching the query. An empty query returns everything. */
export function filterRentals(systems: RentalSystem[], query: string): RentalSystem[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return systems
  const out: RentalSystem[] = []
  for (const system of systems) {
    const shops: RentalShop[] = []
    for (const shop of system.shops) {
      const ships = shop.ships.filter((ship) => ship.name.toLowerCase().includes(needle))
      if (ships.length) shops.push({ ...shop, ships })
    }
    if (shops.length) out.push({ ...system, shops })
  }
  return out
}
