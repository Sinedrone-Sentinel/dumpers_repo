/**
 * Loot themes and pool filters, applied the way the game data describes them.
 *
 * A place sets themes at the top of its table (event, faction, tech, wealth, lawfulness), and
 * its containers and slots add a rarity. Each theme filters the pool, then splits what is left
 * into weighted groups.
 * Without them every place lists every other place's special gear.
 *
 * Entities only need `key` and `tags` (a Set of tag ids, ancestors included).
 */

const tagOf = (node) => node?._RecordId_ ?? null
const idsOf = (list) => (list || []).map(tagOf).filter(Boolean)

export function matchesTerm(entity, term) {
  return (
    idsOf(term?.positiveTags).every((id) => entity.tags.has(id)) &&
    !idsOf(term?.negativeTags).some((id) => entity.tags.has(id))
  )
}

/**
 * Run a filter over a pool. A sequence goes in order: `Cumulative` narrows what is left,
 * `Additive` puts back matches from the pool the sequence started with.
 * `load(ref)` returns a record. Throws on a filter it does not know, so a patch cannot
 * slip a new rule past us.
 */
export function runPoolFilter(node, pool, load) {
  if (!node) return pool
  switch (node._Type_) {
    case 'PoolFilter_RecordRef': {
      const filter = load(node.filterRecord)?._RecordValue_?.filter
      if (!filter) throw new Error(`Loot filter record is missing: ${node.filterRecord}`)
      return runPoolFilter(filter, pool, load)
    }
    case 'PoolFilter_Tags':
      return pool.filter((entity) => matchesTerm(entity, node.tagFilter))
    case 'PoolFilter_Sequence': {
      let current = pool
      for (const step of node.filters || []) {
        const mode = step.mode || 'Cumulative'
        if (mode === 'Cumulative') {
          current = runPoolFilter(step.filter, current, load)
        } else if (mode === 'Additive') {
          const have = new Set(current.map((entity) => entity.key))
          current = [...current, ...runPoolFilter(step.filter, pool, load).filter((entity) => !have.has(entity.key))]
        } else {
          throw new Error(`Unknown loot filter mode: ${mode}`)
        }
      }
      return current
    }
    default:
      throw new Error(`Unknown loot filter type: ${node._Type_}`)
  }
}

/**
 * Themes from the place, container and slot, in the game's category order.
 * The same theme set at two levels counts once.
 */
export function resolveThemes(levels, categoryOrder, load) {
  const refs = [...new Set(levels.flatMap((list) => list || []))]
  const themes = refs.map((ref) => {
    const theme = typeof ref === 'string' ? load(ref)?._RecordValue_?.theme : null
    if (theme?._Type_ !== 'LootTheme_Manual') throw new Error(`Unknown loot theme: ${JSON.stringify(ref).slice(0, 160)}`)
    return { ...theme, category: tagOf(theme.tags?.tags?.[0]) }
  })
  const rank = (theme) => {
    const at = categoryOrder.indexOf(theme.category)
    if (at < 0) throw new Error('Loot theme has a category the game does not order')
    return at
  }
  return themes.sort((a, b) => rank(a) - rank(b))
}

export function filterByThemes(pool, themes, load) {
  return themes.reduce((current, theme) => runPoolFilter(theme.poolFilters, current, load), pool)
}

/**
 * Chance of each item in a pool, as shares that add up to 1. Map of key to share.
 *
 * Each theme layer picks one group by weight, then the next layer picks inside that group.
 * The data only makes sense this way: the faction group can switch off later themes, which is
 * a property of the group that was picked, not of a single item. Groups with nothing in them
 * are passed over, and an item that fits no group of a layer cannot drop.
 */
export function themeShares(pool, themes) {
  const layers = themes.flatMap((theme) => (theme.secondaryChoices || []).map((layer) => ({ category: theme.category, layer })))
  const shares = new Map()
  const pick = (items, at, chance, ignored) => {
    if (!items.length) return
    if (at === layers.length) {
      for (const item of items) shares.set(item.key, (shares.get(item.key) || 0) + chance / items.length)
      return
    }
    const { category, layer } = layers[at]
    if (ignored.has(category)) {
      pick(items, at + 1, chance, ignored)
      return
    }
    const groups = []
    for (const choice of layer.choices || []) {
      if (choice.selector?._Type_ !== 'LootV3SecondaryChoiceEntrySelector_Tags') {
        throw new Error(`Unknown loot choice type: ${choice.selector?._Type_}`)
      }
      const modifier = choice.subThemeModifier
      if (modifier && modifier._Type_ !== 'LootSubThemeModifier_Ignore') throw new Error(`Unknown loot modifier: ${modifier._Type_}`)
      const weight = Number(choice.weight) || 0
      const matching = weight > 0 ? items.filter((item) => matchesTerm(item, choice.selector.tags)) : []
      if (matching.length) groups.push({ weight, matching, modifier })
    }
    const total = groups.reduce((sum, group) => sum + group.weight, 0)
    for (const { weight, matching, modifier } of groups) {
      const skip = (modifier?.themesToIgnore?.tags?.terms || []).flatMap((term) => idsOf(term.positiveTags))
      pick(matching, at + 1, (chance * weight) / total, skip.length ? new Set([...ignored, ...skip]) : ignored)
    }
  }
  pick(pool, 0, 1, new Set())
  return shares
}
