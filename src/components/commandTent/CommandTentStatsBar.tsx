import { useEffect, useState } from 'react'
import SiteTooltip from '../SiteTooltip'
import { setStatsBarPinned, statsBarPinned } from '../../lib/statsBarPin'
import { setMySquadOpen } from '../../lib/mySquad'
import { useMySquad } from '../../hooks/useMySquad'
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
  /** Quantum travel timer for the top location line. Empty hides it. */
  qtEta?: string
}

/** Loose push pin, tilted, when the bar is not pinned. */
function UnpinnedPushPin() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <g transform="rotate(-42 12 12)" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.2 3.2h7.6v4.2l2.2 2.1H6l2.2-2.1V3.2z" />
        <path d="M12 9.5v8.2" />
        <path d="M10.4 17.2 12 21.2l1.6-4" />
      </g>
    </svg>
  )
}

/** Push pin driven straight in when the bar is pinned. */
function PinnedPushPin() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8.2 2.4h7.6v4.4l2.3 2.2H6l2.2-2.2V2.4z" />
      <path d="M11.15 9.2h1.7v8.1L12 21.4l-.85-4.1V9.2z" />
    </svg>
  )
}

/** Bottom bar of the viewer's own page. Teammates never see it. */
export default function CommandTentStatsBar({ frame, signal, qtEta = '' }: CommandTentStatsBarProps) {
  const noSignal = signal === 'offline'
  const v = noSignal ? undefined : frame?.vitals
  const food = fullnessPercent(v?.hunger)
  const water = fullnessPercent(v?.thirst)
  const temp = temperatureLevel(v?.body_temp)
  const place = noSignal ? { above: '', place: '' } : locationLines(frame)
  const env = noSignal ? undefined : frame?.environment
  const auec = noSignal ? undefined : frame?.wallet?.auec
  const [pinned, setPinned] = useState(() => statsBarPinned())
  const squad = useMySquad()

  useEffect(() => {
    setStatsBarPinned(pinned)
  }, [pinned])

  return (
    <section className={`${siteHud.statsBar} relative`} aria-label="Your stats">
      <div className="absolute left-1 top-1 z-10">
        <SiteTooltip
          side="top"
          content={pinned ? 'Unpin this bar. It stays on Command Tent only.' : 'Pin this bar to the bottom of every Core page.'}
        >
          <button
            type="button"
            className={`block p-0.5 leading-none ${pinned ? 'text-orange-300' : 'text-slate-400 hover:text-slate-200'}`}
            aria-pressed={pinned}
            aria-label={pinned ? 'Unpin stats bar' : 'Pin stats bar'}
            onClick={() => setPinned((on) => !on)}
          >
            {pinned ? <PinnedPushPin /> : <UnpinnedPushPin />}
          </button>
        </SiteTooltip>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pl-5">
        {frame?.crimestat?.level != null && <CrimeStatGauge level={noSignal ? undefined : frame.crimestat.level} />}

        <div className="flex flex-wrap items-end gap-x-1.5 gap-y-1">
          {v?.health != null && <HealthGauge percent={v.health} level={fillLevel(v.health)} />}
          {food != null && <FoodGauge percent={food} level={fillLevel(food)} />}
          {water != null && <WaterGauge percent={water} level={fillLevel(water)} />}
          {v?.heart_rate != null && <HeartGauge bpm={v.heart_rate} life={noSignal ? undefined : shownLife(frame)} />}
          {v?.oxygen != null && <OxygenGauge percent={v.oxygen} level={fillLevel(v.oxygen)} />}
          {v?.body_temp != null && <TemperatureGauge celsius={v.body_temp} level={temp.level} cold={temp.cold} />}
          {v?.gravity != null && <GravityGauge g={v.gravity} />}
          {v?.pressure != null && <PressureGauge pressure={v.pressure} />}
          {env?.external_temp != null && <OutsideTempGauge celsius={env.external_temp} />}
          {env?.radiation != null && <RadiationGauge rate={env.radiation} />}
          {env?.breathable != null && <AirGauge breathable={env.breathable} />}
          {v?.intoxication != null && v.intoxication > 0 && <IntoxGauge level={v.intoxication} />}
        </div>

        {(place.above || place.place) && (
          <SiteTooltip side="top" content="Where you are now: system, then planet or moon, then place.">
            <div className="min-w-[8rem] max-w-xs flex-1">
              <div className="flex items-baseline justify-between gap-2 text-[11px] text-slate-400">
                <span className="min-w-0 truncate">{place.above || 'Location'}</span>
                {qtEta ? <span className="shrink-0 font-mono text-slate-200">{qtEta}</span> : null}
              </div>
              <div className="truncate text-base font-semibold text-white">{place.place || '-'}</div>
            </div>
          </SiteTooltip>
        )}
        {!place.above && !place.place && qtEta ? (
          <span className="font-mono text-sm text-slate-200">{qtEta}</span>
        ) : null}

        {auec != null && (
          <SiteTooltip side="top" content="Your aUEC balance. Only you see it here unless you share your wallet.">
            <div className="min-w-[9rem] sm:text-right">
              <div className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-orange-300 sm:justify-end">
                <StatIcon name="coin" className="h-3.5 w-3.5" />
                Balance
              </div>
              <div className="font-mono text-xl font-semibold text-white">{formatAuec(auec)}</div>
            </div>
          </SiteTooltip>
        )}

        <SiteTooltip side="top" content={squad.open ? 'Hide My Squad.' : 'Show My Squad.'}>
          <button
            type="button"
            className="flex min-w-[4.5rem] flex-col items-center text-slate-300 hover:text-white"
            aria-pressed={squad.open}
            aria-label={squad.open ? 'Hide My Squad' : 'Show My Squad'}
            onClick={() => {
              if (squad.userId) setMySquadOpen(squad.userId, !squad.open)
            }}
          >
            <span className="text-lg leading-none" aria-hidden>
              {squad.open ? '︾' : '︽'}
            </span>
            <span className="text-[11px] uppercase tracking-wide">My Squad</span>
          </button>
        </SiteTooltip>
      </div>
    </section>
  )
}
