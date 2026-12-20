import { useEffect, useState, useSyncExternalStore } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { COMMAND_TENT_STALE_MS } from '../lib/commandTent'

// One watcher for the whole app: when the member's own BP Dumper frame last arrived.
let receivedAt: number | null = null
let watchingUser: string | null = null
let users = 0
let stopWatching: (() => void) | null = null
const listeners = new Set<() => void>()

function setReceivedAt(next: number | null) {
  if (next === receivedAt) return
  receivedAt = next
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function toTime(value: unknown): number | null {
  const at = typeof value === 'string' ? Date.parse(value) : NaN
  return Number.isFinite(at) ? at : null
}

function watch(userId: string): () => void {
  let stopped = false
  const load = async () => {
    const { data, error } = await supabase
      .from('command_tent_telemetry')
      .select('received_at')
      .eq('user_id', userId)
      .maybeSingle()
    if (stopped || error) return
    setReceivedAt(toTime(data?.received_at))
  }
  void load()
  const poll = window.setInterval(() => void load(), 20_000)
  const channel = supabase
    .channel(`command-tent-own-signal-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'command_tent_telemetry', filter: `user_id=eq.${userId}` },
      (payload) => {
        if (stopped) return
        if (payload.eventType === 'DELETE') setReceivedAt(null)
        else setReceivedAt(toTime((payload.new as { received_at?: string }).received_at))
      }
    )
    .subscribe()
  return () => {
    stopped = true
    window.clearInterval(poll)
    void supabase.removeChannel(channel)
  }
}

/**
 * True while BP Dumper is sending this member's telemetry (a frame in the last 30 seconds).
 * Pass false to skip it when they cannot use Command Tent.
 */
export function useOwnTelemetryLive(enabled = true): boolean {
  const { user } = useAuth()
  const userId = enabled ? (user?.id ?? null) : null
  const at = useSyncExternalStore(subscribe, () => receivedAt)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!userId) return
    users += 1
    if (watchingUser !== userId) {
      stopWatching?.()
      setReceivedAt(null)
      watchingUser = userId
      stopWatching = watch(userId)
    }
    return () => {
      users -= 1
      if (users === 0) {
        stopWatching?.()
        stopWatching = null
        watchingUser = null
        setReceivedAt(null)
      }
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    const id = window.setInterval(() => setNow(Date.now()), 5_000)
    return () => window.clearInterval(id)
  }, [userId])

  return Boolean(userId && at != null && now - at <= COMMAND_TENT_STALE_MS)
}
