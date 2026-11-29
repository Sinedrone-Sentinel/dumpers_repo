# ASD Finder (Onyx facilities)

ASD Onyx facilities are not marked on the in-game map. **Mission Tracker → ASD Finder** lists all 120 and routes to one the way the Caves tab routes to a cave: quantum to a marked place or orbital marker on the moon, then fly a compass heading across the surface. Both tabs share `src/lib/caveNav.ts` and `src/components/SurfaceRouteSteps.tsx`.

## What the game files hold

Each Stanton moon has ten numbered slots, 120 in all (Arial through Euterpe):

| Where | Example |
|---|---|
| Moon socpak `Data/ObjectContainers/PU/system/stanton/stanton2a.socpak`, top-level `stanton2a.xml` | `<Child entityName="s2a_asd_facility_003" class="RastarLocationEntity" pos="20585.06,-80694.49,246800.85" starMapRecord="...">` |
| Localization `global.ini` | `Stanton2a_ASD_Delving_Facility_003=Onyx Facility S2A3` |

- `pos` is body-local metres, the same frame as `game-caves.json`.
- The socpak zips store some entry headers with backslashes. `scripts/lib/readSocpakXml.py` rewrites `orig_filename` so `zipfile` accepts them.
- The Pyro ASD outposts (Lazarus Complex, Farro Data Center) are named, marked outposts and stay out of scope.

## Bakes (run inside `parse-game-data`)

- `scripts/lib/parseOnyxFacilities.mjs` writes `src/data/game-onyx-facilities.json`: `{ generatedAt, bodies, places, facilities }`. Bodies and named places come from the same moon containers, so moons with no caves (Yela, Lyria, Calliope, Clio) still route. `caveNav.ts` prefers `game-caves.json` for any body it already has.
- `scripts/lib/parsePlaceSecurity.mjs` writes `src/data/game-place-security.json`: which named places fire on visitors. See below.

## Compass

North is the body's **+Z** pole (OM-1). Heading is the great-circle initial bearing; arrival heading is `bearing(target -> start) + 180`. Checked in game: from Security Post Kota, S2A3 lies on about 320° (math gives 323.9°).

## Hostile places

A `MissionLocationTemplate` with `isSecurityNetworkHost` names a `defaultSecurityNetworkManifest`. The place is hostile when that manifest's `defaultProtocol.permissionsWithoutClearance.trespass` is `Yes`. Its clearance tokens say how a member gets in: a token ending `_rep` means standing, anything else means a contract. Names come from the template's localized `stringVariants`.

HDMS outposts have no security host or manifest in the files, but members report being fired on without a contract. `REPORTED_HOSTILE` in `parsePlaceSecurity.mjs` marks them; remove an entry if the game files start carrying it.

## Route from a hostile place

The member must not quantum onto a hostile place. Instead:

1. Quantum to an orbital marker on the moon.
2. From that marker, quantum toward the place and stop **15 km** short (`TRESPASS_HOLD_KM`). Coming from a known marker fixes the approach line, so the stop point is known.
3. At the stop, turn to the given heading, point the nose the given angle below the horizon, and fly full out for the given ground distance. Passing over the zone after the turn is fine.

The marker is one whose straight line to the place stays above the surface; when several qualify, the one with the shortest ground run from its stop point wins. A hostile place is compared to the orbital-marker descent by the flight from its stop point.

S2A3 example: OM-1 to Security Post Kota, stop 15 km short, heading 313°, about 9.6° nose-down, 40.9 km of ground.

## Tests

`scripts/tests/cave-nav-check.mjs` asserts 120 facilities on 12 moons, the S2A3 bearing from Kota (323.9° ±2), the Kota stop via OM-1 (313° ±2, 40.9 km ±1), and that HDMS-Bezdek routes from a stop point.

## Open questions

- Are all ten slots per moon live at once, or does the server enable a subset? The files place all ten.
