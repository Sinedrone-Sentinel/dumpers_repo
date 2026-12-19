import React from 'react'
import type { ReactNode } from 'react'
import SiteTooltip from '../SiteTooltip'
import StatGauge from './StatGauge'
import {
  fillLevel,
  formatEta,
  locationLabel,
  quantumLabel,
  statusLine,
  type CommandTentFrame,
  type SignalState,
} from '../../lib/commandTent'
import { siteHud } from '../../lib/siteTheme'

interface CommandTentMonitorProps {
  handle: string
  frame: CommandTentFrame | null
  signal: SignalState
  /** Names of the groups this member keeps from teammates, for the lock icon. */
  hiddenGroups?: string[]
  /** Controls at the right of the header, such as Share settings. */
  headerExtra?: ReactNode
  /** Shown under the status line while there is no signal. */
  offlineHint?: ReactNode
  /** The viewer's own monitor. Location and health are left to the stats bar under it. */
  self?: boolean
}

const SIGNAL_TEXT: Record<SignalState, string> = {
  live: 'Live',
  downed: 'Downed',
  offline: 'No signal',
}

/** One member's HUD monitor. Shows only the groups present in the frame it is given. */
export default function CommandTentMonitor({
  handle,
  frame,
  signal,
  hiddenGroups = [],
  headerExtra,
  offlineHint,
  self = false,
}: CommandTentMonitorProps) {
  const offline = signal === 'offline'
  const place = locationLabel(frame)
  const ship = frame?.ship
  const quantum = frame?.quantum
  const contract = frame?.contract
  const weapons = frame?.weapons
  const connection = frame?.connection
  const traveling = quantum?.state && quantum.state !== 'idle'

  return (
    <article className={`${siteHud.monitor} flex flex-col`} data-state={signal} aria-label={`${handle} monitor`}>
      <header className={siteHud.monitorHeader}>
        <span className={siteHud.monitorSignal} data-state={signal} aria-hidden />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold uppercase tracking-wide text-white">{handle}</h2>
        {hiddenGroups.length > 0 && (
          <SiteTooltip side="bottom" content={`Teammates cannot see: ${hiddenGroups.join(', ')}.`}>
            <span className="text-slate-400" aria-label="Some of your information is private">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden>
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
            </span>
          </SiteTooltip>
        )}
        <span className="text-[11px] uppercase tracking-wide text-slate-400">{SIGNAL_TEXT[signal]}</span>
        {headerExtra}
      </header>

      <div className={siteHud.monitorScreen}>
        <div className={`text-xl font-semibold ${offline ? 'text-slate-500' : 'text-white'}`}>
          {offline ? 'No signal' : statusLine(frame)}
        </div>

        {offline && offlineHint ? <div className="text-sm text-slate-400">{offlineHint}</div> : null}

        {!offline && !self && place && (
          <div className="truncate text-sm text-slate-300">
            {place}
            {frame?.location?.armistice && (
              <span className="ml-2 text-[11px] uppercase tracking-wide text-sky-300">Armistice</span>
            )}
          </div>
        )}

        {!offline && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
            {!self && frame?.vitals?.health != null && (
              <StatGauge
                label="Health"
                icon="heart"
                tooltip="Health."
                percent={frame.vitals.health}
                level={fillLevel(frame.vitals.health)}
                compact
              />
            )}
            {ship?.hull != null && (
              <StatGauge label="Hull" icon="pulse" tooltip="Ship hull integrity." percent={ship.hull} level={fillLevel(ship.hull)} compact />
            )}
            {ship?.shield != null && (
              <StatGauge label="Shield" icon="oxygen" tooltip="Ship shield strength." percent={ship.shield} level={fillLevel(ship.shield)} compact />
            )}
            {ship?.hydrogen != null && (
              <StatGauge label="Fuel" icon="water" tooltip="Hydrogen fuel." percent={ship.hydrogen} level={fillLevel(ship.hydrogen)} compact />
            )}
            {ship?.quantum_fuel != null && (
              <StatGauge label="Quantum" icon="star" tooltip="Quantum fuel." percent={ship.quantum_fuel} level={fillLevel(ship.quantum_fuel)} compact />
            )}
          </div>
        )}

        {!offline && traveling && (
          <div className="text-sm text-sky-300">
            {quantumLabel(quantum?.state)}
            {quantum?.destination ? ` to ${quantum.destination}` : ''}
            {quantum?.eta_s != null && formatEta(quantum.eta_s) ? ` - ${formatEta(quantum.eta_s)}` : ''}
          </div>
        )}

        {!offline && contract?.title && (
          <div className="text-sm text-slate-300">
            <span className="text-slate-500">Contract </span>
            {contract.title}
            {contract.total ? (
              <span className="ml-1 font-mono text-slate-400">
                {contract.done ?? 0}/{contract.total}
              </span>
            ) : null}
          </div>
        )}

        {!offline && weapons && (weapons.preset || weapons.total) && (
          <div className="text-xs text-slate-400">
            {weapons.preset ? `${weapons.preset} ` : ''}
            {weapons.total ? `${weapons.ready ?? 0}/${weapons.total} ready` : ''}
            {weapons.flares != null ? ` - Flares ${weapons.flares}` : ''}
            {weapons.chaff != null ? ` - Chaff ${weapons.chaff}` : ''}
          </div>
        )}

        {!offline && connection && (connection.ping_ms != null || connection.server_fps != null) && (
          <div className="font-mono text-[11px] text-slate-500">
            {connection.ping_ms != null ? `${Math.round(connection.ping_ms)} ms` : ''}
            {connection.server_fps != null ? ` - ${Math.round(connection.server_fps)} server fps` : ''}
          </div>
        )}
      </div>
    </article>
  )
}
