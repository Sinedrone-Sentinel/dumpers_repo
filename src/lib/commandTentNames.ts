import { getShipItem } from './shipItemCatalog'
import { SHIPS } from './shipShopData'

const shipByKey = new Map<string, string>()
for (const ship of SHIPS) {
  shipByKey.set(ship.id.toLowerCase(), ship.displayName)
  shipByKey.set(ship.displayName.toLowerCase(), ship.displayName)
}

function humanize(token: string): string {
  return token
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

/** Telemetry adds a spawn number after the class, such as HRST_LaserRepeater_S3_1008314882746. */
function classKey(raw: string): string {
  return raw.trim().replace(/_\d{6,}$/, '')
}

function looksInternal(name: string): boolean {
  return /_/.test(name) && !/\s/.test(name)
}

export function shipDisplayName(name: string | undefined, className: string | undefined): string {
  const raw = (name ?? '').trim()
  const cls = classKey(className ?? '')
  if (cls) {
    const hit = shipByKey.get(cls.toLowerCase())
    if (hit) return hit
  }
  if (raw && !looksInternal(raw)) return raw
  if (raw) {
    const hit = shipByKey.get(classKey(raw).toLowerCase())
    if (hit) return hit
    return humanize(classKey(raw))
  }
  return cls ? humanize(cls) : ''
}

export function itemDisplayName(raw: string | undefined): string {
  const name = (raw ?? '').trim()
  if (!name) return ''
  if (!looksInternal(name)) return name
  const key = classKey(name)
  const item = getShipItem(key)
  if (item?.displayName) return item.displayName
  return humanize(key)
}
