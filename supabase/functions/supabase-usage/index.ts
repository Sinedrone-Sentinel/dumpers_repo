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
    const token = Deno.env.get('SUPABASE_MANAGEMENT_TOKEN')?.trim() ?? ''
    const projectRef = Deno.env.get('SUPABASE_PROJECT_REF')?.trim() || projectRefFromUrl(supabaseUrl)
    const orgSlug = Deno.env.get('SUPABASE_ORG_SLUG')?.trim() || ''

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

    const startLogs = isoHoursAgo(3)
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
    const logQs = (sql: string) =>
      '/v1/projects/' + projectRef + '/analytics/endpoints/logs?' +
      new URLSearchParams({
        sql,
        iso_timestamp_start: startLogs,
        iso_timestamp_end: endLogs,
      }).toString()

    const [org, disk, addons, counts7d, requestCount, topRoutes, functionLogs] = await Promise.all([
      slug ? mgmt(token, '/v1/organizations/' + slug) : Promise.resolve({ ok: false, status: 0, data: null }),
      mgmt(token, '/v1/projects/' + projectRef + '/config/disk'),
      mgmt(token, '/v1/projects/' + projectRef + '/billing/addons'),
      mgmt(token, '/v1/projects/' + projectRef + '/analytics/endpoints/usage.api-counts?interval=7day'),
      mgmt(token, '/v1/projects/' + projectRef + '/analytics/endpoints/usage.api-requests-count'),
      mgmt(token, logQs(topSql)),
      mgmt(token, logQs(fnSql)),
    ])

    const orgData = (org.data ?? {}) as { name?: string; plan?: string }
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
        plan: orgData.plan ?? null,
      },
      compute: compute?.variant?.name ?? compute?.variant?.id ?? null,
      disk: diskData ?? null,
      api: {
        requestCount: requestTotal,
        last7Days: countRows,
        totals7d: totals,
      },
      functionsLast3Hours: functionCount,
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
