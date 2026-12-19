/**
 * Vehicle catalog for Fuzy's Ship Shop.
 * Player ships and ground vehicles only: AI, unmanned, and template variants are skipped.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { extractShipItemStats, weaponBurstDps } from './shipItemStats.mjs'
import { applyShipPartRules, hullTokensForShip, makerCodesFor } from './shipPartRules.mjs'

// Trailing `_gs` alone is the player ship for some hulls (Andromeda, Aquila, Hammerhead).
// Still skip `_gs_…` AI/PU/template variants via the `gs_` token below.
const SKIP_SHIP = /(?:^|_)(?:pu(?:_|$)|ai(?:_|$)|unmanned|template|display|showdown|gamemaster|fleetweek|tutorial|hijacked|teach|boarded|nointerior|swarm|defendship|collector|lowpoly|invictus|restoration|ninetails|temp(?:_|$)|test(?:_|$)|gs_|ea(?:_|$)|exec(?:_|$)|plat(?:_|$)|bis\d|eaobjective|derelict|indestructible|prison|nocrimesagainst|raceannouncer|survey)/i

const INDEX_DIRS = [
  'entities/scitem/ships/weapons',
  'entities/scitem/ships/weapons/missiles',
  'entities/scitem/ships/cooler',
  'entities/scitem/ships/powerplant',
  'entities/scitem/ships/shieldgenerator',
  'entities/scitem/ships/quantumdrive',
  'entities/scitem/ships/radar',
  'entities/scitem/ships/armor',
  'entities/scitem/ships/weapon_mounts',
  'entities/scitem/ships/missile_racks',
  'entities/scitem/ships/bombcompartments',
  'entities/scitem/ships/controller',
  'entities/scitem/ships/countermeasures',
  'entities/scitem/ships/lifesupport',
  'entities/scitem/ships/quantumenforcementdevice',
  'entities/scitem/ships/module',
  'entities/scitem/vehicles/module',
  'entities/scitem/ships/cargogrid',
  'entities/scitem/vehicles/cargogrid',
  'entities/scitem/doors',
  'entities/scitem/ships/utility/salvage/salvagehead',
  'entities/scitem/ships/utility/mining/miningpods',
]

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

function walkFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(path, acc)
    else if (entry.name.endsWith('.json')) acc.push(path)
  }
  return acc
}

function usableName(name) {
  const text = String(name || '').trim()
  if (!text || text.startsWith('@') || text.startsWith('<=')) return false
  if (/placeholder/i.test(text)) return false
  return true
}

function bombRackFallbackName(entityClass) {
  const id = entityClass.toLowerCase()
  if (id.includes('spirit_a1')) return 'A1 Spirit Bomb Rack'
  if (id.includes('starl_left')) return 'Starlancer Left Bomb Rack'
  if (id.includes('starl_right')) return 'Starlancer Right Bomb Rack'
  return humanizeEntity(entityClass.replace(/^bmbrck_/, 'bomb_rack_'))
}

function humanizeEntity(entityClass) {
  return String(entityClass || '')
    .replace(/_scitem$/i, '')
    .split('_')
    .filter((word) => word && !/^\d+$/.test(word))
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function weaponClassFromName(entityClass, displayName) {
  const text = `${entityClass} ${displayName}`.toLowerCase()
  if (text.includes('scatter')) return 'Scattergun'
  if (text.includes('gatling')) return 'Gatling'
  if (text.includes('repeater')) return 'Repeater'
  if (text.includes('cannon')) return 'Cannon'
  if (text.includes('distortion')) return 'Distortion'
  return 'Gun'
}

function damageTypeFromStats(stats) {
  const physical = stats.Weapon_Damage_Physical || 0
  const energy = stats.Weapon_Damage_Energy || 0
  const distortion = stats.Weapon_Damage_Distortion || 0
  const ranked = [
    ['Physical', physical],
    ['Energy', energy],
    ['Distortion', distortion],
  ].sort((a, b) => b[1] - a[1])
  return ranked[0][1] > 0 ? ranked[0][0] : null
}

function resolveName(key, localization) {
  if (!key || typeof key !== 'string') return null
  if (!key.startsWith('@')) return key
  const lookup = key.slice(1)
  const value = localization[lookup] || localization[lookup.toLowerCase()]
  if (!value || value.startsWith('@')) return null
  return value.replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim() || null
}

function isPlayerShipFile(fileName) {
  const base = fileName.replace(/\.json$/i, '')
  if (base === 'spaceship_template') return false
  if (/^(probe_|orbital_sentry)/i.test(base)) return false
  return !SKIP_SHIP.test(base)
}

function sizeFromName(name) {
  const match = String(name || '').match(/_s0*(\d+)(?:_|$)/i)
  return match ? Number(match[1]) : null
}

/** An empty loadout entry still names its class, as in hardpoint_class_4_nose. */
function sizeFromClass(name) {
  const match = String(name || '').match(/class_(\d+)/i)
  return match ? Number(match[1]) : null
}

/** XML port types for a slot that has no item fitted. */
function kindFromPortDef(def) {
  if (!def?.accepts?.length) return null
  const types = def.accepts.map((entry) => String(entry.type || '').toLowerCase())
  const has = (name) => types.includes(name)
  if (has('missilelauncher') || has('bomblauncher')) return { section: 'missiles', kind: 'missileRack' }
  if (has('torpedo') && !has('missilelauncher')) return { section: 'missiles', kind: 'torpedo' }
  if (has('turret') && !has('weapongun')) {
    const tags = `${def.portTags || ''} ${def.requiredTags || ''}`
    if (/\bpdc\b/i.test(tags)) return { section: 'weapons', kind: 'turret' }
    return { section: 'weapons', kind: 'weaponMount' }
  }
  if (has('turret')) return { section: 'weapons', kind: 'weaponMount' }
  if (has('weaponmining')) return { section: 'utility', kind: 'weapon' }
  if (has('tractorbeam')) return { section: 'utility', kind: 'tractor' }
  if (has('salvagehead')) return { section: 'utility', kind: 'weapon' }
  if (has('toolarm') && /salvage|mining/i.test(`${def.portTags || ''} ${def.requiredTags || ''} ${def.name || ''}`)) {
    return { section: 'utility', kind: 'weaponMount' }
  }
  if (has('weapongun')) return { section: 'weapons', kind: 'weapon' }
  if (has('emp')) return { section: 'emp', kind: 'emp' }
  if (has('module')) return { section: 'modules', kind: 'module' }
  if (has('shield')) return { section: 'defense', kind: 'shield' }
  if (has('cooler')) return { section: 'systems', kind: 'cooler' }
  if (has('powerplant')) return { section: 'systems', kind: 'power' }
  if (has('quantumdrive')) return { section: 'systems', kind: 'quantum' }
  if (has('radar')) return { section: 'systems', kind: 'radar' }
  if (has('lifesupport')) return { section: 'systems', kind: 'life' }
  if (has('armor') || has('armour')) return { section: 'defense', kind: 'armor' }
  if (has('flightcontroller')) return { section: 'systems', kind: 'flight' }
  return null
}

function entityKeyFromEntry(entry) {
  if (entry?.entityClassName) return entry.entityClassName
  const ref = entry?.entityClassReference
  if (typeof ref === 'string') {
    const match = ref.match(/([^/\\]+)\.json$/i)
    return match ? match[1] : ''
  }
  return ''
}

function refPath(ref, fromFile, extractedRoot) {
  if (!ref || typeof ref !== 'string' || !ref.startsWith('file://')) return null
  const rel = ref.replace(/^file:\/\/\.?\/?/i, '')
  const candidate = join(fromFile, '..', rel)
  if (existsSync(candidate)) return candidate
  const libs = ref.toLowerCase().indexOf('libs/foundry/records/')
  if (libs >= 0) {
    const tail = ref.slice(libs)
    const rooted = join(extractedRoot, tail)
    if (existsSync(rooted)) return rooted
  }
  return null
}

function walkEntries(node, parentPath, out) {
  if (!node || typeof node !== 'object') return
  const list = Array.isArray(node.entries) ? node.entries : null
  if (!list) return
  for (const entry of list) {
    if (entry?._Type_ !== 'SItemPortLoadoutEntryParams') continue
    const name = entry.itemPortName || 'port'
    const path = parentPath ? `${parentPath}/${name}` : name
    out.push({ path, name, entry })
    if (entry.loadout && typeof entry.loadout === 'object') walkEntries(entry.loadout, path, out)
  }
}

function firstComponent(json, type) {
  return (json?._RecordValue_?.Components || []).find((comp) => comp?._Type_ === type) || null
}

function attachDef(json) {
  return firstComponent(json, 'SAttachableComponentParams')?.AttachDef || null
}

function kindForItem(filePath, entityKey) {
  const id = `${filePath} ${entityKey}`.toLowerCase().replace(/\\/g, '/')
  if (id.includes('/missiles/') || /(?:^|_)misl_|gmisl_/.test(entityKey.toLowerCase())) return 'missile'
  if (id.includes('/weapon_mounts/') || /mount_gimbal|mount_fixed/.test(id)) return 'weaponMount'
  if (id.includes('/shieldgenerator/')) return 'shield'
  if (id.includes('/cooler/')) return 'cooler'
  if (id.includes('/powerplant/')) return 'power'
  if (id.includes('/quantumdrive/')) return 'quantum'
  if (id.includes('/radar/')) return 'radar'
  if (id.includes('/armor/')) return 'armor'
  if (id.includes('/controller/') && id.includes('flight')) return 'flight'
  if (id.includes('/lifesupport/')) return 'life'
  if (id.includes('/quantumenforcementdevice/') || /(?:^|_)(?:qed|qdmp)_/.test(entityKey.toLowerCase())) return 'qed'
  if (/tractorbeam/.test(entityKey.toLowerCase())) return 'tractor'
  if (id.includes('/salvagehead/')) return 'weapon'
  if (id.includes('/miningpods/') || /cargo_(?:ship|groundvehicle)mining_pod/.test(entityKey.toLowerCase())) return 'miningBag'
  if (id.includes('/weapons/emp/') || /(?:^|_)emp_device/.test(entityKey.toLowerCase())) return 'emp'
  if (id.includes('/ships/module/') || id.includes('/vehicles/module/')) return 'module'
  if (id.includes('/weapons/') && !id.includes('/missiles/')) return 'weapon'
  if (id.includes('/bombcompartments/') || /(?:^|_)bmbrck_/.test(entityKey.toLowerCase())) return 'missileRack'
  if (/mrck_|missilerack/.test(id)) return 'missileRack'
  if (id.includes('/turret/')) return 'turret'
  return null
}

const ITEM_KIND_PORT = {
  shield: ['defense', 'shield'],
  armor: ['defense', 'armor'],
  cooler: ['systems', 'cooler'],
  power: ['systems', 'power'],
  quantum: ['systems', 'quantum'],
  radar: ['systems', 'radar'],
  life: ['systems', 'life'],
  flight: ['systems', 'flight'],
  weapon: ['weapons', 'weapon'],
  turret: ['weapons', 'turret'],
  emp: ['emp', 'emp'],
  module: ['modules', 'module'],
}

function isShieldPortName(name) {
  return name.includes('shieldgenerator') || name.includes('shield_generator') || name.includes('shield_gen') || name.includes('shieldgen')
}

function isRadarPortName(name) {
  if (!name.includes('radar') || !name.includes('hardpoint')) return false
  return !name.includes('display') && !name.includes('helper') && !name.includes('screen')
}

function isQuantumPortName(name) {
  if (name.includes('fuel') || name.includes('tank')) return false
  return name.includes('quantumdrive') || name.includes('quantum_drive')
}

function classifyPort(name, entityKey, itemKind) {
  const n = name.toLowerCase()
  const e = (entityKey || '').toLowerCase()
  if (n.includes('weapon_rack') || n.includes('weaponrack') || n.includes('weapon_locker') || n.includes('weaponlocker') || n.includes('weapons_locker') || n.includes('weaponslocker') || n.includes('gun_rack') || n.includes('gunrack') || n.includes('regen_pool')) return null
  if (n.includes('seat') || n.includes('dashboard') || n.includes('seataccess') || n.includes('camera')) return null
  if (n.includes('controller_flight')) return { section: 'systems', kind: 'flight' }
  if (n.includes('controller')) return null
  if (itemKind === 'emp' || /(?:^|_)emp_device(?:_|$)/.test(e)) return { section: 'emp', kind: 'emp' }
  if (itemKind === 'tractor' || e.includes('tractorbeam') || (n.includes('tractor') && !n.includes('relay'))) {
    return { section: 'utility', kind: 'tractor' }
  }
  if (/miningpod|shipmining_pod|groundvehiclemining_pod/.test(`${n} ${e}`)) {
    return { section: 'utility', kind: 'miningBag' }
  }
  if (/mining_laser|hardpoint_weapon_mining|hardpoint_mining_laser|weaponmining/.test(`${n} ${e}`)) {
    const mount = itemKind === 'weaponMount' || itemKind === 'turret'
    return { section: 'utility', kind: mount ? itemKind : 'weapon' }
  }
  if (/salvage/.test(`${n} ${e}`) && /head|arm|hardpoint_salvage/.test(`${n} ${e}`)) {
    return { section: 'utility', kind: n.includes('arm') ? 'weaponMount' : 'weapon' }
  }
  if (n === 'hardpoint_qed' || e.includes('qed_') || e.includes('qdmp_')) return { section: 'systems', kind: 'qed' }
  if (n.includes('missilerack') || e.includes('mrck_') || e.includes('missilerack') || e.includes('bmbrck_') || itemKind === 'missileRack' || n.includes('bombrack') || n.includes('bomb_system') || n.includes('bomb_rack')) {
    return { section: 'missiles', kind: 'missileRack' }
  }
  if (n.includes('missile') || e.includes('misl_') || e.includes('gmisl_')) {
    return { section: 'missiles', kind: 'missile' }
  }
  if (itemKind === 'weaponMount' || e.includes('mount_gimbal') || e.includes('mount_fixed') || e.includes('varipuck') || n.includes('varipuck')) {
    return { section: 'weapons', kind: 'weaponMount' }
  }
  const fromItem = ITEM_KIND_PORT[itemKind]
  if (fromItem) return { section: fromItem[0], kind: fromItem[1] }
  // Radar ports are sometimes named like a turret. The fitted item wins above;
  // the name check still has to beat the turret rule when the item is unnamed.
  if (isRadarPortName(n)) return { section: 'systems', kind: 'radar' }
  if (isShieldPortName(n)) return { section: 'defense', kind: 'shield' }
  if (n.includes('turret') && !n.includes('tractor') && !n.includes('relay')) return { section: 'weapons', kind: 'turret' }
  if (n.includes('weapon') || n.includes('hardpoint_class_') || n.includes('hardpoint_gun')) return { section: 'weapons', kind: 'weapon' }
  if (itemKind === 'weapon' && !/salvage|mining_laser|rpod_|massdriver|railgun|(?:^|_)emp(?:_|$)/.test(`${n} ${e}`)) {
    return { section: 'weapons', kind: 'weapon' }
  }
  if (/(^|_)armou?r(_|$)/.test(n)) return { section: 'defense', kind: 'armor' }
  if (n.includes('cooler')) return { section: 'systems', kind: 'cooler' }
  if (n.includes('power_plant') || n.includes('powerplant')) return { section: 'systems', kind: 'power' }
  if (isQuantumPortName(n)) return { section: 'systems', kind: 'quantum' }
  if (n.includes('lifesupport') || n.includes('life_support')) return { section: 'systems', kind: 'life' }
  if (n.includes('torpedo')) return { section: 'missiles', kind: 'torpedo' }
  return null
}

/** Mining heads, salvage heads and arms, and ship tractor beams. */
function markUtilityPort(port) {
  if (!port) return
  const id = `${port.id || ''} ${port.label || ''}`.toLowerCase()
  const stock = String(port.defaultEntityClass || '').toLowerCase()
  const tags = `${port.portTags || ''} ${port.requiredTags || ''}`.toLowerCase()
  const types = (port.accepts || []).map((entry) => String(entry.type || '').toLowerCase())
  const utilityType = types.some((type) => type === 'weaponmining' || type === 'salvagehead' || type === 'tractorbeam')
  const utilityTool = types.includes('toolarm') && /salvage|mining/.test(`${id} ${tags}`)
  const utilityName = /mining|salvage|tractor/.test(id) && !/relay|controller/.test(id)
  const utilityItem = port.kind === 'tractor' || /mining_laser|tractorbeam|salvage_head|salvagehead/.test(stock)
  if (!(utilityType || utilityTool || utilityName || utilityItem || port.section === 'utility')) return
  port.section = 'utility'
  delete port.pilotWeapon
}

function classAndGrade(description, gradeNumber) {
  const text = String(description || '')
  const grade = text.match(/Grade:\s*([A-D])/i)?.[1]?.toUpperCase()
  const itemClass = text.match(/Class:\s*([A-Za-z]+)/)?.[1] || null
  const letters = { 1: 'A', 2: 'B', 3: 'C', 4: 'D' }
  return { itemClass, grade: grade || letters[gradeNumber] || null }
}

function missileGuidance(entityClass) {
  const key = String(entityClass || '').toLowerCase()
  if (/(?:^|_)em(?:_|$)/.test(key)) return 'EM'
  if (/(?:^|_)ir(?:_|$)/.test(key)) return 'IR'
  if (/(?:^|_)cs(?:_|$)/.test(key)) return 'CS'
  return null
}

/** Pilot, copilot, or a gunner/remote turret. Copilot is checked first so it does not match "pilot". */
function controlRole(tag) {
  const text = String(tag || '').toLowerCase()
  if (!text) return ''
  if (text.includes('copilot')) return 'copilot'
  if (/pilot|gunnose|gunnacelle|mainweapons|weaponpilot|pilotseatweapons/.test(text)) return 'pilot'
  if (/remote|gunner|manned|turret/.test(text)) return 'crew'
  return ''
}

function crewTurretItem(item) {
  return /^(ballturret|mannedturret|topturret|bottomturret)$/i.test(String(item?.attachSubType || ''))
}

function attrValue(source, key) {
  const found = String(source || '').match(new RegExp(`${key}="([^"]*)"`, 'i'))
  return found ? found[1] : ''
}

function shapePort(name, port, portDefs) {
  const def = portDefs.get(String(name || '').toLowerCase())
  const next = { ...port }
  const acceptTypes = (def?.accepts || []).map((entry) => String(entry.type || '').toLowerCase())
  const turretMount = acceptTypes.includes('turret') && !acceptTypes.some((type) => type.includes('missile') || type.includes('bomb') || type === 'torpedo')
  const bombBay = acceptTypes.some((type) => type === 'bomblauncher')
  if (/torpedo/i.test(name) && !turretMount && !bombBay) next.kind = 'torpedo'
  if (def) {
    if (def.minSize) next.minSize = def.minSize
    if (def.maxSize) next.maxSize = def.maxSize
    if (def.minSize && def.maxSize && def.minSize === def.maxSize) next.size = def.maxSize
    if (def.requiredTags) next.requiredTags = def.requiredTags
    if (def.portTags) next.portTags = def.portTags
    if (def.accepts?.length) next.accepts = def.accepts
    const role = controlRole(def.controlTag)
    if (def.turretPipe || role === 'crew') next.crewTurret = true
    else if (def.pilotWeapon || def.pilotPipe || role === 'pilot') next.pilotWeapon = true
  }
  if ((next.kind === 'torpedo' || next.kind === 'life') && !bombBay) next.locked = true
  if (def && /uneditable/i.test(def.flags || '') && next.kind !== 'flight') next.locked = true
  return next
}

function portDefsFromXml(text) {
  const defs = new Map()
  if (!text) return defs
  let part = ''
  let current = null
  for (const line of text.split('\n')) {
    const partMatch = line.match(/<Part name="([^"]+)"/i)
    if (partMatch) part = partMatch[1]
    const portMatch = line.match(/<ItemPort\s+([^>]+)>/i)
    if (portMatch && part) {
      const attrs = portMatch[1]
      const minSize = Number(attrValue(attrs, 'minSize')) || 0
      const maxSize = Number(attrValue(attrs, 'maxSize')) || minSize
      current = {
        minSize,
        maxSize,
        flags: attrValue(attrs, 'flags'),
        requiredTags: attrValue(attrs, 'requiredTags'),
        portTags: attrValue(attrs, 'portTags'),
        accepts: [],
        pilotWeapon: false,
        pilotPipe: false,
        turretPipe: false,
        controlTag: '',
      }
      defs.set(part.toLowerCase(), current)
    }
    if (!current) continue
    const connectionMatch = line.match(/<Connection\s+([^>]*?)\s*\/?>/i)
    if (connectionMatch) {
      const pipe = attrValue(connectionMatch[1], 'pipe')
      if (/weaponregencrew/i.test(pipe)) current.pilotPipe = true
      if (/weaponregenturret/i.test(pipe)) current.turretPipe = true
    }
    const controllerMatch = line.match(/<ControllerDef\s+([^>]*?)\s*\/?>/i)
    if (controllerMatch && !current.controlTag) current.controlTag = attrValue(controllerMatch[1], 'controllableTags')
    const typeMatch = line.match(/<Type\s+([^>]*?)\s*\/?>/i)
    if (typeMatch) {
      const type = attrValue(typeMatch[1], 'type')
      if (type) {
        const subtypes = componentSubtypes(attrValue(typeMatch[1], 'subtypes'))
        current.accepts.push({ type, subtypes })
      }
    }
    if (/<\/ItemPort>/i.test(line)) current = null
  }
  return defs
}

/** Editable size-2 PDT hardpoints live on the ship entity, not in the vehicle XML. */
function isPdcHardpoint(name) {
  const n = String(name || '').toLowerCase()
  if (!/^hardpoint_pdc(?:_|$)/.test(n)) return false
  return !/controller|aimodule|(?:^|_)(?:wc|mc|aim)(?:_|$)/.test(n)
}

function pdcPortDefs(json) {
  const defs = new Map()
  const container = firstComponent(json, 'SItemPortContainerComponentParams')
  for (const port of container?.Ports || []) {
    const name = port?.Name
    if (!isPdcHardpoint(name)) continue
    if (/uneditable/i.test(String(port.Flags || ''))) continue
    const accepts = portAccepts(port)
    if (!accepts.some((entry) => entry.type.toLowerCase() === 'turret')) continue
    const maxSize = Number(port.MaxSize) || 0
    const minSize = Number(port.MinSize) || maxSize
    defs.set(String(name).toLowerCase(), {
      minSize,
      maxSize,
      flags: String(port.Flags || ''),
      requiredTags: String(port.RequiredPortTags || ''),
      portTags: String(port.PortTags || ''),
      accepts,
      displayName: typeof port.DisplayName === 'string' ? port.DisplayName : '',
      pilotWeapon: true,
    })
  }
  return defs
}

function portTitle(name) {
  return name
    .split('/')
    .pop()
    .replace(/^hardpoint_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function applyNumberModifier(base, modifier) {
  if (base == null || !modifier || typeof modifier.value !== 'number') return base
  return modifier.type === 'Scalar' ? base * modifier.value : base + modifier.value
}

function legacyFlightModifier(json, readRef) {
  let ref = null
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (typeof node.modifiersLegacy === 'string') ref = node.modifiersLegacy
    for (const value of Object.values(node)) walk(value)
  }
  walk(json)
  if (!ref) return null
  const record = readRef(ref)
  const value = record?._RecordValue_ || null
  return value?._Type_ === 'SIFCSModifiersLegacy' ? value : null
}

/** Handling and speed blades store a change on top of the stock speeds and turn rates. */
export function applyLegacyFlightModifiers(flight, modifier) {
  if (!modifier) return flight
  const numbers = modifier.numbers || []
  flight.scmSpeed = applyNumberModifier(flight.scmSpeed, numbers[0])
  flight.boostSpeed = applyNumberModifier(flight.boostSpeed, numbers[1])
  flight.boostBack = applyNumberModifier(flight.boostBack, numbers[2])
  flight.maxSpeed = applyNumberModifier(flight.maxSpeed, numbers[3])
  const angular = modifier.vectors?.[0]
  if (angular?.value) {
    const scale = angular.type === 'Scalar'
    if (flight.pitch != null) flight.pitch = scale ? flight.pitch * angular.value.x : flight.pitch + angular.value.x
    if (flight.roll != null) flight.roll = scale ? flight.roll * angular.value.y : flight.roll + angular.value.y
    if (flight.yaw != null) flight.yaw = scale ? flight.yaw * angular.value.z : flight.yaw + angular.value.z
  }
  return flight
}

function flightStats(json) {
  let angular = null
  let scm = null
  let boost = null
  let boostBack = null
  let maxSpeed = null
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (typeof node.scmSpeed === 'number') {
      scm = node.scmSpeed
      if (node.maxAngularVelocity?.x != null) angular = node.maxAngularVelocity
    }
    if (typeof node.boostSpeedForward === 'number') boost = node.boostSpeedForward
    if (typeof node.boostSpeedBackward === 'number') boostBack = node.boostSpeedBackward
    if (typeof node.maxSpeed === 'number' && node.scmSpeed != null) maxSpeed = node.maxSpeed
    for (const value of Object.values(node)) walk(value)
  }
  walk(json)
  return {
    pitch: angular?.x ?? null,
    yaw: angular?.z ?? null,
    roll: angular?.y ?? null,
    scmSpeed: scm,
    boostSpeed: boost,
    boostBack,
    maxSpeed,
  }
}

function weaponPowerPool(json) {
  let pool = 0
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (node._Type_ === 'FixedPowerPool' && node.itemType === 'WeaponGun' && typeof node.poolSize === 'number') {
      pool = Math.max(pool, node.poolSize)
    }
    for (const value of Object.values(node)) walk(value)
  }
  walk(json)
  return pool
}

function damageReduction(vehicle) {
  const mods = vehicle?.vehicleArmourModifiers
  if (!Array.isArray(mods)) return null
  const gun = mods.find((mod) => Array.isArray(mod.types) && mod.types.includes('WeaponGun'))
  return typeof gun?.modifier === 'number' && gun.modifier > 0 ? gun.modifier : null
}

function vehicleXml(extractedRoot, vehicle) {
  const def = vehicle?.vehicleDefinition
  if (!def || typeof def !== 'string') return ''
  const path = join(extractedRoot, 'vehicle-xml', basename(def))
  if (!existsSync(path)) return ''
  const text = readFileSync(path, 'utf8')
  return text.includes('<Vehicle') ? text : ''
}

/** Hull-wide tags every hardpoint on this ship also provides (e.g. GAMA_Hyun). */
function vehicleItemPortTags(text) {
  if (!text) return ''
  const match = text.match(/<Vehicle\b[^>]*>/i)
  if (!match) return ''
  return attrValue(match[0], 'itemPortTags').trim()
}

/** Hull HP is the sum of structural damageMax values in the vehicle XML. */
function hullHpFromXml(text) {
  if (!text) return null
  let total = 0
  for (const match of text.matchAll(/damageMax="([\d.]+)"/g)) {
    const value = Number(match[1])
    if (value > 0) total += value
  }
  return total > 1 ? Math.round(total) : null
}

function crossSectionFromShip(json) {
  let found = null
  const walk = (node) => {
    if (!node || typeof node !== 'object' || found) return
    if (node._Type_ === 'SSCSignatureSystemManualCrossSectionParams' && node.crossSection) {
      const axes = [node.crossSection.x, node.crossSection.y, node.crossSection.z].filter((value) => typeof value === 'number')
      if (axes.length) found = Math.max(...axes)
    }
    for (const value of Object.values(node)) walk(value)
  }
  walk(json)
  return found
}

/** `$editable` and the other `$` tokens are port flags, not component subtypes. */
function componentSubtypes(values) {
  const list = Array.isArray(values) ? values : String(values || '').split(',')
  return list
    .map((value) => String(value || '').trim())
    .filter((value) => value && !value.startsWith('$'))
}

function portAccepts(port) {
  const types = Array.isArray(port?.Types) ? port.Types : []
  return types
    .map((entry) => ({
      type: String(entry?.Type || ''),
      subtypes: componentSubtypes(entry?.SubTypes),
    }))
    .filter((entry) => entry.type)
}

/**
 * One tube is one type. A file that lists both Missile and Torpedo is still a
 * torpedo tube when the slot is named Torpedo Slot.
 */
function ordnanceKind(accepts, displayName = '') {
  const missile = accepts.filter((entry) => entry.type.toLowerCase() === 'missile')
  const bomb = accepts.some((entry) => entry.type.toLowerCase() === 'bomb')
  const torpedoType = accepts.some((entry) => entry.type.toLowerCase() === 'torpedo')
  const subtypes = missile.flatMap((entry) => entry.subtypes.map((value) => value.toLowerCase()))
  if (bomb && missile.length === 0 && !torpedoType) return 'bomb'
  const exclusiveTorpedo = (torpedoType && missile.length === 0 && !bomb)
    || (subtypes.length > 0 && subtypes.every((value) => value === 'torpedo'))
  if (exclusiveTorpedo || /torpedo/i.test(displayName)) return 'torpedo'
  if (missile.length > 0 || torpedoType) return 'missile'
  return null
}

function copyPortRules(row, port) {
  const tags = typeof port?.PortTags === 'string' ? port.PortTags.trim() : ''
  const required = typeof port?.RequiredPortTags === 'string' ? port.RequiredPortTags.trim() : ''
  if (tags) row.portTags = tags
  if (required) row.requiredTags = required
  const accepts = portAccepts(port)
  if (accepts.length > 0) row.accepts = accepts
  return accepts
}

const CARGO_CRATES = [
  { scu: 1, cells: [1, 1, 1] },
  { scu: 2, cells: [1, 1, 2] },
  { scu: 4, cells: [1, 2, 2] },
  { scu: 8, cells: [2, 2, 2] },
  { scu: 16, cells: [2, 2, 4] },
  { scu: 32, cells: [2, 4, 4] },
]

function crateFits(gridCells, crateCells) {
  const grid = [...gridCells].sort((a, b) => b - a)
  const crate = [...crateCells].sort((a, b) => b - a)
  return crate.every((size, index) => size <= grid[index])
}

function isFreightGridName(name) {
  const key = String(name || '').toLowerCase()
  if (!key.includes('cargo')) return false
  return !/(walkway|ladder|access|fake)/.test(key)
}

function gridMetrics(container) {
  const value = container?._RecordValue_ || container
  const dims = value?.interiorDimensions
  const edge = Number(value?.inventoryType?.minPermittedItemSize?.x) || 1.25
  if (!dims || edge <= 0) return null
  const cells = ['x', 'y', 'z'].map((axis) => Math.round((Number(dims[axis]) || 0) / edge))
  if (cells.some((count) => count <= 0)) return null
  let maxCrate = 0
  for (const crate of CARGO_CRATES) {
    if (crateFits(cells, crate.cells)) maxCrate = crate.scu
  }
  return {
    scu: cells.reduce((total, count) => total * count, 1),
    maxCrate,
  }
}

/** Freight grids on a ship loadout. A grid fitted to a cargo door or bay is counted too. */
function cargoLimitsFromEntries(entries, loadGrid, extractedRoot, fromFile) {
  let cargoScu = 0
  let maxCrateScu = 0

  function addEntry(entry, filePath, stack) {
    const entityKey = entityKeyFromEntry(entry)
    if (isFreightGridName(entityKey) || isFreightGridName(entry?.itemPortName)) {
      const loaded = loadGrid(entityKey)
      if (loaded?.json) {
        const ref = firstComponent(loaded.json, 'SCItemInventoryContainerComponentParams')?.containerParams
        const containerPath = typeof ref === 'string' ? refPath(ref, loaded.filePath, extractedRoot) : null
        const metrics = gridMetrics(containerPath ? readJson(containerPath) : null)
        if (metrics?.scu > 0) {
          cargoScu += metrics.scu
          if (metrics.maxCrate > maxCrateScu) maxCrateScu = metrics.maxCrate
        }
      }
    }
    const ownLoadout = entry?.loadout?.entries
    if (Array.isArray(ownLoadout) && ownLoadout.length > 0) return
    const ref = entry?.entityClassReference
    const fromRef = typeof ref === 'string' ? refPath(ref, filePath, extractedRoot) : null
    const child = fromRef || loadGrid(entityKey)?.filePath || null
    if (!child || stack.has(child)) return
    const key = `${entry?.itemPortName || ''} ${entityKey}`.toLowerCase()
    // A freight elevator is a door. Its cargo grid, when it has one, is a port on that door.
    if (!/cargo|grid|bay|lift|elevator|freight|module|hold/.test(key)) return
    const nested = []
    walkEntries(firstComponent(readJson(child), 'SEntityComponentDefaultLoadoutParams')?.loadout, '', nested)
    const next = new Set(stack)
    next.add(child)
    for (const row of nested) addEntry(row.entry, child, next)
  }

  for (const entry of entries) addEntry(entry.entry, fromFile, new Set(fromFile ? [fromFile] : []))
  return { cargoScu, maxCrateScu }
}

/** Fill cargoScu and maxCrateScu on ships already parsed from the flyable catalog. */
export function attachShipCargo(extractedRoot, ships) {
  const records = join(extractedRoot, 'libs/foundry/records')
  const byKey = new Map()
  const remember = (filePath) => {
    const json = readJson(filePath)
    if (!json?._RecordValue_) return
    const recordName = String(json._RecordName_ || '').replace(/^EntityClassDefinition\./i, '')
    for (const key of [basename(filePath, '.json'), recordName]) {
      if (key) byKey.set(key.toLowerCase(), filePath)
    }
  }
  walkFiles(join(records, 'entities/scitem/ships/cargogrid')).forEach(remember)
  walkFiles(join(records, 'entities/scitem/doors')).forEach(remember)
  const loadKey = (key) => {
    const filePath = byKey.get(String(key || '').toLowerCase())
    return filePath ? { filePath, json: readJson(filePath) } : null
  }
  const shipFiles = new Map()
  for (const filePath of walkFiles(join(records, 'entities/spaceships'))) {
    shipFiles.set(basename(filePath, '.json').toLowerCase(), filePath)
  }
  for (const ship of ships) {
    const filePath = shipFiles.get(String(ship.id || '').toLowerCase())
    if (!filePath) {
      ship.cargoScu = 0
      ship.maxCrateScu = 0
      continue
    }
    const json = readJson(filePath)
    const entries = []
    walkEntries(firstComponent(json, 'SEntityComponentDefaultLoadoutParams')?.loadout, '', entries)
    const cargo = cargoLimitsFromEntries(entries, loadKey, extractedRoot, filePath)
    ship.cargoScu = cargo.cargoScu
    ship.maxCrateScu = cargo.maxCrateScu
  }
  return ships
}

/** One SCU is a 1.25 m cube. Grid volume is that many boxes. */
function cargoScu(container) {
  const value = container?._RecordValue_ || container
  const dims = value?.interiorDimensions
  const edge = Number(value?.inventoryType?.minPermittedItemSize?.x) || 1.25
  if (!dims || edge <= 0) return 0
  const axes = ['x', 'y', 'z'].map((axis) => Math.round((Number(dims[axis]) || 0) / edge))
  if (axes.some((count) => count <= 0)) return 0
  return axes.reduce((total, count) => total * count, 1)
}

function cargoGrids(extractedRoot) {
  const root = join(extractedRoot, 'libs/foundry/records/entities/scitem/ships/cargogrid')
  const rows = []
  for (const filePath of walkFiles(root)) {
    const json = readJson(filePath)
    const ref = firstComponent(json, 'SCItemInventoryContainerComponentParams')?.containerParams
    const containerPath = refPath(ref, filePath, extractedRoot)
    const metrics = gridMetrics(containerPath ? readJson(containerPath) : null)
    if (!metrics || metrics.scu <= 0) continue
    rows.push({ name: basename(filePath, '.json').toLowerCase(), scu: metrics.scu, maxCrate: metrics.maxCrate })
  }
  return rows
}

function cargoTotals(rows) {
  return {
    cargoScu: rows.reduce((total, grid) => total + (grid.scu || 0), 0),
    maxCrateScu: rows.reduce((max, grid) => Math.max(max, grid.maxCrate || 0), 0),
  }
}

/**
 * Freight grids installed on this module. Each copy counts.
 * A module whose grids live only in the object container falls through to the name match.
 */
function moduleInstalledCargo(json, loadGrid, extractedRoot, filePath) {
  const entries = []
  walkEntries(firstComponent(json, 'SEntityComponentDefaultLoadoutParams')?.loadout, '', entries)
  if (!entries.length) return { cargoScu: 0, maxCrateScu: 0 }
  return cargoLimitsFromEntries(entries, loadGrid, extractedRoot, filePath)
}

/** Cargo grids that share the module's hull and side, such as the Retaliator front bay. */
function cargoForModule(entityClass, grids) {
  const name = String(entityClass || '').toLowerCase()
  if (!name.includes('cargo')) return { cargoScu: 0, maxCrateScu: 0 }
  const skip = new Set(['module', 'cargo', 'front', 'rear', 'left', 'right', 'top', 'bottom', 'center'])
  const tokens = name.split('_').filter((token) => token.length >= 3 && !skip.has(token))
  const side = ['front', 'rear', 'left', 'right', 'top', 'bottom', 'center'].find((token) => name.includes(`_${token}_`) || name.endsWith(`_${token}`))
  const matched = grids.filter((grid) => {
    if (tokens.some((token) => !grid.name.includes(token))) return false
    if (side && !grid.name.includes(side)) return false
    return true
  })
  const split = matched.filter((grid) => /_(?:main|left|right|top|bottom)$/.test(grid.name))
  return cargoTotals(split.length > 0 ? split : matched)
}

function medFeature(description) {
  const text = String(description || '')
  const counted = text.match(/(\d+)\s*x\s*(tier\s*\d+)\s*med(?:ical)?\s*beds?/i)
  if (counted) {
    const count = Number(counted[1])
    const tier = counted[2].replace(/\s+/g, ' ').replace(/tier/i, 'Tier')
    return `${count} × ${tier} med bed${count === 1 ? '' : 's'}`
  }
  const list = text.match(/tiers?\s+(\d+(?:\s*,\s*(?:and\s+)?\d+)+)/i)
  if (!list || !/med\s*beds?/i.test(text)) return ''
  const tiers = [...new Set([...list[1].matchAll(/\d+/g)].map((match) => Number(match[0])).filter((tier) => tier > 0))]
  if (!tiers.length) return ''
  const labels = tiers.map((tier) => `Tier ${tier}`)
  const joined = labels.length === 1
    ? labels[0]
    : `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`
  return `${joined} med beds`
}

/** Editable racks and guns a module brings with it. Doors and the object container stay off the list. */
function moduleMounts(json) {
  const container = firstComponent(json, 'SItemPortContainerComponentParams')
  const entries = []
  walkEntries(firstComponent(json, 'SEntityComponentDefaultLoadoutParams')?.loadout, '', entries)
  const defaults = new Map()
  for (const entry of entries) {
    const key = entityKeyFromEntry(entry.entry)
    if (key) defaults.set(String(entry.name).toLowerCase(), key.toLowerCase())
  }
  const mounts = []
  for (const port of container?.Ports || []) {
    if (/uneditable/i.test(String(port.Flags || ''))) continue
    const name = port.Name
    if (!name) continue
    const row = { name, minSize: 0, maxSize: 0 }
    const accepts = copyPortRules(row, port)
    const types = accepts.map((entry) => entry.type.toLowerCase())
    const launcher = types.includes('missilelauncher') || types.includes('bomblauncher')
    const gun = types.includes('weapongun') || types.includes('turret')
    if (!launcher && !gun) continue
    const maxSize = Number(port.MaxSize) || 0
    const minSize = Number(port.MinSize) || maxSize
    if (!maxSize && !minSize) continue
    row.minSize = minSize || maxSize
    row.maxSize = maxSize || minSize
    row.kind = launcher ? 'missileRack' : 'weapon'
    const fallback = defaults.get(String(name).toLowerCase())
    if (fallback) row.defaultEntityClass = fallback
    mounts.push(row)
  }
  return mounts
}

function moduleFitsPort(item, port) {
  const tokens = (value) => String(value || '')
    .split(/\s+/)
    .map((tag) => tag.replace(/^\$/, '').toLowerCase())
    .filter(Boolean)
  const needs = tokens(item.requiredTags)
  const portGives = new Set(tokens(`${port.portTags || ''} ${port.requiredTags || ''}`))
  if (needs.length > 0 && !needs.every((tag) => portGives.has(tag))) return false
  const portNeeds = tokens(port.requiredTags)
  const gives = new Set(tokens(item.tags))
  if (portNeeds.length > 0 && !portNeeds.some((tag) => gives.has(tag))) return false
  return true
}

function missileMounts(json, localization = {}) {
  const container = firstComponent(json, 'SItemPortContainerComponentParams')
  const mounts = []
  for (const port of container?.Ports || []) {
    const name = port.Name || port.AttachmentImplementation?.Helper?.Helper?.Name
    if (!name) continue
    const maxSize = Number(port.MaxSize) || 0
    const minSize = Number(port.MinSize) || maxSize
    if (!maxSize && !minSize) continue
    const row = { name, minSize: minSize || maxSize, maxSize: maxSize || minSize }
    const accepts = copyPortRules(row, port)
    const displayName = resolveName(port.DisplayName, localization)
    const defaultRef = String(port.defaultItem?.entityClass || '')
    const defaultEntity = defaultRef.split('/').pop()?.replace(/\.json$/i, '') || ''
    if (displayName && !/^loc_(?:placeholder|empty)$/i.test(displayName)) row.displayName = displayName
    if (defaultEntity) row.defaultEntityClass = defaultEntity
    const ordnance = ordnanceKind(accepts, row.displayName || '')
    if (!ordnance) continue
    row.kind = ordnance
    if (/uneditable/i.test(String(port.Flags || ''))) row.locked = true
    mounts.push(row)
  }
  return mounts
}

/** A rack holds one ordnance type. An installed torpedo wins over a Missile word on the accept list. */
function finishRackKinds(catalog, catalogByKey) {
  for (const item of catalog) {
    for (const mount of item.mounts || []) {
      if (mount.kind === 'bomb' || mount.kind === 'missileRack' || mount.kind === 'weapon') continue
      const loaded = mount.defaultEntityClass
        ? catalogByKey.get(String(mount.defaultEntityClass).toLowerCase())
        : null
      if (loaded?.ordnance === 'torpedo' || /torpedo/i.test(mount.displayName || '')) mount.kind = 'torpedo'
    }
  }
  for (const item of catalog) {
    if (item.kind !== 'module') continue
    let tubes = 0
    let word = 'missiles'
    for (const mount of item.mounts || []) {
      if (mount.kind !== 'missileRack' || !mount.defaultEntityClass) continue
      const rack = catalogByKey.get(String(mount.defaultEntityClass).toLowerCase())
      const rackMounts = rack?.mounts || []
      if (!rackMounts.length) continue
      tubes += rackMounts.length
      const tubeKind = rackMounts.find((row) => row.kind === 'bomb' || row.kind === 'torpedo' || row.kind === 'missile')?.kind
      word = tubeKind === 'bomb' ? 'bombs' : tubeKind === 'torpedo' ? 'torpedoes' : 'missiles'
    }
    if (tubes > 0) item.feature = `${tubes} × ${word}`
  }
}

/** Gun and missile slots that belong to a turret or mount, including locked guns. */
function weaponMountPorts(json) {
  const container = firstComponent(json, 'SItemPortContainerComponentParams')
  const defaults = new Map()
  const loadout = firstComponent(json, 'SEntityComponentDefaultLoadoutParams')
  const entries = []
  walkEntries(loadout?.loadout, '', entries)
  for (const entry of entries) {
    if (String(entry.path).includes('/')) continue
    const key = entityKeyFromEntry(entry.entry).toLowerCase()
    if (key) defaults.set(entry.name.toLowerCase(), key)
  }
  const mounts = []
  for (const port of container?.Ports || []) {
    const types = Array.isArray(port.Types) ? port.Types : []
    const typeNames = types.map((entry) => String(entry?.Type || '').toLowerCase())
    const gun = typeNames.includes('weapongun') || typeNames.includes('turret') || typeNames.includes('weaponmining')
    const missile = typeNames.includes('missilelauncher')
    if (!gun && !missile) continue
    const name = port.Name || port.AttachmentImplementation?.Helper?.Helper?.Name
    if (!name) continue
    const maxSize = Number(port.MaxSize) || 0
    const minSize = Number(port.MinSize) || maxSize
    if (!maxSize && !minSize) continue
    const row = { name, minSize: minSize || maxSize, maxSize: maxSize || minSize }
    if (/uneditable/i.test(String(port.Flags || ''))) row.locked = true
    if (missile && !gun) row.kind = 'missile'
    copyPortRules(row, port)
    const fallback = defaults.get(String(name).toLowerCase())
    if (fallback) row.defaultEntityClass = fallback
    if (row.kind === 'missile' && /mrck_|missilerack/.test(String(row.defaultEntityClass || ''))) row.kind = 'missileRack'
    const nested = entries.find((entry) => {
      const path = String(entry.path)
      return path.toLowerCase().startsWith(`${String(name).toLowerCase()}/`) && path.split('/').length === 2
    })
    const nestedKey = nested ? entityKeyFromEntry(nested.entry).toLowerCase() : ''
    if (nested && nestedKey) {
      row.child = { name: nested.name, defaultEntityClass: nestedKey }
    }
    mounts.push(row)
  }
  return mounts
}

function itemPortLocks(json) {
  const locks = new Map()
  for (const mount of weaponMountPorts(json)) {
    if (mount.locked) locks.set(String(mount.name).toLowerCase(), mount)
  }
  return locks
}

/** Every child ItemPort on a parent part (ToolArm, gimbal, rack) — carries PortTags the vehicle XML omits. */
function itemChildPorts(json) {
  const container = firstComponent(json, 'SItemPortContainerComponentParams')
  const mounts = new Map()
  for (const port of container?.Ports || []) {
    const name = port.Name || port.AttachmentImplementation?.Helper?.Helper?.Name
    if (!name) continue
    const maxSize = Number(port.MaxSize) || 0
    const minSize = Number(port.MinSize) || maxSize
    const row = { name, minSize: minSize || maxSize, maxSize: maxSize || minSize }
    if (/uneditable/i.test(String(port.Flags || ''))) row.locked = true
    copyPortRules(row, port)
    mounts.set(String(name).toLowerCase(), row)
  }
  return mounts
}

/** Hull engineering part. `maxAmmoLoadMultiplier` scales an energy gun's magazine. */
function regenFromBuff(json) {
  let ammo = 1
  let power = 1
  let found = false
  const take = (node) => {
    if (!node || typeof node !== 'object' || found) return
    if (node._Type_ === 'SRegenConsumerModifier') {
      if (typeof node.maxAmmoLoadMultiplier === 'number' && node.maxAmmoLoadMultiplier > 0) ammo = node.maxAmmoLoadMultiplier
      if (typeof node.powerRatioMultiplier === 'number' && node.powerRatioMultiplier > 0) power = node.powerRatioMultiplier
      found = true
      return
    }
    for (const value of Object.values(node)) take(value)
  }
  const walk = (node) => {
    if (!node || typeof node !== 'object' || found) return
    if (node.targetItemType === 'WeaponGun') take(node)
    if (found) return
    for (const value of Object.values(node)) walk(value)
  }
  walk(json)
  return { ammo, power }
}

export function weaponRegenFromEntity(json, extractedRoot) {
  let ref = ''
  const walk = (node) => {
    if (!node || typeof node !== 'object' || ref) return
    if (node.Name === 'engineeringBuff' && typeof node.defaultItem?.entityClass === 'string') {
      ref = node.defaultItem.entityClass
      return
    }
    for (const value of Object.values(node)) walk(value)
  }
  walk(json)
  if (!ref) return { ammo: 1, power: 1 }
  const marker = 'libs/foundry/records/'
  const norm = ref.replace(/\\/g, '/')
  const at = norm.toLowerCase().indexOf(marker)
  if (at < 0) return { ammo: 1, power: 1 }
  return regenFromBuff(readJson(join(extractedRoot, norm.slice(at))))
}

export function weaponRegenTable(ships) {
  const table = {}
  for (const ship of ships) {
    const row = {}
    if (typeof ship.weaponAmmoMultiplier === 'number' && ship.weaponAmmoMultiplier !== 1) row.ammo = ship.weaponAmmoMultiplier
    if (typeof ship.weaponPowerRatio === 'number' && ship.weaponPowerRatio !== 1) row.power = ship.weaponPowerRatio
    if (row.ammo != null || row.power != null) table[ship.id] = row
  }
  return table
}

export function collectWeaponRegen(extractedRoot, shipIds) {
  const dir = join(extractedRoot, 'libs/foundry/records/entities/spaceships')
  const byName = new Map()
  for (const path of walkFiles(dir)) byName.set(basename(path, '.json').toLowerCase(), path)
  const table = {}
  for (const id of shipIds) {
    const path = byName.get(String(id).toLowerCase())
    if (!path) continue
    const regen = weaponRegenFromEntity(readJson(path), extractedRoot)
    const row = {}
    if (regen.ammo !== 1) row.ammo = regen.ammo
    if (regen.power !== 1) row.power = regen.power
    if (row.ammo != null || row.power != null) table[id] = row
  }
  return table
}

function countermeasureCounts(json) {
  const ammo = firstComponent(json, 'SAmmoContainerComponentParams')
  const count = Number(ammo?.maxAmmoCount) || 0
  if (count <= 0) return { noise: 0, decoy: 0 }
  const short = String(attachDef(json)?.Localization?.ShortName || '').toLowerCase()
  if (short.includes('decoy')) return { noise: 0, decoy: count }
  if (short.includes('smokescreen') || short.includes('noise')) return { noise: count, decoy: 0 }
  return { noise: 0, decoy: 0 }
}

const GENERIC_SHOP_TAGS = new Set(['flightready', 'weaponmountusable'])

function shopTagList(value) {
  return String(value || '')
    .split(/\s+/)
    .map((tag) => tag.replace(/^\$/, '').toLowerCase())
    .filter((tag) => tag && !GENERIC_SHOP_TAGS.has(tag))
}

function stockClassKey(entityClass) {
  return String(entityClass || '')
    .toLowerCase()
    .replace(/_scitem$/, '')
}

function shopItemFitsPort(item, port) {
  if (port.locked) return false
  const min = Number(port.minSize || port.size) || 0
  const max = Number(port.maxSize || port.size) || 0
  if (min && (item.size < min || item.size > max)) return false
  const kind = port.kind
  const accepts = port.accepts || []
  if (kind === 'missile' || kind === 'torpedo' || kind === 'bomb') {
    if (item.kind !== 'missile') return false
  } else if (accepts.length === 0 && item.kind !== kind && !(kind === 'turret' && item.kind === 'weaponMount')) {
    return false
  }
  const itemNeeds = shopTagList(item.requiredTags)
  const portGives = shopTagList(`${port.portTags || ''} ${port.requiredTags || ''}`)
  if (itemNeeds.length > 0 && !itemNeeds.every((tag) => portGives.includes(tag))) return false
  const portNeeds = shopTagList(port.requiredTags)
  const itemGives = shopTagList(item.tags)
  if (portNeeds.length > 0 && !portNeeds.some((tag) => itemGives.includes(tag))) return false
  if (accepts.length > 0) {
    const type = String(item.attachType || '').toLowerCase()
    const subtype = String(item.attachSubType || '').toLowerCase()
    if (!type) return false
    const ok = accepts.some((rule) => {
      if (String(rule.type || '').toLowerCase() !== type) return false
      const subtypes = (rule.subtypes || []).filter((entry) => {
        const text = String(entry || '').trim()
        return text && text.toLowerCase() !== 'undefined' && !text.startsWith('$')
      })
      if (subtypes.length === 0 || !subtype || subtype === 'undefined') return true
      return subtypes.some((entry) => String(entry).toLowerCase() === subtype)
    })
    if (!ok) return false
  }
  return true
}

function flightBladeFamily(item) {
  const tag = `${item.tags || ''} ${item.requiredTags || ''}`
    .split(/\s+/)
    .map((entry) => entry.replace(/^\$/, ''))
    .find(Boolean)
  if (tag) return tag.toLowerCase()
  return String(item.entityClass || '')
    .toLowerCase()
    .replace(/(?:_flight)?_blade_(?:hnd|spd)$/, '')
    .replace(/_mm(?:_[a-z0-9]+)+$/, '')
}

function mountAsPort(mount, parent) {
  let max = Number(mount.maxSize || mount.minSize || mount.size) || 0
  let min = Number(mount.minSize || max) || 0
  const cap = Number(parent?.size) || 0
  if (cap > 0 && (parent.kind === 'weaponMount' || parent.kind === 'turret') && max > cap) {
    max = cap
    if (min > max) min = max
  }
  return {
    kind: mount.kind,
    size: max || min,
    minSize: min,
    maxSize: max,
    defaultEntityClass: mount.defaultEntityClass || null,
    locked: Boolean(mount.locked),
    requiredTags: mount.requiredTags,
    portTags: mount.portTags,
    accepts: mount.accepts,
  }
}

function itemFitsPorts(item, ports) {
  const hull = item.exclusiveHull || null
  return ports.some(({ port, tokens }) => {
    if (hull && !tokens.has(hull)) return false
    return shopItemFitsPort(item, port)
  })
}

/** Drop catalog rows that no flyable ship can list, including locked-port leftovers. */
function pruneUnlistedShopItems(ships, catalog, catalogByKey) {
  const stocked = new Set()
  const makers = makerCodesFor(ships)
  const ports = []
  const rememberStock = (entityClass) => {
    if (!entityClass) return
    stocked.add(String(entityClass).toLowerCase())
    stocked.add(stockClassKey(entityClass))
  }
  for (const ship of ships) {
    const tokens = new Set(hullTokensForShip(ship.id, makers))
    for (const port of ship.ports || []) {
      ports.push({ port, tokens })
      rememberStock(port.defaultEntityClass)
    }
  }
  const expanded = new Set()
  let grew = true
  while (grew) {
    grew = false
    for (const item of catalog) {
      const key = String(item.entityClass || '').toLowerCase()
      if (expanded.has(key) || !(item.mounts || []).length) continue
      const stockedItem = stocked.has(key) || stocked.has(stockClassKey(key))
      if (!stockedItem && !itemFitsPorts(item, ports)) continue
      expanded.add(key)
      const tokens = new Set()
      for (const { port, tokens: portTokens } of ports) {
        const stockClass = String(port.defaultEntityClass || '').toLowerCase()
        if (stockClass === key || stockClassKey(stockClass) === stockClassKey(key) || shopItemFitsPort(item, port)) {
          for (const token of portTokens) tokens.add(token)
        }
      }
      for (const mount of item.mounts) {
        ports.push({ port: mountAsPort(mount, item), tokens })
        rememberStock(mount.defaultEntityClass)
        grew = true
      }
    }
  }
  const stockFlightFamilies = new Set()
  for (const item of catalog) {
    const key = String(item.entityClass || '').toLowerCase()
    if (item.kind === 'flight' && (stocked.has(key) || stocked.has(stockClassKey(key)))) {
      stockFlightFamilies.add(flightBladeFamily(item))
    }
  }
  for (const { port } of ports) {
    if (port.kind !== 'flight') continue
    stockFlightFamilies.add(flightBladeFamily({ entityClass: '', tags: `${port.requiredTags || ''} ${port.portTags || ''}`, requiredTags: '' }))
  }
  for (let index = catalog.length - 1; index >= 0; index -= 1) {
    const item = catalog[index]
    const key = String(item.entityClass || '').toLowerCase()
    if (stocked.has(key) || stocked.has(stockClassKey(key))) continue
    if (item.kind === 'flight') {
      if (stockFlightFamilies.has(flightBladeFamily(item))) continue
      catalog.splice(index, 1)
      catalogByKey.delete(key)
      continue
    }
    if (item.kind === 'armor') {
      catalog.splice(index, 1)
      catalogByKey.delete(key)
      continue
    }
    if (item.kind === 'weapon' && String(item.attachSubType || '').toLowerCase() === 'rocket') {
      const rocketPort = ports.some(({ port }) => !port.locked && (port.accepts || []).some((rule) => (rule.subtypes || []).some((sub) => String(sub).toLowerCase() === 'rocket')) && String(port.defaultEntityClass || '').toLowerCase() === key)
      if (!rocketPort) {
        catalog.splice(index, 1)
        catalogByKey.delete(key)
        continue
      }
    }
    const skipName = /placeholder|display|template|derelict|_pu_ai_|mine_test/i.test(key)
    if (!skipName && itemFitsPorts(item, ports)) continue
    catalog.splice(index, 1)
    catalogByKey.delete(key)
  }
}

export function parseShipShop({ extractedRoot, localization }) {
  const records = join(extractedRoot, 'libs/foundry/records')
  const byKey = new Map()

  function remember(filePath) {
    const json = readJson(filePath)
    if (!json?._RecordValue_) return
    const recordName = String(json._RecordName_ || '')
      .replace(/^EntityClassDefinition\./i, '')
    const keys = [basename(filePath, '.json'), recordName]
    for (const key of keys) {
      if (!key) continue
      byKey.set(key.toLowerCase(), filePath)
    }
  }

  for (const dir of INDEX_DIRS) walkFiles(join(records, dir)).forEach(remember)
  walkFiles(join(records, 'ammoparams')).forEach(remember)
  walkFiles(join(records, 'entities/scitem/ships/turret')).forEach(remember)

  function loadKey(key) {
    if (!key) return null
    const filePath = byKey.get(String(key).toLowerCase())
    return filePath ? { filePath, json: readJson(filePath) } : null
  }

  function readRef(ref, fromFile) {
    const path = refPath(ref, fromFile, extractedRoot)
    if (path) return readJson(path)
    const match = String(ref || '').match(/([^/\\]+)\.json$/i)
    return match ? loadKey(match[1])?.json ?? null : null
  }

  const catalog = []
  const catalogByKey = new Map()
  const seenFiles = new Set()
  const grids = cargoGrids(extractedRoot)

  for (const [, filePath] of byKey) {
    if (seenFiles.has(filePath)) continue
    const normalized = filePath.replace(/\\/g, '/').toLowerCase()
    if (normalized.includes('/ammoparams/') || normalized.includes('lowpoly') || normalized.includes('template') || normalized.includes('citcon')) continue
    const json = readJson(filePath)
    if (!json) continue
    const entityClass = basename(filePath, '.json').toLowerCase()
    const kind = kindForItem(filePath, entityClass)
    if (!kind) continue
    const def = attachDef(json)
    if (kind === 'module' && String(def?.Type || '').toLowerCase() !== 'module') continue
    if (kind === 'turret') {
      const sub = String(def?.SubType || '').toLowerCase()
      const turretSize = Number(def?.Size) || 0
      if (sub !== 'pdcturret' || turretSize !== 2) continue
    }
    const locKey = String(def?.Localization?.Name || '')
    const moduleNameKey = locKey.replace(/^@/, '')
    if (kind === 'module' && (!moduleNameKey || /^loc_(?:placeholder|empty)$/i.test(moduleNameKey))) continue
    const resolvedName = entityClass === 'mrck_s03_temp_bomb'
      ? (localization.item_NameBEHR_BombRack_S3 || 'CST-313 "Castillo"')
      : kind === 'missileRack' && /bmbrck_/.test(entityClass) && !/bomb/i.test(locKey)
        ? bombRackFallbackName(entityClass)
        : resolveName(locKey, localization)
    const displayName = usableName(resolvedName) ? resolvedName : humanizeEntity(entityClass)
    if (!displayName) continue
    // The Bengal carrier is not flyable. Its guns reuse live names (Tarantula, Revenant),
    // so a name match would list them as those guns in the shop.
    if (kind === 'weapon' && (/slayer cannon/i.test(displayName) || /^(?:bengal_|hrst_nova_ballisticcannon)/.test(entityClass))) continue
    const stats = extractShipItemStats(json, {
      readRef: (ref) => readRef(ref, filePath),
    })
    if (kind === 'missile' && stats.Weapon_Damage) stats.Missile_Damage = stats.Weapon_Damage
    if (kind === 'emp') {
      const emp = firstComponent(json, 'SCItemEMPParams')
      if (emp?.chargeTime) stats.Emp_Charge = emp.chargeTime
      if (emp?.distortionDamage) stats.Emp_Damage = emp.distortionDamage
      if (emp?.empRadius) stats.Emp_Radius = emp.empRadius
      if (emp?.cooldownTime) stats.Emp_Cooldown = emp.cooldownTime
    }
    if (kind === 'flight') {
      const flight = applyLegacyFlightModifiers(flightStats(json), legacyFlightModifier(json, (ref) => readRef(ref, filePath)))
      if (flight.pitch) stats.Flight_Pitch = flight.pitch
      if (flight.yaw) stats.Flight_Yaw = flight.yaw
      if (flight.roll) stats.Flight_Roll = flight.roll
      if (flight.scmSpeed) stats.Flight_ScmSpeed = flight.scmSpeed
      if (flight.boostSpeed) stats.Flight_BoostSpeed = flight.boostSpeed
      if (flight.boostBack) stats.Flight_BoostBackward = flight.boostBack
      if (flight.maxSpeed) stats.Flight_MaxSpeed = flight.maxSpeed
    }
    const size = def?.Size || sizeFromName(entityClass) || 0
    const manufacturerCode = String(def?.Manufacturer || '').match(/scitemmanufacturer\.(\w+)\.json/i)?.[1]?.toUpperCase() || null
    const tags = typeof def?.Tags === 'string' ? def.Tags.trim() : ''
    const requiredTags = typeof def?.RequiredTags === 'string' ? def.RequiredTags.trim() : ''
    const mounts = kind === 'missileRack' ? missileMounts(json, localization) : kind === 'weaponMount' || kind === 'turret' ? weaponMountPorts(json) : kind === 'module' ? moduleMounts(json) : []
    if (entityClass === 'mrck_s03_temp_bomb') {
      for (const mount of mounts) {
        mount.minSize = 3
        mount.maxSize = 3
      }
    }
    const described = classAndGrade(resolveName(def?.Localization?.Description, localization), def?.Grade)
    const item = {
      entityClass,
      displayName,
      kind,
      size,
      manufacturer: manufacturerCode ? localization[`manufacturer_Name${manufacturerCode}`] || manufacturerCode : null,
      weaponClass: kind === 'weapon' ? weaponClassFromName(entityClass, displayName) : null,
      damageType: kind === 'weapon' || kind === 'missile' ? damageTypeFromStats(stats) : null,
      stats,
      burstDps: kind === 'weapon' ? Math.round(weaponBurstDps(stats)) : 0,
    }
    if (tags) item.tags = tags
    if (requiredTags) item.requiredTags = requiredTags
    if (def?.Type) item.attachType = def.Type
    if (def?.SubType) item.attachSubType = def.SubType
    if (described.itemClass) item.itemClass = described.itemClass
    if (described.grade) item.grade = described.grade
    if (kind === 'missile') {
      const attachType = String(def?.Type || '').toLowerCase()
      const attachSubType = String(def?.SubType || '').toLowerCase()
      item.ordnance = attachType === 'bomb' ? 'bomb' : attachSubType === 'torpedo' ? 'torpedo' : 'missile'
      const guidance = missileGuidance(entityClass)
      if (guidance) item.guidance = guidance
    }
    if (mounts.length > 0) item.mounts = mounts
    if (kind === 'module') {
      const installed = moduleInstalledCargo(json, loadKey, extractedRoot, filePath)
      const named = cargoForModule(entityClass, grids)
      const cargo = installed.cargoScu > 0 ? installed : named
      let tubes = 0
      for (const mount of mounts) {
        if (mount.kind !== 'missileRack' || !mount.defaultEntityClass) continue
        tubes += catalogByKey.get(String(mount.defaultEntityClass).toLowerCase())?.mounts?.length || 0
      }
      const beds = medFeature(resolveName(def?.Localization?.Description, localization))
      const bits = []
      if (cargo.cargoScu > 0) bits.push(`+${cargo.cargoScu} SCU cargo`)
      else if (tubes > 0) bits.push(`${tubes} × missiles`)
      if (beds) bits.push(beds)
      const feature = bits.join(' · ')
      if (cargo.cargoScu > 0) {
        item.cargoScu = cargo.cargoScu
        if (cargo.maxCrateScu > 0) item.maxCrateScu = cargo.maxCrateScu
      }
      if (feature) item.feature = feature
    }
    if (typeof json._RecordId_ === 'string' && json._RecordId_) item.uuid = json._RecordId_
    seenFiles.add(filePath)
    catalog.push(item)
    catalogByKey.set(entityClass, item)
    const recordName = String(json._RecordName_ || '').replace(/^EntityClassDefinition\./i, '').toLowerCase()
    if (recordName) catalogByKey.set(recordName, item)
  }

  const vehicleDirs = [
    join(records, 'entities/spaceships'),
    join(records, 'entities/groundvehicles'),
  ]
  const ships = []
  const seenNames = new Map()

  for (const filePath of vehicleDirs.flatMap((dir) => walkFiles(dir))) {
    const fileName = basename(filePath)
    if (!isPlayerShipFile(fileName)) continue
    const json = readJson(filePath)
    const vehicle = firstComponent(json, 'VehicleComponentParams')
    const movement = String(vehicle?.movementClass || '')
    if (!vehicle || (movement !== 'Spaceship' && movement !== 'ArcadeWheeled')) continue
    const isGroundVehicle = movement === 'ArcadeWheeled'
    const displayName = resolveName(vehicle.vehicleName, localization)
    if (!usableName(displayName)) continue
    const rawId = basename(filePath, '.json').toLowerCase()
    const fromGsSuffix = /_gs$/i.test(rawId)
    // Keep stable shop ids when CIG only ships the `*_gs` entity (Andromeda / Aquila / Hammerhead).
    const id = fromGsSuffix ? rawId.replace(/_gs$/i, '') : rawId
    const previous = seenNames.get(displayName.toLowerCase())
    // Prefer the non-_gs record when both exist; never let a _gs overwrite a bare id.
    if (previous && fromGsSuffix) continue
    if (previous && previous.length < id.length) continue

    const manufacturer = vehicle.manufacturer?.match(/scitemmanufacturer\.(\w+)\.json/i)?.[1]?.toUpperCase() || null
    const role = resolveName(vehicle.vehicleRole, localization)
    const career = resolveName(vehicle.vehicleCareer, localization)
    const xml = vehicleXml(extractedRoot, vehicle)
    const hullHp = hullHpFromXml(xml)
    const shipPortTags = vehicleItemPortTags(xml)
    const portDefs = portDefsFromXml(xml)
    for (const [name, def] of pdcPortDefs(json)) {
      if (!portDefs.has(name)) portDefs.set(name, def)
    }
    const crossSection = crossSectionFromShip(json)

    const loadout = firstComponent(json, 'SEntityComponentDefaultLoadoutParams')
    const entries = []
    walkEntries(loadout?.loadout, '', entries)
    const entryByPath = new Map(entries.map((entry) => [entry.path, entry]))
    const parentLocks = new Map()
    const parentChildPorts = new Map()
    function locksFor(entityKey) {
      const key = String(entityKey || '').toLowerCase()
      if (!key) return null
      if (parentLocks.has(key)) return parentLocks.get(key)
      const loadedParent = loadKey(key)
      const locks = loadedParent?.json ? itemPortLocks(loadedParent.json) : new Map()
      parentLocks.set(key, locks)
      return locks
    }
    function childPortsFor(entityKey, parentEntry) {
      const key = String(entityKey || '').toLowerCase()
      if (!key && !parentEntry?.entityClassReference) return null
      const cacheKey = key || String(parentEntry?.entityClassReference || '')
      if (parentChildPorts.has(cacheKey)) return parentChildPorts.get(cacheKey)
      let json = key ? loadKey(key)?.json : null
      if (!json && parentEntry?.entityClassReference) {
        json = readRef(parentEntry.entityClassReference, filePath)
      }
      const ports = json ? itemChildPorts(json) : new Map()
      parentChildPorts.set(cacheKey, ports)
      return ports
    }

    let flight = { pitch: null, yaw: null, roll: null, scmSpeed: null, boostSpeed: null, maxSpeed: null }
    let noise = 0
    let decoy = 0
    const ports = []

    for (const entry of entries) {
      const entityKey = entityKeyFromEntry(entry.entry)
      const loaded = loadKey(entityKey)
      if (loaded?.filePath.replace(/\\/g, '/').toLowerCase().includes('/countermeasures/')) {
        const counts = countermeasureCounts(loaded.json)
        noise += counts.noise
        decoy += counts.decoy
      }
      const item = catalogByKey.get(entityKey.toLowerCase()) || null
      const portDef = portDefs.get(String(entry.name || '').toLowerCase())
      const fromDef = kindFromPortDef(portDef)
      let classed = item
        ? classifyPort(entry.name, entityKey, item.kind)
        : (fromDef || classifyPort(entry.name, entityKey, null))
      if (!classed) classed = fromDef
      if (fromDef && fromDef.kind !== 'module' && classed?.kind === 'module') classed = fromDef
      const acceptTypes = (portDef?.accepts || []).map((row) => String(row.type || '').toLowerCase())
      const mixedTurret = acceptTypes.some((type) => type === 'module' || type === 'weapongun' || type === 'missilelauncher' || type === 'bomblauncher')
      if (!item && classed?.kind === 'weaponMount' && /turret/i.test(entry.name) && !/tractor|relay/i.test(entry.name) && !mixedTurret) {
        classed = { section: 'weapons', kind: 'turret' }
      }
      if (!classed) continue

      if (classed.kind === 'flight' && loaded?.json) {
        flight = { ...flight, ...flightStats(loaded.json) }
      }

      const notAComponent = acceptTypes.length > 0 && acceptTypes.every((type) => (
        type === 'display' || type === 'door' || type === 'cargo' || type === 'room' || type === 'seat' || type === 'light' || type === 'toolarm' || type === 'paint' || type === 'flair'
      ))
      if (!item?.entityClass && notAComponent) continue
      const size = item?.size || portDef?.maxSize || sizeFromName(entityKey) || sizeFromClass(entry.name) || (classed.kind === 'turret' ? 1 : 0)
      if (size <= 0 && !item?.entityClass && classed.kind !== 'turret' && classed.kind !== 'weaponMount') continue
      const shaped = shapePort(entry.name, {
        id: entry.path,
        label: portTitle(entry.name),
        section: classed.section,
        kind: classed.kind === 'missileRack' ? 'missileRack' : classed.kind,
        size,
        minSize: size,
        maxSize: size,
        defaultEntityClass: classed.kind !== 'module' && item?.kind === 'module' ? null : (item?.entityClass || null),
      }, portDefs)
      if (shaped.kind === 'turret' && !shaped.defaultEntityClass) shaped.locked = true
      const titled = resolveName(portDef?.displayName, localization)
      if (titled) shaped.label = titled
      const pdcPort = /\bpdc\b/i.test(`${shaped.portTags || ''} ${shaped.requiredTags || ''}`)
      if (!shaped.pilotWeapon && !shaped.crewTurret && !pdcPort && (shaped.kind === 'turret' || crewTurretItem(item) || /turret/i.test(String(entry.name || '')))) {
        shaped.crewTurret = true
      }
      const parentPath = entry.path.includes('/') ? entry.path.slice(0, entry.path.lastIndexOf('/')) : ''
      const parent = parentPath ? entryByPath.get(parentPath) : null
      const parentKey = parent ? entityKeyFromEntry(parent.entry) : ''
      const parentLock = parentKey ? locksFor(parentKey)?.get(entry.name.toLowerCase()) : null
      const parentPort = parent
        ? childPortsFor(parentKey, parent.entry)?.get(entry.name.toLowerCase())
        : null
      if ((parentLock?.locked || parentPort?.locked) && shaped.kind !== 'flight') shaped.locked = true
      if (parentPort) {
        const mergedTags = `${parentPort.portTags || ''} ${shaped.portTags || ''}`.trim()
        if (mergedTags) shaped.portTags = mergedTags
        if (!shaped.requiredTags && parentPort.requiredTags) shaped.requiredTags = parentPort.requiredTags
        if ((!shaped.accepts || shaped.accepts.length === 0) && parentPort.accepts?.length) {
          shaped.accepts = parentPort.accepts
        }
        if (parentPort.minSize) shaped.minSize = parentPort.minSize
        if (parentPort.maxSize) {
          shaped.maxSize = parentPort.maxSize
          shaped.size = parentPort.maxSize
        }
      }
      if (shipPortTags) {
        shaped.portTags = `${shipPortTags} ${shaped.portTags || ''}`.trim()
      }
      markUtilityPort(shaped)
      if (shaped) ports.push(shaped)
    }

    const underCrewTurret = (port) => ports.some((parent) => parent.crewTurret && port.id.startsWith(`${parent.id}/`))
    for (const port of ports) {
      if (port.crewTurret || !underCrewTurret(port)) continue
      port.crewTurret = true
      delete port.pilotWeapon
    }
    for (const port of ports) {
      if (port.section === 'utility' || port.crewTurret || port.pilotWeapon) continue
      if (port.kind === 'weapon' || port.kind === 'weaponMount') port.pilotWeapon = true
    }
    for (const port of ports) {
      if (port.section === 'utility' || port.pilotWeapon || port.crewTurret) continue
      if (ports.some((parent) => parent.pilotWeapon && port.id.startsWith(`${parent.id}/`))) port.pilotWeapon = true
    }
    for (const port of ports) delete port.crewTurret

    const cargo = cargoLimitsFromEntries(entries, loadKey, extractedRoot, filePath)
    const regen = weaponRegenFromEntity(json, extractedRoot)
    const ship = {
      id,
      uuid: typeof json._RecordId_ === 'string' ? json._RecordId_ : null,
      displayName,
      manufacturer: manufacturer ? localization[`manufacturer_Name${manufacturer}`] || manufacturer : null,
      manufacturerCode: manufacturer,
      role,
      career,
      crew: vehicle.crewSize || null,
      hullHp,
      crossSection,
      noise,
      decoy,
      damageReduction: damageReduction(vehicle),
      weaponPowerPool: weaponPowerPool(json),
      ...(regen.ammo !== 1 ? { weaponAmmoMultiplier: regen.ammo } : {}),
      ...(regen.power !== 1 ? { weaponPowerRatio: regen.power } : {}),
      cargoScu: cargo.cargoScu,
      maxCrateScu: cargo.maxCrateScu,
      ...flight,
      ports,
      ...(isGroundVehicle ? { isGroundVehicle: true } : {}),
    }
    seenNames.set(displayName.toLowerCase(), id)
    const existing = ships.findIndex((row) => row.displayName.toLowerCase() === displayName.toLowerCase())
    if (existing >= 0) ships.splice(existing, 1)
    ships.push(ship)
  }

  const modulePorts = ships.flatMap((ship) => (ship.ports || []).filter((port) => port.kind === 'module'))
  const functional = (item) => Boolean(item.feature) || (item.mounts || []).some((mount) => mount.kind === 'missileRack' || mount.kind === 'weapon')
  const shopPorts = new Set(modulePorts.filter((port) => catalog.some((item) => item.kind === 'module' && moduleFitsPort(item, port) && functional(item))))
  for (const ship of ships) {
    ship.ports = ship.ports.filter((port) => port.kind !== 'module' || shopPorts.has(port))
  }
  for (let index = catalog.length - 1; index >= 0; index -= 1) {
    const item = catalog[index]
    if (item.kind !== 'module') continue
    if ([...shopPorts].some((port) => moduleFitsPort(item, port))) continue
    catalog.splice(index, 1)
    catalogByKey.delete(item.entityClass)
  }

  finishRackKinds(catalog, catalogByKey)
  applyShipPartRules(ships, catalog)
  pruneUnlistedShopItems(ships, catalog, catalogByKey)
  ships.sort((a, b) => a.displayName.localeCompare(b.displayName))
  catalog.sort((a, b) => a.displayName.localeCompare(b.displayName))
  applyShipPartRules(ships, catalog)

  return { ships, catalog }
}

/** Add attach types, port rules, and rack tubes onto an existing catalog without rewriting item stats. */
export function enrichShipShopData(extractedRoot, ships, items) {
  const records = join(extractedRoot, 'libs/foundry/records')
  const byKey = new Map()
  const remember = (filePath) => {
    const json = readJson(filePath)
    if (!json?._RecordValue_) return
    const recordName = String(json._RecordName_ || '').replace(/^EntityClassDefinition\./i, '')
    for (const key of [basename(filePath, '.json'), recordName]) {
      if (key) byKey.set(key.toLowerCase(), filePath)
    }
  }
  for (const dir of INDEX_DIRS) walkFiles(join(records, dir)).forEach(remember)

  for (const item of items) {
    const filePath = byKey.get(String(item.entityClass || '').toLowerCase())
    if (!filePath) continue
    const json = readJson(filePath)
    if (!json) continue
    const def = attachDef(json)
    if (def?.Type) item.attachType = def.Type
    if (def?.SubType) item.attachSubType = def.SubType
    if (item.kind === 'missile') {
      const attachType = String(def?.Type || '').toLowerCase()
      const attachSubType = String(def?.SubType || '').toLowerCase()
      item.ordnance = attachType === 'bomb' ? 'bomb' : attachSubType === 'torpedo' ? 'torpedo' : 'missile'
    }
    if (item.kind === 'missileRack' || item.kind === 'weaponMount') {
      const mounts = item.kind === 'missileRack' ? missileMounts(json) : weaponMountPorts(json)
      if (mounts.length > 0) item.mounts = mounts
    }
  }

  const shipFiles = new Map()
  for (const filePath of walkFiles(join(records, 'entities/spaceships'))) {
    shipFiles.set(basename(filePath, '.json').toLowerCase(), filePath)
  }
  for (const ship of ships) {
    const filePath = shipFiles.get(String(ship.id || '').toLowerCase())
    if (!filePath) continue
    const json = readJson(filePath)
    const defs = portDefsFromXml(vehicleXml(extractedRoot, firstComponent(json, 'VehicleComponentParams')))
    for (const port of ship.ports || []) {
      const leaf = String(port.id || '').split('/').pop().toLowerCase()
      const def = defs.get(leaf)
      if (def?.accepts?.length) port.accepts = def.accepts
    }
  }
  applyShipPartRules(ships, items)
  return { ships, items }
}
