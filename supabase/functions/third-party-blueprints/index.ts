// Scoped blueprint sync for allowlisted third-party apps.
// Auth: Bearer tp_ key. BP Dumper dr_ keys are rejected.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { resolveBlueprintInput } from './resolveBlueprint.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-client-version',
}

const THIRD_PARTY_KEY_RE = /^tp_[0-9a-f]{48}$/i
const MAX_BATCH = 250
const AMBIGUOUS_DEDUPE_HOURS = 24

type SupabaseAdmin = ReturnType<typeof createClient>

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function clientIpFromRequest(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip')?.trim()
  if (cf) return cf.slice(0, 64)
  const realIp = req.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp.slice(0, 64)
  const xff = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (xff) return xff.slice(0, 64)
  return 'unknown'
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function parseSemver(version: string): number[] {
  const cleaned = version.trim().toLowerCase().replace(/^v/, '')
  const parts: number[] = []
  for (const piece of cleaned.split(/[.+_-]/)) {
    if (!piece) continue
    let digits = ''
    for (const ch of piece) {
      if (ch >= '0' && ch <= '9') digits += ch
      else break
    }
    if (!digits) break
    parts.push(Number.parseInt(digits, 10))
  }
  return parts.length ? parts : [0]
}

function isVersionLessThan(a: string, b: string): boolean {
  const left = parseSemver(a)
  const right = parseSemver(b)
  const len = Math.max(left.length, right.length)
  for (let i = 0; i < len; i++) {
    const l = left[i] ?? 0
    const r = right[i] ?? 0
    if (l < r) return true
    if (l > r) return false
  }
  return false
}

async function checkAuthFailGate(supabase: SupabaseAdmin, clientKey: string): Promise<Response | null> {
  const { data, error } = await supabase.rpc('dumper_check_auth_fail_gate', {
    p_client_key: clientKey,
  })
  if (error) {
    console.warn('dumper_check_auth_fail_gate failed:', error.message)
    return null
  }
  if (data?.blocked) {
    const retry = Number(data.retry_after_sec) || 60
    return new Response(JSON.stringify({ error: 'Too many failed auth attempts', retryAfterSec: retry }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': String(retry) },
    })
  }
  return null
}

async function noteInvokeLimit(
  supabase: SupabaseAdmin,
  userId: string,
  clientId: string,
  kind: 'get' | 'blueprint' | 'sync'
): Promise<Response | null> {
  const { data, error } = await supabase.rpc('third_party_note_invoke', {
    p_user_id: userId,
    p_client_id: clientId,
    p_kind: kind,
  })
  if (error) {
    console.warn('third_party_note_invoke failed:', error.message)
    return jsonResponse({ error: 'Rate limit unavailable' }, 503)
  }
  if (data?.blocked) {
    const retry = Number(data.retry_after_sec) || 60
    return new Response(JSON.stringify({ error: 'Too many sync requests', retryAfterSec: retry }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': String(retry) },
    })
  }
  return null
}

async function noteAuthFailure(supabase: SupabaseAdmin, clientKey: string): Promise<Response | null> {
  const { data, error } = await supabase.rpc('dumper_note_auth_failure', {
    p_client_key: clientKey,
  })
  if (error) {
    console.warn('dumper_note_auth_failure failed:', error.message)
    return null
  }
  if (data?.blocked) {
    const retry = Number(data.retry_after_sec) || 60
    return new Response(JSON.stringify({ error: 'Too many failed auth attempts', retryAfterSec: retry }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': String(retry) },
    })
  }
  return null
}

async function sendUserNotification(
  supabase: SupabaseAdmin,
  userId: string,
  type: string,
  title: string,
  body: string,
  payload: Record<string, unknown>
) {
  const { error } = await supabase.from('user_notifications').insert({
    user_id: userId,
    type,
    title,
    body,
    payload,
  })
  if (error) console.error('Failed to create notification:', error.message)
}

async function hasRecentAmbiguousNotification(
  supabase: SupabaseAdmin,
  userId: string,
  displayName: string
): Promise<boolean> {
  const since = new Date(Date.now() - AMBIGUOUS_DEDUPE_HOURS * 60 * 60 * 1000).toISOString()
  const { data } = await supabase
    .from('user_notifications')
    .select('id')
    .eq('user_id', userId)
    .eq('type', 'third_party_ambiguous_blueprint')
    .is('read_at', null)
    .gte('created_at', since)
    .contains('payload', { displayName })
    .limit(1)
  return (data?.length ?? 0) > 0
}

async function acquireBlueprint(
  supabase: SupabaseAdmin,
  userId: string,
  rawBlueprint: string,
  notify: boolean
): Promise<Record<string, unknown>> {
  const resolved = resolveBlueprintInput(rawBlueprint)
  if (!resolved.ok) {
    if (resolved.error === 'unknown_blueprint') {
      return { success: false, error: 'unknown_blueprint', blueprint: rawBlueprint }
    }
    const displayName = resolved.displayName ?? rawBlueprint
    if (notify) {
      const already = await hasRecentAmbiguousNotification(supabase, userId, displayName)
      if (!already) {
        await sendUserNotification(
          supabase,
          userId,
          'third_party_ambiguous_blueprint',
          'Mark blueprint manually',
          'Could not auto-mark ' + displayName + '. Search for that name on Blueprints and mark the correct variant yourself.',
          {
            displayName,
            rawInput: resolved.rawInput,
            candidates: (resolved.candidates ?? []).map((c) => c.internalName),
            link_to: '/',
            link_label: 'Mark on Blueprints',
          }
        )
      }
    }
    return { success: false, error: 'ambiguous_blueprint', displayName }
  }

  const blueprintId = resolved.internalName
  const blueprintName = resolved.blueprintName
  const { error: insertError } = await supabase
    .from('acquired_blueprints')
    .insert({ user_id: userId, blueprint_id: blueprintId })

  if (insertError && insertError.code !== '23505') throw insertError
  const duplicate = insertError?.code === '23505'

  if (!duplicate) {
    await supabase
      .from('target_list_blueprints')
      .delete()
      .eq('user_id', userId)
      .eq('blueprint_id', blueprintId)
    if (notify) {
      await sendUserNotification(
        supabase,
        userId,
        'third_party_blueprint_acquired',
        'Blueprint acquired',
        blueprintName + ' was added to your acquired blueprints.',
        { blueprintName, internalName: blueprintId, link_to: '/', link_label: 'View Blueprints' }
      )
    }
  }

  return { success: true, blueprint: blueprintId, blueprintName, duplicate }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST' && req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )
    const clientIp = clientIpFromRequest(req)
    const blockedEarly = await checkAuthFailGate(supabase, clientIp)
    if (blockedEarly) return blockedEarly

    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !/^Bearer\s+\S+/i.test(authHeader)) {
      const rateLimited = await noteAuthFailure(supabase, clientIp)
      if (rateLimited) return rateLimited
      return jsonResponse({ error: 'Missing or invalid Authorization header. Provide Bearer <your_sync_key>' }, 401)
    }

    const apiKey = authHeader.replace(/^Bearer\s+/i, '').trim()
    if (!THIRD_PARTY_KEY_RE.test(apiKey)) {
      const rateLimited = await noteAuthFailure(supabase, clientIp)
      if (rateLimited) return rateLimited
      return jsonResponse({ error: 'Invalid sync key' }, 401)
    }

    const keyHash = await sha256Hex(apiKey)
    const { data: keyRow, error: keyError } = await supabase
      .from('third_party_api_keys')
      .select('id, user_id, client_id')
      .eq('key_hash', keyHash)
      .is('revoked_at', null)
      .maybeSingle()

    if (keyError || !keyRow) {
      const rateLimited = await noteAuthFailure(supabase, clientIp)
      if (rateLimited) return rateLimited
      return jsonResponse({ error: 'Invalid sync key' }, 401)
    }

    const { data: clientRow } = await supabase
      .from('third_party_clients')
      .select('id, display_name, min_version, update_url, enabled')
      .eq('id', keyRow.client_id)
      .maybeSingle()

    if (!clientRow?.enabled) {
      return jsonResponse({ error: 'This app is not allowed to sync blueprints' }, 403)
    }

    const { data: banData } = await supabase
      .from('banned_users')
      .select('id')
      .eq('id', keyRow.user_id)
      .maybeSingle()
    if (banData) return jsonResponse({ error: 'User is banned' }, 403)

    const { data: profileData } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', keyRow.user_id)
      .maybeSingle()
    if (!profileData || profileData.role === 'pending') {
      return jsonResponse({ error: 'Account pending approval' }, 403)
    }

    const clientVersion = (req.headers.get('X-Client-Version') ?? '').trim().slice(0, 32)
    if (!clientVersion || isVersionLessThan(clientVersion, clientRow.min_version)) {
      return jsonResponse(
        {
          error: 'update_required',
          minVersion: clientRow.min_version,
          updateUrl: clientRow.update_url,
        },
        426
      )
    }

    await supabase
      .from('third_party_api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', keyRow.id)

    if (req.method === 'GET') {
      const limited = await noteInvokeLimit(supabase, keyRow.user_id, keyRow.client_id, 'get')
      if (limited) return limited
      const { data: bpsData, error: bpsError } = await supabase
        .from('acquired_blueprints')
        .select('blueprint_id')
        .eq('user_id', keyRow.user_id)
      if (bpsError) throw bpsError
      return jsonResponse({
        success: true,
        blueprints: (bpsData ?? []).map((row: { blueprint_id: string }) => row.blueprint_id),
        client: clientRow.id,
        minVersion: clientRow.min_version,
        updateUrl: clientRow.update_url,
      })
    }

    let payload: Record<string, unknown>
    try {
      payload = await req.json()
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload' }, 400)
    }

    const eventType = typeof payload.type === 'string' ? payload.type.trim() : ''
    if (eventType === 'blueprint_received') {
      const limited = await noteInvokeLimit(supabase, keyRow.user_id, keyRow.client_id, 'blueprint')
      if (limited) return limited
      const raw = String(payload.blueprint ?? '').trim()
      if (!raw || raw.length > 200) return jsonResponse({ error: 'Invalid blueprint ID' }, 400)
      const result = await acquireBlueprint(supabase, keyRow.user_id, raw, true)
      const status = result.error === 'unknown_blueprint' ? 400 : result.error === 'ambiguous_blueprint' ? 202 : 200
      return jsonResponse(result, status)
    }

    if (eventType === 'blueprint_sync') {
      const limited = await noteInvokeLimit(supabase, keyRow.user_id, keyRow.client_id, 'sync')
      if (limited) return limited
      const rawList = payload.blueprints
      if (!Array.isArray(rawList)) return jsonResponse({ error: 'blueprints must be an array' }, 400)
      if (rawList.length > MAX_BATCH) return jsonResponse({ error: 'Too many blueprints in one sync' }, 400)

      let added = 0
      let duplicate = 0
      let skipped = 0
      for (const entry of rawList) {
        const raw = String(entry ?? '').trim()
        if (!raw || raw.length > 200) {
          skipped += 1
          continue
        }
        const result = await acquireBlueprint(supabase, keyRow.user_id, raw, false)
        if (result.success && result.duplicate) duplicate += 1
        else if (result.success) added += 1
        else skipped += 1
      }

      if (added > 0) {
        await sendUserNotification(
          supabase,
          keyRow.user_id,
          'third_party_blueprint_sync',
          clientRow.display_name + ' synced blueprints',
          added + ' blueprint' + (added === 1 ? '' : 's') + ' added to your acquired list.',
          { added, duplicate, skipped, client: clientRow.id, link_to: '/', link_label: 'View Blueprints' }
        )
      }

      return jsonResponse({ success: true, added, duplicate, skipped })
    }

    return jsonResponse({ error: 'Unsupported event type' }, 400)
  } catch (error) {
    console.error(error)
    return jsonResponse({ error: 'Server error' }, 500)
  }
})
