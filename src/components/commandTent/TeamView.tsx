import { useEffect, useState, type ReactNode } from 'react'
import SiteTooltip from '../SiteTooltip'
import CommandTentPanel from './CommandTentPanel'
import MySquadSlots from './MySquadSlots'
import OrdersStrip from './OrdersStrip'
import PlanningDrawer from './PlanningDrawer'
import { useCommandTentPlan } from '../../hooks/useCommandTentPlan'
import { notifyNotificationsChanged } from '../../hooks/useNotificationInbox'
import { setAnalyticsSubTool } from '../../lib/analytics'
import { canPlan, canTickTask, ordersFor, planActions, unitOrdersFor } from '../../lib/commandTentPlan'
import PlanBoard from './PlanBoard'
import { ConfirmModal, InviteModal, ManageMemberModal, NameModal, RelinquishModal, type InviteFriend } from './TeamModals'
import type { FriendGroupSection } from '../../lib/friends'
import type { CommandTentFrame, SignalState } from '../../lib/commandTent'
import { siteHud } from '../../lib/siteTheme'
import {
  canDeleteSquad,
  canEditPlatoon,
  canLeadSquad,
  canOpenUnit,
  canRelieve,
  canRenameSquad,
  canStepDownFromSquad,
  holdsLowerPost,
  nextCommander,
  platoonLevel,
  postLabel,
  postOf,
  relinquishCandidates,
  squadLevel,
  teamActions,
  teamPermissions,
  topRow,
  type CommandCard,
  type CommandLevel,
  type CommandTentTeam,
  type TeamMember,
  type TeamPlatoon,
  type TeamSquad,
} from '../../lib/commandTentTeam'

export interface PanelData {
  frame: CommandTentFrame | null
  signal: SignalState
  differentShard: boolean
}

interface TeamViewProps {
  team: CommandTentTeam
  maxMembers: number
  viewerId: string
  /** Live frames for the people the viewer may see; everyone else shows no signal. */
  panelFor: (userId: string) => PanelData
  friendSections: FriendGroupSection<InviteFriend>[]
  selfFooter: ReactNode
  selfSharing: { on: boolean; busy?: boolean; onToggle: () => void }
  onChanged: () => void
}

type Modal =
  | { kind: 'invite' }
  | { kind: 'manage'; member: TeamMember }
  | { kind: 'relinquish' }
  | { kind: 'disband' }
  | { kind: 'step-down' }
  | { kind: 'leave' }
  | { kind: 'add-platoon' }
  | { kind: 'edit-platoon'; platoon: TeamPlatoon }
  | { kind: 'add-squad'; platoon: TeamPlatoon }
  | { kind: 'edit-squad'; squad: TeamSquad }
  | { kind: 'delete-unit'; unit: 'platoon' | 'squad'; id: string; name: string }
  | { kind: 'relieve'; unit: 'platoon' | 'squad'; id: string; name: string; leaderId: string }

interface OpenedLevel {
  kind: 'platoon' | 'squad'
  id: string
  path: string[]
  level: CommandLevel
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] content-start gap-3'
const OPEN_PARAM = 'open'

function readOpenFromUrl(): string[] {
  if (typeof window === 'undefined') return []
  const raw = new URLSearchParams(window.location.search).get(OPEN_PARAM)
  return raw ? raw.split(',').filter(Boolean).slice(0, 2) : []
}

function writeOpenToUrl(open: string[]) {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (open.length) url.searchParams.set(OPEN_PARAM, open.join(','))
  else url.searchParams.delete(OPEN_PARAM)
  window.history.replaceState(window.history.state, '', url)
}

function cardOpens(card: CommandCard): { level: 'platoon' | 'squad'; id: string } | null {
  if (card.kind === 'member') return card.opens ?? null
  if (card.kind === 'open_platoon') return { level: 'platoon', id: card.platoon.id }
  return { level: 'squad', id: card.squad.id }
}

/** The Command view: you, your superior and peers, then the leaders you open, one level at a time. */
export default function TeamView({ team, maxMembers, viewerId, panelFor, friendSections, selfFooter, selfSharing, onChanged }: TeamViewProps) {
  const [modal, setModal] = useState<Modal | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [open, setOpen] = useState<string[]>(readOpenFromUrl)
  const [planning, setPlanning] = useState(false)
  const close = () => setModal(null)

  // Which plan rows you may see follows your post, so reload when the team changes shape.
  const planKey = JSON.stringify([
    team.commanderId,
    team.platoons.map((p) => [p.id, p.leaderId]),
    team.squads.map((s) => [s.id, s.leaderId]),
    team.members.map((m) => [m.userId, m.platoonId, m.squadId]),
  ])
  const { plan, templates, error: planError, refresh: refreshPlan } = useCommandTentPlan(team.id, planKey)
  const mayPlan = canPlan(team, viewerId)

  useEffect(() => {
    setAnalyticsSubTool(planning ? 'planning' : 'team')
  }, [planning])

  useEffect(() => {
    if (!mayPlan) setPlanning(false)
  }, [mayPlan])

  const tickTask = async (taskId: string, done: boolean) => {
    setBusy(true)
    setActionError(null)
    const result = await planActions.setTaskDone(taskId, done)
    setBusy(false)
    if (result.error) setActionError(result.error)
    void refreshPlan()
  }

  const runAction = async (fn: () => Promise<{ error?: string }>) => {
    setBusy(true)
    setActionError(null)
    const result = await fn()
    setBusy(false)
    if (result.error) setActionError(result.error)
    else onChanged()
  }

  const isCommander = team.commanderId === viewerId
  const commander = team.members.find((m) => m.userId === team.commanderId)
  const candidates = relinquishCandidates(team, viewerId)
  const lowerPost = holdsLowerPost(team, viewerId)
  const holdsPost = isCommander || lowerPost
  const successor = isCommander ? nextCommander(team) : null
  const handleOf = (userId: string) => team.members.find((m) => m.userId === userId)?.handle ?? 'This leader'
  const viewerPost = postOf(team, viewerId)
  const ownPlatoon = viewerPost.kind === 'platoon_leader' ? viewerPost.platoon : null
  const ownSquad = viewerPost.kind === 'squad_leader' ? viewerPost.squad : null

  const top = topRow(team, viewerId)
  const opened: OpenedLevel[] = []
  let current = top
  for (const id of open) {
    const card = current.cards.find((c) => cardOpens(c)?.id === id)
    const target = card ? cardOpens(card) : null
    if (!target || !canOpenUnit(team, viewerId, target.level, target.id)) break
    const unit =
      target.level === 'platoon' ? team.platoons.find((p) => p.id === target.id) : team.squads.find((s) => s.id === target.id)
    if (!unit) break
    const path = [...(opened.length ? opened[opened.length - 1].path : []), unit.name]
    current = target.level === 'platoon' ? platoonLevel(team, target.id) : squadLevel(team, target.id)
    opened.push({ kind: target.level, id: target.id, path, level: current })
  }
  const validOpen = opened.map((o) => o.id)
  const openKey = validOpen.join(',')

  useEffect(() => {
    writeOpenToUrl(openKey ? openKey.split(',') : [])
  }, [openKey])

  /** Open a unit at a depth, closing anything below it. Clicking an open unit closes it. */
  const toggleOpen = (depth: number, id: string) => {
    setOpen(validOpen[depth] === id ? validOpen.slice(0, depth) : [...validOpen.slice(0, depth), id])
  }

  const memberFor = (userId: string) => team.members.find((m) => m.userId === userId)

  const openButton = (depth: number, id: string, count: number) => (
    <button
      type="button"
      className={`${validOpen[depth] === id ? 'site-btn-primary' : 'site-btn-secondary'} px-2.5 py-1 text-xs`}
      aria-expanded={validOpen[depth] === id}
      onClick={() => toggleOpen(depth, id)}
    >
      {validOpen[depth] === id ? 'Close' : 'Open'} ({count})
    </button>
  )

  const renderCard = (card: CommandCard, depth: number) => {
    const target = cardOpens(card)
    const openable = target ? canOpenUnit(team, viewerId, target.level, target.id) : false

    if (card.kind !== 'member') {
      const isPlatoon = card.kind === 'open_platoon'
      const name = isPlatoon ? card.platoon.name : card.squad.name
      return (
        <article key={`open-${name}-${target?.id}`} className={`${siteHud.monitor} flex flex-col`} data-state="offline">
          <header className={siteHud.monitorHeader}>
            <span className={siteHud.monitorSignal} data-state="offline" aria-hidden />
            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold uppercase tracking-wide text-slate-300">{name}</h2>
            <span className="text-[11px] uppercase tracking-wide text-slate-500">{isPlatoon ? 'Platoon' : 'Squad'}</span>
          </header>
          <div className="flex flex-1 flex-col gap-1.5 px-3 py-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-orange-300">
              {isPlatoon ? 'Platoon Leader' : 'Squad Leader'}
            </div>
            <div className="text-base font-semibold text-slate-500">Open post</div>
            <div className="mt-auto flex flex-wrap justify-end gap-2 pt-2">
              {card.kind === 'open_platoon' && isCommander && (
                <SiteTooltip side="top" content="You lead this platoon and keep command.">
                  <button
                    type="button"
                    className="site-btn-secondary px-2.5 py-1 text-xs"
                    disabled={busy}
                    onClick={() => void runAction(() => teamActions.leadPlatoon(card.platoon.id))}
                  >
                    Lead this platoon
                  </button>
                </SiteTooltip>
              )}
              {card.kind === 'open_squad' && canLeadSquad(team, viewerId, card.squad) && (
                <SiteTooltip side="top" content="You lead this squad and keep your post.">
                  <button
                    type="button"
                    className="site-btn-secondary px-2.5 py-1 text-xs"
                    disabled={busy}
                    onClick={() => void runAction(() => teamActions.leadSquad(card.squad.id))}
                  >
                    Lead this squad
                  </button>
                </SiteTooltip>
              )}
              {openable && target && openButton(depth, target.id, card.count)}
            </div>
          </div>
        </article>
      )
    }

    const member = memberFor(card.userId)
    if (!member) return null
    const data = panelFor(member.userId)
    const isSelf = member.userId === viewerId
    const perms = isSelf ? null : teamPermissions(team, viewerId, member.userId)
    const canManage = perms && (perms.assignOptions.length > 0 || perms.canDischarge || perms.canRemove)
    const opens = card.opens && openable ? card.opens : null
    return (
      <CommandTentPanel
        key={member.userId}
        dragUserId={isSelf ? undefined : member.userId}
        handle={member.handle}
        frame={data.frame}
        signal={data.signal}
        differentShard={data.differentShard}
        sharing={isSelf ? selfSharing : undefined}
        post={postLabel(postOf(team, member.userId))}
        orders={
          <OrdersStrip
            units={unitOrdersFor(team, plan, member.userId)}
            orders={ordersFor(plan, member.userId)}
            canTick={(task) => canTickTask(team, plan, viewerId, task)}
            onTick={(task, done) => void tickTask(task.id, done)}
            busy={busy}
          />
        }
        footer={
          isSelf || canManage || opens ? (
            <>
              {isSelf && selfFooter}
              {canManage && (
                <button type="button" className="site-btn-secondary px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'manage', member })}>
                  Manage
                </button>
              )}
              {opens && openButton(depth, opens.id, opens.count)}
            </>
          ) : undefined
        }
      />
    )
  }

  const renderLevel = (level: CommandLevel, depth: number, empty: string) => (
    <div className="space-y-3">
      {level.cards.length > 0 ? (
        <div className={GRID}>{level.cards.map((c) => renderCard(c, depth))}</div>
      ) : (
        <div className="text-sm text-slate-500">{empty}</div>
      )}
      {level.unassigned.length > 0 && (
        <details className="site-section">
          <summary className="site-section-header cursor-pointer select-none text-xs font-semibold uppercase tracking-wide text-slate-300">
            Unassigned ({level.unassigned.length})
          </summary>
          <div className="site-section-body">
            <div className={GRID}>{level.unassigned.map((id) => renderCard({ kind: 'member', userId: id }, depth))}</div>
          </div>
        </details>
      )}
    </div>
  )

  const unitActions = (kind: 'platoon' | 'squad', id: string) => {
    if (kind === 'platoon') {
      const platoon = team.platoons.find((p) => p.id === id)
      if (!platoon || !canEditPlatoon(team, viewerId, platoon)) return null
      return (
        <>
          {isCommander && platoon.leaderId !== viewerId && (
            <SiteTooltip side="top" content="You lead this platoon and keep command. Its current leader stays in it, unassigned.">
              <button
                type="button"
                className="site-btn-secondary px-2.5 py-1 text-xs"
                disabled={busy}
                onClick={() => void runAction(() => teamActions.leadPlatoon(platoon.id))}
              >
                Lead this platoon
              </button>
            </SiteTooltip>
          )}
          {isCommander && platoon.leaderId === viewerId && (
            <SiteTooltip side="top" content="Stop leading this platoon. You keep command.">
              <button
                type="button"
                className="site-btn-ghost px-2.5 py-1 text-xs"
                disabled={busy}
                onClick={() => void runAction(() => teamActions.leadPlatoon(null))}
              >
                Step down
              </button>
            </SiteTooltip>
          )}
          {platoon.leaderId && canRelieve(team, viewerId, 'platoon', platoon.id) && (
            <button
              type="button"
              className="site-btn-ghost px-2.5 py-1 text-xs"
              onClick={() =>
                setModal({ kind: 'relieve', unit: 'platoon', id: platoon.id, name: platoon.name, leaderId: platoon.leaderId! })
              }
            >
              Relieve
            </button>
          )}
          <button type="button" className="site-btn-secondary px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'add-squad', platoon })}>
            Add squad
          </button>
          <button type="button" className="site-btn-ghost px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'edit-platoon', platoon })}>
            Rename
          </button>
          {isCommander && (
            <button
              type="button"
              className="site-btn-danger px-2.5 py-1 text-xs"
              onClick={() => setModal({ kind: 'delete-unit', unit: 'platoon', id: platoon.id, name: platoon.name })}
            >
              Delete
            </button>
          )}
        </>
      )
    }
    const squad = team.squads.find((s) => s.id === id)
    if (!squad) return null
    return (
      <>
        {canLeadSquad(team, viewerId, squad) && (
          <SiteTooltip side="top" content="You lead this squad and keep your post. Its current leader stays in the squad as a member.">
            <button
              type="button"
              className="site-btn-secondary px-2.5 py-1 text-xs"
              disabled={busy}
              onClick={() => void runAction(() => teamActions.leadSquad(squad.id))}
            >
              Lead this squad
            </button>
          </SiteTooltip>
        )}
        {canStepDownFromSquad(team, viewerId, squad) && (
          <SiteTooltip side="top" content="Stop leading this squad. You keep your main post.">
            <button
              type="button"
              className="site-btn-ghost px-2.5 py-1 text-xs"
              disabled={busy}
              onClick={() => void runAction(() => teamActions.leadSquad(null))}
            >
              Step down
            </button>
          </SiteTooltip>
        )}
        {squad.leaderId && canRelieve(team, viewerId, 'squad', squad.id) && (
          <button
            type="button"
            className="site-btn-ghost px-2.5 py-1 text-xs"
            onClick={() => setModal({ kind: 'relieve', unit: 'squad', id: squad.id, name: squad.name, leaderId: squad.leaderId! })}
          >
            Relieve
          </button>
        )}
        {canRenameSquad(team, viewerId, squad) && (
          <button type="button" className="site-btn-ghost px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'edit-squad', squad })}>
            Rename
          </button>
        )}
        {canDeleteSquad(team, viewerId, squad) && (
          <button
            type="button"
            className="site-btn-danger px-2.5 py-1 text-xs"
            onClick={() => setModal({ kind: 'delete-unit', unit: 'squad', id: squad.id, name: squad.name })}
          >
            Delete
          </button>
        )}
      </>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {actionError && <div className="site-banner-error">{actionError}</div>}
      {planError && <div className="site-banner-error">{planError}</div>}
      <PlanBoard team={team} plan={plan} />
      <MySquadSlots mode="assign" />
      {planning && (
        <PlanningDrawer
          team={team}
          plan={plan}
          templates={templates}
          viewerId={viewerId}
          onChanged={() => {
            notifyNotificationsChanged()
            void refreshPlan()
          }}
          onClose={() => setPlanning(false)}
        />
      )}
      <div className="site-section">
        <div className="site-section-header flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold text-white">{commander?.handle ?? 'Command Tent'}'s Command Tent</h2>
          <span className="text-xs text-slate-400">
            {team.members.length} / {maxMembers}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            {mayPlan && (
              <SiteTooltip side="top" content="Write the mission plan: directives for platoons, sub-directives for squads, and tasks for people.">
                <button type="button" className="site-btn-accent px-3 py-1.5 text-xs" onClick={() => setPlanning(true)}>
                  Planning
                </button>
              </SiteTooltip>
            )}
            {isCommander && (
              <>
                <button type="button" className="site-btn-primary px-3 py-1.5 text-xs" onClick={() => setModal({ kind: 'invite' })}>
                  Invite
                </button>
                <button type="button" className="site-btn-secondary px-3 py-1.5 text-xs" onClick={() => setModal({ kind: 'add-platoon' })}>
                  Add platoon
                </button>
              </>
            )}
            {ownPlatoon && unitActions('platoon', ownPlatoon.id)}
            {ownSquad && unitActions('squad', ownSquad.id)}
            {holdsPost && (
              <SiteTooltip side="top" content={isCommander ? 'Give command to someone in the team.' : 'Hand your post to a teammate, or step down.'}>
                <button
                  type="button"
                  className="site-btn-secondary px-3 py-1.5 text-xs"
                  onClick={() =>
                    setModal(
                      candidates.length > 0 ? { kind: 'relinquish' } : isCommander ? { kind: 'disband' } : { kind: 'step-down' }
                    )
                  }
                >
                  Relinquish
                </button>
              </SiteTooltip>
            )}
            <button type="button" className="site-btn-danger px-3 py-1.5 text-xs" onClick={() => setModal({ kind: 'leave' })}>
              Leave
            </button>
            {isCommander && (
              <button type="button" className="site-btn-danger px-3 py-1.5 text-xs" onClick={() => setModal({ kind: 'disband' })}>
                Disband
              </button>
            )}
          </div>
        </div>
        <div className="site-section-body">
          {renderLevel(top, 0, isCommander ? 'Add a platoon to start building your team.' : 'No one else here yet.')}
        </div>
      </div>

      {opened.map((o, i) => (
        <div key={o.id} className="site-section">
          <div className="site-section-header flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-white">{o.path.join(' > ')}</h3>
            <span className="text-[11px] uppercase tracking-wide text-slate-500">{o.kind === 'platoon' ? 'Platoon' : 'Squad'}</span>
            <div className="ml-auto flex flex-wrap gap-2">
              {unitActions(o.kind, o.id)}
              <button type="button" className="site-btn-ghost px-2.5 py-1 text-xs" onClick={() => setOpen(validOpen.slice(0, i))}>
                Close
              </button>
            </div>
          </div>
          <div className="site-section-body">
            {renderLevel(o.level, i + 1, o.kind === 'platoon' ? 'No squads yet.' : 'No one in this squad yet.')}
          </div>
        </div>
      ))}

      {modal?.kind === 'invite' && (
        <InviteModal team={team} maxMembers={maxMembers} friendSections={friendSections} onChanged={onChanged} onClose={close} />
      )}
      {modal?.kind === 'manage' && (
        <ManageMemberModal team={team} viewerId={viewerId} member={modal.member} onChanged={onChanged} onClose={close} />
      )}
      {modal?.kind === 'relinquish' && (
        <RelinquishModal
          team={team}
          candidates={candidates}
          onStepDown={lowerPost ? teamActions.stepDown : undefined}
          onChanged={onChanged}
          onClose={close}
        />
      )}
      {modal?.kind === 'step-down' && (
        <ConfirmModal title="Step down?" confirmLabel="Step down" onConfirm={teamActions.stepDown} onDone={onChanged} onClose={close}>
          <p>You give up your post and stay in your unit. The next person in line takes over.</p>
        </ConfirmModal>
      )}
      {modal?.kind === 'delete-unit' && (
        <ConfirmModal
          title={`Delete ${modal.name}?`}
          confirmLabel="Delete"
          onConfirm={() => teamActions.deleteUnit(modal.unit, modal.id)}
          onDone={onChanged}
          onClose={close}
        >
          <p>
            {modal.unit === 'platoon'
              ? 'Everyone in this platoon and its squads becomes unassigned under the Commander.'
              : 'Everyone in this squad becomes unassigned in its platoon.'}
          </p>
        </ConfirmModal>
      )}
      {modal?.kind === 'relieve' && (
        <ConfirmModal
          title={`Relieve ${handleOf(modal.leaderId)}?`}
          confirmLabel="Relieve"
          onConfirm={() => teamActions.relieve(modal.unit, modal.id)}
          onDone={onChanged}
          onClose={close}
        >
          <p>
            {handleOf(modal.leaderId)} no longer leads {modal.name}. They stay in the team and keep any other post they hold.
            The post is left open.
          </p>
        </ConfirmModal>
      )}
      {modal?.kind === 'disband' && (
        <ConfirmModal
          title="Disband this Command Tent?"
          confirmLabel="Disband"
          onConfirm={teamActions.disband}
          onDone={onChanged}
          onClose={close}
        >
          <p>Everyone leaves the team and its platoons and squads are deleted.</p>
          {candidates.length === 0 && <p>There is no one in the team to hand command to.</p>}
        </ConfirmModal>
      )}
      {modal?.kind === 'leave' && (
        <ConfirmModal title="Leave this Command Tent?" confirmLabel="Leave" onConfirm={teamActions.leave} onDone={onChanged} onClose={close}>
          <p>You will need a new invite to come back.</p>
          {isCommander ? (
            successor ? (
              <p>{successor.handle} becomes Commander and keeps the posts they hold.</p>
            ) : (
              <p>You are the only one here, so leaving disbands the team.</p>
            )
          ) : (
            lowerPost && <p>The next person in line takes over your post.</p>
          )}
        </ConfirmModal>
      )}
      {modal?.kind === 'add-platoon' && (
        <NameModal title="Add platoon" onSave={(name) => teamActions.upsertUnit('platoon', name)} onDone={onChanged} onClose={close} />
      )}
      {modal?.kind === 'edit-platoon' && (
        <NameModal
          title="Rename platoon"
          initial={modal.platoon.name}
          onSave={(name) => teamActions.upsertUnit('platoon', name, modal.platoon.id)}
          onDelete={isCommander ? () => teamActions.deleteUnit('platoon', modal.platoon.id) : undefined}
          deleteLabel="Delete platoon"
          onDone={onChanged}
          onClose={close}
        />
      )}
      {modal?.kind === 'add-squad' && (
        <NameModal
          title={`Add squad to ${modal.platoon.name}`}
          onSave={(name) => teamActions.upsertUnit('squad', name, undefined, modal.platoon.id)}
          onDone={onChanged}
          onClose={close}
        />
      )}
      {modal?.kind === 'edit-squad' && (
        <NameModal
          title="Rename squad"
          initial={modal.squad.name}
          onSave={(name) => teamActions.upsertUnit('squad', name, modal.squad.id)}
          onDelete={
            team.platoons.some((p) => p.id === modal.squad.platoonId && canEditPlatoon(team, viewerId, p))
              ? () => teamActions.deleteUnit('squad', modal.squad.id)
              : undefined
          }
          deleteLabel="Delete squad"
          onDone={onChanged}
          onClose={close}
        />
      )}
    </div>
  )
}
