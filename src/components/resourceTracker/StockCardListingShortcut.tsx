import React, { useState } from 'react'
import { Link } from '@tanstack/react-router'
import ResourceQuantityInput from '../ResourceQuantityInput'
import { applyStockCardListing } from '../../lib/applyStockCardListing'
import { parseQuantityForResource } from '../../lib/resourceQuantity'
import { resourceQuantityUnitLabel } from '../../config/resourceTypes'
import type { StockCardListingType } from '../../lib/stockCardListing'
import SiteTooltip from '../SiteTooltip'

type Props = {
  userId: string
  resourceKey: string
  resourceLabel: string
  quality: number
  lineKey: string
  canList: boolean
  rsiVerified: boolean
  listingEdit: { lineKey: string; type: StockCardListingType } | null
  listingQty: string
  onOpen: (type: StockCardListingType) => void
  onQtyChange: (value: string) => void
  onCancel: () => void
}

function gateTitle(canList: boolean, rsiVerified: boolean): string | undefined {
  if (!canList) return 'Approved members can post listings.'
  if (!rsiVerified) return 'Verify your RSI Handle in Settings to post listings.'
  return undefined
}

export default function StockCardListingShortcut({
  userId,
  resourceKey,
  resourceLabel,
  quality,
  lineKey,
  canList,
  rsiVerified,
  listingEdit,
  listingQty,
  onOpen,
  onQtyChange,
  onCancel,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const qtyUnit = resourceQuantityUnitLabel(resourceKey)
  const gated = !canList || !rsiVerified
  const gate = gateTitle(canList, rsiVerified)
  const active = listingEdit?.lineKey === lineKey ? listingEdit.type : null
  const parsedQty = parseQuantityForResource(resourceKey, listingQty)
  const canFinish = !busy && parsedQty != null && parsedQty > 0

  const finish = async () => {
    if (!active || parsedQty == null || parsedQty <= 0) return
    setBusy(true)
    setFeedback(null)
    const result = await applyStockCardListing({
      userId,
      listingType: active,
      resourceKey,
      resourceLabel,
      minQuality: quality,
      quantityScu: parsedQty,
    })
    setBusy(false)
    if (!result.ok) {
      setFeedback({ ok: false, text: result.error ?? 'Could not update listing.' })
      return
    }
    const label = active.toUpperCase()
    const base =
      result.action === 'set' ? `${label} updated` : `Added to your ${label} listing`
    const text = result.deductError
      ? `${base}. Could not turn on deduct from Tracked Resources: ${result.deductError}`
      : base
    setFeedback({ ok: true, text })
    onCancel()
  }

  const openType = (type: StockCardListingType) => {
    setFeedback(null)
    onOpen(type)
  }

  const editor = active ? (
    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
      <ResourceQuantityInput
        resourceKey={resourceKey}
        value={listingQty}
        onValueChange={onQtyChange}
        className="site-input w-24 px-2 py-1 text-xs tabular-nums"
        aria-label={`${active.toUpperCase()} quantity`}
      />
      <span className="text-slate-500 text-xs">{qtyUnit}</span>
      <button
        type="button"
        disabled={!canFinish}
        onClick={() => void finish()}
        className="px-2 py-1 text-xs site-btn-success"
      >
        {busy ? '...' : 'Finish'}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setFeedback(null)
          onCancel()
        }}
        className="px-2 py-1 text-xs text-slate-400"
      >
        Cancel
      </button>
    </div>
  ) : null

  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <SiteTooltip content={gate}><button
          type="button"
          disabled={gated || busy}
          onClick={() => openType('wts')}
          className={
            'px-2 py-1 text-xs site-btn-accent site-btn-shimmer' +
            (active === 'wts' ? ' ring-1 ring-amber-400/70' : '')
          }
        >
          WTS
        </button></SiteTooltip>
        {active === 'wts' ? editor : null}
        <SiteTooltip content={gate}><button
          type="button"
          disabled={gated || busy}
          onClick={() => openType('wtb')}
          className={
            'px-2 py-1 text-xs site-btn-danger site-btn-shimmer' +
            (active === 'wtb' ? ' ring-1 ring-rose-400/70' : '')
          }
        >
          WTB
        </button></SiteTooltip>
        {active === 'wtb' ? editor : null}
      </div>
      {feedback ? (
        <p className={`text-[11px] leading-snug ${feedback.ok ? 'text-emerald-300' : 'site-error-text'}`}>
          {feedback.text}
          {feedback.ok ? (
            <>
              {' '}
              <Link to="/orders" className="text-sky-400 underline-offset-2 hover:underline">
                My Listings
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
