import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import FeaturePageLayout from '../components/layout/FeaturePageLayout'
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

  return (
    <FeaturePageLayout
      title="Command Tent"
      subtitle="Your live status, and what your team sees of it"
      actions={
        verified ? (
          <SiteTooltip content="Choose which parts of your status your team can see.">
            <button type="button" className="site-btn-secondary px-3 py-1.5 text-sm" onClick={() => setShareOpen(true)}>
              Share settings
            </button>
          </SiteTooltip>
        ) : undefined
      }
    >
      {!verified ? (
        <div className="site-empty">Command Tent needs a verified RSI handle. Verify yours in Settings.</div>
      ) : (
        <div className="space-y-4">
          {banner !== 'none' && (
            <div className={banner === 'external_actions' ? 'site-banner-error' : 'site-banner-warn'} role="alert">
              <p>{EXPOSURE_TEXT.external}</p>
              {banner === 'external_actions' && <p className="mt-1">{EXPOSURE_TEXT.actions}</p>}
            </div>
          )}

          {error && <div className="site-banner-error">{error}</div>}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <CommandTentMonitor handle={handle} frame={frame} signal={signal} hiddenGroups={hiddenGroups} />
          </div>

          {!loading && signal === 'offline' && (
            <div className="site-empty">
              Start the game with {DUMPER_APPS_DISPLAY_NAME} running and Command Tent turned on, and your monitor lights up.{' '}
              <Link to="/dumper-apps" search={{ app: 'bp-dumper' }} className="text-orange-300 underline">
                Get {DUMPER_APPS_DISPLAY_NAME}
              </Link>
            </div>
          )}
        </div>
      )}

      {verified && <CommandTentStatsBar frame={frame} signal={signal} />}

      {shareOpen && (
        <ShareSettingsModal prefs={prefs} saving={saving} onChange={(next) => void savePrefs(next)} onClose={() => setShareOpen(false)} />
      )}
    </FeaturePageLayout>
  )
}
