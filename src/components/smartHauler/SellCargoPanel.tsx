import { useEffect, useMemo, useState } from 'react'
import { navMap, pointById } from '../../lib/navSystems'
import { haulMapPayload, writeLiveHaul } from '../../lib/starMapHighlight'
import { getStarMapData } from '../../lib/starMapData'
import StarMapViewButton from '../starMap/StarMapViewButton'
import {
  CRATE_SCU,
  applyHaulAvailability,
  haulDistanceKm,
  haulTravelText,
  planSellCargoRoute,
  uexLookupText,
  type HaulOffer,
  type SellCargoNeed,
  type SellCargoRoute,
  type SellCargoStopLine,
} from '../../lib/smartHauler'
import { fetchHaulAvailability } from '../../lib/smartHaulerAvailability'

interface SellRow {
  id: number
  commodity: string
  query: string
  scu: string
  minCrate: number
  maxCrate: number
  submitted: boolean
}

interface LineState {
  status: 'found' | 'partial' | 'done'
  soldHere: number
  partial: string
  note: string | null
}

let nextRowId = 1

function blankRow(): SellRow {
  return {
    id: nextRowId++,
    commodity: '',
    query: '',
    scu: '',
    minCrate: 1,
    maxCrate: 32,
    submitted: false,
  }
}

function rowBlank(row: SellRow) {
  return !row.commodity && !row.query.trim() && !row.scu.trim()
}

function rowFieldsOk(row: SellRow) {
  return {
    commodity: !!row.commodity,
    scu: Math.round(Number(row.scu)) > 0,
    crates: row.minCrate <= row.maxCrate,
  }
}

function money(value: number): string {
  return `${Math.round(value).toLocaleString()} aUEC`
}

function lineKey(pointId: string, commodity: string) {
  return `${pointId}:${commodity}`
}

export default function SellCargoPanel({
  startId,
  sells,
  inSystem,
}: {
  startId: string
  sells: HaulOffer[]
  inSystem?: (pointId: string) => boolean
}) {
  const [rows, setRows] = useState<SellRow[]>(() => [blankRow()])
  const [busy, setBusy] = useState(false)
  const [liveSells, setLiveSells] = useState<HaulOffer[] | null>(null)
  const [liveFailed, setLiveFailed] = useState(false)
  const [route, setRoute] = useState<SellCargoRoute | null>(null)
  const [step, setStep] = useState(0)
  const [avoid, setAvoid] = useState<{ pointId: string; commodity: string }[]>([])
  const [lineState, setLineState] = useState<Record<string, LineState>>({})
  const [sold, setSold] = useState<Record<string, { scu: number; earned: number }>>({})
  const [note, setNote] = useState<string | null>(null)
  const commodities = useMemo(() => {
    const byName = new Map<string, number | undefined>()
    for (const offer of sells) if (!byName.has(offer.commodity)) byName.set(offer.commodity, offer.commodityId)
    return [...byName.entries()].map(([name, id]) => ({ name, id })).sort((a, b) => a.name.localeCompare(b.name))
  }, [sells])
  const cargo = useMemo<SellCargoNeed[]>(() => rows.flatMap((row) => {
    if (rowBlank(row)) return []
    return [{
      commodity: row.commodity,
      scu: Math.round(Number(row.scu)) || 0,
      minCrateScu: row.minCrate,
      maxCrateScu: row.maxCrate,
    }]
  }), [rows])
  const current = route?.stops[step] ?? null
  const haulPayload = useMemo(() => {
    if (!route?.stops.length) return null
    const stops = route.stops.map((stop) => ({
      place: stop.place,
      lines: stop.lines.map((line) => ({ action: 'sell' as const, label: `${line.scu} SCU of ${line.commodity}` })),
    }))
    return haulMapPayload({
      from: pointById(navMap, startId)?.name,
      current: step,
      stops,
      pins: stops,
    }, getStarMapData().systems)
  }, [route, startId, step])
  useEffect(() => {
    writeLiveHaul(haulPayload)
  }, [haulPayload])

  function update(id: number, patch: Partial<SellRow>) {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  function cargoLeft(soldNow: Record<string, { scu: number; earned: number }>): SellCargoNeed[] {
    return cargo.map((need) => ({
      ...need,
      scu: Math.max(0, need.scu - (soldNow[need.commodity]?.scu || 0)),
    })).filter((need) => need.scu > 0)
  }

  function planFrom(fromId: string, offers: HaulOffer[], nextAvoid: { pointId: string; commodity: string }[], left: SellCargoNeed[]) {
    const scoped = inSystem ? offers.filter((offer) => inSystem(offer.pointId)) : offers
    return planSellCargoRoute({
      fromId,
      cargo: left,
      sells: scoped,
      avoid: nextAvoid,
      km: (a, b) => haulDistanceKm(navMap, a, b),
    })
  }

  async function findBuyers() {
    const active = rows.filter((row) => !rowBlank(row))
    const invalid = active.some((row) => {
      const ok = rowFieldsOk(row)
      return !ok.commodity || !ok.scu || !ok.crates
    })
    if (active.length === 0 || invalid) {
      setRows((prev) => prev.map((row) => (rowBlank(row) ? row : { ...row, submitted: true })))
      return
    }
    const ids = active.flatMap((row) => {
      const id = commodities.find((entry) => entry.name === row.commodity)?.id
      return id != null ? [id] : []
    })
    setBusy(true)
    const report = await fetchHaulAvailability(ids.length ? ids : undefined)
    setBusy(false)
    const live = report ? applyHaulAvailability({ buys: [], sells }, report).sells : sells
    setLiveSells(live)
    setLiveFailed(!report)
    const planned = planFrom(startId, live, [], active.map((row) => ({
      commodity: row.commodity,
      scu: Math.round(Number(row.scu)),
      minCrateScu: row.minCrate,
      maxCrateScu: row.maxCrate,
    })))
    setAvoid([])
    setSold({})
    setLineState({})
    setStep(0)
    setRoute(planned)
    if (planned.stops.length === 0) {
      setNote(report
        ? inSystem
          ? 'No buyer was found in this system from a check in the last 7 days.'
          : 'No buyer was found from a check in the last 7 days.'
        : 'No terminal buys those commodities in those crate sizes.')
    } else if (planned.unsold.length) {
      setNote(`No buyer takes the remaining ${planned.unsold.map((row) => `${row.scu} SCU of ${row.commodity}`).join(', ')}.`)
    } else {
      setNote(null)
    }
  }

  function finishStop(nextSold: Record<string, { scu: number; earned: number }>, nextAvoid: { pointId: string; commodity: string }[]) {
    if (!current || !liveSells) return
    const left = cargoLeft(nextSold)
    if (left.length === 0) {
      setRoute((prev) => prev ? { ...prev, unsold: [] } : prev)
      setStep(route?.stops.length ?? 0)
      setNote(null)
      return
    }
    const planned = planFrom(current.pointId, liveSells, nextAvoid, left)
    setAvoid(nextAvoid)
    setRoute(planned)
    setStep(0)
    setLineState({})
    if (planned.stops.length === 0) {
      setNote(`No other buyer takes the remaining ${left.map((row) => `${row.scu} SCU of ${row.commodity}`).join(', ')}.`)
    } else if (planned.unsold.length) {
      setNote(`No buyer takes the remaining ${planned.unsold.map((row) => `${row.scu} SCU of ${row.commodity}`).join(', ')}.`)
    } else {
      setNote(null)
    }
  }

  function confirmLine(line: SellCargoStopLine, soldHere: number) {
    if (!current) return
    const key = lineKey(current.pointId, line.commodity)
    const earnedAdd = Math.round(soldHere * line.offer.price)
    const nextSold = {
      ...sold,
      [line.commodity]: {
        scu: (sold[line.commodity]?.scu || 0) + soldHere,
        earned: (sold[line.commodity]?.earned || 0) + earnedAdd,
      },
    }
    const remainingBefore = (cargo.find((row) => row.commodity === line.commodity)?.scu || 0) - (sold[line.commodity]?.scu || 0)
    const leftover = soldHere < remainingBefore
    const nextAvoid = leftover
      ? [...avoid, { pointId: current.pointId, commodity: line.commodity }]
      : avoid
    const nextLines = { ...lineState, [key]: { status: 'done' as const, soldHere, partial: '', note: null } }
    setSold(nextSold)
    setAvoid(nextAvoid)
    setLineState(nextLines)
    const pending = current.lines.some((entry) => {
      if (entry.commodity === line.commodity) return false
      return nextLines[lineKey(current.pointId, entry.commodity)]?.status !== 'done'
    })
    if (!pending) finishStop(nextSold, nextAvoid)
  }

  function resetRoute() {
    setRoute(null)
    setStep(0)
    setAvoid([])
    setLineState({})
    setSold({})
    setNote(null)
    setLiveSells(null)
    setLiveFailed(false)
  }

  const locked = !!route
  const finished = !!route && !current && cargoLeft(sold).length === 0
  const from = current ? pointById(navMap, current.fromId) : pointById(navMap, startId)
  const travel = current ? haulTravelText(current.fromId, current.pointId) : ''

  return (
    <div className="site-card space-y-4 p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">Sell what I have</h2>
      {rows.map((row) => {
        const choices = row.query.trim()
          ? commodities.filter((entry) => entry.name.toLowerCase().includes(row.query.trim().toLowerCase())).slice(0, 30)
          : []
        const ok = rowFieldsOk(row)
        const missing = {
          commodity: row.submitted && !locked && !rowBlank(row) && !ok.commodity,
          scu: row.submitted && !locked && !rowBlank(row) && !ok.scu,
          crates: row.submitted && !locked && !rowBlank(row) && !ok.crates,
        }
        return (
          <div key={row.id} className="site-surface space-y-3 p-3">
            <div className="grid gap-3 md:grid-cols-5">
              <label className="relative block md:col-span-2">
                <span className="site-label site-required">Commodity</span>
                <input
                  className="site-input mt-1 w-full px-3 py-2"
                  aria-invalid={missing.commodity}
                  aria-required
                  value={row.query || row.commodity}
                  disabled={locked}
                  placeholder={row.commodity || 'Search commodities with a buyer'}
                  onChange={(event) => update(row.id, { query: event.target.value, commodity: '' })}
                />
                {row.query.trim() && !locked && (
                  <div className="site-dropdown-list left-0 right-0 top-full z-40 max-h-60 overflow-y-auto">
                    {choices.length === 0 ? (
                      <p className="site-hint px-3 py-2">No terminal buys that.</p>
                    ) : choices.map((entry) => (
                      <button
                        key={entry.name}
                        type="button"
                        className="site-dropdown-item w-full text-left"
                        onClick={() => update(row.id, { commodity: entry.name, query: '' })}
                      >
                        {entry.name}
                      </button>
                    ))}
                  </div>
                )}
              </label>
              <label className="block">
                <span className="site-label site-required">Total SCU</span>
                <input
                  className="site-input mt-1 w-full px-3 py-2"
                  aria-invalid={missing.scu}
                  aria-required
                  inputMode="numeric"
                  value={row.scu}
                  disabled={locked}
                  onChange={(event) => update(row.id, { scu: event.target.value.replace(/[^\d]/g, '') })}
                />
              </label>
              <label className="block">
                <span className="site-label">Smallest crate</span>
                <select
                  className="site-input mt-1 w-full px-3 py-2"
                  aria-invalid={missing.crates}
                  value={row.minCrate}
                  disabled={locked}
                  onChange={(event) => update(row.id, { minCrate: Number(event.target.value) })}
                >
                  {CRATE_SCU.map((size) => <option key={size} value={size}>{size} SCU</option>)}
                </select>
              </label>
              <label className="block">
                <span className="site-label">Largest crate</span>
                <select
                  className="site-input mt-1 w-full px-3 py-2"
                  aria-invalid={missing.crates}
                  value={row.maxCrate}
                  disabled={locked}
                  onChange={(event) => update(row.id, { maxCrate: Number(event.target.value) })}
                >
                  {CRATE_SCU.map((size) => <option key={size} value={size}>{size} SCU</option>)}
                </select>
              </label>
            </div>
            {missing.crates && <p className="site-error-text">The smallest crate cannot be larger than the largest crate.</p>}
            {(missing.commodity || missing.scu) && <p className="site-error-text" role="alert">Fill in the fields marked in red.</p>}
            {!locked && (
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="site-btn-ghost px-3 py-1.5 text-sm"
                  onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((entry) => entry.id !== row.id) : [blankRow()]))}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        )
      })}
      {!locked && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="site-btn-secondary px-3 py-1.5 text-sm" onClick={() => setRows((prev) => [...prev, blankRow()])}>
            Add commodity
          </button>
          <button type="button" className="site-btn-primary px-3 py-1.5 text-sm" disabled={busy} onClick={() => void findBuyers()}>
            {busy ? 'Checking UEX stock…' : 'Find buyers'}
          </button>
        </div>
      )}

      {current && (
        <div className="site-surface space-y-3 p-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-blue-400">Go to {current.place}{from ? ` from ${from.name}` : ''}.</p>
            {haulPayload && <StarMapViewButton payload={haulPayload} />}
          </div>
          {travel && <p className="text-sm text-white">{travel}</p>}
          {current.lines.map((line) => {
            const key = lineKey(current.pointId, line.commodity)
            const state = lineState[key] || { status: 'found', soldHere: 0, partial: '', note: null }
            const left = (cargo.find((row) => row.commodity === line.commodity)?.scu || 0) - (sold[line.commodity]?.scu || 0)
            return (
              <div key={key} className="space-y-2 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                <p className="text-sm text-white">
                  Sell {line.scu} SCU of {line.commodity} at {money(line.offer.price)} per SCU, about {money(line.scu * line.offer.price)}.
                </p>
                <p className="text-sm text-green-400">{uexLookupText(line.offer.uexStatus, line.offer.uexVerifiedAt, 'sell')}</p>
                {line.scu < left && (
                  <p className="site-hint">UEX reports that terminal takes {line.scu} SCU right now. The rest goes to the next buyer.</p>
                )}
                {state.status === 'partial' && (
                  <label className="block">
                    <span className="site-label">SCU you were able to sell</span>
                    <input
                      className="site-input mt-1 w-full px-3 py-2"
                      inputMode="numeric"
                      value={state.partial}
                      placeholder={`Less than ${line.scu}`}
                      onChange={(event) => setLineState((prev) => ({
                        ...prev,
                        [key]: { ...state, partial: event.target.value.replace(/[^\d]/g, ''), note: null },
                      }))}
                    />
                  </label>
                )}
                {state.note && <p className="site-hint">{state.note}</p>}
                {state.status === 'done' ? (
                  <p className="site-hint">Sold {state.soldHere} SCU of {line.commodity} here.</p>
                ) : (
                  <div className="flex flex-wrap justify-end gap-2">
                    {state.status === 'found' && (
                      <>
                        <button type="button" className="site-btn-secondary px-3 py-1.5 text-sm" onClick={() => confirmLine(line, 0)}>
                          Zero
                        </button>
                        <button
                          type="button"
                          className="site-btn-secondary px-3 py-1.5 text-sm"
                          onClick={() => setLineState((prev) => ({ ...prev, [key]: { status: 'partial', soldHere: 0, partial: '', note: null } }))}
                        >
                          Partial
                        </button>
                        <button type="button" className="site-btn-primary px-3 py-1.5 text-sm" onClick={() => confirmLine(line, line.scu)}>
                          Full
                        </button>
                      </>
                    )}
                    {state.status === 'partial' && (
                      <>
                        <button
                          type="button"
                          className="site-btn-secondary px-3 py-1.5 text-sm"
                          onClick={() => setLineState((prev) => ({ ...prev, [key]: { status: 'found', soldHere: 0, partial: '', note: null } }))}
                        >
                          Back
                        </button>
                        <button
                          type="button"
                          className="site-btn-primary px-3 py-1.5 text-sm"
                          onClick={() => {
                            const amount = Math.round(Number(state.partial))
                            if (!Number.isFinite(amount) || amount <= 0 || amount >= line.scu) {
                              setLineState((prev) => ({ ...prev, [key]: { ...state, note: `Enter a number from 1 to ${line.scu - 1}.` } }))
                              return
                            }
                            confirmLine(line, amount)
                          }}
                        >
                          Next buyer
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          {route && route.stops.length > 1 && (
            <div className="space-y-1">
              {route.stops.slice(step + 1).map((stop) => (
                <p key={`${stop.pointId}-${stop.lines.map((line) => line.commodity).join('-')}`} className="site-hint">
                  Then {stop.place}: {stop.lines.map((line) => `${line.scu} SCU of ${line.commodity}`).join(', ')}.
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {finished && (
        <div className="space-y-1 text-sm text-white">
          {cargo.map((need) => (
            <p key={need.commodity}>
              Sold {sold[need.commodity]?.scu || 0} SCU of {need.commodity} for about {money(sold[need.commodity]?.earned || 0)}.
            </p>
          ))}
        </div>
      )}
      {liveFailed && route && <p className="site-hint">Live UEX stock could not be checked, so this uses the saved price list.</p>}
      {note && <p className="site-hint">{note}</p>}
      {locked && (
        <div className="flex justify-end">
          <button type="button" className="site-btn-secondary px-3 py-1.5 text-sm" onClick={resetRoute}>
            Edit cargo
          </button>
        </div>
      )}
    </div>
  )
}
