import type { CommandTentTeam } from '../../lib/commandTentTeam'
import {
  childrenOf,
  directivesOf,
  missionOf,
  progressOf,
  taskLabel,
  tasksOf,
  type CommandTentPlan,
  type PlanItem,
} from '../../lib/commandTentPlan'

interface PlanBoardProps {
  team: CommandTentTeam
  plan: CommandTentPlan
}

function Status({ plan, item }: { plan: CommandTentPlan; item: PlanItem }) {
  if (item.completedAt) return <span className="site-badge-green">Done</span>
  const { done, total } = progressOf(plan, item)
  return total > 0 ? <span className="site-badge-slate">{done} / {total}</span> : null
}

/** The published plan, as far as your post lets you see it. */
export default function PlanBoard({ team, plan }: PlanBoardProps) {
  const mission = missionOf(plan)
  const directives = directivesOf(plan).filter((d) => d.publishedAt)
  if (!mission?.publishedAt && directives.length === 0) return null

  const platoonName = (id: string | null) => team.platoons.find((p) => p.id === id)?.name ?? 'No platoon'
  const squadName = (id: string | null) => team.squads.find((s) => s.id === id)?.name ?? 'No squad'

  return (
    <div className="site-section">
      <div className="site-section-header flex flex-wrap items-center gap-2">
        <span className="text-[11px] uppercase tracking-wide text-amber-300/80">Mission</span>
        <h2 className="text-base font-semibold text-white">{mission?.publishedAt ? mission.title : 'Orders'}</h2>
        {mission?.publishedAt && <Status plan={plan} item={mission} />}
      </div>
      {directives.length > 0 && (
        <div className="site-section-body">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {directives.map((d) => {
            const subs = childrenOf(plan, d.id).filter((s) => s.publishedAt)
            return (
              <div key={d.id} className="site-card p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wide text-slate-400">Directive, {platoonName(d.assignedPlatoonId)}</span>
                  <span className="ml-auto">
                    <Status plan={plan} item={d} />
                  </span>
                </div>
                <div className={`text-sm font-semibold ${d.completedAt ? 'text-slate-500 line-through' : 'text-white'}`}>{d.title}</div>
                {subs.length > 0 && (
                  <ul className="mt-2 space-y-2 border-l border-slate-700 pl-3">
                    {subs.map((s) => {
                      const tasks = tasksOf(plan, s.id).filter((t) => t.publishedAt)
                      return (
                        <li key={s.id}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] uppercase tracking-wide text-slate-400">{squadName(s.assignedSquadId)}</span>
                            <span className="ml-auto">
                              <Status plan={plan} item={s} />
                            </span>
                          </div>
                          <div className={`text-sm ${s.completedAt ? 'text-slate-500 line-through' : 'text-slate-100'}`}>{s.title}</div>
                          {tasks.length > 0 && (
                            <ul className="mt-1 space-y-0.5">
                              {tasks.map((t) => {
                                const who = t.assigneeId ? team.members.find((m) => m.userId === t.assigneeId)?.handle : null
                                return (
                                  <li key={t.id} className="flex gap-2 text-xs">
                                    <span className={t.completedAt ? 'text-slate-500 line-through' : 'text-slate-300'}>{taskLabel(t)}</span>
                                    <span className="ml-auto shrink-0 text-slate-500">{who ?? 'Open slot'}</span>
                                  </li>
                                )
                              })}
                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
          </div>
        </div>
      )}
    </div>
  )
}
