import React, { useMemo, useState } from 'react'
import SiteTooltip from '../SiteTooltip'
import SurfaceRouteSteps from '../SurfaceRouteSteps'
import {
  caveBody,
  caveListNote,
  caveListTone,
  onyxFacilities,
  surfaceRoute,
  type CaveListTone,
  type CaveSmartRoute,
  type OnyxFacility,
} from '../../lib/caveNav'

const TONE_CLASS: Record<CaveListTone, string> = {
  short: 'text-green-300',
  long: 'text-amber-300',
  om: 'text-red-300',
}

function facilityOrder(a: OnyxFacility, b: OnyxFacility): number {
  return a.code.localeCompare(b.code, undefined, { numeric: true })
}

export default function AsdFinderTab() {
  const [search, setSearch] = useState('')
  const [openBodies, setOpenBodies] = useState<Set<string>>(() => new Set())
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const term = search.trim().toLowerCase()
  const groups = useMemo(() => {
    const byBody = new Map<string, OnyxFacility[]>()
    for (const facility of onyxFacilities) {
      const body = caveBody(facility.bodyId)
      const haystack = `${facility.name} ${facility.code} ${body?.name ?? ''} ${body?.label ?? ''}`.toLowerCase()
      if (term && !haystack.includes(term)) continue
      const list = byBody.get(facility.bodyId)
      if (list) list.push(facility)
      else byBody.set(facility.bodyId, [facility])
    }
    return [...byBody.entries()]
      .map(([bodyId, facilities]) => ({ body: caveBody(bodyId), bodyId, facilities: facilities.sort(facilityOrder) }))
      .sort((a, b) => (a.body?.label ?? a.bodyId).localeCompare(b.body?.label ?? b.bodyId, undefined, { numeric: true }))
  }, [term])

  const selected = onyxFacilities.find((facility) => facility.id === selectedId) ?? null
  const body = selected ? caveBody(selected.bodyId) : null
  const route: CaveSmartRoute | null = selected && body
    ? { reachable: true, jumps: [], alreadyThere: true, bodyName: body.name, surface: surfaceRoute(selected) }
    : null

  function toggleBody(id: string) {
    setOpenBodies((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)] items-start">
      <section className="site-section min-w-0">
        <div className="site-section-header space-y-3">
          <SiteTooltip side="top" content="Search by facility code (S2A3), name, moon, or planet.">
            <label className="block">
              <span className="site-label">Find a facility</span>
              <input
                className="site-input mt-1 w-full px-3 py-2"
                value={search}
                placeholder="S2A3"
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </SiteTooltip>
        </div>
        <div className="site-section-body max-h-[70vh] overflow-y-auto !space-y-1">
          {groups.length === 0 ? (
            <p className="site-empty">No facility matches that search.</p>
          ) : groups.map(({ body: group, bodyId, facilities }) => {
            const open = term.length > 0 || openBodies.has(bodyId)
            return (
              <div key={bodyId}>
                <button type="button" className="site-dropdown-item font-medium" onClick={() => toggleBody(bodyId)}>
                  {open ? '▾' : '▸'} {group?.name ?? bodyId}
                  <span className="site-hint ml-2">{group?.label}</span>
                </button>
                {open && (
                  <div className="pl-3">
                    {facilities.map((facility) => {
                      const surface = surfaceRoute(facility)
                      const tone = caveListTone(surface)
                      const active = facility.id === selectedId
                      return (
                        <SiteTooltip
                          key={facility.id}
                          side="right"
                          className="!block w-full"
                          content={caveListNote(surface, 'The facility')}
                        >
                          <button
                            type="button"
                            className={`site-dropdown-item text-left ${active ? 'site-dropdown-item-active' : ''}`}
                            onClick={() => setSelectedId(facility.id)}
                          >
                            <span className={TONE_CLASS[tone]}>{facility.name}</span>
                          </button>
                        </SiteTooltip>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="site-section min-w-0">
        <div className="site-section-header">
          <h2 className="text-base font-semibold text-white">Smart Route</h2>
        </div>
        <div className="site-section-body">
          {!selected || !body || !route ? (
            <p className="site-empty">Pick a facility. Directions start on its planet or moon.</p>
          ) : (
            <div className="space-y-4 text-sm text-slate-200">
              <p>
                <span className="text-white">{selected.name}</span>
                <span className="site-hint"> on {body.name}</span>
              </p>
              <SurfaceRouteSteps route={route} target="facility" onBody />
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
