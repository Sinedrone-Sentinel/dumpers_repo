import { useState } from 'react'
import AppModal from '../layout/AppModal'
import SiteTooltip from '../SiteTooltip'
import {
  SHARE_ENABLED_TIP,
  SHARE_GROUPS,
  VIEW_GROUPS,
  fieldOn,
  groupFill,
  shareFieldPatch,
  shareGroupPatch,
  viewFieldPatch,
  viewGroupPatch,
  type CommandTentSharePrefs,
  type CommandTentViewPrefs,
  type FieldInfo,
  type GroupFill,
  type ShareGroupInfo,
  type ViewGroupInfo,
} from '../../lib/commandTent'

interface ShareSettingsModalProps {
  prefs: CommandTentSharePrefs
  view: CommandTentViewPrefs
  onChange: (next: Partial<CommandTentSharePrefs>) => void
  onViewChange: (next: Partial<CommandTentViewPrefs>) => void
  onClose: () => void
}

function toggleDataOn(fill: GroupFill): 'true' | 'false' | 'mixed' {
  if (fill === 'on') return 'true'
  if (fill === 'mixed') return 'mixed'
  return 'false'
}

function ToggleRow({
  label,
  tooltip,
  fill,
  view,
  open,
  canDrill,
  onToggle,
  onDrill,
}: {
  label: string
  tooltip: string
  fill: GroupFill
  view?: boolean
  open?: boolean
  canDrill?: boolean
  onToggle: () => void
  onDrill?: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      <SiteTooltip side="top" content={tooltip} className="min-w-0 flex-1">
        <button type="button" role="switch" aria-checked={fill === 'mixed' ? 'mixed' : fill === 'on'} onClick={onToggle} className="flex w-full min-w-0 items-center gap-2 text-left">
          <div className={`site-toggle ${view ? 'site-toggle-view' : ''}`} data-on={toggleDataOn(fill)} aria-hidden />
          <span className="text-sm font-medium text-white">{label}</span>
        </button>
      </SiteTooltip>
      {canDrill ? (
        <SiteTooltip side="top" content={open ? 'Hide the individual fields.' : 'Show or hide each field in this group.'}>
          <button
            type="button"
            className="shrink-0 px-1 text-slate-400 hover:text-white"
            aria-expanded={open}
            aria-label={open ? `Hide ${label} fields` : `Show ${label} fields`}
            onClick={onDrill}
          >
            <span className={`inline-block text-[10px] transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden>
              &#9654;
            </span>
          </button>
        </SiteTooltip>
      ) : null}
    </div>
  )
}

function FieldList({
  fields,
  fillFor,
  view,
  onToggle,
}: {
  fields: FieldInfo[]
  fillFor: (key: string) => boolean
  view?: boolean
  onToggle: (key: string, on: boolean) => void
}) {
  return (
    <ul className="mt-2 space-y-2 border-l border-slate-700 pl-3">
      {fields.map((field) => (
        <li key={field.key}>
          <ToggleRow
            label={field.label}
            tooltip={field.label}
            fill={fillFor(field.key) ? 'on' : 'off'}
            view={view}
            onToggle={() => onToggle(field.key, !fillFor(field.key))}
          />
        </li>
      ))}
    </ul>
  )
}

export default function ShareSettingsModal({ prefs, view, onChange, onViewChange, onClose }: ShareSettingsModalProps) {
  const [openView, setOpenView] = useState<string | null>(null)
  const [openShare, setOpenShare] = useState<string | null>(null)

  const viewFill = (group: ViewGroupInfo) => groupFill(view.view_fields, view[group.key], group.fields)
  const shareFill = (group: ShareGroupInfo) => groupFill(prefs.share_fields, prefs[group.key], group.fields)

  return (
    <AppModal
      title="Telemetry display"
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
            {VIEW_GROUPS.map((group) => {
              const fill = viewFill(group)
              const drill = group.fields.length > 1
              const open = openView === group.key
              return (
                <li key={group.key}>
                  <ToggleRow
                    label={group.label}
                    tooltip={group.tooltip}
                    fill={fill}
                    view
                    open={open}
                    canDrill={drill}
                    onToggle={() => onViewChange(viewGroupPatch(view, group, fill !== 'on'))}
                    onDrill={() => setOpenView(open ? null : group.key)}
                  />
                  {drill && open ? (
                    <FieldList
                      fields={group.fields}
                      view
                      fillFor={(key) => fieldOn(view.view_fields, key, view[group.key])}
                      onToggle={(key, on) => onViewChange(viewFieldPatch(view, group, key, on))}
                    />
                  ) : null}
                </li>
              )
            })}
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
            {SHARE_GROUPS.map((group) => {
              const fill = shareFill(group)
              const drill = group.fields.length > 1
              const open = openShare === group.key
              return (
                <li key={group.key}>
                  <ToggleRow
                    label={group.label}
                    tooltip={group.tooltip}
                    fill={fill}
                    open={open}
                    canDrill={drill}
                    onToggle={() => onChange(shareGroupPatch(prefs, group, fill !== 'on'))}
                    onDrill={() => setOpenShare(open ? null : group.key)}
                  />
                  {drill && open ? (
                    <FieldList
                      fields={group.fields}
                      fillFor={(key) => fieldOn(prefs.share_fields, key, prefs[group.key])}
                      onToggle={(key, on) => onChange(shareFieldPatch(prefs, group, key, on))}
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </AppModal>
  )
}
