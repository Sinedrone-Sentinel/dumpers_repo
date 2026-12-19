import { useState, type ReactNode } from 'react'
import AppModal from '../layout/AppModal'
import SiteTooltip from '../SiteTooltip'
import {
  postLabel,
  postOf,
  teamActions,
  teamPermissions,
  type CommandTentTeam,
  type TeamMember,
} from '../../lib/commandTentTeam'
import type { FriendGroupSection } from '../../lib/friends'

type Run = (fn: () => Promise<{ error?: string }>) => Promise<boolean>

/** Busy and error state for one modal's actions. */
function useRun(): { busy: boolean; error: string | null; run: Run } {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run: Run = async (fn) => {
    setBusy(true)
    setError(null)
    const result = await fn()
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }
  return { busy, error, run }
}

function CloseButton({ onClose, label = 'Close' }: { onClose: () => void; label?: string }) {
  return (
    <button type="button" className="site-btn-secondary px-4 py-2" onClick={onClose}>
      {label}
    </button>
  )
}

export type InviteFriend = { userId: string; handle: string }

interface InviteModalProps {
  team: CommandTentTeam
  maxMembers: number
  friendSections: FriendGroupSection<InviteFriend>[]
  onChanged: () => void
  onClose: () => void
}

export function InviteModal({ team, maxMembers, friendSections, onChanged, onClose }: InviteModalProps) {
  const { busy, error, run } = useRun()
  const [handle, setHandle] = useState('')
  const [groupResult, setGroupResult] = useState<string | null>(null)
  const inTeam = new Set(team.members.map((m) => m.userId))
  const invited = new Set(team.invites.map((i) => i.inviteeId))
  const sections = friendSections
    .map((s) => ({ ...s, people: s.people.filter((f) => !inTeam.has(f.userId)) }))
    .filter((s) => s.people.length > 0)
  const full = team.members.length >= maxMembers

  const invite = async (target: { userId?: string; rsiHandle?: string }) => {
    setGroupResult(null)
    if (await run(() => teamActions.invite(target))) {
      setHandle('')
      onChanged()
    }
  }

  // Anyone already in this team or already invited is skipped. One refusal does not stop the rest.
  const inviteGroup = async (people: InviteFriend[]) => {
    const pending = people.filter((f) => !inTeam.has(f.userId) && !invited.has(f.userId))
    let sent = 0
    const refused: string[] = []
    setGroupResult(null)
    await run(async () => {
      for (const f of pending) {
        const result = await teamActions.invite({ userId: f.userId })
        if (!result.error) {
          sent += 1
        } else if (/full/i.test(result.error)) {
          return { error: `Invited ${sent}. Your team is full.` }
        } else {
          refused.push(result.error)
        }
      }
      return {}
    })
    if (sent > 0 || refused.length > 0) {
      setGroupResult([`Invited ${sent}.`, ...refused].join(' '))
    }
    onChanged()
  }

  return (
    <AppModal
      title="Invite to your Command Tent"
      subtitle={`${team.members.length} of ${maxMembers} in the team`}
      onClose={onClose}
      size="sm"
      footer={<CloseButton onClose={onClose} label="Done" />}
    >
      <div className="space-y-4">
        {full && <div className="site-banner-warn">Your team is full.</div>}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (handle.trim()) void invite({ rsiHandle: handle.trim() })
          }}
        >
          <SiteTooltip side="top" content="Anyone with a verified RSI handle who can use Command Tent. They accept from their bell.">
            <input
              className="site-input min-w-0 flex-1 px-3 py-2"
              placeholder="RSI handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              disabled={busy || full}
            />
          </SiteTooltip>
          <button type="submit" className="site-btn-primary px-3 py-2 text-sm" disabled={busy || full || !handle.trim()}>
            Invite
          </button>
        </form>

        {sections.map((section) => {
          const open = section.people.filter((f) => !invited.has(f.userId))
          return (
            <div key={section.id}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="site-label">{section.label}</div>
                {open.length > 1 && (
                  <SiteTooltip side="top" content="Invites everyone in this group who is not already in your team or invited.">
                    <button
                      type="button"
                      className="site-btn-accent px-2.5 py-1 text-xs"
                      disabled={busy || full}
                      onClick={() => void inviteGroup(section.people)}
                    >
                      Invite group ({open.length})
                    </button>
                  </SiteTooltip>
                )}
              </div>
              <ul className="space-y-1.5">
                {section.people.map((f) => (
                  <li key={f.userId} className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-white">{f.handle}</span>
                    {invited.has(f.userId) ? (
                      <span className="text-xs text-slate-400">Invited</span>
                    ) : (
                      <button
                        type="button"
                        className="site-btn-secondary px-2.5 py-1 text-xs"
                        disabled={busy || full}
                        onClick={() => void invite({ userId: f.userId })}
                      >
                        Invite
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}

        {groupResult && <p className="site-hint">{groupResult}</p>}

        {team.invites.length > 0 && (
          <div>
            <div className="site-label mb-1.5">Waiting to accept</div>
            <ul className="space-y-1.5">
              {team.invites.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm text-slate-300">{i.handle}</span>
                  <button
                    type="button"
                    className="site-btn-ghost px-2.5 py-1 text-xs"
                    disabled={busy}
                    onClick={() => void run(() => teamActions.cancelInvite(i.id)).then((ok) => ok && onChanged())}
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && <p className="site-error-text">{error}</p>}
      </div>
    </AppModal>
  )
}

interface ManageMemberModalProps {
  team: CommandTentTeam
  viewerId: string
  member: TeamMember
  onChanged: () => void
  onClose: () => void
}

export function ManageMemberModal({ team, viewerId, member, onChanged, onClose }: ManageMemberModalProps) {
  const { busy, error, run } = useRun()
  const { assignOptions, canDischarge, canRemove } = teamPermissions(team, viewerId, member.userId)
  const [choice, setChoice] = useState(assignOptions[0]?.key ?? '')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const selected = assignOptions.find((o) => o.key === choice)

  const act = async (fn: () => Promise<{ error?: string }>) => {
    if (await run(fn)) {
      onChanged()
      onClose()
    }
  }

  return (
    <AppModal
      title={member.handle}
      subtitle={postLabel(postOf(team, member.userId))}
      onClose={onClose}
      size="sm"
      footer={<CloseButton onClose={onClose} />}
    >
      <div className="space-y-4">
        {assignOptions.length > 0 && (
          <div className="space-y-1.5">
            <label className="site-label" htmlFor="ct-assign">
              Assign
            </label>
            <div className="flex gap-2">
              <select
                id="ct-assign"
                className="site-input min-w-0 flex-1 px-3 py-2"
                value={choice}
                onChange={(e) => setChoice(e.target.value)}
                disabled={busy}
              >
                {assignOptions.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="site-btn-primary px-3 py-2 text-sm"
                disabled={busy || !selected}
                onClick={() => selected && void act(() => teamActions.assign(member.userId, selected.role, selected.unitId))}
              >
                Assign
              </button>
            </div>
          </div>
        )}

        {(canDischarge || canRemove) && (
          <div className="flex flex-wrap gap-2">
            {canDischarge && (
              <SiteTooltip side="top" content="Moves them up one level, unassigned.">
                <button
                  type="button"
                  className="site-btn-secondary px-3 py-2 text-sm"
                  disabled={busy}
                  onClick={() => void act(() => teamActions.discharge(member.userId))}
                >
                  Discharge
                </button>
              </SiteTooltip>
            )}
            {canRemove &&
              (confirmRemove ? (
                <button
                  type="button"
                  className="site-btn-danger px-3 py-2 text-sm"
                  disabled={busy}
                  onClick={() => void act(() => teamActions.remove(member.userId))}
                >
                  Remove {member.handle}?
                </button>
              ) : (
                <SiteTooltip side="top" content="Takes them out of the team.">
                  <button
                    type="button"
                    className="site-btn-danger px-3 py-2 text-sm"
                    disabled={busy}
                    onClick={() => setConfirmRemove(true)}
                  >
                    Remove from team
                  </button>
                </SiteTooltip>
              ))}
          </div>
        )}

        {assignOptions.length === 0 && !canDischarge && !canRemove && (
          <p className="text-sm text-slate-400">You cannot change this person's post.</p>
        )}

        {error && <p className="site-error-text">{error}</p>}
      </div>
    </AppModal>
  )
}

interface RelinquishModalProps {
  team: CommandTentTeam
  candidates: TeamMember[]
  /** Platoon and squad leaders can also give the post up without handing it over. */
  onStepDown?: () => Promise<{ error?: string }>
  onChanged: () => void
  onClose: () => void
}

export function RelinquishModal({ team, candidates, onStepDown, onChanged, onClose }: RelinquishModalProps) {
  const { busy, error, run } = useRun()
  const [to, setTo] = useState(candidates[0]?.userId ?? '')
  const finish = (ok: boolean) => {
    if (!ok) return
    onChanged()
    onClose()
  }

  return (
    <AppModal
      title="Hand over your post"
      onClose={onClose}
      size="sm"
      footer={
        <div className="flex w-full flex-wrap items-center gap-2">
          {onStepDown && (
            <SiteTooltip side="top" content="Give up your post without choosing who gets it. The next person in line takes over and you stay in your unit.">
              <button
                type="button"
                className="site-btn-ghost mr-auto px-3 py-2 text-sm"
                disabled={busy}
                onClick={() => void run(onStepDown).then(finish)}
              >
                Step down
              </button>
            </SiteTooltip>
          )}
          <CloseButton onClose={onClose} label="Cancel" />
          <button
            type="button"
            className="site-btn-primary px-4 py-2"
            disabled={busy || !to}
            onClick={() => void run(() => teamActions.relinquish(to)).then(finish)}
          >
            Hand over
          </button>
        </div>
      }
    >
      <div className="space-y-2">
        <label className="site-label" htmlFor="ct-relinquish">
          Give your post to
        </label>
        <select
          id="ct-relinquish"
          className="site-input w-full px-3 py-2"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          disabled={busy}
        >
          {candidates.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.handle} ({postLabel(postOf(team, m.userId))})
            </option>
          ))}
        </select>
        {error && <p className="site-error-text">{error}</p>}
      </div>
    </AppModal>
  )
}

interface NameModalProps {
  title: string
  initial?: string
  onSave: (name: string) => Promise<{ error?: string }>
  onDone: () => void
  onClose: () => void
  /** Optional delete, shown on the left of the footer. */
  onDelete?: () => Promise<{ error?: string }>
  deleteLabel?: string
}

export function NameModal({ title, initial = '', onSave, onDone, onClose, onDelete, deleteLabel }: NameModalProps) {
  const { busy, error, run } = useRun()
  const [name, setName] = useState(initial)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const finish = async (fn: () => Promise<{ error?: string }>) => {
    if (await run(fn)) {
      onDone()
      onClose()
    }
  }

  return (
    <AppModal
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <div className="flex w-full flex-wrap items-center gap-2">
          {onDelete && (
            <button
              type="button"
              className="site-btn-danger mr-auto px-3 py-2 text-sm"
              disabled={busy}
              onClick={() => (confirmDelete ? void finish(onDelete) : setConfirmDelete(true))}
            >
              {confirmDelete ? 'Click again to delete' : (deleteLabel ?? 'Delete')}
            </button>
          )}
          <CloseButton onClose={onClose} label="Cancel" />
          <button
            type="submit"
            form="ct-name-form"
            className="site-btn-primary px-4 py-2"
            disabled={busy || !name.trim() || name.trim().length > 40}
          >
            Save
          </button>
        </div>
      }
    >
      <form
        id="ct-name-form"
        className="space-y-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) void finish(() => onSave(name.trim()))
        }}
      >
        <label className="site-label" htmlFor="ct-unit-name">
          Name
        </label>
        <input
          id="ct-unit-name"
          className="site-input w-full px-3 py-2"
          value={name}
          maxLength={40}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          disabled={busy}
        />
        {error && <p className="site-error-text">{error}</p>}
      </form>
    </AppModal>
  )
}

interface ConfirmModalProps {
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => Promise<{ error?: string }>
  onDone: () => void
  onClose: () => void
}

export function ConfirmModal({ title, children, confirmLabel, onConfirm, onDone, onClose }: ConfirmModalProps) {
  const { busy, error, run } = useRun()
  return (
    <AppModal
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <CloseButton onClose={onClose} label="Cancel" />
          <button
            type="button"
            className="site-btn-danger px-4 py-2"
            disabled={busy}
            onClick={() =>
              void run(onConfirm).then((ok) => {
                if (!ok) return
                onDone()
                onClose()
              })
            }
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="space-y-2 text-sm text-slate-300">
        {children}
        {error && <p className="site-error-text">{error}</p>}
      </div>
    </AppModal>
  )
}
