import { useId, type ReactNode } from 'react'
import SiteTooltip from '../SiteTooltip'
import { clampPercent, heartReading, type GaugeLevel } from '../../lib/commandTent'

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

/** Graphic on top, value under it. The name is in the tooltip and aria label only. */
function GaugeShell({ label, tooltip, value, known, level = 'ok', children }: ShellProps) {
  return (
    <SiteTooltip side="top" content={tooltip}>
      <figure className="flex w-[3.75rem] flex-col items-center gap-1" aria-label={`${label} ${value}`}>
        <div className="h-12 w-12">{children}</div>
        <figcaption className="text-center font-mono text-xs leading-tight" style={{ color: known ? LEVEL_COLOR[level] : '#64748b' }}>
          {value}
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

const NOODLE_CUP = 'M8 17h32l-3.2 24.5a3 3 0 0 1-3 2.5H14.2a3 3 0 0 1-3-2.5z'

/** Food: a Big Benny's noodle cup that empties as you get hungry. */
export function FoodGauge({ percent, level }: PercentGaugeProps) {
  const id = useId()
  const known = percent != null && Number.isFinite(percent)
  const color = colorFor(known, level)
  const p = clampPercent(percent)
  const top = p <= 0 ? 44 : 41 - (p / 100) * 24
  return (
    <GaugeShell label="Food" tooltip="How well fed you are." value={known ? `${Math.round(percent!)}%` : '-'} known={known} level={level}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <defs>
          <clipPath id={`${id}-cup`}>
            <path d={NOODLE_CUP} />
          </clipPath>
        </defs>
        <path d="M30 2L22 18M36 4L25 18" stroke={known ? '#d6b98c' : EMPTY} strokeWidth={1.8} strokeLinecap="round" />
        <path d={NOODLE_CUP} fill={TRACK} />
        {known && (
          <g clipPath={`url(#${id}-cup)`}>
            <rect x="0" y={top} width="48" height={48 - top} fill={color} opacity={0.85} />
            <path
              d={`M8 ${top + 3}q3 -2.5 6 0t6 0t6 0t6 0t6 0t6 0M8 ${top + 7}q3 2.5 6 0t6 0t6 0t6 0t6 0t6 0`}
              fill="none"
              stroke="#fde68a"
              strokeWidth={1.3}
              opacity={0.9}
            />
          </g>
        )}
        <path d={NOODLE_CUP} fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
        <rect x="6" y="14.5" width="36" height="3.5" rx="1.5" fill="#020617" stroke={color} strokeWidth={1.6} />
        <circle cx="24" cy="29" r="5.6" fill={known ? '#b91c1c' : TRACK} stroke={known ? '#fde68a' : EMPTY} strokeWidth={1} />
        <text x="24" y="31.6" textAnchor="middle" fontSize="7" fontWeight="900" fontFamily="Arial Black, Arial, sans-serif" fill={known ? '#fde68a' : '#64748b'}>
          B
        </text>
        <path d="M12 11c0-2 2-2 2-4M17 11c0-2 2-2 2-4" fill="none" stroke={known ? '#94a3b8' : EMPTY} strokeWidth={1.3} strokeLinecap="round" />
      </svg>
    </GaugeShell>
  )
}

/**
 * Cruz Lux, traced from the bottle photo: ribbed cap, short neck, shoulders,
 * a waist that pinches in, then a wider lower body with a rounded base.
 */
const CRUZ_BOTTLE =
  'M20.9 2h6.2v3.1h-.2v3.5c0 1.3 4.5 2.1 4.7 7.2.1 2.3-.6 4-1.1 5.6-.4 1.2-.3 2.3.2 3.5.5 1.3.9 2.5.9 4.6v5.2c0 3.1-2.1 5-5.2 5h-4.8c-3.1 0-5.2-1.9-5.2-5v-5.2c0-2.1.4-3.3.9-4.6.5-1.2.6-2.3.2-3.5-.5-1.6-1.2-3.3-1.1-5.6.2-5.1 4.7-5.9 4.7-7.2V5.1h-.2z'

/** Water: a Cruz Lux bottle that fills and drains. */
export function WaterGauge({ percent, level }: PercentGaugeProps) {
  const id = useId()
  const known = percent != null && Number.isFinite(percent)
  const color = known ? (level === 'ok' ? '#38bdf8' : LEVEL_COLOR[level]) : EMPTY
  const top = 44.5 - (clampPercent(percent) / 100) * 35.5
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
          <clipPath id={`${id}-bottle`}>
            <path d={CRUZ_BOTTLE} />
          </clipPath>
        </defs>
        <path d={CRUZ_BOTTLE} fill={TRACK} />
        {known && (
          <g clipPath={`url(#${id}-bottle)`}>
            <rect className="site-gauge-move" x="0" y={top} width="48" height={48 - top} fill={color} opacity={0.9} />
          </g>
        )}
        <path d={CRUZ_BOTTLE} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
        <path d="M21.8 2.6v1.9M23 2.6v1.9M24.2 2.6v1.9M25.4 2.6v1.9M26.4 2.6v1.9" stroke="#020617" strokeWidth={0.45} opacity={0.45} />
      </svg>
    </GaugeShell>
  )
}

/** Heart rate: an ECG trace whose pulse runs at the current beats per minute. */
export function HeartGauge({ bpm, life }: { bpm?: number; life?: string }) {
  const reading = heartReading(bpm, life)
  const known = reading.trace !== 'unknown'
  const level = reading.level
  const color = colorFor(known, level)
  const beat = reading.beatSeconds
  const trace =
    reading.trace === 'flat'
      ? 'M2 26h44'
      : reading.trace === 'weak'
        ? 'M2 26h14l3-2 3 2h4l2-5 2 8 2-3h14'
        : 'M2 26h10l3-6 3 6h4l3-16 4 28 3-12h4l3-4 3 4h4'
  return (
    <GaugeShell
      label="Heart"
      tooltip="Your heart rate in beats per minute. Weak while downed, 0 when dead."
      value={reading.label}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <rect x="1" y="6" width="46" height="36" rx="4" fill="#020617" stroke={TRACK} />
        <path d="M1 18h46M1 30h46M13 6v36M25 6v36M37 6v36" stroke="#0f172a" strokeWidth={0.8} />
        <path
          d={trace}
          fill="none"
          stroke={!known ? EMPTY : reading.trace === 'flat' ? color : `${color}55`}
          strokeWidth={reading.trace === 'flat' ? 2 : 1.4}
          strokeLinejoin="round"
        />
        {known && beat > 0 && (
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

const O2_TANK = 'M9 12h14v30a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z'
const O2_TANK_R = 'M25 12h14v30a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z'

/** Oxygen: two tanks with a solid fill, like the water bottle. */
export function OxygenGauge({ percent, level }: PercentGaugeProps) {
  const id = useId()
  const known = percent != null && Number.isFinite(percent)
  const color = known ? (level === 'ok' ? '#22d3ee' : LEVEL_COLOR[level]) : EMPTY
  const top = 44 - (clampPercent(percent) / 100) * 30
  return (
    <GaugeShell
      label="Oxygen"
      tooltip="Your oxygen supply."
      value={known ? `${Math.round(percent!)}%` : '-'}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <defs>
          <clipPath id={`${id}-o2`}>
            <path d={O2_TANK} />
            <path d={O2_TANK_R} />
          </clipPath>
        </defs>
        <rect x="13" y="6" width="6" height="6" rx="1" fill={color} />
        <rect x="29" y="6" width="6" height="6" rx="1" fill={color} />
        <path d={O2_TANK} fill={TRACK} />
        <path d={O2_TANK_R} fill={TRACK} />
        {known && (
          <g clipPath={`url(#${id}-o2)`}>
            <rect className="site-gauge-move" x="0" y={top} width="48" height={48 - top} fill={color} opacity={0.9} />
          </g>
        )}
        <path d={O2_TANK} fill="none" stroke={color} strokeWidth={1.6} />
        <path d={O2_TANK_R} fill="none" stroke={color} strokeWidth={1.6} />
        <path d="M23 22h2" stroke={color} strokeWidth={1.6} />
      </svg>
    </GaugeShell>
  )
}

const BODY =
  'M20 4a5 5 0 1 1 0 10a5 5 0 0 1 0-10zM12 16h16l2 8-3 1v16h-4V28h-6v13h-4V25l-3-1z'

/** Body shading follows the reading: blue when cold, green when comfortable, red when hot. */
function bodyShade(celsius: number): string {
  const stops = [
    { at: 32, rgb: [96, 165, 250] },
    { at: 36.5, rgb: [52, 211, 153] },
    { at: 39, rgb: [251, 191, 36] },
    { at: 41, rgb: [239, 68, 68] },
  ]
  if (celsius <= stops[0].at) return `rgb(${stops[0].rgb.join(',')})`
  for (let i = 1; i < stops.length; i += 1) {
    if (celsius > stops[i].at) continue
    const from = stops[i - 1]
    const to = stops[i]
    const t = (celsius - from.at) / (to.at - from.at)
    const rgb = from.rgb.map((v, n) => Math.round(v + (to.rgb[n] - v) * t))
    return `rgb(${rgb.join(',')})`
  }
  return `rgb(${stops[stops.length - 1].rgb.join(',')})`
}

/** Body temperature: a body whose shading follows the reading, with a small scale beside it. */
export function TemperatureGauge({ celsius, level, cold }: { celsius?: number; level: GaugeLevel; cold: boolean }) {
  const id = useId()
  const known = celsius != null && Number.isFinite(celsius)
  const shade = known ? bodyShade(celsius!) : EMPTY
  const fill = known ? Math.max(0, Math.min(1, (celsius! - 25) / 20)) : 0
  const top = 44 - fill * 36
  const toY = (c: number) => 40 - ((Math.max(25, Math.min(45, c)) - 25) / 20) * 32
  const markY = known ? toY(celsius!) : 40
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
          <clipPath id={`${id}-body`}>
            <path d={BODY} />
          </clipPath>
          <linearGradient id={`${id}-scale`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="45%" stopColor="#34d399" />
            <stop offset="75%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        <path d={BODY} fill={TRACK} />
        {known && (
          <g clipPath={`url(#${id}-body)`}>
            <rect className="site-gauge-move" x="0" y={top} width="40" height={48 - top} fill={shade} opacity={0.92} />
          </g>
        )}
        <path d={BODY} fill="none" stroke={shade} strokeWidth={1.5} strokeLinejoin="round" />
        <rect x="40" y="8" width="4" height="32" rx="2" fill={`url(#${id}-scale)`} opacity={known ? 0.95 : 0.35} />
        <rect x="40" y={toY(39)} width="4" height={toY(35) - toY(39)} fill="#34d399" opacity={0.35} />
        {known && <path className="site-gauge-move" d={`M38 ${markY}h8`} stroke="#f8fafc" strokeWidth={1.4} />}
      </svg>
    </GaugeShell>
  )
}

function Dial({ value, min, max, color }: { value: number; min: number; max: number; color: string }) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)))
  const angle = -120 + t * 240
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
      <path d="M10 34a16 16 0 1 1 28 0" fill="none" stroke={TRACK} strokeWidth={3} strokeLinecap="round" />
      <g className="site-gauge-move" style={{ transform: `rotate(${angle}deg)`, transformOrigin: '24px 26px' }}>
        <path d="M24 26V12" stroke={color} strokeWidth={2} strokeLinecap="round" />
      </g>
      <circle cx="24" cy="26" r="2.4" fill={color} />
    </svg>
  )
}

/** Gravity: a needle from 0 to 3 G. */
export function GravityGauge({ g }: { g?: number }) {
  const known = g != null && Number.isFinite(g)
  const level: GaugeLevel = !known ? 'ok' : g! >= 6 ? 'crit' : g! >= 3 ? 'warn' : 'ok'
  const color = colorFor(known, level)
  return (
    <GaugeShell label="Gravity" tooltip="Gravity where you are, in G." value={known ? `${g!.toFixed(2)} G` : '-'} known={known} level={level}>
      <Dial value={known ? g! : 0} min={0} max={3} color={color} />
    </GaugeShell>
  )
}

/** Pressure: a needle. About 1 is normal air. */
export function PressureGauge({ pressure }: { pressure?: number }) {
  const known = pressure != null && Number.isFinite(pressure)
  const level: GaugeLevel = !known ? 'ok' : pressure! < 0.3 ? 'crit' : pressure! < 0.7 ? 'warn' : 'ok'
  const color = colorFor(known, level)
  return (
    <GaugeShell label="Pressure" tooltip="Air pressure where you are. About 1 is normal." value={known ? pressure!.toFixed(2) : '-'} known={known} level={level}>
      <Dial value={known ? pressure! : 0} min={0} max={1.5} color={color} />
    </GaugeShell>
  )
}

/** Outside temperature: the thermometer that used to show body temperature. */
export function OutsideTempGauge({ celsius }: { celsius?: number }) {
  const id = useId()
  const known = celsius != null && Number.isFinite(celsius)
  const level: GaugeLevel = !known ? 'ok' : celsius! <= -20 || celsius! >= 45 ? 'crit' : celsius! <= 0 || celsius! >= 35 ? 'warn' : 'ok'
  const cold = known && celsius! < 10
  const color = !known ? EMPTY : level === 'ok' ? LEVEL_COLOR.ok : cold ? '#60a5fa' : LEVEL_COLOR[level]
  const toY = (c: number) => 34 - ((Math.max(-50, Math.min(50, c)) + 50) / 100) * 28
  const levelY = known ? toY(celsius!) : 34
  return (
    <GaugeShell label="Outside" tooltip="Temperature outside your suit." value={known ? `${celsius!.toFixed(1)} C` : '-'} known={known} level={level}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <defs>
          <linearGradient id={`${id}-out`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="50%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        <rect x="31" y="6" width="3" height="28" rx="1.5" fill={`url(#${id}-out)`} opacity={known ? 0.9 : 0.35} />
        <rect x="18" y="4" width="8" height="32" rx="4" fill="#020617" stroke={color} strokeWidth={1.6} />
        {known && <rect className="site-gauge-move" x="20.5" y={levelY} width="3" height={38 - levelY} rx="1.5" fill={color} />}
        <circle cx="22" cy="39" r="6" fill={color} opacity={known ? 0.95 : 0.4} />
        {known && <path d={`M27 ${levelY}h3`} stroke="#e2e8f0" strokeWidth={1.2} />}
      </svg>
    </GaugeShell>
  )
}

/** Radiation: the trefoil inside a circle, filling from the center outward. */
export function RadiationGauge({ rate }: { rate?: number }) {
  const id = useId()
  const known = rate != null && Number.isFinite(rate)
  const level: GaugeLevel = !known || rate! <= 0 ? 'ok' : rate! >= 10 ? 'crit' : 'warn'
  const color = !known ? EMPTY : rate! <= 0 ? LEVEL_COLOR.ok : LEVEL_COLOR[level]
  const radius = !known || rate! <= 0 ? 0 : Math.min(16, 3 + rate! * 1.2)
  return (
    <GaugeShell label="Radiation" tooltip="Radiation around you. 0 means none." value={known ? `${rate}` : '-'} known={known} level={level}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <defs>
          <clipPath id={`${id}-rad`}>
            <circle cx="24" cy="24" r="16" />
          </clipPath>
        </defs>
        <circle cx="24" cy="24" r="17" fill="#020617" stroke={color} strokeWidth={1.8} />
        {known && radius > 0 && (
          <circle cx="24" cy="24" r={radius} fill={color} opacity={0.85} clipPath={`url(#${id}-rad)`} style={{ transition: 'r 0.45s ease' }} />
        )}
        <circle cx="24" cy="24" r="3.2" fill={known ? '#fef08a' : EMPTY} />
        {[0, 120, 240].map((deg) => (
          <path
            key={deg}
            d="M24 24 L18.5 12.5 A13 13 0 0 1 29.5 12.5 Z"
            fill={known ? '#fef08a' : EMPTY}
            transform={`rotate(${deg} 24 24)`}
            opacity={0.95}
          />
        ))}
      </svg>
    </GaugeShell>
  )
}

/** Breathable: a face in shades. Not breathable: a space helmet. */
export function AirGauge({ breathable }: { breathable?: boolean }) {
  const known = breathable != null
  const level: GaugeLevel = breathable === false ? 'crit' : 'ok'
  const color = !known ? EMPTY : breathable ? '#4ade80' : '#f87171'
  const shade = !known ? EMPTY : breathable ? '#166534' : '#7f1d1d'
  return (
    <GaugeShell
      label="Air"
      tooltip="Whether the air around you is breathable."
      value={!known ? '-' : breathable ? 'Air' : 'No air'}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        {breathable !== false ? (
          <>
            <path
              d="M24 6c7 0 11 5 11 12 0 6-2 10-5 13-2 2-4 3-6 3s-4-1-6-3c-3-3-5-7-5-13 0-7 4-12 11-12z"
              fill={shade}
              stroke={color}
              strokeWidth={1.6}
            />
            <path d="M14 20h8.5l1.5 2h0l1.5-2H34v5.5c0 1.5-1.2 2.5-2.8 2.5h-3.4c-1.4 0-2.3-.8-2.8-2-.5 1.2-1.4 2-2.8 2h-3.4C17.2 28 16 27 16 25.5z" fill="#020617" stroke={color} strokeWidth={1.1} />
            <path d="M14 21.5h-3M34 21.5h3" stroke={color} strokeWidth={1.2} strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="24" cy="20.5" r="15.2" fill={shade} stroke={color} strokeWidth={1.6} />
            <circle cx="8.6" cy="21.5" r="2.3" fill={shade} stroke={color} strokeWidth={1.2} />
            <circle cx="39.4" cy="21.5" r="2.3" fill={shade} stroke={color} strokeWidth={1.2} />
            <path
              d="M13.2 19.2c0-4.4 4.8-7.2 10.8-7.2s10.8 2.8 10.8 7.2v5.4c0 3.4-4.4 5.6-10.8 5.6s-10.8-2.2-10.8-5.6z"
              fill="#020617"
              stroke={color}
              strokeWidth={1.2}
            />
            <path d="M16.2 17.6c2.4-1.8 5.2-2.6 7.8-2.6" fill="none" stroke={color} strokeWidth={1} strokeLinecap="round" opacity={0.55} />
            <path d="M16 35.2h16a2.8 2.8 0 0 1 0 5.6H16a2.8 2.8 0 0 1 0-5.6z" fill={shade} stroke={color} strokeWidth={1.4} />
          </>
        )}
      </svg>
    </GaugeShell>
  )
}

/** Intoxication: a small bottle that fills with the level. Shown only while above 0. */
export function IntoxGauge({ level }: { level: number }) {
  const tone: GaugeLevel = level >= 3 ? 'crit' : level >= 2 ? 'warn' : 'ok'
  const color = LEVEL_COLOR[tone]
  const fill = Math.max(0.15, Math.min(1, level / 4))
  const top = 34 - fill * 18
  return (
    <GaugeShell label="Intox" tooltip="How intoxicated you are." value={`${level}`} known level={tone}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <path d="M20 6h8v8l4 6v16a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4V20l4-6z" fill="#020617" stroke={color} strokeWidth={1.6} />
        <rect className="site-gauge-move" x="17.5" y={top} width="13" height={38 - top} rx="2" fill={color} opacity={0.85} />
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
export function CrimeStatGauge({ level, compact = false }: { level?: number; compact?: boolean }) {
  const known = level != null && Number.isFinite(level)
  const cs = known ? Math.max(0, Math.min(5, Math.round(level!))) : 0
  const color = CRIMESTAT_COLORS[cs]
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
      <figure aria-label={known ? `CrimeStat ${cs}` : 'CrimeStat unknown'}>
        <svg
          viewBox="0 0 48 48"
          className={compact ? 'h-8 w-8' : 'h-14 w-14'}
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
      </figure>
    </SiteTooltip>
  )
}
