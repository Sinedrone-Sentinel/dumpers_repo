import type { UserRole } from '../lib/supabase'
import {
  canUseFeature,
  type FeatureId,
  type VisibilityContext,
} from '../lib/featureAccess'

export interface AppNavItem {
  id: string
  label: string
  path: string
  icon?: string
  featureId?: FeatureId
  minRole?: UserRole
  /** Hidden from guests and members until the page is opened up. */
  officerOnly?: boolean
  /** Hidden from everyone except super-admins while the page is being tested. */
  superAdminOnly?: boolean
  /** Nested child items (for expandable menus) */
  children?: AppNavItem[]
}

export interface NavGroup {
  id: string
  label: string
  items: AppNavItem[]
}

export const APP_NAV_ITEMS: AppNavItem[] = [
  {
    id: 'blueprints',
    label: 'Blueprints',
    path: '/',
    icon: 'blueprints',
    featureId: 'blueprints_browse',
    minRole: 'member',
  },
  {
    id: 'wikelo',
    label: 'Wikelo',
    path: '/wikelo',
    icon: 'wikelo',
    featureId: 'wikelo_browse',
    minRole: 'member',
  },
  {
    id: 'targets',
    label: 'Mission Tracker',
    path: '/targets',
    icon: 'target',
    featureId: 'target_bp_list',
    minRole: 'member',
  },
  {
    id: 'resource-tracker',
    label: 'Resource Tracker',
    path: '/resources',
    icon: 'resources',
    featureId: 'resource_tracker',
    minRole: 'member',
  },
  {
    id: 'smart-hauler',
    label: 'Smart Hauler',
    path: '/smart-hauler',
    icon: 'hauler',
    featureId: 'smart_hauler',
  },
  {
    id: 'mining-tracker',
    label: 'Mining Tracker',
    path: '/mining-tracker',
    icon: 'mining',
    featureId: 'mining_tracker',
    minRole: 'member',
  },
  {
    id: 'commodity-lookup',
    label: 'UEX Lookup',
    path: '/commodity-lookup',
    icon: 'shop',
    featureId: 'commodity_lookup',
    minRole: 'member',
  },
  {
    id: 'custom-orders',
    label: 'My Listings',
    path: '/orders',
    icon: 'orders',
    featureId: 'custom_orders',
  },
  {
    id: 'fulfillment',
    label: 'The Bazaar',
    path: '/bazaar',
    icon: 'fulfillment',
    featureId: 'fulfillment',
  },
  {
    id: 'loot-finder',
    label: 'Loot Finder',
    path: '/loot-finder',
    icon: 'loot',
    featureId: 'loot_finder',
  },
  {
    id: 'executive-hangar',
    label: 'Executive Timer',
    path: '/executive-hangar',
    icon: 'hangar',
    featureId: 'executive_hangar',
  },
  {
    id: 'dumper-apps',
    label: 'Dumper Apps',
    path: '/dumper-apps',
    icon: 'dumper',
    featureId: 'dumper_apps',
  },
  {
    id: 'ship-shop',
    label: "Fuzy's Ship Shop",
    path: '/ship-shop',
    icon: 'ship',
    featureId: 'ship_shop',
  },
  {
    id: 'star-map',
    label: 'Star Map',
    path: '/star-map',
    icon: 'starmap',
    featureId: 'star_map',
  },
  {
    id: 'command-tent',
    label: 'Command Tent',
    path: '/command-tent',
    icon: 'target',
    featureId: 'command_tent',
    officerOnly: true,
  },
  {
    id: 'archive',
    label: 'Info Archive',
    path: '/archive',
    icon: 'archive',
    featureId: 'archive_browse',
    children: [
      { id: 'archive-welcome', label: 'Overview', path: '/archive', icon: 'home' },
      { id: 'archive-components', label: 'Components', path: '/archive?section=components', icon: 'components' },
      { id: 'archive-ordnance', label: 'Ordnance', path: '/archive?section=ordnance', icon: 'ordnance' },
      { id: 'archive-factions', label: 'Factions', path: '/archive?section=factions', icon: 'factions' },
      { id: 'archive-lore', label: 'Resource Lore', path: '/archive?section=lore', icon: 'book' },
      { id: 'archive-general', label: 'General Info', path: '/archive?section=general', icon: 'info' },
    ],
  },
]

/** Navigation group definitions for sidebar */
export const NAV_GROUPS: { id: string; label: string; itemIds: string[] }[] = [
  {
    id: 'core',
    label: 'Core',
    itemIds: ['blueprints', 'wikelo', 'targets', 'resource-tracker', 'smart-hauler', 'mining-tracker'],
  },
  {
    id: 'tools',
    label: 'Tools',
    itemIds: [
      'star-map',
      'command-tent',
      'ship-shop',
      'fulfillment',
      'custom-orders',
      'commodity-lookup',
      'loot-finder',
      'executive-hangar',
      'dumper-apps',
    ],
  },
  {
    id: 'reference',
    label: 'Reference',
    itemIds: ['archive'],
  },
]

export function canSeeNavItem(
  item: AppNavItem,
  ctx: VisibilityContext,
  canAccess: (minRole: UserRole) => boolean
): boolean {
  if (item.superAdminOnly) return ctx.isSuperAdmin
  if (item.officerOnly) return canAccess('officer')

  // Guests see the full menu — locked items show a preview page when clicked
  if (ctx.isGuestPreview) return true

  if (item.featureId) {
    return canUseFeature(item.featureId, ctx)
  }

  return canAccess(item.minRole ?? 'member')
}

export function isNavItemLocked(
  item: AppNavItem,
  ctx: VisibilityContext,
  canAccess: (minRole: UserRole) => boolean
): boolean {
  if (!ctx.isGuestPreview) return false

  if (item.featureId) {
    return !canUseFeature(item.featureId, ctx)
  }

  return !canAccess(item.minRole ?? 'member')
}

export function getVisibleNavItems(
  ctx: VisibilityContext,
  canAccess: (minRole: UserRole) => boolean
): AppNavItem[] {
  return APP_NAV_ITEMS.filter((item) => canSeeNavItem(item, ctx, canAccess))
}

/** Get grouped navigation items for sidebar display */
export function getVisibleNavGroups(
  ctx: VisibilityContext,
  canAccess: (minRole: UserRole) => boolean
): NavGroup[] {
  const visibleItems = getVisibleNavItems(ctx, canAccess)
  const visibleIds = new Set(visibleItems.map((i) => i.id))

  return NAV_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    items: group.itemIds
      .filter((id) => visibleIds.has(id))
      .map((id) => visibleItems.find((i) => i.id === id)!)
      .filter(Boolean),
  })).filter((g) => g.items.length > 0)
}

export function getNavItemByPath(path: string): AppNavItem | undefined {
  return APP_NAV_ITEMS.find((item) => item.path === path)
}
