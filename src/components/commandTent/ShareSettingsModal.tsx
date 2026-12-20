import AppModal from '../layout/AppModal'
import SiteTooltip from '../SiteTooltip'
import {
  SHARE_ENABLED_TIP,
  SHARE_GROUPS,
  VIEW_GROUPS,
  type CommandTentSharePrefs,
  type CommandTentViewPrefs,
} from '../../lib/commandTent'

interface ShareSettingsModalProps {
  prefs: CommandTentSharePrefs
  view: CommandTentViewPrefs
  saving: boolean
  onChange: (next: Partial<CommandTentSharePrefs>) => void
  onViewChange: (next: Partial<CommandTentViewPrefs>) => void
  onClose: () => void
}

export default function ShareSettingsModal({ prefs, view, saving, onChange, onViewChange, onClose }: ShareSettingsModalProps) {
  return (
    <AppModal
      title="Telemetry display"
      subtitle={saving ? 'Saving...' : undefined}
      onClose={onClose}
      size="sm"
      footer={
        <button type="button" className="site-btn-secondary px-4 py-2" onClick={onClose}>
          Done
        </button>
      }
    >
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">What you see</p>
      <ul className="mb-4 space-y-3 border-b border-slate-700/70 pb-3">
        {VIEW_GROUPS.map((group) => {
          const on = view[group.key]
          return (
            <li key={group.key}>
              <SiteTooltip side="right" content={group.tooltip}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => onViewChange({ [group.key]: !on })}
                  className="flex w-full items-center gap-3 text-left"
                >
                  <div className="site-toggle" data-on={on ? 'true' : 'false'} aria-hidden />
                  <span className="text-sm font-medium text-white">{group.label}</span>
                </button>
              </SiteTooltip>
            </li>
          )
        })}
      </ul>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">What your team sees</p>
      <SiteTooltip side="right" content={prefs.share_enabled ? SHARE_ENABLED_TIP.on : SHARE_ENABLED_TIP.off}>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.share_enabled}
          onClick={() => onChange({ share_enabled: !prefs.share_enabled })}
          className="mb-3 flex w-full items-center gap-3 border-b border-slate-700/70 pb-3 text-left"
        >
          <div className="site-toggle" data-on={prefs.share_enabled ? 'true' : 'false'} aria-hidden />
          <span className="text-sm font-semibold text-white">Share telemetry</span>
          {!prefs.share_enabled && <span className="text-xs text-slate-400">You show as No signal</span>}
        </button>
      </SiteTooltip>
      <ul className={`space-y-3 ${prefs.share_enabled ? '' : 'opacity-50'}`}>
        <li>
          <SiteTooltip side="right" content="Whether you are in game, in a menu, on foot or flying. Always shared so your monitor works.">
            <div className="flex items-center gap-3 opacity-70">
              <div className="site-toggle" data-on="true" aria-hidden />
              <span className="text-sm font-medium text-white">Status</span>
              <span className="text-xs text-slate-500">Always on</span>
            </div>
          </SiteTooltip>
        </li>
        {SHARE_GROUPS.map((group) => {
          const on = prefs[group.key]
          return (
            <li key={group.key}>
              <SiteTooltip side="right" content={group.tooltip}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => onChange({ [group.key]: !on })}
                  className="flex w-full items-center gap-3 text-left"
                >
                  <div className="site-toggle" data-on={on ? 'true' : 'false'} aria-hidden />
                  <span className="text-sm font-medium text-white">{group.label}</span>
                </button>
              </SiteTooltip>
            </li>
          )
        })}
      </ul>
    </AppModal>
  )
}
