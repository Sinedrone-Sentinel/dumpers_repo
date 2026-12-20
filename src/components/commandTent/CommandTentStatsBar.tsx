import SiteTooltip from '../SiteTooltip'
import { StatIcon } from './StatGauge'
import {
  CrimeStatGauge,
  FoodGauge,
  HealthGauge,
  HeartGauge,
  OxygenGauge,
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

  return (
    <section className={siteHud.statsBar} aria-label="Your stats">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <CrimeStatGauge level={noSignal ? undefined : frame?.crimestat?.level} />

        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          <HealthGauge percent={v?.health} level={fillLevel(v?.health)} />
          <FoodGauge percent={food} level={fillLevel(food)} />
          <WaterGauge percent={water} level={fillLevel(water)} />
          <HeartGauge bpm={v?.heart_rate} life={noSignal ? undefined : shownLife(frame)} />
          <OxygenGauge percent={v?.oxygen} level={fillLevel(v?.oxygen)} />
          <TemperatureGauge celsius={v?.body_temp} level={temp.level} cold={temp.cold} />
        </div>

        <SiteTooltip side="top" content="Gravity, pressure, intoxication, outside temperature, radiation and whether the air is breathable.">
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-300">
            {v?.gravity != null && <span>G {v.gravity.toFixed(2)}</span>}
            {v?.pressure != null && <span>Pressure {v.pressure.toFixed(2)}</span>}
            {v?.intoxication != null && v.intoxication > 0 && <span>Intox {v.intoxication}</span>}
            {env?.external_temp != null && <span>Outside {env.external_temp.toFixed(1)} C</span>}
            {env?.radiation != null && <span>Radiation {env.radiation}</span>}
            {env?.breathable != null && <span>{env.breathable ? 'Breathable' : 'No air'}</span>}
          </div>
        </SiteTooltip>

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
