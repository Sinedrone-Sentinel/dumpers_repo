import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import SiteTooltip from '../components/SiteTooltip'
import CommandTentMonitor from '../components/commandTent/CommandTentMonitor'
import CommandTentStatsBar from '../components/commandTent/CommandTentStatsBar'
import ShareSettingsModal from '../components/commandTent/ShareSettingsModal'
import { useAuth } from '../contexts/AuthContext'
import { useCommandTentSelf } from '../hooks/useCommandTentSelf'
import { setAnalyticsSubTool } from '../lib/analytics'
import { DUMPER_APPS_DISPLAY_NAME } from '../config/bpDumper'
import { EXPOSURE_TEXT, SHARE_GROUPS } from '../lib/commandTent'

export default function CommandTentRoute() {
  const { profile } = useAuth()
  const { loading, error, frame, signal, banner, prefs, saving, savePrefs } = useCommandTentSelf()
  const [shareOpen, setShareOpen] = useState(false)

  useEffect(() => {
    setAnalyticsSubTool('monitors')
  }, [])

  const handle = profile?.rsi_handle?.trim() || 'You'
  const verified = Boolean(profile?.rsi_handle_verified)
  const hiddenGroups = useMemo(
    () => SHARE_GROUPS.filter((group) => !prefs[group.key]).map((group) => group.label),
    [prefs]
  )

  const shareButton = (
    <SiteTooltip side="bottom" content="Choose which parts of your status your team can see.">
      <button type="button" className="site-btn-secondary px-2.5 py-1 text-xs" onClick={() => setShareOpen(true)}>
        Share settings
      </button>
    </SiteTooltip>
  )

  return (
    <main className="relative z-10 flex min-h-[calc(100dvh-var(--site-header-height,3.5rem)-var(--site-ticker-height,0px))] w-full min-w-0 flex-col">
      {!verified ? (
        <div className="site-shell py-6">
          <div className="site-empty">Command Tent needs a verified RSI handle. Verify yours in Settings.</div>
        </div>
      ) : (
        <>
          {(banner !== 'none' || error) && (
            <div className="space-y-2 px-4 pt-4">
              {banner !== 'none' && (
                <div className={banner === 'external_actions' ? 'site-banner-error' : 'site-banner-warn'} role="alert">
                  <p>{EXPOSURE_TEXT.external}</p>
                  {banner === 'external_actions' && <p className="mt-1">{EXPOSURE_TEXT.actions}</p>}
                </div>
              )}
              {error && <div className="site-banner-error">{error}</div>}
            </div>
          )}

          <div className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(20rem,24rem))] content-start gap-4 p-4">
            <CommandTentMonitor
              handle={handle}
              frame={frame}
              signal={signal}
              hiddenGroups={hiddenGroups}
              headerExtra={shareButton}
              self
              offlineHint={
                loading ? null : (
                  <>
                    Turn on Game Telemetry in Star Citizen under Options, Comms, FOIP, VR &amp; Head Tracking, then play
                    with {DUMPER_APPS_DISPLAY_NAME} running and your monitor lights up.{' '}
                    <Link to="/dumper-apps" search={{ app: 'bp-dumper' }} className="text-orange-300 underline">
                      Get {DUMPER_APPS_DISPLAY_NAME}
                    </Link>
                  </>
                )
              }
            />
          </div>

          <CommandTentStatsBar frame={frame} signal={signal} />
        </>
      )}

      {shareOpen && (
        <ShareSettingsModal prefs={prefs} saving={saving} onChange={(next) => void savePrefs(next)} onClose={() => setShareOpen(false)} />
      )}
    </main>
  )
}
