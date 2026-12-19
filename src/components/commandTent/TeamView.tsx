import { useState, type ReactNode } from 'react'
import SiteTooltip from '../SiteTooltip'
import CommandTentPanel from './CommandTentPanel'
import { ConfirmModal, InviteModal, ManageMemberModal, NameModal, RelinquishModal } from './TeamModals'
import type { CommandTentFrame, SignalState } from '../../lib/commandTent'
import {
  canEditPlatoon,
  canRenameSquad,
  postLabel,
  postOf,
  relinquishCandidates,
  teamActions,
  teamPermissions,
  type CommandTentTeam,
  type TeamMember,
  type TeamPlatoon,
  type TeamSquad,
} from '../../lib/commandTentTeam'

interface PanelData {
  frame: CommandTentFrame | null
  signal: SignalState
}

interface TeamViewProps {
  team: CommandTentTeam
  maxMembers: number
  viewerId: string
  /** Live frames for the viewer and the friends they can see. */
  panelFor: (userId: string) => PanelData
  friends: { userId: string; handle: string }[]
  selfFooter: ReactNode
  onChanged: () => void
}

type Modal =
  | { kind: 'invite' }
  | { kind: 'manage'; member: TeamMember }
  | { kind: 'relinquish' }
  | { kind: 'disband' }
  | { kind: 'leave' }
  | { kind: 'add-platoon' }
  | { kind: 'edit-platoon'; platoon: TeamPlatoon }
  | { kind: 'add-squad'; platoon: TeamPlatoon }
  | { kind: 'edit-squad'; squad: TeamSquad }

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] content-start gap-3'

function UnitHeader({ title, kind, children }: { title: string; kind: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-white">{title}</h3>
      <span className="text-[11px] uppercase tracking-wide text-slate-500">{kind}</span>
      <div className="ml-auto flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

/** A Command Tent team: Command, then each platoon with its squads. */
export default function TeamView({ team, maxMembers, viewerId, panelFor, friends, selfFooter, onChanged }: TeamViewProps) {
  const [modal, setModal] = useState<Modal | null>(null)
  const close = () => setModal(null)
  const isCommander = team.commanderId === viewerId
  const commander = team.members.find((m) => m.userId === team.commanderId)
  const candidates = relinquishCandidates(team, viewerId)
  const holdsPost = candidates.length > 0 || isCommander

  const panel = (member: TeamMember) => {
    const data = panelFor(member.userId)
    const isSelf = member.userId === viewerId
    const perms = isSelf ? null : teamPermissions(team, viewerId, member.userId)
    const canManage = perms && (perms.assignOptions.length > 0 || perms.canDischarge || perms.canRemove)
    return (
      <CommandTentPanel
        key={member.userId}
        handle={member.handle}
        frame={data.frame}
        signal={data.signal}
        post={postLabel(postOf(team, member.userId))}
        footer={
          isSelf ? (
            selfFooter
          ) : canManage ? (
            <button type="button" className="site-btn-secondary px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'manage', member })}>
              Manage
            </button>
          ) : undefined
        }
      />
    )
  }

  const teamUnassigned = team.members.filter((m) => m.userId !== team.commanderId && !m.platoonId)

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <div className="site-section">
        <div className="site-section-header flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold text-white">{commander?.handle ?? 'Command Tent'}'s Command Tent</h2>
          <span className="text-xs text-slate-400">
            {team.members.length} / {maxMembers}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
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
            {holdsPost && (
              <SiteTooltip side="top" content="Give your post to someone in the team.">
                <button
                  type="button"
                  className="site-btn-secondary px-3 py-1.5 text-xs"
                  onClick={() => setModal(candidates.length > 0 ? { kind: 'relinquish' } : { kind: 'disband' })}
                >
                  Relinquish
                </button>
              </SiteTooltip>
            )}
            {isCommander ? (
              <button type="button" className="site-btn-danger px-3 py-1.5 text-xs" onClick={() => setModal({ kind: 'disband' })}>
                Disband
              </button>
            ) : (
              <button type="button" className="site-btn-danger px-3 py-1.5 text-xs" onClick={() => setModal({ kind: 'leave' })}>
                Leave
              </button>
            )}
          </div>
        </div>
        <div className="site-section-body">
          <div className={GRID}>
            {commander && panel(commander)}
            {teamUnassigned.map(panel)}
          </div>
        </div>
      </div>

      {team.platoons.map((platoon) => {
        const leader = team.members.find((m) => m.userId === platoon.leaderId)
        const loose = team.members.filter((m) => m.platoonId === platoon.id && !m.squadId && m.userId !== platoon.leaderId)
        const squads = team.squads.filter((s) => s.platoonId === platoon.id)
        const editable = canEditPlatoon(team, viewerId, platoon)
        return (
          <div key={platoon.id} className="site-section">
            <div className="site-section-header">
              <UnitHeader title={platoon.name} kind="Platoon">
                {editable && (
                  <>
                    <button type="button" className="site-btn-secondary px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'add-squad', platoon })}>
                      Add squad
                    </button>
                    <button type="button" className="site-btn-ghost px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'edit-platoon', platoon })}>
                      Rename
                    </button>
                  </>
                )}
              </UnitHeader>
            </div>
            <div className="site-section-body space-y-4">
              {(leader || loose.length > 0) && (
                <div className={GRID}>
                  {leader && panel(leader)}
                  {loose.map(panel)}
                </div>
              )}
              {squads.map((squad) => {
                const squadLeader = team.members.find((m) => m.userId === squad.leaderId)
                const members = team.members.filter((m) => m.squadId === squad.id && m.userId !== squad.leaderId)
                return (
                  <div key={squad.id} className="space-y-2 border-l-2 border-slate-700 pl-3">
                    <UnitHeader title={squad.name} kind="Squad">
                      {canRenameSquad(team, viewerId, squad) && (
                        <button type="button" className="site-btn-ghost px-2.5 py-1 text-xs" onClick={() => setModal({ kind: 'edit-squad', squad })}>
                          Rename
                        </button>
                      )}
                    </UnitHeader>
                    {squadLeader || members.length > 0 ? (
                      <div className={GRID}>
                        {squadLeader && panel(squadLeader)}
                        {members.map(panel)}
                      </div>
                    ) : (
                      <div className="text-sm text-slate-500">No one in this squad yet.</div>
                    )}
                  </div>
                )
              })}
              {!leader && loose.length === 0 && squads.length === 0 && (
                <div className="text-sm text-slate-500">No one in this platoon yet.</div>
              )}
            </div>
          </div>
        )
      })}

      {modal?.kind === 'invite' && (
        <InviteModal team={team} maxMembers={maxMembers} friends={friends} onChanged={onChanged} onClose={close} />
      )}
      {modal?.kind === 'manage' && (
        <ManageMemberModal team={team} viewerId={viewerId} member={modal.member} onChanged={onChanged} onClose={close} />
      )}
      {modal?.kind === 'relinquish' && (
        <RelinquishModal team={team} candidates={candidates} onChanged={onChanged} onClose={close} />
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
