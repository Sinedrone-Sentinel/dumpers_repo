import { useEffect, useState } from 'react'
import SiteTooltip from '../SiteTooltip'
import { setStatsBarPinned, statsBarPinned } from '../../lib/statsBarPin'
import { StatIcon } from './StatGauge'
import {
  AirGauge,
  CrimeStatGauge,
  FoodGauge,
  GravityGauge,
  IntoxGauge,
  HealthGauge,
  HeartGauge,
  OutsideTempGauge,
  OxygenGauge,
  PressureGauge,
  RadiationGauge,
  TemperatureGauge,
  WaterGauge,
} from './HudGauges'
import {
  fillLevel,
  formatAuec,
  fullnessPercent,
  locationLines,
  shownLife,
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
  const food = fullnessPercent(v?.hunger)
  const water = fullnessPercent(v?.thirst)
  const temp = temperatureLevel(v?.body_temp)
  const place = noSignal ? { above: '', place: '' } : locationLines(frame)
  const env = noSignal ? undefined : frame?.environment
  const auec = noSignal ? undefined : frame?.wallet?.auec
  const [pinned, setPinned] = useState(() => statsBarPinned())

  useEffect(() => {
    setStatsBarPinned(pinned)
  }, [pinned])

  return (
    <section className={`${siteHud.statsBar} relative`} aria-label="Your stats">
      <SiteTooltip side="top" content={pinned ? 'Unpin this bar. It stays on Command Tent only.' : 'Pin this bar to the bottom of every Core page.'}>
        <button
          type="button"
          className={`absolute left-2 top-2 site-btn-icon px-1 py-1 ${pinned ? 'text-orange-300' : 'text-slate-400'}`}
          aria-pressed={pinned}
          aria-label={pinned ? 'Unpin stats bar' : 'Pin stats bar'}
          onClick={() => setPinned((on) => !on)}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill={pinned ? 'currentColor' : 'none'} stroke="currentColor" aria-hidden>
            <path strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" d="M15 4l5 5-3 1-4 4v4l-2 2-2-2-5 5M9 9L4 4" />
          </svg>
        </button>
      </SiteTooltip>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pl-6">
        <CrimeStatGauge level={noSignal ? undefined : frame?.crimestat?.level} />

        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          <HealthGauge percent={v?.health} level={fillLevel(v?.health)} />
          <FoodGauge percent={food} level={fillLevel(food)} />
          <WaterGauge percent={water} level={fillLevel(water)} />
          <HeartGauge bpm={v?.heart_rate} life={noSignal ? undefined : shownLife(frame)} />
          <OxygenGauge percent={v?.oxygen} level={fillLevel(v?.oxygen)} />
          <TemperatureGauge celsius={v?.body_temp} level={temp.level} cold={temp.cold} />
          <GravityGauge g={v?.gravity} />
          <PressureGauge pressure={v?.pressure} />
          <OutsideTempGauge celsius={env?.external_temp} />
          <RadiationGauge rate={env?.radiation} />
          <AirGauge breathable={env?.breathable} />
          {v?.intoxication != null && v.intoxication > 0 && <IntoxGauge level={v.intoxication} />}
        </div>

        <SiteTooltip side="top" content="Where you are now: system, then planet or moon, then place.">
          <div className="min-w-[8rem] max-w-xs flex-1">
            <div className="truncate text-[11px] text-slate-400">{place.above || 'Location'}</div>
            <div className="truncate text-base font-semibold text-white">{place.place || '-'}</div>
          </div>
        </SiteTooltip>

        <SiteTooltip side="top" content="Your aUEC balance. Only you see it here unless you share your wallet.">
          <div className="min-w-[9rem] sm:text-right">
            <div className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-orange-300 sm:justify-end">
              <StatIcon name="coin" className="h-3.5 w-3.5" />
              Balance
            </div>
            <div className="font-mono text-xl font-semibold text-white">{formatAuec(auec)}</div>
          </div>
        </SiteTooltip>
      </div>
    </section>
  )
}
