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
  organization: { name: string | null; plan: string | null }
  compute: string | null
  disk: { size_gb?: number; iops?: number; throughput_mibps?: number; type?: string } | null
  api: {
    requestCount: number
    last7Days: DailyCount[]
    totals7d: { auth: number; rest: number; realtime: number; storage: number }
  }
  functionsLast3Hours: number
  topRoutes: TopRoute[]
}

function formatCount(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString() : '0'
}

function dayLabel(timestamp: string): string {
  return timestamp.slice(0, 10)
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
              <Stat label="Plan" value={usage.organization.plan ?? 'Unknown'} />
              <Stat label="Status" value={usage.project.status ?? 'Unknown'} />
              <Stat label="Compute" value={usage.compute ?? 'Unknown'} />
              <Stat
                label="Disk"
                value={usage.disk?.size_gb != null ? usage.disk.size_gb + ' GB' : 'Unknown'}
              />
            </div>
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
              Edge Function invocations in the last 3 hours: {formatCount(usage.functionsLast3Hours)}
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
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-100">Top routes, last 3 hours</h2>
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
