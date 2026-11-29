# Journal archive: M18a, M18b, M18c and the FR-579 policy map (2026-11-23 to 2026-11-24)

Moved from docs/journal.md on 2026-11-28 to keep the journal under 400 lines.

## 2026-11-24 Task 30 — Trade policy map review (FR-579)

Size M. Keep country names, flags and policy markers readable when a small country's land projects to a single tile.
The map consumes the positions and the selected country's border. Map and List share policy rows and refusals.
FR-579 regression coverage checks view-unit clearances at two world scales, a tile-only ownership transfer, visible keyboard focus and the selected border.
Verify with Vitest, lint, TypeScript, the production build, the three trade/readability Playwright specs on port 3123, the roadmap gate and the standalone performance suite.
Objection: moving an active SVG button to the end could change where Tab goes next. Paint its border after the other land and before the lettering while keeping the buttons in their existing order.

The new geometry tests reported “4 failed | 3 passed” before the fix. With the original world-unit offsets, the phone-sized label and marker bounds overlapped by 14.56 view units on the starting continent and 36.44 on the 96×64 fixture. Reviewing the first keyboard screenshot also revealed that a gold border painted over the entire map cut through Sundmark's name and boycott cross.

| Claim | Command or evidence | Result |
|---|---|---|
| Land geometry, including a tile-only transfer on two-islands | `npx vitest run tests/ui/tradePolicyMapView.test.ts` | “7 passed (7)”. All countries in both scale fixtures clear their own marker and the view edges. |
| Full functional suite | `npm test` | “Test Files  158 passed (158)” and “Tests  3136 passed (3136)”. |
| Map, List, trade and readability | `PORT=3123 PLAYWRIGHT_HTML_OPEN=never npx playwright test e2e/m18-policy-map.spec.ts e2e/m7-trade.spec.ts e2e/m18-readability.spec.ts --workers=1` | “11 passed (2.5m)”. Clicking Sundmark's lettering beyond its land selected the country. Keyboard focus stayed on Arvelia after Space. |
| Rendered map at all three sizes | Chromium and Firefox, `.gate/codex/30/layout.txt` | “2 passed (39.2s)”. Both reported “overlap pairs []”. On the phone the closest annotation cleared the edge by 8.22 CSS px. The focused country's land had a 6 px dashed stroke in both browsers. |
| Roadmap | `git fetch`, `git rev-parse origin/main`, `node .gate/m12/L4-check-roadmap.cjs` | Fetched `896d1fbf08137190351261b9f978b451506d7549`. The gate compares the seven-character abbreviation and printed “PASS”. |
| Lint, types and production build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | “0 errors, 2 warnings” in existing transport and logistics files. TypeScript exited 0. The build reported “Generating static pages (4/4)”. |
| Standalone performance suite | `npm run test:perf` | “Tests  3 passed (3)” and “computerOrders p95 25.2 ms” against the 100 ms limit. |

## 2026-11-24 Task 29 — Trade policies map (FR-579)

Size M. Build the political map from the same tile geometry and ownership as the game map.
The Board of Trade opens Trade policies on Map. List and the selected country share the FR-576 controls.
FR-579 tests cover geometry, land ownership, keyboard and pointer selection, policy orders and the three viewport sizes.
Verify with Vitest, lint, TypeScript, build, touched Playwright specs on 3123 and the standalone performance suite.
Objection: small countries can be hard to select on a phone. Check the actual labels and markers at 390 px and retain the full List.

The main map draws the six neighbours as staggered rows. The policy map shares its tile sides and uses province ownership, falling back to tile ownership on older maps. A jsdom draw on the 24×16 continent took 6.59 ms cold and 2.10 ms median over 25 uncached draws. This was below the owner's 20 ms threshold for adding a timing test.

| Claim | Command | Result |
|---|---|---|
| Tests failed before the feature | Focused geometry and Board of Trade UI suites and new Playwright spec | “Failed to resolve import” for the geometry builder. UI reported “11 failed” and “24 passed” for the absent Map and List controls. Chromium also failed on the missing Map button. |
| Phone fit regression caught | FR-579 at 390×844, first integration run | The pane overflowed horizontally by 256 px. The toolbar explanation inherited a fixed flex size. |
| Map and List in Chromium, including the corrected phone fit | `PORT=3123 PLAYWRIGHT_HTML_OPEN=never npx playwright test e2e/m18-policy-map.spec.ts e2e/m18-readability.spec.ts e2e/m7-trade.spec.ts --workers=1` | “11 passed (1.0m)”. The map, controls and visible help fit all three viewports. |
| Static checks and production build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | “0 errors, 2 warnings” in existing transport and logistics code, TypeScript exit 0, “Generating static pages (4/4)”. |
| Full functional suite, including the two-nation games | `npm test` | “Test Files  158 passed (158)” and “Tests  3133 passed (3133)”. |
| Performance suite, run alone | `npm run test:perf` | “Tests  3 passed (3)”. Computer orders took “p95 25.5 ms” against the 100 ms limit. |

Independent review covered landless countries, keyboard focus, shared flags and the selected country's orders and refusals. The three final screenshots show Arvelia at 25%, Sundmark under boycott and the other trading partners at 0%.

## 2026-11-24 M18c — trade screen and Trade School

Owner feedback with original-game screenshots became FR-572 to FR-577; the review round added FR-578 (refused "+" focusable with a visible reason, Buy/Sell a radio group following the order in place). Cash shown as "Cash before purchases" because the engine takes a purchase's money when it is ordered. Flags were approved by the owner; minor colours stay.

## 2026-11-24 M18b FR-570 — rail in the ink and wash style

Size M, UI only (NR-037: no rule change). Plan-lite: each railed tile draws its own piece in code (`components/railDrawing.ts`, `map/RailLayer.tsx`) in place of FR-328's stretched rail piece per link; the consumer is MapView's overlay only. Test rows: FR-570 → `tests/ui/railDrawing.test.tsx` (shape per connection pattern, straight and curve geometry, joins on the shared edge, construction, bridge, station, determinism, 3:1 of the new tokens, per-tile memo, the map's groups) and `e2e/m18-rail.spec.ts` (a prepared seed-1 save with a six-tile line, a river tile, a depot and a section under construction). Verify: those, every rail and map e2e spec on port 3123, tsc, lint, roadmap. Objection: on the offset rows a line running north turns on every tile, so it draws as a gentle wave, not a straight line.
- Readings: a curve bends past the centre (a quadratic curve with the centre as its control point), not exactly through it; the trestle spans the middle of a river tile's piece (a river is a tile flag); a station keeps FR-324's depot picture in its corner and gets a platform beside the track. New tokens `--color-rail-tie`, `--color-rail-timber`, `--color-rail-pencil`. The groups carry `data-rail-tile-id`: a `data-tile-id` on them broke the specs' tile locators (strict mode, 4 failures in the first e2e run).
- Existing tests changed (old -> new): `tests/ui/railLine.test.tsx` FR-328 case (one rail-art image per segment -> one rail-tile per tile at a segment's end, no rail-art; the 42 and 46.96 px lengths kept); `e2e/look.spec.ts` (rail-art count = rail-segment count -> rail-tile count = tiles at link ends, rail-art 0); `e2e/m11-art.spec.ts` (the same, and the depot's piece is a station).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-570 red | `npx vitest run tests/ui/railDrawing.test.tsx` on a stub; `PORT=3123 npx playwright test e2e/m18-rail.spec.ts` | `Tests  10 failed \| 1 passed (11)` (the memo case passed on empty output); e2e `Expected: 6 Received: 0` (`red-FR-570.txt`) |
| FR-570 and the map's unit tests | `npx vitest run` on railDrawing, railLine, inkArt, palette, mapIcons, watchNation, tileCursor, inkPicture, mapFit, mapGround, provinceMap, mapKeyboard, mapStatus | `Test Files  13 passed (13)`, `Tests  217 passed (217)` (`green-unit.txt`) |
| FR-570 e2e and rail specs | `PORT=3123 npx playwright test` m18-rail, m11-art, m4-3, two-nations, m4-1 | `9 passed (35.9s)` (`e2e-batch1.txt`) |
| Map specs | the same with look, m11-map, m12-map, m18-map | `31 passed (1.3m)` (`e2e-batch2.txt`) |
| Other specs naming rail | the same with cursor-icons, play-turns, m17-sea-war | `13 passed (39.0s)` (`e2e-batch3.txt`) |
| Render time, jsdom, whole map | `npx vitest run --config vitest.perf.config.ts tests/ui/railDrawing.perf.tsx`, 3 runs before (HEAD) and after | tree of 198 links: mount 66 to 70 -> 74 to 92 ms, new turn 20 to 22 -> 19 to 21 ms; dense 522 links: mount 83 to 90 -> 84 to 103 ms, new turn 24 to 27 -> 22 to 24 ms (`perf-before.txt`, `perf-after.txt`) |
| Types, lint, roadmap | `npx tsc --noEmit`; `npm run lint`; `node .gate/m12/L4-check-roadmap.cjs` | exit 0; `2 problems (0 errors, 2 warnings)` (both pre-existing); `PASS` |
| By eye | `m18-rail-closeup.png` (200%, twice the pixels), `m18-rail-map.png`, before: `before-rail-map.png` | thin sepia rails and ties, curves, the trestle, the platform and pencil ties visible; the terrain shows through |
## 2026-11-23 M18b FR-567 review fixes

Orchestrator decisions: keep the 250 px pane (FR-567 partial, left for the owner), Ctrl and the wheel, the 10% minimum
gain. Fixes: an exact fit allowed half a pixel (`camera.ts` `FIT_SLACK_PX`; 1465x850 opened on the capital and clipped
the land); Ctrl and the wheel over the whole game screen zoom the map (about its middle off the map, nothing with a dialog
open), so the HUD never resizes; the 200% layer test zooms after the mount; new tests make New game, Start Demo game and
Continue go through `openMap`. Safari gesture events are a known gap, noted in the row. Objection: Ctrl and the wheel no
longer zoom the page anywhere on the game screen; Ctrl and + still do.

| Claim | Command | Result |
|---|---|---|
| Review rows red | `npx vitest run tests/ui/mapFit.test.tsx` | `3 failed / 15 passed` (`.gate/claude/48/red-review.txt`) |
| Wiring tests catch a revert | the same, `-t "open the map fitted"`, page.tsx and mapActions.ts mutated to centreOnCapital | `3 failed`; mutant reverted |
| Green | `npx vitest run` mapFit, camera, computerNations, mapKeyboard | `Test Files 4 passed`, `Tests 78 passed` |
| e2e | `PORT=3123 npx playwright test` m18-map, m11-map, m12-map, m13-hud (Playwright's own server, port free after) | `52 passed` |

## 2026-11-23 M18b FR-567 — the map opens fitted, with its own zoom

Size M, on `claude/m18b-map` from `cd5b1be`. Plan-lite: the opening view (`camera.ts` `landBoxPx`, `fitZoom`,
`openingView`; `mapActions.ts` `openMap` on the first view, Continue and New game) fits the land plus half a tile of sea to
the map area, whole pixels a tile, 100% to 200%, 100% under a 10% gain; a smaller screen opens at 100% on the capital
(FR-083). Ctrl and the wheel, a trackpad pinch and two fingers zoom about the pointer (`hooks/useMapZoomGestures.ts`,
`zoomMapTo`); the buttons step from any zoom. Top bar values 15 px (were 13). Consumers: the player on open; Center and the
news lines keep the zoom. Tests: FR-567 rows in `tests/ui/mapFit.test.tsx`, `e2e/m18-map.spec.ts`.
Objection: the plain wheel still scrolls (FR-364, tested); the owner said "mouse wheel", read here as Ctrl and the wheel,
the gesture that zoomed his page. The 10% floor keeps 1280x720 at 100% (and FR-088's camera 0, 0) for crisp pictures.
The pane stays 250 px: the brief's 280 to 300 px target assumed a wider pane; narrowing it is left for the orchestrator.
Edited tests (old -> new): the FR-367 and FR-340 tests at 1920x1080 (`tests/ui/camera.test.tsx`, `e2e/m12-map.spec.ts`,
`e2e/m11-map.spec.ts`) now zoom out to 100% first, as that size opens at 69 px tiles.

| Claim | Command | Result |
|---|---|---|
| FR-567 red | `npx vitest run tests/ui/mapFit.test.tsx`; `PORT=3123 npx playwright test e2e/m18-map.spec.ts` | `12 failed / 1 passed` (13); `2 failed` (land share 0.654, top bar 13 px) (`.gate/claude/48/red-FR-567.txt`) |
| FR-567 green | the same two | `13 passed`; `2 passed` (land share 0.854, 48 px tiles, top bar 15 px, pane 250 px) |
| Camera, map, HUD unit tests | `npx vitest run` on 32 ui files that mount the map, the bar or the page | `Test Files 32 passed`, all green |
| Map, camera, HUD, 1366 e2e | `PORT=3123 npx playwright test` m11-map, m12-map, islands, look, m13-hud, m5-hud-scroll, m12b-qa, m12-qa, m12-scrollbars, m18-readability, m18-capital, m18-colours, m18-dashboard, m5-world, m4-1, m10-council | `30 passed`, `2 failed` (the two 1920 tests; edited) then `2 passed`; `42 passed`; `16 passed` |
| Types and lint | `npx tsc --noEmit`; `npm run lint` | exit 0; 0 errors (2 old warnings) |

## 2026-11-23 M18b parts 2 and 3 — nation colours, Capital layout and labour bar

Part 2 (FR-564, one colour and flag per nation) merged into main `4098bfe` (pull request 45).
Part 3, size M, on `claude/m18b-capital`. FR-565: the Capital shows one section at a time (Industry, Trade School,
Capitol, Transport, University, Shipyard) through disclosure buttons; Industry opens first; the closed sections stay
mounted and `hidden`; the card buildings are 44 px (replaces FR-352's 30 px in 24 px heads). FR-566: the city's labour
bar (labour, grades, the turn's food forecast) sits above the sections inside the dialog, so the cards get the full
width and every section fits 1366x768 with no scroll bar; on a phone the bar follows the open section (FR-428).
Objection: the owner's words put the city HUD on the right; a right column left Industry 60 px short at 1366x768.
Review cleanups: the FR-426 fade test now covers the section fade (and failed on a mutant that kept the measuring on
Industry), the card names are h3 under the h2 title, stale 24 px and 30 px texts fixed, roadmap main `4098bfe`.

| Claim | Command | Result |
|---|---|---|
| FR-565, FR-566 red, then green | `npx vitest run tests/ui/capitalSections.test.tsx -t FR-565` (and `-t FR-566`) | red `6 failed`, `3 failed`; green `6 passed`, `3 passed` (`.gate/claude/45/`) |
| In the app, 1366x768 and 390 px | `PORT=3123 npx playwright test e2e/m18-capital.spec.ts` | red `2 failed`; green `2 passed` |
| Full gate on `3430434` (orchestrator) | `npm test`, Playwright, tsc, lint, build, perf | 3066 unit, 152 e2e, tsc, lint, build, perf passed; roadmap check failed (fixed in the cleanups) |
| FR-426 fade test can fail | mutant: measuring ref left on Industry | `1 failed \| 3 passed` (`.gate/claude/45/mutant-FR-426.txt`) |
| Cleanups | `npx vitest run tests/ui/capitalDialog.test.tsx tests/ui/listArt.test.tsx`; `PORT=3123 npx playwright test e2e/m11-lists.spec.ts e2e/m18-capital.spec.ts` | `Tests 42 passed (42)`; `7 passed` |

## 2026-11-23 M18b part 1 — Buy and Sell, Stats page, toasts

Size M. FR-563: the Market, Board of Trade, Deal Book and trade news say Buy and Sell (Diplomacy keeps "offer" for
alliance and peace offers). FR-568: score, standing, Council line and projection, score parts and table moved from the
top bar and the pane's Nation group to a Stats dialog (`HUD/StatsDialog.tsx`); the Nation group keeps the money lines.
FR-569: refused orders are toasts (`components/Toasts.tsx`, `store/controls/toastSlice.ts`), the inline refusal lines
are gone. Objection: the Nation group still exists with three money lines; the owner may want it in Stats too.
Gate round: startNewGame now clears the toasts (FR-160 guard); the error toast's text is ink (8.92:1, was 4.70:1);
e2e/m5-hud-scroll FR-235 (1) lost its "Debug box below the fold" premise because FR-568 shortened the Nation group
(reported to the orchestrator, assertion unchanged). Evidence in `.gate/claude/35/` and `.gate/claude/37/`.

| Claim | Command | Result |
|---|---|---|
| FR-563, FR-568, FR-569 red, then green | `npx vitest run tests/ui/buySellWording.test.tsx` (and statsPage, toasts) | red 6/6, 3/3, no component; green 6, 3, 5 passed (`.gate/claude/35/`) |
| In the app, 1366x768 and 390 px | `PORT=3123 npx playwright test e2e/m18-readability.spec.ts` | `6 passed` |

## 2026-11-23 M18a — Demo level and debug dashboard

Size M. FR-561 gives the human a Demo start (`engine/world/demoStart.ts`); FR-562 adds the Demo-only Dashboard
(`HUD/DebugDashboard.tsx`, data from `HUD/dashboardView.ts`: cards per Great Power, section buttons, Bug report holding
Details for bug reports). Consumers: the top bar and the right pane. Verify: the targeted tests below, then the full gate.
Objection: Demo both changes the economy and reveals numbers; split into two switches if that gets in the way.
Review round: a rival's "this turn" trade line always read "none", because the computer plans inside End Turn; the
rival card now says "decided at End Turn" and shows last turn's orders, tested on a game played through the real store.

| Claim | Command | Result |
|---|---|---|
| FR-562 red before the build | `npx vitest run tests/ui/dashboard.test.tsx` (stub view module) | `Tests 9 failed \| 1 passed (10)` (`.gate/claude/31/red-FR-562.txt`) |
| FR-562 green | `npx vitest run tests/ui/dashboard.test.tsx` | `Tests 10 passed (10)` (`.gate/claude/31/green-FR-562.txt`) |
| FR-562 in the app, 1366x768 and 390 px | `PORT=3123 npx playwright test e2e/m18-dashboard.spec.ts` | `2 passed` (`.gate/claude/31/e2e-FR-562.txt`) |
| Full gate on `f03519f` (orchestrator) | `npm test`, Playwright, tsc, build, perf | 3023 unit, 142 e2e, tsc, build and perf passed; roadmap check failed (fixed below) |
| Review findings 1 to 3 red | `npx vitest run tests/ui/dashboard.test.tsx tests/ui/topBar.test.tsx` | `Tests 3 failed \| 37 passed (40)`: the rival card said "Buy this turn none"; no visible Demo note (`.gate/claude/33/red-review.txt`) |
| Review findings green | `npx vitest run tests/ui/dashboard.test.tsx tests/ui/topBar.test.tsx tests/ui/watchNation.test.tsx tests/ui/hudGroups.test.tsx` | `Tests 80 passed (80)` (`.gate/claude/33/green-review.txt`) |
| e2e after the review | `PORT=3123 npx playwright test e2e/m18-dashboard.spec.ts e2e/m18-demo.spec.ts`; New game specs `--grep "FR-480\|FR-109\|New game"` | `3 passed`; `7 passed` (`.gate/claude/33/e2e-*.txt`) |
| Types and lint | `npx tsc --noEmit`; `npm run lint` | exit 0; `0 errors, 2 warnings` (both in untouched files) |
| Roadmap | `node .gate/m12/L4-check-roadmap.cjs` | `PASS` (`.gate/claude/33/roadmap-check.txt`) |
