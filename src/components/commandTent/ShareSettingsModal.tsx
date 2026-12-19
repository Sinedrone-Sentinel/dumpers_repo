import React from 'react'
import AppModal from '../layout/AppModal'
import SiteTooltip from '../SiteTooltip'
import { SHARE_GROUPS, type CommandTentSharePrefs } from '../../lib/commandTent'

interface ShareSettingsModalProps {
  prefs: CommandTentSharePrefs
  saving: boolean
  onChange: (next: Partial<CommandTentSharePrefs>) => void
  onClose: () => void
}

export default function ShareSettingsModal({ prefs, saving, onChange, onClose }: ShareSettingsModalProps) {
  return (
    <AppModal
      title="What your team sees"
      subtitle={saving ? 'Saving...' : undefined}
      onClose={onClose}
      size="sm"
      footer={
        <button type="button" className="site-btn-secondary px-4 py-2" onClick={onClose}>
          Done
        </button>
      }
    >
      <ul className="space-y-3">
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
