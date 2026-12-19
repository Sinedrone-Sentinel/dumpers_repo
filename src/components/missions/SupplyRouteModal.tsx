import React, { useMemo, useState } from 'react'
import NavStartPicker from '../NavStartPicker'
import { useTelemetryAutofill } from '../../hooks/useTelemetryAutofill'
import StarMapViewButton from '../starMap/StarMapViewButton'
import SiteTooltip from '../SiteTooltip'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { NAV_STARTS } from '../../lib/navStarts'
import { describeJumps, navMap, pathBetween, pointById } from '../../lib/navSystems'
import { shoppingMapPayload, type StarMapShopStop } from '../../lib/starMapHighlight'
import { getStarMapData } from '../../lib/starMapData'
import {
  cratePhrase,
  planSupplyRoute,
  terminalsForMissions,
  type PlannedCrate,
  type PlannedStop,
  type SupplyMission,
  type SupplyMode,
} from '../../lib/supplyRoute'

function Frame({ label, children, onClose }: { label: string; children: React.ReactNode; onClose: () => void }) {
  useBodyScrollLock(true)
  return (
    <div className="site-modal-backdrop z-50" onClick={onClose}>
      <div className="flex min-h-full items-start justify-center p-4" onClick={(event) => event.stopPropagation()}>
        <div className="site-modal-shell mt-16 w-full max-w-xl overflow-visible p-4" role="dialog" aria-modal="true" aria-label={label}>
          {children}
        </div>
      </div>
    </div>
  )
}

function auec(amount: number): string {
  return `${Math.round(amount).toLocaleString()} aUEC`
}

function missionsOf(crates: PlannedCrate[]): { title: string; phrase: string }[] {
  const order: string[] = []
  const groups = new Map<string, PlannedCrate[]>()
  for (const crate of crates) {
    if (!groups.has(crate.missionGuid)) {
      groups.set(crate.missionGuid, [])
      order.push(crate.missionGuid)
    }
    groups.get(crate.missionGuid)?.push(crate)
  }
  return order.map((id) => {
    const rows = groups.get(id) ?? []
    return { title: rows[0]?.missionTitle ?? 'Drop-off', phrase: cratePhrase(rows) }
  })
}

function StopList({ stops, startId }: { stops: PlannedStop[]; startId: string }) {
  return (
    <ol className="space-y-3 text-sm text-slate-200">
      {stops.map((stop, index) => {
        const previous = index === 0 ? startId : stops[index - 1].navId
        const jumps = stop.navId && previous ? describeJumps(pathBetween(navMap, previous, stop.navId).hops) : []
        const missions = missionsOf(stop.crates)
        return (
          <li key={`${stop.kind}-${stop.place}-${index}`}>
            {jumps.length > 0 && <p className="mb-1 text-xs text-slate-400">{jumps.join('. ')}.</p>}
            <p className="font-medium text-white">
              {index + 1}. {stop.kind === 'buy' ? 'Buy at ' : 'Drop off at '}{stop.place}
              {stop.cost != null ? ` · ${auec(stop.cost)}` : ''}
            </p>
            <ul className="mt-1 space-y-1">
              {missions.map((mission) => (
                <li key={`${mission.title}-${mission.phrase}`}>
                  <span className="text-slate-400">{mission.title}: </span>
                  {mission.phrase}
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

export default function SupplyRouteModal({
  missions,
  onClose,
}: {
  missions: SupplyMission[]
  onClose: () => void
}) {
  const [startId, setStartId] = useState(NAV_STARTS[0]?.id ?? '')
  useTelemetryAutofill({ onStart: (id) => setStartId((current) => (current === (NAV_STARTS[0]?.id ?? '') ? id : current)) })
  const [noPlanet, setNoPlanet] = useState(false)
  const [buyNow, setBuyNow] = useState(false)
  const [noBuying, setNoBuying] = useState(false)
  const [step, setStep] = useState<'options' | 'overview' | 'purchase' | 'final'>('options')

  const mode: SupplyMode = noBuying ? 'none' : buyNow ? 'cheapest' : 'fewest'
  const plan = useMemo(() => {
    const terminals = mode === 'none' ? [] : terminalsForMissions(missions, startId, noPlanet)
    return planSupplyRoute({ missions, mode, startId, terminals })
  }, [missions, mode, startId, noPlanet])

  const buyStops = useMemo(() => plan.stops.filter((stop) => stop.kind === 'buy'), [plan])
  const dropStops = useMemo(() => plan.stops.filter((stop) => stop.kind === 'drop'), [plan])
  const shown = useMemo(
    () => (step === 'purchase' ? buyStops : step === 'final' ? (noBuying || buyNow ? dropStops : plan.stops) : []),
    [step, buyStops, dropStops, noBuying, buyNow, plan],
  )

  const payload = useMemo(() => {
    if (step !== 'purchase' && step !== 'final') return null
    const shopStops: StarMapShopStop[] = shown.map((stop) => ({
      place: stop.place,
      lines: missionsOf(stop.crates).map((mission) => ({
        action: stop.kind === 'buy' ? 'buy' as const : 'drop' as const,
        label: `${mission.title}: ${mission.phrase}`,
      })),
    }))
    return shoppingMapPayload(
      { category: 'dropoff', from: pointById(navMap, startId)?.name, stops: shopStops },
      getStarMapData().systems,
    )
  }, [shown, step, startId])

  const close = (
    <button type="button" className="site-btn-ghost px-3 py-1 text-sm" onClick={onClose}>Close</button>
  )

  if (step === 'options') {
    return (
      <Frame label="Supply route" onClose={onClose}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-white">Where are you?</h3>
          {close}
        </div>
        <NavStartPicker startId={startId} onChange={setStartId} />
        <div className="mt-3 space-y-2">
          <SiteTooltip side="top" content="Purchases stay at stations and gateways. Drop-offs stay where the mission sends you.">
            <label className="flex items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" className="site-checkbox" checked={noPlanet} onChange={(event) => setNoPlanet(event.target.checked)} />
              No Planet-Side
            </label>
          </SiteTooltip>
          <SiteTooltip side="top" content="Buy every box first, cheapest in this system, then fly the drop-offs.">
            <label className="flex items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" className="site-checkbox" checked={buyNow} disabled={noBuying} onChange={(event) => setBuyNow(event.target.checked)} />
              Buy Now, Sell Later
            </label>
          </SiteTooltip>
          <SiteTooltip side="top" content="You already have the boxes. Skip the shops and go to the drop-offs.">
            <label className="flex items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                className="site-checkbox"
                checked={noBuying}
                onChange={(event) => {
                  setNoBuying(event.target.checked)
                  if (event.target.checked) setBuyNow(false)
                }}
              />
              No Buying
            </label>
          </SiteTooltip>
        </div>
        <button
          type="button"
          className="site-btn-primary mt-4 px-4 py-2 text-sm"
          onClick={() => setStep(noBuying ? 'final' : 'overview')}
        >
          {noBuying ? 'Show drop-offs' : 'Continue'}
        </button>
      </Frame>
    )
  }

  if (step === 'overview') {
    return (
      <Frame label="Supply cost" onClose={onClose}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-white">What the boxes cost</h3>
          {close}
        </div>
        <p className="text-sm font-medium text-white">Total {auec(plan.totalCost)}</p>
        <ul className="mt-3 space-y-3 text-sm text-slate-200">
          {plan.buySummary.map((stop) => (
            <li key={stop.place}>
              <p className="font-medium text-white">{stop.place} · {auec(stop.cost)}</p>
              <ul className="mt-1 space-y-1">
                {missionsOf(stop.crates).map((mission) => (
                  <li key={`${stop.place}-${mission.title}-${mission.phrase}`}>
                    <span className="text-slate-400">{mission.title}: </span>
                    {mission.phrase}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {plan.missing.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-amber-200">
            {plan.missing.map((row) => (
              <li key={`${row.missionGuid}-${row.commodity}`}>
                No station sells boxes that add up to {row.scu} SCU of {row.commodity}.
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="site-btn-primary mt-4 px-4 py-2 text-sm"
          onClick={() => setStep(buyNow ? 'purchase' : 'final')}
        >
          {buyNow ? 'Show purchases' : 'Show route'}
        </button>
      </Frame>
    )
  }

  const title = step === 'purchase' ? 'Purchase route' : noBuying || buyNow ? 'Drop-off route' : 'Buy and drop-off route'
  return (
    <Frame label={title} onClose={onClose}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <div className="flex items-center gap-2">
          {payload && shown.length > 0 ? <StarMapViewButton payload={payload} label="Map" /> : null}
          {close}
        </div>
      </div>
      {step === 'final' && !noBuying && plan.missing.length > 0 && (
        <ul className="mb-3 space-y-1 text-sm text-amber-200">
          {plan.missing.map((row) => (
            <li key={`${row.missionGuid}-${row.commodity}`}>
              No station sells boxes that add up to {row.scu} SCU of {row.commodity}.
            </li>
          ))}
        </ul>
      )}
      {shown.length === 0 ? (
        <p className="text-sm text-slate-400">Nothing left on this route.</p>
      ) : (
        <StopList stops={shown} startId={step === 'final' && buyNow ? (buyStops.at(-1)?.navId || startId) : startId} />
      )}
      {step === 'purchase' && (
        <button type="button" className="site-btn-primary mt-4 px-4 py-2 text-sm" onClick={() => setStep('final')}>
          Show drop-offs
        </button>
      )}
    </Frame>
  )
}
