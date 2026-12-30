import { fillLevel, type CommandTentFrame, type SignalState } from '../../lib/commandTent'
import { siteHud } from '../../lib/siteTheme'
import { CrimeStatGauge } from './HudGauges'

const BAR_FILL = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-400',
  crit: 'bg-red-500',
} as const

/** Short My Squad card: RSI name, then CrimeStat and the health bar. */
export default function MySquadMiniCard({
  handle,
  frame,
  signal,
}: {
  handle: string
  frame: CommandTentFrame | null
  signal: SignalState
}) {
  const live = signal !== 'offline' ? frame : null
  const health = live?.vitals?.health
  const width = health != null && Number.isFinite(health) ? Math.max(0, Math.min(100, health)) : 0

  return (
    <article className={`${siteHud.monitor} flex flex-col gap-1.5 px-3 py-2`} aria-label={`${handle} squad card`}>
      <h2 className="truncate text-sm font-semibold uppercase tracking-wide text-white">{handle}</h2>
      <div className="flex items-center gap-2">
        {live?.crimestat?.level != null && <CrimeStatGauge compact level={live.crimestat.level} />}
        {health != null && Number.isFinite(health) && (
          <div
            className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-700/80"
            role="meter"
            aria-label={`${handle} health`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(width)}
          >
            <div
              className={`h-full rounded-full ${BAR_FILL[fillLevel(health)]}`}
              style={{ width: `${width}%` }}
            />
          </div>
        )}
      </div>
    </article>
  )
}
