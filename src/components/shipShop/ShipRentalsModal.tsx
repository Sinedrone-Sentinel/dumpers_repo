import { useMemo, useState } from 'react'
import SiteTooltip from '../SiteTooltip'
import { RENTAL_ATTRIBUTION, RENTAL_SYSTEMS, filterRentals } from '../../lib/shipRentals'
import { ShopModalFrame } from './ShipShopCart'

function shopKey(system: string, shop: string) {
  return `${system}|${shop}`
}

export default function ShipRentalsModal({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const [openSystems, setOpenSystems] = useState<Set<string>>(() => new Set())
  const searching = query.trim().length > 0
  const systems = useMemo(() => filterRentals(RENTAL_SYSTEMS, query), [query])

  const flip = (setter: typeof setOpen) => (key: string) => {
    setter((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }
  const toggle = flip(setOpen)
  const toggleSystem = flip(setOpenSystems)

  return (
    <ShopModalFrame onClose={onClose}>
      <div
        className="site-modal-shell mt-16 flex h-[min(80dvh,calc(100dvh-6rem))] w-full max-w-3xl flex-col overflow-hidden p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Where to rent"
      >
        <div className="mb-3 flex items-center gap-3">
          <h3 className="min-w-0 flex-1 truncate text-base font-semibold text-white">Where to Rent</h3>
          <button type="button" className="site-btn-ghost shrink-0 px-3 py-1 text-sm" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <input
          type="search"
          className="site-input mb-3 w-full shrink-0 px-3 py-2"
          placeholder="Search ships"
          aria-label="Search ships"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        <div data-shop-modal-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain">
          {systems.length === 0 ? (
            <p className="site-empty text-center">No rental counter has a ship by that name.</p>
          ) : (
            systems.map((system) => {
              const systemOpen = searching || openSystems.has(system.name)
              return (
                <section key={system.name} className="site-section">
                  <button
                    type="button"
                    className={`site-section-header flex w-full items-baseline justify-between gap-3 text-left ${systemOpen ? '' : 'border-b-0'}`}
                    aria-expanded={systemOpen}
                    onClick={() => toggleSystem(system.name)}
                  >
                    <h4 className="text-base font-semibold text-white">{system.name}</h4>
                    <span className="site-hint text-xs">
                      {system.shops.length} {system.shops.length === 1 ? 'shop' : 'shops'} {systemOpen ? '\u25B4' : '\u25BE'}
                    </span>
                  </button>
                  {systemOpen && (
                    <div className="site-section-body">
                      {system.shops.map((shop) => {
                        const key = shopKey(system.name, shop.name)
                        const expanded = searching || open.has(key)
                        return (
                          <div key={key} className="site-card">
                            <button
                              type="button"
                              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                              aria-expanded={expanded}
                              onClick={() => toggle(key)}
                            >
                              <span className="font-medium text-white">{shop.name}</span>
                              <span className="site-hint shrink-0 text-xs">
                                {shop.ships.length} {shop.ships.length === 1 ? 'ship' : 'ships'} {expanded ? '\u25B4' : '\u25BE'}
                              </span>
                            </button>
                            {expanded && (
                              <div className="site-table-wrap mx-4 mb-4">
                                <table className="site-table w-full">
                                  <thead>
                                    <tr>
                                      <th className="text-left">Ship</th>
                                      <th className="text-right">
                                        <SiteTooltip side="top" content="What this counter charges to rent the ship.">
                                          <span>Rental price</span>
                                        </SiteTooltip>
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {shop.ships.map((ship) => (
                                      <tr key={ship.id ?? ship.name}>
                                        <td>{ship.name}</td>
                                        <td className="text-right tabular-nums">{ship.price.toLocaleString()} aUEC</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )
            })
          )}
        </div>

        <p className="site-hint mt-3 shrink-0 text-xs">{RENTAL_ATTRIBUTION}</p>
      </div>
    </ShopModalFrame>
  )
}
