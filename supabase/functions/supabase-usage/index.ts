import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function projectRefFromUrl(url: string): string {
  try {
    return new URL(url).hostname.split('.')[0] ?? ''
  } catch {
    return ''
  }
}

async function mgmt(token: string, path: string): Promise<{ ok: boolean; status: number; data: unknown }> {
  const res = await fetch('https://api.supabase.com' + path, {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  })
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text.slice(0, 200) }
  }
  return { ok: res.ok, status: res.status, data }
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

async function countExact(
  admin: ReturnType<typeof createClient>,
  table: string,
  filters: Record<string, string | boolean> = {},
): Promise<number> {
  let query = admin.from(table).select('id', { count: 'exact', head: true })
  for (const [key, value] of Object.entries(filters)) {
    query = query.eq(key, value)
  }
  const { count } = await query
  return Number(count ?? 0)
}

async function loadAccountCounts(supabaseUrl: string, serviceKey: string) {
  if (!serviceKey) {
    return { registered: 0, pending: 0, members: 0, officers: 0, superAdmins: 0, rsiVerified: 0 }
  }
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const [registered, pending, members, officers, superAdmins, rsiVerified] = await Promise.all([
    countExact(admin, 'profiles'),
    countExact(admin, 'profiles', { role: 'pending' }),
    countExact(admin, 'profiles', { role: 'member' }),
    countExact(admin, 'profiles', { role: 'officer' }),
    countExact(admin, 'profiles', { role: 'super-admin' }),
    countExact(admin, 'profiles', { rsi_handle_verified: true }),
  ])
  return { registered, pending, members, officers, superAdmins, rsiVerified }
}

function pathFromUrl(url: string): string {
  try {
    const parsed = new URL(url)
    return parsed.pathname
  } catch {
    return url
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const token = Deno.env.get('MANAGEMENT_API_TOKEN')?.trim() ?? ''
    const projectRef = Deno.env.get('USAGE_PROJECT_REF')?.trim() || projectRefFromUrl(supabaseUrl)
    const orgSlug = Deno.env.get('USAGE_ORG_SLUG')?.trim() || ''

    if (!token) {
      return json(503, { error: 'Usage is not configured yet. Ask a site admin to finish setup.' })
    }
    if (!projectRef) {
      return json(503, { error: 'Usage is not configured yet. Ask a site admin to finish setup.' })
    }

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json(401, { error: 'Missing authorization' })

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: userError } = await userClient.auth.getUser()
    if (userError || !user) return json(401, { error: 'Invalid session' })

    const { data: profile } = await userClient.from('profiles').select('role').eq('id', user.id).maybeSingle()
    if ((profile as { role?: string } | null)?.role !== 'super-admin') {
      return json(403, { error: 'Permission denied' })
    }

    const project = await mgmt(token, '/v1/projects/' + projectRef)
    const projectData = (project.data ?? {}) as { organization_id?: string; organization_slug?: string; name?: string; status?: string; region?: string }
    const slug = orgSlug || projectData.organization_slug || projectData.organization_id || ''

    const startLogs = isoHoursAgo(24)
    const endLogs = new Date().toISOString()
    const topSql = [
      "select",
      "  splitByString(' | ', event_message)[1] as method,",
      "  splitByString(' | ', event_message)[2] as status,",
      "  splitByString(' | ', event_message)[3] as url,",
      "  count(*) as count",
      "from logs",
      "where source = 'edge_logs'",
      "group by method, status, url",
      "order by count desc",
      "limit 15",
    ].join(' ')
    const fnSql = "select count(*) as count from logs where source = 'function_edge_logs'"
    const authUsersSql = "select uniqExact(JSONExtractString(event_message, 'auth_audit_event', 'actor_id')) as users from logs where source = 'auth_audit_logs'"
    const authActionsSql = "select JSONExtractString(event_message, 'auth_audit_event', 'action') as action, count(*) as count from logs where source = 'auth_audit_logs' group by action order by count desc"
    const logQs = (sql: string) =>
      '/v1/projects/' + projectRef + '/analytics/endpoints/logs?' +
      new URLSearchParams({
        sql,
        iso_timestamp_start: startLogs,
        iso_timestamp_end: endLogs,
      }).toString()

    const [org, disk, diskUtil, addons, counts7d, requestCount, topRoutes, functionLogs, authUsers, authActions] = await Promise.all([
      slug ? mgmt(token, '/v1/organizations/' + slug) : Promise.resolve({ ok: false, status: 0, data: null }),
      mgmt(token, '/v1/projects/' + projectRef + '/config/disk'),
      mgmt(token, '/v1/projects/' + projectRef + '/config/disk/util'),
      mgmt(token, '/v1/projects/' + projectRef + '/billing/addons'),
      mgmt(token, '/v1/projects/' + projectRef + '/analytics/endpoints/usage.api-counts?interval=7day'),
      mgmt(token, '/v1/projects/' + projectRef + '/analytics/endpoints/usage.api-requests-count'),
      mgmt(token, logQs(topSql)),
      mgmt(token, logQs(fnSql)),
      mgmt(token, logQs(authUsersSql)),
      mgmt(token, logQs(authActionsSql)),
    ])

    const accounts = await loadAccountCounts(supabaseUrl, serviceKey)

    const orgData = (org.ok ? (org.data ?? {}) : {}) as { name?: string; plan?: string }
    const diskData = ((disk.data ?? {}) as { attributes?: Record<string, unknown> }).attributes ?? disk.data
    const addonsData = (addons.data ?? {}) as { selected_addons?: Array<{ type?: string; variant?: { name?: string; id?: string } }> }
    const compute = (addonsData.selected_addons ?? []).find((row) => row.type === 'compute_instance')
    const countRows = Array.isArray((counts7d.data as { result?: unknown } | null)?.result)
      ? ((counts7d.data as { result: Array<Record<string, unknown>> }).result)
      : []
    const totals = countRows.reduce(
      (acc, row) => {
        acc.auth += Number(row.total_auth_requests ?? 0)
        acc.rest += Number(row.total_rest_requests ?? 0)
        acc.realtime += Number(row.total_realtime_requests ?? 0)
        acc.storage += Number(row.total_storage_requests ?? 0)
        return acc
      },
      { auth: 0, rest: 0, realtime: 0, storage: 0 },
    )
    const requestTotal = Array.isArray((requestCount.data as { result?: Array<{ count?: number }> } | null)?.result)
      ? Number((requestCount.data as { result: Array<{ count?: number }> }).result[0]?.count ?? 0)
      : 0
    const routeRows = Array.isArray((topRoutes.data as { result?: unknown } | null)?.result)
      ? ((topRoutes.data as { result: Array<Record<string, unknown>> }).result)
      : []
    const functionCount = Array.isArray((functionLogs.data as { result?: Array<{ count?: number }> } | null)?.result)
      ? Number((functionLogs.data as { result: Array<{ count?: number }> }).result[0]?.count ?? 0)
      : 0
    const signedInUsers24h = Array.isArray((authUsers.data as { result?: Array<{ users?: number }> } | null)?.result)
      ? Number((authUsers.data as { result: Array<{ users?: number }> }).result[0]?.users ?? 0)
      : 0
    const actionRows = Array.isArray((authActions.data as { result?: unknown } | null)?.result)
      ? ((authActions.data as { result: Array<Record<string, unknown>> }).result)
      : []
    const actionCount = (name: string) =>
      Number(actionRows.find((row) => String(row.action ?? '') === name)?.count ?? 0)
    const diskUtilData = (diskUtil.data ?? {}) as { metrics?: { fs_size_bytes?: number; fs_used_bytes?: number; fs_avail_bytes?: number } }
    const plan = typeof orgData.plan === 'string' && orgData.plan.trim() ? orgData.plan : null

    return json(200, {
      fetchedAt: new Date().toISOString(),
      project: {
        name: projectData.name ?? 'Dumpers Repo',
        ref: projectRef,
        status: projectData.status ?? null,
        region: projectData.region ?? null,
      },
      organization: {
        name: orgData.name ?? null,
        plan,
        planUnavailable: !org.ok,
      },
      compute: compute?.variant?.name ?? compute?.variant?.id ?? null,
      disk: diskData ?? null,
      diskUsedBytes: Number(diskUtilData.metrics?.fs_used_bytes ?? 0) || null,
      diskSizeBytes: Number(diskUtilData.metrics?.fs_size_bytes ?? 0) || null,
      accounts,
      activity24h: {
        signedInUsers: signedInUsers24h,
        logins: actionCount('login'),
        signups: actionCount('user_signedup'),
        tokenRefreshes: actionCount('token_refreshed'),
      },
      api: {
        requestCount: requestTotal,
        last7Days: countRows,
        totals7d: totals,
      },
      functionsLast24Hours: functionCount,
      topRoutes: routeRows.map((row) => ({
        method: String(row.method ?? ''),
        status: String(row.status ?? ''),
        path: pathFromUrl(String(row.url ?? '')),
        count: Number(row.count ?? 0),
      })),
    })
  } catch (error) {
    console.error('supabase-usage failed', error instanceof Error ? error.name : 'error')
    return json(500, { error: 'Could not load usage.' })
  }
})
