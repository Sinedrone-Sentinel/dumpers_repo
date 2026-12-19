import React from 'react'
import SiteTooltip from '../SiteTooltip'
import StatGauge, { StatIcon } from './StatGauge'
import {
  fillLevel,
  formatAuec,
  fullnessPercent,
  locationLabel,
  temperatureLevel,
  type CommandTentFrame,
  type SignalState,
} from '../../lib/commandTent'
import { siteHud } from '../../lib/siteTheme'

interface CommandTentStatsBarProps {
  /** The viewer's own full frame, never a filtered one. */
  frame: CommandTentFrame | null
  signal: SignalState
}

/** Bottom bar of the viewer's own page. Teammates never see it. */
export default function CommandTentStatsBar({ frame, signal }: CommandTentStatsBarProps) {
  const noSignal = signal === 'offline'
  const v = noSignal ? undefined : frame?.vitals
  const health = v?.health
  const oxygen = v?.oxygen
  const food = fullnessPercent(v?.hunger)
  const water = fullnessPercent(v?.thirst)
  const temp = temperatureLevel(v?.body_temp)
  const place = noSignal ? '' : locationLabel(frame)
  const crime = noSignal ? undefined : frame?.crimestat?.level
  const auec = noSignal ? undefined : frame?.wallet?.auec

  return (
    <section className={siteHud.statsBar} aria-label="Your stats">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3">
        <SiteTooltip side="top" content="Your aUEC balance. Only you see it here unless you share your wallet.">
          <div className="min-w-[8rem]">
            <div className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-orange-300">
              <StatIcon name="coin" className="h-3.5 w-3.5" />
              Balance
            </div>
            <div className="font-mono text-lg font-semibold text-white">{formatAuec(auec)}</div>
          </div>
        </SiteTooltip>

        <StatGauge
          label="Health"
          icon="heart"
          tooltip="Your health."
          percent={health}
          level={fillLevel(health)}
        />
        <StatGauge
          label="Food"
          icon="food"
          tooltip="How well fed you are."
          percent={food}
          level={fillLevel(food)}
        />
        <StatGauge
          label="Water"
          icon="water"
          tooltip="How hydrated you are."
          percent={water}
          level={fillLevel(water)}
        />
        <StatGauge
          label="Heart"
          icon="pulse"
          tooltip="Your heart rate in beats per minute."
          percent={v?.heart_rate != null ? Math.min(100, (v.heart_rate / 200) * 100) : undefined}
          level={v?.heart_rate != null && v.heart_rate > 150 ? 'warn' : 'ok'}
          valueText={v?.heart_rate != null ? `${Math.round(v.heart_rate)} bpm` : undefined}
          compact
        />
        <StatGauge
          label="Oxygen"
          icon="oxygen"
          tooltip="Your oxygen supply."
          percent={oxygen}
          level={fillLevel(oxygen)}
        />
        <StatGauge
          label={temp.cold ? 'Cold' : 'Temp'}
          icon="temp"
          tooltip="Your body temperature. Comfortable is about 35 to 39 degrees."
          percent={v?.body_temp != null ? Math.min(100, Math.max(0, ((v.body_temp - 25) / 20) * 100)) : undefined}
          level={temp.level}
          valueText={v?.body_temp != null ? `${v.body_temp.toFixed(1)} C` : undefined}
          compact
        />

        <SiteTooltip side="top" content="Where you are now: system, then planet or moon, then place.">
          <div className="min-w-[10rem] flex-1">
            <div className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-400">
              <StatIcon name="pin" className="h-3.5 w-3.5" />
              Location
            </div>
            <div className="truncate text-sm text-slate-100">{place || '-'}</div>
          </div>
        </SiteTooltip>

        <SiteTooltip side="top" content="Your CrimeStat level. Zero means you are clean.">
          <div className="min-w-[5rem]">
            <div className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-400">
              <StatIcon name="star" className="h-3.5 w-3.5" />
              CrimeStat
            </div>
            <div className="flex gap-0.5" aria-label={crime != null ? `CrimeStat ${crime}` : 'CrimeStat unknown'}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-2.5 w-2.5 rounded-sm ${
                    crime != null && n <= crime ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]' : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
          </div>
        </SiteTooltip>
      </div>
    </section>
  )
}
