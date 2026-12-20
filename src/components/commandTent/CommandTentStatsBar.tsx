import SiteTooltip from '../SiteTooltip'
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
