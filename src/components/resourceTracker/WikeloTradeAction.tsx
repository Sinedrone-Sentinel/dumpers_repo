import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import type { CraftPlanReduction, CraftStockCardLite } from '../../lib/craftFromStock'
import {
  getResourceTrackerUiScope,
  readResourceTrackerUiState,
  writeResourceTrackerUiState,
} from '../../lib/resourceTrackerUiState'
import { planWikeloHandIns } from '../../lib/wikeloAcquire'
import type { WikeloTrade } from '../../routes/wikelo'
import SiteTooltip from '../SiteTooltip'

/** Keeps the button locked briefly so a double-click cannot remove the items twice. */
const TRADE_LOCK_MS = 2500

interface WikeloTradeActionProps {
  trade: WikeloTrade
  /** Stock the trade was matched against, already limited to the selected location. */
  stockCards: CraftStockCardLite[]
  onRemove: (reductions: CraftPlanReduction[]) => Promise<{ error?: string }>
  onDone: () => void
}

export default function WikeloTradeAction({ trade, stockCards, onRemove, onDone }: WikeloTradeActionProps) {
  const { user, isGuestPreview } = useAuth()
  const uiScope = getResourceTrackerUiScope(user?.id, isGuestPreview)
  const [removeItems, setRemoveItems] = useState(
    () => readResourceTrackerUiState(uiScope).removeTradeItems
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleTrade = async () => {
    if (busy) return
    if (!removeItems) {
      onDone()
      return
    }
    const plan = planWikeloHandIns(trade, stockCards)
    if (!plan) {
      setError('My Resources no longer covers this trade.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await onRemove(plan)
      if (result.error) setError(result.error)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update My Resources')
    }
    setTimeout(() => setBusy(false), TRADE_LOCK_MS)
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleTrade()}
          className="site-btn-success site-btn-shimmer px-4 py-1.5 text-sm disabled:opacity-50"
        >
          {busy ? 'Removing…' : 'Trade made'}
        </button>
        <SiteTooltip content="On, Trade made takes the hand-ins out of My Resources, lowest quality first. Off, your stock stays as it is.">
          <label className="inline-flex items-center gap-2 text-sm text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              className="site-checkbox"
              checked={removeItems}
              onChange={(event) => {
                setRemoveItems(event.target.checked)
                writeResourceTrackerUiState(uiScope, { removeTradeItems: event.target.checked })
              }}
            />
            Remove hand-ins from My Resources
          </label>
        </SiteTooltip>
      </div>
      {error && <p className="site-error-text text-xs mt-2">{error}</p>}
    </div>
  )
}
