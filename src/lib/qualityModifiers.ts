/**
 * Quality modifier calculation utilities for blueprint simulation.
 * Allows users to see how resource quality affects final item stats.
 */

import { getResourceBandDetails } from './qualityBands'

export interface Modifier {
  gameplayProperty: string
  startQuality: number
  endQuality: number
  modifierAtStart: number
  modifierAtEnd: number
  isIntegerAdditive?: boolean
}

/** Raw modifier shape from game-blueprints.json (parse-extracted-data.mjs output) */
export interface RawModifier {
  gameplayProperty?: string
  property?: string
  startQuality?: number
  endQuality?: number
  modifierAtStart?: number
  modifierAtEnd?: number
  baseAmount?: number
  perQuality?: number
  additiveAtStart?: number
  additiveAtEnd?: number
  additiveModifierAtStart?: number
  additiveModifierAtEnd?: number
  isIntegerAdditive?: boolean
}

/**
 * Normalize modifier data from either legacy or parsed game-file format.
 * Legacy: gameplayProperty + modifierAtStart/modifierAtEnd
 * Parsed: property + baseAmount/perQuality
 */
export function normalizeModifier(raw: RawModifier | Modifier | null | undefined): Modifier | null {
  if (!raw) return null

  const gameplayProperty = raw.gameplayProperty ?? raw.property
  if (!gameplayProperty) return null

  const startQuality = raw.startQuality ?? 0
  const endQuality = raw.endQuality ?? 1000
  const range = endQuality - startQuality

  if (raw.isIntegerAdditive) {
    const start =
      raw.additiveAtStart ??
      raw.additiveModifierAtStart ??
      raw.modifierAtStart ??
      raw.baseAmount ??
      0
    const end =
      raw.additiveAtEnd ??
      raw.additiveModifierAtEnd ??
      raw.modifierAtEnd ??
      start
    return {
      gameplayProperty,
      startQuality,
      endQuality,
      modifierAtStart: start,
      modifierAtEnd: end,
      isIntegerAdditive: true,
    }
  }

  if (raw.modifierAtStart !== undefined && raw.modifierAtEnd !== undefined) {
    return {
      gameplayProperty,
      startQuality,
      endQuality,
      modifierAtStart: raw.modifierAtStart,
      modifierAtEnd: raw.modifierAtEnd,
    }
  }

  if (raw.baseAmount !== undefined && raw.perQuality !== undefined && range !== 0) {
    return {
      gameplayProperty,
      startQuality,
      endQuality,
      modifierAtStart: raw.baseAmount,
      modifierAtEnd: raw.baseAmount + raw.perQuality * range,
    }
  }

  if (raw.baseAmount !== undefined) {
    return {
      gameplayProperty,
      startQuality,
      endQuality,
      modifierAtStart: raw.baseAmount,
      modifierAtEnd: raw.baseAmount,
    }
  }

  return null
}

export function normalizeModifiers(
  modifiers: Array<RawModifier | Modifier> | undefined
): Modifier[] {
  if (!modifiers?.length) return []
  return modifiers
    .map(normalizeModifier)
    .filter((mod): mod is Modifier => mod !== null)
}

export interface QualityStepLine {
  key: string
  text: string
  active: boolean
}

function formatStepNumber(value: number, additive: boolean): string {
  if (additive) {
    const rounded = Math.round(value)
    return rounded > 0 ? `+${rounded}` : String(rounded)
  }
  const rounded = Math.round(value * 1000) / 1000
  return `x${rounded}`
}

function formatStepValue(mod: Modifier): string {
  const flat = Math.abs(mod.modifierAtStart - mod.modifierAtEnd) < 0.0001
  const start = formatStepNumber(mod.modifierAtStart, !!mod.isIntegerAdditive)
  if (flat) return start
  const end = formatStepNumber(mod.modifierAtEnd, !!mod.isIntegerAdditive)
  return `${start} → ${end}`
}

function oreBandsForStep(resourceName: string | undefined, start: number, end: number): string {
  if (!resourceName) return ''
  const bands = getResourceBandDetails(resourceName)
  if (!bands?.length) return ''
  const hits = bands.filter((band) => band.mappedValue >= start && band.mappedValue <= end)
  if (!hits.length) return ''
  return ` · ${hits.map((band) => `${band.start}–${band.end}`).join(', ')}`
}

/** Every crafting range for a material. A flat step is one value. A slope keeps its own ends. */
export function formatQualityStepLines(
  modifiers: Array<RawModifier | Modifier> | undefined,
  resourceName?: string,
  quality?: number,
): QualityStepLine[] {
  const normalized = normalizeModifiers(modifiers)
  const byProperty = new Map<string, Modifier[]>()
  for (const mod of normalized) {
    const key = mod.gameplayProperty.toLowerCase()
    const list = byProperty.get(key) ?? []
    list.push(mod)
    byProperty.set(key, list)
  }
  const lines: QualityStepLine[] = []
  for (const mods of byProperty.values()) {
    const ordered = [...mods].sort((a, b) => a.startQuality - b.startQuality || a.endQuality - b.endQuality)
    const label = getPropertyLabel(ordered[0].gameplayProperty)
    for (const mod of ordered) {
      const active = quality != null && quality >= mod.startQuality && quality <= mod.endQuality
      lines.push({
        key: `${mod.gameplayProperty}:${mod.startQuality}-${mod.endQuality}`,
        text: `${label} Q${mod.startQuality}–${mod.endQuality}: ${formatStepValue(mod)}${oreBandsForStep(resourceName, mod.startQuality, mod.endQuality)}`,
        active,
      })
    }
  }
  return lines
}

export interface SlotModifierResult {
  property: string
  propertyLabel: string
  modifier: number
  percentChange: number
  /** Flat stat delta from LinearIntegerAdditive crafting ranges */
  additiveAmount?: number
  isIntegerAdditive?: boolean
}

export interface AggregatedModifier {
  property: string
  propertyLabel: string
  combinedModifier: number
  percentChange: number
  additiveChange?: number
  baseValue?: number
  finalValue?: number
  isIntegerAdditive?: boolean
}

const PROPERTY_LABELS: Record<string, string> = {
  'Health_Maxhealth': 'Integrity',
  'Shield_Maxhealth': 'Max Shield',
  'Armor_Damagemitigation': 'Damage Mitigation',
  'Armor_Temperaturemin': 'Min Temperature',
  'Armor_Temperaturemax': 'Max Temperature',
  'Armor_Radiationdissipation': 'Radiation Dissipation',
  'Armor_Radiationcapacity': 'Radiation Capacity',
  'Weapon_Damage': 'Damage',
  'Weapon_Damage_Override_Laser': 'Mining Power',
  'Mining_ExtractionPower': 'Extraction Power',
  'Mining_OptimalRange': 'Optimal Range (m)',
  'Mining_MaxRange': 'Max Range (m)',
  'Mining_LaserDamage': 'Laser Damage',
  'Mining_LaserDamage_Physical': 'Laser Physical Damage',
  'Mining_LaserDamage_Energy': 'Laser Energy Damage',
  'Mining_LaserDamage_Distortion': 'Laser Distortion Damage',
  'Mining_LaserDamage_Thermal': 'Laser Thermal Damage',
  'Mining_LaserDamage_Biochemical': 'Laser Biochemical Damage',
  'Mining_LaserDamage_Stun': 'Laser Stun Damage',
  'Mining_LaserOptimalRange': 'Laser Optimal Range (m)',
  'Mining_LaserMaxRange': 'Laser Max Range (m)',
  'Mining_LaserHeat': 'Laser Heat per Second',
  'Mining_ExtractorDamage': 'Extractor Damage',
  'Mining_ExtractorDamage_Physical': 'Extractor Physical Damage',
  'Mining_ExtractorDamage_Energy': 'Extractor Energy Damage',
  'Mining_ExtractorDamage_Distortion': 'Extractor Distortion Damage',
  'Mining_ExtractorDamage_Thermal': 'Extractor Thermal Damage',
  'Mining_ExtractorDamage_Biochemical': 'Extractor Biochemical Damage',
  'Mining_ExtractorDamage_Stun': 'Extractor Stun Damage',
  'Mining_ExtractorOptimalRange': 'Extractor Optimal Range (m)',
  'Mining_ExtractorMaxRange': 'Extractor Max Range (m)',
  'Mining_ExtractorHeat': 'Extractor Heat per Second',
  'Mining_Instability': 'Instability',
  'Mining_Resistance': 'Resistance',
  'Mining_OptimalWindow': 'Optimal Window',
  'Mining_OptimalWindowRate': 'Optimal Window Rate',
  'Mining_ShatterDamage': 'Shatter Damage',
  'Mining_ClusterFactor': 'Cluster Factor',
  'Mining_CatastrophicWindowRate': 'Catastrophic Window Rate',
  'Mining_Filter': 'Filter',
  'Mining_ThrottleSpeed': 'Throttle Lerp Speed',
  'Mining_ThrottleMin': 'Throttle Min',
  'Weapon_Range': 'Effective Range (m)',
  'Weapon_MagazineSize': 'Magazine Size',
  'Weapon_Recoil_Smoothness': 'Recoil Smoothness',
  'Weapon_Recoil_Handling': 'Recoil Handling',
  'Weapon_Recoil_Kick': 'Recoil Kick',
  'Weapon_Firerate': 'Fire Rate',
  'Weapon_HeatPerShot': 'Heat per Shot',
  'Weapon_Pellets': 'Pellets',
  'Weapon_Ammo': 'Ammo',
  'Weapon_Damage_Physical': 'Physical Damage',
  'Weapon_Damage_Energy': 'Energy Damage',
  'Weapon_Damage_Distortion': 'Distortion Damage',
  'Missile_Damage': 'Missile Damage',
  'Shield_Regen': 'Shield Regen',
  'Shield_DamagedRegenDelay': 'Damaged Regen Delay',
  'Shield_DownedRegenDelay': 'Downed Regen Delay',
  'Shield_DistortionHealth': 'Distortion Health',
  'Component_PowerSegments': 'Power Segments',
  'Armor_Health': 'Armor',
  'Armor_PhysicalReduction': 'Physical Damage Reduction',
  'Armor_EnergyReduction': 'Energy Damage Reduction',
  'Armor_DeflectionPhysical': 'Physical Deflection',
  'Armor_DeflectionEnergy': 'Energy Deflection',
  'Armor_SignalEm': 'EM Signature',
  'Armor_SignalIr': 'IR Signature',
  'Armor_SignalCs': 'Cross-Section',
  'Power_Segments': 'Power Draw',
  'Power_LowStart': 'Low Power Pips',
  'Power_MedStart': 'Medium Power Pips',
  'Power_HighStart': 'High Power Pips',
  'Power_LowMod': 'Low Power Output',
  'Power_MedMod': 'Medium Power Output',
  'Power_HighMod': 'High Power Output',
  'Weapon_Penetration': 'Penetration',
  'Weapon_Speed': 'Projectile Speed',
  'Weapon_Power': 'Power Draw',
  'Weapon_Em': 'EM Signature',
  'Signature_CrossSection': 'Cross-Section Signature',
  'Signature_Infrared': 'Infrared Signature',
  'Signature_Electromagnetic': 'Electromagnetic Signature',
  'Flight_Pitch': 'Pitch',
  'Flight_Yaw': 'Yaw',
  'Flight_Roll': 'Roll',
  'Flight_ScmSpeed': 'SCM Speed',
  'Flight_BoostSpeed': 'Boost Speed',
  'Flight_MaxSpeed': 'Max Speed',
  'Weapon_Spread': 'Spread',
  'Weapon_Reloadspeed': 'Reload Speed',
  'Itemresource_Coolantgeneration': 'Coolant Generation',
  'Itemresource_Powergeneration': 'Power Pips',
  'Quantum_Speed': 'Quantum Speed',
  'Quantum_Fuelrequirement': 'Fuel Requirement',
  'Radar_Minaimassistdistance': 'Min Aim Assist Distance',
  'Radar_Maxaimassistdistance': 'Max Aim Assist Distance',
  'Radar_DistanceMin': 'Radar Distance Min',
  'Radar_DistanceMax': 'Radar Distance Max',
  'Shield_PhysicalReduction': 'Shield Physical Reduction',
  'Shield_EnergyReduction': 'Shield Energy Reduction',
  'Signature_Em': 'EM Signature',
  'Signature_Ir': 'Signature IR',
  'Temp_Enabled': 'Temp Enabled',
  'Temp_IrPerDegree': 'Temp IR Per Degree',
  'Temp_IrMinimum': 'Temp IR Minimum',
  'Temp_MinCooling': 'Temp Min Cooling',
  'Temp_Overheat': 'Temp Overheat',
  'Temp_Heat': 'Temp Heat',
  'Coolant_PowerDraw': 'Coolant Power Draw',
  'Coolant_Dynamic': 'Coolant Dynamic',
  'Power_Min': 'Power Min',
  'Flight_BoostBackward': 'Flight Boost Backward',
  'Weapon_CapacitorShots': 'Weapon Capacitor Shots',
  'Weapon_RegenPerSec': 'Weapon Regen Per Sec',
  'Weapon_ChargeTime': 'Weapon Charge Time',
  'Weapon_CooldownTime': 'Weapon Cooldown Time',
  'Weapon_SequenceDelay': 'Weapon Sequence Delay',
  'Weapon_Overheat': 'Weapon Overheat',
  'Weapon_Cooling': 'Weapon Cooling',
  'Weapon_OverheatFix': 'Weapon Overheat Fix',
  'Weapon_CycleShots': 'Weapon Cycle Shots',
  'Weapon_CycleSeconds': 'Weapon Cycle Seconds',
  'Emp_Charge': 'EMP Charge',
  'Emp_Damage': 'EMP Damage',
  'Emp_Radius': 'EMP Radius',
  'Emp_Cooldown': 'EMP Cooldown',
  'Explosion_Damage_Physical': 'Explosion Physical Damage',
  'Explosion_Damage_Energy': 'Explosion Energy Damage',
  'Explosion_Damage_Distortion': 'Explosion Distortion Damage',
  'Explosion_Damage_Thermal': 'Explosion Thermal Damage',
  'Explosion_Damage_Biochemical': 'Explosion Biochemical Damage',
  'Explosion_Damage_Stun': 'Explosion Stun Damage',
  'Weapon_Hullscraping_Efficiency': 'Scraping Efficiency (%)',
  'Weapon_Hullscraping_Radius': 'Scraping Radius (m)',
  'Weapon_Hullscraping_Speed': 'Scraping Speed',
  'Weapon_Tractor_Fullstrengthdist': 'Tractor Full Strength Distance',
  'Weapon_Tractor_Maxdist': 'Tractor Max Distance',
  'Weapon_Tractor_Force': 'Tractor Force',
  'Weapon_Tractor_Maxvolume': 'Tractor Max Volume',
  'Cargo_Capacity_Scu': 'Capacity (SCU)',
  'Fuel_Hydrogenflow': 'Hydrogen Flow (SCU/s)',
  'Fuel_Quantumflow': 'Quantum Fuel Flow (SCU/s)',
}

/**
 * Stats where LOWER values are better (inverted color coding).
 * For these, a negative percentage is good (green) and positive is bad (red).
 */
const LOWER_IS_BETTER_STATS = new Set([
  'weapon_recoil_kick',
  'weapon_spread',
  'quantum_fuelrequirement',
  'shield_damagedregendelay',
  'shield_downedregendelay',
  'weapon_heatpershot',
  'armor_signalem',
  'armor_signalir',
  'armor_signalcs',
  'power_segments',
  'weapon_recoil_handling',
  'weapon_recoil_smoothness',
  'armor_temperaturemin',
])

/**
 * Check if a stat is one where lower values are better.
 */
export function isLowerBetter(property: string | null | undefined): boolean {
  if (!property) return false
  return LOWER_IS_BETTER_STATS.has(statKeyFromPropertyOrLabel(property))
}

/**
 * Recoil stats are a factor on the gun's own recoil (base 1). CIG shows Kick as the
 * percent change and Handling / Smoothness as the negated percent change, so a
 * 0.8 factor reads -20% Kick but +20% Handling in game.
 */
const RECOIL_FACTOR_STATS = new Set(['weapon_recoil_kick', 'weapon_recoil_handling', 'weapon_recoil_smoothness'])
const NEGATED_PERCENT_STATS = new Set(['weapon_recoil_handling', 'weapon_recoil_smoothness'])

/** Accepts a stat key or its member label (saved order snapshots only keep the label). */
function statKeyFromPropertyOrLabel(property: string): string {
  const lower = property.trim().toLowerCase()
  const byLabel = Object.entries(PROPERTY_LABELS).find(([, label]) => label.toLowerCase() === lower)
  return (byLabel ? byLabel[0] : property).trim().toLowerCase()
}

export function isRecoilFactorStat(property?: string | null): boolean {
  return !!property && RECOIL_FACTOR_STATS.has(statKeyFromPropertyOrLabel(property))
}

function isNegatedPercentStat(property?: string | null): boolean {
  return !!property && NEGATED_PERCENT_STATS.has(statKeyFromPropertyOrLabel(property))
}

/** Percent change as the game shows it (negated for Recoil Handling / Smoothness). */
export function displayPercentChange(percentChange: number, property?: string | null): number {
  return isNegatedPercentStat(property) ? -percentChange : percentChange
}

/** Catalog stats use `Weapon_Damage`. Craft files store `weapon_damage`. */
export function canonicalStatKey(property: string): string {
  const key = Object.keys(PROPERTY_LABELS).find(
    (entry) => entry.toLowerCase() === property.toLowerCase()
  )
  return key || property
}

const SPEC_ACRONYMS = new Map(
  ['em', 'ir', 'cs', 'emp', 'fps', 'scu', 'rpm', 'dps', 'hp', 'qd'].map((word) => [word, word.toUpperCase()])
)

/** Words CIG glues on with no break, as in Physicalreduction or Irperdegree. */
const GLUED_SPEC_WORDS = [
  'reduction', 'minimum', 'maximum', 'cooling', 'degree', 'draw', 'shots',
  'time', 'delay', 'backward', 'seconds', 'distance', 'output', 'generation',
  'requirement', 'signature', 'capacity', 'speed', 'radius', 'charge',
  'cooldown', 'overheat', 'dynamic', 'enabled', 'physical', 'energy',
  'distortion', 'infrared', 'electromagnetic', 'persec',
]

function humanizeSpecKey(property: string): string {
  let text = property.replace(/[._-]+/g, ' ')
  text = text.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
  for (const word of GLUED_SPEC_WORDS) {
    text = text.replace(new RegExp(`([A-Za-z])(${word})\\b`, 'gi'), '$1 $2')
  }
  text = text.replace(/\bpersec\b/gi, 'per sec')
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase()
      if (SPEC_ACRONYMS.has(lower)) return SPEC_ACRONYMS.get(lower) as string
      if (lower === 'per') return 'per'
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(' ')
}

export function getPropertyLabel(property: string | null | undefined): string {
  if (!property) return 'Unknown'
  const key = Object.keys(PROPERTY_LABELS).find(
    k => k.toLowerCase() === property.toLowerCase()
  )
  if (key) return PROPERTY_LABELS[key]
  return humanizeSpecKey(property)
}

/**
 * The parser stores EM Signature a second time as Signature_Em. The name is the
 * same words in reverse. Other specs stay even when the numbers match.
 */
export function presentBlueprintSpecs(stats: Record<string, number>): Record<string, number> {
  const next: Record<string, number> = {}
  let signatureEm: string | null = null
  let weaponEm: string | null = null
  for (const [key, value] of Object.entries(stats)) {
    if (value == null || !Number.isFinite(value)) continue
    const lower = key.toLowerCase()
    if (lower === 'signature_em') signatureEm = key
    if (lower === 'weapon_em') weaponEm = key
    next[key] = value
  }
  if (signatureEm && weaponEm) delete next[signatureEm]
  // A mining laser keeps Weapon_Damage equal to the laser beam for crafting quality.
  // The spec list shows that beam as Laser Damage, and the extractor on its own.
  if (Object.keys(next).some((key) => key.toLowerCase() === 'mining_laserdamage')) {
    for (const key of Object.keys(next)) {
      const lower = key.toLowerCase()
      if (lower === 'weapon_damage' || lower === 'weapon_damage_physical' || lower === 'weapon_damage_energy' || lower === 'weapon_damage_distortion') {
        delete next[key]
      }
    }
  }
  return next
}

/**
 * Interpolate the modifier value for a given quality within the modifier ranges.
 * Quality ranges are typically 0-500 and 501-1000 with different modifier curves.
 */
export function interpolateModifier(quality: number, modifiers: Modifier[]): number {
  if (!modifiers || modifiers.length === 0) return 1

  // Clamp quality to valid range
  const clampedQuality = Math.max(1, Math.min(1000, quality))

  for (const mod of modifiers) {
    if (clampedQuality >= mod.startQuality && clampedQuality <= mod.endQuality) {
      const range = mod.endQuality - mod.startQuality
      if (range === 0) return mod.modifierAtStart
      
      const position = (clampedQuality - mod.startQuality) / range
      return mod.modifierAtStart + position * (mod.modifierAtEnd - mod.modifierAtStart)
    }
  }

  // If quality is below all ranges, use the first range's start
  const sortedMods = [...modifiers].sort((a, b) => a.startQuality - b.startQuality)
  if (clampedQuality < sortedMods[0].startQuality) {
    return sortedMods[0].modifierAtStart
  }

  // If quality is above all ranges, use the last range's end
  const lastMod = sortedMods[sortedMods.length - 1]
  if (clampedQuality > lastMod.endQuality) {
    return lastMod.modifierAtEnd
  }

  return 1
}

export const PERCENT_DISPLAY_DECIMALS = 3

/** Round a percent-change so bonus text and FINAL use the same number. */
export function roundPercentChange(percentChange: number): number {
  const factor = 10 ** PERCENT_DISPLAY_DECIMALS
  return Math.round(percentChange * factor) / factor
}

/**
 * Format a percent-change with a sign and three decimal places.
 * 0.6864123 → "+0.686%"
 */
export function formatPercentChange(percentChange: number): string {
  const rounded = roundPercentChange(percentChange)
  const sign = rounded >= 0 ? '+' : ''
  return `${sign}${rounded.toFixed(PERCENT_DISPLAY_DECIMALS)}%`
}

/**
 * Format a modifier value as a percentage change string.
 * 0.8 → "-20.000%", 1.0 → "+0.000%", 1.2 → "+20.000%"
 */
export function formatModifierPercent(modifier: number): string {
  return formatPercentChange((modifier - 1) * 100)
}

export function formatAdditiveModifier(value: number): string {
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value}`
}

export function formatSlotModifierDisplay(result: SlotModifierResult): string {
  if (result.isIntegerAdditive) {
    return formatAdditiveModifier(result.additiveAmount ?? 0)
  }
  return formatPercentChange(displayPercentChange(result.percentChange, result.property))
}

export function formatAggregatedModifierDisplay(mod: AggregatedModifier): string {
  if (mod.isIntegerAdditive) {
    return formatAdditiveModifier(mod.additiveChange ?? 0)
  }
  return formatPercentChange(displayPercentChange(mod.percentChange, mod.property))
}

/**
 * Get the color class for a modifier value.
 * For stats where lower is better, colors are inverted.
 */
export function getModifierColorClass(modifier: number, property?: string): string {
  const inverted = property ? isLowerBetter(property) : false
  
  if (modifier < 0.9999) {
    return inverted ? 'text-green-400' : 'text-red-400'
  }
  if (modifier > 1.0001) {
    return inverted ? 'text-red-400' : 'text-green-400'
  }
  return 'text-slate-400'
}

export function getAdditiveColorClass(value: number): string {
  if (value > 0) return 'text-green-400'
  if (value < 0) return 'text-red-400'
  return 'text-slate-400'
}

export function getSlotModifierColorClass(result: SlotModifierResult): string {
  if (result.isIntegerAdditive) {
    return getAdditiveColorClass(result.additiveAmount ?? 0)
  }
  return getModifierColorClass(result.modifier, result.property)
}

export function getAggregatedModifierColorClass(mod: AggregatedModifier): string {
  if (mod.isIntegerAdditive) {
    return getAdditiveColorClass(mod.additiveChange ?? 0)
  }
  // Min Temperature reads red when the limit drops and green when it rises. Most limits
  // are below zero, so a larger factor drops it; a limit above zero rises instead.
  if (mod.property.toLowerCase() === 'armor_temperaturemin' && (mod.baseValue ?? 0) > 0) {
    return getModifierColorClass(2 - mod.combinedModifier, mod.property)
  }
  return getModifierColorClass(mod.combinedModifier, mod.property)
}

/**
 * Calculate all modifier results for a slot at a given quality.
 */
export function calculateSlotModifiers(
  quality: number,
  modifiers: Array<RawModifier | Modifier> | undefined
): SlotModifierResult[] {
  const normalized = normalizeModifiers(modifiers)
  if (normalized.length === 0) return []

  // Group modifiers by property
  const byProperty = new Map<string, Modifier[]>()
  for (const mod of normalized) {
    const key = mod.gameplayProperty.toLowerCase()
    if (!byProperty.has(key)) {
      byProperty.set(key, [])
    }
    byProperty.get(key)!.push(mod)
  }

  const results: SlotModifierResult[] = []
  for (const [_property, mods] of byProperty) {
    const isIntegerAdditive = mods.some((mod) => mod.isIntegerAdditive)
    const value = interpolateModifier(quality, mods)
    if (isIntegerAdditive) {
      results.push({
        property: mods[0].gameplayProperty,
        propertyLabel: getPropertyLabel(mods[0].gameplayProperty),
        modifier: 1,
        percentChange: 0,
        additiveAmount: Math.round(value),
        isIntegerAdditive: true,
      })
    } else {
      results.push({
        property: mods[0].gameplayProperty,
        propertyLabel: getPropertyLabel(mods[0].gameplayProperty),
        modifier: value,
        percentChange: (value - 1) * 100,
      })
    }
  }

  return results
}

/**
 * Armour stats are read from the item's own clothing / suit armour params, so a
 * missing armour stat means the item does not have it in game (backpacks, shoes).
 * Crafting modifiers on such a stat do nothing and must not be shown.
 */
export function dropUnbackedArmorModifiers(
  results: SlotModifierResult[],
  baseStats: Record<string, number>
): SlotModifierResult[] {
  const recorded = new Set(Object.keys(baseStats).map((k) => k.toLowerCase()))
  return results.filter((result) => {
    const property = result.property.toLowerCase()
    return !property.startsWith('armor_') || recorded.has(property)
  })
}

/**
 * Aggregate modifiers from multiple slots by property.
 * Same properties are multiplied together.
 */
export function aggregateModifiers(
  slotResults: SlotModifierResult[][],
  baseStats?: Record<string, number>
): AggregatedModifier[] {
  const byProperty = new Map<
    string,
    {
      label: string
      percentChanges: number[]
      additiveAmounts: number[]
      originalProperty: string
      isIntegerAdditive: boolean
    }
  >()

  for (const slotResult of slotResults) {
    for (const result of slotResult) {
      const key = result.property.toLowerCase()
      if (!byProperty.has(key)) {
        byProperty.set(key, {
          label: result.propertyLabel,
          percentChanges: [],
          additiveAmounts: [],
          originalProperty: result.property,
          isIntegerAdditive: !!result.isIntegerAdditive,
        })
      }
      const entry = byProperty.get(key)!
      if (result.isIntegerAdditive) {
        entry.isIntegerAdditive = true
        entry.additiveAmounts.push(result.additiveAmount ?? 0)
      } else {
        entry.percentChanges.push(result.percentChange)
      }
    }
  }

  const aggregated: AggregatedModifier[] = []
  for (const [property, data] of byProperty) {
    const percentChange = data.percentChanges.reduce((acc, p) => acc + p, 0)
    const additiveChange = data.additiveAmounts.reduce((acc, p) => acc + p, 0)
    const combinedModifier = 1 + percentChange / 100

    const baseKey = Object.keys(baseStats || {}).find(
      (k) => k.toLowerCase() === property.toLowerCase()
    )
    const laserDamage = Object.keys(baseStats || {}).some((k) => k.toLowerCase() === 'mining_laserdamage')
    const propertyLabel = property === 'weapon_damage' && laserDamage ? 'Laser Damage' : data.label
    const baseValue = baseKey ? baseStats![baseKey] : undefined
    const rawFinal =
      baseValue === undefined
        ? undefined
        : isArmorDamageTakenStat(data.originalProperty)
          ? applyArmorMitigationBonus(baseValue, percentChange)
          : baseValue * combinedModifier + additiveChange
    const finalValue =
      rawFinal === undefined
        ? undefined
        : isArmorDamageTakenStat(data.originalProperty)
          ? rawFinal
          : Math.round(rawFinal * 100) / 100

    aggregated.push({
      property: data.originalProperty,
      propertyLabel,
      combinedModifier,
      percentChange,
      additiveChange: data.isIntegerAdditive ? additiveChange : undefined,
      baseValue,
      finalValue,
      isIntegerAdditive: data.isIntegerAdditive,
    })
  }

  // Sort by property label
  return aggregated.sort((a, b) => a.propertyLabel.localeCompare(b.propertyLabel))
}

/** CIG stores this as a damage-taken multiplier (0.6 = take 60% = mitigate 40%). */
export function isArmorDamageTakenStat(property?: string | null): boolean {
  if (!property) return false
  const key = property.trim().toLowerCase()
  return key === 'armor_damagemitigation' || key === 'damage mitigation'
}

/** Convert a taken-multiplier to the mitigated percent members actually care about. */
export function formatMitigationPercent(takenMultiplier: number): string {
  const pct = (1 - takenMultiplier) * 100
  return `${pct.toFixed(3)}%`
}

/** Add a quality bonus to blocked percent, then store the matching taken-multiplier. */
export function applyArmorMitigationBonus(takenMultiplier: number, percentChange: number): number {
  const mitigated = 1 - takenMultiplier + roundPercentChange(percentChange) / 100
  return 1 - mitigated
}

/**
 * Format a number with locale-specific thousands separators, rounded to 2 decimal places.
 * Armor damage mitigation is shown as actual blocked percent (XX.XXX%).
 */
export function formatStatValue(value: number, property?: string | null): string {
  if (isArmorDamageTakenStat(property)) {
    return formatMitigationPercent(value)
  }
  if (isRecoilFactorStat(property)) {
    const change = Math.round(displayPercentChange((value - 1) * 100, property) * 10) / 10 || 0
    return `${change > 0 ? '+' : ''}${change.toFixed(1)}%`
  }
  const rounded = Math.round(value * 100) / 100
  return rounded.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}
