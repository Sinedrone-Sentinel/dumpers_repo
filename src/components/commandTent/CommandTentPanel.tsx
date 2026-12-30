import { useState, type DragEvent, type ReactNode } from 'react'
import { MY_SQUAD_DRAG } from '../../lib/mySquad'
import {
  fillLevel,
  formatAuec,
  formatEta,
  fullnessPercent,
  locationLabel,
  quantumLabel,
  SHARE_ENABLED_TIP,
  statusLine,
  temperatureLevel,
  type CommandTentFrame,
  heartReading,
  shownLife,
  type GaugeLevel,
  type SignalState,
} from '../../lib/commandTent'
import { shipDisplayName as shipNameOf, itemDisplayName as itemNameOf } from '../../lib/commandTentNames'
import { siteHud } from '../../lib/siteTheme'
import SiteTooltip from '../SiteTooltip'

interface CommandTentPanelProps {
  handle: string
  frame: CommandTentFrame | null
  signal: SignalState
  /** Their post in the team, such as Commander or Squad Leader. */
  post?: string
  /** They are on another shard than the viewer. */
  differentShard?: boolean
  /** Shown under the status line while there is no signal. */
  offlineHint?: ReactNode
  /** Their published tasks, above the buttons. */
  orders?: ReactNode
  /** Buttons along the bottom right, such as Share settings and Take Command. */
  footer?: ReactNode
  /** Your own panel only: the signal light turns sharing with friends and team on or off. */
  sharing?: { on: boolean; busy?: boolean; onToggle: () => void }
  /** When set, the panel can be dragged into a My Squad slot. */
  dragUserId?: string
  /** My Squad on other pages shows only the short card. */
  lockCollapsed?: boolean
}

const SIGNAL_TEXT: Record<SignalState, string> = {
  live: 'Live',
  downed: 'Downed',
  offline: 'No signal',
}

const LEVEL_TEXT: Record<GaugeLevel, string> = {
  ok: 'text-slate-100',
  warn: 'text-amber-300',
  crit: 'text-red-400',
}

const CRIMESTAT_TEXT = ['text-slate-100', 'text-emerald-400', 'text-yellow-300', 'text-orange-400', 'text-orange-400', 'text-red-400']

function pct(value: number | undefined): string {
  return value == null || !Number.isFinite(value) ? '-' : `${Math.round(value)}%`
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2 text-sm leading-snug">
      <span className="w-16 shrink-0 text-xs uppercase tracking-wide text-slate-500">{label}</span>
      <span className="min-w-0 flex-1 text-slate-100">{children}</span>
    </div>
  )
}

function Stat({ label, value, level = 'ok' }: { label: string; value: string; level?: GaugeLevel }) {
  return (
    <span className="whitespace-nowrap">
      <span className="text-slate-500">{label} </span>
      <span className={`font-mono ${LEVEL_TEXT[level]}`}>{value}</span>
    </span>
  )
}

const BAR_FILL: Record<GaugeLevel, string> = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-400',
  crit: 'bg-red-500',
}

function HealthBar({ value }: { value: number }) {
  const width = Math.max(0, Math.min(100, value))
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-16 shrink-0 text-xs uppercase tracking-wide text-slate-500">Health</span>
      <div
        className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-700/80"
        role="meter"
        aria-label="Health"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(width)}
      >
        <div className={`h-full rounded-full ${BAR_FILL[fillLevel(value)]}`} style={{ width: `${width}%` }} />
      </div>
      <span className={`w-10 shrink-0 text-right font-mono text-xs ${LEVEL_TEXT[fillLevel(value)]}`}>{Math.round(width)}%</span>
    </div>
  )
}

/** One person on the Command Tent grid: what they are doing and the groups they share, as plain text. */
export default function CommandTentPanel({
  handle,
  frame,
  signal,
  post,
  differentShard,
  offlineHint,
  orders,
  footer,
  sharing,
  dragUserId,
  lockCollapsed = false,
}: CommandTentPanelProps) {
  const [collapsedState, setCollapsed] = useState(true)
  const collapsed = lockCollapsed || collapsedState
  const offline = signal === 'offline'
  const f = offline ? null : frame
  const v = f?.vitals
  const place = locationLabel(f)
  const ship = f?.ship
  const quantum = f?.quantum
  const traveling = quantum?.state && quantum.state !== 'idle'
  const contract = f?.contract
  const weapons = f?.weapons
  const crimestat = f?.crimestat?.level
  const connection = f?.connection
  const food = fullnessPercent(v?.hunger)
  const water = fullnessPercent(v?.thirst)
  const heart = heartReading(v?.heart_rate, shownLife(f))
  const temp = temperatureLevel(v?.body_temp)

  const onDragStart = (event: DragEvent<HTMLElement>) => {
    if (!dragUserId) return
    event.dataTransfer.setData(MY_SQUAD_DRAG, dragUserId)
    event.dataTransfer.setData('text/plain', dragUserId)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <article
      className={`${siteHud.monitor} flex flex-col ${collapsed ? '' : 'max-h-[20rem]'}`}
      data-state={signal}
      aria-label={`${handle} panel`}
      draggable={Boolean(dragUserId)}
      onDragStart={onDragStart}
    >
      <header className={siteHud.monitorHeader}>
        {sharing ? (
          <SiteTooltip side="top" content={sharing.on ? SHARE_ENABLED_TIP.on : SHARE_ENABLED_TIP.off}>
            <button
              type="button"
              role="switch"
              aria-checked={sharing.on}
              aria-label="Share telemetry with friends and team"
              disabled={sharing.busy}
              onClick={sharing.onToggle}
              className="-m-1.5 flex shrink-0 items-center rounded-full p-1.5 hover:bg-slate-700/50 disabled:opacity-60"
            >
              <span className={siteHud.monitorSignal} data-state={sharing.on ? signal : 'offline'} aria-hidden />
            </button>
          </SiteTooltip>
        ) : (
          <span className={siteHud.monitorSignal} data-state={signal} aria-hidden />
        )}
        <h2 className="min-w-0 flex-1 text-sm font-semibold uppercase tracking-wide text-white">
          <SiteTooltip side="top" content={lockCollapsed ? handle : collapsed ? 'Show their full status.' : 'Show only their health.'}>
            <button
              type="button"
              className="flex max-w-full items-center gap-1.5 text-left uppercase hover:text-orange-200"
              aria-expanded={!collapsed}
              disabled={lockCollapsed}
              onClick={() => {
                if (!lockCollapsed) setCollapsed((c) => !c)
              }}
            >
              <span className={`shrink-0 text-[10px] text-slate-400 transition-transform ${collapsed ? '' : 'rotate-90'}`} aria-hidden>
                &#9654;
              </span>
              <span className="truncate">{handle}</span>
            </button>
          </SiteTooltip>
        </h2>
        {sharing && !sharing.on && <span className="site-badge-slate shrink-0 text-[10px] uppercase">Hidden</span>}
        {differentShard && !offline && (
          <SiteTooltip side="top" content="They are in another copy of the universe, so you cannot meet them in game right now.">
            <span className="site-badge-amber shrink-0 text-[10px] uppercase">Different shard</span>
          </SiteTooltip>
        )}
        <span className="text-[11px] uppercase tracking-wide text-slate-400">{SIGNAL_TEXT[signal]}</span>
      </header>

      <div className={`flex flex-1 flex-col gap-1.5 px-3 py-2.5 ${collapsed ? '' : 'min-h-0 overflow-y-auto overscroll-contain'}`}>
        {post && <div className="text-xs font-semibold uppercase tracking-wide text-orange-300">{post}</div>}
        <div className={`text-base font-semibold ${offline ? 'text-slate-500' : 'text-white'}`}>
          {offline ? 'No signal' : statusLine(f)}
        </div>

        {offline && offlineHint ? <div className="text-sm text-slate-400">{offlineHint}</div> : null}

        {collapsed && !sharing && v?.health != null && Number.isFinite(v.health) && <HealthBar value={v.health} />}

        {!collapsed && !sharing && place && (
          <Row label="Location">
            <span className="break-words">{place}</span>
            {f?.location?.armistice && <span className="ml-1.5 text-xs text-sky-300">Armistice</span>}
          </Row>
        )}

        {!collapsed && !sharing && v && (
          <Row label="Vitals">
            <span className="flex flex-wrap gap-x-3 gap-y-0.5">
              <Stat label="Health" value={pct(v.health)} level={fillLevel(v.health)} />
              <Stat label="O2" value={pct(v.oxygen)} level={fillLevel(v.oxygen)} />
              <Stat label="Food" value={pct(food)} level={fillLevel(food)} />
              <Stat label="Water" value={pct(water)} level={fillLevel(water)} />
              {v.body_temp != null && <Stat label="Temp" value={`${v.body_temp.toFixed(1)} C`} level={temp.level} />}
              {heart.trace !== 'unknown' && <Stat label="Heart" value={heart.label} level={heart.level} />}
              {v.gravity != null && <Stat label="G" value={v.gravity.toFixed(2)} />}
              {v.pressure != null && <Stat label="Pressure" value={v.pressure.toFixed(2)} />}
              {v.intoxication != null && v.intoxication > 0 && <Stat label="Intox" value={`${v.intoxication}`} />}
            </span>
          </Row>
        )}

        {!collapsed && ship && (ship.name || ship.hull != null || ship.shield != null || ship.hydrogen != null || ship.quantum_fuel != null || ship.heading != null || ship.speed != null || ship.altitude != null || ship.g != null || ship.boost) && (
          <Row label="Ship">
            {ship.name ? <span className="block truncate">{shipNameOf(ship.name, ship.class_name)}</span> : null}
            <span className="flex flex-wrap gap-x-3 gap-y-0.5">
              {ship.hull != null && <Stat label="Hull" value={pct(ship.hull)} level={fillLevel(ship.hull)} />}
              {ship.shield != null && <Stat label="Shield" value={pct(ship.shield)} level={fillLevel(ship.shield)} />}
              {ship.hydrogen != null && <Stat label="Fuel" value={pct(ship.hydrogen)} level={fillLevel(ship.hydrogen)} />}
              {ship.quantum_fuel != null && (
                <Stat label="QT" value={pct(ship.quantum_fuel)} level={fillLevel(ship.quantum_fuel)} />
              )}
              {ship.heading != null && <Stat label="Hdg" value={`${Math.round(ship.heading)}°`} />}
              {ship.speed != null && <Stat label="Spd" value={`${Math.round(ship.speed)}`} />}
              {ship.altitude != null && <Stat label="Alt" value={`${Math.round(ship.altitude)} m`} />}
              {ship.g != null && <Stat label="G" value={pct(ship.g)} />}
              {ship.boost && <Stat label="Boost" value={ship.boost_reserves != null ? pct(ship.boost_reserves) : 'On'} />}
            </span>
          </Row>
        )}

        {!collapsed && traveling && (
          <Row label="Quantum">
            {quantumLabel(quantum?.state)}
            {quantum?.destination ? ` to ${quantum.destination}` : ''}
            {!sharing && quantum?.eta_s != null && formatEta(quantum.eta_s) ? ` - ${formatEta(quantum.eta_s)}` : ''}
            {quantum?.spool != null ? ` - spool ${Math.round(quantum.spool)}%` : ''}
          </Row>
        )}

        {!collapsed && !sharing && f?.environment && (
          <Row label="Around you">
            <span className="flex flex-wrap gap-x-3 gap-y-0.5">
              {f.environment.external_temp != null && <Stat label="Outside" value={`${f.environment.external_temp.toFixed(1)} C`} />}
              {f.environment.radiation != null && <Stat label="Radiation" value={`${f.environment.radiation}`} />}
              {f.environment.breathable != null && <Stat label="Air" value={f.environment.breathable ? 'Breathable' : 'No air'} />}
            </span>
          </Row>
        )}

        {!collapsed && contract && (contract.title || contract.done != null || contract.total != null) && (
          <Row label="Contract">
            {contract.title}
            {contract.total != null ? <span className="ml-1 font-mono text-slate-400">{contract.done ?? 0}/{contract.total}</span> : null}
          </Row>
        )}

        {!collapsed && weapons && (weapons.preset || weapons.total != null || weapons.ready != null || weapons.flares != null || weapons.chaff != null || weapons.names?.length) ? (
          <Row label="Weapons">
            {[
              weapons.preset,
              weapons.total ? `${weapons.ready ?? 0}/${weapons.total} ready` : '',
              weapons.flares != null ? `Flares ${weapons.flares}` : '',
              weapons.chaff != null ? `Chaff ${weapons.chaff}` : '',
              weapons.names?.length ? weapons.names.map((name) => itemNameOf(name)).join(', ') : '',
            ]
              .filter(Boolean)
              .join(' - ')}
          </Row>
        ) : null}

        {!collapsed && !sharing && crimestat != null && Number.isFinite(crimestat) && (
          <Row label="CrimeStat">
            <span className={`font-mono font-semibold ${CRIMESTAT_TEXT[Math.max(0, Math.min(5, Math.round(crimestat)))]}`}>
              {Math.round(crimestat)}
            </span>
          </Row>
        )}

        {!sharing && f?.wallet?.auec != null && (
          <Row label="Wallet">
            <span className="font-mono">{formatAuec(f.wallet.auec)}</span>
          </Row>
        )}

        {connection && (connection.ping_ms != null || connection.server_fps != null) && (
          <Row label="Server">
            <span className="font-mono text-slate-300">
              {[
                connection.ping_ms != null ? `${Math.round(connection.ping_ms)} ms` : '',
                connection.server_fps != null ? `${Math.round(connection.server_fps)} fps` : '',
                connection.client_fps != null ? `${Math.round(connection.client_fps)} client fps` : '',
                connection.packet_loss != null ? `${connection.packet_loss}% loss` : '',
              ]
                .filter(Boolean)
                .join(' - ')}
            </span>
          </Row>
        )}

        {orders}

        {footer && <div className="mt-auto flex flex-wrap justify-end gap-2 pt-2">{footer}</div>}
      </div>
    </article>
  )
}
