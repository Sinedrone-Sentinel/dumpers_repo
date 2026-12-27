/**
 * Reprice open WTB and WTS listings to the current DFP bundle.
 *
 * Default is a dry run. Pass --apply to write the corrected prices.
 * Only pending listings with no assignee are updated. Accepted deals keep
 * the price both sides already agreed to.
 *
 *   node scripts/reprice-open-listings.mjs
 *   node scripts/reprice-open-listings.mjs --apply
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const apply = process.argv.includes('--apply')

function loadEnvFile() {
  const envPath = path.join(root, '.env')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#') || !line.includes('=')) continue
    const i = line.indexOf('=')
    const key = line.slice(0, i).trim()
    const value = line.slice(i + 1).trim()
    if (key && process.env[key] == null) process.env[key] = value
  }
}

loadEnvFile()

const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
if (!supabaseUrl || !serviceKey) {
  console.error('reprice-open-listings: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
  process.exit(1)
}

const engine = await import(pathToFileURL(path.join(root, 'public/dfp-engine.js')).href)
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'src/data/game-blueprints.json'), 'utf8'))
const qualityBands = JSON.parse(fs.readFileSync(path.join(root, 'src/data/game-quality-bands.json'), 'utf8'))
const commodityBases = JSON.parse(fs.readFileSync(path.join(root, 'src/data/dfp-commodity-bases.json'), 'utf8'))
const dfpVersion = JSON.parse(fs.readFileSync(path.join(root, 'public/dfp-version.json'), 'utf8'))

const blueprintsByKey = new Map()
for (const bp of catalog.blueprints ?? []) {
  if (bp.internalName) blueprintsByKey.set(bp.internalName, bp)
  if (bp.id) blueprintsByKey.set(bp.id, bp)
  if (bp.file) blueprintsByKey.set(bp.file, bp)
}

const displayNameByInternal = new Map()
for (const entry of Object.values(commodityBases.resources ?? {})) {
  if (entry?.internalName && entry?.displayName) displayNameByInternal.set(entry.internalName, entry.displayName)
}

const RESOURCE_ALIASES = {
  quantanium: 'quantainium',
  aluminium: 'aluminum',
  pressurizedice: 'rawice',
  yormandieye: 'beryl',
  yormanditongue: 'beryl',
  sileron: 'stileron',
}

function normalizeResourceName(name) {
  if (!name) return ''
  return String(name)
    .toLowerCase()
    .replace(/\s*\(.*?\)\s*/g, '')
    .replace(/^raw\s+/i, '')
    .replace(/\s+/g, '')
    .replace(/_/g, '')
    .trim()
}

function bandsForResource(resourceName) {
  const normalized = normalizeResourceName(resourceName)
  const aliased = RESOURCE_ALIASES[normalized] || normalized
  const variations = [aliased, aliased.replace('ore', ''), aliased.replace('raw', ''), `raw${aliased}`]
  const key = variations.find((candidate) => qualityBands.bandThresholds?.[candidate])
  return key ? qualityBands.bandThresholds[key] : undefined
}

function engineResourceName(resourceKey, label) {
  return displayNameByInternal.get(resourceKey) || String(label || '').trim() || resourceKey
}

function slotParts(slotQualities, slotCount, fallbackQuality) {
  const parts = []
  for (let i = 0; i < slotCount; i++) {
    const raw = slotQualities?.[i] ?? slotQualities?.[String(i)]
    const quality = Number(raw)
    parts.push({ slotIndex: i, quality: Number.isFinite(quality) ? quality : fallbackQuality })
  }
  return parts
}

async function rest(pathname, init = {}) {
  const res = await fetch(`${supabaseUrl}/rest/v1/${pathname}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })
  const text = await res.text()
  const body = text ? JSON.parse(text) : null
  if (!res.ok) {
    throw new Error(`${init.method || 'GET'} ${pathname} failed: ${res.status} ${text}`)
  }
  return body
}

function priceBlueprintLine(line) {
  const bp = blueprintsByKey.get(line.blueprint_id)
  if (!bp) return { error: `blueprint ${line.blueprint_id} is not in the catalog` }
  const qty = Math.max(1, Number(line.quantity) || 1)
  const ammo = engine.isAmmoBlueprint(bp)
  const result = ammo
    ? engine.calculateBlueprintDfp(bp, { bandThresholdsForResource: bandsForResource })
    : engine.calculateBlueprintDfp(bp, {
        parts: slotParts(line.slot_qualities, (bp.slots ?? []).length, Number(line.min_quality) || 500),
        craftQuantity: qty,
        bandThresholdsForResource: bandsForResource,
      })
  const lineDfp = Math.round(Number(result.total) || 0)
  return {
    unit_dfp_auec: Math.round(lineDfp / qty),
    line_dfp_auec: lineDfp,
  }
}

function priceResourceLine(line) {
  const qty = Number(line.quantity_scu)
  const engineName = engineResourceName(line.resource_key, line.resource_label)
  const bands = bandsForResource(line.resource_label) || bandsForResource(line.resource_key)
  const lineDfp = Math.round(
    engine.calculateMaterialDfpPrice(engineName, Number(line.min_quality), qty, bands) || 0,
  )
  return {
    unit_dfp_auec: qty > 0 ? Math.round(lineDfp / qty) : lineDfp,
    line_dfp_auec: lineDfp,
  }
}

const orders = await rest(
  'custom_orders?status=eq.pending&assignee_id=is.null&source_listing_id=is.null&select=id,listing_type,title,total_dfp_auec',
)
const orderIds = orders.map((order) => order.id)
const blueprintLines = orderIds.length
  ? await rest(`custom_order_blueprints?order_id=in.(${orderIds.join(',')})&select=id,order_id,blueprint_id,blueprint_title,min_quality,quantity,unit_dfp_auec,line_dfp_auec,slot_qualities`)
  : []
const resourceLines = orderIds.length
  ? await rest(`custom_order_resource_lines?order_id=in.(${orderIds.join(',')})&select=id,order_id,resource_key,resource_label,min_quality,quantity_scu,unit_dfp_auec,line_dfp_auec`)
  : []

const bpByOrder = new Map()
const resByOrder = new Map()
for (const line of blueprintLines) {
  const list = bpByOrder.get(line.order_id) ?? []
  list.push(line)
  bpByOrder.set(line.order_id, list)
}
for (const line of resourceLines) {
  const list = resByOrder.get(line.order_id) ?? []
  list.push(line)
  resByOrder.set(line.order_id, list)
}

const changes = []
const errors = []

for (const order of orders) {
  let nextTotal = 0
  const lineChanges = []
  for (const line of bpByOrder.get(order.id) ?? []) {
    const priced = priceBlueprintLine(line)
    if (priced.error) {
      errors.push(`${order.listing_type} ${order.id}: ${priced.error}`)
      nextTotal += Number(line.line_dfp_auec) || 0
      continue
    }
    nextTotal += priced.line_dfp_auec
    if (
      priced.line_dfp_auec !== Number(line.line_dfp_auec) ||
      priced.unit_dfp_auec !== Number(line.unit_dfp_auec)
    ) {
      lineChanges.push({
        kind: 'blueprint',
        id: line.id,
        label: line.blueprint_title || line.blueprint_id,
        from: Number(line.line_dfp_auec),
        to: priced.line_dfp_auec,
        unit: priced.unit_dfp_auec,
      })
    }
  }
  for (const line of resByOrder.get(order.id) ?? []) {
    const priced = priceResourceLine(line)
    nextTotal += priced.line_dfp_auec
    if (
      priced.line_dfp_auec !== Number(line.line_dfp_auec) ||
      priced.unit_dfp_auec !== Number(line.unit_dfp_auec)
    ) {
      lineChanges.push({
        kind: 'resource',
        id: line.id,
        label: `${line.resource_label} Q${line.min_quality}`,
        from: Number(line.line_dfp_auec),
        to: priced.line_dfp_auec,
        unit: priced.unit_dfp_auec,
      })
    }
  }
  if (lineChanges.length || nextTotal !== Number(order.total_dfp_auec)) {
    changes.push({
      id: order.id,
      listingType: order.listing_type,
      from: Number(order.total_dfp_auec),
      to: nextTotal,
      lines: lineChanges,
    })
  }
}

console.log(`DFP ${dfpVersion.version}: ${orders.length} open listing(s), ${changes.length} need a price update`)
for (const change of changes) {
  console.log(`${change.listingType.toUpperCase()} ${change.id}: ${change.from} -> ${change.to}`)
  for (const line of change.lines) {
    console.log(`  ${line.label}: ${line.from} -> ${line.to}`)
  }
}
for (const error of errors) console.error(error)

if (!apply) {
  console.log('Dry run only. Re-run with --apply to write these prices.')
  process.exit(errors.length ? 1 : 0)
}

if (errors.length) {
  console.error('Refusing to apply while a listing line could not be priced.')
  process.exit(1)
}

for (const change of changes) {
  for (const line of change.lines) {
    const table = line.kind === 'blueprint' ? 'custom_order_blueprints' : 'custom_order_resource_lines'
    await rest(`${table}?id=eq.${line.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        unit_dfp_auec: line.unit,
        line_dfp_auec: line.to,
      }),
    })
  }
  await rest(`custom_orders?id=eq.${change.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      total_dfp_auec: change.to,
      updated_at: new Date().toISOString(),
    }),
  })
}

console.log(`Updated ${changes.length} open listing(s).`)
