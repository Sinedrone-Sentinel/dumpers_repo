import React, { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import FeaturePageLayout from '../components/layout/FeaturePageLayout'
import DropoffGlyph from '../components/missions/DropoffGlyph'
import DropoffRouteModals from '../components/missions/DropoffRouteModals'
import SupplyRouteModal from '../components/missions/SupplyRouteModal'
import { DUMPER_APPS_DISPLAY_NAME } from '../config/bpDumper'
import { useLiveMissionTracker } from '../hooks/useLiveMissionTracker'
import {
  collectRoutedDropoffs,
  DROPOFF_KIND_LABEL,
  groupDropoffStops,
  isDropoffKind,
  type DropoffKind,
  type MissionDropoff,
} from '../lib/missionDropoff'
import SiteTooltip from '../components/SiteTooltip'
import { routedSupplyMissions } from '../lib/supplyRoute'

export default function TargetsLiveRoute() {
  const { loading, refreshing, error, isConnected, statusBar, hideMissionLists, missions, remaining, activeMissions, refresh } =
    useLiveMissionTracker()
  const [routeOpen, setRouteOpen] = useState(false)
  const dropoffs = useMemo(() => {
    if (hideMissionLists) return []
    const rows = activeMissions.flatMap((mission) => {
      const dropoff = mission.dropoff
      if (!dropoff || !isDropoffKind(dropoff.kind)) return []
      return [{ missionGuid: mission.mission_guid, dropoff: dropoff as MissionDropoff }]
    })
    return groupDropoffStops(collectRoutedDropoffs(rows))
  }, [activeMissions, hideMissionLists])
  const dropoffCount = dropoffs.reduce((sum, stop) => sum + stop.items.length, 0)
  const kinds = [...new Set(dropoffs.flatMap((stop) => stop.items.map((item) => item.kind)))] as DropoffKind[]
  const supplyMissions = useMemo(() => {
    if (hideMissionLists) return null
    const titles = new Map(missions.map((mission) => [mission.missionGuid, mission.title]))
    return routedSupplyMissions(activeMissions.map((mission) => ({
      missionGuid: mission.mission_guid,
      title: titles.get(mission.mission_guid) || mission.debug_name,
      dropoff: (mission.dropoff ?? null) as MissionDropoff | null,
    })))
  }, [activeMissions, missions, hideMissionLists])

  return (
    <FeaturePageLayout
      title="Live Mission Tracker"
      subtitle="Active in-game missions and pool blueprints still to acquire"
      actions={
        <div className="flex items-center gap-2">
          {isConnected && (
            <SiteTooltip content="Re-pull active missions and blueprints from the server"><button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="site-btn-secondary px-3 py-1.5 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {refreshing ? 'Syncing…' : 'ReSync'}
            </button></SiteTooltip>
          )}
          <Link
            to="/targets"
            className="site-btn-secondary px-3 py-1.5 text-sm"
          >
            Mission Tracker
          </Link>
        </div>
      }
    >
      {error && (
        <div className="mb-4 site-banner-error">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading live tracker…</p>
      ) : isConnected ? (
        <>
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${statusBar.barClass}`}
              role="status"
              aria-live="polite"
            >
              <span
                className={`mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full ${statusBar.dotClass}`}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-medium leading-snug ${statusBar.textClass}`}>
                  {statusBar.message}
                </p>
                {statusBar.subMessage && (
                  <p className={`mt-1 text-xs leading-relaxed opacity-90 ${statusBar.textClass}`}>
                    {statusBar.subMessage}
                  </p>
                )}
              </div>
            </div>
            {dropoffCount >= 2 ? (
              <div className="flex items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3" role="status">
                <span className="flex shrink-0 items-center gap-1 text-amber-200">
                  {kinds.map((kind) => (
                    <SiteTooltip key={kind} content={DROPOFF_KIND_LABEL[kind]}>
                      <DropoffGlyph kind={kind} />
                    </SiteTooltip>
                  ))}
                </span>
                <p className="min-w-0 flex-1 text-sm font-medium text-amber-100">
                  {dropoffCount} drop-offs
                </p>
                <button type="button" className="site-btn-primary shrink-0 px-3 py-1.5 text-sm" onClick={() => setRouteOpen(true)}>
                  Route
                </button>
              </div>
            ) : (
              <div />
            )}
          </div>
          {routeOpen && supplyMissions && (
            <SupplyRouteModal missions={supplyMissions} onClose={() => setRouteOpen(false)} />
          )}
          {routeOpen && !supplyMissions && dropoffCount >= 2 && (
            <DropoffRouteModals stops={dropoffs} onClose={() => setRouteOpen(false)} />
          )}

          {hideMissionLists ? (
            <div className="site-empty px-6 py-12">
              <p className="text-sm text-slate-500">
                Mission and blueprint lists are hidden until you are back in the Persistent Universe.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[320px]">
              <section className="site-section flex flex-col">
                <header className="site-section-header px-4 py-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Active missions ({missions.length})
                  </h2>
                </header>
                <ul className="flex-1 divide-y divide-slate-800/80 overflow-y-auto max-h-[480px]">
                  {missions.length === 0 ? (
                    <li className="px-4 py-8 text-sm text-slate-500 text-center">
                      Accept a blueprint mission in-game to see it here.
                    </li>
                  ) : (
                    missions.map((mission) => (
                      <li
                        key={mission.missionGuid}
                        className={`px-4 py-3 text-sm ${
                          mission.hasZeroRemaining ? 'text-red-400' : 'text-slate-200'
                        }`}
                      >
                        <p
                          className={`font-medium leading-snug ${
                            mission.isLawful == null ? 'text-slate-200' : mission.isLawful ? 'text-green-300' : 'text-red-400'
                          } ${mission.hasZeroRemaining ? '!text-red-400' : ''}`}
                        >
                          {mission.displayLabel}
                        </p>
                        {mission.rewards.length > 0 && (
                          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-medium tabular-nums">
                            {mission.rewards.map((reward) => (
                              <SiteTooltip content={reward.title}><span
                                key={reward.key}
                                className={reward.isLoss ? 'text-red-400' : 'text-sky-400'}
                              >
                                {reward.label}
                              </span></SiteTooltip>
                            ))}
                          </p>
                        )}
                        {mission.hasBlueprintPool && (mission.remainingCount > 0 || mission.potentialCount === 0) && (
                          <p className="text-xs mt-1.5 text-slate-500">
                            {mission.remainingCount} blueprint{mission.remainingCount === 1 ? '' : 's'}{' '}
                            remaining in pool
                          </p>
                        )}
                        {mission.potentialCount > 0 && (
                          <SiteTooltip content="Several missions share this name. This list updates when the game shows which one you have.">
                            <span className="mt-1.5 block text-xs text-red-400">
                              Up to {mission.potentialCount} potential blueprint{mission.potentialCount === 1 ? '' : 's'}
                            </span>
                          </SiteTooltip>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </section>

              <section className="site-section flex flex-col">
                <header className="site-section-header px-4 py-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Remaining to acquire ({remaining.length})
                  </h2>
                </header>
                <ul className="flex-1 divide-y divide-slate-800/80 overflow-y-auto max-h-[480px]">
                      {remaining.length === 0 ? (
                    <li className="px-4 py-8 text-sm text-slate-500 text-center">
                      {missions.length === 0
                        ? 'Pool blueprints from active missions appear here.'
                        : missions.some((mission) => mission.hasBlueprintPool)
                          ? 'All pool blueprints from active missions are already acquired.'
                          : 'None of these missions drop pool blueprints.'}
                    </li>
                  ) : (
                    remaining.map((bp) => (
                      <li
                        key={bp.internalName}
                        className={`px-4 py-3 text-sm ${bp.potential ? 'text-red-400' : 'text-slate-200'}`}
                      >
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {bp.blueprintName}
                          {bp.potential && <span className="site-badge-red">Potential</span>}
                        </p>
                        {bp.categoryName && (
                          <p className="text-xs mt-0.5 text-slate-500">{bp.categoryName}</p>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </section>
            </div>
          )}
        </>
      ) : (
        <div className="site-surface px-6 py-10 text-center max-w-lg mx-auto">
          <div className="flex items-center justify-center gap-2 mb-3">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-500" aria-hidden />
            <p className="text-base font-medium text-slate-200">{DUMPER_APPS_DISPLAY_NAME} not connected</p>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            Start BP Dumper in watch mode with your API key, then keep this page open. Mission and
            blueprint lists are hidden until connected.
          </p>
          <Link
            to="/dumper-apps"
            search={{ app: 'bp-dumper' }}
            className="mt-6 inline-flex site-btn-primary px-4 py-2 text-sm font-medium"
          >
            Open {DUMPER_APPS_DISPLAY_NAME}
          </Link>
        </div>
      )}
    </FeaturePageLayout>
  )
}
