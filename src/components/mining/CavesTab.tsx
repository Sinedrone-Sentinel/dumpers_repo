import React, { useMemo, useState } from 'react'
import SiteTooltip from '../SiteTooltip'
import SurfaceRouteSteps from '../SurfaceRouteSteps'
import NavStartPicker from '../NavStartPicker'
import { useTelemetryAutofill } from '../../hooks/useTelemetryAutofill'
import { NAV_STARTS, NAV_SYSTEM_ORDER } from '../../lib/navStarts'
import {
  caveBodies,
  caveDisplayName,
  caveListNote,
  caveListTone,
  caveSites,
  smartCaveRoute,
  surfaceRoute,
  type CaveListTone,
  type CaveSite,
} from '../../lib/caveNav'

const CAVE_TONE_CLASS: Record<CaveListTone, string> = {
  short: 'text-green-300',
  long: 'text-amber-300',
  om: 'text-red-300',
}

export default function CavesTab() {
  const [startId, setStartId] = useState(NAV_STARTS[0]?.id ?? '')
  useTelemetryAutofill({ onStart: (id) => setStartId((current) => (current === (NAV_STARTS[0]?.id ?? '') ? id : current)) })
  const [openSystems, setOpenSystems] = useState<Set<string>>(() => new Set(NAV_SYSTEM_ORDER))
  const [openBodies, setOpenBodies] = useState<Set<string>>(() => new Set())
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const systems = useMemo(() => {
    const bySystem = new Map<string, { id: string; name: string; bodies: { id: string; name: string; label: string; caves: CaveSite[] }[] }>()
    for (const body of caveBodies) {
      const caves = caveSites
        .filter((cave) => cave.bodyId === body.id)
        .sort((a, b) => caveDisplayName(a).localeCompare(caveDisplayName(b)))
      if (caves.length === 0) continue
      const system = bySystem.get(body.systemId) ?? {
        id: body.systemId,
        name: body.systemName,
        bodies: [],
      }
      system.bodies.push({ id: body.id, name: body.name, label: body.label, caves })
      bySystem.set(body.systemId, system)
    }
    return [...bySystem.values()]
      .map((system) => ({
        ...system,
        bodies: system.bodies.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => (NAV_SYSTEM_ORDER.indexOf(a.id) === -1 ? 9 : NAV_SYSTEM_ORDER.indexOf(a.id)) - (NAV_SYSTEM_ORDER.indexOf(b.id) === -1 ? 9 : NAV_SYSTEM_ORDER.indexOf(b.id)))
  }, [])

  const selected = caveSites.find((cave) => cave.id === selectedId) ?? null
  const body = selected ? caveBodies.find((entry) => entry.id === selected.bodyId) ?? null : null
  const route = selected && startId ? smartCaveRoute(startId, selected) : null

  function toggle(set: Set<string>, id: string, update: (next: Set<string>) => void) {
    const next = new Set(set)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    update(next)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)] items-start">
      <section className="site-section min-w-0">
        <div className="site-section-header space-y-3">
          <NavStartPicker
            startId={startId}
            onChange={setStartId}
            tooltip="Where you are now. Type to search. The route uses the same system jumps as Smart Hauler, then the markers on the cave's planet or moon."
          />
        </div>
        <div className="site-section-body max-h-[70vh] overflow-y-auto !space-y-1">
          {systems.map((system) => {
            const systemOpen = openSystems.has(system.id)
            return (
              <div key={system.id}>
                <button
                  type="button"
                  className="site-dropdown-item font-medium"
                  onClick={() => toggle(openSystems, system.id, setOpenSystems)}
                >
                  {systemOpen ? '▾' : '▸'} {system.name}
                </button>
                {systemOpen && system.bodies.map((entry) => {
                  const bodyOpen = openBodies.has(entry.id)
                  return (
                    <div key={entry.id} className="pl-3">
                      <button
                        type="button"
                        className="site-dropdown-item"
                        onClick={() => toggle(openBodies, entry.id, setOpenBodies)}
                      >
                        {bodyOpen ? '▾' : '▸'} {entry.name}
                        <span className="site-hint ml-2">{entry.caves.length}</span>
                      </button>
                      {bodyOpen && (
                        <div className="pl-3">
                          <p className="site-menu-section text-xs font-medium text-slate-300">Cave</p>
                          {entry.caves.map((cave) => {
                            const surface = surfaceRoute(cave)
                            const tone = caveListTone(surface)
                            const active = cave.id === selectedId
                            return (
                              <SiteTooltip
                                key={cave.id}
                                side="right"
                                className="!block w-full"
                                content={caveListNote(surface)}
                              >
                                <button
                                  type="button"
                                  className={`site-dropdown-item text-left ${active ? 'site-dropdown-item-active' : ''}`}
                                  onClick={() => setSelectedId(cave.id)}
                                >
                                  <span className={CAVE_TONE_CLASS[tone]}>{caveDisplayName(cave)}</span>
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
            <p className="site-empty">Pick a cave. The route starts from the location selected on the left.</p>
          ) : !route.reachable ? (
            <p className="site-empty">No jump path from that starting location to {body.name}.</p>
          ) : (
            <div className="space-y-4 text-sm text-slate-200">
              <p>
                <span className="text-white">{caveDisplayName(selected)}</span>
                <span className="site-hint"> on {body.name}</span>
              </p>
              <SurfaceRouteSteps route={route} target="cave" />
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
