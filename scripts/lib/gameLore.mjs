/**
 * Game lore extraction from localization (commodities + item descriptions).
 */

import {
  extractCommodityLore,
  normalizeDescriptionText,
} from './commodityLocalization.mjs'

const STEM_PREFIX_ALIASES = [
  ['anvil_', 'anvl_'],
  ['crusader_', 'crus_'],
  ['drak_', 'drak_'],
]

const PREFERRED_VARIANT_SUFFIXES = ['_01_01_01', '_01_01', '_01_01_01_01', '_1_a', '_01_a']

function lookupLocalization(localization, key) {
  if (!key) return null
  if (localization[key]) return localization[key]
  if (localization._lowerMap?.[key.toLowerCase()]) {
    return localization._lowerMap[key.toLowerCase()]
  }
  return null
}

function humanizeStem(stem) {
  return stem
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function applyStemAliases(stem) {
  let result = stem
  for (const [from, to] of STEM_PREFIX_ALIASES) {
    if (result.toLowerCase().startsWith(from)) {
      result = to + result.slice(from.length)
      break
    }
  }
  return result
}

function stemVariants(stem) {
  const variants = new Set([stem, applyStemAliases(stem)])
  for (const value of [...variants]) {
    variants.add(value.toLowerCase())
    variants.add(`${value},P`)
    variants.add(`${value},p`)
  }
  return [...variants]
}

const MANUFACTURER_CODES = {
  rsi: 'RSI',
  aegs: 'Aegis Dynamics',
  anvl: 'Anvil',
  drak: 'Drake',
  misc: 'MISC',
  crus: 'Crusader',
  orig: 'Origin',
}

function titleCaseWords(text) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function normalizeComparableText(text) {
  return text
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function isUnresolvedLocalizationText(text) {
  if (!text) return true
  const trimmed = text.trim()
  return (
    /^@LOC_/i.test(trimmed) ||
    /^@[A-Za-z]/.test(trimmed) ||
    /<=-?\s*MISSING\s*-?=>/i.test(trimmed) ||
    /^\s*placeholder\s*$/i.test(trimmed)
  )
}

function isPlaceholderDescription(description) {
  const trimmed = description.trim()
  return (
    /\(PH\)/i.test(trimmed) ||
    /\[PH\]/i.test(trimmed) ||
    isUnresolvedLocalizationText(trimmed) ||
    /(?:^|\n)\s*PLACEHOLDER\s*$/i.test(trimmed) ||
    /Item Description\.\s*Description$/i.test(trimmed)
  )
}

function isPlaceholderLabel(label) {
  if (!label) return true
  const trimmed = label.trim()
  return (
    /^\(PH\)/i.test(trimmed) ||
    /\[PH\]/i.test(trimmed) ||
    isUnresolvedLocalizationText(trimmed)
  )
}

function isDuplicateOfLabel(label, description) {
  const normalizedLabel = normalizeComparableText(label)
  const normalizedDescription = normalizeComparableText(description)
  if (!normalizedLabel || !normalizedDescription) return true
  if (normalizedLabel === normalizedDescription) return true

  const labelWords = normalizedLabel.split(' ').filter(Boolean)
  const descriptionWords = normalizedDescription.split(' ').filter(Boolean)
  if (labelWords.length === 0 || descriptionWords.length === 0) return true

  const sharedWords = labelWords.filter((word) => descriptionWords.includes(word)).length
  const minWords = Math.min(labelWords.length, descriptionWords.length)
  const maxWords = Math.max(labelWords.length, descriptionWords.length)

  // Same item name with trivial wording differences (light vs lighting).
  if (sharedWords >= minWords - 1 && maxWords - minWords <= 1) return true

  return isRedundantShortDescription(label, description, labelWords, descriptionWords)
}

function isRedundantShortDescription(label, description, labelWords, descriptionWords) {
  if (description.length > 120) return false

  const normalizedLabel = normalizeComparableText(label)
  const normalizedDescription = normalizeComparableText(description)
  if (!labelWords.every((word) => normalizedDescription.includes(word))) return false

  const extraWords = descriptionWords.filter((word) => !labelWords.includes(word))
  return extraWords.length <= 3 && description.length <= 80
}

function shouldSkipLoreEntry(label, description) {
  if (isPlaceholderLabel(label)) return true
  if (isPlaceholderDescription(description)) return true
  if (isDuplicateOfLabel(label, description)) return true
  return false
}

/**
 * Parse flavor weapon labels like: Arrowhead "Midnight" Sniper Rifle
 */
function parseFlavorWeaponSkin(label) {
  const match = label.match(/^(.+?)\s+"([^"]+)"\s+(.+)$/)
  if (!match) return null

  return {
    base: `${match[1]} ${match[3]}`.replace(/\s+/g, ' ').trim(),
    skin: match[2],
  }
}

function mergedSkinResourceKey(baseName) {
  return `skin_${baseName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
}

function scoreLabelContextMatch(label, description) {
  const descriptionNorm = normalizeComparableText(description)
  const labelNorm = normalizeComparableText(label.replace(/\s+"[^"]+"\s+/g, ' '))
  let score = 0

  const productMatch = description.match(/^The (.+?) (?:is a|is an|features|offers|was|will|has)/i)
  if (productMatch) {
    const productNorm = normalizeComparableText(productMatch[1])
    if (labelNorm.includes(productNorm) || productNorm.includes(labelNorm)) {
      score += 20
    }
    const productWords = productNorm.split(' ').filter(Boolean)
    const labelWords = labelNorm.split(' ').filter(Boolean)
    score += productWords.filter((word) => labelWords.includes(word)).length * 3
  }

  const labelWords = labelNorm.split(' ').filter((word) => word.length > 2)
  score += labelWords.filter((word) => descriptionNorm.includes(word)).length

  if (/\b(fragment|fragments|ammo|magazine|iron sight|attachment|mount|cap)\b/i.test(label)) {
    score -= 15
  }

  return score
}

function mergeFlavorWeaponSkins(lore) {
  const byDescription = new Map()

  for (const [key, entry] of Object.entries(lore)) {
    const descriptionKey = entry.description.trim().toLowerCase()
    if (!byDescription.has(descriptionKey)) byDescription.set(descriptionKey, [])
    byDescription.get(descriptionKey).push({ key, entry })
  }

  const result = { ...lore }

  for (const group of byDescription.values()) {
    if (group.length < 2) continue

    const parsed = group.map((item) => ({
      ...item,
      skin: parseFlavorWeaponSkin(item.entry.label),
    }))
    if (!parsed.every((item) => item.skin)) continue

    const baseName = parsed[0].skin.base.toLowerCase()
    if (!parsed.every((item) => item.skin.base.toLowerCase() === baseName)) continue

    const skins = [...new Set(parsed.map((item) => item.skin.skin))].sort((a, b) =>
      a.localeCompare(b)
    )
    const mergedKey = mergedSkinResourceKey(parsed[0].skin.base)
    const canonical = parsed.sort((a, b) => a.entry.label.localeCompare(b.entry.label))[0]

    result[mergedKey] = {
      ...canonical.entry,
      label: `${parsed[0].skin.base} (${skins.join(', ')})`,
    }

    for (const { key } of parsed) {
      delete result[key]
    }
  }

  return result
}

function dedupeSharedDescriptions(lore) {
  const byDescription = new Map()

  for (const [key, entry] of Object.entries(lore)) {
    const descriptionKey = entry.description.trim().toLowerCase()
    if (!byDescription.has(descriptionKey)) byDescription.set(descriptionKey, [])
    byDescription.get(descriptionKey).push({ key, entry })
  }

  const result = { ...lore }

  for (const group of byDescription.values()) {
    if (group.length < 2) continue

    const scored = group
      .map((item) => ({
        ...item,
        score: scoreLabelContextMatch(item.entry.label, item.entry.description),
      }))
      .sort((a, b) => b.score - a.score)

    const best = scored[0]
    const second = scored[1]
    if (best.score <= 0) continue
    if (second && best.score === second.score) continue
    if (second && best.score - second.score < 2 && best.score < 8) continue

    for (let index = 1; index < scored.length; index++) {
      delete result[scored[index].key]
    }
  }

  return result
}

function postProcessLoreEntries(lore) {
  let processed = mergeFlavorWeaponSkins(lore)
  processed = dedupeSharedDescriptions(processed)
  return processed
}

function labelFromShopStem(stem) {
  const match = stem.match(/^([A-Za-z]+)_(.+)_shop$/i)
  if (!match) return null

  const mfgCode = match[1].toLowerCase()
  const mfg = MANUFACTURER_CODES[mfgCode] || match[1].toUpperCase()
  const shipName = titleCaseWords(match[2].replace(/_/g, ' '))
  return `${mfg} ${shipName}`
}

/**
 * Parse a display label from description text when no item_Name key exists.
 * Returns null unless a heuristic match is confident.
 */
function tryHeuristicLabelFromDescription(description, stem) {
  if (!description || isPlaceholderDescription(description)) return null

  const trimmed = description.trim()
  const firstLine = trimmed.split(/\\n|\n/)[0].trim()

  const typeMatch = trimmed.match(/Item Type:\s*([^\n\\]+)/i)
  const mfgMatch = trimmed.match(/Manufacturer:\s*([^\n\\]+)/i)
  if (typeMatch && mfgMatch) {
    return `${mfgMatch[1].trim()} ${typeMatch[1].trim()}`
  }
  if (typeMatch) return typeMatch[1].trim()

  const shopLabel = labelFromShopStem(stem)
  if (shopLabel) return shopLabel

  const theMatch = trimmed.match(/^The (.+?) (?:from|by|offers|is|features|provides|has|was|will)/i)
  if (theMatch && theMatch[1].length <= 80) {
    return theMatch[1].trim()
  }

  const namedProductMatch = trimmed.match(/The (\w+) is a (?:sleek )?(\w+)/i)
  if (namedProductMatch) {
    return `${namedProductMatch[1]} ${titleCaseWords(namedProductMatch[2])}`
  }

  const productMatch = trimmed.match(/gives the (\w+) its/i)
  if (productMatch) {
    if (/\bshirt\b/i.test(trimmed)) return `${productMatch[1]} Shirt`
    if (/\bjumpsuit\b/i.test(trimmed)) return `${productMatch[1]} Jumpsuit`
    if (/\bjacket\b/i.test(trimmed)) return `${productMatch[1]} Jacket`
    return productMatch[1]
  }

  const paintMatch = trimmed.match(/^Modify your (.+?) with this (.+?) livery/i)
  if (paintMatch) {
    return `${paintMatch[1].trim()} ${titleCaseWords(paintMatch[2])} Livery`
  }

  const classicMatch = trimmed.match(/^A classic (.+?) commemorating (.+?)(?:\.|,)/i)
  if (classicMatch) {
    const event = classicMatch[2].split(/\s+/)[0]
    return `${titleCaseWords(event)} ${titleCaseWords(classicMatch[1])}`
  }

  const forYourMatch = trimmed.match(/^A (.+?) for your (.+?)\.?$/i)
  if (forYourMatch && forYourMatch[1].length <= 40) {
    return titleCaseWords(forYourMatch[1])
  }

  if (/orison theme/i.test(trimmed) && /cup|mug/i.test(stem)) {
    return 'Orison Mug'
  }

  if (/^A drinking vessel made from/i.test(trimmed)) {
    return 'Drinking Glass'
  }

  if (
    trimmed.length <= 80 &&
    trimmed === firstLine &&
    !/^Manufacturer:|^Carrying Capacity:|^Modify your|^Enjoy the|^Along with|^Built by|^Roberts Space|^Visor is/i.test(
      trimmed
    ) &&
    /^[A-Z][A-Za-z0-9 '&/-]+$/.test(trimmed) &&
    trimmed.split(/\s+/).length >= 2
  ) {
    return trimmed
  }

  const featuringMatch = trimmed.match(/^Featuring .+?, (?:this )?(.+?) (?:is|features|offers)/i)
  if (featuringMatch && featuringMatch[1].length <= 80) {
    return featuringMatch[1].trim()
  }

  return null
}

function pickPreferredVariant(candidates) {
  if (!candidates.length) return null
  if (candidates.length === 1) return candidates[0].label

  for (const suffix of PREFERRED_VARIANT_SUFFIXES) {
    const match = candidates.find((candidate) => candidate.body.endsWith(suffix))
    if (match) return match.label
  }

  return [...candidates].sort((a, b) => a.body.length - b.body.length)[0].label
}

/**
 * Index all item_Name* localization keys for fast display-name lookup.
 */
export function buildItemNameIndex(localization) {
  const exact = new Map()
  const byPrefix = new Map()

  for (const [key, rawValue] of Object.entries(localization)) {
    if (key === '_lowerMap') continue

    const match = key.match(/^item_name_?(.+)$/i)
    if (!match) continue

    const label = normalizeDescriptionText(rawValue)
    if (!label || label.startsWith('@LOC') || isPlaceholderLabel(label)) continue

    const body = match[1]
    const bodyLower = body.toLowerCase()
    if (!exact.has(bodyLower)) exact.set(bodyLower, label)

    const parts = bodyLower.split('_')
    for (let i = 1; i < parts.length; i++) {
      const prefix = parts.slice(0, i).join('_')
      if (!byPrefix.has(prefix)) byPrefix.set(prefix, [])
      byPrefix.get(prefix).push({ body: bodyLower, label })
    }
  }

  return { exact, byPrefix }
}

function findTokenMatch(stem, exact) {
  const tokens = stem
    .toLowerCase()
    .split('_')
    .filter((token) => token.length >= 3)

  if (tokens.length < 2) return null

  let best = null
  let bestScore = 0

  for (const [body, label] of exact.entries()) {
    const score = tokens.filter((token) => body.includes(token)).length
    if (score === tokens.length && score > bestScore) {
      best = label
      bestScore = score
    }
  }

  return best
}

function findComponentMatch(stem, exact) {
  const parts = stem.toLowerCase().split('_')
  const typeCode = parts[0]
  const tailToken = parts[parts.length - 1]
  if (!tailToken || tailToken.length < 3) return null

  const componentHints = {
    cool: ['cooler'],
    powr: ['powerplant', 'power'],
    shld: ['shield'],
    qdrv: ['quantum', 'drive'],
    radr: ['radar'],
    life: ['life', 'support'],
  }

  const hints = componentHints[typeCode]
  if (!hints) return null

  for (const [body, label] of exact.entries()) {
    if (!body.includes(tailToken)) continue
    if (hints.some((hint) => body.includes(hint))) return label
  }

  return null
}

export function resolveItemLabel(stem, nameIndex, description) {
  if (!stem) return humanizeStem(stem)

  for (const variant of stemVariants(stem)) {
    const exact = nameIndex.exact.get(variant.toLowerCase())
    if (exact) return exact
  }

  for (const variant of stemVariants(stem)) {
    const prefixMatches = nameIndex.byPrefix.get(variant.toLowerCase())
    if (prefixMatches?.length) {
      const preferred = pickPreferredVariant(prefixMatches)
      if (preferred) return preferred
    }
  }

  const trimmedStem = stem.replace(/_(?:shared|\d+[a-z]?)$/i, '')
  if (trimmedStem !== stem) {
    const trimmedLabel = resolveItemLabel(trimmedStem, nameIndex, null)
    if (trimmedLabel !== humanizeStem(trimmedStem)) return trimmedLabel
  }

  const componentMatch = findComponentMatch(stem, nameIndex.exact)
  if (componentMatch) return componentMatch

  const heuristicLabel = tryHeuristicLabelFromDescription(description, stem)
  if (heuristicLabel) return heuristicLabel

  const tokenMatch = findTokenMatch(stem, nameIndex.exact)
  if (tokenMatch) return tokenMatch

  return humanizeStem(stem)
}

function isMeaningfulDescription(description) {
  if (!description || description.length <= 20) return false
  if (description === '@LOC_PLACEHOLDER' || description === '@LOC_UNINITIALIZED') return false
  if (isPlaceholderDescription(description)) return false
  return true
}

const ITEM_DESC_PATTERNS = [
  /^item_desc_(\w+)$/i,
  /^item_desc(\w+)$/i,
]

/**
 * Extract item_desc lore (armor, weapons, ship components, flair, etc.).
 */
export function extractItemLore(localization) {
  const lore = {}
  const nameIndex = buildItemNameIndex(localization)

  for (const [key, rawValue] of Object.entries(localization)) {
    if (key === '_lowerMap') continue

    const description = normalizeDescriptionText(rawValue)
    if (!isMeaningfulDescription(description)) continue

    for (const pattern of ITEM_DESC_PATTERNS) {
      const match = key.match(pattern)
      if (!match) continue

      const stem = match[1]
      const resourceKey = stem.toLowerCase()
      const label = resolveItemLabel(stem, nameIndex, description)
      if (shouldSkipLoreEntry(label, description)) continue

      lore[resourceKey] = {
        key,
        label,
        description,
        kind: 'item',
      }
      break
    }
  }

  return lore
}

/**
 * Extract all game lore: commodities first, then item descriptions.
 */
export function extractAllGameLore(localization) {
  const lore = {}

  for (const [resourceKey, entry] of Object.entries(extractCommodityLore(localization))) {
    lore[resourceKey] = {
      ...entry,
      kind: 'commodity',
    }
  }

  const itemLore = extractItemLore(localization)
  for (const [resourceKey, entry] of Object.entries(itemLore)) {
    if (!lore[resourceKey]) {
      lore[resourceKey] = entry
    }
  }

  // Legacy commodity_* description keys not covered by items_commodities parsing
  for (const [key, rawValue] of Object.entries(localization)) {
    if (key === '_lowerMap') continue

    const match = key.match(/^commodity_(\w+)_(?:desc|des)$/i)
    if (!match) continue

    const resourceKey = match[1].toLowerCase()
    if (lore[resourceKey]) continue

    const description = normalizeDescriptionText(rawValue)
    if (!isMeaningfulDescription(description)) continue

    lore[resourceKey] = {
      key,
      label: humanizeStem(match[1]),
      description,
      kind: 'commodity',
    }
  }

  return postProcessLoreEntries(lore)
}
