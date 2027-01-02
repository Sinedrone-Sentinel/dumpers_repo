# Data Sources

This document describes the structured game data files used by Dumper's Repo and their origins.

## Primary Source: Star Citizen Game Files (Direct Extraction)

All blueprint, component, mining, ordnance, reputation, and Archive lore data comes from direct extraction of Star Citizen's game files using StarBreaker.

### Extraction Process

1. **Extract DataForge**: Run `.\scripts\extract-game-data.ps1`
   - Step 1: full DCB extract to JSON (`extracted-data/libs/foundry/records/`)
   - Step 2: English localization from `Data.p4k`
   - Step 3: star system containers (`Data/ObjectContainers/PU/system/*/*.socpak`). The parse writes `nav-systems.json` and `src/data/star-maps/` from these. The same step also pulls `system/*/lagrangepoints/*.socpak` and segmented belt / ring folders (`system/*/*belt*/**`, `system/*/*ring*/**`, plus the capitalised `*Belt*` / `*Ring*`, because p4k filters are case-sensitive and Nyx ships `glaciemRing/`). The Star Map reads Nyx belt orbits from those segments and the band edge from `*_bg.socpak` bounds. Planet and moon asteroid rings (Yela, Pyro VI) come from the `AsteroidRing` entity inside that body's own container
   - Step 4: shop socpaks + ShopInventories **only** with `-IncludeShopData` (skipped by default)
   - Quality bands and mission broker data come from the DCB extract — no separate `dcb query` steps

2. **Parse Extracted Data**: Run `node scripts/parse-extracted-data.mjs`
   - Parses extracted JSON files
   - Generates app data files in `src/data/`
   - Reports validation issues if game data structure changed

3. **Validate catalog** (optional): `npm run validate-blueprints`

### Generated Data Files

| File | Description | Source |
|------|-------------|--------|
| `game-blueprint-missions.json` | Mission → blueprint reward mappings | `crafting/blueprintrewards/` |
| `game-blueprints.json` | Blueprint definitions with crafting recipes (**app catalog**) | `crafting/blueprints/` |
| `game-mining.json` | Mineable element stats, **RS base signatures** (`oreSignatures`), mining lasers, **modules**, **gadgets** | `mining/mineableelements/`, `entities/mineable/mineablerock_*`, `entities/scitem/ships/weapons/`, `entities/scitem/ships/utility/mining/miningarm/`, `entities/scitem/weapons/devices/` |
| `game-mining-vessels.json` | Smart Cracker ship list. Hulls with a mining-laser port (ships and ground vehicles). A head is bespoke when that hull stocks it and its required tags name the hull. The Gatac Hyun stocks a shared size 1 head. Its mining bags are the hull-only parts. A bespoke ship lists only its own heads, and other ships do not list them | `game-ships.json` ports, `entities/groundvehicles/`, mining-laser `RequiredTags` |
| `game-mining-locations.json` | Ore/location compendium, `locationAliases` (spawnKey → displayName/guideName), mineable details | Game localization (`*_desc` keys) + compendium + HPP audit |
| `game-mining-spawns.json` | Per-location spawn weights, cluster RS/chance profiles; each location includes `spawnKey`, `displayName`, `guideName` | `harvestable/providerpresets/`, `harvestable/clusteringpresets/`, `mining/rockcompositionpresets/` |
| `game-components.json` | Ship components (coolers, shields, etc.) | `entities/scitem/ships/` |
| `game-ordnance.json` | Missiles and torpedoes (Archive Ordnance tab) | `entities/scitem/ships/weapons/missiles/` |
| `game-fps-weapons.json` | FPS weapon stats | `entities/scitem/weapons/` |
| `game-salvage-modules.json` | Salvage modules | `entities/scitem/ships/` |
| `game-manufacturers.json` | Manufacturer names/codes | Manufacturer records |
| `game-build-version.json` | Extracted game build version (BP Dumper min version) | Extraction metadata |
| `game-reputation.json` | Reputation standings, contracts, mission broker entries | `reputation/standings/`, `missionbroker/`, contract generators |
| `game-quality-bands.json` | Crafting quality quantization + distribution curves | `crafting/qualityquantization/`, `crafting/qualitydistribution/` |
| `game-lore.json` | Resource/item lore for Archive | Game localization (`global.ini`) |
| `game-commodities.json` | Cargo commodities not already tracked (Inventory Tracker catalog; unrefined ore excluded) | `resourcetypedatabase/` + localization |
| `dfp-commodity-bases.json` | Q0 commodity/salvage DFP bases (UEX-backed) | `fetch-commodity-dfp-bases.mjs` |
| `component-metadata.json` | Component wiki metadata (DFP engine build input) | Star Citizen Wiki API |
| `nav-systems.json` | Planets, moons, stations, cities, and jump gateways, plus the gateway links between systems | PU system containers |
| `game-onyx-facilities.json` | Unmarked ASD sites (120 Stanton Onyx facilities and 6 Pyro I Lazarus complexes), plus each body's size, orbital-marker radius, and named places for routing (Mission Tracker ASD Finder). Farro data centers and Lazarus transport hubs are quantum destinations and are places, not facilities | Moon containers `system/stanton/stanton*.socpak`, `system/pyro/pyro1.socpak`, star-map records + localization |
| `game-place-security.json` | Named places that fire on visitors and whether a contract or standing clears them (Caves and ASD Finder stop 15 km short) | `missiondata/pu_locations` security hosts → security network manifests (`trespass`); reported HDMS override in `parsePlaceSecurity.mjs` |
| `_extraction-validation.json` | Validation issues (if any) | Generated |

The app **only** loads blueprint craft data from `game-blueprints.json`. There is no separate `Blueprints.json` or sccrafter sync.

### Data Validation

The parser validates expected data paths exist. If the game data structure changes between patches, the parser will report which paths are missing in `_extraction-validation.json`.

---

## Source: UEX Corp API

**API:** [https://uexcorp.space/api/documentation](https://uexcorp.space/api/documentation)

Crowdsourced prices and shop locations. Separate bakes, all offline-first — nothing calls UEX at runtime:

| Command | Output | Used by |
|---|---|---|
| `npm run fetch-commodity-bases` | `dfp-commodity-bases.json` | Inventory Tracker DFP Q0 bases (monthly refresh) |
| `npm run fetch-shop-data` | `shop-commodity-index.json` | UEX Lookup commodity terminals and buy/sell listings |
| `npm run fetch-shop-item-index` | `shop-item-index.json` | UEX Lookup guns, armor, clothing, medpens, food, drinks, and plushies |
| `npm run fetch-mining-gear-shops` | `mining-gear-shops.json` | Smart Cracker Advisor "where can I buy this head/module/gadget" |
| `npm run fetch-ship-shop-shops` | `ship-shop-shops.json` | Fuzy's Ship Shop Where to Buy and cart (ships, components, weapons, racks, ordnance, gimbals) |
| `npm run fetch-ship-rentals` | `ship-rentals.json` | Fuzy's Ship Shop Where to Rent: counters by system, the ships each rents, and rental prices |

### Mining gear buy locations

`fetch-mining-gear-shops.mjs` pulls only the UEX categories flagged `is_mining` in the Utility
section — **Mining Laser Heads (29), Mining Modules (30), Gadgets (28)**. Armour, ammo, food,
personal weapons and ships are never fetched, so the Advisor has no data to answer those with.

Every item keeps **every** known terminal, not a sample. Items UEX knows of but no shop sells
(Pitman, ROC Module — both vehicle-bundled) stay in the index with zero listings so the Advisor
can say "no buy location on record" instead of treating them as unknown gear.

`npm run copy-mining-advisor-catalog` joins that index onto the Advisor catalog by **Star Citizen
uuid** and writes `supabase/functions/mining-loadout-advisor/shops.json`. UEX publishes the same
uuid we parse from game files, so no fuzzy matching is needed; the one exception is Arbor MH1,
which UEX files under the MPUV-arm variant, so a display-name fallback covers it. uuids are a
build-time join key only and are stripped before anything reaches the model prompt.

Redeploy after a refresh: `npx supabase functions deploy mining-loadout-advisor`

### Ship shop buy locations

`fetch-ship-shop-shops.mjs` is a separate bake. Do not add ships or ship parts to the mining-gear script. It joins UEX vehicles and the ship-part categories to the parsed ship and ground-vehicle catalog on the game record id, and writes `src/data/ship-shop-shops.json`. A ship, ground vehicle, or part with no purchase price is left out, which is what disables Add to Cart.

Run it **every patch, after** `npm run parse-game-data`. The join reads the catalogs that parse just wrote, plus `extracted-data/` record ids. Shot-sequence waits and those record ids are written by the parse itself (`game-ships.json`, `game-ship-item-stats.json`). There is no second script for them on patch day.

These refreshes are **never** announced on the Updates ticker — prices and stock move constantly.

### Ship rentals

`fetch-ship-rentals.mjs` writes `src/data/ship-rentals.json` for the Where to Rent modal in Fuzy's Ship Shop, grouped by system, then rental counter, then ship. The game files have the rental kiosks but not which ships each counter rents or the price, so this comes from UEX: `vehicles_rentals_prices_all` for prices and `terminals?type=vehicle_rent` for each counter's name and system. Ships join to `game-ships.json` the same way as the ship-shop bake. A ground vehicle with no game-ship match keeps its UEX name.

Run it **every patch, after** `npm run parse-game-data`, next to `fetch-ship-shop-shops`. The bake fails if Stanton, Pyro, or Nyx comes back with no counters. Rental price refreshes are never announced on the Updates ticker.

Shop socpaks and ShopInventories are extracted locally with `.\scripts\extract-game-data.ps1 -IncludeShopData` into `extracted-data/` for a future separate project — not synced to this app.

---

## Source: Star Citizen Wiki API

**API:** `https://api.star-citizen.wiki/api/`

Used for supplementary component metadata during DFP engine builds (`component-metadata.json`). Archive lore comes from game localization, not this API.

---

## Mining RS signatures (game extraction)

Ship-mining scanner base values (3170 for Quantainium, etc.) are parsed from **mineable rock entity definitions**:

- Path: `entities/mineable/mineablerock_{asteroid|surface}{tier}_{ore}.json`
- Field: `SSCSignatureSystemParams` → `radarProperties.baseSignatureParams.signatures[4]`

Stored in `game-mining.json` as `oreSignatures` and copied onto each ore in `game-mining-spawns.json` as `baseSignature`. Cluster RS readings in the UI are `baseSignature × node count`.

Hand-mineable / FPS gems use generic entity templates (often RS 3000/4000) and are not included in the ship RS Tracker reference.

---

## Deprecated / reference-only sources

### seneca0815-rgb/SC_Signature_Scanner (REFERENCE ONLY)

Community OCR overlay with a pre-built lookup table. **Not used by this repo** — signatures are extracted from game files as described above. Useful for cross-checking in-game readings.

### MrKraken/StarStrings (DEPRECATED)

StarStrings has been replaced by direct game file extraction. Legacy scripts were removed from the repo.

---

## Extraction Scripts

Located in `/scripts/`:

| Script | Purpose |
|--------|---------|
| `extract-game-data.ps1` | Extract full DCB + localization and star system containers from Data.p4k; optional shop data with `-IncludeShopData` |
| `parse-extracted-data.mjs` | Parse extracted JSON into `src/data/game-*.json` (`npm run parse-game-data`) |
| `diff-game-data.mjs` | Patch diff: adds/removes/renames/stat changes vs last commit (`npm run diff-game-data`) |
| `generate-mission-broker-order.mjs` | Regenerate `lib/missionBrokerOrder.mjs` after a patch if mission broker records reorder (one-off `dcb query`) |
| `audit-mining-aliases.mjs` | Verify all spawn keys have member-facing locationAliases |
| `audit-ore-name-consistency.mjs` | Cross-check ore names across mining JSON outputs |
| `audit-alias-tables.mjs` | Report which manual alias/rarity tables are still required |
| `fetch-commodity-dfp-bases.mjs` | Refresh UEX-backed Q0 bases → `dfp-commodity-bases.json` |
| `fetch-shop-commodity-data.mjs` | Refresh UEX commodity buy/sell locations → `shop-commodity-index.json` (`npm run fetch-shop-data`) |
| `fetch-shop-item-index.mjs` | Refresh UEX buy locations for personal guns, armor, clothing, medpens, food, drinks, and plushies → `shop-item-index.json` (`npm run fetch-shop-item-index`) |
| `fetch-mining-gear-shops.mjs` | Refresh UEX buy locations for mining heads/modules/gadgets → `mining-gear-shops.json` (`npm run fetch-mining-gear-shops`) |
| `fetch-ship-shop-shops.mjs` | Refresh UEX buy locations for ships and ship-shop parts → `ship-shop-shops.json` (`npm run fetch-ship-shop-shops`). Every patch, after parse |
| `fetch-ship-rentals.mjs` | Refresh UEX ship rental counters and prices → `ship-rentals.json` (`npm run fetch-ship-rentals`). Every patch, after parse |
| `validate-blueprints.mjs` | Sanity-check `game-blueprints.json` after parse |
| `audit-blueprint-links.mjs` | Fail if any mission blueprint link differs from the raw game files, or the extract is not the installed build |
| `audit-site-loot.mjs` | Fail if a Loot Finder place uses a table its map file does not name, lists another place's event gear, or was not rebuilt for this patch. Prints what changed since the last one |
| `audit-mission-verified.mjs` | Fail if any mission's Verified / Unverified state differs from the raw game files |
| `audit-blueprint-missions.mjs` | Fail if any mission faction is Unknown / unresolved; also system + title checks |
| `verify-dfp-spotcheck.mjs` | Spot-check DFP engine output against catalog |
| `audit-blueprint-names.mjs` | Dev utility for catalog name audits |
| `relink-acquired-blueprint-ids.mjs` | After parse: remap leftover acquired / target-list IDs (`npm run relink-acquired-blueprint-ids`). Exact mechanical aliases only; unknowns go to an approval list |

---

## Data Update Process

When a new Star Citizen patch drops, follow these steps locally. The super-admin **DB Actions** modal
(`src/components/DbActionsModal.tsx` → `PATCH_DAY_STEPS`) mirrors this runbook for copy-paste commands —
**keep both in sync** (see `.cursor/rules/db-actions-patch-runbook.mdc`).

**PTU is not this runbook.** `npm run ptu-update` (say "run PTU update") writes `public/PTU.html` and one What's Coming Soon ticker. It does not replace `src/data` or `public/What's New.html`. What's New is written only for a major LIVE release (`5.0.0`, `6.0.0`) and its ticker stays until the next LIVE patch. What's New and What's Coming Soon are never on the ticker together.

1. **Extract:** `.\scripts\extract-game-data.ps1` (wipes and repopulates `extracted-data/`, including the star system containers used for `nav-systems.json`, vehicle XML for Fuzy's Ship Shop, and **character loadout XML** → `character-loadouts/` for Loot Finder NPC worn gear)
2. **Parse:** `npm run parse-game-data` (regenerates all `src/data/game-*.json` from scratch, including `game-ships.json`, `game-ship-item-stats.json`, `nav-systems.json`, and **`game-site-loot.json` for Loot Finder** from location-true slot presets + NPC loadout worn gear — not shared V3 catalog flattening; appends What's New pending lines and pushes to Supabase when `SUPABASE_SERVICE_ROLE_KEY` is set — same `issue_key`+`version` is skipped)
   - Ship items keep their game record id, and a gun whose shot sequence is slower than its fire rate stores that wait so burst and sustained DPS follow it. Do not run a separate cycle patch after this.
   - Loot Finder stays current every patch via this parse (`npm run bake-site-loot` alone is fine for loot-only iteration).
3. **Review the patch diff:** `npm run diff-game-data`
   - Compares fresh parse output against the last commit (`--ref <ref>` for another baseline)
   - Reports **ADDED / REMOVED / RENAMED-MOVED / CHANGED** records per file, with field-level stat changes
   - `--full` shows every changed field; `--file game-mining.json` limits scope
4. **Verify removals are real** — CIG moves records between directories more often than it deletes them:
   - Same-id renames are auto-detected and reported as RENAMED/MOVED, not removed
   - For anything still listed as REMOVED, check `src/data/_extraction-validation.json` for
     "Missing expected path" (a moved directory looks like a mass removal), then search the
     new extract: `rg -l -i "<name>" extracted-data/libs/foundry/records`
   - If a whole directory moved, update `EXPECTED_PATHS` in `scripts/parse-extracted-data.mjs`
5. **Audit + validate:** `npm run patch-audit` — full battery: mining aliases, ore names, broad
   locations, blueprint sanity, **mission factions (must never be Unknown — resolve them)**,
   mission rewards, HPP/alias/coverage cross-checks against the raw
   extract (skipped with a warning if `extracted-data/` is absent), mining math + crew strategy
   verifiers, and the patch diff
   - New CIG misspellings surface here — add corrections to the typo handlers in
     `parse-extracted-data.mjs` (component names) or `src/data/mining-ore-aliases.json` (ores)
6. **UEX refresh (Dumpers Repo):** the first three are optional price refreshes. The last three run every patch with the loot table from step 2, so Where to buy, Add to cart, and the gold chest stay together.
   - Optional: `npm run fetch-commodity-bases` — DFP Q0 bases → `dfp-commodity-bases.json`. Run before step 7 when refreshing commodity bases.
   - Optional: `npm run fetch-shop-data` — UEX Lookup commodity terminals/listings → `shop-commodity-index.json`
   - Optional: `npm run fetch-mining-gear-shops` — Advisor mining-gear buy locations → `mining-gear-shops.json`,
     then `npm run copy-mining-advisor-catalog` and
     `npx supabase functions deploy mining-loadout-advisor`
   - **Every patch, after parse:** `npm run fetch-ship-shop-shops` — Fuzy's Ship Shop buy locations → `ship-shop-shops.json`. It must see the catalogs from step 2.
   - **Every patch, after parse:** `npm run fetch-ship-rentals` — Fuzy's Where to Rent counters and rental prices → `ship-rentals.json`. It joins to `game-ships.json` from step 2.
   - **Every patch:** `npm run fetch-shop-item-index` — personal guns, armor, clothing, medpens, food, drinks, and plushies → `shop-item-index.json`. This feeds Where to buy and Add to cart.
7. **DFP engine (required when blueprints changed):** in sibling **`dfp-engine-private`** → `npm run build`
   - Regenerates acquisition premiums for every reward blueprint, component metadata, commodity bases, and Wikelo ammo pricing from the parsed `game-blueprints.json`
   - Writes `public/dfp-engine.js` + `public/dfp-version.json` here — commit both with the game-data commit
   - `npm run patch-audit` includes `verify-dfp-acquisition-premiums.mjs` (fails if premiums/bundle are stale)
   - **Pricing formulas live only in dfp-engine-private** — do not edit DFP math in this repo
   - After the new bundle is on `main`, open WTB and WTS listings are repriced by the **Reprice open listings** workflow. Locally: `npm run reprice-open-listings` to preview, then `npm run reprice-open-listings -- --apply`
8. **BP Dumper — every patch, even when no blueprints changed:** run
   `npm run generate-dumper-mappings` and commit `src/data/blueprint-name-lookup.json`
   with the game data, then include a **`dumper`-scoped** commit (e.g.
   `fix(dumper): rebuild for 4.10`) in the same PR
   - A new dumper build is required each patch because `MIN_GAME_VERSION` gates which
     logs are skipped after the initial full dump — leave it behind and the dumper keeps
     rescanning the previous patch's logs
   - `release-dumper.yml` watches `game-build-version.json` and `blueprint-name-lookup.json`,
     so patch-day data fires the workflow; the `dumper` scope is what makes
     semantic-release actually cut the version
   - **Do not** hand-run `npm run sync-min-game-version` or edit `_min_game_version.py` /
     `mingame.txt` — `release.config.js` runs `syncDumperMinGameVersion.mjs` in `prepareCmd`
     and commits them (see `.cursor/rules/bp-dumper-versioning.mdc`)
   - `build-releases.yml` runs `copy-blueprint-lookup` before building the exe and before
     redeploying the Edge Function, so new blueprint names ship automatically. Only if you
     need it out-of-band: `npx supabase functions deploy log-watcher-webhook --no-verify-jwt`
9. **Sync resource catalog:** once the new build is deployed (step 10), use **DB Actions → Sync from Blueprints** in the super-admin panel when new craft materials or `game-commodities.json` cargo appeared after parse (the sync uploads the list bundled in the deployed site)
10. **Deploy:** Commit updated `game-*.json`, DFP bundle, `ship-shop-shops.json`, `ship-rentals.json`, and any other UEX/lookup JSON; `npm run build`, deploy `dist/`
11. **Relink acquired marks (after the rest):** `npm run relink-acquired-blueprint-ids -- --apply`
    - Runs last so it uses the just-parsed catalog
    - Auto-remaps only exact mechanical aliases (`_scitem` suffix, unique `bp_` prefix, legacy `bp_craft_` paths)
    - Anything that is not an exact unique hit is written to `extracted-data/acquired-id-relink-approval.json` for manual approval — do not guess

Catalogs themselves have no DB sync: mining, ordnance, components, and blueprints are bundled
from the parsed `game-*.json` at build time. Acquired / target-list **IDs** are the exception —
run step 11 after deploy so leftover stored keys remap onto the new catalog.

If Step 2 reports validation issues in `_extraction-validation.json`, the game data structure may have changed.

### Mining location aliases (`locationAliases`)

Internal HPP spawn keys (e.g. `Stanton1b`, `Lagrange F`) are mapped to member-facing names during parse:

| Field | Purpose |
|-------|---------|
| `spawnKey` | Stable lookup id from HPP record (matches `locationName` in spawn profiles) |
| `displayName` | Member-facing label (`Aberdeen`, `ARC-L1`, `Pyro I–II Lagrange belts`) |
| `guideName` / `guideNames` | Compendium / starmap names for guide chip resolution |
| `source` | `localization_desc`, `spawn_code_table`, `verified_overlay`, or `hpp_path_audit` |

`guideToSpawnKeys` is the reverse map (compendium name → spawn keys) for guide location resolution at runtime via `src/lib/miningLocationNames.ts`.

Built in `scripts/lib/miningLocationAliases.mjs` during `parseMiningLocations()`. Lagrange belt templates and Pyro cluster fields use a verified overlay when game files lack explicit parent-body labels.

---

## Removed Legacy Pipelines

These were removed from the repo and must not be reintroduced:

| Legacy source | Was replaced by |
|---------------|-----------------|
| sccrafter.com `Blueprints.json` + `sync-blueprints` | `game-blueprints.json` from game extraction |
| MrKraken StarStrings + `sync-starstrings` | `parse-extracted-data.mjs` + bundled `game-*.json` |
| Supabase `game_*` mirror tables + `sync-game-data-to-db.mjs` | Bundled `game-*.json` at build time (mirrors dropped in migration 118) |
| Separate `blueprint-acquisition.json` | `rewardMissions` on entries in `game-blueprints.json` |

---

## Type Definitions

All data types are defined in `src/data/index.ts` with helper functions for common queries:

```typescript
import {
  miningLocations,
  componentTypes,
  ordnance,
  contractBlueprints,
  getOreLocations,
  findComponents,
  findOrdnance,
  getBlueprintStanding
} from '@/data'
```
