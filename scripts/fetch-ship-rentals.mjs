/**
 * Bake UEX ship rental prices for the Ship Rentals page.
 *
 * Rental counters and their prices are set by the game servers, not the game files.
 * The browser never calls UEX. Re-run every patch, after parse, with `npm run fetch-ship-rentals`.
 *
 * Output: src/data/ship-rentals.json grouped by system, then rental shop, then ship.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { matchShopRow } from './lib/uexShopJoin.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const outPath = path.join(root, 'src/data/ship-rentals.json')
const shipDir = path.join(root, 'extracted-data/libs/foundry/records/entities/spaceships')
const groundDir = path.join(root, 'extracted-data/libs/foundry/records/entities/groundvehicles')

const UEX = 'https://api.uexcorp.space/2.0'
const SYSTEM_ORDER = ['Stanton', 'Pyro', 'Nyx']

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchUex(endpoint, attempt = 1) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), 30000)
  try {
    const res = await fetch(`${UEX}/${endpoint}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'DumpersRepo-ShipRentals' },
      signal: ac.signal,
    })
    if (res.status === 429) throw new Error('UEX rate limit')
    if (!res.ok) throw new Error(`UEX ${endpoint} failed: ${res.status}`)
    const payload = await res.json()
    return payload.data ?? payload
  } catch (err) {
    if (attempt >= 4) throw err
    await sleep(attempt * 1500)
    return fetchUex(endpoint, attempt + 1)
  } finally {
    clearTimeout(timer)
  }
}

function cleanName(value) {
  if (value == null) return null
  const text = String(value).trim()
  return text.length ? text : null
}

function walkJson(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkJson(full, acc)
    else if (entry.name.endsWith('.json')) acc.push(full)
  }
  return acc
}

function recordId(filePath) {
  try {
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return cleanName(json._RecordId_)
  } catch {
    return null
  }
}

function systemRank(name) {
  const index = SYSTEM_ORDER.indexOf(name)
  return index === -1 ? SYSTEM_ORDER.length : index
}

async function main() {
  const ships = JSON.parse(fs.readFileSync(path.join(root, 'src/data/game-ships.json'), 'utf8')).ships || []
  const shipFiles = new Map()
  for (const filePath of walkJson(shipDir)) {
    shipFiles.set(path.basename(filePath, '.json').toLowerCase(), filePath)
  }
  for (const filePath of walkJson(groundDir)) {
    shipFiles.set(path.basename(filePath, '.json').toLowerCase(), filePath)
  }

  console.log('Fetching UEX vehicles, rental counters, and rental prices...')
  const vehicleRows = await fetchUex('vehicles')
  const terminalRows = await fetchUex('terminals?type=vehicle_rent')
  const rentalRows = await fetchUex('vehicles_rentals_prices_all')

  const uexVehicles = []
  for (const row of Array.isArray(vehicleRows) ? vehicleRows : []) {
    const name = cleanName(row.name)
    const nameFull = cleanName(row.name_full) || name
    if (!nameFull) continue
    uexVehicles.push({ uexId: row.id, uuid: cleanName(row.uuid) || '', name: name || nameFull, nameFull })
  }

  const shipByUexId = new Map()
  for (const ship of ships) {
    const filePath = shipFiles.get(String(ship.id || '').toLowerCase())
    const hit = matchShopRow(uexVehicles, {
      uuid: filePath ? recordId(filePath) : '',
      displayName: ship.displayName,
    })
    if (hit && !shipByUexId.has(hit.uexId)) shipByUexId.set(hit.uexId, ship)
  }
  const uexById = new Map(uexVehicles.map((row) => [row.uexId, row]))

  const terminals = new Map()
  for (const row of Array.isArray(terminalRows) ? terminalRows : []) {
    if (row.is_available !== 1) continue
    const name = cleanName(row.name)
    const system = cleanName(row.star_system_name)
    if (!name || !system) continue
    terminals.set(row.id, { name, system })
  }

  const systems = new Map()
  let rentalCount = 0
  let unmatched = 0
  for (const row of Array.isArray(rentalRows) ? rentalRows : []) {
    const price = Math.round(Number(row.price_rent) || 0)
    const terminal = terminals.get(row.id_terminal)
    if (price <= 0 || !terminal) continue
    const ship = shipByUexId.get(row.id_vehicle)
    const fallback = uexById.get(row.id_vehicle)
    const name = ship?.displayName || fallback?.nameFull || cleanName(row.vehicle_name)
    if (!name) continue
    if (!ship) unmatched += 1

    if (!systems.has(terminal.system)) systems.set(terminal.system, new Map())
    const shops = systems.get(terminal.system)
    if (!shops.has(terminal.name)) shops.set(terminal.name, new Map())
    const shopShips = shops.get(terminal.name)
    const key = ship?.id || `uex:${row.id_vehicle}`
    if (shopShips.has(key)) continue
    shopShips.set(key, ship ? { id: ship.id, name, price } : { name, price })
    rentalCount += 1
  }

  for (const required of SYSTEM_ORDER) {
    if (!systems.get(required)?.size) {
      throw new Error(`${required} has no rental counters. The UEX pull did not land.`)
    }
  }

  const output = {
    generatedAt: new Date().toISOString().slice(0, 10),
    source: 'UEX Corp',
    sourceUrl: 'https://uexcorp.space',
    attribution: 'Powered by UEX',
    rentalCount,
    systems: [...systems.entries()]
      .sort(([a], [b]) => systemRank(a) - systemRank(b) || a.localeCompare(b))
      .map(([name, shops]) => ({
        name,
        shops: [...shops.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([shopName, shopShips]) => ({
            name: shopName,
            ships: [...shopShips.values()].sort((a, b) => a.name.localeCompare(b.name)),
          })),
      })),
  }

  fs.writeFileSync(outPath, `${JSON.stringify(output)}\n`, 'utf8')
  for (const system of output.systems) {
    console.log(`  ${system.name}: ${system.shops.length} shops`)
  }
  console.log(`Rentals: ${rentalCount} (${unmatched} named from UEX, not matched to a game ship)`)
  console.log(`Wrote ${outPath}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
