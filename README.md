# Dumper's Repo

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Sinedrone-Sentinel/dumpers_repo/badge)](https://scorecard.dev/viewer/?uri=github.com/Sinedrone-Sentinel/dumpers_repo)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/13989/badge)](https://www.bestpractices.dev/projects/13989)
[![OpenSSF Baseline](https://www.bestpractices.dev/projects/13989/baseline)](https://www.bestpractices.dev/projects/13989)

**Buy. Craft. Sell.** — Blueprint tracking, mining tools, resource coordination, and a member marketplace for Star Citizen.

**Official site:** [dumpers-repo.com](https://www.dumpers-repo.com) (Sinedrone Sentinel / Michael Linzenmeyer / RSI `Sinedrone_Sentinel`).

**License:** [Apache-2.0](LICENSE) for repository source (including Dumper Apps). **Trademarks** reserved — [TRADEMARK.md](TRADEMARK.md). **DFP** engine remains proprietary — [DFP.LIC](DFP.LIC).

## Contents

- [What is Dumper's Repo?](#what-is-dumpers-repo)
- [Site map](#site-map)
- [Features](#features)
- [Authentication & roles](#authentication--roles)
- [Offline Mode](#offline-mode)
- [BP Dumper](#bp-dumper-desktop)
- [Dumper's Fair-Value Price (DFP)](#dumpers-fair-value-price-dfp)
- [For developers](#for-developers)
- [Documentation](#documentation)
- [Ownership](#ownership)
- [Disclaimer](#disclaimer)

---

## What is Dumper's Repo?

A static React SPA backed by Supabase. Members browse a game-data-driven blueprint catalog, track missions and resources, run mining reference tools, and trade through a DFP-priced marketplace. Officers approve sign-ups and handle support; super-admins manage game-data refreshes, Discord delivery, and site-wide settings.

Member-facing how-tos live in the in-app **Info Archive** (`/archive`) and the printable offline guide at [`public/archive-guide.html`](public/archive-guide.html) (regenerated on each production build).

---

## Site map

Full developer map (every route, tab, analytics id, data file, table, RPC, Edge Function and the shared quality rules): [docs/SITE_MAP.md](docs/SITE_MAP.md).

| Route | Page | Access |
|-------|------|--------|
| `/` (signed out) | Public SEO landing | Everyone — Sign in or Browse tools offline |
| `/blueprints` | Public crafting blueprint database (crawlable catalog) | Everyone (no account) |
| `/blueprints/{slug}` | Public per-blueprint fact sheet (materials + reward missions); CTAs open the live tracker | Everyone (no account) |
| `/` (offline / signed in) | Blueprints (full tracker UI) | Offline + members |
| `/wikelo` | Wikelo | Offline + members |
| `/targets` | Mission Tracker | Offline + members |
| `/targets/live` | Live Mission Tracker | Members (BP Dumper watch mode) |
| `/resources` | Inventory Tracker | Offline + members |
| `/mining-tracker` | Mining Tracker | Offline + members |
| `/commodity-lookup` | UEX Lookup | Offline + members |
| `/shop-cart` | Shopping Cart | Offline + everyone |
| `/ship-shop` | Fuzy's Ship Shop | Offline + everyone |
| `/loot-finder` | Loot Finder | Offline + everyone |
| `/executive-hangar` | Executive Timer | Offline + everyone |
| `/dumper-apps` | Dumper Apps (BP Dumper, StarOrg-Strings, RSI+, SC Deck) | Offline (StarOrg/RSI+/SC Deck); BP Dumper tab needs approved member |
| `/command-tent` | Command Tent (live status panels for you and your friends, then teams with platoons and squads after Take Command, and mission planning with directives, tasks and templates; needs a verified RSI handle) | Members (RSI verified) |
| `/orders` | My Listings | Approved members |
| `/bazaar` | The Bazaar | Approved members (offline: open-listing count only) |
| `/archive` | Info Archive | Offline + members |
| `/privacy` | Privacy Policy | Everyone (no account) |
| `/contribute` | Contribute / Contributor Team apply | Approved members |
| `/contributor-team` | Contributor Team admin | Super-admins |
| `/discord-subscribe` | Discord Webhooks | Signed-in members |
| `/partnership` | Org Partnership | Approved members (RSI verified to apply/manage) |
| `/support-dashboard` | Support Dashboard | Officers + super-admins |
| `/analytics` | Site Analytics | Super-admins |
| `/guest-locked` | Feature preview gate | Offline users (locked features) |

Header (signed-in): **?** Help, **Friends**, **Request Services** (RSI verified). Avatar menu: **Account** (Settings, Ship Hangar, Dumper Apps, Webhooks, Partnership when RSI verified, Contribute), **Help** (Support for members/officers), **Officer** (Support Dashboard, Admin Panel, Officer Tools), **Site admin** (super-admins: Site Analytics, Discord, Questionnaires, Updates Ticker, DB Actions, Contributor Team). Offline Mode header: **Dumper Apps** (opens StarOrg/RSI+/SC Deck; BP Dumper tab locked) + **Sign in**.

---

## Features

### Blueprints (`/`)

- Browse the full crafting catalog with search, category, material, and acquisition filters (filters persist per account in the browser)
- Vehicle Components: after you pick a type (Cooler, Shield, …), Class (Military / Civilian / Stealth / Industrial / Competition) and Grade (A–D) chips appear — cards show the same chips
- Mark blueprints **acquired**; starter defaults may reappear on refresh until marked
- **Members** dropdown (when you have friends) — filter the grid by Mine or a friend’s acquired collection; checkboxes still update only yours
- Blueprint detail modal: crafting materials, components, stats, **Dumper's Fair-Value Price (DFP)** at selectable quality bands
- Signed in: the open quality dropdown shows My Resources stock per band as `X.XXXscu` (Purchased (Q0) not counted); also in the Can Acquire modal, scoped to the location chip
- **Missions** on each blueprint lists every contract that rewards it and opens Mission Tracker browse
- Add blueprints to a session **order draft** (continues on My Listings) or **target list** (Mission Tracker)
- Optional **Display** setting: group FPS weapon and armor variants into expandable family cards (off by default)
- **BP Dumper** syncs acquired marks from `Game.log` automatically

### Wikelo (`/wikelo`)

- All **Wikelo Emporium barter trades** parsed from game contract data (`game-wikelo-trades.json`)
- Category filter tags: Ships, Ground Vehicles, Armor, Weapons, Gear, Favors
- Hand-in dropdown lists every turn-in item and shows trades that ask for the selected item
- Cards show hand-in costs, rewards, Wikelo rep gained, customer-rank gates, and intro-mission requirements
- **DFP** prices each trade from the fair value of its hand-in items; game-bound vehicle rewards show **N/A**
- **Mission** button jumps to the Wikelo Emporium faction in Mission Tracker browse

### Mission Tracker (`/targets`)

- **My Tracker** — personal wishlist of blueprints you are grinding toward
- **Browse Missions** — pick a faction, browse mission pools with location/rep/category tags and X/X progress per location. A title with several locations starts collapsed; expand it to see the rows. **Show ALL Missions** is off by default and, when on, also lists contracts that award reputation and no blueprint. My Tracker checklist groups by faction and starts collapsed
- **In-game titles** — `~mission(...)` title blanks are filled from contract properties (rank, cargo grade, objects) or shown as `[Location]` / `[Ship]` / `[Target]` stand-ins (`scripts/lib/missionTitleTemplate.mjs`); search matches a pasted in-game title against them
- **ASD Finder** — every Onyx facility (unmarked in game) by moon, with search and a route from a starting location. Shares the Caves routing in `src/lib/caveNav.ts`; data from `game-onyx-facilities.json`
- **Show Inactive / Show Out of Season** — both off by default. Not For Release contracts, and event contracts outside their dates (`src/data/mission-events.json`), stay hidden until checked
- **System filter** — narrow Browse Missions to Stanton / Pyro / Nyx (faction cards + mission lists follow the filter); every blueprint-reward contract stays visible even after all its blueprints are collected
- **Rep effect tags** — completion gains plus any cross-faction losses per mission (from game contract data)
- **🔒 Prerequisite chips** — gated contracts link to the intro/starter missions that unlock them
- **📍 Locality tags** — where you must be for a contract to appear (game `MissionLocality` gates)
- Investigation, collection, and bounty mission families (including Hathor PAF sites) with color-coded tag legend
- Header shortcuts: **Dumper Apps** (`/dumper-apps` — BP Dumper setup + API key, StarOrg-Strings, RSI+, SC Deck) and **Live Tracker** (`/targets/live`)
- Dismissible callout explains the BP Dumper + Live Tracker workflow

### Live Mission Tracker (`/targets/live`)

- Real-time columns: **active in-game missions** (left) and **pool blueprints still to acquire** (right)
- Blueprints come from the contract id in the game log. When only the mission's name is known and missions with that name give different blueprints, they show in red as **Potential** until the id arrives
- Every active mission lists its completion rewards (faction rep, plus event track points such as RSI Discovery Transport / Collection / Defense and the Personal total) from `src/data/game-mission-rewards.json`, which parse builds for all contracts, not just blueprint ones. Sub-contract ids from the game log resolve to their parent contract. `npm run patch-audit` fails if that file is not rebuilt for the current game build or no longer matches the game files (added, removed, or changed rewards)
- Requires **BP Dumper** in watch mode with your personal API key
- **Session status bar**: connected in the PU, quit to menu, game closed, crash recovery window (one hour), reconnected
- Uses Supabase Realtime on `dumper_active_missions`; clears when watch mode stops
- Two or more drop-offs show a Route button. If every one is supply cargo from the Game.log deliver line and none of them also have a pickup, the route buys exact crate sizes (1, 2, 4, 8, 16, 24, 32) and names those crates at each drop-off. Otherwise it stays a jump-order route

### Inventory Tracker (`/resources`)

- Log personal stock by resource and **quality band** (SCU); optional per-row notes (e.g. hangar / ship location)
- **Cards** view (edit quantities) and **List** view (read-only overview)
- Location filter chips appear automatically from stock notes (case/punctuation-insensitive; refresh when cards change)
- **WTS / WTB** on My Resources cards (signed-in, RSI verified): Finish posts that resource + quality at exact DFP, prefilling SCU on hand; an existing line is **set** to that qty (not added). WTS enables deduct-from-Tracked-Resources on ready
- Mined/refined ore uses the game's quality bands; salvage, harvest and trade goods use a single fixed Q0 tier
- **Dismantled: Q500** sits at the top of every refined-material quality picker for materials returned by dismantling a standard item (saved as exactly `500`; Purchased is saved as `0` since migration `227`). **Purchased (Q0)** is valued like Q500 for DFP and listings but never counts for crafting: Can Acquire, Craft, craft pickers, wishlist coverage, Got it, RS Track Missing and blueprint stock deductions all skip it
- **Friends Resources** tab (when you have friends) — read-only list of a friend’s My Resources stock
- **Can Acquire** tab lists acquired blueprints you can make from tracked stock (with optional *Close, no Cigar*); note chips plus **ALL** scope craftability and Craft deductions to one location; ready recipes get a **Craft** button in the blueprint modal that deducts materials at the quality tiers you pick (only owned tiers shown), with a short anti-double-click cooldown; never uses friend stock
- **Wikelo Trades** list in Can Acquire: released trades covered by tracked stock, with have/need per hand-in (`src/lib/wikeloAcquire.ts`). Same *Close, no Cigar* rule as blueprints; any quality counts. Hand-ins come from `game-wikelo-trades.json` (`WIKELO_TURN_IN_RESOURCES`), count in whole units, and are track-only (no WTS/WTB) where DFP has no stock price. **Trade made** on a ready trade removes the hand-ins from stock, lowest quality first, unless the member unchecks it
- **Crafting Wishlist** (signed in) sits after Can Acquire: up to 10 named lists, 20 unique recipes each. **Add to Crafting Wishlist** on a blueprint saves that blueprint with the material qualities selected and a quantity. The aUEC shown is the Dumper's Fair-Value Price of those resources, the cost to buy them. Each list shows an overview tag per resource and quality (red/green against My Resources when **Use My Tracked Resources** is on). **Got it** lowers one; with **Use My Tracked Resources** it also deducts one craft from My Resources at those exact qualities. **RS Track ALL** / **RS Track Missing** (list header and per blueprint) add those ores to Mining Tracker → RS Tracker; Missing only adds ores My Resources can't cover
- **Site Total** rollup (officers and super-admins only) — org-wide inventory aggregate
- Resource catalog = blueprint materials + `extraResources.ts` (UEX list) + every other in-game cargo commodity from `game-commodities.json` (Ship Ammunition, countermeasures, trade goods; unrefined ore excluded). After a patch parse, a super-admin runs **DB Actions → Sync** to push new rows to `blueprint_resources`

### Smart Hauler (`/smart-hauler`)

- Signed-in approved members only; guests see a locked menu item. Not prerendered for SEO
- Plans a cargo run for a flyable ship with cargo, to **a profit goal** or **a number of trades** (1–20). A ship picked from My Hangar uses the cargo modules saved on that build, including a freight elevator when that lift has a cargo grid. On the Galaxy, only the cargo module adds that lift. Profit goals are a dropdown by cargo size (`profitGoalOptions` in `src/lib/smartHauler.ts`), about one hour of hauling; ships under 4 SCU can only set trades
- Uses the aUEC on hand, then the aUEC each sale should leave, to size the next load. Each stop is capped by live stock, cash, hold space, and crate sizes both terminals list
- Prices, terminals, and crate sizes come from the baked UEX index. Live buy/sell availability comes from the `smart-hauler-availability` Edge Function whenever a buy or sell list is built, and only a check from the last 7 days is used. If it fails, the baked list is used and the step says local info may not match demand
- **Sell what I have**: per-commodity rows (SCU, smallest and largest crate) and **Find buyers** for one route that sells every added commodity, with Zero / Partial / Full follow-ups

### Flight Profile (`/flight-profile`)

- Signed-in members only, from the avatar menu. Guests see the locked page. Marked EXPERIMENTAL
- Two setup panels, left and right. Each has a Setup menu: VKB or Virpil. A VKB bay holds a matching-hand stick or throttle, plus the mounts that hardware can take. A Virpil bay is Top, Main, and a base under a stick grip. A throttle or an all-in-one stick leaves that base grey. Two sticks are allowed. Two throttles are allowed when each matches that side. A left-hand stick or throttle stays on the left. A right-hand one stays on the right. A control with no hand can sit on either side
- RSI-verified members also get External 1 and External 2. Each holds two extra devices. The menu filters by manufacturer, with ALL selected. Sticks and throttles stay on the setup panels
- One uploaded Star Citizen flight-control XML replaces the saved file (`save_flight_profile`). The modules placed in the bays are saved separately (`save_flight_profile_layout`) and restored on the next visit. In Chrome or Edge, Show Map waits until each placed module has an accepted button press (`save_flight_button_presses`). The browser controller list stops at button 32, so SEM and STEM are read from the throttle after the member chooses that controller. Chrome asks the first time. Joystick 1 actions stay on the stick and joystick 2 actions stay on the throttle. The sheet numbers are the `sinedrone_sentinel` mapping. Show Map draws joystick and HOTAS assignments and ignores keyboard and mouse binds
- Apply migration **216**, then **217**, then **218**, then **219**, then **220**, then **221**, then **225**. Gear that is not listed in `flight_gear` stays out of the picker. T-Rudders Mk.V is listed and shows on External 1 and External 2. Space Combat Edition Standard, the Omni Throttle, THQ, THQ-V, and ATEM are listed. Virpil products stay unlisted until one is approved

### Friends (header)

- Header Friends control (between notifications and avatar): add by RSI Handle, remove, private reorderable groups — RSI-verified members only (both sides)
- Share invite (Friends header) — reusable multi-use link; invite is saved until the visitor verifies RSI, then a pending request is created (you still Accept/Deny)
- Rotate invite link under Settings → Security to invalidate a previously shared link (Share invite never rotates; also invalidates saved codes)
- Incoming/outgoing friend requests are managed from the notification bell (Accept / Deny / Cancel)
- View friends’ acquired blueprints (Blueprints Members) and personal resources (Friends Resources)
- Friends organize private groups (Default + custom bands); accepted friends can browse and trade each other’s Bazaar listings
- Optional Discord Webhooks (My activity): friend request received / accepted (RSI Handle only)

### Notepad (header)

- Pen-and-pad button pinned to the far right of the header slides a see-through note pad over the right side of the page; only that button opens or closes it, and the rest of the page stays usable
- Plain text up to 2,000 characters, line breaks and spacing kept exactly; **Save** (or Ctrl+S) and **Clear**
- Signed in: `user_notepads` (one row per member, saved via `save_my_notepad`). Offline Mode: `localStorage`, copied to the account on first sign-in when the account has no note yet
- Unsaved edits survive page changes; leaving the site, refreshing, or signing out warns first

### Mining Tracker (`/mining-tracker`)

Four tabs — **RS Tracker**, **Mining Guide**, **Ledgers** (RSI-verified), and **Caves** (works signed out).

**RS Tracker**

- Reference grid of base RS signatures and cluster spawn odds; track up to two cards per ore (Surface / Asteroid) plus optional per-site location cards
- **RS signature** field next to the ore search matches a scanner reading only to cluster sizes the game files actually spawn (skipped sizes such as 2-rock Aluminum are excluded). Surface and Asteroid are separate hits when both can produce that reading; choosing one fills the ore search and clears the signature box
- **Anomaly Override** (unchecked, not saved) lists every ship ore whose base signature divides the typed number evenly, including cluster sizes the files never spawn. Gems are never offered — their rock entities share a placeholder signature, not a ship scanner value
- Click a tracked card to load ore, location, and expected composition into the **Rock Calculator** sidebar
- **Rock Calculator** — enter HUD mass, resistance, instability, SCU, and material %; pick the one mining gadget on the rock (the game allows one; it modifies the rock's base stats before head/module math); inert auto-fills; Q bands per row for ledger export (game bands only, same as Ledgers); DFP shown at purchased (Q0)
- **Smart Cracker** — sign-in required. Automated crack advisor using the rock in your calculator: breakability warnings, throttle/head suggestions (solo or Mole crew), gadget recommendations; saved loadouts per ship sync across devices (RSI verification not required). Signed-in members can optionally open **Advisor** (own Gemini key: paste each visit, or save a client-encrypted copy unlocked with a lock phrase; clear from Settings). A question about what to change must name a keep, swap, add, or drop; reprinting the current kit is not the answer. Advisor also answers **where to buy** a mining head, module, or gadget from a baked UEX shop index (`npm run fetch-mining-gear-shops`) — mining gear only, and it declines shopping questions about anything else. Limited to 20 asks/hour with a live counter in the Advisor header; the saved key is shared with the site **Help** chat

**Mining Guide**

- **By Ore** — rarity filters, location chips, spawn/cluster/composition tooltips
- **By Location** — all ores at each mineable site; Overall summaries for broad regions (Best-at stays in that star system; belts/clusters stay on Asteroid)
- **All / Stanton / Pyro / Nyx** (systems that appear in the data) plus **All Sites / Surface / Asteroid** — search first, then system, then deposit type
- 📍 **Find-it-in-game hints** on belt/cluster tooltips, plus a grouped **QT markers & stations** panel when you click a location (PYAM stations per Lagrange point, RAB/RMB cluster bases per Pyro region, BRK breakers) — all parsed from game files
- Negligible odds show as **trace spawn (<0.01%)** — dimmed and sorted last instead of a misleading "0.00%"

**Caves**

- Every placed cave from the game containers, in a system → planet or moon → Cave tree. Each cave has a catalog name such as Stanton 1b Sand Cave 023
- Starting location is the same place list Smart Hauler uses. Picking a cave shows the jump path. The route uses the nearest named surface location when that flight is shorter than flying from the nearest orbital marker down to the surface and then across to the cave. Otherwise it sends you to that orbital marker, then toward the middle of the planet (not a quantum trip to the planet), and gives an approximate heading and distance from the surface
- Headings use the body's +Z pole as north. When the nearest marked place is hostile (`game-place-security.json`: security manifests that allow no trespass, plus reported HDMS outposts), the route quantums to an orbital marker, then toward that place, stops 15 km short, and gives heading, nose-down angle, and ground distance from there. Every route ends with an arrival heading
- Cave names are colored by surface travel: green under 100 km from a marked location, yellow over 100 km, and red when the route flies down from an orbital marker. Hover a cave for the reason

**Ledgers** (RSI-verified members)

- Crew payout books: mining runs, shares, deductibles, partial payments, JSON export/import, access sharing, in-app payout notifications
- Lifetime **site totals** for closed crew ledgers

Game mining data is bundled with the site (see [Game data](#game-data)).

A blue **UEX** chip on tracked ore cards, the ore detail popup, and ledger rows opens the UEX Lookup popup for that ore (see below).

### Fuzy's Ship Shop (`/ship-shop`)

Open to everyone, including Offline Mode. The vehicle search lists player ships and ground vehicles. Each person can keep four builds. Signed-in builds save on that account. Offline Mode builds save in this browser and move onto the account the first time that person signs in, when the account has no builds yet. Fuzy's Franken-Fit is a fifth chip and is view-only for everyone. When a published fit exists for the selected ship the chip is gold and that ship's name is gold in the ship search; otherwise the chip is grey. The search loads ids from `list_ship_shop_fraken_ship_ids` and follows `ship_shop_fraken_listed`, so a publish or a removal updates open pages. The owner takes a fit down with `delete_ship_shop_fraken_fit`. Both are in migration `222_list_ship_shop_fraken_ships.sql`. Pips and Where to Buy still work on that chip. Pip edits are discarded when you leave it. The cart stays until Clear or Add Build to Cart. Only the pinned Hotfuzy account can save one fit per ship from builds 1–4, and a later save overwrites it. The save goes through `save_ship_shop_fraken_fit` (migration `210_ship_shop_fraken_fit.sql`). A used build has a clear control on the right of its chip. A new ship starts with its stock parts. A fitted part can be swapped for another part that the hardpoint accepts, or cleared so the slot stays empty. Weapons group under their turret or mount. A hardpoint the vehicle marks uneditable stays locked, and torpedoes and life support stay locked. A locked mount does not lock the gun attached to it. A gun port the turret or mount item itself marks uneditable stays locked and is filled with that item's gun. Swapping a turret or mount keeps a child gun only when the new slot can take its size, and drops the rest; power, damage, and signatures follow that swap. Add to All copies a fitted component onto every other slot of that kind that accepts its size. It is not shown on a rack. On a missile, torpedo, or bomb it only fills the other tubes on that same rack. On a gun it opens the other root mounts of the same type, and each gun position can be marked or cleared. A section chip scrolls that section title to just under the shop header. Missile racks use the vehicle port's minimum and maximum size, so a hardpoint that allows a smaller rack lists those racks, including ones that hold more of a smaller missile. A rack tagged for one ship, or for one family of ships, does not appear on a hardpoint that does not give that tag. A part with no required tags stays on the hull named in that part, including the Idris camera mounts, and repeated copies of the same gimbal or rack name collapse to one entry. A mount-ready gun is not kept off other ships because its product name or its maker name matches a hull, so the Mantis GT-220 and the Singe Cannon list on gun mounts of their size. The Banu Defender still starts with its Singe Cannons. A maker code shared by several hulls is not itself a hull name, so a generic gun such as the Deadbolt V stays on every mount of its size. A mount also lists a gun that shares the ship's family name, so an F7 nose turret fits both Ghost marks. Missile, bomb, and torpedo tubes are separate port types: a missile tube does not list bombs or torpedoes. The Castillo bomb rack is the size 3 alternative on a hardpoint that can take a size 3 missile rack. The missiles listed for a tube are the size of that fitted rack. A bomb bay that can take more than one rack lists each of those racks, so the Eclipse bay lists its torpedo rack and its three bomb racks. The A1 Spirit bomb bay stays locked to its own rack, and that rack lists the Stormburst bomb. A rack shows its tube load in the list and on the selected line, such as S1 x 8. A missile line shows its guidance type with the damage. A torpedo line shows its guidance and its speed. The selected weapon line leads with the ammo count, then burst, sustained, and alpha. A ballistic magazine stays fixed. An energy or distortion gun's shots are its magazine scaled by how much of the fitted guns' power the weapon pips cover. Full power shows that magazine, and some ships raise that count. The Cutlass Black holds twice a Panther's base magazine when the weapon bar covers the guns. No weapon pips shows 0. A ship with no weapon pip column shows the magazine. The Offense section opens with an Efficiency bar for that same share. A gold Loot Chest on a part opens the Loot Finder sites where it can drop, when that part is in a tracked loot pool. A turret whose item names a default gun fills that gun when the previous one does not fit the new slot. A remote turret that does not list its own gun ports still shows the stock gimbals and guns on the ship, so the Constellation Mk V Centaurus turrets open with their VariPuck mounts and CF-337 Panther Repeaters. The Idris nose lists the railgun, the laser, and the torpedo launcher that carry its nose tag. A ship-named component, such as the 890 Jump's Allegro drive, stays on that hull: the list does not include another ship's bespoke part. Crafted uses the blueprint's resource cards, the recipe's quality floor, and tracked resource amounts when the officer has them. Flight blades stay in that ship's blade family and are labeled Stock, Handling, or Speed from the blade's own speeds. Handling and speed blades change the stock SCM, boost, reverse, NAV, pitch, yaw, and roll, and the snapshot shows that full set even when the engines have no pips. The snapshot keeps the fitted drive's quantum speed when that drive has no pips. Lists omit file stubs that have no usable stats. The snapshot shows live signatures, maneuvering speeds, radar distance from the pips assigned to the fitted radar, and a cooling bar. Shown figures are cut off at one decimal instead of rounded. The cooling percent stays a whole number. Cooler output is generation times the pip fraction times that band. The bar is pips in use as a percent of that output, gold under 100% and red at 100% or more. Removing every pip from a fitted cooler shuts the coolant off, and the bar reads 999% in red. Powered coolers add their own minimum once, on top of the pips assigned to them. Shields, life support, radar, and the quantum drive add their pips times the band on top of the pip count. EM multiplies plant signature by how full the power budget is, then adds each powered part. IR comes from the coolers and is multiplied by that same cooling ratio. Cross-section uses the ship measurement times armor. Offense lists Pilot Burst DPS, Pilot Sustained DPS, Ship Burst DPS, and Ship Sustained DPS. Pilot Burst DPS and Pilot Sustained DPS are the guns the pilot fires, plus point defense. Manned and remote turrets stay in the ship lines only. The two sustained lines match when the pilot fires every gun and turret. Weapon burst and sustained DPS walk each gun's shot sequence first, so a wait between shots slows both numbers. Sustained DPS does not recharge a capacitor or cool a ballistic gun during the burst: the gun fires that magazine or heat bar, waits, then refills. Damage Sim is on the build chip row, after Fuzy's Franken-Fit. It compares one pellet of alpha with armor deflection after the shield soak. Editable PDT hardpoints list the size-2 point-defense turrets, and the gun or rack on that turret stays locked. An unsold point-defense part does not show Where to Buy. A charge or a seconds-long delay still replaces the fire rate when that wait is slower. Where to Buy lists every UEX shop for that ship or part, and stays off when UEX has no price. On a fitted line, Where to Buy is three red dollar signs and Add to Cart is a green cart icon, no taller than the old buttons. The ship header keeps the labeled buttons. Add to Cart stays off for a shop part UEX does not sell. A crafted part can still be added. Add Build to Cart replaces the cart with only the parts that differ from the stock loadout. Switching builds does not clear the cart. View Cart has Clear next to Close. The ship itself stays out of the cart. Bought lines and crafted lines stay separate. View Cart puts every crafted line in one stop named Crafted, with the recipe resources and the quality of each slot, and a button that replaces the My Orders draft with those lines. The other stops follow the calculated route. Calculate plans the bought lines from a starting planet, moon, station, city, or jump gateway, the systems you include, and Fewest Stops, Cheapest Route, or Efficient Route. Ship First, when a ship is in the cart and a start is set, makes the first stop the nearest included place that sells that ship. A system change is shown as its own jump stop. If an item is only sold in a system that was left out, Calculate asks whether to include that system or drop the item. An item sold in no system is listed so it can be removed. The starting location is remembered in this browser. The map is `src/data/nav-systems.json` from the parse. Prices stay the UEX bake. Changing a quantity clears the route until Calculate is pressed again. Shop locations are baked by `npm run fetch-ship-shop-shops`. Sustained fire counts the shot that crosses the heat cap, and the ship total rounds each gun to a whole number. Shield regen and the time to fully charge follow that shield's pip band; damaged and downed delays stay on the shield card. Power starts at each component's own minimum, with the quantum drive off. A quantum drive is one block for its whole power draw. Clicking the last lit pip on a stack turns that stack off. Shields, coolers, quantum, radar, life support, tractor beams, and quantum enforcement each have their own pip stack. Missiles and torpedoes are not on the pip board. The engines column is the fitted flight blade's power draw. Mining lasers and the towing beam keep their own stacks. The weapons column is the ship's weapon pool. On a 1080p or 1440p window a stack taller than 8 pips continues in the next column. Only the pips the fitted guns need for full power can be assigned, and that draw rounds up, so 1.3 pips takes 2. Cooling and the plant signature use the guns' power sum, so four 0.1 guns on that one pip count as 0.4. Pips above that stay visible and do nothing. The same cutoff applies to every other stack. The total stays inside the plant budget. Tractor beams and quantum enforcement devices draw pips when the item registers them. A module hardpoint lists the modules that carry its tag, such as the Retaliator cargo, ordnance, and unladen bays and the Apollo medical-bed modules. Equipping a module opens the hardpoints that module brings, such as the Retaliator torpedo racks. An EMP has its own pip stack, and those pips count toward the cooling load. The Slayer Cannon is left off gun lists. Two or more plants share one budget instead of adding their generation together. Hull HP is the ship's structural total. Stock uses the game-file stats. Crafted is available when that part has a blueprint, and the snapshot uses the material qualities on that recipe. Saves for a signed-in account go through `get_ship_shop_loadouts` / `save_ship_shop_loadouts` (migrations `208_ship_shop_loadouts.sql` and `209_ship_shop_public.sql`). Ship Hangar is separate: `get_ship_hangar` / `save_ship_hangar` (migration `212_ship_hangar.sql`) stores up to 10 ships, or 20 when `profiles.rsi_handle_verified` is set. The browser cannot write that table.

#### Where to Rent

The orange **Where to Rent** button after Where to Buy in Fuzy's Ship Shop opens a modal that lists every ship rental counter by system, then counter, then each ship it rents with the rental price. A search box filters by ship name. Counters and prices are baked from UEX by `npm run fetch-ship-rentals` into `src/data/ship-rentals.json` (every patch, after parse) — **Powered by [UEX](https://uexcorp.space)**.

### UEX Lookup (`/commodity-lookup`)

Find every shop that sells a gun, ammo, armor piece, clothing, ship, commodity, food, or drink, with **UEX** prices — **Powered by [UEX](https://uexcorp.space)**. Commodities still show **Sell to** and SCU box sizes.

- Search or filter by Guns, Ammo, Armor, Clothing, Ships, Commodities, Food, Drinks, Consumables, or Plushies
- The cart mark on each **Buy from** row adds that shop and its price to [Shopping Cart](#shopping-cart-shop-cart)
- A blueprint card shows **$$$** and the cart mark when the item is sold in a shop
- Commodity rows show the live UEX status (1–7 with its meaning), SCU, and report date from the `smart-hauler-availability` Edge Function, for guests and members. Only reports from the last 7 days are shown; if the check fails the row says so and the baked prices stay
- Commodity terminals, per-SCU prices, and box sizes are baked by `npm run fetch-shop-data`. Guns, armor, clothing, food, and drinks are baked by `npm run fetch-shop-item-index` (required every patch, with the loot table and the ship-shop bake, so Where to buy, cart, and the gold chest stay together). Ships and ship weapons come from the ship-shop bake
- The same lookup is available as a **UEX** chip popup on Mining Tracker (ore cards, ore detail, ledger rows) and Inventory Tracker (cards + list). The chip stays hidden when the name is not a commodity

### Shopping Cart (`/shop-cart`)

A browser list of shop buys, separate from Fuzy's Ship Shop. The header cart button beside the notepad opens it. Adding from a Buy row remembers that shop and price. Clear empties the cart. Calculate plans a route from your start with Fewest Stops, Cheapest, or Efficient. The cart stays in this browser.

### Loot Finder (`/loot-finder`)

Search site loot by item name or browse a named location (Lazarus, Onyx, OLP/PAF, Checkmate / Orbituary / Ruin Contested Zones, Executive Hangar, QV Investigation, Siege of Orison). Each place uses the loot table its own map file names (`scripts/lib/lootLocationTables.json`), with that table's themes and exclusions applied, plus NPC loadout worn gear. `scripts/audit-site-loot.mjs` checks it every patch. Baked into `src/data/game-site-loot.json` (`npm run bake-site-loot`, also during every `parse-game-data` / patch-day parse). Includes Clothing and an **NPC Gear** chip for worn clothing/armour that does not also drop in that site’s crates. By location has a search box that narrows the selected category chip. Search results tag each site with that same category. An item sold in a shop shows Where to buy and Add to cart on both tabs. Relative drop rates only. Open to guests and Offline Mode.

### Star Map (`/star-map`)

A 3D overview of the systems linked by jump points, and a 2D map for each system (`/star-map/$systemId`). The system map shows planets and moons at their relative game radii, belts, jump points, stations, and other space sites as category icons. Markers that would overlap are hidden. `parse-game-data` bakes one file per system into `src/data/star-maps/` (`scripts/lib/parseStarMaps.mjs`), plus `index.json` with the systems and jump links. A system that appears in the game files gets its own file on the next parse. `src/lib/starMapHighlight.ts` turns location names into blinking marks and routes (`?marks=`, `?route=`, `?start=`). The overview reads those params once, strips them from the URL, and keeps the data in `src/lib/starMapSession.ts` until the member leaves `/star-map*`. A new send replaces it. The Mining Tracker Tracked card **Show Map** button uses it. Smart Hauler and the Shopping Cart **View Map** open the same map on the stops in a run. On a system map, holding left Shift and dragging a box zooms to it. Open to guests and Offline Mode.

Clicking a marker opens a location card (`src/components/starMap/StarMapLocationCard.tsx`). The star-map bake adds each place's starmap amenities (own, plus the cities and outposts rolled up onto their planet or moon), its jurisdiction, and, for planets and moons, the surface environment read from the body's socpak and `roomsystem` records (gravity, day length, base temperature, pressure, humidity, gas mix). `src/lib/starMapLocationInfo.ts` is loaded on the first click and joins that with the mining guide (ores, gems, harvestables, creatures), `game-caves.json`, and the baked UEX commodity, item, and ship-shop indexes. To refresh only the maps, run `node scripts/lib/parseStarMaps.mjs`.

### Executive Timer (`/executive-hangar`)

Five status lights for the PYAM-EXHANG-0-1 hangar. The page reads a published hangar clock once when it opens, then counts the lights in the browser. If that read fails, it uses the saved 4.10.2 times in `src/data/executive-hangar-cycle.json`. Compboards work while at least one light is green and none are red. Open to guests and Offline Mode.

### My Listings (`/orders`)

Each member keeps at most **one open WTB listing** and **one open WTS listing** — posting new items appends lines to the matching listing:

- **Add to my WTB listing** — request crafted items or supplied resources at DFP
- **Add to my WTS listing** — offer stock on hand; every listing is **always partially shoppable**
- **Pure DFP pricing** — no price sliders or adjustments; line totals must equal DFP
- When the DFP bundle changes, `npm run reprice-open-listings -- --apply` rewrites open WTB and WTS listing prices. The **Reprice open listings** workflow does the same on `main`
- Expand cart lines to set per-slot material qualities; live DFP total and stat preview
- **My open listings** panel: edit line quantities, remove lines, or close a listing inline; WTS commodity lines can optionally deduct from Tracked Resources
- Tabs: active, completed, archive track **child transactions**; **Message** on accepted deals; confirm pickup; **Archive & rate** after completion
- Requires **verified RSI Handle**; pending-member buyer/seller limits apply per transaction (open listings don't count)

### The Bazaar (`/bazaar`)

- Two tabs: **Sell to Buyers** (WTB listings) and **Buy from Sellers** (WTS listings)
- Item-level **search** plus **minimum quality-band filter**; Sell to Buyers tab adds min buyer rep and "only listings with my blueprints" filters
- Pick exact lines and quantities to buy or sell. WTB SCU lines carry a minimum and a maximum (a partial box cannot be split, so a fractional ask floors the max at the next whole SCU). The seller types the amount they are bringing; the selected total follows that amount
- WTB sell and WTS commodity lines can optionally **Deduct from Tracked Resources** at the listed qualities when the seller marks ready (not on the Buy from Sellers picker)
- Marking blueprints acquired is optional: lines using untracked blueprints are flagged in amber and confirmed once before claiming, never blocked (`accept_wtb_partial` enforces no ownership check)
- Every checkout/claim spawns a full child transaction (same handoff, deadlines, ratings)
- Seller actions on-card: message the other party, start handoff, mark ready, cancel/release (items restore to the listing)
- **Reputation badges** show buyer rep, seller rep, and average delivery time (after 5 completed trades)
- Offline users see open-listing **count only** — sign in to browse or trade

### Marketplace ads & purchase toasts

- Optional bottom-corner **listing ads** rotate active WTS/WTB listings from other members (opens the listing on click)
- Optional **purchase toasts** announce completed marketplace deals in real time
- Site-wide toggles are super-admin controlled (off by default); members can opt out individually in Settings

### Info Archive (`/archive`)

| Section | Content |
|---------|---------|
| **Overview** | Site guide, Offline Mode, DFP story, ratings, order lifecycle, tips |
| **Components** | Ship coolers, power plants, shields, quantum drives — filter by size/grade |
| **Ordnance** | Missiles and torpedoes by size and guidance type |
| **Factions** | Reputation tiers and blueprint unlock thresholds |
| **Resource Lore** | In-game flavor text from `global.ini` extraction |
| **General Info** | Community links, data attribution, mining/trading tips |

The production build regenerates [`public/archive-guide.html`](public/archive-guide.html) for Save-as-PDF offline reading (`npm run generate-archive-guide`), and bakes that guide plus the Wikelo, mission, blueprint, and other site catalogs into `supabase/functions/site-help-bot/knowledge.json` for the Help chat.

### Help chat

- **?** button at the right end of the header, on every page for signed-in members
- Answers how-to questions from the Information Archive, and catalog questions from the baked lists that question needs (missions and factions for a contract question, Wikelo only when the question is about Wikelo). It does not invent prices or loadouts, and it cannot act on the member's behalf
- Runs on the member's own Gemini key, sharing the encrypted saved key with the Smart Cracker Advisor
- Its own 20 asks/hour bucket (migration 195). The `x/20 this hour` meter moves only when the question is sent to Gemini. Migration 200 gives the ask back if that request never goes out
- Edge Function `site-help-bot`; knowledge base regenerated by `npm run build-help-knowledge-base` (chained into `generate-archive-guide`)

### Notifications

- Header bell with unread count; categories include BP Dumper, WTB/WTS, Support, Mining Ledger, Friends, and more
- Lists only categories with uncleared entries; **Show All Categories** (off by default, saved per browser) lists every category
- Friend request / accept / decline alerts open the Friends header menu
- Deal-chat pings stay until the deal ends (Open chat does not Clear them)
- Dismiss (**Clear**) deletes the row — no read-history archive
- Unavailable while account is `pending`

### Discord Webhooks (`/discord-subscribe`)

- **My activity** — your deals moving forward (including deal chat), plus friend request received / accepted (requires verified RSI Handle)
- **Marketplace activity** (opt-in) — new/changed listings from other members; coalesced digests for post/cancel bursts, and listing edits post one held, diff-only "Listing Updated" (only the changed lines, never a full re-dump)
- **Support** — staff replies and resolved tickets
- Per-event URLs; no self-echo on your own posts
- Super-admins configure org-wide Discord queue, coalesce window, and manual drain from the **Discord** admin modal

### Support

- Members file tickets from the avatar menu (bugs, behavior reports, RSI verification help, add new partnership service, other)
- Officers use **Support Dashboard** (`/support-dashboard`) — respond, escalate, rate resolution
- Ticket data is deleted after resolution

### Partnership (`/partnership`)

- RSI-verified members apply for their org to offer services (medical, lift, security, salvage, …)
- Submit creates a **Partnership Application** support ticket (officer inbox + Super-Admin Discord webhook when enabled)
- Officers approve/deny on Partnership → Pending review; approved managers set per-service pricing (default FREE) and **separate** Discord webhooks
- Listed services/pricing must be transparent, honest, and upheld; Accept shows the requester a modal with org + pricing
- Header **Request Services** (left of bell, RSI verified): actionable jobs (Accept, 30 min / 31 min cooldown) and intel tips (screenshot, no Accept; purged after delivery)
- Bot needs Send Messages + Embed Links + Attach Files

### Settings (avatar menu)

**All approved members**

- RSI Handle verification via a bio code in Settings (Get code, paste into public RSI Bio, Verify)
- **Connected Accounts** — link Google and Discord (auto-merge when emails match)
- **Group FPS blueprint variants** — Blueprints page display preference
- **Marketplace ads / purchase toasts** — personal opt-out toggles (shown when the site has them enabled)
- **My Data** — wipe acquired blueprints or tracked resources
- Delete account — accepted deals in progress close and the other party gets an automatic 5-star (counts toward their 5-item unlock); leftover WTS/WTB postings cancel with no rating

**Super-admin only (same Settings modal)**

- Toggle **DFP display** site-wide (required opt-out footer when disabled)
- Enable **marketplace ads** (WTS/WTB) and **purchase toasts** site-wide
- **Auto-approve** new sign-ups
- **Welcome modal** always-show (testing)
- Upload **org logo** (`ORG_LOGO.png` in Supabase Storage) — community branding for card flips, not git

### Administration

| Tool | Who | Purpose |
|------|-----|---------|
| **Admin Panel** | Officers + super-admins | Approve `pending` users, promote/demote roles, ban/unban |
| **Support Dashboard** | Officers + super-admins | Ticket queue |
| **Site Analytics** (`/analytics`) | Super-admins | Supabase plan, disk, registered accounts, signed-in Auth activity, API request counts, and top routes |
| **DB Actions** | Super-admins | Game-data update runbook reference; wipe all personal inventory; revoke RSI verification; reset buyer/seller rep |
| **Discord** (modal) | Super-admins | Official webhook, queue status, coalesce minutes, manual send |
| **Updates Ticker** (modal) | Super-admins | Create/edit/delete ticker messages; manage layout categories (label, accent color, TTL kind) |

---

## Authentication & roles

| Role | Capabilities |
|------|----------------|
| **Offline** | Browse core tools, Fuzy's Ship Shop, Loot Finder, Executive Timer, and Archive; local storage; Bazaar listing-count teaser |
| **pending** | Signed in, awaiting officer approval; no marketplace or notifications |
| **member** | Full marketplace, BP Dumper, mining ledgers (with RSI verification), Discord webhooks |
| **officer** | Admin Panel, Support Dashboard, Site Total on Inventory Tracker |
| **super-admin** | DB Actions, Analytics, Discord admin, Questionnaires, Updates Ticker, site settings, org logo |

**Sign-in:** Google or Discord OAuth. Enable **Manual Linking** in Supabase Auth settings so members can connect both providers from Settings.

**RSI Handle verification** is required to post listings or trade on the Bazaar, register personal Discord webhooks, and use Mining Ledgers. Members verify with a bio code in Settings or welcome onboarding (Edge `validate-rsi-handle`). Change clears the handle until they verify again.

---

## Offline Mode

Signed-out visitors land on the public home page first. Choose **Browse tools offline** (or **Continue in Offline Mode**). That choice is remembered in this browser, so a bookmark to a tool opens that tool instead of the sign-in page.

- Blueprints (acquired marks), Wikelo, Mission Tracker, Inventory Tracker, Mining Tracker (RS + Guide + Caves), UEX Lookup, Shopping Cart, Fuzy's Ship Shop, Loot Finder, Executive Timer, Archive, Bazaar listing-count teaser, Dumper Apps (StarOrg-Strings + RSI+ + SC Deck; BP Dumper tab locked)

Requires a free member account:

- Smart Hauler, Ship Hangar, Smart Cracker (and its Advisor), Flight Profile, My Listings, The Bazaar (buy/sell), BP Dumper + Live Tracker, Mining Ledgers, member directory / collection counts, cross-device sync

On **first sign-in** (welcome onboarding), valid offline data migrates to the account. Stale offline IDs from before an update are cleared automatically.

---

## BP Dumper (desktop)

Companion desktop app for blueprint farming — watches Star Citizen `Game.log` for blueprint unlocks and mission/session events.

| Item | Detail |
|------|--------|
| **Canonical Windows client** | [`scripts/bp-dumper-go/`](scripts/bp-dumper-go/) → native `DumperApps.exe` via [`scripts/installer/build-exe.ps1`](scripts/installer/build-exe.ps1) (not PyInstaller) |
| **Python reference / non-Windows** | [`scripts/bp-dumper-py/`](scripts/bp-dumper-py/) |
| **Downloads (members)** | **Windows (recommended):** GitHub Releases `DumperApps.exe` (unsigned — Defender often flags it); **macOS/Linux/scripts:** `BPDumper-python-scripts.zip` |
| **Member setup** | Exe: run → **auto-find install** (or paste path) → paste API key |
| **Trust / release integrity** | [`docs/TRUST_AND_SIGNING.md`](docs/TRUST_AND_SIGNING.md) — Scorecard + VirusTotal publish gate + SHA256SUMS/cosign (Authenticode not used) |
| **Store listing** | Legacy / not in member UI — `apps/bp-dumper-store/` parked; do not advertise |
| **Releases** | [`scripts/bp-dumper/README.md`](scripts/bp-dumper/README.md) — semantic-release on `feat(dumper)` / `fix(dumper)` commits |
| **API key** | Per-user key on **Dumper Apps → BP Dumper** (`/dumper-apps`); sent as `Authorization: Bearer dr_…` |
| **Webhook** | `log-watcher-webhook` — requires `X-Dumper-Version` (`426` if outdated); migration **174** IP auth-fail `429` + valid-key burst alerts to super-admins (see `SUPABASE_SETUP.md`) |
| **StarOrg Codex sync** | `third-party-blueprints` — approved `X-Client-Id` plus member `tp_` key from Dumper Apps → StarOrg Codex; contract in [`docs/THIRD_PARTY_BLUEPRINT_API.md`](docs/THIRD_PARTY_BLUEPRINT_API.md) |
| **Updates** | Download new `DumperApps.exe` from GitHub Releases when prompted (no auto-download / self-replace) |
| **Min game version** | Baked into each dumper build from `src/data/game-build-version.json` after parse |
| **Command Tent telemetry** | Go exe only. Automatic: it streams whenever Game Telemetry is on in Star Citizen and prints nothing while it is off or the account has no Command Tent access. `COMMAND_TENT_TELEMETRY=false` in the dumper `.env` turns it off; `true` prints every status note. It reads the game's local telemetry on `127.0.0.1:2942` (the passphrase comes from the game's `attributes.xml` and is never uploaded) and sends the member's status to the `command_tent_upload_telemetry` RPC (migration **231**, fuller frame and 16 KB cap in **245**). If the game goes 30 seconds without sending a frame (a stream left open after a death or respawn), the exe drops the connection and reconnects. The Python scripts do not send telemetry. Regenerate the Go client with `npm run telemetry-schema` |
| **Crash log** | The Go exe writes any crash to `%LOCALAPPDATA%\BP Dumper\crash.log` (one start line per launch, cleared past 1 MB), so a crash that closes the window still leaves a record |

**Watch mode** feeds: acquired blueprint sync, Live Mission Tracker, session status bar, and BP Dumper success notifications. `session_ping` runs every 30s while in the PU; idle/not-in-PU pauses those pings (event POSTs still fire).

After a dumper release publishes (VirusTotal gate), CI redeploys `log-watcher-webhook`, sets `LATEST_DUMPER_VERSION`, and triggers Pages so the site modal matches. Manual redeploy is only needed if that sync step was skipped (missing Supabase secrets).

---

## Dumper's Fair-Value Price (DFP)

**Dumper's Fair-Value Price (DFP)** is **proprietary** to Michael Linzenmeyer ([DFP.LIC](DFP.LIC) — not Apache-2.0). Production loads the official engine from `https://www.dumpers-repo.com` (`dfp-engine.js` + `dfp-version.json`). Do not tamper with, rehost, or replace the engine.

- Built from the private **dfp-engine-private** repository; this repo ships the pre-built bundle in `public/` under DFP.LIC
- Commodity/salvage Q0 bases refreshed via UEX Corp API (`npm run fetch-commodity-bases`)
- Super-admins may disable DFP display in Settings; the required opt-out footer appears on every page

---

## For developers

Contribution process (PRs, CI, tests): [CONTRIBUTING.md](CONTRIBUTING.md).

### Tech stack

React 19 · Vite 8 · TanStack Router / Query · Tailwind CSS 4 · Supabase (Auth, Postgres, RLS, Realtime, Edge Functions)

### Prerequisites

- Node **22+**, npm **11+** (see [`.nvmrc`](.nvmrc))
- Supabase project for auth and data
- Star Citizen `Data.p4k` + [StarBreaker](https://github.com/spectrumgt/StarBreaker) for game-data extraction (local, gitignored)

### Quick start

```bash
git clone <repo-url>
cd dumpers-repo
npm install
cp .env.example .env   # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
```

1. Database — [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)  
   Apply migrations in numeric order through **`254_wikelo_turn_in_items.sql`** (see full table in `SUPABASE_SETUP.md`)
2. Edge Functions — deploy all functions listed in `SUPABASE_SETUP.md` (including `log-watcher-webhook --no-verify-jwt` and `send-discord --no-verify-jwt`)
3. Enable **pg_cron** + **pg_net** if using automated Discord queue drain; set `app_config.supabase_service_key` to the **Secret API key** (`sb_secret_…`) from Settings → API Keys → **Publishable and secret API keys**
4. Promote your first super-admin (SQL in `SUPABASE_SETUP.md`)
5. Local dev: `npm run dev` → `http://localhost:5173`
6. Production build: `npm run build` → `dist/` (injects SEO meta, prerenders hub routes for crawlers, **generates per-blueprint SEO HTML from `game-blueprints.json`**, writes `sitemap.xml` + `version.json`, regenerates `public/archive-guide.html`). First-time Playwright setup: `npx playwright install chromium`

### Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Public anon key (frontend only) |
| `VITE_BUILD_ID` | CI only | Build id baked into the client; compared to `version.json` so stale tabs show a refresh banner (set to `GITHUB_SHA` in deploy) |
| `VITE_DFP_ENGINE_BASE_URL` | Dev only | Override DFP host — **not for production** |

Never commit `service_role` / `sb_secret_` keys. Edge Functions receive platform secrets (`SUPABASE_SECRET_KEYS`, plus deprecated `SUPABASE_SERVICE_ROLE_KEY`) automatically in Supabase.

### CI/CD

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| [ci.yml](.github/workflows/ci.yml) | PRs to `main` | Lint + test + build (no deploy) |
| [deploy.yml](.github/workflows/deploy.yml) | Push to `main` | Build + GitHub Pages deploy (official site) |
| [release-dumper.yml](.github/workflows/release-dumper.yml) | Dumper source changes on `main` | semantic-release version + tag |
| [build-releases.yml](.github/workflows/build-releases.yml) | `v*` tags / workflow_dispatch | Build exe → VirusTotal gate (blocks named malware families) → publish draft GitHub Release (members only get `/latest` after the gate passes) |

### npm scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Vite dev server |
| `npm test` | Automated suites (unit helpers + mining math); see [CONTRIBUTING.md](CONTRIBUTING.md) |
| `npm run verify-mining-math` | Mining / loadout math suite only |
| `npm run build` | Production build + SEO prerender + per-blueprint SEO pages + sitemap + version stamp + archive guide |
| `npm run prerender-seo` | Re-prerender public hub routes into `dist/` (after `vite build`) |
| `npm run generate-blueprint-seo` | Regenerate `dist/blueprints/{slug}/` HTML from current `game-blueprints.json` (after `vite build`) |
| `npm run generate-sitemap` | Write `dist/sitemap.xml` (includes all blueprint SEO URLs) |
| `npm run lint` | ESLint on `src/` |
| `npm run generate-archive-guide` | Regenerate `public/archive-guide.html` and the Help chat knowledge base |
| `npm run build-help-knowledge-base` | Rebake `supabase/functions/site-help-bot/knowledge.json` from the Archive |
| `npm run bake-site-loot` | Bake `src/data/game-site-loot.json` for Loot Finder (also runs inside `parse-game-data`) |
| `npm run validate-blueprints` | Catalog validation after parse |
| `npm run audit-hpp-mining-locations` | HPP spawn location audit |
| `npm run audit-mining-aliases` | Mining alias consistency |
| `npm run audit-ore-name-consistency` | Ore name cross-check |
| `npm run fetch-commodity-bases` | Refresh UEX Q0 commodity DFP bases |
| `npm run fetch-shop-data` | Refresh UEX commodity buy/sell locations for UEX Lookup (`src/data/shop-commodity-index.json`) |
| `npm run fetch-shop-item-index` | Refresh UEX buy locations for personal guns, armor, clothing, medpens, food, drinks, and plushies (`src/data/shop-item-index.json`). Every patch, with the loot bake and `fetch-ship-shop-shops` |
| `npm run fetch-mining-gear-shops` | Refresh UEX buy locations for mining heads/modules/gadgets, used by Advisor (`src/data/mining-gear-shops.json`) |
| `npm run fetch-ship-shop-shops` | Refresh UEX buy locations for Fuzy's Ship Shop (`src/data/ship-shop-shops.json`). Every patch, after `parse-game-data` |
| `npm run fetch-ship-rentals` | Refresh UEX ship rental counters and prices for Fuzy's Where to Rent (`src/data/ship-rentals.json`). Every patch, after `parse-game-data` |
| `npm run verify-dfp-premiums` | Fail if DFP bundle/premiums are stale vs `game-blueprints.json` |
| `npm run sync-min-game-version` | Bake game major.minor into BP Dumper sources |
| `npm run release:dumper` | Manual semantic-release for BP Dumper |
| `npm run relink-acquired-blueprint-ids` | Remap leftover acquired / target-list IDs onto the current catalog (exact aliases only) |

Additional one-off audits live in `scripts/` (e.g. `audit-ore-location-coverage.mjs`, `audit-blueprint-mission-rewards.mjs`).

### Game data

Primary source: Star Citizen game files via StarBreaker. See [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

```powershell
.\scripts\extract-game-data.ps1
npm run parse-game-data       # regenerate src/data/game-*.json from scratch (+ What's New → Supabase)
npm run bake-site-loot        # Loot Finder bake only (also part of parse-game-data)
npm run fetch-ship-shop-shops # every patch, after parse: Fuzy's Ship Shop UEX buy locations
npm run fetch-ship-rentals    # every patch, after parse: Fuzy's Where to Rent UEX counters and prices
npm run push-whats-new        # retry pending What's New ingest if parse could not reach DB
npm run diff-game-data        # patch report: adds / removes / renames / stat changes vs last commit
npm run patch-audit           # full audit battery: data consistency + math verifiers + diff
# parse and patch-audit also run scripts/audit-ship-shop-lists.mjs
# It fails when an equippable ship item never appears on a Fuzy's Ship Shop list.
npm run relink-acquired-blueprint-ids -- --apply  # last: remap leftover acquired IDs (exact only)
# After parse (when blueprints changed): npm run build in sibling dfp-engine-private, then commit public/dfp-engine.js + dfp-version.json
npm run sync-min-game-version # optional: update dumper min game version in source
```

All game catalogs (mining guide, ordnance, components, blueprints) are bundled from the parsed `game-*.json` at build time. After deploy, run `npm run relink-acquired-blueprint-ids -- --apply` so leftover acquired / target-list IDs remap onto the new catalog (exact aliases only).

**Blueprint SEO pages track the parser automatically:** `npm run parse-game-data` updates `game-blueprints.json`; the next `npm run build` (CI on `main`, or local) regenerates every `/blueprints/{slug}/` HTML file and the sitemap from that JSON. New/removed/renamed blueprints do not need a hand-maintained page list — do not commit `dist/` SEO HTML; it is build output only.

Full patch-day runbook (including how to verify removals vs CIG moving records around): [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md#data-update-process).

**Generated app files** (`src/data/`):

| File | Contents |
|------|----------|
| `game-blueprints.json` | Blueprint catalog + crafting recipes |
| `game-blueprint-missions.json` | Mission → blueprint reward mappings. To re-parse a patch that is already live, use `npm run parse-game-data -- --no-digest` so the ticker is not reposted |
| `game-mission-enemies.json` | Enemy ship waves for ship-combat contracts |
| `game-mission-splits.json` | Contracts whose payout is split with the party |
| `game-mining.json` | Ore stats, RS base signatures, mining lasers |
| `game-mining-vessels.json` | Smart Cracker ships. Any hull with a mining laser, including ground vehicles. A head built for one hull is listed only on that hull |
| `game-mining-locations.json` | Ore/location compendium + aliases |
| `game-mining-spawns.json` | Per-site spawn weights and cluster profiles |
| `game-components.json` | Ship components |
| `game-ordnance.json` | Missiles and torpedoes (Archive Ordnance tab) |
| `game-fps-weapons.json` | FPS weapon stats |
| `game-salvage-modules.json` | Salvage modules |
| `game-manufacturers.json` | Manufacturer names/codes |
| `game-build-version.json` | Extracted build (`version` for BP Dumper min; `launcherVersion` for header, e.g. `4.9.0-live.…`) |
| `game-reputation.json` | Faction standings and mission brokers |
| `game-quality-bands.json` | Crafting quality curves |
| `game-lore.json` | Archive resource/item lore |
| `game-commodities.json` | Cargo commodities from `resourcetypedatabase` not already tracked (Inventory Tracker catalog + Q0 DFP base fetch) |
| `dfp-commodity-bases.json` | UEX-backed Q0 bases |
| `shop-commodity-index.json` | UEX-backed commodity buy/sell locations, per-SCU prices, and box sizes (UEX Lookup) |
| `shop-item-index.json` | UEX buy locations for personal guns, armor, clothing, medpens, food, drinks, and plushies (UEX Lookup, Loot Finder, blueprint cards) |
| `blueprint-name-lookup.json` | BP Dumper / webhook Game.log name resolution (canonical; copies at build/deploy) |

What's New is one page, `public/What's New.html`, and only a major LIVE release writes it (`5.0.0`, `6.0.0`). Its ticker stays until the next LIVE patch of any kind, which removes it and does not write a new page. Every PTU patch overwrites `public/PTU.html` only (`npm run ptu-update`) and posts one **What's Coming Soon** ticker for 7 days. The next PTU patch replaces that row and restarts the 7 days. What's New and What's Coming Soon are never on the ticker together. A blueprint that becomes orderable counts as new on the page. Parse still appends `extracted-data/whats-new-pending.jsonl` and pushes via `ingest_whats_new_entries`, then wipes the file. The misspellings line is still its own ticker on a major LIVE release. Other **game** rows expire after 7 days; **site** (and poll) rows after 3 days. See `docs/SUPABASE_SETUP.md`.

The **DB Actions** modal shows super-admins the extract → parse → deploy runbook for reference; the steps themselves run locally in a terminal on a machine with the game files and this repo.

### Repository layout

```
src/           React app (routes, components, hooks, lib, data)
public/        Static assets, DFP bundle, archive-guide.html
scripts/       Extraction, parsing, audits, BP Dumper sources
supabase/      SQL migrations + Edge Functions
docs/          Setup and data-source guides
dist/          Production build output (gitignored in dev; CI artifact)
```

### Hosting

Host `dist/` with SPA fallback (`index.html` for unknown paths). GitHub Actions deploys the official site to GitHub Pages. Operator deploy notes: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

---

## Documentation

| Doc | Audience | Topic |
|-----|----------|-------|
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contributors | PR flow, DCO, lint/test/build, coding expectations |
| [GOVERNANCE.md](GOVERNANCE.md) | Everyone | Roles, sensitive access, decision-making |
| [SECURITY.md](SECURITY.md) | Everyone | Vulnerability reporting and disclosure |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Contributors | High-level design / actors |
| [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) | Contributors | How dependencies are selected and tracked |
| [docs/SECURITY_ASSURANCE.md](docs/SECURITY_ASSURANCE.md) | Contributors | Threat model / security assessment notes |
| [docs/VERIFY_RELEASE.md](docs/VERIFY_RELEASE.md) | Everyone | Verify Dumper Apps release hashes + cosign |
| [docs/TRUST_AND_SIGNING.md](docs/TRUST_AND_SIGNING.md) | Maintainers | Scorecard, VirusTotal gate, release checksums |
| [docs/SITE_MAP.md](docs/SITE_MAP.md) | Contributors | Every route, tab, data file, table, RPC, Edge Function and shared rule |
| [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) | Maintainers | Migrations, Edge Functions, OAuth, BP Dumper API |
| [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md) | Maintainers | Deploy `dist/`, branding, env secrets |
| [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) | Maintainers | Game extraction paths and generated JSON |
| [scripts/bp-dumper/README.md](scripts/bp-dumper/README.md) | Maintainers | BP Dumper release process |
| [LICENSE](LICENSE) | Everyone | Apache-2.0 (repository source / Dumper Apps) |
| [DFP.LIC](DFP.LIC) | Everyone | Proprietary DFP engine terms |
| [NOTICE](NOTICE) | Everyone | Apache NOTICE + trademark / DFP pointers |
| [TRADEMARK.md](TRADEMARK.md) | Everyone | Brand usage (not granted by Apache-2.0) |

Internal/historical notes also exist under `docs/` (Discord migration notes, stack revert playbook).

---

## Ownership

Dumper's Repo is owned by **Michael Linzenmeyer** (RSI: Sinedrone_Sentinel). Official site: [dumpers-repo.com](https://www.dumpers-repo.com). Source is Apache-2.0; use of the product name/marks requires following [TRADEMARK.md](TRADEMARK.md).

---

## Disclaimer

Not affiliated with Cloud Imperium Games. Star Citizen is a trademark of Cloud Imperium Games.
