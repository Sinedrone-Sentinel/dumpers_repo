import { useCallback, useEffect, useState } from 'react'
import SiteTooltip from '../SiteTooltip'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'

const CLIENT_ID = 'starorg-codex'

export default function StarOrgBlueprintSync() {
  const { user, isApproved, isPending } = useAuth()
  const canManage = Boolean(user && isApproved && !isPending)
  const [active, setActive] = useState(false)
  const [freshKey, setFreshKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const loadStatus = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc('get_my_third_party_api_key_status', {
      p_client_id: CLIENT_ID,
    })
    if (rpcError) throw rpcError
    setActive(Boolean(data && typeof data === 'object' && 'active' in data && data.active))
  }, [])

  useEffect(() => {
    if (!canManage) return
    void loadStatus().catch(() => setError('Could not load blueprint sync status.'))
  }, [canManage, loadStatus])

  const createKey = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const { data, error: rpcError } = await supabase.rpc('issue_third_party_api_key', {
        p_client_id: CLIENT_ID,
      })
      if (rpcError || !data) throw rpcError ?? new Error('No key')
      setFreshKey(String(data))
      setActive(true)
      await navigator.clipboard.writeText(String(data))
    } catch {
      setError('Could not create a sync key.')
    } finally {
      setBusy(false)
    }
  }, [])

  const revokeKey = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const { error: rpcError } = await supabase.rpc('revoke_third_party_api_key', {
        p_client_id: CLIENT_ID,
      })
      if (rpcError) throw rpcError
      setFreshKey(null)
      setActive(false)
    } catch {
      setError('Could not revoke the sync key.')
    } finally {
      setBusy(false)
    }
  }, [])

  if (!canManage) {
    return (
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-white">Blueprint sync</h3>
        <p className="text-sm text-slate-400 leading-relaxed">
          Sign in with an approved account to let StarOrg Codex add blueprints you already own.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-white">Blueprint sync</h3>
      <p className="text-sm text-slate-400 leading-relaxed">
        StarOrg Codex can add blueprints you already own. Create a sync key here and paste it into
        StarOrg Codex. This key cannot run BP Dumper, and your BP Dumper key cannot be used here.
      </p>
      {error ? (
        <p className="site-error-text" role="alert">
          {error}
        </p>
      ) : null}
      {freshKey ? (
        <p className="break-all rounded-lg border border-orange-500/25 bg-slate-950/70 px-3 py-2 font-mono text-xs text-slate-200">
          {freshKey}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <SiteTooltip
          side="top"
          content="Creates a new StarOrg Codex sync key and copies it. Any earlier sync key stops working."
        >
          <button type="button" className="site-btn-primary" disabled={busy} onClick={() => void createKey()}>
            {active ? 'Replace sync key' : 'Create sync key'}
          </button>
        </SiteTooltip>
        {active ? (
          <SiteTooltip side="top" content="StarOrg Codex can no longer add blueprints until you create a new key.">
            <button type="button" className="site-btn-secondary" disabled={busy} onClick={() => void revokeKey()}>
              Revoke sync key
            </button>
          </SiteTooltip>
        ) : null}
      </div>
      {active && !freshKey ? (
        <p className="site-hint">A sync key is active. Create a new one if you need to paste it again.</p>
      ) : null}
    </section>
  )
}
