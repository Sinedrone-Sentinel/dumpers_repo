import { useState, type ReactNode } from 'react'
import SiteTooltip from '../SiteTooltip'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { COMMAND_TENT_ROLES } from '../../lib/commandTentRoles'
import type { CommandTentTeam } from '../../lib/commandTentTeam'
import {
  assigneeOptions,
  canAddSubDirective,
  canEditItem,
  canEditTasks,
  canMarkItemDone,
  canTickTask,
  childrenOf,
  directivesOf,
  missionOf,
  planActions,
  taskLabel,
  tasksOf,
  type CommandTentPlan,
  type PlanItem,
  type PlanTask,
  type PlanTemplate,
} from '../../lib/commandTentPlan'

interface PlanningDrawerProps {
  team: CommandTentTeam
  plan: CommandTentPlan
  templates: PlanTemplate[]
  viewerId: string
  onChanged: () => void
  onClose: () => void
}

type Act = (fn: () => Promise<{ error?: string }>) => Promise<boolean>

const LIVE_TIP =
  'Live puts every directive, sub-directive and task in front of the people they are for, and rings the team. Draft hides the whole plan again. Anything added while live is live straight away.'

function Toggle({ on, disabled, label, onToggle }: { on: boolean; disabled: boolean; label: string; onToggle: () => void }) {
  return (
    <SiteTooltip side="top" content={LIVE_TIP}>
      <button
        type="button"
        className="flex items-center gap-1.5 text-xs text-slate-300 disabled:opacity-50"
        disabled={disabled}
        aria-pressed={on}
        aria-label={label}
        onClick={onToggle}
      >
        <span className="site-toggle" data-on={on ? 'true' : 'false'} aria-hidden />
        {on ? 'Live' : 'Draft'}
      </button>
    </SiteTooltip>
  )
}

function TitleForm({
  initial,
  placeholder,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: string
  placeholder: string
  submitLabel: string
  busy: boolean
  onSubmit: (title: string) => Promise<boolean>
  onCancel?: () => void
}) {
  const [title, setTitle] = useState(initial ?? '')
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        void onSubmit(title.trim()).then((ok) => ok && !initial && setTitle(''))
      }}
    >
      <input
        className="site-input min-w-0 flex-1 px-2.5 py-1.5 text-sm"
        placeholder={placeholder}
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={busy}
      />
      <button type="submit" className="site-btn-primary px-2.5 py-1 text-xs" disabled={busy || !title.trim()}>
        {submitLabel}
      </button>
      {onCancel && (
        <button type="button" className="site-btn-ghost px-2.5 py-1 text-xs" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  )
}

function DeleteButton({
  label,
  busy,
  onConfirm,
  hasChildren = false,
}: {
  label: string
  busy: boolean
  onConfirm: () => void
  hasChildren?: boolean
}) {
  const [armed, setArmed] = useState(false)
  return armed ? (
    <span className="flex gap-1">
      <button type="button" className="site-btn-danger px-2 py-1 text-xs" disabled={busy} onClick={onConfirm}>
        Remove
      </button>
      <button type="button" className="site-btn-ghost px-2 py-1 text-xs" onClick={() => setArmed(false)}>
        Keep
      </button>
    </span>
  ) : (
    <SiteTooltip side="top" content={hasChildren ? `Remove this ${label} and everything under it.` : `Remove this ${label}.`}>
      <button type="button" className="site-btn-ghost px-2 py-1 text-xs" disabled={busy} onClick={() => setArmed(true)}>
        Remove
      </button>
    </SiteTooltip>
  )
}

function TaskForm({
  initial,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: PlanTask
  busy: boolean
  onSubmit: (task: { kind: 'role' | 'manual'; roleKey: string | null; text: string | null; note: string | null }) => Promise<boolean>
  onCancel?: () => void
}) {
  const [kind, setKind] = useState<'role' | 'manual'>(initial?.kind ?? 'role')
  const [roleKey, setRoleKey] = useState(initial?.roleKey ?? COMMAND_TENT_ROLES[0].key)
  const [text, setText] = useState(initial?.text ?? '')
  const [note, setNote] = useState(initial?.note ?? '')
  const hint = COMMAND_TENT_ROLES.find((r) => r.key === roleKey)?.hint
  const ready = kind === 'role' ? Boolean(roleKey) : Boolean(text.trim())

  return (
    <form
      className="space-y-2 rounded-lg border border-slate-700/70 p-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ready) return
        void onSubmit({
          kind,
          roleKey: kind === 'role' ? roleKey : null,
          text: kind === 'manual' ? text.trim() : null,
          note: note.trim() || null,
        }).then((ok) => {
          if (ok && !initial) {
            setText('')
            setNote('')
          }
        })
      }}
    >
      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-200">
        <SiteTooltip side="top" content="Picked from a list. It completes on its own the first time their telemetry shows that role.">
          <label className="flex items-center gap-1.5">
            <input type="radio" className="site-radio" checked={kind === 'role'} onChange={() => setKind('role')} />
            Role
          </label>
        </SiteTooltip>
        <SiteTooltip side="top" content="Free text. The person on it, or a leader, ticks it off.">
          <label className="flex items-center gap-1.5">
            <input type="radio" className="site-radio" checked={kind === 'manual'} onChange={() => setKind('manual')} />
            Manual
          </label>
        </SiteTooltip>
      </div>
      {kind === 'role' ? (
        <SiteTooltip side="top" content={hint ?? 'Checked against their telemetry. Nothing else about them is revealed.'}>
          <select className="site-input w-full px-2.5 py-1.5 text-sm" value={roleKey} onChange={(e) => setRoleKey(e.target.value)} disabled={busy}>
            {COMMAND_TENT_ROLES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </SiteTooltip>
      ) : (
        <input
          className="site-input w-full px-2.5 py-1.5 text-sm"
          placeholder="What needs doing"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy}
        />
      )}
      <SiteTooltip side="top" content="Shown with the task. Never checked.">
        <textarea
          className="site-textarea w-full px-2.5 py-1.5 text-sm"
          rows={2}
          placeholder="Note (optional)"
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={busy}
        />
      </SiteTooltip>
      <div className="flex gap-2">
        <button type="submit" className="site-btn-primary px-2.5 py-1 text-xs" disabled={busy || !ready}>
          {initial ? 'Save task' : 'Add task'}
        </button>
        {onCancel && (
          <button type="button" className="site-btn-ghost px-2.5 py-1 text-xs" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

/** Leaders build the plan here: directives for platoons, sub-directives for squads, tasks for people. */
export default function PlanningDrawer({ team, plan, templates, viewerId, onChanged, onClose }: PlanningDrawerProps) {
  useBodyScrollLock(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [templateName, setTemplateName] = useState('')
  const [templateUnits, setTemplateUnits] = useState(true)

  const isCommander = team.commanderId === viewerId
  const mission = missionOf(plan)
  const directives = directivesOf(plan)

  const act: Act = async (fn) => {
    setBusy(true)
    setError(null)
    const result = await fn()
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    onChanged()
    return true
  }

  const platoonName = (id: string | null) => team.platoons.find((p) => p.id === id)?.name
  const squadName = (id: string | null) => team.squads.find((s) => s.id === id)?.name
  const handleOf = (id: string | null) => team.members.find((m) => m.userId === id)?.handle

  const doneBox = (item: PlanItem) =>
    canMarkItemDone(team, plan, viewerId, item) ? (
      <SiteTooltip side="top" content="Nothing is under this yet, so mark it done by hand.">
        <label className="flex items-center gap-1.5 text-xs text-slate-300">
          <input
            type="checkbox"
            className="site-checkbox"
            checked={Boolean(item.completedAt)}
            disabled={busy}
            onChange={(e) => void act(() => planActions.setItemDone(item.id, e.target.checked))}
          />
          Done
        </label>
      </SiteTooltip>
    ) : null

  const itemHeader = (item: PlanItem, kindLabel: string, unit: ReactNode) => {
    const editable = canEditItem(team, plan, viewerId, item)
    const done = Boolean(item.completedAt)
    if (editing === item.id) {
      return (
        <TitleForm
          initial={item.title}
          placeholder={kindLabel}
          submitLabel="Save"
          busy={busy}
          onSubmit={async (title) => {
            const ok = await act(() =>
              planActions.upsertItem({
                id: item.id,
                level: item.level,
                title,
                unitId: item.level === 'directive' ? item.assignedPlatoonId : item.assignedSquadId,
              })
            )
            if (ok) setEditing(null)
            return ok
          }}
          onCancel={() => setEditing(null)}
        />
      )
    }
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-[11px] uppercase tracking-wide text-slate-500">{kindLabel}</span>
          <span className={`min-w-0 flex-1 font-semibold ${done ? 'text-slate-500 line-through' : 'text-white'}`}>{item.title}</span>
          {done && <span className="site-badge-green text-[10px] uppercase">Complete</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unit}
          {item.level === 'mission' && isCommander && (
            <Toggle
              on={Boolean(item.publishedAt)}
              disabled={busy}
              label="Plan live"
              onToggle={() => void act(() => planActions.setLive(!item.publishedAt))}
            />
          )}
          {doneBox(item)}
          {editable && (
            <>
              <button type="button" className="site-btn-ghost px-2 py-1 text-xs" onClick={() => setEditing(item.id)}>
                Rename
              </button>
              <DeleteButton
                label={kindLabel.toLowerCase()}
                busy={busy}
                hasChildren={item.level !== 'sub_directive' || tasksOf(plan, item.id).length > 0}
                onConfirm={() => void act(() => planActions.deleteItem(item.id))}
              />
            </>
          )}
        </div>
      </div>
    )
  }

  const unitSelect = (item: PlanItem) => {
    const editable = canEditItem(team, plan, viewerId, item)
    if (item.level === 'directive') {
      if (!editable) return <span className="text-xs text-slate-400">{platoonName(item.assignedPlatoonId) ?? 'No platoon'}</span>
      return (
        <SiteTooltip side="top" content="The platoon this directive is for. Its leader adds the sub-directives.">
          <select
            className="site-input px-2 py-1 text-xs"
            value={item.assignedPlatoonId ?? ''}
            disabled={busy}
            aria-label="Platoon"
            onChange={(e) =>
              void act(() => planActions.upsertItem({ id: item.id, level: item.level, title: item.title, unitId: e.target.value || null }))
            }
          >
            <option value="">No platoon</option>
            {team.platoons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </SiteTooltip>
      )
    }
    const directive = plan.items.find((i) => i.id === item.parentId)
    const squads = team.squads.filter((s) => s.platoonId === directive?.assignedPlatoonId)
    if (!editable) return <span className="text-xs text-slate-400">{squadName(item.assignedSquadId) ?? 'No squad'}</span>
    return (
      <SiteTooltip side="top" content="The squad this sub-directive is for. Its leader fills the tasks.">
        <select
          className="site-input px-2 py-1 text-xs"
          value={item.assignedSquadId ?? ''}
          disabled={busy}
          aria-label="Squad"
          onChange={(e) =>
            void act(() => planActions.upsertItem({ id: item.id, level: item.level, title: item.title, unitId: e.target.value || null }))
          }
        >
          <option value="">No squad</option>
          {squads.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </SiteTooltip>
    )
  }

  const renderTask = (sub: PlanItem, task: PlanTask) => {
    const editable = canEditTasks(team, plan, viewerId, sub)
    const done = Boolean(task.completedAt)
    if (editing === task.id) {
      return (
        <li key={task.id}>
          <TaskForm
            initial={task}
            busy={busy}
            onSubmit={async (t) => {
              const ok = await act(() => planActions.upsertTask({ id: task.id, planItemId: sub.id, ...t }))
              if (ok) setEditing(null)
              return ok
            }}
            onCancel={() => setEditing(null)}
          />
        </li>
      )
    }
    const options = assigneeOptions(team, sub)
    return (
      <li key={task.id} className="space-y-1.5 rounded-lg bg-slate-900/40 p-2">
        <div className="flex flex-wrap items-start gap-2">
          {task.kind === 'manual' && (
            <input
              type="checkbox"
              className="site-checkbox mt-0.5"
              checked={done}
              disabled={busy || !canTickTask(team, plan, viewerId, task)}
              aria-label={`Done: ${taskLabel(task)}`}
              onChange={(e) => void act(() => planActions.setTaskDone(task.id, e.target.checked))}
            />
          )}
          <span className="min-w-0 flex-1 text-sm">
            <span className="mr-1.5 text-[11px] uppercase tracking-wide text-slate-500">{task.kind === 'role' ? 'Role' : 'Task'}</span>
            <span className={done ? 'text-slate-500 line-through' : 'text-slate-100'}>{taskLabel(task)}</span>
            {task.kind === 'role' && task.inRoleNow && (
              <span className="ml-1.5 inline-flex items-center gap-1 text-xs text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden />
                In role now
              </span>
            )}
            {task.note && <span className="block text-xs text-slate-400">{task.note}</span>}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editable ? (
            <SiteTooltip
              side="top"
              content={sub.assignedSquadId ? 'Someone in this sub-directive\'s squad, or leave it as an open slot.' : 'Pick a squad for this sub-directive first.'}
            >
              <select
                className="site-input px-2 py-1 text-xs"
                value={task.assigneeId ?? ''}
                disabled={busy || !sub.assignedSquadId}
                aria-label="Assignee"
                onChange={(e) => void act(() => planActions.assignTask(task.id, e.target.value || null))}
              >
                <option value="">Open slot</option>
                {options.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.handle}
                  </option>
                ))}
              </select>
            </SiteTooltip>
          ) : (
            <span className="text-xs text-slate-400">{handleOf(task.assigneeId) ?? 'Open slot'}</span>
          )}
          {editable && (
            <>
              <button type="button" className="site-btn-ghost px-2 py-1 text-xs" onClick={() => setEditing(task.id)}>
                Edit
              </button>
              <DeleteButton label="task" busy={busy} onConfirm={() => void act(() => planActions.deleteTask(task.id))} />
            </>
          )}
        </div>
      </li>
    )
  }

  const renderSub = (sub: PlanItem) => {
    const tasks = tasksOf(plan, sub.id)
    const taskEditor = canEditTasks(team, plan, viewerId, sub)
    return (
      <li key={sub.id} className="space-y-2 border-l border-slate-700 pl-3">
        {itemHeader(sub, 'Sub-directive', unitSelect(sub))}
        {tasks.length > 0 && <ul className="space-y-1.5">{tasks.map((t) => renderTask(sub, t))}</ul>}
        {taskEditor &&
          (adding === sub.id ? (
            <TaskForm
              busy={busy}
              onSubmit={(t) => act(() => planActions.upsertTask({ planItemId: sub.id, ...t }))}
              onCancel={() => setAdding(null)}
            />
          ) : (
            <button type="button" className="site-btn-secondary px-2.5 py-1 text-xs" onClick={() => setAdding(sub.id)}>
              Add task
            </button>
          ))}
      </li>
    )
  }

  const renderDirective = (directive: PlanItem) => {
    const subs = childrenOf(plan, directive.id)
    return (
      <li key={directive.id} className="site-section">
        <div className="site-section-body space-y-3">
          {itemHeader(directive, 'Directive', unitSelect(directive))}
          {subs.length > 0 && <ul className="space-y-3">{subs.map(renderSub)}</ul>}
          {canAddSubDirective(team, viewerId, directive) && (
            <TitleForm
              placeholder="New sub-directive"
              submitLabel="Add sub-directive"
              busy={busy}
              onSubmit={(title) => act(() => planActions.upsertItem({ level: 'sub_directive', parentId: directive.id, title }))}
            />
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="site-modal-backdrop absolute inset-0" aria-label="Close planning" onClick={onClose} />
      <aside className="site-menu-panel relative flex h-full w-full max-w-xl flex-col" aria-label="Planning">
        <header className="flex items-center gap-2 border-b border-slate-700/70 px-4 py-3">
          <h2 className="flex-1 text-base font-semibold text-white">Planning</h2>
          <button type="button" className="site-btn-icon px-2 py-1" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
          {error && <div className="site-banner-error">{error}</div>}

          {mission ? (
            <div className="site-section">
              <div className="site-section-body">{itemHeader(mission, 'Main mission directive', null)}</div>
            </div>
          ) : isCommander ? (
            <div className="space-y-2">
              <div className="site-label">Main mission directive</div>
              <TitleForm
                placeholder="What is this op?"
                submitLabel="Start plan"
                busy={busy}
                onSubmit={(title) => act(() => planActions.upsertItem({ level: 'mission', title }))}
              />
            </div>
          ) : directives.length === 0 ? (
            <div className="site-empty">No orders have been published to you yet.</div>
          ) : null}

          {directives.length > 0 && <ul className="space-y-3">{directives.map(renderDirective)}</ul>}

          {isCommander && mission && (
            <TitleForm
              placeholder="New directive"
              submitLabel="Add directive"
              busy={busy}
              onSubmit={(title) => act(() => planActions.upsertItem({ level: 'directive', parentId: mission.id, title }))}
            />
          )}

          {isCommander && (
            <div className="site-section">
              <div className="site-section-header text-xs font-semibold uppercase tracking-wide text-slate-300">Templates</div>
              <div className="site-section-body space-y-2">
                {mission && (
                  <form
                    className="space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const name = templateName.trim()
                      if (name) void act(() => planActions.saveTemplate(name, templateUnits)).then((ok) => ok && setTemplateName(''))
                    }}
                  >
                    <div className="flex gap-2">
                      <SiteTooltip side="top" content="Keeps the plan and its tasks. No people or progress. Saving with an existing name replaces it.">
                        <input
                          className="site-input min-w-0 flex-1 px-2.5 py-1.5 text-sm"
                          placeholder="Template name"
                          maxLength={60}
                          value={templateName}
                          onChange={(e) => setTemplateName(e.target.value)}
                          disabled={busy}
                        />
                      </SiteTooltip>
                      <button type="submit" className="site-btn-secondary px-2.5 py-1 text-xs" disabled={busy || !templateName.trim()}>
                        Save as template
                      </button>
                    </div>
                    <SiteTooltip
                      side="top"
                      content="Also keeps your platoons and squads with their names, and which unit each directive and sub-directive is for. Leaders are not saved."
                    >
                      <label className="flex w-fit items-center gap-2 text-sm text-slate-200">
                        <input
                          type="checkbox"
                          className="site-checkbox"
                          checked={templateUnits}
                          disabled={busy}
                          onChange={(e) => setTemplateUnits(e.target.checked)}
                        />
                        Platoons and squads
                      </label>
                    </SiteTooltip>
                  </form>
                )}
                {templates.length === 0 ? (
                  <div className="text-sm text-slate-500">No saved templates.</div>
                ) : (
                  <ul className="space-y-1.5">
                    {templates.map((t) => (
                      <li key={t.id} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm text-white">{t.name}</span>
                        {t.hasUnits && <span className="site-badge-slate shrink-0 text-[10px] uppercase">Platoons and squads</span>}
                        <SiteTooltip
                          side="top"
                          content={
                            mission
                              ? 'Remove the current plan first.'
                              : t.hasUnits
                                ? 'Builds the plan as a draft and adds any platoon or squad your team does not have yet.'
                                : 'Builds the plan as a draft.'
                          }
                        >
                          <button
                            type="button"
                            className="site-btn-secondary px-2.5 py-1 text-xs"
                            disabled={busy || Boolean(mission)}
                            onClick={() => void act(() => planActions.loadTemplate(t.id))}
                          >
                            Load
                          </button>
                        </SiteTooltip>
                        <DeleteButton label="template" busy={busy} onConfirm={() => void act(() => planActions.deleteTemplate(t.id))} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
