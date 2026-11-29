/**
 * ASD Onyx facilities: unmarked delving sites on every Stanton moon. Each moon
 * container places `s2a_asd_facility_003`-style location entities with a
 * body-local position in metres; global.ini names them "Onyx Facility S2A3".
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
  const dir = join(extractedRoot, 'libs', 'foundry', 'records', 'starmap', 'pu', 'system', 'stanton')
  const byId = new Map()
  if (!existsSync(dir)) return byId
  for (const file of walkJson(dir, [])) {
    const record = JSON.parse(readFileSync(file, 'utf8'))
    if (record?._RecordId_) byId.set(record._RecordId_, { file, value: record._RecordValue_ ?? {} })
  }
  return byId
}

function localized(byKey, key) {
  const text = byKey.get(String(key ?? '').replace(/^@/, '').toLowerCase())
  return text ? text.replace(/\u00a0/g, ' ').trim() : null
}

function moonBody(bodyId, records, byKey) {
  const record = [...records.values()].find((row) => basename(row.file, '.json').toLowerCase() === `starmapobject.${bodyId}`)
  const radiusM = Number(record?.value?.size) || 0
  const name = localized(byKey, record?.value?.name) ?? bodyId
  const label = bodyId.replace(/^stanton(\d)([a-z])$/i, (_, n, m) => `Stanton ${n}${m}`)
  return {
    id: bodyId,
    name,
    label,
    systemId: 'stanton',
    systemName: 'Stanton',
    navPointId: `stanton:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    radiusM,
    omRadiusM: Math.round(OM_RADIUS_SLOPE * radiusM + OM_RADIUS_OFFSET_M),
  }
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

export function parseOnyxFacilities({ extractedRoot, localization }) {
  const dir = join(extractedRoot, 'Data', 'ObjectContainers', 'PU', 'system', 'stanton')
  if (!existsSync(dir)) return { facilities: [], bodies: [], places: [], unnamed: [] }
  const byKey = new Map(Object.entries(localization).map(([key, text]) => [key.toLowerCase(), text]))
  const records = starMapRecords(extractedRoot)
  const facilities = []
  const bodies = []
  const places = []
  const unnamed = []
  for (const file of readdirSync(dir).filter((name) => /^stanton\d[a-z]\.socpak$/i.test(name)).sort()) {
    const bodyId = basename(file, '.socpak').toLowerCase()
    const xml = readSocpakXml(join(dir, file), `${bodyId}.xml`)
    if (!xml) continue
    const body = moonBody(bodyId, records, byKey)
    let bodyHasFacility = false
    const seenPlaces = new Set()
    for (const match of xml.matchAll(/<Child\b[^>]*>/g)) {
      const a = attrs(match[0])
      const [x, y, z] = (a.pos ?? '').split(',').map(Number)
      if (![x, y, z].every(Number.isFinite)) continue
      const slot = /^s\d[a-z]_asd_facility_(\d{3})$/i.exec(a.entityName ?? '')
      if (!slot) {
        const record = a.starMapRecord ? records.get(a.starMapRecord)?.value : null
        if (!record || record.hideInWorld || record.hideInStarmap) continue
        const name = localized(byKey, record.name)
        const r = Math.hypot(x, y, z)
        if (!name || name === body.name || seenPlaces.has(name)) continue
        if (r < body.radiusM * 0.85 || r > body.radiusM * 1.2) continue
        seenPlaces.add(name)
        places.push({ bodyId, name, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10 })
        continue
      }
      if (a.class !== 'RastarLocationEntity') continue
      bodyHasFacility = true
      const key = `${bodyId}_asd_delving_facility_${slot[1]}`
      const name = byKey.get(key)?.trim()
      if (!name) {
        unnamed.push(a.entityName)
        continue
      }
      const code = name.split(/\s+/).pop()
      facilities.push({
        id: a.entityName.toLowerCase(),
        code,
        name,
        bodyId,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        z: Math.round(z * 10) / 10,
      })
    }
    if (bodyHasFacility) bodies.push(body)
  }
  facilities.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
  const withFacility = new Set(bodies.map((body) => body.id))
  return { facilities, bodies, places: places.filter((place) => withFacility.has(place.bodyId)), unnamed }
}

/** Writes facilities plus each moon's body size and marked places (moons with no caves have none elsewhere). */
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
