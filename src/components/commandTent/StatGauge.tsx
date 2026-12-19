import React from 'react'
import SiteTooltip from '../SiteTooltip'
import { clampPercent, type GaugeLevel } from '../../lib/commandTent'

const ICONS: Record<string, string> = {
  heart:
    'M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z',
  food: 'M4 11h16a8 8 0 0 1-16 0ZM9 7c0-1 1-1.5 1-2.5M13 7c0-1 1-1.5 1-2.5',
  water: 'M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11Z',
  pulse: 'M3 12h4l2-6 4 12 2-6h6',
  oxygen: 'M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8',
  temp: 'M10 4a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0V4Z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v10M9.5 9.5c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.7c0 2.3-5 1.3-5 3.6 0 1.1 1 1.7 2.5 1.7s2.5-.5 2.5-1.5',
}

export type StatIconName = keyof typeof ICONS

export function StatIcon({ name, className = 'h-4 w-4' }: { name: StatIconName; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={ICONS[name]} />
    </svg>
  )
}

const LEVEL_TEXT: Record<GaugeLevel, string> = {
  ok: 'text-emerald-300',
  warn: 'text-amber-300',
  crit: 'text-red-400',
}

interface StatGaugeProps {
  label: string
  icon: StatIconName
  tooltip: string
  percent?: number
  level?: GaugeLevel
  valueText?: string
  compact?: boolean
}

/** One graphic stat: icon, a fill bar, and the value. Missing data shows an empty bar. */
export default function StatGauge({
  label,
  icon,
  tooltip,
  percent,
  level = 'ok',
  valueText,
  compact = false,
}: StatGaugeProps) {
  const known = percent != null && Number.isFinite(percent)
  return (
    <SiteTooltip side="top" content={tooltip}>
      <div className={compact ? 'min-w-[5.5rem]' : 'min-w-[7rem]'} aria-label={label}>
        <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wide text-slate-400">
          <span className={`flex items-center gap-1 ${known ? LEVEL_TEXT[level] : 'text-slate-500'}`}>
            <StatIcon name={icon} className="h-3.5 w-3.5" />
            {label}
          </span>
          <span className="font-mono text-slate-200">{valueText ?? (known ? `${Math.round(percent!)}%` : '-')}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div
            className="site-stat-fill"
            data-level={level}
            style={{ width: `${known ? clampPercent(percent) : 0}%` }}
          />
        </div>
      </div>
    </SiteTooltip>
  )
}
