import { useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { navMap } from '../lib/navSystems'
import { parseFrame, signalState } from '../lib/commandTent'
import { auecFromFrame, navStartFromFrame } from '../lib/telemetryAutofill'

export interface TelemetryAutofill {
  /** Called once with the quantum point the player is at. */
  onStart?: (pointId: string) => void
  /** Called once with the player's aUEC balance. */
  onAuec?: (auec: number) => void
}

/**
 * Reads the member's own live telemetry once when a page opens and hands back
 * where they are and the aUEC they carry. Stale or missing frames fill nothing.
 */
export function useTelemetryAutofill({ onStart, onAuec }: TelemetryAutofill) {
  const { user, profile, canUseFeature } = useAuth()
  const enabled = Boolean(user?.id && profile?.rsi_handle_verified && canUseFeature('command_tent'))
  const handlers = useRef({ onStart, onAuec })
  handlers.current = { onStart, onAuec }
  const doneFor = useRef<string | null>(null)

  useEffect(() => {
    if (!enabled || !user?.id || doneFor.current === user.id) return
    doneFor.current = user.id
    let cancelled = false
    let finished = false
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('command_tent_telemetry')
          .select('frame, received_at')
          .eq('user_id', user.id)
          .maybeSingle()
        if (cancelled || error || !data) return
        const frame = parseFrame(data.frame)
        if (signalState(frame, data.received_at as string, Date.now()) === 'offline') return
        const pointId = navStartFromFrame(frame, navMap.points)
        if (pointId) handlers.current.onStart?.(pointId)
        const auec = auecFromFrame(frame)
        if (auec != null) handlers.current.onAuec?.(auec)
      } catch {
        // Autofill is a convenience; the fields stay as they were.
      } finally {
        finished = true
      }
    })()
    return () => {
      cancelled = true
      if (!finished) doneFor.current = null
    }
  }, [enabled, user?.id])
}
