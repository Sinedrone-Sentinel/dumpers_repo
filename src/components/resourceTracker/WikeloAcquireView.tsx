import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAuth } from '../../contexts/AuthContext'
import type { CraftPlanReduction, CraftStockCardLite } from '../../lib/craftFromStock'
import type { WikeloTradeProgress } from '../../lib/wikeloAcquire'
import { stashWikeloMission } from '../../lib/wikeloMission'
import { collectWikeloTurnInItems, tradeUsesTurnInItem } from '../../lib/wikeloTurnInFilter'
import type { WikeloTrade } from '../../routes/wikelo'
import BlueprintMaterialFilter from '../BlueprintMaterialFilter'
import WikeloTradeCard from '../WikeloTradeCard'
import WikeloTradeDetailsModal from '../WikeloTradeDetailsModal'
import WikeloTradeAction from './WikeloTradeAction'

interface WikeloAcquireViewProps {
  /** Trades covered by tracked stock, plus close ones when that option is on. */
  matches: WikeloTradeProgress[]
  closeNoCigar: boolean
  /** Stock the matches were built from. */
  stockCards: CraftStockCardLite[]
  onRemoveStock: (reductions: CraftPlanReduction[]) => Promise<{ error?: string }>
}

export default function WikeloAcquireView({
  matches,
  closeNoCigar,
  stockCards,
  onRemoveStock,
}: WikeloAcquireViewProps) {
  const navigate = useNavigate()
  const { dfpDisplayEnabled, isApproved, isGuestPreview } = useAuth()
  const canAddToOrder = isApproved && !isGuestPreview
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTurnIn, setSelectedTurnIn] = useState<string | null>(null)
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null)

  const turnInItems = useMemo(
    () => collectWikeloTurnInItems(matches.map((match) => match.trade)),
    [matches]
  )

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return matches.filter(({ trade }) => {
      if (!tradeUsesTurnInItem(trade, selectedTurnIn)) return false
      if (!term) return true
      return (
        trade.title.toLowerCase().includes(term) ||
        trade.costs.some((cost) => cost.name.toLowerCase().includes(term)) ||
        trade.rewards.some((reward) => reward.name.toLowerCase().includes(term))
      )
    })
  }, [matches, searchTerm, selectedTurnIn])

  const selected = matches.find((match) => match.trade.id === selectedTradeId) ?? null
  const readyCount = filtered.filter((match) => match.ready).length

  const openMission = (trade: WikeloTrade) => {
    stashWikeloMission(trade.title)
    setSelectedTradeId(null)
    void navigate({ to: '/targets' })
  }

  return (
    <>
      <div className="space-y-3 mb-6 w-full min-w-0">
        <div className="flex flex-wrap gap-1.5 sm:gap-2 items-center">
          <input
            type="text"
            placeholder="Search trades, hand-in items, or rewards..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="site-input flex-1 min-w-0 basis-full sm:basis-0 sm:min-w-[8rem] px-3 py-1.5 text-sm"
          />
          <BlueprintMaterialFilter
            materials={turnInItems}
            selectedMaterial={selectedTurnIn}
            onSelect={setSelectedTurnIn}
            onClear={() => setSelectedTurnIn(null)}
            placeholder="Hand-in…"
            ariaLabel="Filter by hand-in item"
            clearAriaLabel="Clear hand-in filter"
            openListAriaLabel="Show all hand-in items"
            closeListAriaLabel="Close hand-in list"
            emptyMatchLabel={(query) => `No hand-in item matches "${query}"`}
            emptyListLabel="No hand-in items found"
          />
        </div>
        <div className="text-slate-500 text-sm">
          Showing {filtered.length} trade{filtered.length !== 1 ? 's' : ''}
          {closeNoCigar ? ` (${readyCount} ready · ${filtered.length - readyCount} close, no cigar)` : ''}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="site-empty py-24">
          <p className="text-slate-400 text-xl font-medium mb-2">No trades yet</p>
          <p className="text-slate-500 text-sm max-w-md mx-auto">
            {matches.length > 0
              ? 'No matches for the current filters.'
              : closeNoCigar
                ? 'Add the hand-in items you have under My Resources.'
                : 'Add the hand-in items you have under My Resources, or turn on Close, no Cigar.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((match) => (
            <WikeloTradeCard
              key={match.trade.id}
              trade={match.trade}
              progress={match}
              onClick={(trade) => setSelectedTradeId(trade.id)}
              onOpenMission={openMission}
              dfpDisplayEnabled={dfpDisplayEnabled}
              canAddToOrder={canAddToOrder}
            />
          ))}
        </div>
      )}

      {selected && (
        <WikeloTradeDetailsModal
          trade={selected.trade}
          progress={selected}
          handInAction={
            selected.ready ? (
              <WikeloTradeAction
                key={selected.trade.id}
                trade={selected.trade}
                stockCards={stockCards}
                onRemove={onRemoveStock}
                onDone={() => setSelectedTradeId(null)}
              />
            ) : null
          }
          onClose={() => setSelectedTradeId(null)}
          onOpenMission={openMission}
          dfpDisplayEnabled={dfpDisplayEnabled}
          canAddToOrder={canAddToOrder}
        />
      )}
    </>
  )
}
