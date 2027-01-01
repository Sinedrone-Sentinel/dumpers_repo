# Supabase setup

Use this guide when standing up or catching up the **official** Dumper's Repo Supabase database with migrations.

## If you already have a live database

1. **Do not** re-run the squashed baseline (`001`-`006`) or migrations you have already applied.
2. If you previously ran incremental migrations `001`-`041` from `supabase/migrations_legacy/`, your starting point for this repo is **`042_site_settings.sql`** onward.
3. In **SQL Editor**, run only the migration files you are **missing**, **in numeric order** (see full list below).
4. Each file is idempotent where practical. Errors about existing objects usually mean that step already ran - verify with the sanity checks at the end.

**Latest migration:** `254_wikelo_turn_in_items.sql` (Wikelo hand-in items as trackable stock). Apply missing files in numeric order if catching up. Bot setup: [`docs/DUMPER_SERVICES_BOT.md`](DUMPER_SERVICES_BOT.md).

Open WTB and WTS listing prices are rewritten when the DFP bundle changes. The **Reprice open listings** workflow needs repository secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Preview locally with `npm run reprice-open-listings`, then apply with `npm run reprice-open-listings -- --apply`.

---

## 1. Create a Supabase project

1. [supabase.com](https://supabase.com) → New project
2. Note **Project URL** and **anon public** key for `.env`
3. Note **service_role** key (Settings → API) - needed for Edge Functions; keep secret

---

## 2. Enable Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials
2. Create OAuth 2.0 Client ID (Web application)
3. Add authorized redirect URIs:
   - `https://YOUR_PROJECT.supabase.co/auth/v1/callback`
   - Your app origin(s) for local dev: `http://localhost:5173`
4. Copy the **Client ID** and **Client Secret**
5. In Supabase: Authentication → Providers → Google → Enable
6. Paste Client ID and Client Secret
7. Add your app origin(s) to Site URL and Redirect URLs

---

## 2b. Enable Discord OAuth

1. Go to [Discord Developer Portal](https://discord.com/developers/applications) → New Application
2. Under OAuth2, note the **Client ID** and generate a **Client Secret**
3. Add redirect URI: `https://YOUR_PROJECT.supabase.co/auth/v1/callback`
4. In Supabase: Authentication → Providers → Discord → Enable
5. Paste Client ID and Client Secret
6. Ensure your Site URL and Redirect URLs include your app origin(s) (`https://dumpers-repo.com`, `https://dumpers-repo.com/**`, and `https://dumpers-repo.com/auth/callback` on production). The site uses PKCE and returns to `/auth/callback` after Discord or Google.

> Supabase maps Discord's `global_name` to `full_name` in `raw_user_meta_data`. The existing `handle_new_user` trigger reads `full_name` and populates `display_name` automatically - no changes needed.

---

## 2c. Account linking (Google + Discord)

Members can use **one account** with multiple sign-in methods:

1. **Authentication → Settings → Enable Manual Linking** - required for Connect / Disconnect in app Settings
2. **Automatic linking** (on by default) - when Google and Discord share the same **verified** email, Supabase links them to the same user on first sign-in (works both directions). No duplicate profile is created.
3. **Discord email scope** - the Discord OAuth app must allow email; the app requests `identify email` so auto-merge can match addresses.

Manual linking: a signed-in member can connect an additional provider from **Settings → Connected Accounts**, even when emails differ. At least one sign-in method must remain connected.

---

## 3. Run SQL migrations

From **30 October 2026**, a new table in `public` is not reachable by `supabase-js` until its migration grants the role. Tables already in the live project keep their current grants. A fresh project, a preview branch, or `supabase db reset` creates every table again, so each new migration must grant only what that table's callers use: `SELECT` for members, and `service_role` verbs only when an Edge Function uses the Data API on that table. Member writes stay on `SECURITY DEFINER` RPCs. Do not grant `INSERT`, `UPDATE`, and `DELETE` to `authenticated` just to make the API respond.

In **SQL Editor**, run these files **in order** from `supabase/migrations/`:

| # | File | Summary |
|---|------|---------|
| 1 | `001_core_profiles_auth.sql` | Profiles, auth trigger |
| 2 | `002_bans_admin.sql` | Ban infrastructure |
| 3 | `003_blueprints_catalog.sql` | Blueprint resources catalog |
| 4 | `004_resource_tracker.sql` | Personal inventory, site totals |
| 5 | `005_orders_schema.sql` | Custom orders system |
| 6 | `006_access_rls_functions.sql` | RLS policies, access functions |
| 7 | `042_site_settings.sql` | Site-wide settings (DFP display toggle) |
| 8 | `043_blueprint_order_overrides.sql` | Blueprint orderable overrides |
| 9 | `044_auto_approve_setting.sql` | Auto-approve new signups toggle |
| 10 | `045_remove_preview_features.sql` | Opens preview-gated features to all members |
| 11 | `046_starstrings_data.sql` | Legacy reference data tables (later renamed in 075) |
| 12 | `047_public_auto_approve_read.sql` | Public read for auto-approve status (login page) |
| 13 | `048_blueprints_sync.sql` | Legacy `synced_blueprints` table (dropped in 079) |
| 14 | `049_welcome_modal.sql` | Welcome onboarding (`has_seen_welcome`, always-show setting) |
| 15 | `050_rsi_handle_verification.sql` | RSI Handle verification |
| 16 | `051_support_tickets.sql` | Support ticket system |
| 17 | `052_order_creation_notify.sql` | Notify members on new custom order |
| 18 | `053_pending_rep_limits.sql` | Pending rep order limits + RSI enforcement |
| 19 | `054_order_abuse_prevention.sql` | Min order value, duplicate detection, abuse reports |
| 20 | `055_order_timeouts.sql` | 72h timeouts, rating deadlines, disputes, strikes |
| 21 | `056_officer_rep_immunity.sql` | Officers/super-admins exempt from pending rep limits |
| 22 | `057_guest_preview_anon_read.sql` | Anonymous read for archive reference data |
| 23 | `058_officer_ratings_escalation.sql` | Officer ticket ratings + escalation |
| 24 | `059_mining_tracker.sql` | Mining Tracker entries (member sync) |
| 25 | `060_shop_data.sql` | *(Historical)* Shop tables - dropped by `087` |
| 26 | `061_discord_integration.sql` | Discord webhook integration + message queue |
| 27 | `062_granular_order_events.sql` | Granular Discord order event subscriptions |
| 28 | `063_user_webhook_management.sql` | User-managed Discord webhooks (4 max) |
| 29 | `064_rename_order_fulfilled.sql` | Rename Discord “Order Fulfilled” → “Order Accepted” |
| 30 | `065_discord_cron_job.sql` | pg_cron job to drain Discord queue |
| 31 | `066_fix_queue_status_rpc.sql` | Fix `get_discord_queue_status` RPC |
| 32 | `067_discord_cron_1min.sql` | Discord cron interval → 1 minute |
| 33 | `068_discord_cron_config.sql` | Discord cron config in `app_config` table |
| 34 | `069_order_slot_qualities.sql` | Per-slot quality on order blueprint lines |
| 35 | `070_slot_qualities_rpc.sql` | RPC updates for slot qualities on create/edit |
| 36 | `071_new_user_discord_notification.sql` | Discord notification on new sign-ups |
| 37 | `072_inventory_note_field.sql` | Note field on personal resource inventory |
| 38 | `073_blueprint_owner_counts.sql` | Blueprint owner count RPC for order UI |
| 39 | `074_resource_lore.sql` | Resource lore/description column |
| 40 | `075_game_data_tables.sql` | *(Historical)* Rename `starstrings_*` → `game_*` tables - dropped by `118` |
| 41 | `076_game_data_anon_read.sql` | *(Historical)* Anonymous read on `game_*` tables - dropped by `118` |
| 42 | `077_guest_pending_order_count.sql` | `get_pending_custom_order_count()` for Offline Fulfillment teaser |
| 43 | `078_order_listing_type.sql` | WTB/WTS `listing_type`, semantic buyer/seller RPCs |
| 44 | `079_drop_synced_blueprints.sql` | Drop legacy `synced_blueprints` (sccrafter era) |
| 45 | `080_discord_personal_routing.sql` | Personal + marketplace Discord routing, server-side triggers |
| 46 | `081_rsi_org_schema.sql` | *(Historical)* RSI multi-org tables - dropped by `114` (not site org logo / Discord admin) |
| 47 | `082_discord_market_coalesce.sql` | Marketplace listing churn coalesce + admin quiet-period setting |
| 48 | `083_discord_per_event_webhooks.sql` | Remove webhook cap; per-event sync RPC; return URLs to owner |
| 49 | `084_discord_rsi_personal_webhooks.sql` | Require RSI verification for `my_order_*` webhook registration |
| 50 | `085_shop_socpak_fields.sql` | *(Historical)* Shop socpak fields - dropped by `087` |
| 51 | `086_shop_shelf_vendors.sql` | *(Historical)* Shop shelf vendors - dropped by `087` |
| 52 | `087_drop_shop_data.sql` | Drop shop tables and RPCs (Shops feature removed from app) |
| 53 | `088_mining_tracker_location.sql` | Mining tracker location field |
| 54 | `089_org_logo.sql` | Supabase Storage bucket + super-admin org logo (`ORG_LOGO.png`) |
| 55 | `090_order_line_snapshot.sql` | Blueprint line display snapshot for fulfillment + Discord embeds |
| 56 | `091_wts_partial_purchase.sql` | Partial WTS purchases; listing stays open across child orders |
| 57 | `092_discord_embed_delivery_fix.sql` | Fix oversized Discord embeds + partial-abandon routing |
| 58 | `093_discord_queue_held_status.sql` | Coalesce-held vs ready-to-send Discord queue status |
| 59 | `094_format_dfp_auec_plain.sql` | Drop "(DFP required)" suffix from formatted prices |
| 60 | `095_mining_ledger.sql` | Mining crew payout ledgers + collaborators |
| 61 | `096_mining_ledger_rsi_lookup.sql` | Ledger RSI handle lookup; verified-member-only access |
| 62 | `097_mining_ledger_notifications.sql` | In-app notifications for ledger access, close, payouts |
| 63 | `098_mining_ledger_total_payout.sql` | Total payout RPC (ore profit − deductibles + other) |
| 64 | `099_mining_ledger_gem_profit.sql` | Gem profit: whole-unit count × price per gem |
| 65 | `100_mining_ledger_gem_sold_as_is.sql` | Gems sold as-is: unrefined cSCU only |
| 66 | `101_mining_ledger_partial_payout_notifications.sql` | Notify crew when paid-so-far increases |
| 67 | `102_site_analytics.sql` | Anonymous visitor + tool-time analytics (super-admin dashboard) |
| 68 | `103_fix_wts_partial_deplete_line.sql` | Fix partial WTS when buyer depletes an entire line |
| 69 | `104_group_blueprint_variants.sql` | Per-user FPS weapon/armor variant grouping on Blueprints |
| 70 | `105_analytics_audience_split.sql` | Split analytics by guest vs signed-in audience |
| 71 | `106_analytics_geo.sql` | Approximate visitor geography from IP (no raw IP stored) |
| 72 | `107_member_avg_ttd.sql` | Average fulfiller/seller delivery time on reputation |
| 73 | `108_wts_list_price_bounds.sql` | WTS list price bounds (±20% per line / ±10% full listing) |
| 74 | `109_mining_ledger_site_stats.sql` | Lifetime stats for archived mining ledgers |
| 75 | `110_user_api_keys.sql` | User API keys for external tool auth (Log Watcher webhook) |
| 76 | `111_user_data_wipe.sql` | Settings → My Data: wipe acquired blueprints / tracked resources |
| 77 | `112_dumper_live_tracker.sql` | BP Dumper live missions + watch session flags (Realtime) |
| 78 | `113_dumper_game_status.sql` | BP Dumper in-game session status for live tracker status bar |
| 79 | `114_cleanup_legacy_db_objects.sql` | Drop legacy RPCs, ghost_mode, RSI multi-org schema, game_components, shop remnants |
| 80 | `115_mining_loadouts.sql` | Per-user mining loadout planner state (cross-device sync) |
| 81 | `116_marketplace_ads.sql` | Marketplace listing ads, purchase toasts, dismissals, site/profile toggles |
| 82 | `117_marketplace_ads_rpc_hooks.sql` | Marketplace ad hooks on order RPCs; fix partial WTS line depletion |
| 83 | `118_drop_game_data_mirror_tables.sql` | Drop `game_*` mirror tables - game catalogs ship bundled from parsed JSON |
| 84 | `119_mining_ledger_close_payout_total.sql` | Ledger close records app-computed payout in site stats; skip zero-payout ledgers |
| 85 | `120_bazaar_one_listing.sql` | Bazaar rework: one open WTS + WTB listing per user (pending orders merged), exact-DFP pricing, `append_to_my_listing` / `accept_wtb_partial` / listing line-edit RPCs, listing-aware limits and timeouts |
| 86 | `121_inventory_note_line_key.sql` | Resource Tracker: stock cards unique per resource + quality + note (`note_key`); case-insensitive merge on add; note rename RPC takes current note key |
| 87 | `122_dumper_session_stale_timeout.sql` | BP Dumper live tracker: stale session cleanup after 120s (avoids flicker between 30s pings) |
| 88 | `123_market_edit_digest.sql` | Marketplace: listing edits (add items / change or remove a line) coalesce into one held, diff-only "Listing Updated" Discord digest; net-zero edits (add then remove) send nothing; new listings still post one full announcement |
| 89 | `124_drop_resource_is_active.sql` | Drop `blueprint_resources.is_active` and its partial index - resources are never retired from game files |
| 90 | `125_questionnaires.sql` | Custom questionnaires: super-admin builder, audience targeting, availability window, anonymous answers, submit/decline dispositions, notify fan-out |
| 91 | `126_questionnaire_notification_sync.sql` | `sync_questionnaire_notifications_for_me` - remove stale questionnaire bell items; create missing ones for late-eligible users |
| 92 | `127_questionnaire_exclude_creator.sql` | Exclude questionnaire `created_by` from activate fan-out, pending list, sync, and fill/decline |
| 93 | `128_discord_market_webhook_url_dedupe.sql` | Deduplicate market/personal/legacy Discord webhook lookups by `webhook_url` (fixes coalesced marketplace triple-posts when WTB/WTS/cancel share one channel) |
| 94 | `129_whats_new_ticker.sql` | Site-wide Updates / What's New ticker (DB-backed) |
| 95 | `130_discord_webhook_hardening.sql` | Drop open `discord_webhooks` INSERT RLS; `get_discord_settings` returns `official_webhook_url` only to super-admins and service_role |
| 96 | `131_questionnaire_public_poll_ticker.sql` | `public_results` on questionnaires; publish anonymous option tallies to What's New ticker on archive or soft expiry (hourly cron when pg_cron available) |
| 97 | `132_protect_profile_privileged_columns.sql` | Trigger blocks client UPDATE of `role` / `approved_*` / `rsi_handle_verified*`; drop officer FOR ALL profile policy; `admin_set_user_role` for Admin Panel |
| 98 | `133_lock_mark_rsi_handle_verified.sql` | Revoke client execute on `mark_rsi_handle_verified`; service_role / `validate-rsi-handle` Edge Function only |
| 99 | `134_lock_queue_discord_message.sql` | Queue support Discord from `create_support_ticket`; revoke authenticated execute on `queue_discord_message` |
| 100 | `135_marketplace_rls_rpc_only_writes.sql` | Replace marketplace FOR ALL RLS with SELECT; `cancel_custom_order_requester` for former client status updates |
| 101 | `136_rsi_bio_verify_challenge.sql` | Bio-code RSI verification (`issue_rsi_verify_challenge` / Edge scrape of public citizen Bio); officer `admin_force_rsi_handle_verified` escape hatch |
| 102 | `137_dumper_services_bot_harness.sql` | Partnership Discord bot test harness (first-wins Accept); does not touch personal/market webhooks |
| 103 | `138_partnership_support_category.sql` | Adds `partnership_application` support ticket category |
| 104 | `139_partner_org_services.sql` | Partner applications (support ticket + Discord notify), service_types catalog, partner org services/webhooks |
| 105 | `140_service_requests.sql` | Member service requests, delivery fan-out, first-wins Accept + requester notification (org + pricing) |
| 106 | `141_support_other_and_new_service.sql` | Support ticket categories: Other, Add New Service Request |
| 107 | `142_service_catalog_kinds.sql` | Service kinds (actionable/informative), catalog seeds, 30m/31m timers, tip screenshot storage |
| 108 | `143_service_request_pricing_tiers.sql` | FREE vs FEE request tiers - list/notify split by partner pricing_label |
| 109 | `144_discord_cron_ready_only.sql` | Discord cron skips coalesce-held queue rows (no empty wake every minute) |
| 110 | `145_dumper_invoke_analytics.sql` | BP Dumper Edge invoke stats (30-day daily rows; daily `cleanup-dumper-invoke-daily` cron) + Site Analytics RPC |
| 111 | `146_site_analytics_30day_retention.sql` | Purge site analytics daily/tool/visitor rows older than 30 days (daily cron + one-shot on apply) |
| 112 | `147_discord_cron_secret_apikey.sql` | Discord cron uses `apikey` header (Secret API key / `sb_secret_…`) |
| 113 | `148_officer_ban_members_only.sql` | Officers can ban pending/members only; cannot ban other officers |
| 114 | `149_whats_new_site_ttl.sql` | Whats New `kind` game|site; site/poll TTL 3d, game TTL 7d; site announcements for Dumper Apps + avatar menu |
| 115 | `150_ticker_headline_cleanup.sql` | Short ticker titles; strip legacy prefixes; remove over-detailed site rows |
| 116 | `151_admin_whats_new_crud.sql` | Super-admin ticker CRUD; `ticker_categories` (labels/colors/TTL); delete blocked while active messages use a category |
| 117 | `152_ticker_admin_purge_on_list.sql` | Admin ticker list purges expired rows on load (no “include expired” toggle) |
| 118 | `153_ticker_category_ttl_days.sql` | Per-category TTL days (1-90); system categories protected; questionnaire active count includes open forms |
| 119 | `154_questionnaire_ticker_include_creator.sql` | Creators see their own live questionnaires on the Updates ticker (can open/respond); activate fan-out still skips creator bell spam |
| 120 | `155_rsi_handle_verified_only.sql` | RSI handle written only after verification; client cannot set privileged handle fields |
| 121 | `156_dumper_projected_monthly.sql` | (superseded by 157) projected monthly Edge invokes |
| 122 | `157_dumper_projected_monthly_recent_pace.sql` | Projected monthly Edge = trailing 7-day invoke pace × 30 |
| 123 | `158_scu_resource_full_line_only.sql` | WTS/WTB partial checkout: SCU resources must take the full line; whole-unit items may use integer partial qty |
| 124 | `159_new_user_discord_on_signup.sql` | Staff “New User Joined” Discord fires on signup (`handle_new_user`), not welcome-modal finish; backfill recent unfinished onboardings |
| 125 | `160_rsi_verified_discord_notification.sql` | Staff “RSI Handle Verified” Discord on first verify (Edge + officer force) |
| 126 | `161_dumper_top_users_rolling_30d.sql` | Analytics Top Dumpers Edge invokes always use rolling 30 days (period filter still scopes other Dumper cards) |
| 127 | `162_member_left_discord_and_delete_cleanup.sql` | Staff “Member Left the Site” Discord on self-delete; Discord FK cleanup so profile delete cannot block; Edge also purges service-request screenshots |
| 128 | `163_contributor_team_and_ticker_ttl.sql` | Contributor Team applications/upgrades + GitHub sync RPCs; per-entry ticker `ttl_days_override` (1-366) |
| 129 | `164_fix_list_active_whats_new_volatile.sql` | Fix empty Updates ticker: `list_active_whats_new` is filter-only again (no DELETE in STABLE/read-only RPC) |
| 130 | `165_super_admin_discord_application_events.sql` | Super-Admin Discord: partnership_application + contributor_application event types/toggles |
| 131 | `166_friends_list.sql` | Friends: friendships + private groups; DEFINER RPCs for request/accept/remove/list/friend reads; tighten acquired_blueprints SELECT; hide accepted friends’ Bazaar listings |
| 132 | `167_friends_notify_actions_reorder_groups.sql` | Friends: outbound `friend_request_sent` Notify + clear pending request rows on resolve; `reorder_friend_groups` RPC |
| 133 | `168_friends_rsi_handle_privacy.sql` | Friends privacy: pending search/Notify/list use RSI Handle only; scrub leaked display names in existing friend Notify rows |
| 134 | `169_sync_pending_friend_notifications.sql` | Friends: `ensure_pending_friend_notifications` + backfill; DELETE RLS blocks Clear on pending friend Notify types |
| 135 | `170_friend_discord_personal_events.sql` | Friends personal Discord: `my_friend_request` / `my_friend_accepted` subscribe events; queue RSI-handle embed fields from friend RPCs |
| 136 | `171_friend_default_group.sql` | Friends: per-owner Default group (`is_default`); accept assigns both sides; delete custom group moves members to Default; reorder pins Default last; restore friends’ visibility/trade on Bazaar |
| 137 | `172_friend_invite_links.sql` | Friends: `friend_invite_token` + ensure/rotate/redeem RPCs (multi-use link; per-clicker rate limit) |
| 138 | `173_friends_rsi_verified_invite_stash.sql` | Friends: RSI-verified send/accept; `friend_invite_stashes` until clicker verifies; process on `mark_rsi_handle_verified` |
| 139 | `174_dumper_edge_abuse_guard.sql` | BP Dumper Edge abuse guard: IP auth-fail buckets (429); valid-key burst counters + Discord/Notify super-admin alerts (service_role RPCs only) |
| 140 | `175_support_chat_realtime.sql` | Publish `support_tickets` + `ticket_messages` to `supabase_realtime` (live support queues/chat; typing uses Presence) |
| 141 | `176_wtb_fulfill_without_blueprint_tracker.sql` | WTB fulfill no longer requires the Blueprint tracker; amber confirm on untracked lines |
| 142 | `177_deal_messages.sql` | Per-deal chat (`deal_messages`); `list_deal_messages` / `send_deal_message`; purge on terminal status; sticky `order_deal_message`; personal Discord `my_order_deal_message` |
| 143 | `178_order_timeout_cron_and_warning.sql` | Daily 04:00 UTC `order-timeout-checks` cron (`run_order_timeout_jobs`); WTS/WTB timeout attribution; `get_my_pending_timeout_warning` / `acknowledge_timeout_warning` |
| 144 | `179_own_fulfillment_history.sql` | Fulfillment history SELECT is own rows, last 30 days (including super-admin); monthly `cleanup-old-order-fulfillments` cron on the 1st |
| 145 | `180_purge_deal_messages_on_timeout.sql` | Purge `deal_messages` on fulfiller/buyer timeout, including when a job is released back to `pending` |
| 146 | `181_rep_count_selected_items.sql` | Reputation completed count is blueprint quantity + resource lines on a deal, not one per child order |
| 147 | `182_list_member_order_ratings.sql` | `list_member_order_ratings` — members can read star ratings and optional comments for a buyer or fulfiller score |
| 148 | `183_reputation_one_decimal.sql` | Visible buyer/fulfiller reputation is `X.X` (one decimal), not a rounded integer |
| 149 | `184_anonymous_order_rating_list.sql` | Review modal list does not return rater RSI handle / name; `custom_order_ratings.rater_id` is unchanged |
| 150 | `185_spectrum_citizenid.sql` | RSI Spectrum store + Citizen iD link RPCs; grace clock until super-admin starts it |
| 151 | `186_delete_account_settle_orders.sql` | Account delete: auto 5-star the other party on live deals; cancel pending listings; requester/rater FKs SET NULL |
| 152 | `187_relink_acquired_blueprint_ids.sql` | Remap leftover acquired / target-list IDs (`_scitem` suffix, unique `bp_` Dominance-2). Later patches: `npm run relink-acquired-blueprint-ids` |
| 153 | `188_drop_rsi_bio_verify.sql` | Drop bio-code verify (`rsi_verify_challenges` + challenge RPCs). Member verify is Citizen iD only |
| 154 | `189_mining_advisor_rate_limit.sql` | Smart Cracker advisor: per-member hourly Edge rate buckets + `mining_advisor_try_consume` (`service_role` only). No API keys stored |
| 155 | `190_mining_advisor_saved_key.sql` | Optional end-to-end Advisor secret (`mining_advisor_secrets`). Client wraps with a lock phrase; server stores ciphertext only |
| 156 | `191_citizenid_grace_demote_officers.sql` | After Citizen iD grace ends, daily cron demotes officers who never linked (`citizenid_demote_unlinked_officers`). Super-admin is never auto-demoted |
| 157 | `192_bazaar_line_stock_deduct.sql` | Per-line WTB fulfill / WTS commodity deduct from My Resources at listed qualities (`deduct_from_stock` + `deduct_plan`). `complete_order_craft` no longer reads `profiles.craft_deduct_inventory` |
| 158 | `193_tracked_resources_deduct_copy.sql` | Bazaar deduct shortage errors say Tracked Resources |
| 159 | `194_ticker_game_error_category.sql` | Ticker layout **Game Error** (red `#EF4444`, 14-day TTL) for client-breaking game warnings |
| 160 | `195_ai_chat_rate_buckets.sql` | Per-feature AI chat limiter: `ai_chat_rate_buckets` + `ai_chat_try_consume(user, feature)` (`service_role` only) and read-only `ai_chat_usage(feature)` for the member-facing meter (`authenticated`). Migrates 189's counters, rewrites `mining_advisor_try_consume` as a wrapper, drops `mining_advisor_rate_buckets` |
| 161 | `196_ai_chat_invoke_analytics.sql` | Super-admin AI chat Edge usage: daily rollup (`ai_chat_invoke_daily`) + private identity fingerprints (`ai_chat_identity_daily`, SHA-256 of Gemini keys only). `record_ai_chat_event` (`service_role`) and `get_ai_chat_usage_summary` (`is_super_admin`). 30-day FIFO cron. No question text, no raw keys, no per-user rows |
| 162 | `197_bp_wishlists.sql` | Crafting Wishlist: `bp_wishlists` + `bp_wishlist_items`. Members `SELECT` their own rows only. Create, rename, delete, add, quantity, remove, Got it, and Use My Tracked Resources are SECURITY DEFINER RPCs (10 lists, 20 unique recipes). Got it can deduct one craft from My Resources at the saved qualities |
| 163 | `198_admin_citizenid_members.sql` | Admin Panel member buckets: Citizen iD (`spectrum_citizens.citizenid_sub`), legacy RSI verified, and unverified. `admin_list_members_by_verification` and `admin_get_citizenid_stats` are officer / super-admin only. Refresh tokens are not returned |
| 164 | `199_admin_citizenid_badge_flags.sql` | `admin_citizenid_linked_user_ids` tells officers which of the listed user ids have a Citizen iD link, so RSI tags stay gold for officers and super-admins outside the Members buckets. Officer / super-admin only |
| 165 | `200_ai_chat_release.sql` | `ai_chat_release(user, feature)` (`service_role` only) gives back one hourly ask when Help built the prompt but the Gemini request never went out. Apply after **195** |
| 166 | `201_wtb_scu_buy_range.sql` | WTB SCU lines store `max_quantity_scu`. A fractional minimum floors that max at the next whole SCU. One in-range offer closes the line. Open WTB rows are backfilled. Cancelling a fulfillment restores the original range |
| 167 | `202_stock_card_location_unique.sql` | Drop the leftover user + resource + quality unique rule so the same resource and quality can sit on a second stock card when the location note differs. Identity stays `(user, resource, quality, note_key)` |
| 168 | `203_merge_stock_cards_on_note.sql` | Editing a location note onto a note that already exists for that resource and quality adds the quantities together and keeps one card. Apply after **202** |
| 169 | `204_wts_auto_rating_bucket.sql` | Automatic ratings (buyer no-show, 24h rating deadline, account delete) now land in the same buyer / seller reputation as manual ratings on WTS deals. Swaps existing WTS auto-ratings into the right reputation, fixes the account-delete rating call, and limits `auto_apply_order_rating` to `service_role` |
| 170 | `205_bazaar_buyer_seller_wording.sql` | Rewrites member-facing text inside existing order functions (errors, notifications, Discord) to say Buyer / Seller instead of fulfiller / customer, and updates stored order titles and notifications. Fails if any old phrase is left. Apply after **204** |
| 171 | `206_wts_buyer_report_problem.sql` | **Report problem** follows buyer / seller by listing type, so WTS buyers can report (they were always refused). Officer **cancel** on a deal taken from a listing returns the items to that listing. Apply after **205** |
| 172 | `207_user_notepads.sql` | Header **Notepad**: `user_notepads` (one row per member, 2,000-character cap). Members `SELECT` their own row only; saving goes through the SECURITY DEFINER `save_my_notepad` RPC |
| 173 | `208_ship_shop_loadouts.sql` | Fuzy's Ship Shop: `ship_shop_loadouts` (one jsonb row per account, four builds). No client table writes. `get_ship_shop_loadouts` and `save_ship_shop_loadouts` are SECURITY DEFINER. Apply **209** so any signed-in account can use them |
| 174 | `209_ship_shop_public.sql` | Opens Fuzy's Ship Shop to every signed-in account. `get_ship_shop_loadouts` returns NULL when the account has no row yet, so Offline Mode builds can move onto the account once. Apply after **208** |
| 175 | `210_ship_shop_fraken_fit.sql` | Fuzy's Franken-Fit: one published loadout per ship. Anyone may read it (`get_ship_shop_fraken_fit`, including guests). The save right is pinned to the verified Hotfuzy officer account at apply time (`ship_shop_fraken_owner`). A later handle change does not move it. `save_ship_shop_fraken_fit` overwrites that ship's fit. No client table writes. Zero matching profiles leaves the owner table empty and saves fail closed. More than one match aborts the migration. Apply after **209** |
| 176 | `211_franken_fit_spelling.sql` | Renames the member-facing label to Fuzy's Franken-Fit in the table comments and in any Updates ticker row that still says Fraken-Fit. Apply after **210** |
| 177 | `212_ship_hangar.sql` | Ship Hangar for a signed-in account. `get_ship_hangar` and `save_ship_hangar` are the only client paths. A member can store 10 ships, or 20 when `rsi_handle_verified` is set. Replacing or removing a ship still works if verification is later removed and the hangar is already over 10. Apply after **211** |
| 178 | `213_friends_blueprint_owners.sql` | `get_friends_blueprint_owners` returns RSI handles of accepted friends who own the listed blueprints. Pending and banned friends are left out. Apply after **212** |
| 179 | `214_discord_webhook_groups.sql` | Webhook groups, RSI gate on marketplace alerts, 2-minute listing bursts, 5-minute edit digests, Executive Hangar and Franken-Fit member alerts, and separate org webhook groups. Officer demotion does not use the officer channel. Apply after **213** |
| 180 | `215_cron_run_history_cleanup.sql` | Deletes pg_cron run logs (`cron.job_run_details`) older than 7 days now and nightly at 04:45 UTC (`cleanup-cron-run-history`). The every-minute jobs had grown that log to most of the database. Optional, to give the disk space back right away: run `VACUUM FULL cron.job_run_details;` in the SQL editor once. Apply after **214** |
| 181 | `216_flight_profiles.sql` | Flight Profile: one Star Citizen flight-control XML per member (`flight_profiles`). Members `SELECT` their own row only. Saving replaces the previous file through the SECURITY DEFINER `save_flight_profile` RPC. Apply after **215** |
| 182 | `217_flight_profile_layout.sql` | Flight Profile bay layout (`layout` jsonb). `save_flight_profile_layout` replaces the mounted modules and leaves the uploaded file alone. A layout can be saved before a file exists. Apply after **216** |
| 183 | `218_flight_button_presses.sql` | Flight Profile button-number shifts (`button_presses`). `save_flight_button_presses` stores the accepted press for each placed module. The sheet numbers are saved once as the baseline for the verified `sinedrone_sentinel` profile. Apply after **217** |
| 184 | `219_flight_gear.sql` | Flight gear catalog (`flight_gear`) and external device slots. Members can read which gear is listed. `admin_set_flight_gear_listed` is super-admin only. `save_flight_profile_layout` and `save_flight_button_presses` accept optional `externalLeft` and `externalRight` arrays of two devices, and only when `rsi_handle_verified` is set. External slots reject sticks and throttles. Apply after **218** |
| 185 | `220_flight_gear_list_rudder.sql` | Lists T-Rudders Mk.V (`t-rudder`) so RSI-verified members can place it on External 1 or External 2. Apply after **219** |
| 186 | `221_flight_virpil.sql` | Virpil gear rows, all unlisted, and a `base` kind. A Virpil side saves `setup`, `top`, `main`, and `base`. A VKB side keeps its seven slots. Apply after **220** |
| 187 | `222_list_ship_shop_fraken_ships.sql` | Ship search gold names. `list_ship_shop_fraken_ship_ids` returns the published ship ids. `ship_shop_fraken_listed` mirrors those ids (select only, realtime) so an open page hears a publish or a removal. `delete_ship_shop_fraken_fit` is the owner-only way to take one down. The fit JSON stays on `get_ship_shop_fraken_fit`. Apply after **221** |
| 188 | `223_fix_ticker_launcher_version_4_10_3.sql` | Rewrites patch-day What's New headlines/version from invented `4.10.0` to RSI Launcher `4.10.3` (`4.10.3-live.13165946`). Apply after **222** |
| 189 | `224_drop_capacitor_bookkeeping_ticker.sql` | Removes the `4.10.3-live.13220821` digest that announced capacitor bookkeeping as blueprint changes, plus the misspellings row attached to that same run. Apply after **223** |
| 190 | `225_flight_gear_list_finished.sql` | Lists the finished VKB sheets: Space Combat Edition Standard (both hands), Omni Throttle (both hands), THQ, THQ-V, and ATEM. Gear that stays `listed = false` stays out of the picker. Apply after **224** |
| 191 | `226_whats_new_page_ticker.sql` | Patch What's New is one ticker row that does not expire (`never_expires`). Ingest `replaceByIssueKey` replaces the previous row for that key. Daily cleanup leaves it until a super-admin deletes it. Apply after **225** |
| 192 | `229_patch_page_ticker_exclusive.sql` | What's New (major LIVE only) and What's Coming Soon (any PTU, 7 days) delete each other on ingest. A non-major LIVE patch can retire What's New without inserting a page. Apply after **228** |
| 192 | `227_purchased_quality_zero.sql` | Purchased (Q0) stock is saved as quality `0` instead of `500`, so `500` can mean **Dismantled: Q500** (exactly Q500 from dismantling). Only rows saved before 2026-11-28 19:15:54 UTC (when Dismantled shipped) are touched, so applying it late never turns Dismantled stock into Purchased. Moves those `500` stock cards (merging into a `0` card at the same location), commodity order lines, line `deduct_plan`, wishlist `materials`, and mining ledger rows to `0`; column defaults become `0`. Blueprint `min_quality` / `slot_qualities` are untouched. The `create_custom_order` / update RPCs from **201** still fall back to `500` when a commodity line omits `min_quality`; the site always sends it. Apply after **226**, before deploying the site build |
| 193 | `230_restore_rsi_bio_verify.sql` | Restore bio-code RSI verification. Keep every currently verified member verified. Drop Citizen iD / Spectrum tables, grace clock, and officer-demote cron. Admin Panel members list is RSI verified / unverified. Apply after **229** |
| 194 | `231_command_tent_telemetry.sql` | Command Tent step 1. Tables `command_tent_telemetry` (own full frame), `command_tent_telemetry_live` (filtered copy), `command_tent_share_prefs` (Wallet off by default) and `command_tent_client_status`, all SELECT-only for `authenticated` and in the Realtime publication. `command_tent_upload_telemetry(p_api_key, p_frame)` takes the BP Dumper API key (granted to `anon`; refuses anyone who is not an officer or super-admin with a verified RSI handle, frames over 8 KB, and uploads closer than 1 second). `command_tent_clear_telemetry`, `set_command_tent_share_prefs`, `get_command_tent_live`, and a `*/5` pg_cron job that drops rows older than 10 minutes. Testing access is officers and super-admins only (`command_tent_can_use`). Apply after **230**. No Edge Function change |
| 195 | `232_admin_search_users.sql` | Admin Panel search. `admin_search_users(p_query, p_limit, p_offset)` matches RSI handle, Google name or email across every role and verification state (at least 2 characters, `%` and `_` typed literally). Officer / super-admin only via `admin_require_officer`. Apply after **231**. No Edge Function change |
| 196 | `233_command_tent_friends_grid.sql` | Command Tent friends grid. `command_tent_can_view_row` now also allows an accepted friend, so friends receive each other's share-filtered `command_tent_telemetry_live` row (never the full frame). `get_command_tent_roster()` returns the caller and accepted friends with their live frames. Both sides still need Command Tent access. Apply after **232**. No Edge Function change |
| 197 | `234_command_tent_teams.sql` | Command Tent teams. Tables `command_tent_settings` (team size limit, default 20), `command_tent_teams`, `command_tent_platoons`, `command_tent_squads`, `command_tent_members` (one team per person), `command_tent_invites`. Members only SELECT their own team; every write is a SECURITY DEFINER RPC: `command_tent_take_command`, `command_tent_invite`, `command_tent_respond_invite`, `command_tent_cancel_invite`, `command_tent_upsert_unit`, `command_tent_delete_unit`, `command_tent_assign`, `command_tent_discharge`, `command_tent_remove_member`, `command_tent_leave`, `command_tent_relinquish`, `command_tent_disband`, `admin_set_command_tent_max_members` (super-admin), and the read `get_command_tent_team`. Invites arrive as a `command_tent_invite` bell notification. Team tables join the `supabase_realtime` publication. Telemetry visibility is unchanged (friends, from 233). Apply after **233**. No Edge Function change |
| 198 | `235_command_tent_lead_own_squad.sql` | Command Tent: `command_tent_lead_squad(p_squad_id)` lets the Commander lead any squad and a platoon leader a squad in their own platoon, on top of their post (null steps down). `command_tent_step_down()` lets a platoon or squad leader give up the post with no one to hand it to. `command_tent_relinquish` is replaced so someone handing over their main post stays in the squad they still lead. Apply after **234**. No Edge Function change |
| 199 | `236_command_tent_team_visibility.sql` | Command Tent step 3. `command_tent_team_can_view(viewer, target)` (server-only) follows the chain of command: the Commander sees everyone; a platoon leader sees the Commander, the other platoon leaders and their own platoon; a squad leader sees their platoon leader, the other squad leaders in that platoon and their squad; a squad member sees their squad leader and squad mates; unassigned people see whoever they landed under. `command_tent_can_view_row` now allows self, accepted friends, or that rule, so Realtime on `command_tent_telemetry_live` reaches teammates too (still the share-filtered row only). `get_command_tent_roster()` adds visible teammates and returns `is_friend`, `is_teammate` and `different_shard`. `command_tent_different_shard` (server-only) compares shard ids from the full frames and only returns a flag, and only when the target shares location. Apply after **235**. No Edge Function change |
| 200 | `237_command_tent_succession.sql` | Command Tent succession. `command_tent_vacate(team, user)` (server-only) fills each post a leader gives up: a squad goes to its member who joined first; a platoon goes to the leader of its first squad (who keeps that squad), else its first unassigned person, else anyone in it. The successor gets a `command_tent_promoted` bell notification. `command_tent_step_down`, `command_tent_leave` and `command_tent_remove_member` are replaced to use it. Relinquish with a chosen successor is unchanged. Apply after **236**. No Edge Function change |
| 201 | `238_command_tent_commander_posts.sql` | Command Tent: `command_tent_lead_platoon(p_platoon_id)` lets the Commander also lead a platoon (null steps down; the previous leader stays in it, unassigned). `command_tent_leave` is replaced so a leaving Commander hands command to the first platoon leader, else the first squad leader, else the member who joined first, who keeps the posts they hold; alone, leaving disbands the team. `command_tent_relinquish` is replaced so the new Commander keeps their posts. Server-only `command_tent_place_leader` puts a former Commander in the platoon or squad they still lead. Apply after **237**. No Edge Function change |
| 202 | `239_command_tent_relieve.sql` | Command Tent: `command_tent_relieve(p_kind, p_id)` lets the Commander relieve any platoon or squad leader, and a platoon leader relieve a squad leader in their own platoon (the Commander included). Squad leaders and members cannot. The post is left open and the relieved person gets a `command_tent_relieved` bell notification. `command_tent_relinquish` is replaced so a platoon leader hands over only to someone in their platoon (a squad leader keeps their squad) and a squad leader only to someone in their squad. Apply after **238**. No Edge Function change |
| 203 | `240_command_tent_planning.sql` | Command Tent planning. Tables `command_tent_plan_items` (one mission per team, directives for platoons, sub-directives for squads), `command_tent_tasks` (role or manual, open slot or assignee), `command_tent_plan_templates` (own rows) and `command_tent_role_catalog`; members get SELECT only and RLS shows each row to the people its post allows. Every write goes through DEFINER RPCs (`command_tent_upsert_plan_item`, `command_tent_set_plan_item_published`, `command_tent_upsert_task`, `command_tent_assign_task`, `command_tent_set_task_done`, `command_tent_save_template`, `command_tent_load_template` and their delete / done partners). Completion rolls up by trigger; role tasks tick from telemetry (`command_tent_telemetry_after_write` is replaced to also check roles); open tasks are freed when someone leaves the squad. Published tasks notify the assignee with a `command_tent_order` bell notification. Adds both plan tables to Realtime. Apply after **239**. No Edge Function change |
| 204 | `241_command_tent_share_enforcement.sql` | Command Tent share settings. `command_tent_refresh_live` now keeps only the known status fields (game, menu open, life, locomotion, seat, crew role, operator mode) in the shared copy, since status is always shared. `command_tent_plan_eval_roles` judges role tasks from the shared copy instead of the full frame, so a Quantum traveling task no longer shows quantum travel a member hides. Rebuilds every shared copy once. Apply after **240**. No Edge Function change |
| 205 | `242_command_tent_plan_live_and_unit_templates.sql` | Command Tent planning. Drops `command_tent_set_plan_item_published` and `command_tent_set_task_published`; `command_tent_set_plan_live(p_live)` (Commander) puts every directive, sub-directive and task live or back to draft with the main mission directive and rings the team with a `command_tent_order` notification. New rows follow the mission by trigger, and a directive or sub-directive added to a live plan rings its leader. Existing plans are brought in line once. `command_tent_save_template` becomes `(p_name, p_include_units)` and can keep the platoons and squads with their names; `command_tent_load_template` creates any unit the team lacks (matched by name, within the 10 platoon and 10 squad limits) and points directives and sub-directives back at them. Apply after **241**. No Edge Function change |
| 206 | `243_command_tent_share_master_switch.sql` | Command Tent. Adds `command_tent_share_prefs.share_enabled` (default on). Off, `command_tent_refresh_live` removes the shared copy, so friends and teammates see No signal and role tasks stop ticking; the member still reads their own full frame. `set_command_tent_share_prefs` accepts the new key. The share settings table joins Realtime (own row only by RLS) so the Friends menu, the panel signal light and Share settings stay in step. Apply after **242**. No Edge Function change |
| 207 | `244_command_tent_open_to_members.sql` | Command Tent opens to members. `command_tent_can_use` now accepts any approved role (member, officer, super-admin) with a verified RSI handle; pending accounts stay out. Every Command Tent RPC, RLS policy and the BP Dumper upload use this check. Apply after **243**. No Edge Function change |
| 208 | `245_command_tent_full_telemetry.sql` | Command Tent full telemetry. Adds the `environment` group, `share_environment`, and `view_*` columns (default on) for what the member sees on their own page. `set_command_tent_view_prefs` saves those. Upload accepts frames up to 16 KB. Apply after **244**. No Edge Function change. Members need the matching `DumperApps.exe` before the new fields arrive |
| 209 | `246_third_party_blueprint_api.sql` | StarOrg Codex blueprint sync. Tables `third_party_clients` and `third_party_api_keys`. Members create or revoke a `tp_` key with `issue_third_party_api_key` / `revoke_third_party_api_key`. The key hash is stored; the raw key is returned once. Apply after **245**, then deploy `third-party-blueprints`. |
| 210 | `247_third_party_blueprint_rate_limit.sql` | Hard rate limit for StarOrg Codex sync. `third_party_note_invoke` returns 429 after 20 GETs, 40 single blueprint adds, or 4 batch syncs per minute per member and client. Apply after **246**, then redeploy `third-party-blueprints`. |
| 211 | `248_third_party_drop_version_gate.sql` | Drops `min_version` and `update_url` from `third_party_clients`. StarOrg Codex sync does not check that app's version. Apply after **247**, then redeploy `third-party-blueprints`. |
| 212 | `249_third_party_app_secret.sql` | Adds `third_party_clients.secret_hash`. Approved apps must send `X-Client-Id` and `X-Client-Secret`. Members can no longer SELECT the client table. Apply after **248**, then redeploy `third-party-blueprints`. |
| 213 | `250_third_party_drop_app_secret.sql` | Drops `secret_hash`. Sync needs an enabled `X-Client-Id` and the member `tp_` key. A public desktop download cannot keep an app secret. Apply after **249**, then redeploy `third-party-blueprints`. |
| 214 | `251_drop_site_analytics.sql` | Drops custom site analytics tables, RPCs, and cleanup cron. `record_dumper_api_invoke` only updates `last_used_at`. Apply after **250**, then deploy `supabase-usage` and redeploy `log-watcher-webhook`, `mining-loadout-advisor`, and `site-help-bot`. |
| 215 | `252_command_tent_qt_eta_view.sql` | Command Tent. Adds `view_qt_eta` (default on) so a member can hide the quantum travel timer on their own stats bar. `set_command_tent_view_prefs` accepts the new key. Apply after **251**. No Edge Function change. |
| 216 | `253_command_tent_field_share_view.sql` | Command Tent. Adds `share_fields` and `view_fields` so each shown telemetry reading can be shared or hidden on its own. Adds `share_status` and `view_status`. `command_tent_refresh_live` strips unshared and unshown fields. Apply after **252**. No Edge Function change. |
| 217 | `254_wikelo_turn_in_items.sql` | Inventory Tracker. Adds every Wikelo hand-in item to `blueprint_resources` and to `is_whole_unit_resource`, so they can be tracked in whole units. Apply after **253**. No Edge Function change. |

### pg_cron (migrations 054, 065-068, 144, 147, 178, 179, 196)

Migrations **065-068** schedule a cron job that calls the `send-discord` Edge Function. On Supabase:

1. Dashboard → **Database** → **Extensions** → enable **pg_cron** and **pg_net**
2. Deploy the `send-discord` Edge Function (see below)
3. Run migrations 065-068 if not already applied
4. Set `app_config.supabase_service_key` to the **Secret API key** (`sb_secret_…`) from Dashboard → Settings → API Keys → **Publishable and secret API keys** (the Legacy `service_role` JWT is the wrong value for cron once Edge prefers `SUPABASE_SECRET_KEYS`)
5. Apply migration **147** so cron sends that secret on the `apikey` header (not `Authorization: Bearer`)

If pg_cron is unavailable on your plan, Discord queue messages can still be processed manually from super-admin Discord settings (invoke `send-discord`).

Order timeout enforcement (`order-timeout-checks`, daily at 04:00 UTC) is scheduled by migration **178**. If pg_cron is missing, run this in the SQL editor after applying 178:

```sql
SELECT cron.schedule(
  'order-timeout-checks',
  '0 4 * * *',
  $$SELECT public.run_order_timeout_jobs()$$
);
```

To process already-overdue trades immediately after apply:

```sql
SELECT public.run_order_timeout_jobs();
```

Fulfillment history cleanup (`cleanup-old-order-fulfillments`, 04:00 UTC on the 1st of each month) is scheduled by migration **179**. If pg_cron is missing:

```sql
SELECT cron.schedule(
  'cleanup-old-order-fulfillments',
  '0 4 1 * *',
  $$SELECT public.cleanup_old_order_fulfillments()$$
);
```

To purge rows older than 30 days immediately:

```sql
SELECT public.cleanup_old_order_fulfillments();
```

---

## 4. Deploy Edge Functions

```bash
npm install   # includes Supabase CLI as a dev dependency
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF

npx supabase functions deploy ban-user
npx supabase functions deploy unban-user
npx supabase functions deploy delete-account
npx supabase functions deploy send-discord --no-verify-jwt
npm run copy-blueprint-lookup
npx supabase functions deploy log-watcher-webhook --no-verify-jwt
npx supabase functions deploy third-party-blueprints --no-verify-jwt
npx supabase functions deploy discord-services-interactions --no-verify-jwt
npx supabase functions deploy discord-services-dispatch
npx supabase functions deploy discord-services-expire --no-verify-jwt
npx supabase functions deploy discord-services-bot-invite
npx supabase functions deploy discord-services-post-test
npx supabase functions deploy manage-github-collaborator
npx supabase functions deploy validate-rsi-handle
npx supabase functions deploy check-rsi-handle-exists
npm run copy-mining-advisor-catalog
npx supabase functions deploy mining-loadout-advisor
npm run build-help-knowledge-base
npx supabase functions deploy site-help-bot
npx supabase functions deploy smart-hauler-availability
npx supabase functions deploy supabase-usage
```

| Function | Purpose |
|----------|---------|
| `ban-user` / `unban-user` | Admin user management |
| `delete-account` | User self-service account deletion (RPC cleanup + auth user + service-request screenshots) |
| `send-discord` | Process queued Discord webhook messages (used by pg_cron) |
| `log-watcher-webhook` | Receives blueprint events from BP Dumper; Bearer API key + required `X-Dumper-Version` (426 outdated); IP auth-fail 429 + valid-key burst alerts (mig 174) |
| `third-party-blueprints` | StarOrg Codex blueprint sync. Approved `X-Client-Id` plus member `tp_` key. GET owned blueprints, POST one blueprint or a batch. Apply migrations **246–250** first |
| `discord-services-interactions` | Partnership Dumper Services bot (Accept buttons); Discord signature auth |
| `discord-services-dispatch` | Fan-out service requests to partner Discord channels |
| `discord-services-expire` | Expire open Accept windows + Timed out embeds |
| `discord-services-bot-invite` | Returns bot OAuth invite URL from `DISCORD_SERVICES_APPLICATION_ID` |
| `discord-services-post-test` | Super-admin harness: post N Accept messages for race testing |
| `manage-github-collaborator` | Contributor Team: invite/update/remove GitHub collaborators after approve/upgrade/leave/revoke |
| `validate-rsi-handle` | Signed-in member: scrape public RSI Bio for the challenge code, then `mark_rsi_handle_verified` |
| `check-rsi-handle-exists` | Signed-in read-only check that an RSI handle exists (Mining Ledger crew) |
| `mining-loadout-advisor` | Smart Cracker Advisor (signed-in JWT). Members paste a Gemini key, or unlock a client-wrapped copy from their profile. Apply migrations **189–190**, **195**, then **196** (usage meter + super-admin Edge analytics) |
| `site-help-bot` | Site Help chat (signed-in JWT). Same saved Gemini key; answers from the Information Archive and only the catalogs that question needs, baked into `knowledge.json`. The hourly counter moves when the question is sent to Gemini. Apply migrations **190**, **195**, **196**, and **200** first |
| `smart-hauler-availability` | Live UEX stock for Smart Hauler and the UEX Lookup commodity rows. Open to guests (the anon key is enough, no sign-in check). Reads the public UEX price feed, caches it for 10 minutes, and returns buy/sell availability, SCU, status, and the report date from the last 7 days. No secrets, no migration |
| `supabase-usage` | Super-admin `/analytics`. Reads Supabase usage and API traffic with `MANAGEMENT_API_TOKEN`. Apply migration **251** first |

Edge secrets for the Partnership bot: `DISCORD_SERVICES_PUBLIC_KEY`, `DISCORD_SERVICES_BOT_TOKEN`, `DISCORD_SERVICES_APPLICATION_ID` (see [`DUMPER_SERVICES_BOT.md`](DUMPER_SERVICES_BOT.md)).

Edge Functions receive platform secrets automatically (`SUPABASE_SECRET_KEYS`, plus deprecated `SUPABASE_SERVICE_ROLE_KEY`). **Never** expose secret / service_role keys in frontend code.

### Edge Function secrets

**AI chats (Smart Cracker Advisor and site Help):** no site Gemini/OpenAI secret and no wrap secret. Members paste a key each visit, or save a copy they encrypt in the browser with a lock phrase (PBKDF2 + AES-GCM). The database stores ciphertext only, and one saved key serves both chats. Each chat gets its own 20/hour bucket from migration **195**, and both report usage back so the chat can show a live `x/20 this hour` meter. Help spends a question only when it sends the prompt to Gemini; migration **200** returns that question if the request never goes out. Apply migrations **189–190**, **195**, and **200**, then:

```bash
npm run copy-mining-advisor-catalog
npx supabase functions deploy mining-loadout-advisor
npm run build-help-knowledge-base
npx supabase functions deploy site-help-bot
```

**Contributor Team:** set Edge secret `GITHUB_CONTRIBUTORS_TOKEN` to a fine-scoped GitHub PAT (or GitHub App installation token) that can manage collaborators on the configured public repo. Without it, `manage-github-collaborator` returns 503 and marks sync error.

Set these under **Project Settings → Edge Functions → Secrets** (or let semantic-release create them):

| Secret | Purpose | How it is updated |
|--------|---------|-------------------|
| `LATEST_DUMPER_VERSION` | Optional hotfix raise for the desktop version gate | Auto-set to the new semver by `build-releases.yml` after VirusTotal publish. Bundled `dumper-version.json` on Edge is the baseline; a **stale older** secret cannot pin below the bundle. |
| `MANAGEMENT_API_TOKEN` | Super-admin `/analytics` reads project usage and API traffic | Create a personal access token with Read only on Project settings, Organization settings, Disk config, Add-ons, Usage analytics, and Logs, then `npx supabase secrets set MANAGEMENT_API_TOKEN=...`. Secret names cannot start with `SUPABASE_`. Optional: `USAGE_PROJECT_REF`, `USAGE_ORG_SLUG`. |

BP Dumper's minimum Star Citizen **major.minor** (e.g. `4.8`) is **baked into each release build**, not stored in Supabase. When game data is parsed (`parse-extracted-data.mjs`), `npm run sync-min-game-version` updates `scripts/bp-dumper-py/_min_game_version.py` from `src/data/game-build-version.json`.

### What's New ticker (`129` + `149` + `150` + `151`)

Apply migrations through `229_patch_page_ticker_exclusive.sql` for the bottom Updates ticker and super-admin management UI (avatar → **Site admin** → **Updates Ticker**). What's New (`patch:whats-new`) is a major LIVE release and stays until the next LIVE patch retires it. What's Coming Soon (`patch:whats-coming`) is the latest PTU patch, lasts 7 days, and replaces the previous PTU row. The two are never active together.

| Piece | Role |
|-------|------|
| `whats_new_entries` | Rows keyed by `issue_key` + `version`; `kind` is `game` or `site`; optional `ticker_category_id` |
| `ticker_categories` | Layout categories (slug, label, accent hex, **ttl_days** 1-90); seeded Site / Game / Game Error / Questionnaire / Dumper Apps |
| `list_ticker_categories()` | Anon/authenticated read of layout categories for badge colors |
| `list_active_whats_new()` | Anon/authenticated read - **game** rows 7 days, **site** rows 3 days (includes category layout fields) |
| `ingest_whats_new_entries(jsonb)` | Super-admin or `service_role` insert; **skips** if same issue+version (or identical headline for that version) already exists; resolves `ticker_category_id` |
| `cleanup_expired_whats_new()` | Deletes by kind TTL (site 3d / game 7d) - scheduled daily via pg_cron when available |
| `admin_*_whats_new_*` / `admin_*_ticker_category*` | Super-admin only CRUD; category delete blocked while **active** messages use that category; admin list runs `cleanup_expired_whats_new` so expired rows are gone |

Local parse flow: append `extracted-data/whats-new-pending.jsonl` → RPC ingest → wipe file. Put `SUPABASE_SERVICE_ROLE_KEY` in `.env` on the parse machine (never in the browser). Retry with `npm run push-whats-new`.

### Discord webhook hardening (`130_discord_webhook_hardening.sql`)

Apply migration `130`, then redeploy `send-discord`:

```bash
npx supabase functions deploy send-discord
```

| Change | Effect |
|--------|--------|
| Drop open INSERT RLS on `discord_webhooks` | Anon/members can no longer insert rows directly; `/discord-subscribe` still works via `sync_my_discord_event_webhooks` |
| Mask `official_webhook_url` in `get_discord_settings` | Only super-admins and `service_role` receive the staff webhook URL |
| `send-discord` auth | Cron: exact match of the project **Secret API key** (`sb_secret_…`) on the `apikey` header (migration `147`). Manual Process Queue: verified super-admin user JWT. Deploy with `--no-verify-jwt`. Set `app_config.supabase_service_key` from Dashboard → Settings → API Keys → **Publishable and secret API keys** (not the Legacy JWT tab). |

Staff webhook **rotation** in Discord is optional after this - do it only if you suspect the URL was already pulled.

### Public questionnaire polls (`131_questionnaire_public_poll_ticker.sql`)

Apply migration `131`. Super-admin questionnaire editor gains a **Public poll** checkbox (off by default). When checked:

- **Archive** posts anonymous radio/checkbox tallies to the Updates ticker (`POLL RESULTS: …`)
- Soft expiry (`available_until`) is swept hourly by `publish_due_public_questionnaire_results` (pg_cron when available) - archives the row and posts results
- Free-text answers are counted only (bodies never go on the ticker)
- Results stay on the ticker for the **site** What's New TTL (3 days)

### BP Dumper webhook API

Members copy a personal API key from the **BP Dumper** modal (avatar menu, or Blueprints / Mission Tracker callout). Only the BP Dumper desktop program uses this key; it calls the deployed `log-watcher-webhook` Edge Function.

After migrations **145** / **174**, redeploy the webhook so invoke analytics and abuse-guard RPCs stay in sync with Edge:

```bash
npm run copy-blueprint-lookup
npx supabase functions deploy log-watcher-webhook --no-verify-jwt
```

**Drop-offs (migration 228):** `dumper_active_missions.dropoff` stores the current turn-in (kind, place, deliver text, body-local coordinates) from BP Dumper. Members can only select their own rows. Apply 228, then redeploy `log-watcher-webhook`.

### StarOrg Codex blueprint sync

Apply migrations **246** through **250**, then deploy the scoped function. Members create a `tp_` key on Dumper Apps → StarOrg Codex. The approved app sends its client id. Contract: [`docs/THIRD_PARTY_BLUEPRINT_API.md`](THIRD_PARTY_BLUEPRINT_API.md).

```bash
npm run copy-blueprint-lookup
npx supabase functions deploy third-party-blueprints --no-verify-jwt
```

**Command Tent telemetry (migration 231):** BP Dumper (Windows exe) can stream the game's local telemetry to the site. It streams automatically whenever Game Telemetry is on in Star Citizen (`COMMAND_TENT_TELEMETRY=false` in the dumper `.env` turns it off); the game's own passphrase is read from `attributes.xml` and is never uploaded or logged. The exe posts to PostgREST `/rest/v1/rpc/command_tent_upload_telemetry` with the public anon key and the member's BP Dumper API key, so apply 231 and no Edge Function is involved. While in testing only officers and super-admins with a verified RSI handle are accepted; everyone else gets `not_allowed`.

**Abuse guard (migration 174, Edge):** malformed/`Invalid API key` traffic is counted per client IP; after ~25 fails in ~60s the IP is blocked with **429** (~10 min) and staff get a Discord/Notify alert (30 min cooldown). Accepted traffic with a **valid** key is classified (`ping` / `get_sync` / `blueprint` / `other`); bursts above normal dumper rates alert super-admins with **user id + RSI/email** (alert only — does not 429 bulk blueprint import). Thresholds: ping >10/min, GET sync >30/min, other >120/min, blueprint >900/min.

**Base URL:** `https://dcyugmcvlmhlfmillzma.supabase.co/functions/v1/log-watcher-webhook` (hardcoded in BP Dumper; members only need their API key)

**Auth header (all requests):** `Authorization: Bearer dr_<your_api_key>`

**POST - mark blueprint acquired**

```json
{
  "type": "blueprint_received",
  "blueprint": "<displayName or internalName from Game.log>",
  "contractDefinitionId": "<optional - from log marker for disambiguation>"
}
```

- `blueprint` should be the catalog **internalName** when the client can resolve it (preferred). If not, send the original Game.log display text - the server checks internalName first, then maps display names.
- Optional `contractDefinitionId` from log markers helps disambiguate armor variants.
- Response `200`: `{ "success": true, "blueprint": "<internalName>", "blueprintName": "...", "resolvedVia": "internal"|"display"|"contract", "duplicate": false }` - green-check site notification on new inserts only.
- Response `202`: `{ "error": "ambiguous_blueprint", "displayName": "...", "notificationSent": true }` - sends a red-× site notification to mark manually on Blueprints.
- Response `400`: unknown blueprint (not in catalog).
- Idempotent: duplicate inserts return `duplicate: true` without error or success notification.
- Also clears the blueprint from the member's Mission Tracker target list on new acquire.

**GET - sync acquired blueprint IDs**

```json
{ "success": true, "blueprints": ["behr_smg_ballistic_01", "..."] }
```

**Example curl**

```bash
curl -X POST "https://dcyugmcvlmhlfmillzma.supabase.co/functions/v1/log-watcher-webhook" \
  -H "Authorization: Bearer dr_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"type":"blueprint_received","blueprint":"behr_smg_ballistic_01"}'
```

**Error codes:** 401 invalid/missing key · 403 banned or pending approval · 426 outdated `X-Dumper-Version` · 429 auth-fail IP bucket · 405 wrong HTTP method · 400 invalid JSON or blueprint ID

> **Removed from repo:** `sync-blueprints` (sccrafter.com), `sync-starstrings` (StarStrings), and `sync-game-data-to-db.mjs` (Supabase `game_*` mirror tables, dropped in migration 118). All game catalogs ship bundled from parsed `game-*.json`.

---

## 5. Promote a super-admin

After your first sign-in (Google or Discord) (creates a `pending` profile):

```sql
UPDATE public.profiles
SET role = 'super-admin', approved_at = now()
WHERE email = 'your-google-email@example.com';
```

---

## 6. Configure the frontend

Copy `.env.example` to `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

Optional (production uses the official DFP host - see DFP.LIC):

```env
# Dev only - local public/ copy from dfp-engine-private build
# VITE_DFP_ENGINE_BASE_URL=http://localhost:5173
```

---

## 7. Build and host

```bash
npm install
npm run build
```

Deploy `dist/` to your static host. See [docs/SELF_HOSTING.md](SELF_HOSTING.md).

---

## 8. DFP hosting

Production loads DFP from **https://www.dumpers-repo.com** (or same-origin on that host):

- `/dfp-engine.js`
- `/dfp-version.json`

Do not rehost the engine on other public sites.

---

## Sanity checks

After applying migrations, verify key features:

```sql
-- 077: Offline Fulfillment teaser
SELECT public.get_pending_custom_order_count();

-- 078: WTB/WTS marketplace
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'custom_orders' AND column_name = 'listing_type';

-- Shop tables removed (087) - skip if migration 087 applied

-- 118: game data mirror tables removed (catalogs ship bundled with the site)
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_name LIKE 'game_%';  -- should return no rows after 118

-- 079: legacy sccrafter table removed
SELECT to_regclass('public.synced_blueprints');  -- should be NULL

-- 080: personal Discord routing
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'discord_message_queue' AND column_name = 'target_user_id';

-- 081 + 114: RSI multi-org schema removed (not site org logo / Discord admin)
SELECT to_regclass('public.user_rsi_org_affiliations');  -- should be NULL after 114

-- 114: ghost_mode and game_components retired
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'ghost_mode';  -- NULL after 114
SELECT to_regclass('public.game_components');  -- NULL after 114

-- 082: marketplace Discord coalesce
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'discord_settings' AND column_name = 'market_coalesce_enabled';

-- 084: RSI gate on personal deal webhooks
SELECT pg_get_functiondef(oid) LIKE '%my_order_%'
FROM pg_proc
WHERE proname = 'sync_my_discord_event_webhooks';
```

---

## Legacy migrations

`supabase/migrations_legacy/` (001-041) is historical audit only - **not** for new installs.
