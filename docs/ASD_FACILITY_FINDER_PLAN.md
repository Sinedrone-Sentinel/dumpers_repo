# Onyx Facility finder (plan)

ASD Onyx facilities are not marked on the in-game map. Members get to one the same way they get to a cave: quantum to a marked place on the moon, then fly a compass heading across the surface. This plan reuses the cave finder's routing (`src/lib/caveNav.ts`).

## What the game files hold

Each Stanton moon has ten numbered slots, 120 in all (Arial through Euterpe):

| Where | Example |
|---|---|
| Moon socpak `Data/ObjectContainers/PU/system/stanton/stanton2a.socpak`, top-level `stanton2a.xml` | `<Child entityName="s2a_asd_facility_003" class="RastarLocationEntity" pos="20585.06,-80694.49,246800.85" starMapRecord="…">` |
| Editor layer | `Layers/Stanton2a/ASD/asd_facility_003.lyr` |
| Localization `global.ini` | `Stanton2a_ASD_Delving_Facility_003=Onyx Facility S2A3` |
| Description | `…_desc=This ASD Research Facility is no longer in operation. No trespassing.` |

- `pos` is body-local metres, the same frame as `game-caves.json`. The S2A3 point sits 140 m above Cellin's radius, which places it on the surface.
- The member-facing name is the localization string (`Onyx Facility S2A3`). The slot code is the moon label plus the slot number.
- The socpak zips store some entry headers with backslashes. Python's `zipfile` refuses them unless `orig_filename` is rewritten to match. The Node reader has to do the same thing.
- The Pyro ASD outposts (`Outpost_ASD_RF_Pyro1_LazarusComplex_*`, `Outpost_ASD_DF_Pyro4_FarroDataCenter_*`) are named outposts, not Onyx delving slots. They stay out of scope unless they turn out to be unmarked.

## Bake

1. Add `scripts/lib/parseOnyxFacilities.mjs`. For each `stanton*.socpak`, read the top-level `<body>.xml` and collect every `*_asd_facility_NNN` `RastarLocationEntity` child with its `pos`.
2. Resolve the display name from `Stanton<body>_ASD_Delving_Facility_<NNN>`. Skip a slot that has no localization string, and print it in the parse log.
3. Write `src/data/game-onyx-facilities.json` as `{ generatedAt, facilities: [{ id, code, name, bodyId, x, y, z }] }`. Reuse the body list and places that `game-caves.json` already has; do not duplicate them.
4. Run it from `parse-game-data` so every patch refreshes the positions. Also add it to the patch-day runbook (`DbActionsModal.tsx` `PATCH_DAY_STEPS` + `docs/DATA_SOURCES.md`) if it runs as its own step.

## Routing

- Widen `surfaceRoute` / `smartCaveRoute` in `caveNav.ts` to take a `SurfacePoint` (`{ bodyId, x, y, z }`), which `CaveSite` already satisfies. Do not fork the math.
- The output matches the caves: the nearest marked place with its compass heading and surface distance, or a descent from the nearest orbital marker when that is shorter.

## UI

- Add a **Onyx Facilities** tab next to **Caves** in Mining Tracker, under the same super-admin gate Caves uses. Open it to members after in-game spot checks.
- List rows: name (`Onyx Facility S2A3`), moon, and the green/yellow/red tone from `caveListNote`. Search by code or moon. The detail view shows the same start picker + route as Caves.
- Analytics: `setAnalyticsSubTool('onyx_facilities')` + a label in `ANALYTICS_SUB_TOOL_LABELS`.
- When members get access: Archive entry (`pageGuides.ts`), landing card check, and a ticker candidate.

## Tests

`scripts/tests/onyx-nav-check.mjs` (wired into `scripts/run-tests.mjs`):

- 120 facilities, unique codes, every one on a known Stanton moon.
- S2A3 resolves to Cellin, nearest place Security Post Kota, about 50.8 km, heading about 285.6°.

## Open questions

- Are all ten slots per moon live at once, or does the server enable a subset? The files place all ten. Confirm in game before members rely on the list.
- Confirm S2A3's heading and distance in game. That becomes the published fix the test asserts, like the Arial cave in `cave-nav-check.mjs`.
