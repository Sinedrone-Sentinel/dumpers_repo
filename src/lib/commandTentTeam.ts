import { supabase } from './supabase'

export interface TeamPlatoon {
  id: string
  name: string
  leaderId: string | null
}

export interface TeamSquad {
  id: string
  platoonId: string
  name: string
  leaderId: string | null
}

export interface TeamMember {
  userId: string
  handle: string
  platoonId: string | null
  squadId: string | null
}

export interface TeamInvite {
  id: string
  inviteeId: string
  handle: string
}

export interface InviteToMe {
  id: string
  teamId: string
  fromHandle: string
}

export interface CommandTentTeam {
  id: string
  commanderId: string
  platoons: TeamPlatoon[]
  squads: TeamSquad[]
  members: TeamMember[]
  invites: TeamInvite[]
}

export interface CommandTentTeamState {
  maxMembers: number
  invitesToMe: InviteToMe[]
  team: CommandTentTeam | null
}

export type AssignRole = 'platoon_leader' | 'squad_leader' | 'squad_member' | 'platoon_member' | 'unassigned'
export type UnitKind = 'platoon' | 'squad'

type Json = Record<string, unknown>

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function strOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function list(value: unknown): Json[] {
  return Array.isArray(value) ? (value.filter((v) => v && typeof v === 'object') as Json[]) : []
}

export function parseTeamState(raw: unknown): CommandTentTeamState {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Json
  const teamRaw = data.team && typeof data.team === 'object' ? (data.team as Json) : null
  return {
    maxMembers: typeof data.max_members === 'number' ? data.max_members : 20,
    invitesToMe: list(data.invites_to_me).map((i) => ({
      id: str(i.id),
      teamId: str(i.team_id),
      fromHandle: str(i.from_handle) || 'Member',
    })),
    team: teamRaw
      ? {
          id: str(teamRaw.id),
          commanderId: str(teamRaw.commander_id),
          platoons: list(teamRaw.platoons).map((p) => ({
            id: str(p.id),
            name: str(p.name),
            leaderId: strOrNull(p.leader_id),
          })),
          squads: list(teamRaw.squads).map((s) => ({
            id: str(s.id),
            platoonId: str(s.platoon_id),
            name: str(s.name),
            leaderId: strOrNull(s.leader_id),
          })),
          members: list(teamRaw.members).map((m) => ({
            userId: str(m.user_id),
            handle: str(m.handle) || 'Member',
            platoonId: strOrNull(m.platoon_id),
            squadId: strOrNull(m.squad_id),
          })),
          invites: list(teamRaw.invites).map((i) => ({
            id: str(i.id),
            inviteeId: str(i.invitee_id),
            handle: str(i.handle) || 'Member',
          })),
        }
      : null,
  }
}

async function call(fn: string, args?: Record<string, unknown>): Promise<{ error?: string }> {
  const { error } = await supabase.rpc(fn, args)
  return error ? { error: error.message } : {}
}

export const teamActions = {
  takeCommand: () => call('command_tent_take_command'),
  invite: (target: { userId?: string; rsiHandle?: string }) =>
    call('command_tent_invite', { p_user_id: target.userId ?? null, p_rsi_handle: target.rsiHandle ?? null }),
  respondInvite: (inviteId: string, accept: boolean) =>
    call('command_tent_respond_invite', { p_invite_id: inviteId, p_accept: accept }),
  cancelInvite: (inviteId: string) => call('command_tent_cancel_invite', { p_invite_id: inviteId }),
  upsertUnit: (kind: UnitKind, name: string, id?: string, platoonId?: string) =>
    call('command_tent_upsert_unit', { p_kind: kind, p_name: name, p_id: id ?? null, p_platoon_id: platoonId ?? null }),
  deleteUnit: (kind: UnitKind, id: string) => call('command_tent_delete_unit', { p_kind: kind, p_id: id }),
  assign: (userId: string, role: AssignRole, unitId?: string) =>
    call('command_tent_assign', { p_user_id: userId, p_role: role, p_unit_id: unitId ?? null }),
  /** Commander or platoon leader leading a squad on top of their post; null steps down. */
  leadSquad: (squadId: string | null) => call('command_tent_lead_squad', { p_squad_id: squadId }),
  /** Commander leading a platoon on top of command; null steps down. */
  leadPlatoon: (platoonId: string | null) => call('command_tent_lead_platoon', { p_platoon_id: platoonId }),
  relieve: (kind: 'platoon' | 'squad', id: string) => call('command_tent_relieve', { p_kind: kind, p_id: id }),
  discharge: (userId: string) => call('command_tent_discharge', { p_user_id: userId }),
  remove: (userId: string) => call('command_tent_remove_member', { p_user_id: userId }),
  leave: () => call('command_tent_leave'),
  stepDown: () => call('command_tent_step_down'),
  relinquish: (toUserId: string) => call('command_tent_relinquish', { p_to_user: toUserId }),
  disband: () => call('command_tent_disband'),
  setMaxMembers: (max: number) => call('admin_set_command_tent_max_members', { p_max: max }),
}

export type TeamPost =
  | { kind: 'commander'; platoon: TeamPlatoon | null; alsoLeads: TeamSquad | null }
  | { kind: 'platoon_leader'; platoon: TeamPlatoon; alsoLeads: TeamSquad | null }
  | { kind: 'squad_leader'; squad: TeamSquad; platoon: TeamPlatoon | null }
  | { kind: 'squad_member'; squad: TeamSquad; platoon: TeamPlatoon | null }
  | { kind: 'platoon_member'; platoon: TeamPlatoon }
  | { kind: 'unassigned' }

export function postOf(team: CommandTentTeam, userId: string): TeamPost {
  const ledSquad = team.squads.find((s) => s.leaderId === userId) ?? null
  const led = team.platoons.find((p) => p.leaderId === userId)
  if (team.commanderId === userId) return { kind: 'commander', platoon: led ?? null, alsoLeads: ledSquad }
  if (led) return { kind: 'platoon_leader', platoon: led, alsoLeads: ledSquad }
  const member = team.members.find((m) => m.userId === userId)
  const squad = member?.squadId ? team.squads.find((s) => s.id === member.squadId) : undefined
  if (squad) {
    const platoon = team.platoons.find((p) => p.id === squad.platoonId) ?? null
    return { kind: squad.leaderId === userId ? 'squad_leader' : 'squad_member', squad, platoon }
  }
  const platoon = member?.platoonId ? team.platoons.find((p) => p.id === member.platoonId) : undefined
  if (platoon) return { kind: 'platoon_member', platoon }
  return { kind: 'unassigned' }
}

export function postLabel(post: TeamPost): string {
  switch (post.kind) {
    case 'commander':
      return [
        'Commander',
        post.platoon ? `Platoon Leader, ${post.platoon.name}` : '',
        post.alsoLeads ? `Squad Leader, ${post.alsoLeads.name}` : '',
      ]
        .filter(Boolean)
        .join(' / ')
    case 'platoon_leader':
      return post.alsoLeads
        ? `Platoon Leader, ${post.platoon.name} / Squad Leader, ${post.alsoLeads.name}`
        : `Platoon Leader, ${post.platoon.name}`
    case 'squad_leader':
      return `Squad Leader, ${post.squad.name}`
    case 'squad_member':
      return `${post.squad.name}`
    case 'platoon_member':
      return `${post.platoon.name}, unassigned`
    case 'unassigned':
      return 'Unassigned'
  }
}

export interface AssignOption {
  key: string
  label: string
  role: AssignRole
  unitId?: string
}

/** The moves the viewer may make for one teammate, mirroring the checks in the database. */
export function teamPermissions(team: CommandTentTeam, viewerId: string, targetId: string) {
  const isCommander = team.commanderId === viewerId
  const ledPlatoon = team.platoons.find((p) => p.leaderId === viewerId) ?? null
  const ledSquad = team.squads.find((s) => s.leaderId === viewerId) ?? null
  const target = team.members.find((m) => m.userId === targetId)
  const targetPost = postOf(team, targetId)
  const blocked = !target || targetId === viewerId || targetPost.kind === 'commander'

  const assignOptions: AssignOption[] = []
  if (!blocked) {
    const platoons = isCommander
      ? team.platoons
      : ledPlatoon && target?.platoonId === ledPlatoon.id
        ? [ledPlatoon]
        : []
    for (const p of platoons) {
      if (isCommander) {
        assignOptions.push({ key: `pl-${p.id}`, label: `Platoon Leader of ${p.name}`, role: 'platoon_leader', unitId: p.id })
      }
      for (const s of team.squads.filter((sq) => sq.platoonId === p.id)) {
        assignOptions.push({ key: `sl-${s.id}`, label: `Squad Leader of ${s.name}`, role: 'squad_leader', unitId: s.id })
        assignOptions.push({ key: `sm-${s.id}`, label: `Member of ${s.name}`, role: 'squad_member', unitId: s.id })
      }
      assignOptions.push({ key: `pm-${p.id}`, label: `${p.name}, unassigned`, role: 'platoon_member', unitId: p.id })
    }
    if (isCommander) assignOptions.push({ key: 'un', label: 'Unassigned', role: 'unassigned' })
  }

  let canDischarge = false
  if (!blocked) {
    if (targetPost.kind === 'squad_leader') {
      canDischarge = isCommander || ledPlatoon?.id === targetPost.squad.platoonId
    } else if (targetPost.kind === 'squad_member') {
      canDischarge = isCommander || ledPlatoon?.id === targetPost.squad.platoonId || ledSquad?.id === targetPost.squad.id
    } else if (targetPost.kind === 'platoon_leader') {
      canDischarge = isCommander
    } else if (targetPost.kind === 'platoon_member') {
      canDischarge = isCommander || ledPlatoon?.id === targetPost.platoon.id
    }
  }

  return {
    assignOptions,
    canDischarge,
    canRemove: isCommander && !blocked,
  }
}

export function canEditPlatoon(team: CommandTentTeam, viewerId: string, platoon: TeamPlatoon): boolean {
  return team.commanderId === viewerId || platoon.leaderId === viewerId
}

export function canRenameSquad(team: CommandTentTeam, viewerId: string, squad: TeamSquad): boolean {
  const platoon = team.platoons.find((p) => p.id === squad.platoonId)
  return team.commanderId === viewerId || platoon?.leaderId === viewerId || squad.leaderId === viewerId
}

/** The Commander or the squad's platoon leader. Its people become unassigned in the platoon. */
export function canDeleteSquad(team: CommandTentTeam, viewerId: string, squad: TeamSquad): boolean {
  if (team.commanderId === viewerId) return true
  return team.platoons.some((p) => p.id === squad.platoonId && p.leaderId === viewerId)
}

/** The Commander may lead any squad; a platoon leader a squad in their own platoon. */
export function canLeadSquad(team: CommandTentTeam, viewerId: string, squad: TeamSquad): boolean {
  if (squad.leaderId === viewerId) return false
  if (team.commanderId === viewerId) return true
  return team.platoons.some((p) => p.id === squad.platoonId && p.leaderId === viewerId)
}

/**
 * Relieving is a leadership power, down your own chain only: the Commander relieves any platoon
 * or squad leader; a platoon leader relieves a squad leader in their platoon (the Commander too,
 * when they lead a squad there). Squad leaders and members cannot relieve anyone.
 */
export function canRelieve(team: CommandTentTeam, viewerId: string, kind: 'platoon' | 'squad', id: string): boolean {
  const isCommander = team.commanderId === viewerId
  if (kind === 'platoon') {
    const platoon = team.platoons.find((p) => p.id === id)
    return !!platoon?.leaderId && platoon.leaderId !== viewerId && isCommander
  }
  const squad = team.squads.find((s) => s.id === id)
  if (!squad?.leaderId || squad.leaderId === viewerId) return false
  return isCommander || team.platoons.some((p) => p.id === squad.platoonId && p.leaderId === viewerId)
}

/** A Commander or platoon leader stepping down from a squad they lead on top of their post. */
export function canStepDownFromSquad(team: CommandTentTeam, viewerId: string, squad: TeamSquad): boolean {
  if (squad.leaderId !== viewerId) return false
  return team.commanderId === viewerId || team.platoons.some((p) => p.leaderId === viewerId)
}

export type CommandCard =
  | { kind: 'member'; userId: string; opens?: { level: 'platoon' | 'squad'; id: string; count: number } }
  | { kind: 'open_platoon'; platoon: TeamPlatoon; count: number }
  | { kind: 'open_squad'; squad: TeamSquad; count: number }

export interface CommandLevel {
  cards: CommandCard[]
  /** People with no spot at this level, shown in a collapsed Unassigned section. */
  unassigned: string[]
}

function platoonCount(team: CommandTentTeam, platoon: TeamPlatoon): number {
  return team.members.filter((m) => m.platoonId === platoon.id && m.userId !== platoon.leaderId).length
}

function squadCount(team: CommandTentTeam, squad: TeamSquad): number {
  return team.members.filter((m) => m.squadId === squad.id && m.userId !== squad.leaderId).length
}

/** The Commander opens platoons; the Commander or that platoon's leader opens its squads. */
export function canOpenUnit(team: CommandTentTeam, viewerId: string, level: 'platoon' | 'squad', id: string): boolean {
  if (team.commanderId === viewerId) return true
  if (level === 'platoon') return false
  const squad = team.squads.find((s) => s.id === id)
  return !!squad && team.platoons.some((p) => p.id === squad.platoonId && p.leaderId === viewerId)
}

function squadCards(team: CommandTentTeam, platoonId: string): CommandCard[] {
  return team.squads
    .filter((s) => s.platoonId === platoonId)
    .map((s): CommandCard => {
      const count = squadCount(team, s)
      return s.leaderId
        ? { kind: 'member', userId: s.leaderId, opens: { level: 'squad', id: s.id, count } }
        : { kind: 'open_squad', squad: s, count }
    })
}

function memberCards(ids: (string | null | undefined)[]): CommandCard[] {
  const seen = new Set<string>()
  const cards: CommandCard[] = []
  for (const id of ids) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    cards.push({ kind: 'member', userId: id })
  }
  return cards
}

/** One card per person. Someone who also leads a unit on this row keeps that unit's Open button. */
function dedupeCards(cards: CommandCard[]): CommandCard[] {
  const byUser = new Map<string, CommandCard & { kind: 'member' }>()
  const out: CommandCard[] = []
  for (const c of cards) {
    if (c.kind !== 'member') {
      out.push(c)
      continue
    }
    const kept = byUser.get(c.userId)
    if (!kept) {
      const copy = { ...c }
      byUser.set(c.userId, copy)
      out.push(copy)
    } else if (!kept.opens && c.opens) {
      kept.opens = c.opens
    }
  }
  return out
}

/** Who takes command if the Commander leaves: first platoon's leader, first squad leader, longest member. */
export function nextCommander(team: CommandTentTeam): TeamMember | null {
  const me = team.commanderId
  const byId = (id: string | null | undefined) => (id && id !== me ? team.members.find((m) => m.userId === id) ?? null : null)
  for (const p of team.platoons) {
    const found = byId(p.leaderId)
    if (found) return found
  }
  for (const p of team.platoons) {
    for (const s of team.squads.filter((sq) => sq.platoonId === p.id)) {
      const found = byId(s.leaderId)
      if (found) return found
    }
  }
  return team.members.find((m) => m.userId !== me) ?? null
}

/** Your own monitor, your superior and peers, and your direct reports, by post. */
export function topRow(team: CommandTentTeam, viewerId: string): CommandLevel {
  const me = team.members.find((m) => m.userId === viewerId)
  const ledPlatoon = team.platoons.find((p) => p.leaderId === viewerId)

  if (team.commanderId === viewerId) {
    // The Commander's card opens a platoon they also lead (merged in dedupeCards).
    const cards: CommandCard[] = [{ kind: 'member', userId: viewerId }]
    for (const p of team.platoons) {
      const count = platoonCount(team, p)
      cards.push(
        p.leaderId
          ? { kind: 'member', userId: p.leaderId, opens: { level: 'platoon', id: p.id, count } }
          : { kind: 'open_platoon', platoon: p, count }
      )
    }
    return {
      cards: dedupeCards(cards),
      unassigned: team.members.filter((m) => m.userId !== viewerId && !m.platoonId).map((m) => m.userId),
    }
  }

  if (ledPlatoon) {
    const cards = [
      ...memberCards([viewerId, team.commanderId, ...team.platoons.filter((p) => p.id !== ledPlatoon.id).map((p) => p.leaderId)]),
      ...squadCards(team, ledPlatoon.id),
    ]
    return {
      cards: dedupeCards(cards),
      unassigned: team.members
        .filter((m) => m.platoonId === ledPlatoon.id && !m.squadId && m.userId !== viewerId)
        .map((m) => m.userId),
    }
  }

  const ledSquad = team.squads.find((s) => s.leaderId === viewerId)
  if (ledSquad) {
    const platoon = team.platoons.find((p) => p.id === ledSquad.platoonId)
    return {
      cards: memberCards([
        viewerId,
        platoon?.leaderId,
        ...team.squads.filter((s) => s.platoonId === ledSquad.platoonId && s.id !== ledSquad.id).map((s) => s.leaderId),
        ...team.members.filter((m) => m.squadId === ledSquad.id).map((m) => m.userId),
      ]),
      unassigned: [],
    }
  }

  if (me?.squadId) {
    const squad = team.squads.find((s) => s.id === me.squadId)
    return {
      cards: memberCards([viewerId, squad?.leaderId, ...team.members.filter((m) => m.squadId === me.squadId).map((m) => m.userId)]),
      unassigned: [],
    }
  }
  if (me?.platoonId) {
    const platoon = team.platoons.find((p) => p.id === me.platoonId)
    return { cards: memberCards([viewerId, platoon?.leaderId]), unassigned: [] }
  }
  return { cards: memberCards([viewerId, team.commanderId]), unassigned: [] }
}

/** An opened platoon: its squad leaders (or open posts) and its unassigned people. */
export function platoonLevel(team: CommandTentTeam, platoonId: string): CommandLevel {
  const platoon = team.platoons.find((p) => p.id === platoonId)
  return {
    cards: squadCards(team, platoonId),
    unassigned: team.members
      .filter((m) => m.platoonId === platoonId && !m.squadId && m.userId !== platoon?.leaderId)
      .map((m) => m.userId),
  }
}

/** An opened squad: everyone in it except the leader, whose monitor opened it. */
export function squadLevel(team: CommandTentTeam, squadId: string): CommandLevel {
  const squad = team.squads.find((s) => s.id === squadId)
  return {
    cards: memberCards(team.members.filter((m) => m.squadId === squadId && m.userId !== squad?.leaderId).map((m) => m.userId)),
    unassigned: [],
  }
}

/** A platoon or squad leader (not the Commander), who can step down or hand the post over. */
export function holdsLowerPost(team: CommandTentTeam, viewerId: string): boolean {
  if (team.commanderId === viewerId) return false
  return team.platoons.some((p) => p.leaderId === viewerId) || team.squads.some((s) => s.leaderId === viewerId)
}

/** Commander, platoon leader or squad leader: the people the viewer can hand their post to. */
export function relinquishCandidates(team: CommandTentTeam, viewerId: string): TeamMember[] {
  const others = team.members.filter((m) => m.userId !== viewerId && m.userId !== team.commanderId)
  if (team.commanderId === viewerId) return team.members.filter((m) => m.userId !== viewerId)
  const platoon = team.platoons.find((p) => p.leaderId === viewerId)
  if (platoon) return others.filter((m) => m.platoonId === platoon.id)
  const squad = team.squads.find((s) => s.leaderId === viewerId)
  if (squad) return others.filter((m) => m.squadId === squad.id)
  return []
}
