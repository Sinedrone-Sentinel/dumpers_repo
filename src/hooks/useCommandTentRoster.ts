import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { parseFrame, signalState, type CommandTentFrame, type SignalState } from '../lib/commandTent'

export interface RosterMember {
  userId: string
  handle: string
  isSelf: boolean
  isFriend: boolean
  /** In the viewer's team and visible to them by post. */
  isTeammate: boolean
  /** On another copy of the universe than the viewer. */
  differentShard: boolean
  frame: CommandTentFrame | null
  receivedAt: string | null
  signal: SignalState
}

interface RosterRow {
  user_id: string
  handle: string | null
  is_self: boolean
  is_friend?: boolean
  is_teammate?: boolean
  different_shard?: boolean
  frame: unknown
  received_at: string | null
}

interface LiveRow {
  user_id?: string
  frame?: unknown
  received_at?: string | null
}

type StoredMember = Omit<RosterMember, 'signal'>

// Command Tent and My Squad both read the roster. Each mount needs its own
// Realtime channel: reusing one name adds callbacks after subscribe() and
// crashes the page.
let rosterChannelSeq = 0

/** You first, then friends sending telemetry, then everyone else, each group by RSI handle. */
export function sortRoster(members: RosterMember[]): RosterMember[] {
  return [...members].sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1
    const aLive = a.signal === 'offline' ? 1 : 0
    const bLive = b.signal === 'offline' ? 1 : 0
    if (aLive !== bLive) return aLive - bLive
    return a.handle.localeCompare(b.handle, undefined, { sensitivity: 'base' })
  })
}

/** The viewer, accepted friends and the teammates they may see, each with their shared live frame. */
export function useCommandTentRoster() {
  const { user } = useAuth()
  const [members, setMembers] = useState<StoredMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    if (!user?.id) {
      setMembers([])
      setLoading(false)
      return
    }
    const { data, error: rpcError } = await supabase.rpc('get_command_tent_roster')
    setLoading(false)
    if (rpcError) {
      console.error('Command Tent roster failed:', rpcError)
      setError('Could not load your friends and team.')
      return
    }
    const rows = (Array.isArray(data) ? data : []) as RosterRow[]
    setMembers(
      rows.map((r) => ({
        userId: r.user_id,
        handle: r.handle?.trim() || 'Member',
        isSelf: Boolean(r.is_self),
        isFriend: Boolean(r.is_friend),
        isTeammate: Boolean(r.is_teammate),
        differentShard: Boolean(r.different_shard),
        frame: parseFrame(r.frame),
        receivedAt: r.received_at ?? null,
      }))
    )
    setError(null)
  }, [user?.id])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5_000)
    return () => window.clearInterval(id)
  }, [])

  // Picks up friends added or removed while the page is open, and any missed Realtime message.
  useEffect(() => {
    if (!user?.id) return
    const id = window.setInterval(() => void load(), 30_000)
    return () => window.clearInterval(id)
  }, [user?.id, load])

  useEffect(() => {
    if (!user?.id) return
    const channel = supabase
      .channel(`command-tent-roster-${user.id}-${++rosterChannelSeq}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'command_tent_telemetry_live' }, (payload) => {
        const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as LiveRow
        if (!row?.user_id) return
        setMembers((prev) =>
          prev.map((m) =>
            m.userId !== row.user_id
              ? m
              : payload.eventType === 'DELETE'
                ? { ...m, frame: null, receivedAt: null }
                : { ...m, frame: parseFrame(row.frame), receivedAt: row.received_at ?? null }
          )
        )
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void load()
      })
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user?.id, load])

  const roster = useMemo(
    () => sortRoster(members.map((m) => ({ ...m, signal: signalState(m.frame, m.receivedAt, now) }))),
    [members, now]
  )

  return { loading, error, roster, refresh: load }
}
