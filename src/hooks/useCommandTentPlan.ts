import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  parsePlanItem,
  parsePlanTask,
  parsePlanTemplate,
  type CommandTentPlan,
  type PlanTemplate,
} from '../lib/commandTentPlan'

const EMPTY: CommandTentPlan = { items: [], tasks: [] }

/**
 * The team's plan as far as the viewer may see it (row security filters drafts and other units),
 * plus the viewer's own templates. `reloadKey` changes with the viewer's post, since that
 * changes which rows are visible.
 */
export function useCommandTentPlan(teamId: string | null, reloadKey: string) {
  const [plan, setPlan] = useState<CommandTentPlan>(EMPTY)
  const [templates, setTemplates] = useState<PlanTemplate[]>([])
  const [error, setError] = useState<string | null>(null)
  const reloadTimer = useRef<number | null>(null)

  const load = useCallback(async () => {
    if (!teamId) {
      setPlan(EMPTY)
      return
    }
    const [items, tasks, saved] = await Promise.all([
      supabase.from('command_tent_plan_items').select('*').eq('team_id', teamId),
      supabase.from('command_tent_tasks').select('*').eq('team_id', teamId),
      supabase.from('command_tent_plan_templates').select('id, name, updated_at, structure').order('name'),
    ])
    if (items.error || tasks.error) {
      console.error('Command Tent plan failed:', items.error ?? tasks.error)
      setError('Could not load the plan.')
      return
    }
    setPlan({
      items: (items.data ?? []).map((r) => parsePlanItem(r as Record<string, unknown>)),
      tasks: (tasks.data ?? []).map((r) => parsePlanTask(r as Record<string, unknown>)),
    })
    setTemplates((saved.data ?? []).map((r) => parsePlanTemplate(r as Record<string, unknown>)))
    setError(null)
  }, [teamId])

  useEffect(() => {
    void load()
  }, [load, reloadKey])

  useEffect(() => {
    if (!teamId) return
    const queueReload = () => {
      if (reloadTimer.current != null) window.clearTimeout(reloadTimer.current)
      reloadTimer.current = window.setTimeout(() => {
        reloadTimer.current = null
        void load()
      }, 300)
    }
    const filter = `team_id=eq.${teamId}`
    const channel = supabase
      .channel(`command-tent-plan-${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'command_tent_plan_items', filter }, queueReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'command_tent_tasks', filter }, queueReload)
      .subscribe()
    return () => {
      if (reloadTimer.current != null) window.clearTimeout(reloadTimer.current)
      void supabase.removeChannel(channel)
    }
  }, [teamId, load])

  return { plan, templates, error, refresh: load }
}
