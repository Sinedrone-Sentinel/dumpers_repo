import { isWholeUnitResource } from '../config/resourceTypes'
import { wikeloTurnInResourceKey } from '../config/wikeloItems'
import type { WikeloTrade } from '../routes/wikelo'
import { isNearlyStocked } from './canCraft'
import { formatResourceQuantity } from './resourceQuantity'

export interface WikeloHandInProgress {
  name: string
  resourceKey: string
  need: number
  have: number
  enough: boolean
  /** True when the trade asks for SCU instead of a count. */
  scu: boolean
}

export interface WikeloTradeProgress {
  trade: WikeloTrade
  /** Hand-ins still short come first. */
  lines: WikeloHandInProgress[]
  enoughCount: number
  ready: boolean
  /** Close, no Cigar. Same rule as blueprints. */
  close: boolean
}

/**
 * Compare a trade's hand-ins with tracked stock. Wikelo does not ask for a
 * quality, so every card counts, Purchased (Q0) included.
 */
export function wikeloTradeProgress(
  trade: WikeloTrade,
  stockTotals: Record<string, number>
): WikeloTradeProgress {
  const lines = trade.costs.map((cost) => {
    const resourceKey = wikeloTurnInResourceKey(cost)
    const need = cost.scu ?? cost.amount ?? 1
    const held = stockTotals[resourceKey] ?? 0
    const have = isWholeUnitResource(resourceKey) ? Math.trunc(held) : held
    return {
      name: cost.name,
      resourceKey,
      need,
      have,
      enough: have + 1e-9 >= need,
      scu: cost.scu != null,
    }
  })
  const enoughCount = lines.filter((line) => line.enough).length
  const ready = lines.length > 0 && enoughCount === lines.length
  return {
    trade,
    lines: [...lines].sort((a, b) => Number(a.enough) - Number(b.enough)),
    enoughCount,
    ready,
    close: !ready && isNearlyStocked(lines.map((line) => line.have / line.need)),
  }
}

/** Trades to list in Can Acquire: ready first, then close ones when asked for. */
export function acquirableWikeloTrades(
  trades: WikeloTrade[],
  stockTotals: Record<string, number>,
  includeClose: boolean
): WikeloTradeProgress[] {
  return trades
    .filter((trade) => trade.notForRelease !== true)
    .map((trade) => wikeloTradeProgress(trade, stockTotals))
    .filter((progress) => progress.ready || (includeClose && progress.close))
    .sort(
      (a, b) => Number(b.ready) - Number(a.ready) || a.trade.title.localeCompare(b.trade.title)
    )
}

/** "3/5" or "12.5/36 SCU". */
export function formatHandInProgress(line: WikeloHandInProgress): string {
  if (line.scu) return `${formatResourceQuantity(line.have)}/${line.need} SCU`
  return `${line.have}/${line.need}`
}
