import { supabase } from './supabase'

const VISITOR_STORAGE_KEY = 'dumpers_visitor_id'
const GEO_RESOLVED_STORAGE_KEY = 'dumpers_analytics_geo_resolved_v1'
const HEARTBEAT_MS = 60_000
const MAX_PING_SECONDS = 300

const SKIP_PATH_PREFIXES = [
  '/analytics',
  '/support-dashboard',
  '/discord-subscribe',
  '/theme-preview',
  '/privacy',
  '/contributor-team',
  '/auth/callback',
]

export type AnalyticsContext = {
  isGuest: boolean
  isSuperAdmin?: boolean
}

type ToolSegment = {
  toolId: string
  subToolId: string
}

let context: AnalyticsContext = { isGuest: false, isSuperAdmin: false }
let currentSegment: ToolSegment | null = null
let segmentStartedAt: number | null = null
let pendingMs = 0
let isDocumentVisible = typeof document !== 'undefined'
  ? document.visibilityState !== 'hidden'
  : true
let initialized = false
let heartbeatTimer: ReturnType<typeof setInterval> | null = null

function isEnabled(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined'
}

function shouldTrack(): boolean {
  return isEnabled() && !context.isSuperAdmin
}

export function getAnalyticsVisitorId(): string {
  let id = localStorage.getItem(VISITOR_STORAGE_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(VISITOR_STORAGE_KEY, id)
  }
  return id
}

function visitorNeedsGeoLookup(visitorId: string): boolean {
  return localStorage.getItem(GEO_RESOLVED_STORAGE_KEY) !== visitorId
}

function markVisitorGeoLookupAttempted(visitorId: string): void {
  localStorage.setItem(GEO_RESOLVED_STORAGE_KEY, visitorId)
}

async function recordAnalyticsPingRpc(payload: {
  visitor_id: string
  tool_id: string
  sub_tool_id: string
  active_seconds: number
  is_guest: boolean
}): Promise<void> {
  await supabase.rpc('record_analytics_ping', {
    p_visitor_id: payload.visitor_id,
    p_tool_id: payload.tool_id,
    p_sub_tool_id: payload.sub_tool_id,
    p_active_seconds: payload.active_seconds,
    p_is_guest: payload.is_guest,
  })
}

/**
 * Routine pings use PostgREST RPC (not Edge). Edge is only for the one-time
 * geo lookup per visitor — IP is available on the function request, not via RPC.
 */
async function recordAnalyticsPing(payload: {
  visitor_id: string
  tool_id: string
  sub_tool_id: string
  active_seconds: number
  is_guest: boolean
  needs_geo: boolean
}): Promise<void> {
  if (payload.needs_geo) {
    const { error } = await supabase.functions.invoke('record-analytics-ping', {
      body: payload,
    })
    // Always mark attempted so a failing Edge path cannot spam invocations every minute.
    markVisitorGeoLookupAttempted(payload.visitor_id)
    if (!error) return
  }

  await recordAnalyticsPingRpc(payload)
}

function normalizeSubTool(subToolId?: string): string {
  return (subToolId ?? '').trim().slice(0, 64)
}

function pathToTool(pathname: string): string | null {
  if (SKIP_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null
  }

  if (pathname === '/' || pathname.startsWith('/blueprints')) return 'blueprints'
  if (pathname.startsWith('/wikelo')) return 'wikelo'
  if (pathname.startsWith('/targets')) return 'mission_tracker'
  if (pathname.startsWith('/resources')) return 'resource_tracker'
  if (pathname.startsWith('/smart-hauler')) return 'smart_hauler'
  if (pathname.startsWith('/mining-tracker')) return 'mining_tracker'
  if (pathname.startsWith('/commodity-lookup')) return 'commodity_lookup'
  if (pathname.startsWith('/shop-cart')) return 'shop_cart'
  if (pathname.startsWith('/ship-shop')) return 'ship_shop'
  if (pathname.startsWith('/loot-finder')) return 'loot_finder'
  if (pathname.startsWith('/executive-hangar')) return 'executive_hangar'
  if (pathname.startsWith('/orders')) return 'custom_orders'
  if (pathname.startsWith('/bazaar')) return 'fulfillment'
  if (pathname.startsWith('/archive')) return 'archive'
  if (pathname.startsWith('/partnership')) return 'partnership'
  if (pathname.startsWith('/contribute')) return 'contribute'
  if (pathname.startsWith('/guest-locked')) return 'guest_locked'
  if (pathname.startsWith('/flight-profile')) return 'flight_profile'
  if (pathname.startsWith('/dumper-apps')) return 'dumper_apps'
  if (pathname.startsWith('/star-map')) return 'star_map'
  if (pathname.startsWith('/command-tent')) return 'command_tent'

  return null
}

function accumulateVisibleTime() {
  if (!segmentStartedAt) return
  pendingMs += Date.now() - segmentStartedAt
  segmentStartedAt = null
}

function startSegmentTimer() {
  if (!shouldTrack() || !currentSegment || !isDocumentVisible) return
  segmentStartedAt = Date.now()
}

async function flushPendingTime() {
  if (!shouldTrack() || !currentSegment) return

  accumulateVisibleTime()
  const seconds = Math.min(Math.round(pendingMs / 1000), MAX_PING_SECONDS)
  pendingMs = 0

  if (seconds <= 0) return

  try {
    const visitorId = getAnalyticsVisitorId()
    const needsGeo = visitorNeedsGeoLookup(visitorId)

    await recordAnalyticsPing({
      visitor_id: visitorId,
      tool_id: currentSegment.toolId,
      sub_tool_id: currentSegment.subToolId,
      active_seconds: seconds,
      is_guest: context.isGuest,
      needs_geo: needsGeo,
    })
  } catch {
    // Analytics must never break the app.
  }
}

function setSegment(toolId: string, subToolId = '') {
  if (!shouldTrack()) return

  const next: ToolSegment = {
    toolId,
    subToolId: normalizeSubTool(subToolId),
  }

  const sameTool =
    currentSegment?.toolId === next.toolId &&
    currentSegment?.subToolId === next.subToolId

  if (sameTool) return

  void flushPendingTime()
  currentSegment = next
  startSegmentTimer()
}

export function trackAnalyticsRoute(pathname: string) {
  const toolId = pathToTool(pathname)
  if (!toolId) {
    void flushPendingTime()
    currentSegment = null
    segmentStartedAt = null
    pendingMs = 0
    return
  }

  setSegment(toolId)
}

export function setAnalyticsSubTool(subToolId: string) {
  if (!currentSegment) return
  setSegment(currentSegment.toolId, subToolId)
}

export function updateAnalyticsContext(next: AnalyticsContext) {
  const wasTracking = shouldTrack()
  context = next
  const nowTracking = shouldTrack()

  if (wasTracking && !nowTracking) {
    void flushPendingTime()
    currentSegment = null
    segmentStartedAt = null
    pendingMs = 0
    return
  }

  if (!wasTracking && nowTracking && currentSegment) {
    startSegmentTimer()
  }
}

function handleVisibilityChange() {
  const visible = document.visibilityState !== 'hidden'
  if (visible === isDocumentVisible) return

  isDocumentVisible = visible

  if (!visible) {
    void flushPendingTime()
    return
  }

  startSegmentTimer()
}

function handlePageHide() {
  void flushPendingTime()
}

export function initAnalytics(getContext: () => AnalyticsContext) {
  if (!isEnabled() || initialized) return
  initialized = true

  const refreshContext = () => updateAnalyticsContext(getContext())
  refreshContext()

  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('pagehide', handlePageHide)

  heartbeatTimer = setInterval(() => {
    refreshContext()
    void flushPendingTime()
    startSegmentTimer()
  }, HEARTBEAT_MS)

  return () => {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    window.removeEventListener('pagehide', handlePageHide)
    if (heartbeatTimer) clearInterval(heartbeatTimer)
    heartbeatTimer = null
    initialized = false
    void flushPendingTime()
  }
}

export const ANALYTICS_TOOL_LABELS: Record<string, string> = {
  blueprints: 'Blueprints',
  wikelo: 'Wikelo',
  mission_tracker: 'Mission Tracker',
  resource_tracker: 'Resource Tracker',
  smart_hauler: 'Smart Hauler',
  mining_tracker: 'Mining Tracker',
  commodity_lookup: 'UEX Lookup',
  shop_cart: 'Shopping Cart',
  ship_shop: "Fuzy's Ship Shop",
  loot_finder: 'Loot Finder',
  executive_hangar: 'Executive Timer',
  custom_orders: 'My Listings',
  fulfillment: 'The Bazaar',
  archive: 'Info Archive',
  partnership: 'Partnership',
  contribute: 'Contribute',
  guest_locked: 'Guest Locked',
  flight_profile: 'Flight Profile',
  dumper_apps: 'Dumper Apps',
  star_map: 'Star Map',
  command_tent: 'Command Tent',
}

export const ANALYTICS_SUB_TOOL_LABELS: Record<string, string> = {
  my_tracker: 'My Tracker',
  browse_missions: 'Browse Missions',
  asd_finder: 'ASD Finder',
  live_tracker: 'Live Tracker',
  monitors: 'Monitors',
  team: 'Team',
  planning: 'Planning',
  my_resources: 'My Resources',
  friends_resources: 'Friends Resources',
  can_craft: 'Can Craft',
  bp_wishlist: 'Crafting Wishlist',
  smart_hauler: 'Smart Hauler',
  site_total: 'Site Total',
  rs_tracker: 'RS Tracker',
  mining_guide: 'Mining Guide',
  ledger: 'Ledgers',
  caves: 'Caves',
  smart_cracker: 'Smart Cracker',
  smart_cracker_advisor: 'Smart Cracker Advisor',
  active: 'Active Orders',
  completed: 'Completed Orders',
  archive: 'Archived Orders',
  fulfillment: 'Sell to Buyers (WTB)',
  store: 'Buy from Sellers (WTS)',
  apply: 'Apply',
  applications: 'Applications',
  manage: 'Manage',
  officer_pending: 'Pending review',
  status: 'Status',
  by_item: 'By Item',
  by_location: 'By Location',
  bp_dumper: 'BP Dumper',
  starorg_strings: 'StarOrg Codex',
  rsi_plus: 'RSI+',
  sc_deck: 'SC Deck',
  welcome: 'Overview',
  components: 'Components',
  ordnance: 'Ordnance',
  factions: 'Factions',
  lore: 'Resource Lore',
  general: 'General Archive',
  overview: 'Systems Overview',
  stanton: 'Stanton',
  pyro: 'Pyro',
  nyx: 'Nyx',
}

export function formatAnalyticsDuration(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes < 60) return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const remMinutes = minutes % 60
  return remMinutes > 0 ? `${hours}h ${remMinutes}m` : `${hours}h`
}
