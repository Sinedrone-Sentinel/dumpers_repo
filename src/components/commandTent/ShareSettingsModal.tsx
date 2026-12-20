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

function ToggleRow({
  label,
  tooltip,
  on,
  view,
  locked,
  onToggle,
}: {
  label: string
  tooltip: string
  on: boolean
  view?: boolean
  locked?: boolean
  onToggle?: () => void
}) {
  const toggle = (
    <div className={`site-toggle ${view ? 'site-toggle-view' : ''}`} data-on={on ? 'true' : 'false'} aria-hidden />
  )
  return (
    <SiteTooltip side="top" content={tooltip}>
      {locked || !onToggle ? (
        <div className="flex items-center gap-2 opacity-70">
          {toggle}
          <span className="text-sm font-medium text-white">{label}</span>
        </div>
      ) : (
        <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="flex w-full items-center gap-2 text-left">
          {toggle}
          <span className="text-sm font-medium text-white">{label}</span>
        </button>
      )}
    </SiteTooltip>
  )
}

export default function ShareSettingsModal({ prefs, view, saving, onChange, onViewChange, onClose }: ShareSettingsModalProps) {
  return (
    <AppModal
      title="Telemetry display"
      subtitle={saving ? 'Saving...' : undefined}
      onClose={onClose}
      size="lg"
      footer={
        <button type="button" className="site-btn-secondary px-4 py-2" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <section>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-sky-300">What you see</h3>
          <ul className="space-y-2.5">
            {VIEW_GROUPS.map((group) => (
              <li key={group.key}>
                <ToggleRow
                  label={group.label}
                  tooltip={group.tooltip}
                  on={view[group.key]}
                  view
                  onToggle={() => onViewChange({ [group.key]: !view[group.key] })}
                />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-orange-300">What your team sees</h3>
          <SiteTooltip side="top" content={prefs.share_enabled ? SHARE_ENABLED_TIP.on : SHARE_ENABLED_TIP.off}>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.share_enabled}
              onClick={() => onChange({ share_enabled: !prefs.share_enabled })}
              className="mb-2.5 flex w-full items-center gap-2 text-left"
            >
              <div className="site-toggle" data-on={prefs.share_enabled ? 'true' : 'false'} aria-hidden />
              <span className="text-sm font-semibold text-white">Share telemetry</span>
            </button>
          </SiteTooltip>
          <ul className={`space-y-2.5 ${prefs.share_enabled ? '' : 'opacity-50'}`}>
            <li>
              <ToggleRow
                label="Status"
                tooltip="Whether you are in game, in a menu, on foot or flying. Always shared so your monitor works."
                on
                locked
              />
            </li>
            {SHARE_GROUPS.map((group) => (
              <li key={group.key}>
                <ToggleRow
                  label={group.label}
                  tooltip={group.tooltip}
                  on={prefs[group.key]}
                  onToggle={() => onChange({ [group.key]: !prefs[group.key] })}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AppModal>
  )
}
