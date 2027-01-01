import { isWholeUnitResource } from '../config/resourceTypes'
import { wikeloTurnInResourceKey } from '../config/wikeloItems'
import type { WikeloTrade } from '../routes/wikelo'
import { isNearlyStocked } from './canCraft'
import type { CraftPlanReduction, CraftStockCardLite } from './craftFromStock'
import { formatResourceQuantity, fromMilliScu, toMilliScu } from './resourceQuantity'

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

/**
 * Stock cards to draw from for one trade, or null when stock falls short.
 * Wikelo takes any quality, so the lowest goes first and better stock is kept
 * for crafting. Within a quality, smaller cards go first.
 */
export function planWikeloHandIns(
  trade: Pick<WikeloTrade, 'costs'>,
  cards: CraftStockCardLite[]
): CraftPlanReduction[] | null {
  const reductions: CraftPlanReduction[] = []
  for (const cost of trade.costs) {
    const resourceKey = wikeloTurnInResourceKey(cost)
    const whole = isWholeUnitResource(resourceKey)
    let remaining = toMilliScu(cost.scu ?? cost.amount ?? 1)
    const usable = cards
      .filter((card) => card.resource_key === resourceKey && Number(card.quantity) > 0)
      .sort((a, b) => a.quality - b.quality || a.quantity - b.quantity)
    for (const card of usable) {
      if (remaining <= 0) break
      const take = Math.min(remaining, toMilliScu(whole ? Math.trunc(card.quantity) : card.quantity))
      if (take <= 0) continue
      reductions.push({
        resource_key: resourceKey,
        quality: card.quality,
        note: card.note,
        delta: fromMilliScu(take),
      })
      remaining -= take
    }
    if (remaining > 0) return null
  }
  return reductions
}

/** "3/5" or "12.5/36 SCU". */
export function formatHandInProgress(line: WikeloHandInProgress): string {
  if (line.scu) return `${formatResourceQuantity(line.have)}/${line.need} SCU`
  return `${line.have}/${line.need}`
}
