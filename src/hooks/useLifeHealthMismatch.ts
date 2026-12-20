import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { lifeHealthMismatch, parseFrame, signalState, type CommandTentFrame } from '../lib/commandTent'

const HOLD_MS = 8_000

/**
 * Watches the member's own live frame. Returns downed or dead only after that state
 * and a healthy reading have disagreed for a few seconds, so a real knockdown does not flash it.
 */
export function useLifeHealthMismatch(enabled: boolean): 'downed' | 'dead' | null {
  const { user } = useAuth()
  const [frame, setFrame] = useState<CommandTentFrame | null>(null)
  const [receivedAt, setReceivedAt] = useState<string | null>(null)
  const [held, setHeld] = useState<'downed' | 'dead' | null>(null)

  useEffect(() => {
    if (!enabled || !user?.id) {
      setFrame(null)
      setReceivedAt(null)
      return
    }
    let stopped = false
    const load = async () => {
      const { data, error } = await supabase
        .from('command_tent_telemetry')
        .select('frame, received_at')
        .eq('user_id', user.id)
        .maybeSingle()
      if (stopped || error) return
      setFrame(parseFrame(data?.frame))
      setReceivedAt((data?.received_at as string | undefined) ?? null)
    }
    void load()
    const poll = window.setInterval(() => void load(), 10_000)
    const channel = supabase
      .channel(`command-tent-life-check-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'command_tent_telemetry', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (stopped) return
          if (payload.eventType === 'DELETE') {
            setFrame(null)
            setReceivedAt(null)
            return
          }
          const row = payload.new as { frame?: unknown; received_at?: string }
          setFrame(parseFrame(row.frame))
          setReceivedAt(row.received_at ?? null)
        }
      )
      .subscribe()
    return () => {
      stopped = true
      window.clearInterval(poll)
      void supabase.removeChannel(channel)
    }
  }, [enabled, user?.id])

  useEffect(() => {
    const live = signalState(frame, receivedAt, Date.now()) !== 'offline'
    const mismatch = live ? lifeHealthMismatch(frame) : null
    if (!mismatch) {
      setHeld(null)
      return
    }
    const id = window.setTimeout(() => setHeld(mismatch), HOLD_MS)
    return () => window.clearTimeout(id)
  }, [frame, receivedAt])

  return held
}
