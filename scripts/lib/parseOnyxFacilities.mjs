/**
 * Unmarked ASD sites: Stanton Onyx facilities on every moon, plus Pyro I
 * Lazarus complexes. A site is included only when its star-map record is
 * hidden and has no quantum-travel data. Farro data centers and Lazarus
 * transport hubs are real destinations, so they stay off the facility list
 * and remain named places the route can quantum to.
 *
 * Stanton moons place `s2a_asd_facility_003`-style location entities.
 * global.ini names them "Onyx Facility S2A3".
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))

/** Orbital-marker radius from body radius; fitted to published OM distances (see game-caves.json). */
const OM_RADIUS_SLOPE = 1.42890170132797
const OM_RADIUS_OFFSET_M = 9248.767743583162

function walkJson(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walkJson(path, out)
    else if (name.endsWith('.json')) out.push(path)
  }
  return out
}

function starMapRecords(extractedRoot) {
  const dir = join(extractedRoot, 'libs', 'foundry', 'records', 'starmap')
  const byId = new Map()
  if (!existsSync(dir)) return byId
  for (const file of walkJson(dir, [])) {
    let record
    try {
      record = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      continue
    }
    const id = String(record?._RecordId_ ?? '').toLowerCase()
    if (id) byId.set(id, { file: file.replace(/\\/g, '/'), value: record._RecordValue_ ?? {} })
  }
  return byId
}

function localized(byKey, key) {
  const text = byKey.get(String(key ?? '').replace(/^@/, '').toLowerCase())
  return text ? text.replace(/\u00a0/g, ' ').trim() : null
}

function round1(n) {
  return Math.round(n * 10) / 10
}

function bodyFromRecord(bodyId, record, byKey, systemId, systemName, label) {
  const radiusM = Number(record?.value?.size) || 0
  const name = localized(byKey, record?.value?.name) ?? bodyId
  return {
    id: bodyId,
    name,
    label,
    systemId,
    systemName,
    navPointId: `${systemId}:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    radiusM,
    omRadiusM: Math.round(OM_RADIUS_SLOPE * radiusM + OM_RADIUS_OFFSET_M),
  }
}

function moonBody(bodyId, records, byKey) {
  const record = [...records.values()].find((row) => basename(row.file, '.json').toLowerCase() === `starmapobject.${bodyId}`)
  const label = bodyId.replace(/^stanton(\d)([a-z])$/i, (_, n, m) => `Stanton ${n}${m}`)
  return bodyFromRecord(bodyId, record, byKey, 'stanton', 'Stanton', label)
}

function readSocpakXml(socpakPath, member) {
  const result = spawnSync('python', [join(HERE, 'readSocpakXml.py'), socpakPath, member], {
    maxBuffer: 256 * 1024 * 1024,
  })
  if (result.status !== 0) return null
  return result.stdout.toString('utf8')
}

function attrs(tag) {
  const out = {}
  const re = /([\w:]+)="([^"]*)"/g
  let match
  while ((match = re.exec(tag))) out[match[1]] = match[2]
  return out
}

function pushPlace(places, seenPlaces, body, name, x, y, z) {
  const r = Math.hypot(x, y, z)
  if (!name || name === body.name || seenPlaces.has(name)) return
  if (r < body.radiusM * 0.85 || r > body.radiusM * 1.2) return
  seenPlaces.add(name)
  places.push({ bodyId: body.id, name, x: round1(x), y: round1(y), z: round1(z) })
}

/**
 * @param {'stanton' | 'pyro'} kind Stanton uses the facility entity name.
 *   Pyro takes a child only when its star-map record is hidden and has no quantum-travel data.
 */
function scanBody(xml, body, records, byKey, facilities, places, unnamed, kind) {
  let bodyHasFacility = false
  const seenPlaces = new Set()
  const seenFacilities = new Set()
  for (const match of xml.matchAll(/<Child\b[^>]*>/g)) {
    const a = attrs(match[0])
    const [x, y, z] = (a.pos ?? '').split(',').map(Number)
    if (![x, y, z].every(Number.isFinite)) continue
    if (kind === 'stanton') {
      const slot = /^s\d[a-z]_asd_facility_(\d{3})$/i.exec(a.entityName ?? '')
      if (slot) {
        if (a.class !== 'RastarLocationEntity') continue
        bodyHasFacility = true
        const key = `${body.id}_asd_delving_facility_${slot[1]}`
        const name = byKey.get(key)?.trim()
        if (!name) {
          unnamed.push(a.entityName)
          continue
        }
        facilities.push({
          id: a.entityName.toLowerCase(),
          code: name.split(/\s+/).pop(),
          name,
          bodyId: body.id,
          x: round1(x),
          y: round1(y),
          z: round1(z),
        })
        continue
      }
    }
    const record = a.starMapRecord ? records.get(String(a.starMapRecord).toLowerCase())?.value : null
    if (!record) continue
    const name = localized(byKey, record.name)
    const unmarked = record.hideInStarmap && record.quantumTravelData == null
    if (kind === 'pyro' && unmarked) {
      if (!name || name.startsWith('LOC_') || seenFacilities.has(name)) {
        if (!name) unnamed.push(a.entityName || a.starMapRecord)
        continue
      }
      seenFacilities.add(name)
      bodyHasFacility = true
      facilities.push({
        id: String(a.entityName || a.starMapRecord).toLowerCase(),
        code: name.split(/\s+/).pop(),
        name,
        bodyId: body.id,
        x: round1(x),
        y: round1(y),
        z: round1(z),
      })
      continue
    }
    if (record.hideInWorld || record.hideInStarmap) continue
    pushPlace(places, seenPlaces, body, name, x, y, z)
  }
  return bodyHasFacility
}

export function parseOnyxFacilities({ extractedRoot, localization }) {
  const stantonDir = join(extractedRoot, 'Data', 'ObjectContainers', 'PU', 'system', 'stanton')
  if (!existsSync(stantonDir)) return { facilities: [], bodies: [], places: [], unnamed: [] }
  const byKey = new Map(Object.entries(localization).map(([key, text]) => [key.toLowerCase(), text]))
  const records = starMapRecords(extractedRoot)
  const facilities = []
  const bodies = []
  const places = []
  const unnamed = []
  for (const file of readdirSync(stantonDir).filter((name) => /^stanton\d[a-z]\.socpak$/i.test(name)).sort()) {
    const bodyId = basename(file, '.socpak').toLowerCase()
    const xml = readSocpakXml(join(stantonDir, file), `${bodyId}.xml`)
    if (!xml) continue
    const body = moonBody(bodyId, records, byKey)
    if (scanBody(xml, body, records, byKey, facilities, places, unnamed, 'stanton')) bodies.push(body)
  }

  const pyroSocpak = join(extractedRoot, 'Data', 'ObjectContainers', 'PU', 'system', 'pyro', 'pyro1.socpak')
  const pyroRecord = [...records.values()].find((row) => row.file.toLowerCase().endsWith('/system/pyro/pyro1/pyro1.json'))
  if (existsSync(pyroSocpak) && pyroRecord) {
    const xml = readSocpakXml(pyroSocpak, 'pyro1.xml')
    if (xml) {
      const body = bodyFromRecord('pyro1', pyroRecord, byKey, 'pyro', 'Pyro', 'Pyro 1')
      if (scanBody(xml, body, records, byKey, facilities, places, unnamed, 'pyro')) bodies.push(body)
    }
  }

  facilities.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
  const withFacility = new Set(bodies.map((body) => body.id))
  return { facilities, bodies, places: places.filter((place) => withFacility.has(place.bodyId)), unnamed }
}

/** Writes facilities plus each body's size and marked places (bodies with no caves have none elsewhere). */
export function writeOnyxFacilities({ extractedRoot, localization, outFile }) {
  const { facilities, bodies, places, unnamed } = parseOnyxFacilities({ extractedRoot, localization })
  if (facilities.length) {
    writeFileSync(
      outFile,
      `${JSON.stringify({ generatedAt: new Date().toISOString(), bodies, places, facilities }, null, 2)}\n`,
      'utf8'
    )
  }
  return { count: facilities.length, places, unnamed }
}
