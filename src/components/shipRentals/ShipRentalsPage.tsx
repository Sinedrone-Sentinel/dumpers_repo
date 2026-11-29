import { useMemo, useState } from 'react'
import SiteTooltip from '../SiteTooltip'
import { RENTAL_ATTRIBUTION, RENTAL_SYSTEMS, filterRentals } from '../../lib/shipRentals'

function shopKey(system: string, shop: string) {
  return `${system}|${shop}`
}

export default function ShipRentalsPage() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const searching = query.trim().length > 0
  const systems = useMemo(() => filterRentals(RENTAL_SYSTEMS, query), [query])

  const toggle = (key: string) => {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <main className="site-shell relative z-10 px-4 py-8">
      <div className="mx-auto w-full max-w-4xl">
        <h1 className="site-page-title text-center">Ship Rentals</h1>
        <p data-seo="tool-intro" className="mx-auto mt-3 max-w-2xl text-center text-sm leading-relaxed text-slate-300">
          Every rental counter in each system, the ships it rents, and what each one costs.
        </p>

        <div className="mx-auto mt-6 max-w-md">
          <input
            type="search"
            className="site-input w-full px-3 py-2"
            placeholder="Search ships"
            aria-label="Search ships"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        {systems.length === 0 ? (
          <p className="site-empty mt-6 text-center">No rental counter has a ship by that name.</p>
        ) : (
          <div className="mt-6 space-y-6">
            {systems.map((system) => (
              <section key={system.name} className="site-section">
                <header className="site-section-header flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-semibold text-white">{system.name}</h2>
                  <span className="site-hint text-xs">
                    {system.shops.length} {system.shops.length === 1 ? 'shop' : 'shops'}
                  </span>
                </header>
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
              </section>
            ))}
          </div>
        )}

        <p className="site-hint mt-6 text-center text-xs">{RENTAL_ATTRIBUTION}</p>
      </div>
    </main>
  )
}
