# Task I5: the province map as a main-map layer (2026-12-11, branch `wt-i5`)

Size: M (roadmap I5; owner's 2026-12-10 note in docs/report/feedback/2026-12-10-diplomacy/; FR-1222 to FR-1227; UI only, no rule change, no BACKLOG item).

## For "Resuming here" (3 lines)

- **The province map as a main-map layer (I5)** on `wt-i5` (2026-12-11, owner's 2026-12-10 Diplomacy notes, FR-1222 to FR-1227): the "Tactical map" button beside the zoom steps is now a switch (`aria-pressed`) that draws J16's tactical map (the Military map with click-to-order) over the map area in place of the terrain, which stays mounted but `inert`; pressed again, the terrain at the same camera and zoom. J16's dialog is gone (one component, `map/TacticalLayer.tsx`); an attack opens the Attack screen over the layer.
- Refused provinces keep K1's `not-allowed` cursor with the reason and a click that does nothing; Enter/Space on the switch, provinces and our squadron, Escape drops the selection; zoom steps and "+"/"-" off on the layer; Fleet operations wait for the terrain. The layer is remembered through turns, New game and a reload of the tab (sessionStorage `imperialism-remake.map-layer`).
- Evidence: `tacticalLayer.test.tsx` (8), `tacticalMap.test.tsx` (9, re-recorded on the layer), `e2e/i5-province-layer.spec.ts`, `e2e/j16-tactical-map.spec.ts` (re-recorded); full `npm test` 6094 passed.

## Plan-lite

- Change: J16's dialog body becomes `components/map/TacticalLayer.tsx` (status line, `MilitaryMap` in its tactical mode,
  note), drawn by `MapView` over the map area while the store's `mapLayer` is `"provinces"`; the terrain container stays
  mounted but `inert` and hidden. The "Tactical map" button becomes the layer's toggle (`aria-pressed`). Store:
  `mapLayer` / `setMapLayer` in the camera slice (a view setting, not in the save, not reset by New game);
  `isTacticalMapOpen` and `TacticalMapModal.tsx` go. `hooks/mapActions.ts`: `toggleMapLayer`, `restoreMapLayer`
  (sessionStorage). `useMapKeyboard`: no zoom keys on the layer.
- Consumers: the main map (MapView), its HUD and Fleet operations; the Diplomacy Military tab is unchanged.
- Tests: FR-1222 to FR-1226 `tests/ui/tacticalLayer.test.tsx`; FR-1205 to FR-1208 `tests/ui/tacticalMap.test.tsx`
  re-recorded on the layer; FR-1227 `e2e/i5-province-layer.spec.ts`, `e2e/j16-tactical-map.spec.ts` re-recorded.
- Verify: those files, tsc, lint, full `npm test`; e2e i5, j16, i4, h1, m12-map, cursor-icons.
- Objection: removing the dialog leaves one way in, the main map's switch; a player who liked the dialog's larger
  drawing (1200 x 860 at most) gets the map area (1190 x 860 at 1440 x 900, the HUD's 250 px off), about the same.

## Decisions

- **The layer replaces the dialog; the button stays as the switch.** The dialog drew the same Military map at up to
  1200 x 860; the map area at 1440 x 900 is 1190 x 860 (the HUD's 250 px off), so the layer is as large, keeps the HUD,
  the top bar and the mini map in view and needs no Close. Two ways to the same drawing would be two things to keep in
  step, so `TacticalMapModal.tsx` became `TacticalLayer.tsx`, `isTacticalMapOpen` and its actions went, and the owner's
  "Tactical map" button (same place, same name) now toggles the layer. Objection: a player who wanted the world over
  the map for a moment now switches back by hand (one click, or Enter on the focused switch).
- **The terrain stays mounted under the layer** (`inert`, `aria-hidden`, `visibility: hidden` by `data-hidden-by-layer`):
  its scroll position, zoom and drawing survive, so switching back costs no re-render and no camera jump; `inert` keeps
  its tiles out of the Tab order and the clicks; the layer is not inside the scroll container, so edge scroll stops.
- **Fleet operations wait for the terrain.** In the e2e the panel (top right) covered Valdoria South-East and took the
  click; missions are given on the terrain anyway (FR-1207), and the layer's status line names the selected squadron.
- **The layer's status line, not the map line.** The dialog also wrote its result into the main map's line (to be read
  after closing); with the layer both would show at once, so the layer writes only its own line (`role="status"`).
  A selection made elsewhere (Next unit, the terrain) replaces the last click's words.
- **Zoom off on the layer** (buttons disabled with "Zoom works on the terrain map", keys ignored): the Military map
  always fits the area. **Not changed:** the mini map still moves the hidden terrain's camera; F5 still selects a
  civilian (whose orders need the terrain).
- **"Session" = the browser tab** (sessionStorage), plus the store keeps it through New game and Continue (a camera-
  slice view setting like the zoom; FR-160's reset test lists it beside `zoom`). A new tab starts on the terrain.

## Re-recorded

- `tests/ui/tacticalMap.test.tsx` FR-1205: "opens a dialog; × and Escape close it" -> "the button shows the layer;
  pressed again, the terrain"; "the selection outlives the dialog" -> "... the layer"; FR-1206 attack: "closes the
  dialog" (`isTacticalMapOpen` false) -> "the layer stays" (`mapLayer` "provinces"). The dialog is a region now.
- `e2e/j16-tactical-map.spec.ts`: `dialog` -> `region` "Tactical map"; Escape and the map line after closing -> the
  switch pressed again (the march arrow check kept).
- `tests/store/computerNations.test.ts` FR-160: `KEPT` gains `mapLayer` (FR-1226: New game keeps the layer).

## Red

`npx vitest run tests/ui/tacticalLayer.test.tsx tests/ui/tacticalMap.test.tsx` before the implementation:
`Failed to resolve import "@/components/map/TacticalLayer"` (tacticalMap.test.tsx); `Tests 8 failed (8)` in
tacticalLayer.test.tsx (FR-1222 `aria-pressed` null, FR-1223 to FR-1225 no region "Tactical map", FR-1225 zoom buttons
enabled, FR-1226 `toggleMapLayer is not a function`). The Fleet operations check in FR-1222 was added after the e2e
showed the panel taking a province's click.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1222 to FR-1226 | `npx vitest run tests/ui/tacticalLayer.test.tsx` | `Tests 8 passed (8)` |
| FR-1205 to FR-1208 on the layer, FR-1223 | `npx vitest run tests/ui/tacticalLayer.test.tsx tests/ui/tacticalMap.test.tsx` | `Tests 17 passed (17)` |
| Files on MapView, the map keys, the camera slice, the Military map | `npx vitest run` (51 files found by grep) | `Tests 1 failed / 698 passed (699)` (FR-160 `mapLayer`) -> after the re-record `computerNations.test.ts` `Tests 12 passed (12)` |
| Types | `npx tsc --noEmit` | no output |
| Lint | `npm run lint` | no problems reported |
| Full suite | `npm test` | `Test Files 331 passed (331)`, `Tests 6094 passed (6094)` |
| FR-1227, FR-1117 e2e | `npx playwright test e2e/i5-province-layer.spec.ts e2e/j16-tactical-map.spec.ts --trace off --workers=1` (webpack dev server, local config) | `2 passed (16.6s)` |
| Map screens | `npx playwright test e2e/i4-military.spec.ts e2e/h1-mini-map.spec.ts e2e/m12-map.spec.ts e2e/cursor-icons.spec.ts e2e/m17-sea-war.spec.ts e2e/m11-map.spec.ts` | `41 passed (3.4m)` |

## Review fixes

- `useMapZoomGestures`: Ctrl and the wheel return after `preventDefault` while `mapLayer === "provinces"`, so the hidden terrain keeps its zoom (FR-1222). The FR-1225 test now checks the wheel (default prevented, zoom unchanged) and "+", "-", "=" on the layer; it failed before the fix.
- `tests/ui/tacticalLayer.test.tsx`: dropped the file-wide `afterEach(vi.restoreAllMocks)` that ran before the act guard; only the Storage spies are restored (try/finally); the `toggleMapLayer()` after render is in `act`.

| Claim | Command | Result (quoted) |
|---|---|---|
| Fixes hold | `npx vitest run tests/ui/tacticalLayer.test.tsx tests/ui/camera.test.tsx` (with the J4 files) | `Test Files  9 passed (9)`, `Tests  296 passed (296)` |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | no output, no problems |
