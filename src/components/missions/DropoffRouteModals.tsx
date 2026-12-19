import React, { useMemo, useState } from 'react'
import NavStartPicker from '../NavStartPicker'
import { useTelemetryAutofill } from '../../hooks/useTelemetryAutofill'
import StarMapViewButton from '../starMap/StarMapViewButton'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { NAV_STARTS } from '../../lib/navStarts'
import {
  DROPOFF_KIND_LABEL,
  orderDropoffStops,
  type DropoffKind,
  type DropoffStop,
} from '../../lib/missionDropoff'
import { describeJumps, navMap, pathBetween, pointById } from '../../lib/navSystems'
import { shoppingMapPayload, type StarMapShopStop } from '../../lib/starMapHighlight'
import { getStarMapData } from '../../lib/starMapData'
import DropoffGlyph from './DropoffGlyph'

function Frame({ label, children, onClose }: { label: string; children: React.ReactNode; onClose: () => void }) {
  useBodyScrollLock(true)
  return (
    <div className="site-modal-backdrop z-50" onClick={onClose}>
      <div className="flex min-h-full items-start justify-center p-4" onClick={(event) => event.stopPropagation()}>
        <div className="site-modal-shell mt-16 w-full max-w-lg overflow-visible p-4" role="dialog" aria-modal="true" aria-label={label}>
          {children}
        </div>
      </div>
    </div>
  )
}

export default function DropoffRouteModals({
  stops,
  onClose,
}: {
  stops: DropoffStop[]
  onClose: () => void
}) {
  const [startId, setStartId] = useState(NAV_STARTS[0]?.id ?? '')
  useTelemetryAutofill({ onStart: (id) => setStartId((current) => (current === (NAV_STARTS[0]?.id ?? '') ? id : current)) })
  const [planned, setPlanned] = useState(false)
  const [removed, setRemoved] = useState<Set<string>>(() => new Set())
  const kept = useMemo(
    () => stops
      .map((stop) => ({ ...stop, items: stop.items.filter((item) => !removed.has(item.missionGuid)) }))
      .filter((stop) => stop.items.length > 0),
    [stops, removed],
  )
  const ordered = useMemo(() => (planned ? orderDropoffStops(kept, startId) : []), [planned, kept, startId])
  const payload = useMemo(() => {
    if (!planned) return null
    const shopStops: StarMapShopStop[] = []
    for (const stop of ordered) {
      const kinds = [...new Set(stop.items.map((item) => item.kind))]
      for (const kind of kinds) {
        const where = stop.bodyName && stop.bodyName !== stop.place ? stop.bodyName : stop.place
        shopStops.push({
          place: where,
          kind,
          lines: stop.items
            .filter((item) => item.kind === kind)
            .map((item) => ({
              action: 'drop' as const,
              label: where === stop.place ? item.label : `${stop.place} — ${item.label}`,
            })),
        })
      }
    }
    return shoppingMapPayload(
      { category: 'dropoff', from: pointById(navMap, startId)?.name, stops: shopStops },
      getStarMapData().systems,
    )
  }, [planned, ordered, startId])

  if (!planned) {
    return (
      <Frame label="Drop-off route" onClose={onClose}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-white">Where are you?</h3>
          <button type="button" className="site-btn-ghost px-3 py-1 text-sm" onClick={onClose}>Close</button>
        </div>
        <NavStartPicker startId={startId} onChange={setStartId} />
        <button type="button" className="site-btn-primary mt-4 px-4 py-2 text-sm" onClick={() => setPlanned(true)}>
          GO
        </button>
      </Frame>
    )
  }

  return (
    <Frame label="Drop-off route" onClose={onClose}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-white">Drop-off route</h3>
        <div className="flex items-center gap-2">
          {payload && ordered.length > 0 ? <StarMapViewButton payload={payload} label="Map" /> : null}
          <button type="button" className="site-btn-ghost px-3 py-1 text-sm" onClick={onClose}>Close</button>
        </div>
      </div>
      {ordered.length === 0 ? (
        <p className="text-sm text-slate-400">No drop-offs left on this route.</p>
      ) : (
      <ol className="space-y-3 text-sm text-slate-200">
        {ordered.map((stop, index) => {
          const previous = index === 0 ? startId : ordered[index - 1].navId
          const jumps = stop.navId && previous
            ? describeJumps(pathBetween(navMap, previous, stop.navId).hops)
            : []
          return (
            <li key={stop.place}>
              {jumps.length > 0 && (
                <p className="mb-1 text-xs text-slate-400">{jumps.join('. ')}.</p>
              )}
              <p className="font-medium text-white">
                {index + 1}. {stop.place}{stop.bodyName ? ` on ${stop.bodyName}` : ''}
              </p>
              <ul className="mt-1 space-y-1">
                {stop.items.map((item) => (
                  <li key={item.missionGuid} className="flex items-center gap-2">
                    <button
                      type="button"
                      className="shrink-0 text-base font-bold leading-none text-red-400 hover:text-red-300"
                      aria-label={`Remove ${item.label}`}
                      onClick={() => setRemoved((current) => {
                        const next = new Set(current)
                        next.add(item.missionGuid)
                        return next
                      })}
                    >
                      ×
                    </button>
                    <DropoffGlyph kind={item.kind as DropoffKind} />
                    <span>{DROPOFF_KIND_LABEL[item.kind]}</span>
                    <span className="text-slate-300">{item.label}</span>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ol>
      )}
    </Frame>
  )
}
