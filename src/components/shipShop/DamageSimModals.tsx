import { useMemo, useState } from 'react'
import AppModal from '../layout/AppModal'
import {
  defensesFromFit,
  SHIPS,
  statsForFitted,
  stockPorts,
  type FittedPart,
} from '../../lib/shipShopData'
import { shipItems } from '../../lib/shipItemCatalog'
import {
  formatShopNumber,
  isContinuousBeam,
  pelletAlpha,
  shieldPass,
  shotAgainstDefenses,
  type PelletAlpha,
  type ShieldFace,
  type ShotVerdict,
} from '../../lib/shipShopMath'

const VERDICT_LABEL: Record<ShotVerdict, string> = {
  pierces: 'Pierces',
  spreads: 'Spreads',
  absorbed: 'Absorbed',
  deflected: 'Deflected',
}

const VERDICT_BADGE: Record<ShotVerdict, string> = {
  pierces: 'site-badge-red',
  spreads: 'site-badge-amber',
  absorbed: 'site-badge-slate',
  deflected: 'site-badge-green',
}

interface GunOption {
  id: string
  name: string
  size: number
  damageType: string
  alpha: PelletAlpha
}

interface TargetDefenses {
  id: string
  name: string
  maker: string
  face: ShieldFace | null
  deflection: { physical: number; energy: number }
}

function percentLabel(value: number): string {
  return `${Math.round(value * 100)}%`
}

function gunOptions(items: { entityClass: string; displayName: string; size: number; damageType?: string | null; stats: Record<string, number> }[]): GunOption[] {
  const rows: GunOption[] = []
  for (const item of items) {
    if (isContinuousBeam(item.stats)) continue
    const alpha = pelletAlpha(item.stats)
    if (alpha.physical <= 0 && alpha.energy <= 0 && alpha.distortion <= 0) continue
    rows.push({
      id: item.entityClass,
      name: item.displayName,
      size: item.size,
      damageType: item.damageType || '',
      alpha,
    })
  }
  rows.sort((a, b) => a.name.localeCompare(b.name))
  return rows
}

function BoundaryBar({ through, threshold }: { through: number; threshold: number }) {
  const scale = Math.max(through, threshold, 1)
  const boundary = Math.min(100, (threshold / scale) * 100)
  const fill = Math.min(100, (through / scale) * 100)
  return (
    <div className="site-progress relative">
      <div className="site-progress-bar" style={{ width: `${fill}%` }} />
      <span
        className="absolute top-0 bottom-0 w-px bg-slate-200"
        style={{ left: `${boundary}%` }}
      />
    </div>
  )
}

function HealthSlider({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: number
  disabled?: boolean
  onChange: (next: number) => void
}) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="site-label flex items-center justify-between gap-2">
        {label}
        <span className="text-slate-300">{percentLabel(value)}</span>
      </span>
      <input
        type="range"
        className="site-range mt-2 w-full"
        min={0}
        max={100}
        step={1}
        disabled={disabled}
        value={Math.round(value * 100)}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
      />
    </label>
  )
}

function stockTargets(): TargetDefenses[] {
  return SHIPS.map((ship) => {
    const defenses = defensesFromFit(stockPorts(ship))
    return {
      id: ship.id,
      name: ship.displayName,
      maker: ship.manufacturer,
      face: defenses.face,
      deflection: defenses.deflection,
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

export function PenetrationModal({
  guns,
  currentShipId,
  onClose,
}: {
  guns: GunOption[]
  currentShipId: string | null
  onClose: () => void
}) {
  const targets = useMemo(stockTargets, [])
  const [gunId, setGunId] = useState(guns[0]?.id || '')
  const [query, setQuery] = useState('')
  const [focusId, setFocusId] = useState(currentShipId || targets[0]?.id || '')
  const [shieldHealth, setShieldHealth] = useState(1)
  const [armorHealth, setArmorHealth] = useState(1)
  const gun = guns.find((entry) => entry.id === gunId) || guns[0]
  const needle = query.trim().toLowerCase()
  const shown = targets.filter((target) => !needle || `${target.name} ${target.maker}`.toLowerCase().includes(needle))
  const focus = targets.find((target) => target.id === focusId) || shown[0]
  const focusShot = gun && focus
    ? shotAgainstDefenses(gun.alpha, focus.face, focus.deflection, shieldHealth, armorHealth)
    : null

  return (
    <AppModal title="Penetration" size="xl" onClose={onClose} subtitle="One fitted gun against each ship's stock shield and armor.">
      <div className="space-y-4">
        <label className="block">
          <span className="site-label">Gun</span>
          <select className="site-input mt-1 w-full px-3 py-2" value={gun?.id || ''} onChange={(event) => setGunId(event.target.value)}>
            {guns.map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.name}</option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-4 sm:flex-row">
          <HealthSlider label="Shield health" value={shieldHealth} onChange={setShieldHealth} />
          <HealthSlider label="Armor health" value={armorHealth} onChange={setArmorHealth} />
        </div>
        <label className="block">
          <span className="site-label">Ship</span>
          <input
            className="site-input mt-1 w-full px-3 py-2"
            value={query}
            placeholder="Search ships and ground vehicles"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {focus && focusShot && gun ? (
          <div className="site-card p-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-200">{focus.maker} {focus.name}</p>
              <span className={VERDICT_BADGE[focusShot.verdict]}>{VERDICT_LABEL[focusShot.verdict]}</span>
            </div>
            <p className="site-hint">Whose defenses this gun can punch through.</p>
            <SoakReadout face={focus.face} deflection={focus.deflection} shieldHealth={shieldHealth} armorHealth={armorHealth} />
            <BoundaryBar through={focusShot.through} threshold={focusShot.threshold} />
          </div>
        ) : null}
        <p className="site-hint">Deflected, then the boundary, then penetrates.</p>
        <div className="site-table-wrap max-h-[28rem] overflow-y-auto">
          <table className="site-table">
            <tbody>
              {shown.map((target) => {
                if (!gun) return null
                const shot = shotAgainstDefenses(gun.alpha, target.face, target.deflection, shieldHealth, armorHealth)
                return (
                  <tr key={target.id} className={target.id === focus?.id ? 'bg-slate-800/40' : undefined} onClick={() => setFocusId(target.id)}>
                    <td className="cursor-pointer">
                      <div className="flex items-center justify-between gap-3">
                        <span>{target.name}</span>
                        <span className={VERDICT_BADGE[shot.verdict]}>{VERDICT_LABEL[shot.verdict]}</span>
                      </div>
                      <div className="mt-2">
                        <BoundaryBar through={shot.through} threshold={shot.threshold} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="site-hint">
          Alpha is one pellet, after the shield soak. A gun pierces when that alpha beats deflection on any track. Energy and distortion stay on the shield while it soaks them. Armor does not deflect distortion. Beams are left out.
        </p>
      </div>
    </AppModal>
  )
}

function SoakReadout({
  face,
  deflection,
  shieldHealth,
  armorHealth,
}: {
  face: ShieldFace | null
  deflection: { physical: number; energy: number }
  shieldHealth: number
  armorHealth: number
}) {
  const absorb = face ? shieldPass(face, 'physical', shieldHealth) : 1
  const energyAbsorb = face ? shieldPass(face, 'energy', shieldHealth) : 1
  const distortAbsorb = face ? shieldPass(face, 'distortion', shieldHealth) : 1
  return (
    <p className="text-sm text-slate-300">
      Through shield: physical {percentLabel(absorb)}, energy {percentLabel(energyAbsorb)}, distortion {percentLabel(distortAbsorb)}.
      {' '}Deflection left: physical {formatShopNumber(deflection.physical * armorHealth)}, energy {formatShopNumber(deflection.energy * armorHealth)}, distortion 0.
    </p>
  )
}

export function DeflectionModal({
  face,
  deflection,
  onClose,
}: {
  face: ShieldFace | null
  deflection: { physical: number; energy: number }
  onClose: () => void
}) {
  const guns = useMemo(() => gunOptions(shipItems().filter((item) => item.kind === 'weapon')), [])
  const sizes = useMemo(() => [...new Set(guns.map((gun) => gun.size))].sort((a, b) => a - b), [guns])
  const [shieldHealth, setShieldHealth] = useState(1)
  const [armorHealth, setArmorHealth] = useState(1)
  const [damage, setDamage] = useState('')
  const [size, setSize] = useState<number | null>(null)
  const shown = guns.filter((gun) => {
    if (size != null && gun.size !== size) return false
    if (!damage) return true
    return gun.damageType.toLowerCase() === damage
  })
  const results = shown.map((gun) => ({
    gun,
    shot: shotAgainstDefenses(gun.alpha, face, deflection, shieldHealth, armorHealth),
  }))
  const stopped = results.filter((row) => row.shot.verdict === 'deflected' || row.shot.verdict === 'absorbed').length
  const through = results.length - stopped

  return (
    <AppModal title="Deflection" size="xl" onClose={onClose} subtitle="Incoming guns against this ship's shield and armor.">
      <div className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row">
          <HealthSlider label="Shield health" value={shieldHealth} disabled={!face} onChange={setShieldHealth} />
          <HealthSlider label="Armor health" value={armorHealth} onChange={setArmorHealth} />
        </div>
        <SoakReadout face={face} deflection={deflection} shieldHealth={shieldHealth} armorHealth={armorHealth} />
        <div className="flex flex-wrap items-center gap-2">
          {['', 'physical', 'energy', 'distortion'].map((track) => (
            <button
              key={track || 'all'}
              type="button"
              className={damage === track ? 'site-filter-selected-orange px-3 py-1.5 text-sm rounded-lg' : 'site-filter-idle px-3 py-1.5 text-sm rounded-lg'}
              onClick={() => setDamage(track)}
            >
              {track ? track[0].toUpperCase() + track.slice(1) : 'All'}
            </button>
          ))}
          {sizes.map((entry) => (
            <button
              key={entry}
              type="button"
              className={size === entry ? 'site-filter-selected-orange px-3 py-1.5 text-sm rounded-lg' : 'site-filter-idle px-3 py-1.5 text-sm rounded-lg'}
              onClick={() => setSize(size === entry ? null : entry)}
            >
              S{entry}
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-300">{stopped} deflected · {through} penetrate</p>
        <p className="site-hint">Deflected, then the boundary, then penetrates.</p>
        <div className="site-table-wrap max-h-[28rem] overflow-y-auto">
          <table className="site-table">
            <tbody>
              {results.map(({ gun, shot }) => (
                <tr key={gun.id}>
                  <td>
                    <div className="flex items-center justify-between gap-3">
                      <span>{gun.name}</span>
                      <span className={VERDICT_BADGE[shot.verdict]}>{VERDICT_LABEL[shot.verdict]}</span>
                    </div>
                    <div className="mt-2">
                      <BoundaryBar through={shot.through} threshold={shot.threshold} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppModal>
  )
}

export function fittedGunOptions(ports: Record<string, FittedPart>): GunOption[] {
  const seen = new Set<string>()
  const items = []
  for (const part of Object.values(ports)) {
    const fitted = statsForFitted(part)
    if (!fitted || fitted.item.kind !== 'weapon' || seen.has(fitted.item.entityClass)) continue
    seen.add(fitted.item.entityClass)
    items.push({ ...fitted.item, stats: fitted.stats })
  }
  return gunOptions(items)
}
