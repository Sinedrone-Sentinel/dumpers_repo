import { createRootRoute, createRoute } from '@tanstack/react-router'
import Layout from '../components/Layout'
import { RouteErrorPage, RouteNotFoundPage } from '../components/RouteErrorPage'
import BlueprintsRoute from './Blueprints.index'
import PublicBlueprintsCatalog from './PublicBlueprintsCatalog'
import PublicBlueprintPage from './PublicBlueprintPage'
import WikeloRoute from './Wikelo.index'
import ResourceTrackerRoute from './ResourceTracker.index'
import SmartHaulerRoute from './SmartHauler.index'
import CustomOrdersRoute from './CustomOrders.index'
import BazaarRoute from './Bazaar.index'
import TargetsRoute from './Targets.index'
import TargetsLiveRoute from './TargetsLive.index'
import CommandTentRoute from './CommandTent.index'
import ArchiveRoute from './Archive.index'
import SupportDashboardRoute from './SupportDashboard.index'
import GuestLockedRoute from './GuestLocked.index'
import MiningTrackerRoute from './MiningTracker.index'
import CommodityLookupRoute from './CommodityLookup.index'
import ShopCartRoute from './ShopCart.index'
import DiscordSubscribeRoute from './DiscordSubscribe.index'
import AnalyticsRoute from './Analytics.index'
import PartnershipRoute from './Partnership.index'
import ContributeRoute from './Contribute.index'
import ContributorTeamAdminRoute from './ContributorTeamAdmin.index'
import ThemePreviewRoute from './ThemePreview.index'
import AuthCallbackRoute from './AuthCallback.index'
import PrivacyRoute from './Privacy.index'
import ShipShopRoute from './ShipShop.index'
import ExecutiveHangarRoute from './ExecutiveHangar.index'
import LootFinderRoute from './LootFinder.index'
import FlightProfileRoute from './FlightProfile.index'
import DumperAppsRoute from './DumperApps.index'
import StarMapIndexRoute from './StarMap.index'
import StarMapSystemRoute from './StarMap.system'
import { validateStarMapSearch } from '../lib/starMapHighlight'
import { requireFeature, requireStarMapFeature, requireSuperAdmin } from '../lib/routeGuards'
import type { FeatureId } from '../lib/featureAccess'

const rootRoute = createRootRoute({
  component: Layout,
  notFoundComponent: RouteNotFoundPage,
  errorComponent: RouteErrorPage,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: BlueprintsRoute,
  validateSearch: (search: Record<string, unknown>) => ({
    // friendInvite is intentionally untyped here — FriendInviteRedeemer reads the raw
    // query string so every navigate({ to: '/' }) does not require a search object.
    q: typeof search.q === 'string' && search.q.trim() ? search.q.trim() : undefined,
  }),
})

const publicBlueprintsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/blueprints',
  component: PublicBlueprintsCatalog,
})

const publicBlueprintPageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/blueprints/$slug',
  component: PublicBlueprintPage,
})

const wikeloRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/wikelo',
  component: WikeloRoute,
  beforeLoad: requireFeature('wikelo_browse'),
})

const miningTrackerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/mining-tracker',
  component: MiningTrackerRoute,
  beforeLoad: requireFeature('mining_tracker'),
  validateSearch: (search: Record<string, unknown>) => ({
    ore: typeof search.ore === 'string' ? search.ore : undefined,
    location: typeof search.location === 'string' ? search.location : undefined,
    add: search.add === true || search.add === 'true' || search.add === '1',
    view:
      search.view === 'guide'
        ? 'guide'
        : search.view === 'ledger'
          ? 'ledger'
          : search.view === 'caves'
            ? 'caves'
            : search.view === 'tracker'
              ? 'tracker'
              : undefined,
  }),
})

const commodityLookupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/commodity-lookup',
  component: CommodityLookupRoute,
  beforeLoad: requireFeature('commodity_lookup'),
  validateSearch: (search: Record<string, unknown>) => ({
    commodity: typeof search.commodity === 'string' ? search.commodity : undefined,
  }),
})

const shopCartRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/shop-cart',
  component: ShopCartRoute,
  beforeLoad: requireFeature('shop_cart'),
})

const targetsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/targets',
  component: TargetsRoute,
  beforeLoad: requireFeature('target_bp_list'),
})

const commandTentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/command-tent',
  component: CommandTentRoute,
  beforeLoad: requireFeature('command_tent'),
})

const targetsLiveRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/targets/live',
  component: TargetsLiveRoute,
  beforeLoad: requireFeature('target_bp_list'),
})

const resourceTrackerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/resources',
  component: ResourceTrackerRoute,
  beforeLoad: requireFeature('resource_tracker'),
})

const smartHaulerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/smart-hauler',
  component: SmartHaulerRoute,
  beforeLoad: requireFeature('smart_hauler'),
})

const customOrdersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/orders',
  component: CustomOrdersRoute,
  beforeLoad: requireFeature('custom_orders'),
  validateSearch: (search: Record<string, unknown>) => ({
    tab:
      search.tab === 'completed' || search.tab === 'archive'
        ? (search.tab as 'completed' | 'archive')
        : undefined,
  }),
})

const bazaarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/bazaar',
  component: BazaarRoute,
  beforeLoad: requireFeature('fulfillment'),
  validateSearch: (search: Record<string, unknown>) => ({
    highlight: typeof search.highlight === 'string' ? search.highlight : undefined,
  }),
})

const archiveRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/archive',
  component: ArchiveRoute,
  beforeLoad: requireFeature('archive_browse'),
})

const supportDashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/support-dashboard',
  component: SupportDashboardRoute,
  beforeLoad: requireFeature('support_dashboard'),
})

const guestLockedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/guest-locked',
  component: GuestLockedRoute,
  validateSearch: (search: Record<string, unknown>) => ({
    feature: (search.feature as FeatureId | undefined) ?? 'custom_orders',
  }),
})

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/analytics',
  component: AnalyticsRoute,
  beforeLoad: requireSuperAdmin(),
})

const discordSubscribeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/discord-subscribe',
  component: DiscordSubscribeRoute,
  validateSearch: (search: Record<string, unknown>) => ({
    focus: typeof search.focus === 'string' ? search.focus : undefined,
  }),
})

const partnershipRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/partnership',
  component: PartnershipRoute,
  beforeLoad: requireFeature('partnership'),
})

const contributeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/contribute',
  component: ContributeRoute,
  beforeLoad: requireFeature('contribute'),
})

const contributorTeamAdminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/contributor-team',
  component: ContributorTeamAdminRoute,
  beforeLoad: requireSuperAdmin(),
})

/** Temporary theme gallery — remove before relying on prod if undesired */
const themePreviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/theme-preview',
  component: ThemePreviewRoute,
})

const authCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth/callback',
  component: AuthCallbackRoute,
})

/** Public Privacy Policy — no auth / Offline Mode required (footer / onboarding). */
const shipShopRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ship-shop',
  component: ShipShopRoute,
})


const lootFinderRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/loot-finder',
  component: LootFinderRoute,
  beforeLoad: requireFeature('loot_finder'),
})

const executiveHangarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/executive-hangar',
  component: ExecutiveHangarRoute,
  beforeLoad: requireFeature('executive_hangar'),
})

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/privacy',
  component: PrivacyRoute,
})

const flightProfileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/flight-profile',
  component: FlightProfileRoute,
  beforeLoad: requireFeature('flight_profile'),
})

const dumperAppsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dumper-apps',
  component: DumperAppsRoute,
  beforeLoad: requireFeature('dumper_apps'),
  validateSearch: (search: Record<string, unknown>) => ({
    app: typeof search.app === 'string' ? search.app : undefined,
  }),
})

const starMapRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/star-map',
  component: StarMapIndexRoute,
  beforeLoad: requireStarMapFeature(),
  validateSearch: validateStarMapSearch,
})

const starMapSystemRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/star-map/$systemId',
  component: StarMapSystemRoute,
  beforeLoad: requireStarMapFeature(),
  validateSearch: validateStarMapSearch,
})

export const routeTree = rootRoute.addChildren([
  indexRoute,
  publicBlueprintsRoute,
  publicBlueprintPageRoute,
  privacyRoute,
  wikeloRoute,
  miningTrackerRoute,
  commodityLookupRoute,
  shopCartRoute,
  targetsRoute,
    targetsLiveRoute,
    commandTentRoute,
  resourceTrackerRoute,
  smartHaulerRoute,
  customOrdersRoute,
  bazaarRoute,
  archiveRoute,
  supportDashboardRoute,
  guestLockedRoute,
  analyticsRoute,
  discordSubscribeRoute,
  partnershipRoute,
  contributeRoute,
  contributorTeamAdminRoute,
  themePreviewRoute,
  authCallbackRoute,
  shipShopRoute,
  lootFinderRoute,
  executiveHangarRoute,
  flightProfileRoute,
  dumperAppsRoute,
  starMapRoute,
  starMapSystemRoute,
])

export default routeTree
