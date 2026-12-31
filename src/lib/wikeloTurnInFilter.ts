import { slugifyResourceName, type ExtractedBlueprintResource } from './blueprintResources'

export interface WikeloTurnInCost {
  entityClass?: string
  resourceName?: string
  name: string
}

export interface WikeloTurnInTrade {
  costs?: WikeloTurnInCost[]
}

/** Unique hand-in items across Wikelo trades, A–Z by display name. */
export function collectWikeloTurnInItems(trades: WikeloTurnInTrade[]): ExtractedBlueprintResource[] {
  const byKey = new Map<string, ExtractedBlueprintResource>()
  for (const trade of trades) {
    for (const cost of trade.costs ?? []) {
      const item = wikeloTurnInItem(cost)
      if (!item) continue
      if (!byKey.has(item.resourceKey)) byKey.set(item.resourceKey, item)
    }
  }
  return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label))
}

export function wikeloTurnInItem(cost: WikeloTurnInCost): ExtractedBlueprintResource | null {
  const label = String(cost.name || '').trim()
  if (!label) return null
  const resourceKey =
    String(cost.entityClass || cost.resourceName || '').trim() || slugifyResourceName(label)
  if (!resourceKey) return null
  return { resourceKey, label }
}

/** True when the trade asks the member to hand in the selected item. */
export function tradeUsesTurnInItem(trade: WikeloTurnInTrade, selectedLabel: string | null): boolean {
  if (!selectedLabel) return true
  const wanted = selectedLabel.trim().toLowerCase()
  if (!wanted) return true
  return (trade.costs ?? []).some((cost) => String(cost.name || '').trim().toLowerCase() === wanted)
}
