# Task J16: tactical map for orders, fleet missions named, Shipyard split, holds in the City HUD (2026-12-11, branch `wt-j16`)

Size: M (roadmap J16; owner rows FR-1117 to FR-1120; FR-1205 to FR-1212; UI only, no rule change, no BACKLOG item).

## For "Resuming here" (3 lines)

- **Tactical map, fleet missions named, Shipyard split, holds in the City HUD (J16)** on `wt-j16` (2026-12-11, owner playing the original together, FR-1117 to FR-1120, FR-1205 to FR-1212): a "Tactical map" button beside the zoom steps opens the whole world as the Military map (reused) with click-to-order: our squadron and a province's free regiments are selected there (the main map's selection), a province sends them with the main map's Orders (`moveArmy` by `moveChoice`; `setFleetMission` "move"; an attack opens the Attack screen), refused provinces are "not allowed" with the reason, this turn's moves are lines.
- On the main map a squadron off a coast shows the blockade mark and "Blockade X's port" on the port, the landing mark and "Landing site X: troops can attack from next turn" on the land, the squadron mark and "Patrol off X" at peace; after a mission click it stays selected and Fleet operations say "Mission: Landing site X. Troops can attack X from next turn; force size up to N." The City Shipyard grid and the Capital rows group Cargo ships and Warships; the City HUD shows the holds (left/total, "Holds 4 (2 left)").
- Evidence: `tacticalMap.test.tsx` (9), `fleetOnMap.test.tsx` FR-1211/FR-1212 (4), `squadronPanel.test.tsx` FR-1211 (3), `shipyardGrid.test.tsx` FR-1209 (3), `cityView.test.tsx` FR-1210 (2), `e2e/j16-tactical-map.spec.ts`; full `npm test` 6043 passed.

## Plan-lite

- Change: `components/map/tacticalMap.ts` (pure: per-province targets, the click's action, the lines) and
  `TacticalMapModal.tsx`; `diplomacy/MilitaryMap.tsx` gets an optional `tactical` mode (provinces and our squadrons as
  buttons, the cursor through `useTileVisuals`, lines); store flag `isTacticalMapOpen`; the button in `MapView.tsx`.
  `navy/fleetOnMap.ts` mission names (`missionName`, `fleetOrderedText`, `missionHint`); `hooks/tileCursor.ts` a `fleet`
  cursor (mission marks); `tileClickOrders.ts` `fleetCursors` and exported `armyCursorTo`; `useTileClickHandler.ts` keeps
  the squadron after a mission click; `SquadronPanel.tsx` "Mission:" and landing-site lines; `city/unitGrid.ts` +
  `UnitGrid.tsx` groups; `capital/ShipyardPanel.tsx` headings; `city/CityHud.tsx` holds item.
- Consumers: the main map and its HUD, the City and Capital Shipyards, the City HUD; the Diplomacy Military tab (unchanged
  without `tactical`).
- Tests: FR-1205 to FR-1208 `tests/ui/tacticalMap.test.tsx`; FR-1209 `shipyardGrid.test.tsx`; FR-1210 `cityView.test.tsx`;
  FR-1211 `fleetOnMap.test.tsx`, `squadronPanel.test.tsx`; FR-1212 `fleetOnMap.test.tsx`; e2e `j16-tactical-map.spec.ts`.
- Verify: those files, tsc, lint, full `npm test`; e2e j16, g3, m17, i4, cursor-icons, m11/m12/m18 map, g8, h1.
- Objection: the tactical map is a schematic of provinces (the Military map), not a zoomed-out copy of the tile map, so
  a squadron's line runs straight across land to its coast and the missions stay on the main map; a zoomed-out tile map
  would show sea lanes but its port and land tiles are too small to click apart at whole-world size (the original's
  confusion), and the main map's zoom already stops where tiles stay legible (FR-598).

## Decisions

- **Why the Military map, not a zoomed-out main map.** The main map is one CSS-zoomed layer whose minimum zoom only
  fits maps beyond 24 x 20 tiles (FR-598) and whose tiles, rail, marks and arrows render per tile: a second, whole-world
  copy of it would double the map's render cost and give 5 px tiles. The Military map already draws every province,
  our columns, the others' we know and every squadron in a 1000 x 640 view (FR-1104 to FR-1106), so the tactical map
  is that drawing with click-to-order. Orders are the main map's: `moveChoice`'s `moveArmy` (walk, rail, sea),
  `attackPlanAt` for the Attack screen, `setFleetMission` "move". Objection: no sea lanes are drawn.
- **Missions only on the main map.** On the tactical map a squadron only sails and holds (FR-1207), because at
  whole-world size a port and its province cannot be clicked apart, which is the original's Blockade/Landing confusion.
- **A mission click keeps the squadron selected (FR-1211; was dropped, FR-1093).** So Fleet operations show the mission's
  name at once and a second click on the coast changes a wrong mission. A move still drops it. Objection: one more
  Escape to clear the map after a mission.
- **Holds item:** "left/total" as the labour item's "free/total"; the picture is the Trader's. The Trade screen already
  shows "Holds: N of M used" (FR-063), unchanged.
- **City HUD gap 6 -> 4 px**, so the extra item fits the strip at 1024 x 768 with no scroll bar (FR-1050's e2e).

## Re-recorded

- `fleetOnMap.test.tsx` FR-1093: "patrols off X" -> "Testland squadron: Patrol off X at End Turn."; "sets a landing site
  off X" -> "...: Landing site X at End Turn. Troops can attack X from next turn; force size up to 4."; "blockades X" ->
  "...: Blockade X's port at End Turn.".
- `e2e/m17-sea-war.spec.ts`: "Usable on turn 10." -> `fleet-mission` "Mission: Landing site Sundmark. Troops can attack
  Sundmark from next turn; force size up to 5.".
- `shipyardGrid.test.tsx`, `cityView.test.tsx` FR-729, `e2e/g3-shipyard.spec.ts`: the "Ships" tiles are a group of two
  lists (was one list).

## Red

`npx vitest run tests/ui/tacticalMap.test.tsx tests/ui/shipyardGrid.test.tsx tests/ui/cityView.test.tsx tests/ui/fleetOnMap.test.tsx tests/ui/squadronPanel.test.tsx`
before the implementation: `Failed to resolve import "@/components/map/TacticalMapModal"`; `Tests 18 failed | 57 passed (75)`
(FR-1209 no groups, FR-1210 no `hud-holds`, FR-1211 old wording and dropped selection, FR-1212 `{ type: 'army', kind: 'sea' }`
on mission tiles, FR-1061 helpers finding no "Ships" group).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1205 to FR-1208 | `npx vitest run tests/ui/tacticalMap.test.tsx` | `Tests 9 passed (9)` |
| FR-1209 to FR-1212 and the files they touch | `npx vitest run` tacticalMap, fleetOnMap, squadronPanel, shipyardGrid, cityView, militaryMap, nextUnit, armyGroups, seaVoyage, taskForceAndDefender, portLighthouse, armyNavyJ10 | `Test Files 12 passed (12)`, `Tests 135 passed (135)` |
| Types | `npx tsc --noEmit` | no output |
| Lint | `npm run lint` | 0 errors (one warning only in the untracked local Playwright config, not committed) |
| Full suite | `npm test` | `Test Files 324 passed (324)`, `Tests 6043 passed (6043)` |
| FR-1117 e2e: a squadron sails to another coast, regiments march | `npx playwright test e2e/j16-tactical-map.spec.ts` (webpack dev server, local config) | `1 passed (20.7s)` |
| Changed screens | `npx playwright test e2e/g3-shipyard.spec.ts e2e/m17-sea-war.spec.ts e2e/i4-military.spec.ts e2e/cursor-icons.spec.ts` | `14 passed (1.1m)` |
| Map and City screens | `npx playwright test e2e/m12-map.spec.ts e2e/m11-map.spec.ts e2e/m18-map.spec.ts e2e/g8-city-map.spec.ts e2e/h1-mini-map.spec.ts` | `1 failed, 37 passed` (g8 HUD 6 px scroll at 1024x768) -> after the gap fix `g8-city-map.spec.ts` `7 passed (30.4s)` |
