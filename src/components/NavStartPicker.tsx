import React, { useEffect, useMemo, useState } from 'react'
import SiteTooltip from './SiteTooltip'
import { navMap, type NavPoint } from '../lib/navSystems'
import { NAV_STARTS, NAV_SYSTEM_ORDER } from '../lib/navStarts'

function startMatches(point: NavPoint, term: string): boolean {
  if (!term) return true
  const systemName = navMap.systems.find((system) => system.id === point.system)?.name ?? ''
  return `${point.name} ${systemName}`.toLowerCase().includes(term)
}

/** Searchable "Starting location" field over every quantum point Smart Hauler knows. */
export default function NavStartPicker({
  startId,
  onChange,
  tooltip,
}: {
  startId: string
  onChange: (id: string) => void
  tooltip?: string
}) {
  const selectedStart = NAV_STARTS.find((point) => point.id === startId) ?? null
  const [startText, setStartText] = useState(selectedStart?.name ?? '')
  const [startOpen, setStartOpen] = useState(false)
  const [narrowed, setNarrowed] = useState(false)

  useEffect(() => {
    if (!startOpen) setStartText(selectedStart?.name ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow outside changes to the start only
  }, [startId])

  const startChoices = useMemo(() => {
    const term = startText.trim().toLowerCase()
    const showingAll = !narrowed || term.length === 0
    return NAV_STARTS.filter((point) => showingAll || startMatches(point, term))
  }, [startText, narrowed])

  const field = (
      <label className="relative block">
        <span className="site-label">Starting location</span>
        <input
          className="site-input mt-1 w-full px-3 py-2"
          value={startText}
          onFocus={(event) => {
            setNarrowed(false)
            setStartOpen(true)
            event.currentTarget.select()
          }}
          onChange={(event) => {
            const value = event.target.value
            setStartText(value)
            setNarrowed(true)
            setStartOpen(true)
            const exact = NAV_STARTS.find((point) => point.name.toLowerCase() === value.trim().toLowerCase())
            if (exact) onChange(exact.id)
          }}
          onBlur={(event) => {
            const next = event.relatedTarget
            if (next instanceof Node && event.currentTarget.parentElement?.contains(next)) return
            setStartOpen(false)
            if (selectedStart) setStartText(selectedStart.name)
          }}
        />
        {startOpen && (
          <div className="site-dropdown-list left-0 right-0 top-full z-50 max-h-72 overflow-y-auto">
            {startChoices.length === 0 ? (
              <p className="site-hint px-3 py-2">No matching location.</p>
            ) : NAV_SYSTEM_ORDER.map((systemId) => {
              const points = startChoices.filter((point) => point.system === systemId)
              if (points.length === 0) return null
              const systemName = navMap.systems.find((system) => system.id === systemId)?.name ?? systemId
              return (
                <div key={systemId}>
                  <p className="site-menu-section">{systemName}</p>
                  {points.map((point) => (
                    <button
                      key={point.id}
                      type="button"
                      className={`site-dropdown-item w-full text-left ${point.id === startId ? 'site-dropdown-item-active' : ''}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        onChange(point.id)
                        setStartText(point.name)
                        setNarrowed(false)
                        setStartOpen(false)
                      }}
                    >
                      {point.name}
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        )}
      </label>
  )

  if (!tooltip) return field
  return (
    <SiteTooltip side="top" content={tooltip}>
      {field}
    </SiteTooltip>
  )
}
