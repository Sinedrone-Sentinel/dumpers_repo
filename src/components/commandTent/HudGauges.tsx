import { useId, type ReactNode } from 'react'
import SiteTooltip from '../SiteTooltip'
import { clampPercent, type GaugeLevel } from '../../lib/commandTent'

const LEVEL_COLOR: Record<GaugeLevel, string> = {
  ok: '#34d399',
  warn: '#fbbf24',
  crit: '#ef4444',
}
const EMPTY = '#334155'
const TRACK = '#1e293b'

function colorFor(known: boolean, level: GaugeLevel): string {
  return known ? LEVEL_COLOR[level] : EMPTY
}

interface ShellProps {
  label: string
  tooltip: string
  value: string
  known: boolean
  level?: GaugeLevel
  children: ReactNode
}

/** Graphic on top, label and value under it. */
function GaugeShell({ label, tooltip, value, known, level = 'ok', children }: ShellProps) {
  return (
    <SiteTooltip side="top" content={tooltip}>
      <figure className="flex w-[4.5rem] flex-col items-center gap-1" aria-label={`${label} ${value}`}>
        <div className="h-12 w-12">{children}</div>
        <figcaption className="text-center leading-tight">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div>
          <div className="font-mono text-xs" style={{ color: known ? LEVEL_COLOR[level] : '#64748b' }}>
            {value}
          </div>
        </figcaption>
      </figure>
    </SiteTooltip>
  )
}

interface PercentGaugeProps {
  percent?: number
  level: GaugeLevel
}

/** Health: segmented 270 degree arc around a medical cross. */
export function HealthGauge({ percent, level }: PercentGaugeProps) {
  const known = percent != null && Number.isFinite(percent)
  const lit = Math.round((clampPercent(percent) / 100) * 18)
  const color = colorFor(known, level)
  const segments = Array.from({ length: 18 }, (_, i) => {
    const angle = 135 + i * 15
    const rad = (angle * Math.PI) / 180
    const x1 = 24 + Math.cos(rad) * 17
    const y1 = 24 + Math.sin(rad) * 17
    const x2 = 24 + Math.cos(rad) * 22
    const y2 = 24 + Math.sin(rad) * 22
    return (
      <line
        key={i}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={known && i < lit ? color : TRACK}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
    )
  })
  return (
    <GaugeShell label="Health" tooltip="Your health." value={known ? `${Math.round(percent!)}%` : '-'} known={known} level={level}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        {segments}
        <path d="M21 15h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill={color} opacity={known ? 0.9 : 0.5} />
      </svg>
    </GaugeShell>
  )
}

/** Food: a bowl that fills from the bottom. */
export function FoodGauge({ percent, level }: PercentGaugeProps) {
  const id = useId()
  const known = percent != null && Number.isFinite(percent)
  const color = colorFor(known, level)
  const fillTop = 40 - (clampPercent(percent) / 100) * 16
  return (
    <GaugeShell label="Food" tooltip="How well fed you are." value={known ? `${Math.round(percent!)}%` : '-'} known={known} level={level}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <defs>
          <clipPath id={`${id}-bowl`}>
            <path d="M6 24h36a18 16 0 0 1-36 0z" />
          </clipPath>
        </defs>
        <path d="M6 24h36a18 16 0 0 1-36 0z" fill={TRACK} />
        {known && <rect x="0" y={fillTop} width="48" height={48 - fillTop} fill={color} opacity={0.85} clipPath={`url(#${id}-bowl)`} />}
        <path d="M6 24h36a18 16 0 0 1-36 0z" fill="none" stroke={color} strokeWidth={1.8} />
        <path d="M17 19c0-3 3-3 3-6M24 19c0-3 3-3 3-6M31 19c0-3 3-3 3-6" fill="none" stroke={known ? '#94a3b8' : EMPTY} strokeWidth={1.5} strokeLinecap="round" />
      </svg>
    </GaugeShell>
  )
}

/** Water: a drop that fills from the bottom with a wave on top. */
export function WaterGauge({ percent, level }: PercentGaugeProps) {
  const id = useId()
  const known = percent != null && Number.isFinite(percent)
  const color = known ? (level === 'ok' ? '#38bdf8' : LEVEL_COLOR[level]) : EMPTY
  const top = 44 - (clampPercent(percent) / 100) * 38
  const drop = 'M24 4C24 4 10 20 10 30a14 14 0 0 0 28 0C38 20 24 4 24 4z'
  return (
    <GaugeShell
      label="Water"
      tooltip="How hydrated you are."
      value={known ? `${Math.round(percent!)}%` : '-'}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <defs>
          <clipPath id={`${id}-drop`}>
            <path d={drop} />
          </clipPath>
        </defs>
        <path d={drop} fill={TRACK} />
        {known && (
          <path
            d={`M0 ${top} q6 -3 12 0 t12 0 t12 0 t12 0 V48 H0 z`}
            fill={color}
            opacity={0.85}
            clipPath={`url(#${id}-drop)`}
          />
        )}
        <path d={drop} fill="none" stroke={color} strokeWidth={1.8} />
      </svg>
    </GaugeShell>
  )
}

/** Heart rate: an ECG trace whose pulse runs at the current beats per minute. */
export function HeartGauge({ bpm }: { bpm?: number }) {
  const known = bpm != null && Number.isFinite(bpm) && bpm > 0
  const level: GaugeLevel = !known ? 'ok' : bpm! >= 170 ? 'crit' : bpm! >= 130 ? 'warn' : 'ok'
  const color = colorFor(known, level)
  const beat = known ? Math.max(0.3, Math.min(2, 60 / bpm!)) : 0
  const trace = 'M2 26h10l3-6 3 6h4l3-16 4 28 3-12h4l3-4 3 4h4'
  return (
    <GaugeShell
      label="Heart"
      tooltip="Your heart rate in beats per minute."
      value={known ? `${Math.round(bpm!)} bpm` : '-'}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <rect x="1" y="6" width="46" height="36" rx="4" fill="#020617" stroke={TRACK} />
        <path d="M1 18h46M1 30h46M13 6v36M25 6v36M37 6v36" stroke="#0f172a" strokeWidth={0.8} />
        <path d={trace} fill="none" stroke={known ? `${color}55` : EMPTY} strokeWidth={1.4} strokeLinejoin="round" />
        {known && (
          <path
            d={trace}
            pathLength={100}
            className="site-ecg-trace"
            style={{ animationDuration: `${beat}s`, stroke: color, color }}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
      </svg>
    </GaugeShell>
  )
}

/** Oxygen: a tank with ten cells. */
export function OxygenGauge({ percent, level }: PercentGaugeProps) {
  const known = percent != null && Number.isFinite(percent)
  const color = known ? (level === 'ok' ? '#22d3ee' : LEVEL_COLOR[level]) : EMPTY
  const lit = Math.round((clampPercent(percent) / 100) * 8)
  return (
    <GaugeShell
      label="Oxygen"
      tooltip="Your oxygen supply."
      value={known ? `${Math.round(percent!)}%` : '-'}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <rect x="20" y="2" width="8" height="5" rx="1" fill={color} opacity={0.8} />
        <rect x="14" y="7" width="20" height="39" rx="6" fill="#020617" stroke={color} strokeWidth={1.6} />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x="17.5" y={40.5 - i * 4.2} width="13" height="3" rx="0.8" fill={known && i < lit ? color : TRACK} />
        ))}
        <text x="24" y="15" textAnchor="middle" fontSize="5.5" fontWeight="700" fill={known ? '#e2e8f0' : '#64748b'}>
          O2
        </text>
      </svg>
    </GaugeShell>
  )
}

/** Body temperature: a thermometer on a cold to hot scale with the comfortable band marked. */
export function TemperatureGauge({ celsius, level, cold }: { celsius?: number; level: GaugeLevel; cold: boolean }) {
  const id = useId()
  const known = celsius != null && Number.isFinite(celsius)
  const color = !known ? EMPTY : level === 'ok' ? LEVEL_COLOR.ok : cold ? '#60a5fa' : LEVEL_COLOR[level]
  // 25 C at the bottom of the tube, 45 C at the top.
  const toY = (c: number) => 34 - ((Math.max(25, Math.min(45, c)) - 25) / 20) * 28
  const levelY = known ? toY(celsius!) : 34
  return (
    <GaugeShell
      label={known && cold && level !== 'ok' ? 'Cold' : 'Temp'}
      tooltip="Your body temperature. Comfortable is about 35 to 39 degrees."
      value={known ? `${celsius!.toFixed(1)} C` : '-'}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <defs>
          <linearGradient id={`${id}-scale`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="50%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        <rect x="31" y="6" width="3" height="28" rx="1.5" fill={`url(#${id}-scale)`} opacity={known ? 0.9 : 0.35} />
        <rect x="35" y={toY(39)} width="2" height={toY(35) - toY(39)} fill="#34d399" opacity={0.8} />
        <rect x="18" y="4" width="8" height="32" rx="4" fill="#020617" stroke={color} strokeWidth={1.6} />
        {known && <rect x="20.5" y={levelY} width="3" height={38 - levelY} rx="1.5" fill={color} />}
        <circle cx="22" cy="39" r="6" fill={color} opacity={known ? 0.95 : 0.4} />
        {known && <path d={`M27 ${levelY}h3`} stroke="#e2e8f0" strokeWidth={1.2} />}
      </svg>
    </GaugeShell>
  )
}

/** CrimeStat wreath colour, as in game: green 1, yellow 2, orange 3 and 4, red 5. */
export const CRIMESTAT_COLORS = ['#475569', '#22c55e', '#facc15', '#f97316', '#f97316', '#ef4444'] as const

const WREATH_LEAVES = (() => {
  const leaves: { x: number; y: number; rotate: number }[] = []
  // Left branch from the bottom up to the top; the right branch mirrors it.
  for (let i = 0; i < 7; i += 1) {
    const deg = 105 + i * 21
    const rad = (deg * Math.PI) / 180
    leaves.push({ x: 24 + Math.cos(rad) * 17, y: 25 + Math.sin(rad) * 17, rotate: deg - 30 })
  }
  return leaves
})()

/** CrimeStat as the game shows it: a laurel wreath with the level in bold in the middle. */
export function CrimeStatGauge({ level, armistice }: { level?: number; armistice?: boolean }) {
  const known = level != null && Number.isFinite(level)
  const cs = known ? Math.max(0, Math.min(5, Math.round(level!))) : 0
  const color = CRIMESTAT_COLORS[cs]
  const value = !known ? '-' : cs === 0 ? 'Clear' : `CS ${cs}`
  return (
    <SiteTooltip
      side="top"
      content={
        cs >= 3
          ? `CrimeStat ${cs}. Security attacks on sight and bounties are posted.`
          : cs > 0
            ? `CrimeStat ${cs}. You can pay the fine at a Fines and Citations terminal.`
            : 'Your CrimeStat. 0 means you are clean.'
      }
    >
      <figure className="flex flex-col items-center gap-1" aria-label={`CrimeStat ${value}`}>
        <div className="flex h-12 items-center gap-1.5">
          {armistice && (
            <svg viewBox="0 0 48 48" className="h-7 w-7" aria-label="Armistice zone">
              <rect x="20" y="10" width="8" height="26" rx="4" fill="none" stroke="#38bdf8" strokeWidth={2.4} />
              <path d="M20 18h8" stroke="#38bdf8" strokeWidth={2} />
              <path d="M10 40L38 8" stroke="#38bdf8" strokeWidth={3} strokeLinecap="round" />
            </svg>
          )}
          <svg
            viewBox="0 0 48 48"
            className="h-12 w-12"
            style={cs > 0 ? { filter: `drop-shadow(0 0 4px ${color}88)` } : undefined}
            aria-hidden
          >
            <path d="M19.6 41.4A17 17 0 0 1 13.3 11.8M28.4 41.4A17 17 0 0 0 34.7 11.8" fill="none" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
            <path d="M19 44l6-4M29 44l-6-4" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
            {WREATH_LEAVES.map((leaf, i) => (
              <g key={i}>
                <ellipse cx={leaf.x} cy={leaf.y} rx={2.1} ry={4.4} fill={color} transform={`rotate(${leaf.rotate} ${leaf.x} ${leaf.y})`} />
                <ellipse
                  cx={48 - leaf.x}
                  cy={leaf.y}
                  rx={2.1}
                  ry={4.4}
                  fill={color}
                  transform={`rotate(${-leaf.rotate} ${48 - leaf.x} ${leaf.y})`}
                />
              </g>
            ))}
            {known && (
              <text x="24" y="31" textAnchor="middle" fontSize="19" fontWeight="900" fill={cs > 0 ? color : '#64748b'}>
                {cs}
              </text>
            )}
          </svg>
        </div>
        <figcaption className="text-center leading-tight">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">CrimeStat</div>
          <div className="font-mono text-xs font-semibold" style={{ color: cs > 0 ? color : '#64748b' }}>
            {value}
          </div>
        </figcaption>
      </figure>
    </SiteTooltip>
  )
}
