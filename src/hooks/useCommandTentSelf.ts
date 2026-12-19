import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import {
  DEFAULT_SHARE_PREFS,
  exposureBanner,
  parseFrame,
  signalState,
  type CommandTentFrame,
  type CommandTentSharePrefs,
} from '../lib/commandTent'

interface TelemetryRow {
  frame: unknown
  received_at: string
}

interface ClientStatusRow {
  exposure: string | null
  actions_enabled: string | null
}

/**
 * The signed-in member's own telemetry: full frame, share settings and network check.
 * Reads only their own rows. Teammates are never loaded here.
 */
export function useCommandTentSelf() {
  const { user } = useAuth()
  const [frame, setFrame] = useState<CommandTentFrame | null>(null)
  const [receivedAt, setReceivedAt] = useState<string | null>(null)
  const [clientStatus, setClientStatus] = useState<ClientStatusRow | null>(null)
  const [prefs, setPrefs] = useState<CommandTentSharePrefs>(DEFAULT_SHARE_PREFS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const loadedRef = useRef(false)

  const load = useCallback(async () => {
    if (!user?.id) {
      setFrame(null)
      setReceivedAt(null)
      setClientStatus(null)
      setLoading(false)
      return
    }
    if (!loadedRef.current) setLoading(true)
    try {
      const [telemetryRes, statusRes, prefsRes] = await Promise.all([
        supabase
          .from('command_tent_telemetry')
          .select('frame, received_at')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('command_tent_client_status')
          .select('exposure, actions_enabled')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase.from('command_tent_share_prefs').select('*').eq('user_id', user.id).maybeSingle(),
      ])
      if (telemetryRes.error) throw telemetryRes.error
      if (statusRes.error) throw statusRes.error
      if (prefsRes.error) throw prefsRes.error

      const row = telemetryRes.data as TelemetryRow | null
      setFrame(parseFrame(row?.frame))
      setReceivedAt(row?.received_at ?? null)
      setClientStatus((statusRes.data as ClientStatusRow | null) ?? null)
      if (prefsRes.data) {
        setPrefs({ ...DEFAULT_SHARE_PREFS, ...(prefsRes.data as Partial<CommandTentSharePrefs>) })
      }
      setError(null)
    } catch (err) {
      console.error('Command Tent load failed:', err)
      setError('Could not load your telemetry.')
    } finally {
      setLoading(false)
      loadedRef.current = true
    }
  }, [user?.id])

  useEffect(() => {
    void load()
  }, [load])

  // Re-check "No signal" without waiting for a frame.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5_000)
    return () => window.clearInterval(id)
  }, [])

  // Fallback if a Realtime message is missed.
  useEffect(() => {
    if (!user?.id) return
    const id = window.setInterval(() => void load(), 20_000)
    return () => window.clearInterval(id)
  }, [user?.id, load])

  useEffect(() => {
    if (!user?.id) return
    const channel = supabase
      .channel(`command-tent-self-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'command_tent_telemetry', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setFrame(null)
            setReceivedAt(null)
            return
          }
          const row = payload.new as TelemetryRow
          setFrame(parseFrame(row.frame))
          setReceivedAt(row.received_at ?? null)
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'command_tent_client_status', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setClientStatus(null)
            return
          }
          setClientStatus(payload.new as ClientStatusRow)
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void load()
      })
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user?.id, load])

  const savePrefs = useCallback(
    async (next: Partial<CommandTentSharePrefs>) => {
      const previous = prefs
      setPrefs({ ...prefs, ...next })
      setSaving(true)
      const { data, error: rpcError } = await supabase.rpc('set_command_tent_share_prefs', { p_prefs: next })
      setSaving(false)
      if (rpcError) {
        console.error('Command Tent share settings failed:', rpcError)
        setPrefs(previous)
        setError('Could not save your share settings.')
        return
      }
      if (data) setPrefs({ ...DEFAULT_SHARE_PREFS, ...(data as Partial<CommandTentSharePrefs>) })
      setError(null)
    },
    [prefs]
  )

  const signal = useMemo(() => signalState(frame, receivedAt, now), [frame, receivedAt, now])
  const banner = useMemo(() => exposureBanner(clientStatus), [clientStatus])

  return { loading, error, frame, receivedAt, signal, banner, prefs, saving, savePrefs, refresh: load }
}
