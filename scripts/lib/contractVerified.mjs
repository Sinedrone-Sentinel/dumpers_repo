/**
 * Verified vs Unverified in the mobiGlas Contracts app.
 *
 * The game decides it per contract with one switch, `Illegal`. The contract's own override
 * wins, then its generator's, then `illegal` on its template. Never derive it from the
 * faction: Headhunters, for one, offers both kinds.
 */
function illegalOverride(params) {
  const entry = (params?.boolParamOverrides || []).find((param) => param?.param === 'Illegal')
  return typeof entry?.value === 'boolean' ? entry.value : null
}

/** True, false, or null when the game files never set it (no override and no template). */
export function contractIsIllegal(contract, generator, readTemplate) {
  const own = illegalOverride(contract?.paramOverrides)
  if (own !== null) return own
  const shared = illegalOverride(generator?.contractParams)
  if (shared !== null) return shared
  const template = contract?.template ? readTemplate(contract.template) : null
  const value = template?._RecordValue_?.contractDisplayInfo?.illegal
  return typeof value === 'boolean' ? value : null
}
