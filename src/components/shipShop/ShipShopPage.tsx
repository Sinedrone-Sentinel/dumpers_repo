import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useOrderDraft } from '../../contexts/OrderDraftContext'
import { pricingForBlueprintLine } from '../../lib/orderPricing'
import AppModal from '../layout/AppModal'
import BlueprintDetailsModal from '../BlueprintDetailsModal'
import { useAuth } from '../../contexts/AuthContext'
import { useMyStockIndex } from '../../hooks/useMyStockIndex'
import {
  SHIP_SECTIONS,
  SHIPS,
  applyPortFit,
  blueprintForEntity,
  cartLineKey,
  craftedDraftFields,
  craftedLinesFromPorts,
  defaultCraftQualities,
  defensesFromFit,
  fitPartOnPorts,
  upsertCartLine,
  getShip,
  matchingCopyPorts,
  missileSlotsForRack,
  effectivePortKind,
  emptyBuild,
  partsForPort,
  portForPicker,
  portsForSection,
  weaponCopyGroups,
  weaponTree,
  fittedPowerParts,
  snapshotForBuild,
  weaponRegenFor,
  statsForFitted,
  type ShipSnapshotNumbers,
  nonStockPartCounts,
  stockPorts,
  type FittedPart,
  type GameShip,
  type ShipBuild,
  type ShipPort,
  type ShopCartLine,
  type ShipShopStore,
} from '../../lib/shipShopData'
import {
  clickPowerColumn,
  componentGroups,
  coolantBarPercent,
  weaponEfficiencyPercent,
  flightRole,
  formatCargoCapacity,
  formatQuantumSpeed,
  formatShopNumber,
  missileTypeLine,
  torpedoTitle,
  partStatLine,
  rackLoadLine,
  shieldFullChargeSeconds,
  shieldRegenRate,
  powerColumns,
  powerGenerated,
  powerUsed,
  resolvedPower,
  shieldPowerFactor,
  togglePowerColumn,
  weaponAmmoCount,
  weaponAmmoLabel,
  weaponShotEfficiency,
  weaponBurstDps,
  weaponSustainedDps,
  wrapPipBlocks,
  type ShipItemStats,
} from '../../lib/shipShopMath'
import { getShipItem } from '../../lib/shipItemCatalog'
import { supabase } from '../../lib/supabase'
import { defaultShipShopLoadouts, deleteShipShopFrakenFit, fetchFrakenCanSave, fetchShipShopFrakenFit, fetchShipShopFrakenShipIds, fetchShipShopLoadouts, readGuestShipShopStore, saveShipShopFrakenFit, saveShipShopLoadouts, shipShopStoreHasShip, clearGuestShipShopStore, writeGuestShipShopStore, type FrakenFit } from '../../lib/shipShopOps'
import { isForSale, listingsFor, partListings, shipListings, showPartWhereToBuy, type ShopListing } from '../../lib/shipShopShops'
import { DeflectionModal, fittedGunOptions, PenetrationModal } from './DamageSimModals'
import { ShopBuyButtons, ShopCartModal, ShopModalFrame, ShopQtyModal, ShopWhereModal } from './ShipShopCart'
import ShipRentalsModal from './ShipRentalsModal'
import BlueprintLootLocations from '../BlueprintLootLocations'
import SiteTooltip from '../SiteTooltip'
import WebhookCue from '../WebhookCue'
import ShipHangarModal from '../shipHangar/ShipHangarModal'
import {
  HANGAR_SIGN_IN,
  fetchShipHangar,
  hangarCap,
  nextHangarLabel,
  saveShipHangar,
  type HangarShip,
} from '../../lib/shipHangar'

const CHIP = 'px-3 py-1.5 text-sm font-medium rounded-lg site-btn-shimmer'
const PIP_WRAP_LIMIT = 8

function stackedPartKind(kind: string): boolean {
  return kind === 'weapon' || kind === 'missile' || kind === 'torpedo' || kind === 'missileRack'
}

function findRenderedPort(ship: GameShip, fitted: Record<string, FittedPart>, portId: string): ShipPort | null {
  const walk = (nodes: ReturnType<typeof weaponTree>): ShipPort | null => {
    for (const node of nodes) {
      if (node.port.id === portId) return node.port
      const child = walk(node.children)
      if (child) return child
    }
    return null
  }
  return ship.ports.find((port) => port.id === portId) || walk(weaponTree(ship, fitted))
}

/** 1080p and 1440p wrap a stack after 8 pips. Wider windows keep one column. */
function useCompactPipWrap(): boolean {
  const query = '(max-width: 2560px)'
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setCompact(media.matches)
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return compact
}

function formatNumber(value: number | null | undefined): string {
  return formatShopNumber(value)
}

function formatPercent(value: number | null | undefined): string {
  const text = formatShopNumber(value)
  return text === '—' ? text : `${text}%`
}

function formatSignature(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return '—'
  if (value < 1000) {
    const text = formatShopNumber(value)
    return text.includes('.') ? text : `${text}.0`
  }
  const kilo = Math.trunc(value / 100) / 10
  const text = formatShopNumber(kilo)
  return `${text.includes('.') ? text : `${text}.0`}k`
}

const PLAIN_KINDS = new Set(['weapon', 'missile', 'torpedo', 'flight', 'missileRack', 'weaponMount'])

function itemTitle(item: { displayName: string; kind?: string; itemClass?: string | null; grade?: string | null; ordnance?: string | null; guidance?: string | null; stats?: Record<string, number> }): string {
  if (item.ordnance === 'torpedo') return torpedoTitle(item.displayName, item.guidance, item.stats?.Weapon_Speed)
  if (item.kind && PLAIN_KINDS.has(item.kind)) return item.displayName
  const rank = [item.itemClass, item.grade].filter(Boolean).join(' ')
  return rank ? `${item.displayName} - ${rank}` : item.displayName
}

function MeterBar({ label, percent, over }: { label: string; percent: number; over?: boolean }) {
  const width = Math.max(0, Math.min(100, percent))
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono text-white">{percent}%</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full rounded-full" style={{ width: `${width}%`, background: over ? '#EF4444' : '#FBBF24' }} />
      </div>
    </div>
  )
}

function CoolantBar({ snapshot }: { snapshot: ShipSnapshotNumbers }) {
  const percent = coolantBarPercent(snapshot.coolant, snapshot.coolantDemand, snapshot.coolantShutOff)
  if (percent == null) return null
  return <MeterBar label="Coolant" percent={percent} over={percent >= 100} />
}

function PipBoard({
  columns,
  power,
  remaining,
  generated,
  onPower,
}: {
  columns: ReturnType<typeof powerColumns>
  power: Record<string, number>
  remaining: number
  generated: number
  onPower: (patch: Record<string, number>, columnId: string) => void
}) {
  const used = powerUsed(columns, power)
  const wrap = useCompactPipWrap()
  if (columns.length === 0) return null
  return (
    <div className="flex min-w-0 max-w-full items-end gap-4 overflow-x-auto pb-1">
      <p className="ship-shop-pip-remain self-center font-mono text-slate-300 whitespace-nowrap">
        {generated > 0 ? `${remaining} / ${generated}` : `${used}`}
      </p>
      {columns.map((column) => {
        const groups = componentGroups(column)
        const selected = groups.reduce((sum, group) => sum + (power[group.key] || 0), 0)
        return (
          <div key={column.id} className="flex flex-col items-center">
            <div className="flex items-end gap-1">
              {groups.map((group) => {
                const count = power[group.key] || 0
                const flags = blockFlags(group.blocks, count)
                const top = flags.lastIndexOf(true)
                return (
                  <div key={group.key} className="flex flex-col items-center">
                    <div className="flex items-end gap-px">
                      {(wrap ? wrapPipBlocks(group.blocks, PIP_WRAP_LIMIT) : [group.blocks]).map((columnBlocks, columnIndex) => (
                        <div key={`${group.key}-${columnIndex}`} className="flex flex-col-reverse items-center gap-0.5">
                          {columnBlocks.map((block) => {
                            const index = group.blocks.indexOf(block)
                            const on = flags[index]
                            const target = on && index === top ? index - 1 : index
                            return (
                              <button
                                key={`${group.key}-${index}`}
                                type="button"
                                aria-pressed={on}
                                disabled={block.disabled}
                                aria-label={`${column.label} ${block.disabled ? 'unused pip' : block.size > 1 ? `${block.size} connected pips` : `pip ${index + 1}`}`}
                                className={`ship-shop-pip rounded-sm border font-semibold leading-none ${block.disabled ? 'ship-shop-pip-disabled' : on ? 'border-amber-200 bg-orange-400 text-slate-950' : 'border-slate-500 bg-slate-950 text-slate-600'}`}
                                style={{
                                  width: 'var(--ship-pip-size)',
                                  height: block.size > 1
                                    ? `calc(${block.size} * var(--ship-pip-size) + ${block.size - 1} * var(--ship-pip-gap))`
                                    : 'var(--ship-pip-size)',
                                }}
                                onClick={() => onPower({ [group.key]: clickPowerColumn(group.blocks, count, target, remaining) }, column.id)}
                              >
                                {block.size > 1 ? block.size : ''}
                              </button>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
            <button
              type="button"
              className="ship-shop-pip-label mt-1 text-slate-400 hover:text-white whitespace-nowrap"
              onClick={() => {
                const patch: Record<string, number> = {}
                if (groups.length === 1) {
                  const group = groups[0]
                  patch[group.key] = togglePowerColumn(group.blocks, power[group.key] || 0, remaining)
                } else if (selected > 0) {
                  for (const group of groups) patch[group.key] = 0
                } else {
                  let left = remaining
                  for (const group of groups) {
                    const next = togglePowerColumn(group.blocks, 0, left)
                    patch[group.key] = next
                    left = Math.max(0, left - next)
                  }
                }
                onPower(patch, column.id)
              }}
            >
              {column.label}
            </button>
          </div>
        )
      })}
    </div>
  )
}

function ShipSnapshot({ snapshot, efficiencyPercent }: { snapshot: ShipSnapshotNumbers; efficiencyPercent: number | null }) {
  const rows = [
    {
      title: 'Signatures',
      lines: [
        ['IR', formatSignature(snapshot.signatureIr), 'same'],
        ['EM', formatSignature(snapshot.signatureEm), 'same'],
        ['CS', formatSignature(snapshot.signatureCs), 'same'],
      ],
    },
    {
      title: 'Offense',
      lines: [
        ['Pilot Burst DPS', formatNumber(snapshot.pilotDps), 'same'],
        ['Pilot Sustained DPS', formatNumber(snapshot.pilotSustainedDps), 'same'],
        ['Ship Burst DPS', formatNumber(snapshot.burstDps), 'same'],
        ['Ship Sustained DPS', formatNumber(snapshot.sustainedDps), 'same'],
        ['Missile volley', formatNumber(snapshot.missileVolley), 'same'],
        ['Radar', snapshot.radarRange ? `${formatNumber(snapshot.radarRange)} m` : '—', 'same'],
      ],
    },
    {
      title: 'Defense',
      lines: [
        ['Shield HP', formatNumber(snapshot.shieldHp), 'same'],
        ['Shield regen', snapshot.shieldRegen ? `${formatNumber(snapshot.shieldRegen)}/s` : '—', 'same'],
        ['Armor', formatNumber(snapshot.armorHp), 'same'],
        ['Deflection', 'deflection', 'same'],
        ['Physical reduction', formatPercent(snapshot.physicalReduction), 'same'],
        ['Energy reduction', formatPercent(snapshot.energyReduction), 'same'],
        ['Noise', formatNumber(snapshot.noise), 'same'],
        ['Decoy', formatNumber(snapshot.decoy), 'same'],
      ],
    },
    {
      title: 'Hull',
      lines: [
        ['Hull HP', formatNumber(snapshot.hullHp), 'same'],
        ['SCU Capacity', formatCargoCapacity(snapshot.cargoScu), 'same'],
      ],
    },
    {
      title: 'Maneuverability',
      lines: [
        ['SCM', formatNumber(snapshot.scmSpeed), 'same'],
        ['Boosted', formatNumber(snapshot.boostSpeed), 'same'],
        ['Reverse', formatNumber(snapshot.reverseSpeed), 'same'],
        ['NAV', formatNumber(snapshot.navSpeed), 'same'],
        ['Pitch', formatNumber(snapshot.pitch), 'same'],
        ['Yaw', formatNumber(snapshot.yaw), 'same'],
        ['Roll', formatNumber(snapshot.roll), 'same'],
        ['Quantum', formatQuantumSpeed(snapshot.quantumSpeed), 'same'],
      ],
    },
  ] as const

  return (
    <aside className="site-surface rounded-xl p-4 max-h-[42vh] overflow-y-auto shrink-0 lg:min-h-full lg:max-h-none lg:w-full">
      <h2 className="text-sm font-semibold tracking-wide text-slate-300 mb-3">Ship snapshot</h2>
      <div className="space-y-4">
        {rows.map((group) => (
          <div key={group.title} className="space-y-4">
            <section>
              <h3 className="ship-shop-snap-head uppercase tracking-wide text-slate-500 mb-2">{group.title}</h3>
              {group.title === 'Offense' && efficiencyPercent != null ? (
                <div className="mb-2">
                  <MeterBar label="Efficiency" percent={efficiencyPercent} />
                </div>
              ) : null}
              <dl className="space-y-1">
                {group.lines.map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-3 text-sm">
                    <dt className="text-slate-400 inline-flex items-center gap-1.5">
                      {group.title === 'Signatures' && <SignatureMark kind={label} />}
                      {label}
                    </dt>
                    {value === 'deflection' ? (
                      <dd className="font-mono text-right text-white">
                        {snapshot.deflectionPhysical == null && snapshot.deflectionEnergy == null ? (
                          <span>—</span>
                        ) : (
                          <>
                            <span>Phys {formatNumber(snapshot.deflectionPhysical)}</span>
                            <span className="text-slate-500"> · </span>
                            <span>Energy {formatNumber(snapshot.deflectionEnergy)}</span>
                          </>
                        )}
                      </dd>
                    ) : (
                      <dd className="font-mono text-white">{value}</dd>
                    )}
                  </div>
                ))}
              </dl>
            </section>
            {group.title === 'Signatures' ? <CoolantBar snapshot={snapshot} /> : null}
          </div>
        ))}
      </div>
    </aside>
  )
}

function blockFlags(blocks: PowerBlock[], selected: number): boolean[] {
  let left = selected
  return blocks.map((block) => {
    const on = left >= block.size
    if (on) left -= block.size
    return on
  })
}

function SignatureMark({ kind }: { kind: string }) {
  const color = kind === 'EM' ? '#FBBF24' : '#FB923C'
  if (kind === 'CS') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M7 1.2 12.2 7 7 12.8 1.8 7 Z" fill="none" stroke={color} strokeWidth="1.4" />
      </svg>
    )
  }
  if (kind === 'EM') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M8 1.2 4.2 7.2h2.4L5.6 12.8 10.2 6.2H7.6Z" fill={color} />
      </svg>
    )
  }
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 9.2c1.6-2.4 2.4-2.4 4 0s2.4 2.4 4 0" fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M2 6.2c1.6-2.4 2.4-2.4 4 0s2.4 2.4 4 0" fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function sectionHasPorts(ship: GameShip, sectionId: string, fitted?: Record<string, FittedPart>): boolean {
  if (sectionId === 'weapons') return weaponTree(ship, fitted).length > 0
  return portsForSection(ship, sectionId, fitted).length > 0
}

function listedPart(item: { displayName: string }) {
  const name = item.displayName.trim()
  return name.length > 0 && !/placeholder/i.test(name) && !name.startsWith('<=')
}

function partInfo(item: ShipItemStats, stats: Record<string, number>, scale = 1, magazineScale = 1): string {
  if (item.kind === 'module' && item.feature) return item.feature
  if (item.kind === 'missileRack') return rackLoadLine(item.mounts)
  if (item.kind === 'missile' && item.ordnance !== 'bomb' && item.ordnance !== 'torpedo') {
    return missileTypeLine(stats, item.guidance)
  }
  return partStatLine(item.kind, stats, scale, magazineScale)
}

function StatLead({ ammo, rest, className }: { ammo: string | null; rest: string; className?: string }) {
  if (!ammo) return <span className={className}>{rest}</span>
  return (
    <span className={className}>
      <span className="text-green-400">{ammo}</span>
      {rest ? <span> · {rest}</span> : null}
    </span>
  )
}

function listChip(item: { kind: string; weaponClass?: string | null; guidance?: string | null; itemClass?: string | null }): string | null {
  if (item.kind === 'weapon') return item.weaponClass || null
  if (item.kind === 'missile') return item.guidance || null
  return item.itemClass || null
}

function listScore(item: { kind: string; stats: Record<string, number> }): number {
  const stats = item.stats
  if (item.kind === 'weapon') return weaponBurstDps(stats)
  if (item.kind === 'missile') return stats.Missile_Damage || stats.Weapon_Damage || 0
  if (item.kind === 'shield') return stats.Shield_Maxhealth || 0
  if (item.kind === 'power') return stats.Itemresource_Powergeneration || 0
  if (item.kind === 'cooler') return stats.Itemresource_Coolantgeneration || 0
  if (item.kind === 'quantum') return stats.Quantum_Speed || 0
  if (item.kind === 'radar') return stats.Radar_DistanceMax || 0
  return 0
}

function partLabel(item: ShipItemStats, pool: ShipItemStats[], stockClass: string | null): string {
  const stock = stockClass ? getShipItem(stockClass) : null
  const base = item.kind === 'flight' ? `${item.displayName} - ${flightRole(item, stock)}` : itemTitle(item)
  if (item.kind !== 'turret' || !item.manufacturer) return base
  const shared = pool.some((other) => other.entityClass !== item.entityClass && other.displayName === item.displayName && other.manufacturer !== item.manufacturer)
  return shared ? `${base} (${item.manufacturer})` : base
}

function shopCell(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return formatShopNumber(value)
}

interface PickerColumn {
  label: string
  tone?: 'ammo'
  /** Words sort A to Z first. Numbers sort high to low first. */
  text?: boolean
  cell: (item: ShipItemStats) => string
  sort: (item: ShipItemStats) => number | string | null
}

function numberColumn(
  label: string,
  read: (item: ShipItemStats) => number | null | undefined,
  tone?: 'ammo',
): PickerColumn {
  return {
    label,
    tone,
    cell: (item) => shopCell(read(item)),
    sort: (item) => {
      const value = read(item)
      return value == null || !Number.isFinite(value) ? null : value
    },
  }
}

function textColumn(label: string, read: (item: ShipItemStats) => string | null | undefined): PickerColumn {
  return {
    label,
    text: true,
    cell: (item) => read(item) || '—',
    sort: (item) => read(item) || null,
  }
}

function pickerColumns(kind: string, assignment: number, magazineScale: number): PickerColumn[] {
  if (kind === 'weapon') {
    return [
      numberColumn('DPS', (item) => weaponBurstDps(item.stats)),
      numberColumn('Sustained', (item) => weaponSustainedDps(item.stats, assignment, magazineScale)),
      numberColumn('Alpha', (item) => item.stats.Weapon_Damage),
      numberColumn('Pen', (item) => item.stats.Weapon_Penetration),
      numberColumn('Rate', (item) => item.stats.Weapon_Firerate),
      numberColumn('Range', (item) => item.stats.Weapon_Range),
      numberColumn('Speed', (item) => item.stats.Weapon_Speed),
      numberColumn('Spread', (item) => item.stats.Weapon_Spread),
      numberColumn('Power', (item) => item.stats.Weapon_Power),
      numberColumn('EM', (item) => item.stats.Weapon_Em),
      numberColumn('Ammo', (item) => weaponAmmoCount(item.stats, assignment, magazineScale), 'ammo'),
      numberColumn('HP', (item) => item.stats.Health_Maxhealth),
    ]
  }
  if (kind === 'missile' || kind === 'torpedo' || kind === 'bomb') {
    return [
      numberColumn('Damage', (item) => item.stats.Missile_Damage || item.stats.Weapon_Damage),
      numberColumn('Speed', (item) => item.stats.Weapon_Speed),
    ]
  }
  if (kind === 'shield') {
    return [
      numberColumn('HP', (item) => item.stats.Shield_Maxhealth),
      numberColumn('Regen', (item) => shieldRegenRate(item.stats)),
      numberColumn('Full charge', (item) => shieldFullChargeSeconds(item.stats)),
      numberColumn('Damaged', (item) => item.stats.Shield_DamagedRegenDelay),
      numberColumn('Downed', (item) => item.stats.Shield_DownedRegenDelay),
    ]
  }
  if (kind === 'power') return [numberColumn('Pips', (item) => item.stats.Itemresource_Powergeneration)]
  if (kind === 'cooler') {
    return [
      numberColumn('Coolant', (item) => item.stats.Itemresource_Coolantgeneration),
      numberColumn('Min pips', (item) => item.stats.Power_Min || 1),
      numberColumn('Max pips', (item) => item.stats.Power_Segments || item.stats.Power_Min || 1),
    ]
  }
  if (kind === 'quantum') {
    return [{
      label: 'Speed',
      cell: (item) => formatQuantumSpeed(item.stats.Quantum_Speed),
      sort: (item) => (Number.isFinite(item.stats.Quantum_Speed) ? item.stats.Quantum_Speed : null),
    }]
  }
  if (kind === 'flight') {
    return [
      numberColumn('SCM', (item) => item.stats.Flight_ScmSpeed),
      numberColumn('Boost', (item) => item.stats.Flight_BoostSpeed),
      numberColumn('Reverse', (item) => item.stats.Flight_BoostBackward),
      numberColumn('NAV', (item) => item.stats.Flight_MaxSpeed),
      numberColumn('Pitch', (item) => item.stats.Flight_Pitch),
      numberColumn('Yaw', (item) => item.stats.Flight_Yaw),
      numberColumn('Roll', (item) => item.stats.Flight_Roll),
    ]
  }
  if (kind === 'radar') {
    return [
      numberColumn('Min', (item) => item.stats.Radar_DistanceMin || item.stats.Radar_DistanceMax),
      numberColumn('Max', (item) => item.stats.Radar_DistanceMax),
    ]
  }
  if (kind === 'emp') {
    return [
      numberColumn('Distortion', (item) => item.stats.Emp_Damage),
      numberColumn('Radius', (item) => item.stats.Emp_Radius),
      numberColumn('Charge', (item) => item.stats.Emp_Charge),
      numberColumn('Power', (item) => item.stats.Weapon_Power),
    ]
  }
  if (kind === 'missileRack') return [textColumn('Tubes', (item) => rackLoadLine(item.mounts))]
  if (kind === 'module') return [textColumn('Detail', (item) => item.feature)]
  if (kind === 'armor') return [numberColumn('HP', (item) => item.stats.Armor_Health || item.stats.Health_Maxhealth)]
  return []
}

type SortDir = 'asc' | 'desc'

function compareSort(a: number | string | null, b: number | string | null, dir: SortDir): number {
  const blank = (value: number | string | null) => value == null || value === ''
  if (blank(a) && blank(b)) return 0
  if (blank(a)) return 1
  if (blank(b)) return -1
  const flip = dir === 'asc' ? 1 : -1
  if (typeof a === 'number' && typeof b === 'number') return (a - b) * flip
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }) * flip
}

function PartPicker({
  ship,
  port,
  fitted,
  weaponAssignment,
  magazineScale,
  onClose,
  onSelect,
}: {
  ship: GameShip | null
  port: ShipPort
  fitted: FittedPart | undefined
  weaponAssignment: number
  magazineScale: number
  onClose: () => void
  onSelect: (entityClass: string | null) => void
}) {
  const [query, setQuery] = useState('')
  const [chip, setChip] = useState<string | null>(null)
  const [damage, setDamage] = useState<string | null>(null)
  const [sort, setSort] = useState<{ label: string; dir: SortDir } | null>(null)
  useEffect(() => { setSort(null) }, [port.id])
  const pool = useMemo(() => partsForPort(port, ship).filter(listedPart), [port, ship])
  const chips = useMemo(() => {
    const values = pool.map(listChip).filter((value): value is string => Boolean(value))
    return [...new Set(values)]
  }, [pool])
  const damageTypes = useMemo(() => {
    const values = pool.map((item) => item.damageType).filter((value): value is string => Boolean(value))
    return [...new Set(values)]
  }, [pool])
  const options = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const ranked = port.kind === 'missileRack'
    return pool
      .filter((item) => !chip || listChip(item) === chip)
      .filter((item) => !damage || item.damageType === damage)
      .filter((item) => !needle || partLabel(item, pool, port.defaultEntityClass).toLowerCase().includes(needle))
      .sort((a, b) => (ranked ? a.displayName.localeCompare(b.displayName) : listScore(b) - listScore(a) || a.displayName.localeCompare(b.displayName)))
  }, [pool, query, chip, damage, port.kind, port.defaultEntityClass])
  const columns = useMemo(() => {
    const kind = options[0]?.kind || pool[0]?.kind || port.kind
    return pickerColumns(kind, weaponAssignment, magazineScale).filter((column) =>
      options.some((item) => column.cell(item) !== '—'),
    )
  }, [options, pool, port.kind, weaponAssignment, magazineScale])
  const rows = useMemo(() => {
    if (!sort) return options
    const column = columns.find((entry) => entry.label === sort.label)
    if (sort.label !== 'Name' && !column) return options
    return options.slice().sort((a, b) => compareSort(
      sort.label === 'Name' ? partLabel(a, pool, port.defaultEntityClass) : column!.sort(a),
      sort.label === 'Name' ? partLabel(b, pool, port.defaultEntityClass) : column!.sort(b),
      sort.dir,
    ))
  }, [options, sort, columns, pool, port.defaultEntityClass])
  const headCell = 'sticky top-0 z-10 bg-[#0b1018] px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400'
  function pickSort(label: string, text: boolean) {
    setSort((current) => {
      if (current?.label === label) return { label, dir: current.dir === 'asc' ? 'desc' : 'asc' }
      return { label, dir: text ? 'asc' : 'desc' }
    })
  }
  function sortMark(label: string) {
    if (sort?.label !== label) return ''
    return sort.dir === 'asc' ? ' ▲' : ' ▼'
  }

  return (
    <AppModal
      title={port.label}
      onClose={onClose}
      size="xl"
      zIndex={80}
      bodyClassName="flex min-h-0 flex-col gap-3 !overflow-hidden"
      footer={(
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-300">
            {options.length} {options.length === 1 ? 'part fits' : 'parts fit'} this mount
          </p>
          <button type="button" className="site-btn-secondary px-3 py-1.5 text-sm" onClick={() => onSelect(null)}>
            Empty mount
          </button>
        </div>
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="site-input min-w-[14rem] flex-1 px-3 py-2"
          value={query}
          placeholder="Search parts"
          onChange={(event) => setQuery(event.target.value)}
        />
        {damageTypes.length > 1 && (
          <div className="site-chip-strip w-fit max-w-full">
            <button type="button" className={`${CHIP} ${damage == null ? 'site-filter-selected-orange' : 'site-filter-idle'}`} onClick={() => setDamage(null)}>
              All
            </button>
            {damageTypes.map((value) => (
              <button key={value} type="button" className={`${CHIP} ${damage === value ? 'site-filter-selected-orange' : 'site-filter-idle'}`} onClick={() => setDamage(value)}>
                {value}
              </button>
            ))}
          </div>
        )}
        {chips.length > 1 && (
          <div className="site-chip-strip w-fit max-w-full">
            <button type="button" className={`${CHIP} ${chip == null ? 'site-filter-selected-orange' : 'site-filter-idle'}`} onClick={() => setChip(null)}>
              All
            </button>
            {chips.map((value) => (
              <button key={value} type="button" className={`${CHIP} ${chip === value ? 'site-filter-selected-orange' : 'site-filter-idle'}`} onClick={() => setChip(value)}>
                {value}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="min-h-0 max-h-[min(60dvh,36rem)] overflow-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-orange-500/25">
              <th className={`${headCell} px-3 text-left`} aria-sort={sort?.label === 'Name' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                <button type="button" className={`w-full text-left hover:text-amber-200 ${sort?.label === 'Name' ? 'text-amber-300' : ''}`} onClick={() => pickSort('Name', true)}>
                  Name{sortMark('Name')}
                </button>
              </th>
              {columns.map((column) => (
                <th key={column.label} className={`${headCell} text-right`} aria-sort={sort?.label === column.label ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" className={`w-full text-right hover:text-amber-200 ${sort?.label === column.label ? 'text-amber-300' : ''}`} onClick={() => pickSort(column.label, Boolean(column.text))}>
                    {column.label}{sortMark(column.label)}
                  </button>
                </th>
              ))}
              <th className={`${headCell} w-8`} />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 2} className="site-empty px-3 py-6">No parts fit this mount.</td>
              </tr>
            )}
            {rows.map((item) => {
              const equipped = fitted?.entityClass === item.entityClass
              const subtitle = [item.manufacturer, item.damageType].filter(Boolean).join(' · ')
              return (
                <tr
                  key={item.entityClass}
                  tabIndex={0}
                  className={`cursor-pointer border-b border-white/5 hover:bg-white/5 ${equipped ? 'bg-orange-950/45' : ''}`}
                  onClick={() => onSelect(item.entityClass)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.preventDefault()
                    onSelect(item.entityClass)
                  }}
                >
                  <td className="min-w-[14rem] px-3 py-2">
                    <div className="flex min-w-0 items-baseline gap-2">
                      {item.size > 0 && <span className="shrink-0 text-xs font-semibold text-amber-400">S{item.size}</span>}
                      <span className="truncate font-medium text-white">{partLabel(item, pool, port.defaultEntityClass)}</span>
                      {equipped && <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-amber-300">Equipped</span>}
                    </div>
                    {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
                  </td>
                  {columns.map((column) => (
                    <td key={column.label} className={`whitespace-nowrap px-2 py-2 text-right tabular-nums ${column.tone === 'ammo' ? 'text-green-400' : 'text-slate-200'}`}>
                      {column.cell(item)}
                    </td>
                  ))}
                  <td className="px-1" onClick={(event) => event.stopPropagation()}>
                    <BlueprintLootLocations entityClass={item.entityClass} label="Loot Chest" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </AppModal>
  )
}

export default function ShipShopPage() {
  const { user, loading: authLoading, profile } = useAuth()
  const userId = user?.id ?? null
  const navigate = useNavigate()
  const { clearDraft, addToDraft } = useOrderDraft()
  const [store, setStore] = useState<ShipShopStore>(() => defaultShipShopLoadouts())
  const [buildIndex, setBuildIndex] = useState(0)
  const [ready, setReady] = useState(false)
  const [accountSave, setAccountSave] = useState(false)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const [shipQuery, setShipQuery] = useState('')
  const [pickerPortId, setPickerPortId] = useState<string | null>(null)
  const [craftPortId, setCraftPortId] = useState<string | null>(null)
  const [copyWeapon, setCopyWeapon] = useState<{ portId: string; part: FittedPart } | null>(null)
  const [shopModal, setShopModal] = useState<
    | null
    | { mode: 'where'; title: string; listings: ShopListing[]; entityClass?: string }
    | { mode: 'qty'; title: string; id: string; lineKind: 'ship' | 'part'; crafted?: boolean; qualities?: Record<number, number> }
    | { mode: 'cart' }
    | { mode: 'rent' }
  >(null)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [viewingFraken, setViewingFraken] = useState(false)
  const [frakenDraft, setFrakenDraft] = useState<ShipBuild | null>(null)
  const [frakenByShip, setFrakenByShip] = useState<Record<string, FrakenFit | null>>({})
  const [frakenShipIds, setFrakenShipIds] = useState<Set<string>>(() => new Set())
  const [frakenCanSave, setFrakenCanSave] = useState(false)
  const [frakenSaving, setFrakenSaving] = useState(false)
  const [hangarShips, setHangarShips] = useState<HangarShip[]>([])
  const [hangarEntryId, setHangarEntryId] = useState<string | null>(null)
  const [hangarOpen, setHangarOpen] = useState(false)
  const [hangarNote, setHangarNote] = useState<string | null>(null)
  const [hangarBusy, setHangarBusy] = useState(false)
  const [damageSim, setDamageSim] = useState<null | 'penetration' | 'deflection'>(null)

  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    if (!userId) {
      setAccountSave(false)
      setStore(readGuestShipShopStore())
      setReady(true)
      return
    }
    setReady(false)
    fetchShipShopLoadouts()
      .then(async (loaded) => {
        if (cancelled) return
        if (loaded == null) {
          const guest = readGuestShipShopStore()
          if (shipShopStoreHasShip(guest)) {
            await saveShipShopLoadouts(guest)
            clearGuestShipShopStore()
            if (cancelled) return
            setStore(guest)
          } else {
            setStore(defaultShipShopLoadouts())
          }
        } else {
          setStore(loaded)
        }
        setAccountSave(true)
        setReady(true)
      })
      .catch(() => {
        if (cancelled) return
        setAccountSave(false)
        setStore(readGuestShipShopStore())
        setReady(true)
        setSaveNote('Builds are saved in this browser until the account can be reached.')
      })
    return () => {
      cancelled = true
    }
  }, [authLoading, userId])

  useEffect(() => {
    if (!ready || authLoading) return
    const timer = window.setTimeout(() => {
      if (accountSave) {
        saveShipShopLoadouts(store)
          .then(() => setSaveNote(null))
          .catch(() => setSaveNote('The latest build was not saved.'))
        return
      }
      writeGuestShipShopStore(store)
      setSaveNote(null)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [store, ready, authLoading, accountSave])

  useEffect(() => {
    if (!userId) {
      setFrakenCanSave(false)
      return
    }
    let cancelled = false
    fetchFrakenCanSave()
      .then((ok) => {
        if (!cancelled) setFrakenCanSave(ok)
      })
      .catch(() => {
        if (!cancelled) setFrakenCanSave(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setHangarShips([])
      setHangarEntryId(null)
      return
    }
    let cancelled = false
    fetchShipHangar()
      .then((rows) => {
        if (!cancelled) setHangarShips(rows)
      })
      .catch(() => {
        if (!cancelled) setHangarShips([])
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const frakenLookupId = viewingFraken
    ? (frakenDraft?.shipId ?? null)
    : (store.builds[buildIndex]?.shipId ?? null)
  const frakenLookupIdRef = useRef<string | null>(null)
  frakenLookupIdRef.current = frakenLookupId
  const frakenEpochRef = useRef(new Map<string, number>())

  useEffect(() => {
    let cancelled = false

    const reload = () => {
      fetchShipShopFrakenShipIds()
        .then((ids) => {
          if (!cancelled) setFrakenShipIds(new Set(ids))
        })
        .catch(() => {})
    }

    const syncShip = (shipId: string, listed: boolean) => {
      setFrakenShipIds((prev) => {
        if (prev.has(shipId) === listed) return prev
        const next = new Set(prev)
        if (listed) next.add(shipId)
        else next.delete(shipId)
        return next
      })
      if (frakenLookupIdRef.current !== shipId) return
      if (!listed) {
        frakenEpochRef.current.set(shipId, (frakenEpochRef.current.get(shipId) ?? 0) + 1)
        setFrakenByShip((prev) => ({ ...prev, [shipId]: null }))
        setViewingFraken(false)
        setFrakenDraft(null)
        return
      }
      fetchShipShopFrakenFit(shipId)
        .then((fit) => {
          if (cancelled || frakenLookupIdRef.current !== shipId) return
          setFrakenByShip((prev) => ({ ...prev, [shipId]: fit }))
        })
        .catch(() => {})
    }

    reload()

    const channel = supabase
      .channel(`ship-shop-fraken-listed-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ship_shop_fraken_listed' }, (payload) => {
        const shipId = (payload.new as { ship_id?: unknown }).ship_id
        if (typeof shipId === 'string') syncShip(shipId, true)
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'ship_shop_fraken_listed' }, (payload) => {
        const shipId = (payload.old as { ship_id?: unknown }).ship_id
        if (typeof shipId === 'string') syncShip(shipId, false)
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') reload()
      })

    const onVisible = () => {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    if (!frakenLookupId) return
    let cancelled = false
    const epoch = frakenEpochRef.current.get(frakenLookupId) ?? 0
    fetchShipShopFrakenFit(frakenLookupId)
      .then((fit) => {
        if (cancelled || (frakenEpochRef.current.get(frakenLookupId) ?? 0) !== epoch) return
        setFrakenByShip((prev) => ({ ...prev, [frakenLookupId]: fit }))
      })
      .catch(() => {
        if (cancelled || (frakenEpochRef.current.get(frakenLookupId) ?? 0) !== epoch) return
        setFrakenByShip((prev) => ({ ...prev, [frakenLookupId]: null }))
      })
    return () => {
      cancelled = true
    }
  }, [frakenLookupId])

  const personal = store.builds[buildIndex] ?? store.builds[0]
  const build = viewingFraken && frakenDraft ? frakenDraft : personal
  const publishedFraken = frakenLookupId ? frakenByShip[frakenLookupId] : undefined
  const frakenAvailable = Boolean(publishedFraken?.shipId)
  const ship = getShip(build?.shipId)
  const craftPart = craftPortId && build ? build.ports[craftPortId] : undefined
  const craftBlueprint = craftPart ? blueprintForEntity(craftPart.entityClass) : null
  const ownedStock = useMyStockIndex(user?.id, Boolean(craftBlueprint))
  const shipChoices = useMemo(() => {
    const needle = shipQuery.trim().toLowerCase()
    return SHIPS.filter((entry) => {
      if (!needle) return true
      return `${entry.displayName} ${entry.manufacturer} ${entry.role}`.toLowerCase().includes(needle)
    }).slice(0, 40)
  }, [shipQuery])

  if (!build) return null

  const powerParts = ship ? fittedPowerParts(ship, build.ports) : []
  const columns = powerColumns(ship?.weaponPowerPool || 0, powerParts)
  const generated = powerGenerated(powerParts)
  const power = resolvedPower(columns, build.power, generated)
  const weaponColumn = columns.find((column) => column.id === 'weapons')
  const weaponSelected = weaponColumn ? (power[weaponColumn.id] || 0) : 0
  const weaponRegen = weaponRegenFor(ship)
  const weaponAssignment = weaponColumn ? weaponShotEfficiency(weaponSelected, powerParts, weaponRegen.power) : 1
  const remaining = Math.max(0, generated - powerUsed(columns, power))
  const snapshot = snapshotForBuild(ship, build.ports, build.power)
  const simGuns = fittedGunOptions(build.ports)
  const simDefenses = defensesFromFit(build.ports)
  const shopCart = store.cart || []
  const signedIn = Boolean(user)
  const hangarFull = hangarShips.length >= hangarCap(Boolean(profile?.rsi_handle_verified))
  const hangarLinked = Boolean(hangarEntryId && hangarShips.some((entry) => entry.id === hangarEntryId))

  function commitBuild(next: ShipBuild): ShipBuild {
    const saved: ShipBuild = { shipId: next.shipId, ports: next.ports }
    if (next.power !== undefined) saved.power = next.power
    return saved
  }

  function setCart(cart: ShopCartLine[]) {
    setStore((prev) => (cart.length > 0 ? { version: 1, builds: prev.builds, cart } : { version: 1, builds: prev.builds }))
  }

  function updateBuild(next: ShipBuild) {
    if (viewingFraken) {
      setFrakenDraft(commitBuild(next))
      return
    }
    setStore((prev) => {
      const builds = prev.builds.slice()
      builds[buildIndex] = commitBuild(next)
      return prev.cart?.length ? { version: 1, builds, cart: prev.cart } : { version: 1, builds }
    })
  }

  function leaveFraken() {
    setViewingFraken(false)
    setFrakenDraft(null)
    setPickerPortId(null)
    setCopyWeapon(null)
  }

  function openFraken() {
    if (viewingFraken || !publishedFraken?.shipId) return
    setFrakenDraft({
      shipId: publishedFraken.shipId,
      ports: { ...publishedFraken.ports },
      ...(publishedFraken.power ? { power: { ...publishedFraken.power } } : {}),
    })
    setViewingFraken(true)
    setShipQuery('')
    setPickerPortId(null)
    setCopyWeapon(null)
    setHangarEntryId(null)
  }

  function publishFrakenFit() {
    if (!frakenCanSave || viewingFraken || !personal?.shipId || frakenSaving) return
    const shipId = personal.shipId
    setFrakenSaving(true)
    saveShipShopFrakenFit({ shipId, ports: personal.ports, power: personal.power })
      .then((saved) => {
        setFrakenByShip((prev) => ({ ...prev, [saved.shipId]: saved }))
        setFrakenShipIds((prev) => {
          const next = new Set(prev)
          next.add(saved.shipId)
          return next
        })
        setSaveNote(null)
      })
      .catch(() => setSaveNote('Franken-Fit did not save.'))
      .finally(() => setFrakenSaving(false))
  }

  function removeFrakenFit() {
    if (!frakenCanSave || viewingFraken || !personal?.shipId || frakenSaving) return
    const shipId = personal.shipId
    frakenEpochRef.current.set(shipId, (frakenEpochRef.current.get(shipId) ?? 0) + 1)
    setFrakenSaving(true)
    deleteShipShopFrakenFit(shipId)
      .then(() => {
        setFrakenByShip((prev) => ({ ...prev, [shipId]: null }))
        setFrakenShipIds((prev) => {
          if (!prev.has(shipId)) return prev
          const next = new Set(prev)
          next.delete(shipId)
          return next
        })
        setSaveNote(null)
      })
      .catch(() => setSaveNote('Franken-Fit did not come down.'))
      .finally(() => setFrakenSaving(false))
  }

  function clearBuild(index: number) {
    setStore((prev) => {
      const builds = prev.builds.slice()
      builds[index] = emptyBuild()
      return prev.cart?.length ? { version: 1, builds, cart: prev.cart } : { version: 1, builds }
    })
    if (index === buildIndex) {
      setShipQuery('')
      setHangarEntryId(null)
    }
  }

  function chooseShip(shipId: string) {
    if (viewingFraken) return
    const nextShip = getShip(shipId)
    if (!nextShip) return
    updateBuild({ shipId: nextShip.id, ports: stockPorts(nextShip) })
    setShipQuery('')
    setHangarEntryId(null)
  }

  function applyHangarShip(entry: HangarShip) {
    if (viewingFraken) return
    const nextShip = getShip(entry.shipId)
    if (!nextShip) return
    updateBuild({ shipId: entry.shipId, ports: entry.build.ports, power: entry.build.power })
    setHangarShips((prev) => (prev.some((ship) => ship.id === entry.id) ? prev.map((ship) => (ship.id === entry.id ? entry : ship)) : [...prev, entry]))
    setHangarEntryId(entry.id)
    setShipQuery('')
    setHangarOpen(false)
  }

  async function addOrSaveHangar() {
    if (!user || viewingFraken || !ship || !build?.shipId) return
    setHangarBusy(true)
    setHangarNote(null)
    try {
      const current = await fetchShipHangar()
      const snapshot = build.power ? { ports: build.ports, power: build.power } : { ports: build.ports }
      const linked = hangarEntryId ? current.find((entry) => entry.id === hangarEntryId) : undefined
      if (linked && hangarEntryId) {
        const next = current.map((entry) => (entry.id === hangarEntryId ? { ...entry, shipId: ship.id, build: snapshot } : entry))
        await saveShipHangar(next)
        setHangarShips(next)
      } else if (current.length >= hangarCap(Boolean(profile?.rsi_handle_verified))) {
        setHangarShips(current)
        setHangarEntryId(null)
        setHangarNote('The hangar is full.')
      } else {
        const id = crypto.randomUUID()
        const next = [
          ...current,
          {
            id,
            shipId: ship.id,
            label: nextHangarLabel(current, ship.id, ship.displayName),
            build: snapshot,
          },
        ]
        await saveShipHangar(next)
        setHangarShips(next)
        setHangarEntryId(id)
      }
    } catch (err) {
      setHangarNote(err instanceof Error ? err.message : 'The hangar did not save.')
    } finally {
      setHangarBusy(false)
    }
  }

  function setFitted(port: ShipPort, part: FittedPart | null) {
    if (viewingFraken || !build) return
    updateBuild({
      shipId: build.shipId,
      ports: applyPortFit(ship, build.ports, port, part),
      power: build.power,
    })
  }

  return (
    <div className="ship-shop-page flex min-w-0 max-w-full flex-col gap-4">
      <div className="ship-shop-header site-surface-solid sticky top-[var(--site-header-height,3.5rem)] z-20 min-w-0 max-w-full p-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
          {saveNote && <p className="site-hint text-sm">{saveNote}</p>}
          {hangarNote && <p className="site-hint text-sm">{hangarNote}</p>}
          <div className="relative z-30 flex w-full items-end gap-2 xl:w-1/2">
            <label className="block min-w-0 flex-1">
              <span className="site-label">Ship</span>
              <input
                className="site-input w-full px-3 py-2 mt-1"
                value={shipQuery}
                placeholder={ship?.displayName || 'Search ships'}
                disabled={viewingFraken}
                onChange={(event) => setShipQuery(event.target.value)}
              />
            </label>
            {!signedIn ? (
              <SiteTooltip content={HANGAR_SIGN_IN} side="bottom">
                <button type="button" className="site-btn-secondary px-3 py-2 text-sm" disabled>
                  My Hangar
                </button>
              </SiteTooltip>
            ) : (
              <button type="button" className="site-btn-secondary px-3 py-2 text-sm" disabled={viewingFraken} onClick={() => setHangarOpen(true)}>
                My Hangar
              </button>
            )}
            {shipQuery && !viewingFraken && (
              <div className="site-dropdown-list absolute left-0 right-0 top-full z-30 max-h-72 overflow-y-auto">
                {shipChoices.map((entry) => {
                  const hasFraken = frakenShipIds.has(entry.id)
                  const row = (
                    <button key={entry.id} type="button" className="site-dropdown-item w-full text-left" onClick={() => chooseShip(entry.id)}>
                      <span className={hasFraken ? 'text-yellow-300' : undefined}>{entry.displayName}</span>
                    </button>
                  )
                  if (!hasFraken) return row
                  return (
                    <SiteTooltip key={entry.id} side="right" className="!block w-full" content="This ship has a published Franken-Fit.">
                      {row}
                    </SiteTooltip>
                  )
                })}
              </div>
            )}
          </div>
          {ship && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
              <span>{ship.manufacturer} · {ship.role || ship.career || 'Ship'}</span>
              {!signedIn ? (
                <SiteTooltip content={HANGAR_SIGN_IN} side="bottom">
                  <button type="button" className={`${CHIP} site-btn-secondary`} disabled>
                    Add to Hangar
                  </button>
                </SiteTooltip>
              ) : (
                <button
                  type="button"
                  className={`${CHIP} site-btn-primary`}
                  disabled={viewingFraken || hangarBusy || (!hangarLinked && hangarFull)}
                  onClick={() => void addOrSaveHangar()}
                >
                  {hangarLinked ? 'Save to Hangar' : 'Add to Hangar'}
                </button>
              )}
              <ShopBuyButtons
                listings={shipListings(ship.id)}
                showBuild
                cartCount={shopCart.reduce((sum, line) => sum + line.qty, 0)}
                onWhere={() => setShopModal({ mode: 'where', title: ship.displayName, listings: shipListings(ship.id) })}
                onRent={() => setShopModal({ mode: 'rent' })}
                onAdd={() => setShopModal({ mode: 'qty', title: ship.displayName, id: ship.id, lineKind: 'ship' })}
                onAddBuild={() => {
                  const cart: ShopCartLine[] = []
                  const crafted = craftedLinesFromPorts(build.ports)
                  const craftedQty = new Map<string, number>()
                  for (const line of crafted) craftedQty.set(line.id, (craftedQty.get(line.id) || 0) + line.qty)
                  for (const row of nonStockPartCounts(ship, build.ports)) {
                    const buy = row.qty - (craftedQty.get(row.entityClass) || 0)
                    if (buy <= 0 || !isForSale(partListings(row.entityClass))) continue
                    cart.push({ id: row.entityClass, kind: 'part', qty: buy })
                  }
                  cart.push(...crafted)
                  setCart(cart)
                }}
                onViewCart={() => setShopModal({ mode: 'cart' })}
              />
              {frakenCanSave && !viewingFraken && personal?.shipId ? (
                <button
                  type="button"
                  className={`${CHIP} site-chip-gold`}
                  disabled={frakenSaving}
                  onClick={publishFrakenFit}
                >
                  Save Franken-Fit
                </button>
              ) : null}
              {frakenCanSave && !viewingFraken && publishedFraken?.shipId ? (
                <SiteTooltip side="bottom" content="Take down the published Franken-Fit. Its name leaves gold in the ship search.">
                  <button
                    type="button"
                    className={`${CHIP} site-btn-danger`}
                    disabled={frakenSaving}
                    onClick={removeFrakenFit}
                  >
                    Remove Franken-Fit
                  </button>
                </SiteTooltip>
              ) : null}
            </div>
          )}
          <div className="site-chip-strip w-fit max-w-full">
            <span className="px-2 text-sm text-slate-400">{viewingFraken ? "Fuzy's Franken-Fit" : `Build ${buildIndex + 1} of 4`}</span>
            {store.builds.map((entry, index) => {
              const used = Boolean(entry.shipId)
              const tone = !viewingFraken && index === buildIndex ? 'site-filter-selected-orange' : 'site-filter-idle'
              const label = entry.shipId ? getShip(entry.shipId)?.displayName || `Build ${index + 1}` : `Build ${index + 1}`
              return (
                <span key={index} className={used ? 'ship-shop-build' : 'inline-flex'}>
                  <button
                    type="button"
                    className={`${CHIP} ${tone} ${used ? 'ship-shop-build-name' : ''}`}
                    onClick={() => {
                      leaveFraken()
                      setBuildIndex(index)
                      setHangarEntryId(null)
                    }}
                  >
                    {label}
                  </button>
                  {used && (
                    <SiteTooltip content="Clear build"><button
                      type="button"
                      className={`ship-shop-build-clear ${tone}`}
                      aria-label={`Clear ${label}`}
                      onClick={() => clearBuild(index)}
                    >
                      ×
                    </button></SiteTooltip>
                  )}
                </span>
              )
            })}
            <span className="inline-flex items-center gap-1">
            <button
              type="button"
              className={`${CHIP} ${frakenAvailable ? 'site-chip-gold' : 'site-filter-idle'}`}
              disabled={!frakenAvailable}
              aria-pressed={viewingFraken}
              onClick={openFraken}
            >
              Fuzy's Franken-Fit
            </button>
            <WebhookCue collectionId="franken" />
            </span>
          </div>
          <div className="site-chip-strip w-fit max-w-full">
            <span className="px-2 text-sm text-slate-400">Damage Sim</span>
            <SiteTooltip side="bottom" content="See if a fitted gun gets through another ship's shield and armor.">
              <button
                type="button"
                className={`${CHIP} site-filter-idle`}
                disabled={!ship || simGuns.length === 0}
                onClick={() => setDamageSim('penetration')}
              >
                Penetration
              </button>
            </SiteTooltip>
            <SiteTooltip side="bottom" content="See which guns get through this ship's shield and armor.">
              <button
                type="button"
                className={`${CHIP} site-filter-idle`}
                disabled={!ship || (simDefenses.deflection.physical <= 0 && simDefenses.deflection.energy <= 0)}
                onClick={() => setDamageSim('deflection')}
              >
                Deflection
              </button>
            </SiteTooltip>
          </div>
          {ship && (
            <div className="site-chip-strip w-fit max-w-full">
              {SHIP_SECTIONS.filter((section) => sectionHasPorts(ship, section.id, build.ports)).map((section) => (
                <button
                  key={section.id}
                  type="button"
                  className={`${CHIP} ${expanded.size === 1 && expanded.has(section.id) ? 'site-filter-selected-orange' : 'site-filter-idle'}`}
                  onClick={() => {
                    if (expanded.has(section.id)) {
                      setExpanded(new Set())
                      return
                    }
                    setExpanded(new Set([section.id]))
                    const sectionId = section.id
                    window.requestAnimationFrame(() => {
                      const target = document.getElementById(`ship-section-${sectionId}`)
                      if (!target) return
                      const scroller = target.closest('.ship-shop-sections')
                      if (scroller instanceof HTMLElement && window.matchMedia('(min-width: 1024px)').matches) {
                        const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 8
                        scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
                        return
                      }
                      const header = document.querySelector('.ship-shop-header')
                      const offset = header instanceof HTMLElement ? header.getBoundingClientRect().bottom : 0
                      const top = target.getBoundingClientRect().top + window.scrollY - offset - 8
                      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
                    })
                  }}
                >
                  {section.label}
                </button>
              ))}
            </div>
          )}
          </div>
          <PipBoard
            columns={columns}
            power={power}
            remaining={remaining}
            generated={generated}
            onPower={(patch, columnId) => {
              const next = { ...(build.power || {}), ...patch }
              if (!Object.prototype.hasOwnProperty.call(patch, columnId)) delete next[columnId]
              updateBuild({ shipId: build.shipId, ports: build.ports, power: next })
            }}
          />
        </div>
      </div>
      <div className="ship-shop-body flex min-w-0 max-w-full flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row lg:items-stretch">
        <div className="ship-shop-sections order-2 min-w-0 flex-1 space-y-4 lg:order-1">

        {ship && SHIP_SECTIONS.filter((section) => sectionHasPorts(ship, section.id, build.ports)).map((section) => {
          const ports = portsForSection(ship, section.id, build.ports)
          const shieldScale = (portId: string) => {
            const part = powerParts.find((entry) => entry.portId === portId)
            if (!part) return 1
            return shieldPowerFactor(part.stats, power[portId] || 0)
          }
          const renderPort = (port: ShipPort, depth = 0) => {
            const fitted = statsForFitted(build.ports[port.id])
            const line = fitted
              ? partInfo(
                fitted.item,
                fitted.stats,
                port.kind === 'shield' ? shieldScale(port.id) : fitted.item.kind === 'weapon' ? weaponAssignment : 1,
                fitted.item.kind === 'weapon' ? weaponRegen.ammo : 1,
              )
              : ''
            const ammo = fitted?.item.kind === 'weapon' ? weaponAmmoLabel(fitted.stats, weaponAssignment, weaponRegen.ammo) : null
            const info = fitted ? line : 'Open port'
            const sizeLabel = port.minSize && port.maxSize && port.minSize !== port.maxSize
              ? `S${port.minSize}–${port.maxSize}`
              : `S${port.size || port.maxSize || '—'}`
            const stockBlade = port.kind === 'flight' && port.defaultEntityClass ? getShipItem(port.defaultEntityClass) : null
            const name = fitted
              ? port.kind === 'flight'
                ? `${fitted.item.displayName} - ${flightRole(fitted.item, stockBlade)}`
                : itemTitle(fitted.item)
              : port.kind === 'turret'
                ? port.label
                : port.kind === 'module'
                  ? 'Empty module'
                  : 'Empty mount'
            const attachment = port.kind === 'weaponMount' || port.kind === 'turret' || effectivePortKind(port) === 'weaponMount'
            const fittedPart = build.ports[port.id]
            const blueprint = fitted ? blueprintForEntity(fitted.item.entityClass) : null
            const markStock = () => {
              if (!fittedPart) return
              setFitted(port, { ...fittedPart, source: 'stock' })
              if (craftPortId === port.id) setCraftPortId(null)
            }
            const markCrafted = () => {
              if (!fittedPart || !blueprint) return
              setFitted(port, {
                ...fittedPart,
                source: 'crafted',
                qualities: fittedPart.qualities ?? defaultCraftQualities(fittedPart.entityClass),
              })
              setCraftPortId(port.id)
            }
            const sourceLabel = fittedPart?.source === 'crafted' ? 'Crafted' : 'Stock'
            const sourceChoice = fitted && !viewingFraken && !port.locked ? (
              <span className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className={`rounded-lg px-2 py-0.5 text-xs font-medium ${fittedPart?.source === 'crafted' ? 'site-filter-idle' : 'site-filter-selected-orange'}`}
                  onClick={markStock}
                >
                  Stock
                </button>
                {blueprint ? (
                  <button
                    type="button"
                    className={`rounded-lg px-2 py-0.5 text-xs font-medium ${fittedPart?.source === 'crafted' ? 'site-filter-selected-orange' : 'site-filter-idle'}`}
                    onClick={markCrafted}
                  >
                    Crafted
                  </button>
                ) : (
                  <SiteTooltip side="top" content="This part has no blueprint, so it stays stock.">
                    <span>
                      <button type="button" className="rounded-lg px-2 py-0.5 text-xs font-medium site-filter-idle" disabled>
                        Crafted
                      </button>
                    </span>
                  </SiteTooltip>
                )}
              </span>
            ) : fitted ? (
              <span className="shrink-0 text-xs text-slate-400">{sourceLabel}</span>
            ) : null
            const openPicker = (event: MouseEvent) => {
              if (viewingFraken || port.locked) return
              const target = event.target
              if (target instanceof Element && target.closest('button, input, a, label')) return
              setPickerPortId(port.id)
            }
            const inline = !stackedPartKind(port.kind)
            const craftedFit = build.ports[port.id]?.source === 'crafted'
            const buy = fitted ? (
              <ShopBuyButtons
                icons
                hideWhere={!showPartWhereToBuy(fitted.item)}
                listings={partListings(fitted.item.entityClass)}
                addEnabled={craftedFit || isForSale(partListings(fitted.item.entityClass))}
                onWhere={() => setShopModal({
                  mode: 'where',
                  title: name,
                  listings: partListings(fitted.item.entityClass),
                  entityClass: fitted.item.entityClass,
                })}
                onAdd={() => setShopModal({
                  mode: 'qty',
                  title: name,
                  id: fitted.item.entityClass,
                  lineKind: 'part',
                  crafted: craftedFit,
                  qualities: craftedFit ? (build.ports[port.id]?.qualities ?? defaultCraftQualities(fitted.item.entityClass)) : undefined,
                })}
              />
            ) : null
            const rackCard = port.kind === 'missileRack' || fitted?.item.kind === 'missileRack'
            const copyTargets = port.kind === 'weapon' || rackCard ? [] : matchingCopyPorts(ship, build.ports, port)
            const addToAll = !viewingFraken && fitted && !port.locked && !rackCard && (port.kind === 'weapon' || copyTargets.length > 0) ? (
              <button
                type="button"
                className="site-btn-ghost shrink-0 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#fbbf24]"
                onClick={() => {
                  const current = build.ports[port.id]
                  if (port.kind === 'weapon' && current) {
                    setCopyWeapon({ portId: port.id, part: current })
                    return
                  }
                  const part = build.ports[port.id]
                  if (!part) return
                  updateBuild({
                    shipId: build.shipId,
                    ports: fitPartOnPorts(ship, build.ports, copyTargets, { ...part }),
                    power: build.power,
                  })
                }}
              >
                Add to All
              </button>
            ) : null
            return (
              <div
                key={port.id}
                data-ship-port={port.id}
                className={depth > 0 ? 'border-l border-orange-500/30 pl-3' : ''}
                style={depth > 0 ? { marginLeft: `${depth * 1.5}rem` } : undefined}
              >
                {attachment ? (
                  <div className="site-card flex items-center gap-3 rounded-lg px-3 py-1" data-ship-port={port.id} onClick={openPicker}>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-xs uppercase tracking-wide text-slate-500">{sizeLabel}</span>
                      {addToAll}
                    </span>
                    <span className="truncate text-sm font-medium text-white">{name}</span>
                    {sourceChoice}
                    <StatLead ammo={ammo} rest={info} className="truncate text-sm text-slate-300" />
                    {buy}
                    {fitted ? <BlueprintLootLocations entityClass={fitted.item.entityClass} label="Loot Chest" /> : null}
                    <span className="ml-auto shrink-0 text-xs text-slate-500">{port.locked ? `${port.label} · Locked` : port.label}</span>
                    {fitted && !viewingFraken && !port.locked && (
                      <button type="button" className="site-btn-ghost shrink-0 px-2 py-0.5 text-xs" onClick={() => setFitted(port, null)}>
                        Clear
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="site-card rounded-xl p-3" data-ship-port={port.id} onClick={openPicker}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wide text-slate-500">{sizeLabel}</span>
                        {addToAll}
                      </span>
                      <span className="text-xs text-slate-500">{port.locked ? `${port.label} · Locked` : port.label}</span>
                    </div>
                    <div className={`mt-1 flex w-full gap-3 text-left ${inline ? 'flex-nowrap items-center' : 'flex-wrap items-baseline gap-y-1'}`}>
                      <span className="ship-shop-part-name min-w-0 truncate font-medium text-white">{name}</span>
                      {sourceChoice}
                      <StatLead ammo={ammo} rest={info} className={`text-base text-slate-300 ${inline ? 'min-w-0 truncate' : ''}`} />
                      {buy}
                      {fitted ? <BlueprintLootLocations entityClass={fitted.item.entityClass} label="Loot Chest" /> : null}
                      {inline && fitted && !viewingFraken && !port.locked && (
                        <button type="button" className="site-btn-ghost ml-auto shrink-0 px-3 py-1 text-sm" onClick={() => setFitted(port, null)}>
                          Clear
                        </button>
                      )}
                    </div>
                    {!inline && fitted && !viewingFraken && !port.locked && (
                      <div className="mt-2">
                        <button type="button" className="site-btn-ghost px-3 py-1 text-sm" onClick={() => setFitted(port, null)}>
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          }
          const openSection = expanded.has(section.id)
          const renderWeaponNodes = (nodes: ReturnType<typeof weaponTree>, depth = 0): ReactNode => nodes.map((node) => {
            const fittedItem = getShipItem(build.ports[node.port.id]?.entityClass)
            const tubes = fittedItem?.kind === 'missileRack' ? missileSlotsForRack(ship, node.port, build.ports[node.port.id]) : []
            return (
              <div key={node.port.id} className="space-y-1">
                {renderPort(node.port, depth)}
                {node.children.length > 0 && renderWeaponNodes(node.children, depth + 1)}
                {tubes.map((slot) => renderPort(slot, depth + 1))}
              </div>
            )
          })
          return (
            <section key={section.id} id={`ship-section-${section.id}`} className="ship-shop-section site-surface rounded-xl scroll-mt-64">
              <button
                type="button"
                className="ship-shop-section-bar"
                aria-expanded={openSection}
                onClick={() => setExpanded((current) => {
                  const next = new Set(current)
                  if (next.has(section.id)) next.delete(section.id)
                  else next.add(section.id)
                  return next
                })}
              >
                <span className="text-sm font-semibold text-slate-200">{section.label}</span>
                <span className="ship-shop-expand">{openSection ? 'Collapse' : 'Expand'}</span>
              </button>
              {openSection && (
                <div className="ship-shop-section-body space-y-2 mt-3">
                  {section.id === 'weapons'
                    ? renderWeaponNodes(weaponTree(ship, build.ports))
                    : ports.map((port) => (
                      <div key={port.id} className="space-y-2">
                        {renderPort(port)}
                        {(port.kind === 'missileRack' || port.kind === 'torpedo') && missileSlotsForRack(ship, port, build.ports[port.id]).map((slot) => renderPort(slot, 1))}
                      </div>
                    ))}
                </div>
              )}
            </section>
          )
        })}
        </div>
        <div className="ship-shop-snap order-1 shrink-0 lg:order-2">
          <ShipSnapshot
            snapshot={snapshot}
            efficiencyPercent={weaponEfficiencyPercent(weaponSelected, powerParts, Boolean(weaponColumn), weaponRegen.power)}
          />
        </div>
      </div>
      {pickerPortId && ship && !viewingFraken && (() => {
        const port = portForPicker(ship, build.ports, pickerPortId) || findRenderedPort(ship, build.ports, pickerPortId)
        if (!port || port.locked) return null
        return (
          <PartPicker
            ship={ship}
            port={port}
            fitted={build.ports[port.id]}
            weaponAssignment={weaponAssignment}
            magazineScale={weaponRegen.ammo}
            onClose={() => setPickerPortId(null)}
            onSelect={(entityClass) => {
              if (!entityClass) setFitted(port, null)
              else setFitted(port, { entityClass, source: 'stock' })
              setPickerPortId(null)
              if (craftPortId === port.id) setCraftPortId(null)
            }}
          />
        )
      })()}
      {damageSim === 'penetration' && simGuns.length > 0 ? (
        <PenetrationModal
          guns={simGuns}
          currentShipId={ship?.id || null}
          onClose={() => setDamageSim(null)}
        />
      ) : null}
      {damageSim === 'deflection' ? (
        <DeflectionModal
          face={simDefenses.face}
          deflection={simDefenses.deflection}
          onClose={() => setDamageSim(null)}
        />
      ) : null}
      {craftBlueprint && craftPart && ship && craftPortId && (
        <BlueprintDetailsModal
          blueprint={craftBlueprint}
          onClose={() => setCraftPortId(null)}
          initialSlotQualities={craftPart.qualities}
          onSlotQualitiesChange={(qualities) => {
            const port = findRenderedPort(ship, build.ports, craftPortId)
            const current = build.ports[craftPortId]
            if (!port || !current) return
            setFitted(port, { ...current, source: 'crafted', qualities })
          }}
          isApproved={false}
          isGuest={!user}
          isAcquired={false}
          isOnTarget={false}
          ownedStock={ownedStock}
          modalZIndex={80}
        />
      )}
      {copyWeapon && !viewingFraken && (() => {
        const source = findRenderedPort(ship, build.ports, copyWeapon.portId)
        const part = copyWeapon.part
        const itemName = getShipItem(part.entityClass)?.displayName || 'Weapon'
        const groups = source ? weaponCopyGroups(ship, build.ports, source, part.entityClass) : []
        const paint = (slots: ShipPort[], on: boolean) => {
          if (viewingFraken) return
          const targets = slots.filter((slot) => {
            const current = build.ports[slot.id]?.entityClass
            return on ? current !== part.entityClass : current === part.entityClass
          })
          if (targets.length === 0) return
          updateBuild({
            shipId: build.shipId,
            ports: fitPartOnPorts(
              ship,
              build.ports,
              targets,
              on ? { entityClass: part.entityClass, source: part.source, qualities: part.qualities } : null,
            ),
            power: build.power,
          })
        }
        return (
          <ShopModalFrame onClose={() => setCopyWeapon(null)}>
            <div
              className="site-modal-shell mt-16 flex max-h-[min(80dvh,calc(100dvh-6rem))] w-full max-w-3xl flex-col overflow-hidden p-4"
              role="dialog"
              aria-modal="true"
              aria-label={itemName}
            >
              <div className="mb-4 flex items-center gap-3">
                <h3 className="min-w-0 flex-1 truncate text-base font-semibold text-white">{itemName}</h3>
                <BlueprintLootLocations entityClass={part.entityClass} label="Loot Chest" />
                <button type="button" className="site-btn-secondary shrink-0 px-3 py-1 text-sm" onClick={() => paint(groups.flatMap((group) => group.slots), true)}>
                  Mark all
                </button>
                <button type="button" className="site-btn-secondary shrink-0 px-3 py-1 text-sm" onClick={() => paint(groups.flatMap((group) => group.slots), false)}>
                  Unmark all
                </button>
                <button type="button" className="site-btn-ghost shrink-0 px-3 py-1 text-sm" aria-label="Close" onClick={() => setCopyWeapon(null)}>
                  ×
                </button>
              </div>
              <div data-shop-modal-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain">
                {groups.length === 0 && <p className="site-hint text-sm">No mount of this type can take this weapon.</p>}
                {groups.map((group) => (
                  <div key={group.rootId} className="flex items-start gap-4">
                    <p className="w-44 shrink-0 text-sm font-medium text-slate-100">{group.rootName}</p>
                    <div className="grid flex-1 grid-cols-2 gap-2">
                      {group.slots.map((slot) => {
                        const on = build.ports[slot.id]?.entityClass === part.entityClass
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            className={`${on ? 'site-filter-selected-orange' : 'site-filter-idle'} flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm`}
                            onClick={() => paint([slot], !on)}
                          >
                            <span className={`h-3 w-3 shrink-0 rounded-sm ${on ? 'bg-orange-400' : 'bg-slate-700'}`} />
                            <span className="truncate">{slot.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ShopModalFrame>
        )
      })()}
      {shopModal?.mode === 'where' && (
        <ShopWhereModal
          title={shopModal.title}
          listings={shopModal.listings}
          entityClass={shopModal.entityClass}
          onClose={() => setShopModal(null)}
        />
      )}
      {shopModal?.mode === 'rent' && <ShipRentalsModal onClose={() => setShopModal(null)} />}
      {shopModal?.mode === 'qty' && (
        <ShopQtyModal
          title={shopModal.title}
          onClose={() => setShopModal(null)}
          onAdd={(qty) => {
            const incoming: ShopCartLine = {
              id: shopModal.id,
              kind: shopModal.lineKind,
              qty,
              ...(shopModal.crafted ? { crafted: true, qualities: shopModal.qualities } : {}),
            }
            setCart(upsertCartLine(shopCart, incoming))
            setShopModal(null)
          }}
        />
      )}
      {shopModal?.mode === 'cart' && (
        <ShopCartModal
          lines={shopCart.map((line) => ({
            ...line,
            name: line.kind === 'ship' ? (getShip(line.id)?.displayName || 'Ship') : (getShipItem(line.id)?.displayName || 'Part'),
            listings: listingsFor(line.kind, line.id),
          }))}
          onClose={() => setShopModal(null)}
          onClear={() => setCart([])}
          onQty={(line, qty) => {
            const key = cartLineKey(line)
            setCart(shopCart
              .map((entry) => cartLineKey(entry) === key ? { ...entry, qty } : entry)
              .filter((entry) => entry.qty > 0))
          }}
          onRemove={(line) => {
            const key = cartLineKey(line)
            setCart(shopCart.filter((entry) => cartLineKey(entry) !== key))
          }}
          onRemoveLines={(ids) => {
            const drop = new Set(ids)
            setCart(shopCart.filter((entry) => !drop.has(cartLineKey(entry))))
          }}
          onAddToOrders={() => {
            clearDraft()
            for (const line of shopCart) {
              if (!line.crafted) continue
              const fields = craftedDraftFields(line.id, line.qualities, line.qty)
              const blueprint = blueprintForEntity(line.id)
              if (!fields || !blueprint) continue
              const pricing = pricingForBlueprintLine(blueprint, fields.slotQualities, fields.quantity)
              addToDraft({
                blueprintId: fields.blueprintId,
                blueprintTitle: fields.blueprintTitle,
                slotQualities: fields.slotQualities,
                quantity: fields.quantity,
                unitDfpAuec: pricing.unitDfpAuec,
                lineDfpAuec: pricing.lineDfpAuec,
              })
            }
            setShopModal(null)
            void navigate({ to: '/orders' })
          }}
        />
      )}
      {hangarOpen && signedIn && (
        <ShipHangarModal
          mode="select"
          rsiVerified={Boolean(profile?.rsi_handle_verified)}
          onClose={() => setHangarOpen(false)}
          onSelect={applyHangarShip}
        />
      )}
    </div>
  )
}
