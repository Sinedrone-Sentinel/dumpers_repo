import { supabase } from './supabase'
import { roleLabel } from './commandTentRoles'
import type { CommandTentTeam, TeamMember } from './commandTentTeam'

export type PlanLevel = 'mission' | 'directive' | 'sub_directive'

export interface PlanItem {
  id: string
  parentId: string | null
  level: PlanLevel
  title: string
  assignedPlatoonId: string | null
  assignedSquadId: string | null
  sortOrder: number
  publishedAt: string | null
  completedAt: string | null
  completedManually: boolean
}

export interface PlanTask {
  id: string
  planItemId: string
  kind: 'role' | 'manual'
  roleKey: string | null
  text: string | null
  note: string | null
  assigneeId: string | null
  sortOrder: number
  publishedAt: string | null
  inRoleNow: boolean
  completedAt: string | null
}

export interface PlanTemplate {
  id: string
  name: string
  updatedAt: string
  /** Keeps the platoons and squads as well as the plan. */
  hasUnits: boolean
}

export interface CommandTentPlan {
  items: PlanItem[]
  tasks: PlanTask[]
}

type Row = Record<string, unknown>

const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)

export function parsePlanItem(row: Row): PlanItem {
  const level = row.level === 'mission' || row.level === 'directive' ? row.level : 'sub_directive'
  return {
    id: String(row.id ?? ''),
    parentId: str(row.parent_id),
    level,
    title: String(row.title ?? ''),
    assignedPlatoonId: str(row.assigned_platoon_id),
    assignedSquadId: str(row.assigned_squad_id),
    sortOrder: Number(row.sort_order ?? 0),
    publishedAt: str(row.published_at),
    completedAt: str(row.completed_at),
    completedManually: Boolean(row.completed_manually_by),
  }
}

export function parsePlanTask(row: Row): PlanTask {
  return {
    id: String(row.id ?? ''),
    planItemId: String(row.plan_item_id ?? ''),
    kind: row.kind === 'role' ? 'role' : 'manual',
    roleKey: str(row.role_key),
    text: str(row.text),
    note: str(row.note),
    assigneeId: str(row.assignee_id),
    sortOrder: Number(row.sort_order ?? 0),
    publishedAt: str(row.published_at),
    inRoleNow: Boolean(row.in_role_now),
    completedAt: str(row.completed_at),
  }
}

export function parsePlanTemplate(row: Row): PlanTemplate {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    updatedAt: String(row.updated_at ?? ''),
    hasUnits: Array.isArray((row.structure as Row | null)?.platoons),
  }
}

async function call(fn: string, args?: Record<string, unknown>): Promise<{ error?: string }> {
  const { error } = await supabase.rpc(fn, args)
  return error ? { error: error.message } : {}
}

export const planActions = {
  upsertItem: (p: { id?: string; level: PlanLevel; parentId?: string | null; title: string; unitId?: string | null }) =>
    call('command_tent_upsert_plan_item', {
      p_id: p.id ?? null,
      p_level: p.level,
      p_parent_id: p.parentId ?? null,
      p_title: p.title,
      p_unit_id: p.unitId ?? null,
    }),
  deleteItem: (id: string) => call('command_tent_delete_plan_item', { p_id: id }),
  setLive: (live: boolean) => call('command_tent_set_plan_live', { p_live: live }),
  setItemDone: (id: string, done: boolean) => call('command_tent_set_plan_item_done', { p_id: id, p_done: done }),
  upsertTask: (p: {
    id?: string
    planItemId: string
    kind: 'role' | 'manual'
    roleKey?: string | null
    text?: string | null
    note?: string | null
  }) =>
    call('command_tent_upsert_task', {
      p_id: p.id ?? null,
      p_plan_item_id: p.planItemId,
      p_kind: p.kind,
      p_role_key: p.roleKey ?? null,
      p_text: p.text ?? null,
      p_note: p.note ?? null,
    }),
  assignTask: (id: string, userId: string | null) => call('command_tent_assign_task', { p_id: id, p_user_id: userId }),
  deleteTask: (id: string) => call('command_tent_delete_task', { p_id: id }),
  setTaskDone: (id: string, done: boolean) => call('command_tent_set_task_done', { p_id: id, p_done: done }),
  saveTemplate: (name: string, includeUnits: boolean) =>
    call('command_tent_save_template', { p_name: name, p_include_units: includeUnits }),
  loadTemplate: (id: string) => call('command_tent_load_template', { p_template_id: id }),
  deleteTemplate: (id: string) => call('command_tent_delete_template', { p_template_id: id }),
}

const byOrder = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder

export function missionOf(plan: CommandTentPlan): PlanItem | null {
  return plan.items.find((i) => i.level === 'mission') ?? null
}

/** Directives under the mission (also when the viewer cannot see the mission itself). */
export function directivesOf(plan: CommandTentPlan): PlanItem[] {
  return plan.items.filter((i) => i.level === 'directive').sort(byOrder)
}

export function childrenOf(plan: CommandTentPlan, itemId: string): PlanItem[] {
  return plan.items.filter((i) => i.parentId === itemId).sort(byOrder)
}

export function tasksOf(plan: CommandTentPlan, subId: string): PlanTask[] {
  return plan.tasks.filter((t) => t.planItemId === subId).sort(byOrder)
}

export function taskLabel(task: PlanTask): string {
  return task.kind === 'role' ? roleLabel(task.roleKey) : task.text ?? ''
}

function parentOf(plan: CommandTentPlan, item: PlanItem): PlanItem | null {
  return item.parentId ? plan.items.find((i) => i.id === item.parentId) ?? null : null
}

function leadsPlatoon(team: CommandTentTeam, viewerId: string, platoonId: string | null): boolean {
  return !!platoonId && team.platoons.some((p) => p.id === platoonId && p.leaderId === viewerId)
}

function leadsSquad(team: CommandTentTeam, viewerId: string, squadId: string | null): boolean {
  return !!squadId && team.squads.some((s) => s.id === squadId && s.leaderId === viewerId)
}

/** Mirrors command_tent_plan_item_editor: the Commander, or a sub-directive's platoon leader. */
export function canEditItem(team: CommandTentTeam, plan: CommandTentPlan, viewerId: string, item: PlanItem): boolean {
  if (team.commanderId === viewerId) return true
  if (item.level !== 'sub_directive') return false
  const directive = parentOf(plan, item)
  return !!directive?.publishedAt && leadsPlatoon(team, viewerId, directive.assignedPlatoonId)
}

/** The Commander, or the platoon leader of a published directive. */
export function canAddSubDirective(team: CommandTentTeam, viewerId: string, directive: PlanItem): boolean {
  if (team.commanderId === viewerId) return true
  return !!directive.publishedAt && leadsPlatoon(team, viewerId, directive.assignedPlatoonId)
}

/** Mirrors command_tent_plan_task_editor. */
export function canEditTasks(team: CommandTentTeam, plan: CommandTentPlan, viewerId: string, sub: PlanItem): boolean {
  if (team.commanderId === viewerId) return true
  const directive = parentOf(plan, sub)
  if (!directive?.publishedAt) return false
  if (leadsPlatoon(team, viewerId, directive.assignedPlatoonId)) return true
  return !!sub.publishedAt && leadsSquad(team, viewerId, sub.assignedSquadId)
}

/** Only an item with nothing under it; the mission completes on its own. */
export function canMarkItemDone(team: CommandTentTeam, plan: CommandTentPlan, viewerId: string, item: PlanItem): boolean {
  if (item.level === 'mission') return false
  if (childrenOf(plan, item.id).length > 0 || tasksOf(plan, item.id).length > 0) return false
  if (item.level === 'directive') {
    return team.commanderId === viewerId || (!!item.publishedAt && leadsPlatoon(team, viewerId, item.assignedPlatoonId))
  }
  return canEditTasks(team, plan, viewerId, item)
}

/** Manual tasks: the assignee or a leader ticks it off; only a leader undoes it. */
export function canTickTask(team: CommandTentTeam, plan: CommandTentPlan, viewerId: string, task: PlanTask): boolean {
  if (task.kind !== 'manual') return false
  const sub = plan.items.find((i) => i.id === task.planItemId)
  const leader = !!sub && canEditTasks(team, plan, viewerId, sub)
  if (task.completedAt) return leader
  return leader || (task.assigneeId === viewerId && !!task.publishedAt)
}

/** People a task under this sub-directive can go to: its squad's members and leader. */
export function assigneeOptions(team: CommandTentTeam, sub: PlanItem): TeamMember[] {
  if (!sub.assignedSquadId) return []
  const squad = team.squads.find((s) => s.id === sub.assignedSquadId)
  return team.members.filter((m) => m.squadId === sub.assignedSquadId || m.userId === squad?.leaderId)
}

export interface Order {
  task: PlanTask
  directive: string | null
  subDirective: string | null
}

/** A person's published tasks, in plan order, with the headings they sit under. */
export function ordersFor(plan: CommandTentPlan, userId: string): Order[] {
  const items = new Map(plan.items.map((i) => [i.id, i]))
  const rank = (task: PlanTask) => {
    const sub = items.get(task.planItemId)
    const directive = sub?.parentId ? items.get(sub.parentId) : undefined
    return [directive?.sortOrder ?? 0, sub?.sortOrder ?? 0, task.sortOrder]
  }
  return plan.tasks
    .filter((t) => t.assigneeId === userId && t.publishedAt)
    .sort((a, b) => {
      const ra = rank(a)
      const rb = rank(b)
      return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2]
    })
    .map((task) => {
      const sub = items.get(task.planItemId)
      const directive = sub?.parentId ? items.get(sub.parentId) : undefined
      return { task, directive: directive?.title ?? null, subDirective: sub?.title ?? null }
    })
}

export interface UnitOrder {
  item: PlanItem
  unit: string
}

/** The published directives and sub-directives a person serves under: their platoon's and their squad's, or the units they lead. */
export function unitOrdersFor(team: CommandTentTeam, plan: CommandTentPlan, userId: string): UnitOrder[] {
  const member = team.members.find((m) => m.userId === userId)
  const platoons = new Set(team.platoons.filter((p) => p.leaderId === userId).map((p) => p.id))
  const squads = new Set(team.squads.filter((s) => s.leaderId === userId).map((s) => s.id))
  if (member?.platoonId) platoons.add(member.platoonId)
  if (member?.squadId) squads.add(member.squadId)
  const out: UnitOrder[] = []
  for (const directive of directivesOf(plan)) {
    if (!directive.publishedAt) continue
    if (directive.assignedPlatoonId && platoons.has(directive.assignedPlatoonId)) {
      out.push({ item: directive, unit: team.platoons.find((p) => p.id === directive.assignedPlatoonId)?.name ?? 'Platoon' })
    }
    for (const sub of childrenOf(plan, directive.id)) {
      if (!sub.publishedAt || !sub.assignedSquadId || !squads.has(sub.assignedSquadId)) continue
      out.push({ item: sub, unit: team.squads.find((s) => s.id === sub.assignedSquadId)?.name ?? 'Squad' })
    }
  }
  return out
}

/** Done / total of what sits directly under an item: tasks for a sub-directive, children otherwise. Published only. */
export function progressOf(plan: CommandTentPlan, item: PlanItem): { done: number; total: number } {
  const parts: { completedAt: string | null }[] =
    item.level === 'sub_directive'
      ? tasksOf(plan, item.id).filter((t) => t.publishedAt)
      : childrenOf(plan, item.id).filter((c) => c.publishedAt)
  return { done: parts.filter((p) => p.completedAt).length, total: parts.length }
}

/** Leaders (and the Commander) get the Planning drawer. */
export function canPlan(team: CommandTentTeam, viewerId: string): boolean {
  return (
    team.commanderId === viewerId ||
    team.platoons.some((p) => p.leaderId === viewerId) ||
    team.squads.some((s) => s.leaderId === viewerId)
  )
}
