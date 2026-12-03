# Night shift 2026-12-03

Coordinator's brief: keep the roadmap moving; play-test, fix what play shows, build what needs no owner decision.

## Play-test (production build, 1366x768)

A Random map with 4 Great Powers (seed "Night") ended 20 turns, two Councils included, with no page error or console
error. A 3-power game (seed "Owl") declared war on Arvelia, sent the army with "Next army" and a click on the map, and
took the capital. Found:

- every Great Power town on a Random map read "Province 1" to "Province 4" (FR-809);
- the City button's capitol drew as a 28 x 2 px strip (FR-810).

## PR 1: place names and the City button (FR-809, FR-810)

Size S. Names come from a fixed list per power and draw nothing from the RNG; they apply on land edition 2 only, so engine
baselines and Random saves made before keep "Province n" and replay unchanged. A Random game now records
`landEdition: 2` (FR-684 said Random maps ignore it). Moved pins: the FR-357 historical save size (+4 characters, two
places) and the store's Random start now compares with edition 2.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-809 | `npx vitest run tests/engine/provinceNames.test.ts tests/engine/landEdition.test.ts` | `Tests  15 passed (15)` |
| FR-810 red before the fix | `npx playwright test e2e/night-1203.spec.ts -g FR-810` on main's CSS | `Expected: 28 Received: 1.75`, `1 failed` |
| FR-809, FR-810 in the page | `npx playwright test e2e/night-1203.spec.ts` | `2 passed (14.3s)` |
| Gate | vitest; tsc; lint; build; Playwright (2 workers); perf alone | `Tests  5230 passed (5230)`; tsc exit 0 and lint clean after `549555b`; build exit 0; `210 passed (7.8m)`; perf `Tests  3 passed (3)` |
| Review | self-review of the diff (size S): no RNG draw added; edition 1 untouched; the CSS rule is scoped to the City button | no finding |

## PR 2: "You play" any Great Power (FR-811 to FR-813)

Size M. Plan-lite: `newGame({ playAs })` makes the chosen Great Power human and Testland scripted (`seatHuman`, nothing
else in the start moves); the store's `activeNationId` is the human nation (`humanNationId`); `replaySession` passes
`playAs` from a saved `activeNationId` that is not Testland; the New game panel's "You play" lists the staged map's
powers. Tests: FR-811 controllers, stock game for Testland/minor/unknown/absent power, Demo kit, a 15-turn game as
Corvenia; FR-812 store and replay; FR-813 panel. Verify: `npx vitest run tests/engine/playAs.test.ts
tests/ui/newGameOptions.test.tsx`, `e2e/play-as.spec.ts`. Objection: the scripted player was only ever measured as
Valdoria and the extra powers; Testland as a computer is not measured against anything (no protected result plays it,
so nothing moved; tuning waits for the difficulty levels).

Played by hand (dev build, 1366x768): a Continent game as Valdoria; the top bar, City, Stats ("Valdoria (you)") follow
Valdoria; over 4 turns Testland developed land, prospected, built rail, bought timber and produced goods on its own.

Also refreshed `docs/report/roadmap.json`: "which one you play" done, forts done (FR-388 finished 2026-12-01, stale),
IS-22 and IS-23 done (stale since 2026-12-01); 85%.

Phone check at 390x844 (no change made): no page overflow on the map, City, a mill and seven dialogs; the right pane
still takes half the width beside the map (card Q96, the owner's call).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-811, FR-812 | `npx vitest run tests/engine/playAs.test.ts` | `Tests  6 passed (6)` |
| FR-813 | `npx vitest run tests/ui/newGameOptions.test.tsx tests/ui/topBar.test.tsx` | `Tests  12 passed (12)`, `Tests  29 passed (29)` |
| FR-813 in the page | `npx playwright test e2e/play-as.spec.ts` | `1 passed (9.2s)` |
| Gate | vitest; tsc; lint; build; Playwright (2 workers); perf alone | `Tests  5238 passed (5238)`; tsc exit 0; lint clean; build exit 0; `208 passed`, `3 failed` (two Tab-order checks of the New game panel that did not know "You play"; updated), then `e2e/m13-hud.spec.ts e2e/m18e-new-game.spec.ts` `28 passed (57.3s)`; perf `Tests  3 passed (3)` |
| Review | self-review: no RNG draw, controller swap only when another power is chosen; old saves have activeNationId Testland | no finding |
