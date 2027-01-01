/**
 * Blueprint pools a contract links in the game files.
 *
 * Only a BlueprintRewards result on the contract itself counts. Never copy a pool from
 * another contract because the names, activity or faction match: the game does not.
 */
export function extractContractBlueprintPools(contract) {
  const blueprintPools = []
  const results = contract?.contractResults?.contractResults
  if (!Array.isArray(results)) return blueprintPools
  for (const result of results) {
    if (!result) continue
    if (result._Type_ === 'BlueprintRewards' && result.blueprintPool) {
      const poolMatch = String(result.blueprintPool).match(/([^/]+)\.json$/i)
      if (poolMatch) {
        const poolKey = poolMatch[1]
          .replace(/bp_rewards_/i, '')
          .replace(/bp_missionreward_/i, '')
          .toLowerCase()
        blueprintPools.push({
          key: poolKey,
          chance: result.chance || 1.0,
          path: result.blueprintPool,
        })
      }
    }
  }
  return blueprintPools
}

/** Contracts on a generator outside the lists the catalog reads (legacy lists, for example). */
export function unreadContracts(generator, readContracts) {
  const read = new Set(readContracts)
  const found = []
  const visit = (node) => {
    if (!node || typeof node !== 'object' || read.has(node)) return
    if (!Array.isArray(node) && node.id && 'contractResults' in node) {
      found.push(node)
      return
    }
    for (const value of Object.values(node)) visit(value)
  }
  visit(generator)
  return found
}
