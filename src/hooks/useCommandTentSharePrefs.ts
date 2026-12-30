import { useEffect, useSyncExternalStore } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import {
  DEFAULT_SHARE_PREFS,
  DEFAULT_VIEW_PREFS,
  type CommandTentSharePrefs,
  type CommandTentViewPrefs,
} from '../lib/commandTent'

interface ShareState {
  userId: string | null
  prefs: CommandTentSharePrefs
  view: CommandTentViewPrefs
  saving: boolean
  error: string | null
}

// One copy for the whole app, so the Friends menu, your panel and Share settings always agree.
let state: ShareState = { userId: null, prefs: DEFAULT_SHARE_PREFS, view: DEFAULT_VIEW_PREFS, saving: false, error: null }
const listeners = new Set<() => void>()
let channelSeq = 0

function setState(next: Partial<ShareState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function toPrefs(row: unknown): CommandTentSharePrefs {
  const r = (row ?? {}) as Record<string, unknown>
  const out = { ...DEFAULT_SHARE_PREFS, share_fields: { ...DEFAULT_SHARE_PREFS.share_fields } }
  for (const key of Object.keys(out) as (keyof CommandTentSharePrefs)[]) {
    if (key === 'share_fields') continue
    if (typeof r[key] === 'boolean') out[key] = r[key] as boolean
  }
  if (r.share_fields && typeof r.share_fields === 'object' && !Array.isArray(r.share_fields)) {
    out.share_fields = r.share_fields as CommandTentSharePrefs['share_fields']
  }
  return out
}

function toView(row: unknown): CommandTentViewPrefs {
  const r = (row ?? {}) as Record<string, unknown>
  const out = { ...DEFAULT_VIEW_PREFS, view_fields: { ...DEFAULT_VIEW_PREFS.view_fields } }
  for (const key of Object.keys(out) as (keyof CommandTentViewPrefs)[]) {
    if (key === 'view_fields') continue
    if (typeof r[key] === 'boolean') out[key] = r[key] as boolean
  }
  if (r.view_fields && typeof r.view_fields === 'object' && !Array.isArray(r.view_fields)) {
    out.view_fields = r.view_fields as CommandTentViewPrefs['view_fields']
  }
  return out
}

async function load(userId: string) {
  const { data, error } = await supabase.from('command_tent_share_prefs').select('*').eq('user_id', userId).maybeSingle()
  if (state.userId !== userId || state.saving) return
  if (error) {
    console.error('Command Tent share settings failed to load:', error)
    return
  }
  setState({ prefs: toPrefs(data), view: toView(data) })
}

export async function saveCommandTentSharePrefs(next: Partial<CommandTentSharePrefs>): Promise<boolean> {
  const previous = state.prefs
  setState({ prefs: { ...previous, ...next }, saving: true })
  const { data, error } = await supabase.rpc('set_command_tent_share_prefs', { p_prefs: next })
  if (error) {
    console.error('Command Tent share settings failed:', error)
    setState({ prefs: previous, saving: false, error: 'Could not save your share settings.' })
    return false
  }
  setState({ prefs: data ? toPrefs(data) : state.prefs, view: data ? toView(data) : state.view, saving: false, error: null })
  return true
}

export async function saveCommandTentViewPrefs(next: Partial<CommandTentViewPrefs>): Promise<boolean> {
  const previous = state.view
  setState({ view: { ...previous, ...next }, saving: true })
  const { data, error } = await supabase.rpc('set_command_tent_view_prefs', { p_prefs: next })
  if (error) {
    console.error('Command Tent view settings failed:', error)
    setState({ view: previous, saving: false, error: 'Could not save what you see.' })
    return false
  }
  setState({ prefs: data ? toPrefs(data) : state.prefs, view: data ? toView(data) : state.view, saving: false, error: null })
  return true
}

/** The signed-in member's share settings. Pass false to skip loading when they cannot use Command Tent. */
export function useCommandTentSharePrefs(enabled = true) {
  const { user } = useAuth()
  const snap = useSyncExternalStore(subscribe, () => state)
  const userId = enabled ? (user?.id ?? null) : null

  useEffect(() => {
    if (!userId) return
    if (state.userId !== userId) setState({ userId, prefs: DEFAULT_SHARE_PREFS, view: DEFAULT_VIEW_PREFS, error: null })
    void load(userId)
    const channel = supabase
      .channel(`command-tent-share-${userId}-${++channelSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'command_tent_share_prefs', filter: `user_id=eq.${userId}` },
        (payload) => {
          if (payload.eventType === 'DELETE' || state.userId !== userId || state.saving) return
          setState({ prefs: toPrefs(payload.new), view: toView(payload.new) })
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void load(userId)
      })
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [userId])

  return { prefs: snap.prefs, view: snap.view, saving: snap.saving, error: snap.error, save: saveCommandTentSharePrefs, saveView: saveCommandTentViewPrefs }
}
