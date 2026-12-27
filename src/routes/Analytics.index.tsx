import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import FeaturePageLayout from '../components/layout/FeaturePageLayout'

type DailyCount = {
  timestamp: string
  total_auth_requests: number
  total_realtime_requests: number
  total_rest_requests: number
  total_storage_requests: number
}

type TopRoute = {
  method: string
  status: string
  path: string
  count: number
}

type UsagePayload = {
  fetchedAt: string
  project: { name: string; ref: string; status: string | null; region: string | null }
  organization: { name: string | null; plan: string | null; planUnavailable?: boolean }
  compute: string | null
  disk: { size_gb?: number; iops?: number; throughput_mibps?: number; type?: string } | null
  diskUsedBytes: number | null
  diskSizeBytes: number | null
  accounts: {
    registered: number
    pending: number
    members: number
    officers: number
    superAdmins: number
    rsiVerified: number
  }
  activity24h: {
    signedInUsers: number
    logins: number
    signups: number
    tokenRefreshes: number
  }
  api: {
    requestCount: number
    last7Days: DailyCount[]
    totals7d: { auth: number; rest: number; realtime: number; storage: number }
  }
  functionsLast24Hours: number
  topRoutes: TopRoute[]
}

function formatCount(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString() : '0'
}

function dayLabel(timestamp: string): string {
  return timestamp.slice(0, 10)
}

function formatBytes(value: number | null): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return 'Unknown'
  const gb = value / (1024 * 1024 * 1024)
  if (gb >= 1) return gb.toFixed(2) + ' GB'
  return (value / (1024 * 1024)).toFixed(0) + ' MB'
}

function planLabel(usage: UsagePayload): string {
  if (usage.organization.plan) return usage.organization.plan
  if (usage.organization.planUnavailable) return 'Token needs Organization settings read'
  return 'Unknown'
}

export default function AnalyticsRoute() {
  const { isSuperAdmin } = useAuth()
  const [usage, setUsage] = useState<UsagePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadUsage = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('supabase-usage')
      if (invokeError) throw invokeError
      const payload = data as UsagePayload & { error?: string }
      if (payload?.error) throw new Error(payload.error)
      setUsage(payload)
    } catch (err) {
      setUsage(null)
      setError(err instanceof Error ? err.message : 'Could not load usage.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSuperAdmin) {
      setLoading(false)
      return
    }
    void loadUsage()
  }, [isSuperAdmin, loadUsage])

  const dayRows = useMemo(() => usage?.api.last7Days ?? [], [usage])

  if (!isSuperAdmin) {
    return (
      <FeaturePageLayout title="Site Analytics" subtitle="Super-admin access required">
        <p className="text-slate-400">You do not have permission to view site analytics.</p>
      </FeaturePageLayout>
    )
  }

  return (
    <FeaturePageLayout
      title="Site Analytics"
      subtitle="Supabase usage and API traffic for this project"
      actions={
        <button type="button" onClick={() => void loadUsage()} className="site-btn-secondary px-3 py-1.5 text-sm">
          Refresh
        </button>
      }
    >
      {loading && <p className="text-slate-200 py-8 text-center">Loading usage…</p>}
      {error && <div className="mb-4 site-banner-error">{error}</div>}
      {usage && !loading && (
        <div className="space-y-4 text-slate-100">
          <section className="site-surface p-4">
            <h2 className="site-label mb-3 text-slate-200">Project</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Plan" value={planLabel(usage)} />
              <Stat label="Status" value={usage.project.status ?? 'Unknown'} />
              <Stat label="Compute" value={usage.compute ?? 'Unknown'} />
              <Stat
                label="Disk"
                value={
                  usage.diskUsedBytes
                    ? formatBytes(usage.diskUsedBytes) + ' used of ' + (usage.disk?.size_gb != null ? usage.disk.size_gb + ' GB' : formatBytes(usage.diskSizeBytes))
                    : usage.disk?.size_gb != null
                      ? usage.disk.size_gb + ' GB'
                      : 'Unknown'
                }
              />
            </div>
          </section>

          <section className="site-surface p-4">
            <h2 className="site-label mb-3 text-slate-200">Accounts</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Registered users" value={formatCount(usage.accounts?.registered ?? 0)} />
              <Stat label="Members" value={formatCount(usage.accounts?.members ?? 0)} />
              <Stat label="Pending" value={formatCount(usage.accounts?.pending ?? 0)} />
              <Stat label="RSI verified" value={formatCount(usage.accounts?.rsiVerified ?? 0)} />
            </div>
            <p className="mt-3 text-sm text-slate-200">
              Officers: {formatCount(usage.accounts?.officers ?? 0)}. Super-admins: {formatCount(usage.accounts?.superAdmins ?? 0)}.
            </p>
          </section>

          <section className="site-surface p-4">
            <h2 className="site-label mb-3 text-slate-200">Signed-in activity, last 24 hours</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Signed-in users" value={formatCount(usage.activity24h?.signedInUsers ?? 0)} />
              <Stat label="Logins" value={formatCount(usage.activity24h?.logins ?? 0)} />
              <Stat label="Signups" value={formatCount(usage.activity24h?.signups ?? 0)} />
              <Stat label="Session refreshes" value={formatCount(usage.activity24h?.tokenRefreshes ?? 0)} />
            </div>
            <p className="mt-3 text-sm text-slate-200">
              Supabase does not record site page views or anonymous visitor IDs. These counts are signed-in Auth activity only.
            </p>
          </section>

          <section className="site-surface p-4">
            <h2 className="site-label mb-3 text-slate-200">API requests</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Requests counted" value={formatCount(usage.api.requestCount)} />
              <Stat label="REST (7 days)" value={formatCount(usage.api.totals7d.rest)} />
              <Stat label="Auth (7 days)" value={formatCount(usage.api.totals7d.auth)} />
              <Stat label="Realtime (7 days)" value={formatCount(usage.api.totals7d.realtime)} />
            </div>
            <p className="mt-3 text-sm text-slate-200">
              Edge Function invocations in the last 24 hours: {formatCount(usage.functionsLast24Hours ?? 0)}
            </p>
          </section>

          <section className="site-section">
            <div className="site-section-header">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-100">Daily API requests</h2>
            </div>
            <div className="site-table-wrap overflow-hidden rounded-none border-0">
              <table className="site-table text-slate-100">
                <thead>
                  <tr className="text-slate-300">
                    <th className="px-4 py-2 text-left">Day</th>
                    <th className="px-4 py-2 text-right">REST</th>
                    <th className="px-4 py-2 text-right">Auth</th>
                    <th className="px-4 py-2 text-right">Realtime</th>
                    <th className="px-4 py-2 text-right">Storage</th>
                  </tr>
                </thead>
                <tbody>
                  {dayRows.map((row) => (
                    <tr key={row.timestamp}>
                      <td className="px-4 py-2 text-slate-100">{dayLabel(row.timestamp)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-slate-100">{formatCount(row.total_rest_requests)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-slate-100">{formatCount(row.total_auth_requests)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-slate-100">{formatCount(row.total_realtime_requests)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-slate-100">{formatCount(row.total_storage_requests)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="site-section">
            <div className="site-section-header">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-100">Top API routes, last 24 hours</h2>
            </div>
            <div className="site-table-wrap overflow-hidden rounded-none border-0">
              <table className="site-table text-slate-100">
                <thead>
                  <tr className="text-slate-300">
                    <th className="px-4 py-2 text-left">Request</th>
                    <th className="px-4 py-2 text-right">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.topRoutes.map((row) => (
                    <tr key={row.method + row.status + row.path}>
                      <td className="px-4 py-2 font-mono text-xs text-slate-100">
                        {row.method} {row.status} {row.path}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-slate-100">{formatCount(row.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </FeaturePageLayout>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="site-card p-3">
      <p className="text-xs uppercase tracking-wide text-slate-300">{label}</p>
      <p className="mt-1 text-lg font-semibold text-white">{value}</p>
    </div>
  )
}
