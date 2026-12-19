import SiteTooltip from '../SiteTooltip'
import { taskLabel, type Order, type PlanTask } from '../../lib/commandTentPlan'

interface OrdersStripProps {
  orders: Order[]
  canTick: (task: PlanTask) => boolean
  onTick: (task: PlanTask, done: boolean) => void
  busy?: boolean
}

/** A person's published tasks on their monitor. On your own monitor this is your orders list. */
export default function OrdersStrip({ orders, canTick, onTick, busy }: OrdersStripProps) {
  if (orders.length === 0) return null
  return (
    <div className="mt-1 border-t border-slate-700/60 pt-2">
      <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">Orders</div>
      <ul className="space-y-1.5">
        {orders.map(({ task, directive, subDirective }) => {
          const done = Boolean(task.completedAt)
          const tickable = canTick(task)
          return (
            <li key={task.id} className="flex items-start gap-2 text-sm leading-snug">
              {task.kind === 'manual' ? (
                <input
                  type="checkbox"
                  className="site-checkbox mt-0.5"
                  checked={done}
                  disabled={busy || !tickable}
                  aria-label={`Done: ${taskLabel(task)}`}
                  onChange={(e) => onTick(task, e.target.checked)}
                />
              ) : (
                <SiteTooltip side="top" content={task.inRoleNow ? 'In this role right now.' : 'Completes the first time they are in this role.'}>
                  <span
                    className={`mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full ${
                      task.inRoleNow ? 'animate-pulse bg-emerald-400' : done ? 'bg-slate-500' : 'bg-slate-600'
                    }`}
                    aria-hidden
                  />
                </SiteTooltip>
              )}
              <span className="min-w-0 flex-1">
                <span className={done ? 'text-slate-500 line-through' : 'text-slate-100'}>{taskLabel(task)}</span>
                {task.kind === 'role' && task.inRoleNow && (
                  <span className="ml-1.5 text-xs text-emerald-300">In role now</span>
                )}
                {task.note && <span className="block text-xs text-slate-400">{task.note}</span>}
                {(directive || subDirective) && (
                  <span className="block truncate text-[11px] text-slate-500">
                    {[directive, subDirective].filter(Boolean).join(' / ')}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
