import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { parseTeamState, type CommandTentTeamState } from '../lib/commandTentTeam'

const TEAM_TABLES = [
  'command_tent_teams',
  'command_tent_platoons',
  'command_tent_squads',
  'command_tent_members',
  'command_tent_invites',
] as const

/** The viewer's Command Tent team (or null) and the invites waiting for them. */
export function useCommandTentTeam() {
  const { user } = useAuth()
  const [state, setState] = useState<CommandTentTeamState>({ maxMembers: 20, invitesToMe: [], team: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const reloadTimer = useRef<number | null>(null)

  const load = useCallback(async () => {
    if (!user?.id) {
      setLoading(false)
      return
    }
    const { data, error: rpcError } = await supabase.rpc('get_command_tent_team')
    setLoading(false)
    if (rpcError) {
      console.error('Command Tent team failed:', rpcError)
      setError('Could not load your Command Tent.')
      return
    }
    setState(parseTeamState(data))
    setError(null)
  }, [user?.id])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!user?.id) return
    const id = window.setInterval(() => void load(), 30_000)
    return () => window.clearInterval(id)
  }, [user?.id, load])

  useEffect(() => {
    if (!user?.id) return
    const queueReload = () => {
      if (reloadTimer.current != null) window.clearTimeout(reloadTimer.current)
      reloadTimer.current = window.setTimeout(() => {
        reloadTimer.current = null
        void load()
      }, 300)
    }
    let channel = supabase.channel(`command-tent-team-${user.id}`)
    for (const table of TEAM_TABLES) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, queueReload)
    }
    channel.subscribe()
    return () => {
      if (reloadTimer.current != null) window.clearTimeout(reloadTimer.current)
      void supabase.removeChannel(channel)
    }
  }, [user?.id, load])

  return { loading, error, ...state, refresh: load }
}
