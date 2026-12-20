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
      <figure className="flex w-[4.5rem] flex-col items-center gap-1" aria-label={`${label} ${value}`}>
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

/** Outside temperature: a thermometer from -50 C to 50 C. */
export function OutsideTempGauge({ celsius }: { celsius?: number }) {
  const known = celsius != null && Number.isFinite(celsius)
  const level: GaugeLevel = !known ? 'ok' : celsius! <= -20 || celsius! >= 45 ? 'crit' : celsius! <= 0 || celsius! >= 35 ? 'warn' : 'ok'
  const cold = known && celsius! < 10
  const color = !known ? EMPTY : level === 'ok' ? '#38bdf8' : cold ? '#60a5fa' : LEVEL_COLOR[level]
  const fill = known ? Math.max(0, Math.min(1, (celsius! + 50) / 100)) : 0
  const top = 36 - fill * 26
  return (
    <GaugeShell label="Outside" tooltip="Temperature outside your suit." value={known ? `${celsius!.toFixed(1)} C` : '-'} known={known} level={level}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <rect x="20" y="4" width="8" height="30" rx="4" fill="#020617" stroke={color} strokeWidth={1.6} />
        {known && <rect className="site-gauge-move" x="22.5" y={top} width="3" height={38 - top} rx="1.5" fill={color} />}
        <circle cx="24" cy="39" r="5.5" fill={color} opacity={known ? 0.95 : 0.4} />
      </svg>
    </GaugeShell>
  )
}

/** Radiation: three arcs that light up as the rate rises. */
export function RadiationGauge({ rate }: { rate?: number }) {
  const known = rate != null && Number.isFinite(rate)
  const level: GaugeLevel = !known || rate! <= 0 ? 'ok' : rate! >= 10 ? 'crit' : 'warn'
  const color = !known ? EMPTY : rate! <= 0 ? LEVEL_COLOR.ok : LEVEL_COLOR[level]
  const lit = !known ? 0 : rate! <= 0 ? 0 : rate! < 5 ? 1 : rate! < 10 ? 2 : 3
  return (
    <GaugeShell label="Radiation" tooltip="Radiation around you. 0 means none." value={known ? `${rate}` : '-'} known={known} level={level}>
      <svg viewBox="0 0 48 48" className={`h-full w-full ${lit >= 3 ? 'site-gauge-pulse' : ''}`} aria-hidden>
        <circle cx="24" cy="26" r="3" fill={color} />
        {[8, 13, 18].map((r, i) => (
          <path
            key={r}
            className="site-gauge-move"
            d={`M${24 - r} 26a${r} ${r} 0 0 1 ${r * 2} 0`}
            fill="none"
            stroke={i < lit ? color : TRACK}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        ))}
      </svg>
    </GaugeShell>
  )
}

/** Breathable air: lungs that breathe while the air is safe, and turn red when it is not. */
export function AirGauge({ breathable }: { breathable?: boolean }) {
  const known = breathable != null
  const level: GaugeLevel = breathable === false ? 'crit' : 'ok'
  const color = !known ? EMPTY : breathable ? '#22d3ee' : LEVEL_COLOR.crit
  return (
    <GaugeShell
      label="Air"
      tooltip="Whether the air around you is breathable."
      value={!known ? '-' : breathable ? 'Air' : 'No air'}
      known={known}
      level={level}
    >
      <svg viewBox="0 0 48 48" className={`h-full w-full ${breathable ? 'site-gauge-breathe' : ''}`} aria-hidden>
        <path
          d="M24 8v12M24 20c-6 0-10 4-10 10v6c0 2 2 3 4 2l6-4 6 4c2 1 4 0 4-2v-6c0-6-4-10-10-10z"
          fill="none"
          stroke={color}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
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
export function CrimeStatGauge({ level }: { level?: number }) {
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
          className="h-14 w-14"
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
