# Site map (developers only)

One place to track every page, tab, shared concept, data file, database object and Edge Function on Dumper's Repo. This is not member help; that lives in the Information Archive (`src/lib/archiveGuide/`).

**Keep it current.** Any PR that adds, renames, moves or removes a route, tab, analytics id, data file, table, RPC, Edge Function or shared rule updates this file in the same PR (see `.cursor/rules/site-map.mdc`).

---

## 1. Shared concepts

### Material quality (read this first)

Stock cards, wishlists, orders and ledgers all store one integer `quality` per material.

| Saved value | Member label | Value (DFP) | Crafting |
|---|---|---|---|
| `0` on a resource that has quality tiers | **Purchased (Q0)** | Priced like Q500 | **Never.** Not in Can Acquire, CRAFT, craft pickers, wishlist coverage, Got it, RS Track Missing, or blueprint stock deductions |
| `500` | **Dismantled: Q500** | Q500 | Exactly Q500. Fills any slot whose minimum is 500 or lower, like any other material |
| `1`–`1000` (game band values) | `Q###` / `Band N: Q###` | By quality | Fills slots whose minimum is at or below it |
| `0` on salvage, harvest, Wikelo items and other single-tier resources | `Q0 (salvage)` / `Harvest` / `Wikelo item` / `Q0 (no quality)` | Fixed | Yes, Q0 is their only tier. SCU goods with no game bands (Widow, Elespo, RMC) stay in SCU and do not get a quality slider |

- Constants and helpers: `src/lib/qualityBands.ts`
  - `PURCHASED_STOCK_QUALITY = 0`, `DISMANTLED_STOCK_QUALITY = 500`, `DISMANTLED_QUALITY_LABEL`
  - `supportsPurchasedQuality(key)`: resource has more than one stock tier
  - `isCraftableStockQuality(key, q)`: false only for Purchased (Q0)
  - `isBandedStockQuality(q)`: `q > 0 && q !== 500` (band stock counts in `stockByBand`)
  - `getOreBandQualityOptions` / `resolveLedgerQuality`: mined ore pickers, game bands only
  - `formatInventoryQualityLabel(key, q)`: stock card labels
- Order labels: `formatResourceOrderQualityLabel` / `formatBlueprintOrderQualityLabel` in `src/lib/dfp.ts`
- Stock tiers per resource: `stockQualityTiersForResource` in `src/config/dfp.ts`
- Band tables: `src/data/game-quality-bands.json` (from game files)
- DFP engine: `public/dfp-engine.js` prices banded Q0 the same as Q500. Band 6 is 1.5× the quality-curve DFP, Band 7 is 3×, and Band 8 is 5×. Bands 1–5 stay on the quality curve. A crafted item's material total is at least the DFP of the materials in it, including those band increases. Ammo stays on the ammo modifier.

| Picker | Offers |
|---|---|
| My Resources add / edit stock (`ResourceQualitySelect`), WTS/WTB commodity lines (`ResourceBuyOrderPanel`) | Dismantled: Q500, Purchased (Q0), bands |
| Blueprint slot picker, browse mode (`BlueprintSlotQualityCard`) | Dismantled: Q500 (when the slot minimum is 500 or lower) and bands at or above the minimum |
| Blueprint slot picker, CRAFT mode / Can Acquire | Only qualities you hold that meet the minimum. Never Purchased |
| Mining Ledger rows, Rock Calculator materials (`ResourceQualitySelect bandsOnly`, `RockCalculator`) | Game bands only. Saved 0 / 500 rows snap to a band |

Matching rules:

- Craft floors: stock `q >= slotMinQuality(slot)`; a minimum of 1 or less means no floor (`src/lib/blueprintQuality.ts`).
- Order and Bazaar stock deductions match the exact (resource, quality) pair (`src/lib/bazaarStockDeduct.ts`, SQL `assert_personal_stock_covers_plan`). A blueprint deduct plan with a Purchased slot is empty, so its checkbox stays off.
- Ammo blueprints use the `AMMO_ORDER_MIN_QUALITY = 0` sentinel and craft quality 1.
- `BelowMinQualityTag` flags saved recipes below a slot minimum ("Below minimum quality") or saved at Purchased ("Can't craft with Purchased").

History: migration `227_purchased_quality_zero.sql` moved Purchased stock from 500 to 0, limited to rows saved before 2026-11-28 19:15:54 UTC.

### Other shared rules

| Concept | Where |
|---|---|
| Dumper's Fair-Value Price (DFP) | `public/dfp-engine.js`, `src/lib/dfp.ts`, `src/config/dfp.ts`, `src/data/dfp-commodity-bases.json` |
| Resource types (gem, salvage, harvest, whole-unit) | `src/config/resourceTypes.ts`, `src/config/extraResources.ts` |
| Quantities (SCU, milli-SCU, whole units) | `src/lib/resourceQuantity.ts` |
| Blueprint slots, materials, min quality | `src/lib/blueprintResources.ts`, `src/lib/blueprintQuality.ts` |
| Listed blueprints | `isBlueprintListable` in `src/lib/defaultBlueprints.ts`. Hides null `entityClass` rows from Blueprints, Can Acquire, and the public catalog. Mining gadgets (`mining_gadget_*`) list under Industrial Components as Gadgets |
| Craft from stock | `src/lib/craftFromStock.ts`, `src/lib/canCraft.ts`, `src/lib/inventoryStock.ts` |
| Wikelo hand-ins as stock | `src/config/wikeloItems.ts` (`WIKELO_TURN_IN_RESOURCES`, `wikeloTurnInResourceKey`), `src/lib/wikeloAcquire.ts`. Whole units, any quality. `isTrackOnlyResource` keeps unpriced ones out of WTS/WTB. `is_whole_unit_resource` in SQL must list the same keys (unit test checks it) |
| Wishlist demand | `src/lib/bpWishlistDemand.ts` |
| Display names only | `scripts/lib/tickerLanguage.mjs`, `src/lib/missionDisplay.ts`. Contract titles inherit the generator Title when the contract has none, then fill fixed blanks such as BHG Danger. |
| Contract rank gates | `minStanding` is the rank a contract needs, and every blueprint in its pool unlocks there. `maxStanding` is the last rank that still sees the contract, flagged `topRank` when it tops every scope ladder it sits on (`scripts/lib/reputationTopRanks.mjs`). `formatStandingRange` in `src/lib/missionAcquisition.ts` hides a top-rank max. `scripts/lib/contractStandingAudit.mjs` (run by `audit-blueprint-missions.mjs`) checks every blueprint contract against the game files. |
| Guild Hall missions | Contracts from Nyx I Guild Hall terminals (`guildHall` on `game-blueprint-missions.json`). Mission Tracker shows a Guild Hall icon. Parse marks them in `scripts/lib/guildHallMissions.mjs`. |
| Verified / Unverified | `isLawful` on each contract, from the game's `Illegal` switch: contract override, generator, then template (`scripts/lib/contractVerified.mjs`). Never from the faction. `scripts/audit-mission-verified.mjs` checks every contract. |
| Mission blueprint links | Only what a contract or event milestone links in the game files (`scripts/lib/contractBlueprintPools.mjs`). `scripts/audit-blueprint-links.mjs` checks every link against the raw files. Live Mission Tracker: `matchLiveMission` in `src/lib/blueprintMissionRewards.ts` uses the contract id; with only a title, blueprints not shared by every match are `potential`. `noBlueprints` in `game-mission-rewards.json` holds ids of contracts the catalog leaves out. |
| Browse Missions catalog | `contracts` in `game-blueprint-missions.json` are blueprint-reward contracts. `allContracts` is every parsed contract, including rep-only jobs. Browse Missions shows `contracts` until **Show ALL Missions** is checked. |
| Mission availability | `scripts/lib/missionAvailability.mjs` sets location, faction name, Not For Release (contract or generator), and `eventId`. `src/lib/missionEvents.ts` checks event dates in the browser. Browse Missions hides both unless **Show Inactive** or **Show Out of Season** is on. Rule: `.cursor/rules/mission-availability.mdc` |
| Theme tokens | `src/index.css` (`.site-*`), `src/lib/siteTheme.ts` |
| Tooltips | `src/components/SiteTooltip.tsx` |
| Analytics | Super-admin `/analytics` reads Supabase usage through `supabase-usage`: plan, disk, accounts, signed-in Auth activity, and API traffic. No client pings. |
| Navigation | `src/config/appNav.ts` |
| SEO | `src/config/seo.ts` (`SEO_PRERENDER_PATHS`, `SEO_SITEMAP_PATHS`), `src/components/seo/`, `src/config/seoFaqs.ts` |
| Guest / Offline Mode cache | `src/lib/localGuestCache.ts` |

---

## 2. Routes

Routes are registered in `src/routes/root.tsx`. Tab names below are the in-page sections, not analytics ids.

| Path | Route file | Area | Tabs | Notes |
|---|---|---|---|---|
| `/` | `Blueprints.index.tsx` (signed in), `components/seo/PublicSeoLanding.tsx` (signed out) | `blueprints` | | Public landing for guests and crawlers |
| `/blueprints` | `PublicBlueprintsCatalog.tsx` | `blueprints` | | Crawlable catalog |
| `/blueprints/$slug` | `PublicBlueprintPage.tsx` | `blueprints` | | One page per public blueprint (`generate-blueprint-seo-pages.mjs`) |
| `/wikelo` | `Wikelo.index.tsx` | `wikelo` | | Hand-in dropdown (`src/lib/wikeloTurnInFilter.ts`) lists turn-in items and filters trades that ask for the selected item |
| `/targets` | `Targets.index.tsx` | `mission_tracker` | `my_tracker`, `browse_missions`, `asd_finder` | Mission Tracker |
| `/targets/live` | `TargetsLive.index.tsx` | `mission_tracker` | `live_tracker` | BP Dumper live sync. `dumper_active_missions.dropoff` holds the current turn-in, including supply cargo read from the deliver line |
| `/resources` | `ResourceTracker.index.tsx` | `resource_tracker` | `my_resources`, `friends_resources`, `can_acquire`, `bp_wishlist`, `site_total` | Components in `components/resourceTracker/` |
| `/smart-hauler` | `SmartHauler.index.tsx` | `smart_hauler` | | Runtime UEX availability via `smart-hauler-availability`. Sell what I have builds one route that sells every added commodity |
| `/mining-tracker` | `MiningTracker.index.tsx` | `mining_tracker` | `rs_tracker`, `mining_guide`, `ledger`, `caves`, `smart_cracker`, `smart_cracker_advisor` | Rock Calculator, Smart Cracker, Ledgers in `components/mining/` |
| `/commodity-lookup` | `CommodityLookup.index.tsx` | `commodity_lookup` | | UEX Lookup |
| `/shop-cart` | `ShopCart.index.tsx` | `shop_cart` | | Shopping Cart |
| `/ship-shop` | `ShipShop.index.tsx` | `ship_shop` | | Fuzy's Ship Shop (`components/shipShop/`, `shipRentals/`, `shipHangar/`) |
| `/loot-finder` | `LootFinder.index.tsx` | `loot_finder` | `by_item`, `by_location` | |
| `/executive-hangar` | `ExecutiveHangar.index.tsx` | `executive_hangar` | | Executive Timer |
| `/orders` | `CustomOrders.index.tsx` | `custom_orders` | `active`, `completed`, `archive` | My Listings |
| `/bazaar` | `Bazaar.index.tsx` | `fulfillment` | `fulfillment` (Sell to Buyers), `store` (Buy from Sellers) | The Bazaar |
| `/archive` | `Archive.index.tsx` | `archive` | `welcome`, `components`, `ordnance`, `factions`, `lore`, `general` | Information Archive |
| `/star-map`, `/star-map/$systemId` | `StarMap.index.tsx`, `StarMap.system.tsx` | `star_map` | `overview`, `stanton`, `pyro`, `nyx` | |
| `/command-tent` | `CommandTent.index.tsx` | `command_tent` | `monitors`, `team`, `planning` | Approved members with a verified RSI handle (`canUseFeature`, the page's RSI check, and `command_tent_can_use` in the database). Before anyone takes command it is a grid of compact text panels: yours top left, then four My Squad drop slots, then accepted friends (sending telemetry first, then by RSI handle), each showing only what that person shares. The friends list scrolls on its own so My Squad stays in view. Drag a friend or teammate into a slot; drag them out to free it. On other Core pages, while the stats bar is pinned, My Squad on that bar shows or hides the same four short cards, each with the RSI name, CrimeStat, and health bar. An empty slot there opens Command Tent. Empty My Squad slots stay short; the eye on an empty Command Tent slot hides that empty slot on other pages. Expanded cards cap at about 80% of the old full height and scroll inside the card. Your stats bar shows the quantum travel timer on the top location line when `view_qt_eta` is on. Bottom stats bar from the member's full frame, share settings and Take Command on your panel, a Share telemetry master switch (the signal light on your own panel, the top of Share settings, and Telemetry in the header Friends menu, all one setting through `useCommandTentSharePrefs`; off shows you as No signal to others), network exposure banner. A Friends / Command switch sits at the bottom left of your own panel; Command is greyed out until you are in a team. After Take Command (or accepting an invite from the bell or the page banner) the page opens the Command view (`team`): a top row by post (you, your superior and peers, your direct reports), and opening a leader shows their people in a section below, one level at a time (`?open=platoonId,squadId` keeps it across a refresh). Layout helpers are `topRow`, `platoonLevel`, `squadLevel` and `canOpenUnit`. Panels show a Different shard tag from the roster flag. Actions: Invite, Add platoon or squad, Rename, Lead this squad (Commander or platoon leader, on top of their post), Manage (assign, discharge, remove), Relinquish, Leave and Disband. Planning (Commander, platoon and squad leaders) opens `PlanningDrawer`: one mission, directives for platoons, sub-directives for squads, and role or manual tasks with open slots. The main mission directive has the only Draft / Live switch: the whole plan goes live or back to draft together, and anything added while live is live straight away. Once live, a directive belongs to its platoon leader and a sub-directive to its squad leader. Completion rolls up from tasks (role tasks tick from telemetry, manual tasks by the assignee or a leader). The Commander saves and loads plan templates, optionally with the platoons and squads and their names. The published plan shows at the top of the Command view (`PlanBoard`), and each person's panel shows the directive and sub-directive for their platoon and squad plus their own tasks (`OrdersStrip`). Plan data comes from `useCommandTentPlan` and `src/lib/commandTentPlan.ts`; roles are in `src/lib/commandTentRoles.ts`. Team data comes from `useCommandTentTeam`; chain-of-command helpers are in `src/lib/commandTentTeam.ts`. Super-admins set the team size limit under Site admin, Command Tent (`CommandTentAdminModal`). The grid comes from `useCommandTentRoster`. Data comes from BP Dumper (Go exe, automatic when Game Telemetry is on; `COMMAND_TENT_TELEMETRY=false` turns it off) reading the game's local telemetry. Pure display helpers and the share list are in `src/lib/commandTent.ts`; the live hook is `useCommandTentSelf`. `useTelemetryAutofill` (`src/lib/telemetryAutofill.ts`) reads the member's own live frame once when a page opens and fills the starting location (Smart Hauler, `ShopRouteHeader`, `NavStartPicker` on Caves and the mission drop-off and supply routes) and Smart Hauler's aUEC on hand, without replacing a choice the member already made. `useOwnTelemetryLive` (one app-wide watcher of the member's own `received_at`, same 30 second rule as No signal) drives the header avatar chip glow in `AppUserMenu`: `site-telemetry-glow` with `data-telemetry="live"` (green) or `"sharing"` (blue, Share telemetry on); no frame means no glow. Share settings has **What you see** (`view_*`, including `view_qt_eta` and `view_fields`, `set_command_tent_view_prefs`, `frameForView`) and **What your team sees** (`share_*` and `share_fields`). A group with more than one shown field has a drill-down. A mixed group toggle uses a third color. View prefs hide fields on the member's own panel and stats bar. `command_tent_refresh_live` strips unshared fields from the live copy. Shared Quantum still shows ETA on another member's expanded Quantum row. The uploaded frame includes heading and the other flight readings, environment, and connection detail |
| `/dumper-apps` | `DumperApps.index.tsx` | `dumper_apps` | `bp_dumper`, `starorg_strings`, `rsi_plus`, `sc_deck` | Recommended Windows download is `DumperApps.exe` (`BP_DUMPER_VERSION`). SC Deck links its APK and PC bridge to scdeck.nerdswork.net (`SC_DECK_*` in `src/config/dumperApps.ts`); its screenshots are copied into `public/dumper-apps/sc-deck/` |
| `/flight-profile` | `FlightProfile.index.tsx` | `flight_profile` | | |
| `/partnership` | `Partnership.index.tsx` | `partnership` | `apply`, `applications`, `manage`, `officer_pending`, `status` | Request Services partners |
| `/contribute` | `Contribute.index.tsx` | `contribute` | `apply`, `status` and related | |
| `/guest-locked` | `GuestLocked.index.tsx` | `guest_locked` | | Sign-in wall for Offline Mode |
| `/privacy` | `Privacy.index.tsx` | | | |
| `/auth/callback` | `AuthCallback.index.tsx` | | | OAuth return |
| `/analytics` | `Analytics.index.tsx` |  | | Super-admin. Reads Supabase usage through `supabase-usage` |
| `/support-dashboard` | `SupportDashboard.index.tsx` | skipped | | Officers |
| `/discord-subscribe` | `DiscordSubscribe.index.tsx` | skipped | | |
| `/contributor-team` | `ContributorTeamAdmin.index.tsx` | skipped | | Super-admin |
| `/theme-preview` | `ThemePreview.index.tsx` | skipped | | Theme token preview |

Prerendered for crawlers at build (`scripts/prerender-seo.mjs`): every path in `SEO_PRERENDER_PATHS`. The build also writes `public/archive-guide.html` (printable Archive, in the sitemap), blueprint SEO pages and `sitemap.xml`.

---

## 3. Data files (`src/data/`)

| File | Produced by | Used for |
|---|---|---|
| `game-blueprints.json`, `blueprint-name-lookup.json` | `npm run parse-game-data` | Blueprints, crafting, BP Dumper lookup |
| `game-blueprint-missions.json`, `game-mission-rewards.json`, `game-mission-enemies.json`, `game-mission-splits.json`, `game-reputation.json` | parse | Mission Tracker, standings |
| `mission-events.json` | hand-kept (dates looked up online) | Event windows for Mission Tracker |
| `game-onyx-facilities.json` | parse | ASD Finder (Stanton Onyx facilities and Pyro I Lazarus complexes) |
| `game-components.json`, `game-ordnance.json`, `game-fps-weapons.json`, `game-ship-item-stats.json`, `game-ships.json`, `game-manufacturers.json`, `ship-weapon-regen.json`, `component-metadata.json` | parse | Archive, Fuzy's Ship Shop (ships and ground vehicles), DFP metadata |
| `game-mining.json`, `game-mining-spawns.json`, `game-mining-locations.json`, `game-mining-vessels.json`, `mining-ore-aliases.json`, `mining-preferred-builds.json`, `game-caves.json` | parse (+ hand-kept builds and aliases) | Mining Tracker, Smart Cracker |
| `game-quality-bands.json` | parse | Quality bands everywhere |
| `game-wikelo-trades.json` | parse | Wikelo |
| `game-site-loot.json` | parse (`bake-site-loot.mjs`), tables proven in `scripts/lib/lootLocationTables.json`, rules in `scripts/lib/lootThemes.mjs` | Loot Finder, gold chests |
| `game-lore.json` | parse | Resource Lore |
| `game-place-security.json`, `nav-systems.json` | parse | Star Map, Caves routes |
| `game-commodities.json`, `game-salvage-modules.json` | parse | Resource catalog |
| `game-build-version.json` | parse | Patch number, dumper min game version |
| `dfp-commodity-bases.json` | `npm run fetch-commodity-bases` (UEX) | DFP Q0 bases |
| `shop-commodity-index.json` | `npm run fetch-shop-data` (UEX) | UEX Lookup, Smart Hauler |
| `shop-item-index.json` | `npm run fetch-shop-item-index` (UEX) | UEX Lookup items, cart |
| `mining-gear-shops.json` | `npm run fetch-mining-gear-shops` (UEX) | Smart Cracker Advisor buy locations |
| `ship-shop-shops.json` | `npm run fetch-ship-shop-shops` (UEX) | Fuzy's Ship Shop Where to Buy |
| `ship-rentals.json` | `npm run fetch-ship-rentals` (UEX) | Fuzy's Ship Shop Where to Rent |
| `executive-hangar-cycle.json` | hand-kept | Executive Timer |
| `bp-dumper-version.json` | semantic-release | Dumper Apps exe version |

---

## 4. Supabase

Writes on sensitive tables go through SECURITY DEFINER RPCs (see `.cursor/rules/supabase-security.mdc`). Setup and migration order: `docs/SUPABASE_SETUP.md`.

### Tables by area

| Area | Tables |
|---|---|
| Accounts | `profiles`, `banned_users`, `user_api_keys`, `third_party_clients`, `third_party_api_keys`, `user_notifications`, `user_notepads`, `app_config`, `site_settings` |
| RSI verification | `rsi_verify_challenges` |
| Friends | `friendships`, `friend_groups`, `friend_group_members`, `friend_invite_stashes` |
| Blueprints | `acquired_blueprints`, `blueprint_resources`, `blueprint_order_overrides`, `target_list_blueprints`, `target_list_mission_prefs`, `dumper_active_missions` |
| Resources | `personal_resource_inventory` (quality per card, see section 1) |
| Crafting Wishlist | `bp_wishlists`, `bp_wishlist_items` (`materials` JSON holds quality per slot) |
| Mining | `mining_ledgers`, `mining_ledger_collaborators`, `mining_ledger_site_stats`, `mining_tracker_entries`, `mining_loadout_state`, `mining_advisor_secrets` |
| Marketplace | `custom_orders`, `custom_order_blueprints`, `custom_order_resource_lines`, `custom_order_items`, `custom_order_ratings`, `order_fulfillments`, `fulfillment_items`, `order_events`, `order_violations`, `order_abuse_attempts`, `deal_messages`, `marketplace_ad_pool`, `marketplace_ad_dismissals`, `marketplace_purchase_feed`, `officer_ratings` |
| Services / partners | `service_types`, `service_requests`, `service_request_deliveries`, `partner_orgs`, `partner_org_applications`, `partner_org_managers`, `partner_org_services` |
| Fuzy's Ship Shop | `ship_shop_loadouts`, `ship_shop_fraken_fits`, `ship_shop_fraken_listed`, `ship_shop_fraken_owner`, `ship_hangar` |
| Flight profile | `flight_profiles`, `flight_gear` |
| Command Tent | `command_tent_telemetry` (own full frame), `command_tent_telemetry_live` (filtered copy, shard removed), `command_tent_share_prefs`, `command_tent_client_status`, teams: `command_tent_settings`, `command_tent_teams`, `command_tent_platoons`, `command_tent_squads`, `command_tent_members`, `command_tent_invites`, planning: `command_tent_plan_items`, `command_tent_tasks`, `command_tent_plan_templates` (own rows), `command_tent_role_catalog` |
| Discord | `discord_settings`, `discord_webhooks`, `discord_message_queue`, `dumper_services_bot_test_messages`, `dumper_services_bot_test_requests` |
| Support | `support_tickets`, `ticket_messages` |
| Contributors | `contributor_applications`, `contributor_upgrade_requests` |
| Questionnaires | `questionnaires`, `questionnaire_questions`, `questionnaire_responses`, `questionnaire_answers`, `questionnaire_dispositions` |
| Updates ticker | `whats_new_entries`, `ticker_categories` |
| Rate limits | `ai_chat_rate_buckets`, `dumper_invoke_burst_buckets`, `dumper_auth_fail_buckets`, `dumper_abuse_alert_cooldown`, `third_party_invoke_buckets` |
| Legacy game cache | `starstrings_*` (superseded by bundled `src/data/` files) |

### Client RPCs by area (`supabase.rpc(...)` in `src/`)

| Area | RPCs |
|---|---|
| Listings / Bazaar | `create_custom_order`, `update_custom_order_requester`, `append_to_my_listing`, `update_listing_line`, `remove_listing_line`, `set_listing_line_stock_deduct`, `accept_custom_order`, `accept_wtb_partial`, `accept_wts_partial`, `start_custom_order_work`, `complete_order_craft`, `confirm_order_pickup`, `replace_custom_order_fulfillment_items`, `abandon_custom_order_fulfillment`, `cancel_custom_order_requester`, `delete_custom_order_requester`, `archive_custom_order_with_rating`, `report_order_dispute`, `resolve_order_dispute`, `get_dispute_order_id`, `send_deal_message`, `list_deal_messages`, `get_user_order_limits`, `get_pending_custom_order_count`, `acknowledge_timeout_warning`, `get_my_pending_timeout_warning`, `list_member_order_ratings`, `get_member_reputations`, marketplace ads (`get_marketplace_ad_candidates`, `is_marketplace_ad_valid`, `record_marketplace_ad_action`). Open listing prices are rewritten by `scripts/reprice-open-listings.mjs` when the DFP bundle changes |
| Resources | `update_inventory_note`, `wipe_my_resource_inventory`, `get_site_total_inventory`, `get_friend_personal_inventory`, `admin_wipe_resource_tracker` |
| Crafting Wishlist | `create_bp_wishlist`, `rename_bp_wishlist`, `delete_bp_wishlist`, `add_blueprint_to_wishlists`, `set_bp_wishlist_item_quantity`, `set_bp_wishlist_use_tracked`, `remove_bp_wishlist_item`, `got_it_bp_wishlist_item` |
| Blueprints | `wipe_my_acquired_blueprints`, `get_blueprint_owner_counts`, `get_friend_acquired_blueprints`, `get_friends_blueprint_owners`, `set_blueprint_orderable`, `clear_blueprint_order_override` |
| Mining | `create_mining_ledger`, `update_mining_ledger`, `close_mining_ledger`, `get_mining_ledger`, `list_mining_ledgers`, `add_mining_ledger_collaborator`, `remove_mining_ledger_collaborator`, `search_verified_members_for_ledger`, `get_mining_ledger_site_stats`, `add_mining_tracker_entry`, `remove_mining_tracker_entry`, `import_mining_tracker_entries`, `clear_mining_tracker`, `get_mining_tracker_entries`, `get_mining_loadout_state`, `save_mining_loadout_state`, `mining_advisor_*` |
| Friends | `send_friend_request`, `respond_friend_request`, `cancel_friend_request`, `remove_friend`, `list_my_friends`, `create_friend_group`, `rename_friend_group`, `delete_friend_group`, `reorder_friend_groups`, `set_friend_group`, invite links (`ensure_my_friend_invite_link`, `rotate_my_friend_invite_link`, `redeem_friend_invite`, `process_my_stashed_friend_invites`, `ensure_pending_friend_notifications`) |
| Fuzy's Ship Shop / hangar | `get_ship_shop_loadouts`, `save_ship_shop_loadouts`, `get_ship_shop_fraken_fit`, `save_ship_shop_fraken_fit`, `delete_ship_shop_fraken_fit`, `list_ship_shop_fraken_ship_ids`, `ship_shop_fraken_can_save`, `get_ship_hangar`, `save_ship_hangar` |
| Flight profile | `save_flight_profile`, `save_flight_profile_layout`, `save_flight_button_presses` |
| Command Tent | `set_command_tent_share_prefs`, `get_command_tent_roster` (you, accepted friends and the teammates your post lets you see, each with their share-filtered live frame, `is_friend`, `is_teammate` and `different_shard`). BP Dumper exe (public anon key plus the member's dumper API key): `command_tent_upload_telemetry`, `command_tent_clear_telemetry`. `get_command_tent_live` is ready for the team view. Teams: `get_command_tent_team`, `command_tent_take_command`, `command_tent_invite`, `command_tent_respond_invite`, `command_tent_cancel_invite`, `command_tent_upsert_unit`, `command_tent_delete_unit`, `command_tent_assign`, `command_tent_lead_squad` (Commander or platoon leader also leads a squad), `command_tent_lead_platoon` (Commander also leads a platoon), `command_tent_relieve` (Commander or platoon leader relieves a leader below them), `command_tent_step_down`, `command_tent_discharge`, `command_tent_remove_member`, `command_tent_leave`, `command_tent_relinquish`, `command_tent_disband`, `admin_set_command_tent_max_members` (super-admin). Planning: `command_tent_upsert_plan_item`, `command_tent_delete_plan_item`, `command_tent_set_plan_live` (Commander, whole plan live or draft), `command_tent_set_plan_item_done`, `command_tent_upsert_task`, `command_tent_assign_task`, `command_tent_delete_task`, `command_tent_set_task_done`, `command_tent_save_template` (optionally with platoons and squads), `command_tent_load_template`, `command_tent_delete_template`; RLS checks `command_tent_plan_item_visible` and `command_tent_task_visible` |
| Services / partners | `request_service`, `purge_service_request`, `list_service_types`, `list_requestable_service_types`, `submit_partner_org_application`, `review_partner_org_application`, `list_my_partner_applications`, `list_my_partner_orgs`, `list_pending_partner_applications`, `upsert_partner_org_service`, org logo (`mark_org_logo_uploaded`, `clear_org_logo`, `get_org_logo_status`) |
| Discord | `get_discord_settings`, `update_discord_settings`, `register_discord_webhook`, `update_my_discord_webhook`, `delete_my_discord_webhook`, `get_my_discord_webhooks`, `sync_my_discord_event_webhooks`, `get_discord_public_event_types`, `get_discord_queue_status`, `clear_discord_queue` |
| Support | `create_support_ticket`, `add_ticket_message`, `get_my_tickets`, `get_ticket_detail`, `member_resolve_ticket`, officer tools (`assign_ticket_to_self`, `get_officer_tickets`, `officer_resolve_ticket`, `update_ticket_status`, `rate_officer_and_close`, `resolve_and_delete_ticket`, `get_escalated_tickets`, `super_admin_resolve_escalation`, `get_officer_performance`) |
| Contributors | `submit_contributor_application`, `list_my_contributor_application`, `request_contributor_upgrade`, `cancel_my_upgrade_request`, `leave_contributor_team`, `get_contributor_program_config`, `admin_*contributor*` |
| Questionnaires | `get_questionnaire_for_fill`, `submit_questionnaire_response`, `decline_questionnaire`, `list_pending_questionnaires`, `sync_questionnaire_notifications_for_me`, `admin_*questionnaire*` |
| Ticker | `list_active_whats_new`, `list_ticker_categories`, `admin_*whats_new*`, `admin_*ticker_category*` |
| Account / site | `get_or_create_api_key`, `regenerate_api_key`, `issue_third_party_api_key`, `revoke_third_party_api_key`, `get_my_third_party_api_key_status`, `save_my_notepad`, `get_welcome_modal_status`, `mark_welcome_seen`, `update_show_welcome_modal_always`, `issue_rsi_verify_challenge`, `get_my_rsi_verify_challenge`, `clear_my_rsi_handle`, `lookup_rsi_verified_member_by_handle`, `admin_set_user_role`, `admin_list_members_by_verification`, `admin_search_users`, `admin_save_staff_webhook`, `update_site_*`, `get_auto_approve_enabled` |
| AI chat meter | `ai_chat_usage` (member hourly cap). Super-admin usage is the `supabase-usage` Edge Function |

Server-only helpers (EXECUTE revoked from members): `third_party_require_member`, `third_party_note_invoke`, `command_tent_can_use`, `command_tent_team_can_view`, `command_tent_different_shard`, `command_tent_vacate` (succession when a leader steps down, leaves or is removed), `command_tent_place_leader`, `command_tent_team_of`, `command_tent_require_user`, `command_tent_clear_posts`, `command_tent_clear_invite_notifications`, `command_tent_max_members`, `command_tent_plan_item_editor`, `command_tent_plan_task_editor`, `command_tent_plan_item_visible_to`, `command_tent_task_visible_to`, `command_tent_plan_rollup`, `command_tent_plan_prune_assignee`, `command_tent_plan_eval_roles` (role tasks from telemetry), `command_tent_plan_notify`, `command_tent_task_label`, `queue_discord_message`, `mark_rsi_handle_verified`, `profiles_begin_privileged_update`, `assert_personal_stock_covers_plan`, `apply_personal_stock_deduct_plan`, `deduct_personal_resource_stock_at_quality`, `resource_line_deduct_plan`.

### Edge Functions (`supabase/functions/`)

| Function | Purpose |
|---|---|
| `ban-user`, `unban-user`, `delete-account` | Account moderation and deletion |
| `validate-rsi-handle`, `check-rsi-handle-exists` | RSI bio-code verification and handle existence checks |
| `send-discord` | Discord queue delivery (cron or super-admin) |
| `discord-services-interactions`, `discord-services-dispatch`, `discord-services-expire`, `discord-services-bot-invite`, `discord-services-post-test` | Request Services Discord bot |
| `log-watcher-webhook` | BP Dumper uploads (uses `blueprint-name-lookup.json`) |
| `third-party-blueprints` | StarOrg Codex blueprint sync (`tp_` key; uses `blueprint-name-lookup.json`) |
| `mining-loadout-advisor` | Smart Cracker Advisor (bundled mining catalog) |
| `site-help-bot` | Help chat (`knowledge.json` from `npm run build-help-knowledge-base`) |
| `smart-hauler-availability` | The only runtime UEX call (buy/sell availability) |
| `manage-github-collaborator` | Contributor GitHub access |
| `supabase-usage` | Super-admin Supabase usage and API traffic |

Deploy commands: `.cursor/rules/edge-function-deploy-commands.mdc` and `docs/SUPABASE_SETUP.md`.

---

## 5. Patch day

1. `scripts/extract-game-data.ps1` (StarBreaker extract into `extracted-data/`)
2. `npm run parse-game-data` (writes `src/data/game-*.json`, loot bake, blueprint tag audit, ticker digest)
3. `npm run fetch-ship-shop-shops`, `npm run fetch-ship-rentals`, `npm run fetch-shop-item-index`
4. `npm run patch-audit` (missions with unresolved factions, blueprint tags)
5. As needed: `npm run fetch-mining-gear-shops`, then `npm run copy-mining-advisor-catalog` and redeploy `mining-loadout-advisor`
6. `npm run generate-archive-guide` (also rebuilds the help knowledge base), then redeploy `site-help-bot`
7. A `fix(dumper): rebuild for X.Y` commit so semantic-release cuts a BP Dumper build

UEX re-bakes never go on the Updates ticker.

---

## 6. Where member docs live

| Doc | Source |
|---|---|
| Information Archive page guides | `src/lib/archiveGuide/pageGuides.ts` |
| Archive welcome sections | `src/lib/archiveGuide/welcomeSections.ts`, `src/components/archive/` |
| Printable guide | `public/archive-guide.html` (generated) |
| Help bot knowledge | `supabase/functions/site-help-bot/knowledge.json` (generated) |
| Public landing cards | `src/components/seo/PublicSeoLanding.tsx`, `src/config/seoFaqs.ts` |
| Developer setup | `README.md`, `docs/SUPABASE_SETUP.md` |
