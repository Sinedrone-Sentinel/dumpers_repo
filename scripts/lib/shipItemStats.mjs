/**
 * Extra stats for ship components, ship weapons, and missiles.
 * Keys are internal. Screens use getPropertyLabel, never the raw key.
 */

function walk(node, visit) {
  if (!node || typeof node !== 'object') return
  visit(node)
  const values = Array.isArray(node) ? node : Object.values(node)
  for (const value of values) walk(value, visit)
}

function firstOfType(root, type) {
  let found = null
  walk(root, (node) => {
    if (!found && node._Type_ === type) found = node
  })
  return found
}

/** A field the game file has is kept, including 0. A missing field stays off. */
function setStat(stats, key, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return
  stats[key] = value
}

function delaySeconds(delay, unit) {
  if (typeof delay !== 'number' || !(delay > 0)) return 0
  if (unit === 'RPM') return 60 / delay
  if (unit === 'Seconds') return delay
  return 0
}

/** One pass of a fire sequence: each step waits for its delay, its own fire rate, or its charge. */
export function fireSequenceCycle(root) {
  let chosen = null
  walk(root, (node) => {
    if (chosen || !Array.isArray(node.fireActions)) return
    for (const action of node.fireActions) {
      if (action?._Type_ !== 'SWeaponActionSequenceParams' || !Array.isArray(action.sequenceEntries)) continue
      let seconds = 0
      let shots = 0
      for (const entry of action.sequenceEntries) {
        if (!entry || entry._Type_ !== 'SWeaponSequenceEntryParams') continue
        const shot = entry.weaponAction || {}
        const reps = typeof entry.repetitions === 'number' && entry.repetitions > 0 ? entry.repetitions : 1
        const delay = delaySeconds(entry.delay, entry.unit)
        const rate = typeof shot.fireRate === 'number' && shot.fireRate > 0 ? 60 / shot.fireRate : 0
        const charge = (Number(shot.chargeTime) || 0) + (Number(shot.cooldownTime) || 0)
        const one = Math.max(delay, rate, charge)
        if (one <= 0) continue
        seconds += one * reps
        shots += reps
      }
      if (shots > 0 && seconds > 0) {
        chosen = { shots, seconds }
        return
      }
    }
  })
  return chosen
}

/** Keep a cycle only when it is slower than firing every shot at the stored fire rate. */
export function applyWeaponCycle(stats, cycle) {
  if (!stats || !cycle || cycle.shots <= 0 || cycle.seconds <= 0) return stats
  const rate = stats.Weapon_Firerate || 0
  const plain = rate > 0 ? (cycle.shots * 60) / rate : Number.POSITIVE_INFINITY
  if (cycle.seconds <= plain * 1.001) return stats
  stats.Weapon_CycleShots = cycle.shots
  stats.Weapon_CycleSeconds = Math.round(cycle.seconds * 1e6) / 1e6
  return stats
}

/** First positive value of a field, else the first value at all, else undefined. */
function firstNumber(root, key) {
  let positive
  let any
  walk(root, (node) => {
    const value = node?.[key]
    if (typeof value !== 'number') return
    if (any === undefined) any = value
    if (positive === undefined && value > 0) positive = value
  })
  return positive ?? any
}

function ammoNumber(ammoJson, key) {
  let found = 0
  walk(ammoJson, (node) => {
    if (typeof node?.[key] === 'number') found = Math.max(found, node[key])
  })
  return found
}

function ammoJsonSpeed(ammoJson) {
  return ammoNumber(ammoJson, 'speed')
}

function ammoJsonLifetime(ammoJson) {
  return ammoNumber(ammoJson, 'lifetime')
}

const WEAPON_DAMAGE_FIELDS = [
  ['DamagePhysical', 'Weapon_Damage_Physical'],
  ['DamageEnergy', 'Weapon_Damage_Energy'],
  ['DamageDistortion', 'Weapon_Damage_Distortion'],
]

const EXPLOSION_DAMAGE_FIELDS = [
  ['DamagePhysical', 'Explosion_Damage_Physical'],
  ['DamageEnergy', 'Explosion_Damage_Energy'],
  ['DamageDistortion', 'Explosion_Damage_Distortion'],
  ['DamageThermal', 'Explosion_Damage_Thermal'],
  ['DamageBiochemical', 'Explosion_Damage_Biochemical'],
  ['DamageStun', 'Explosion_Damage_Stun'],
]

/** The first damage block that deals damage, else the first damage block in the file. */
function ammoDamage(ammoJson) {
  let dealing = null
  let first = null
  walk(ammoJson, (node) => {
    if (!WEAPON_DAMAGE_FIELDS.some(([field]) => typeof node[field] === 'number')) return
    if (!first) first = node
    if (!dealing && WEAPON_DAMAGE_FIELDS.some(([field]) => node[field] > 0)) dealing = node
  })
  return dealing || first
}

/** Sets each weapon damage type the block has, and their total. Returns the total, or undefined. */
function setWeaponDamage(stats, info) {
  if (!info) return undefined
  let total
  for (const [field, key] of WEAPON_DAMAGE_FIELDS) {
    const value = info[field]
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    stats[key] = value
    total = (total ?? 0) + value
  }
  setStat(stats, 'Weapon_Damage', total)
  return total
}

const ORDNANCE_TYPES = ['SCItemMissileParams', 'SCItemBombParams', 'SCItemSpaceMineParams']

function isOrdnance(root) {
  return ORDNANCE_TYPES.some((type) => firstOfType(root, type))
}

function isArmed(root) {
  return Boolean(firstOfType(root, 'SCItemWeaponComponentParams')) || isOrdnance(root)
}

/**
 * @param {object} json entity record
 * @param {{ readRef?: (ref: string) => object | null }} [options]
 */
export function extractShipItemStats(json, options = {}) {
  const stats = {}
  const root = json?._RecordValue_ ?? json
  if (!root) return stats

  const shield = firstOfType(root, 'SCItemShieldGeneratorParams')
  if (shield) {
    setStat(stats, 'Shield_Maxhealth', shield.MaxShieldHealth)
    setStat(stats, 'Shield_Regen', shield.MaxShieldRegen)
    setStat(stats, 'Shield_DamagedRegenDelay', shield.DamagedRegenDelay)
    setStat(stats, 'Shield_DownedRegenDelay', shield.DownedRegenDelay)
  }

  const distortion = firstOfType(root, 'SDistortionParams')
  if (shield && distortion) setStat(stats, 'Shield_DistortionHealth', distortion.Maximum)

  const signatureParams = firstOfType(root, 'SSCSignatureSystemBaseSignatureParams')
  const signatureValues = signatureParams?.signatures
  if (Array.isArray(signatureValues)) {
    const signatureKeys = ['Signature_CrossSection', 'Signature_Infrared', 'Signature_Electromagnetic']
    signatureKeys.forEach((key, index) => setStat(stats, key, signatureValues[index]))
  }

  const powerRange = firstOfType(root, 'PowerRangeParams')
  if (powerRange?.high?.registerRange) setStat(stats, 'Component_PowerSegments', powerRange.high.start)
  for (const [band, prefix] of [['low', 'Low'], ['medium', 'Med'], ['high', 'High']]) {
    const row = powerRange?.[band]
    if (!row?.registerRange || typeof row.start !== 'number' || typeof row.modifier !== 'number') continue
    stats[`Power_${prefix}Start`] = row.start
    stats[`Power_${prefix}Mod`] = row.modifier
  }

  const quantum = firstOfType(root, 'SCItemQuantumDriveParams')
  if (quantum) {
    setStat(stats, 'Quantum_Speed', quantum.params?.driveSpeed)
    setStat(stats, 'Quantum_Fuelrequirement', quantum.quantumFuelRequirement)
  }

  const radar = firstOfType(root, 'SCItemRadarComponentParams')
  const aim = radar?.aimAssist
  if (aim) {
    setStat(stats, 'Radar_DistanceMin', aim.distanceMinAssignment)
    setStat(stats, 'Radar_DistanceMax', aim.distanceMaxAssignment)
  }

  const regen = firstOfType(root, 'SWeaponRegenConsumerParams')
  if (regen) {
    setStat(stats, 'Weapon_CapacitorShots', regen.maxAmmoLoad)
    setStat(stats, 'Weapon_RegenPerSec', regen.maxRegenPerSec)
    setStat(stats, 'Weapon_RegenCooldown', regen.regenerationCooldown)
    setStat(stats, 'Weapon_RequestedAmmo', regen.requestedAmmoLoad)
    setStat(stats, 'Weapon_RegenCost', regen.regenerationCostPerBullet)
  }

  const isLarger = (value, current) => typeof value === 'number' && (current === undefined || value > current)
  let fireRate
  let pellets
  let heat
  let spread
  let chargeTime
  let cooldownTime
  let sequenceDelay
  walk(root, (node) => {
    const type = String(node._Type_ || '')
    if (type === 'SWeaponActionFireChargedParams') {
      if (isLarger(node.chargeTime, chargeTime)) chargeTime = node.chargeTime
      if (isLarger(node.cooldownTime, cooldownTime)) cooldownTime = node.cooldownTime
    }
    if (type === 'SWeaponSequenceEntryParams' && node.unit === 'Seconds' && isLarger(node.delay, sequenceDelay)) {
      sequenceDelay = node.delay
    }
    if (!type.startsWith('SWeaponActionFire')) return
    if (isLarger(node.fireRate, fireRate)) {
      fireRate = node.fireRate
      if (typeof node.heatPerShot === 'number') heat = node.heatPerShot
      const pelletCount = node.launchParams?.pelletCount
      if (typeof pelletCount === 'number') pellets = pelletCount
      const spreadMin = node.launchParams?.spreadParams?.min
      if (typeof spreadMin === 'number') spread = spreadMin
    }
  })
  setStat(stats, 'Weapon_Firerate', fireRate)
  setStat(stats, 'Weapon_HeatPerShot', heat)
  setStat(stats, 'Weapon_Spread', spread)
  setStat(stats, 'Weapon_ChargeTime', chargeTime)
  setStat(stats, 'Weapon_CooldownTime', cooldownTime)
  setStat(stats, 'Weapon_SequenceDelay', sequenceDelay)
  setStat(stats, 'Weapon_Pellets', pellets)

  const heatParams = firstOfType(root, 'SWeaponSimplifiedHeatParams')
  if (heatParams) {
    setStat(stats, 'Weapon_Overheat', heatParams.overheatTemperature)
    setStat(stats, 'Weapon_Cooling', heatParams.coolingPerSecond)
    setStat(stats, 'Weapon_OverheatFix', heatParams.overheatFixTime)
    setStat(stats, 'Weapon_OverheatResume', heatParams.temperatureAfterOverheatFix)
  }

  const ammo = firstOfType(root, 'SAmmoContainerComponentParams')
  if (ammo) {
    setStat(stats, 'Weapon_Ammo', ammo.maxAmmoCount)
    if (ammo.ammoParamsRecord && options.readRef) {
      const ammoJson = options.readRef(ammo.ammoParamsRecord)
      setWeaponDamage(stats, ammoDamage(ammoJson))
      const ammoRoot = ammoJson?._RecordValue_
      const speed = ammoRoot?.speed || ammoJsonSpeed(ammoJson)
      const lifetime = ammoRoot?.lifetime || ammoJsonLifetime(ammoJson)
      if (speed) setStat(stats, 'Weapon_Speed', speed)
      if (speed && lifetime) setStat(stats, 'Weapon_Range', Math.round(speed * lifetime))
      const penetration = firstNumber(ammoJson, 'basePenetrationDistance')
      setStat(stats, 'Weapon_Penetration', penetration)
    }
  }

  const armed = isArmed(root)
  if (armed && !(stats.Weapon_Damage > 0)) {
    const direct = ammoDamage(root)
    const dealsDamage = direct && WEAPON_DAMAGE_FIELDS.some(([field]) => direct[field] > 0)
    if (dealsDamage || (isOrdnance(root) && stats.Weapon_Damage === undefined)) setWeaponDamage(stats, direct)
  }

  if (!armed) {
    let explosion = null
    walk(root, (node) => {
      if (!explosion && node.hitType === 'explosion' && node.damage?._Type_ === 'DamageInfo') explosion = node.damage
    })
    if (explosion) {
      for (const [field, key] of EXPLOSION_DAMAGE_FIELDS) setStat(stats, key, explosion[field])
    }
  }

  if (!stats.Weapon_Speed) {
    const guidance = firstOfType(root, 'SGuidanceAndControlParams')
    if (typeof guidance?.linearSpeed === 'number') setStat(stats, 'Weapon_Speed', guidance.linearSpeed)
  }

  const health = firstOfType(root, 'SHealthComponentParams')
  if (health && health.Health > 1) setStat(stats, 'Health_Maxhealth', health.Health)

  const armor = firstOfType(root, 'SCItemVehicleArmorParams')
  if (armor && health?.Health > 1) setStat(stats, 'Armor_Health', health.Health)
  if (armor?.damageMultiplier) {
    const physical = armor.damageMultiplier.DamagePhysical
    const energy = armor.damageMultiplier.DamageEnergy
    if (typeof physical === 'number') stats.Armor_PhysicalReduction = (1 - physical) * 100
    if (typeof energy === 'number') stats.Armor_EnergyReduction = (1 - energy) * 100
  }
  if (armor) {
    const signalPercent = (multiplier) => (
      typeof multiplier === 'number' ? Math.round((multiplier - 1) * 1000) / 10 : null
    )
    const infrared = signalPercent(armor.signalInfrared)
    const electromagnetic = signalPercent(armor.signalElectromagnetic)
    const crossSection = signalPercent(armor.signalCrossSection)
    if (infrared != null) stats.Armor_SignalIr = infrared
    if (electromagnetic != null) stats.Armor_SignalEm = electromagnetic
    if (crossSection != null) stats.Armor_SignalCs = crossSection
    const deflection = armor.armorDeflection?.deflectionValue
    if (typeof deflection?.DamagePhysical === 'number') stats.Armor_DeflectionPhysical = deflection.DamagePhysical
    if (typeof deflection?.DamageEnergy === 'number') stats.Armor_DeflectionEnergy = deflection.DamageEnergy
  }

  const shieldParams = firstOfType(root, 'SCItemShieldGeneratorParams')
  const shieldResistance = shieldParams?.ShieldResistance
  if (Array.isArray(shieldResistance)) {
    const physical = shieldResistance[0]?.Max
    const energy = shieldResistance[1]?.Max
    if (typeof physical === 'number') stats.Shield_PhysicalReduction = physical * 100
    if (typeof energy === 'number') stats.Shield_EnergyReduction = energy * 100
  }
  const shieldTracks = [['Phys', 0], ['Energy', 1], ['Distort', 2]]
  for (const [name, index] of shieldTracks) {
    const resist = shieldResistance?.[index]
    const absorb = shieldParams?.ShieldAbsorption?.[index]
    if (typeof resist?.Min === 'number') stats[`Shield_${name}ResistMin`] = resist.Min
    if (typeof resist?.Max === 'number') stats[`Shield_${name}ResistMax`] = resist.Max
    if (typeof absorb?.Min === 'number') stats[`Shield_${name}AbsorbMin`] = absorb.Min
    if (typeof absorb?.Max === 'number') stats[`Shield_${name}AbsorbMax`] = absorb.Max
  }

  let powerSegments
  walk(root, (node) => {
    const drawsPower = node._Type_ === 'ItemResourceDeltaConsumption' || node._Type_ === 'ItemResourceDeltaConversion'
    if (drawsPower && node.consumption?.resource === 'Power') {
      const amount = node.consumption.resourceAmountPerSecond
      if (amount?._Type_ === 'SStandardResourceUnit') setStat(stats, 'Weapon_Power', amount.standardResourceUnits)
      if (amount?._Type_ === 'SPowerSegmentResourceUnit' && isLarger(amount.units, powerSegments)) {
        powerSegments = amount.units
      }
    }
    if (node._Type_ === 'ItemResourceSignatureParams') {
      setStat(stats, 'Weapon_Em', node.EMSignature?.nominalSignature)
      setStat(stats, 'Signature_Em', node.EMSignature?.nominalSignature)
      setStat(stats, 'Signature_Ir', node.IRSignature?.nominalSignature)
    }
    if (node._Type_ === 'ItemResourceDeltaConsumption' || node._Type_ === 'ItemResourceDeltaConversion') {
      const units = node.consumption?.resource === 'Power' && node.consumption.resourceAmountPerSecond?._Type_ === 'SPowerSegmentResourceUnit'
        ? node.consumption.resourceAmountPerSecond.units
        : 0
      const fraction = node.minimumConsumptionFraction
      if (units > 0 && typeof fraction === 'number' && fraction > 0) {
        const minimum = Math.max(1, Math.round(units * fraction))
        if (!stats.Power_Min || minimum < stats.Power_Min) stats.Power_Min = minimum
      }
    }
    if (node._Type_ !== 'ItemResourceDeltaGeneration' && node._Type_ !== 'ItemResourceDeltaConversion') return
    const gen = node.generation
    const amount = gen?.resourceAmountPerSecond
    if (gen?.resource === 'Power' && amount?._Type_ === 'SPowerSegmentResourceUnit') {
      setStat(stats, 'Itemresource_Powergeneration', amount.units)
    }
    if (gen?.resource === 'Coolant' && amount?._Type_ === 'SStandardResourceUnit') {
      setStat(stats, 'Itemresource_Coolantgeneration', amount.standardResourceUnits)
    }
  })
  setStat(stats, 'Power_Segments', powerSegments)

  walk(root, (node) => {
    if (node._Type_ === 'EntityTemperature') {
      const signature = node.signatureParams
      if (!signature?.enable) return
      stats.Temp_Enabled = 1
      setStat(stats, 'Temp_IrPerDegree', signature.temperatureToIR)
      setStat(stats, 'Temp_IrMinimum', signature.minimumTemperatureForIR)
      const thermal = node.itemResourceParams
      setStat(stats, 'Temp_MinCooling', thermal?.minCoolingTemperature)
      setStat(stats, 'Temp_Overheat', thermal?.overheatTemperature)
      const heats = Array.isArray(thermal?.stateHeatGenerationValues) ? thermal.stateHeatGenerationValues : []
      const hottest = heats.reduce((max, row) => Math.max(max, row?.baselineTemperatureChange || 0), 0)
      setStat(stats, 'Temp_Heat', hottest)
    }
    if (node._Type_ !== 'ItemResourceState' || !Array.isArray(node.deltas)) return
    const dynamic = node.deltas.some((delta) => delta?.dynamicAmountOverride?._Type_ === 'ItemResourceDynamicAmountCoolant')
    if (!dynamic) return
    stats.Coolant_Dynamic = 1
    let draw = 0
    for (const delta of node.deltas) {
      const amount = delta?.consumption?.resource === 'Power'
        ? delta.consumption.resourceAmountPerSecond
        : delta?.generation?.resource === 'Power'
          ? delta.generation.resourceAmountPerSecond
          : null
      const units = amount?.units || amount?.standardResourceUnits || 0
      if (units > draw) draw = units
    }
    if (draw > (stats.Coolant_PowerDraw || 0)) stats.Coolant_PowerDraw = draw
  })

  applyMiningLaser(stats, root)
  applyWeaponCycle(stats, fireSequenceCycle(root))
  return stats
}

const MINING_DAMAGE_TYPES = [
  ['DamagePhysical', 'Physical'],
  ['DamageEnergy', 'Energy'],
  ['DamageDistortion', 'Distortion'],
  ['DamageThermal', 'Thermal'],
  ['DamageBiochemical', 'Biochemical'],
  ['DamageStun', 'Stun'],
]

const MINING_MODIFIERS = [
  ['laserInstability', 'Mining_Instability'],
  ['resistanceModifier', 'Mining_Resistance'],
  ['optimalChargeWindowSizeModifier', 'Mining_OptimalWindow'],
  ['optimalChargeWindowRateModifier', 'Mining_OptimalWindowRate'],
  ['shatterdamageModifier', 'Mining_ShatterDamage'],
  ['clusterFactorModifier', 'Mining_ClusterFactor'],
  ['catastrophicChargeWindowRateModifier', 'Mining_CatastrophicWindowRate'],
]

/** Laser beam versus extractor beam. A mining laser carries one of each. */
function miningBeamRole(beam) {
  const hit = beam?.hitType
  const tag = beam?.mannequinTag?.tag
  if (hit === 'Extraction' || tag === 'tractor') return 'extractor'
  if (hit === 'ElectricArc' || tag === 'laser') return 'laser'
  return null
}

/**
 * Records both mining beams under their own names. Weapon_Damage stays equal to
 * the laser beam so crafting quality still scales it, and the generic weapon
 * damage keys are removed so the extractor is not shown as Energy Damage.
 */
function applyMiningLaser(stats, root) {
  const mining = firstOfType(root, 'SEntityComponentMiningLaserParams')
  if (!mining) return false
  const beams = { laser: null, extractor: null }
  walk(root, (node) => {
    if (node._Type_ !== 'SWeaponActionFireBeamParams') return
    const role = miningBeamRole(node)
    if (role && !beams[role]) beams[role] = node
  })

  for (const [role, beam] of Object.entries(beams)) {
    if (!beam) continue
    const prefix = role === 'laser' ? 'Mining_Laser' : 'Mining_Extractor'
    const info = beam.damagePerSecond?._Type_ === 'DamageInfo' ? beam.damagePerSecond : null
    let total
    if (info) {
      for (const [field, name] of MINING_DAMAGE_TYPES) {
        const value = info[field]
        if (typeof value !== 'number' || !Number.isFinite(value)) continue
        stats[`${prefix}Damage_${name}`] = value
        total = (total ?? 0) + value
      }
    }
    setStat(stats, `${prefix}Damage`, total)
    setStat(stats, `${prefix}OptimalRange`, beam.fullDamageRange)
    setStat(stats, `${prefix}MaxRange`, beam.zeroDamageRange)
    setStat(stats, `${prefix}Heat`, beam.heatPerSecond)
  }

  for (const [field, key] of MINING_MODIFIERS) setStat(stats, key, mining.miningLaserModifiers?.[field]?.value)
  setStat(stats, 'Mining_Filter', mining.filterParams?.filterModifier?.value)
  setStat(stats, 'Mining_ThrottleSpeed', mining.throttleLerpSpeed)
  setStat(stats, 'Mining_ThrottleMin', mining.throttleMinimum)

  if (typeof stats.Mining_LaserDamage === 'number') {
    stats.Weapon_Damage = stats.Mining_LaserDamage
    delete stats.Weapon_Damage_Physical
    delete stats.Weapon_Damage_Energy
    delete stats.Weapon_Damage_Distortion
  }
  return true
}

/** Burst damage per second. A sequenced gun uses its own shot waits before the fire rate. */
export function weaponBurstDps(stats) {
  if (!stats) return 0
  const damage = stats.Weapon_Damage || 0
  const rate = stats.Weapon_Firerate || 0
  const pellets = stats.Weapon_Pellets || 1
  if (damage <= 0) return 0
  const cycleShots = stats.Weapon_CycleShots || 0
  const cycleSeconds = stats.Weapon_CycleSeconds || 0
  if (cycleShots > 0 && cycleSeconds > 0) return (damage * pellets * cycleShots) / cycleSeconds
  const rpmInterval = rate > 0 ? 60 / rate : 0
  const charge = (stats.Weapon_ChargeTime || 0) + (stats.Weapon_CooldownTime || 0) + (stats.Weapon_SequenceDelay || 0)
  if (charge <= 0) {
    if (rate <= 0) return 0
    return (damage * pellets * rate) / 60
  }
  const interval = Math.max(rpmInterval, charge)
  if (interval <= 0) return 0
  return (damage * pellets) / interval
}
