# Task D7: living minor markets (2026-12-09, branch `wt-d7`)

Size: L (roadmap D7; decision Q-02, card Q128, "Build with the tuning"; FR-1005 to FR-1013; BACKLOG T-031 new; gaps C6
new). Branch `wt-d7` from `d32be89` (main with D5 behind its marker).

Owner, 2026-12-07: the peaceful diplomat wins about 20 / 12 / 5 of 24 on Easy / Normal / Hard (FR-995 bands 18 to 22,
10 to 14, 3 to 7); old saves replay unchanged. Q-02: the minors' markets live, as the original's do, built with the
tuning because they move every balance result.

## Outcome

The living markets, the Board's line, the computer's late standing bid and each level's living start are built and
tested behind a game marker; **the app does not set the marker yet** (FR-1011). With it on, every floor FR-934 names
holds on the app's land and so do FR-995's bands (Easy 19, Normal 13, Hard 7 of 24; 0 unsound games on every level),
but FR-247's bound "no regiment lost for want of pay" (`v2Trade40.test.ts`, both nations scripted) misses: Testland,
a person's nation planned by the frozen script, loses 6 regiments on seeds 1 and 3 (6 of 72 such games with the marker,
2 without; the computer's Valdoria none). That is BACKLOG T-024's class (the yardstick's own economy has no crunch
sales), and the bar is not lowered: the switch waits for Nathan (BACKLOG T-031, with options). Unmarked games play as
before: no pin moved in this task.

## Plan-lite

- Change: `GameState.livingMinors` (set at New game, like FR-944's `levelStart` and D5's `researchGates`);
  `MinorNation.growth`; `engine/market/minorMarkets.ts` (new: `livesMinors`, `growthFactor`, `supplyResponse`,
  `demandResponse`, `livingUnits`, `developedUnitsByMinor`, `withMinorGrowth`, `marketPercentOf`) with its numbers in
  `definisions/minorMarkets.ts`; `minorOffers`, `minorDemand` and the new `minorMarketPressure` (partners.ts);
  `nextPrices(…, pressure)` (market.ts); `partnersTrade` counts each minor's traded units and grows the minors after the
  settlement (tradeSystem.ts); `livingStart` in every row of `COMPUTER_SETTINGS` and `withLevelStart` (FR-1013);
  `greatPowerTradeCaps.lateStanding` and `planTrade`'s last bid (FR-1012); `sessionReplay` and `readSave` carry the
  marker (FR-1005); `boardView.minorMarketsText` and `BoardDetails` (FR-1010).
- Consumers: the settlement (offers and demand), the Board and the Deal Book (they read `minorOffers`/`minorDemand`),
  the scripted planner (`partnerSupply`, `partnerDemand`), the price step.
- Tests: `tests/engine/livingMinors.test.ts` (new), `tests/engine/scriptedTrade.test.ts` (FR-1012),
  `tests/engine/computerSettings.test.ts` (FR-1013 rows), `tests/ui/boardOfTrade.test.tsx` (FR-1010),
  `tests/engine/fixtures.ts` (`worldViolations`: growth is the minors' only change, never falling, none unmarked).
- Verify: the touched tests, `npm test`, `npx eslint . --ignore-pattern '.claude/**'`, `npx tsc --noEmit`,
  `npm run build`; the protected sims with the harness default flipped for the run.
- Objection: a marker on the game, not a rules revision: the planner and the Board read `minorOffers` and
  `minorDemand` outside a turn context; the marker keeps every old save and engine baseline as it was.

## The design (every number inferred, gaps C6)

- Growth (FR-1006): each "partners" trade phase adds 1 point a turn, 1 a unit the minor sold to or bought from a Great
  Power in the phase, 1 a unit a turn of the land Great Powers hold and developed there. Factor `1 + min(growth, 200) /
  200`: a minor that trades about 4 units a turn doubles in about 40 turns; an untouched one grows by a fifth.
- Offers (FR-1007): FR-183's land count (one a tile, cap 6, held tiles out) times the factor times `P / P0` within 0.5
  to 1.5, rounded; the developed units (FR-635) as they are. Demand (FR-1008): 2 of each good times the factor times
  `P0 / P` within 0.5 to 1.5, rounded.
- Price (FR-1009): FR-243's step with the minors' pressure added to the net units, unrounded: the goods wanted beyond 2
  minus the land units offered beyond the land count. The draws are FR-243's, so at the start (factor 1, P = P0) the
  prices are an unmarked game's.
- Measured shape (24 Normal diplomat games, marker on, first full run): the human's grants to minors $42,000 -> $102,000
  over the 24 games, because the goods it sells fetch more as the minors' demand grows; this is why the diplomat wins
  more Councils with living minors and the levels needed a living start.

## Per level with the marker on (the app's game: edition 5, level start, 24 diplomat seeds)

| Run | Easy | Normal | Hard | notes |
|---|---|---|---|---|
| without the marker (pinned) | 20 | 13 | 6 | |
| first full run (an earlier candidate of the design, no living start) | 21 | **19** | **13** | Normal and Hard out of band |
| a later candidate with the levels' living starts, stock-paired standing bid only | 20 | 13 | 8 | FR-539 Board **15** (bar 18) |
| + FR-1012 late standing bid (committed) | **19** | **13** | **7** | FR-539 Board 24 |
| band (FR-995) / owner | 18 to 22 / 20 | 10 to 14 / 12 | 3 to 7 / 5 | |

Living start sweeps (24 diplomat games each, the committed design): Easy 0 points 23 (the sweeps' runs: 22 to 24 in
nearly every variant), 3 points 23, 4 points 19, 5 points 15; Hard 12 points 8, 15 -> 9, 16, 17 and 18 -> 7, 19 -> 3,
20 -> 0; Normal 0 points 13, 3 -> 17, 4 -> 7 (a cliff, so Normal keeps none). Hard sits at its band's top: no margin
(T-031).

The rest of D1's records with the marker on: Easy > Normal > Hard; the computer's mean score against the diplomat Easy
1,183, Normal 1,107, Hard 924 (without 1,069, 1,106, 916); FR-993 (Normal, idle human, 8 games): a war on it and the
Council won on turn 40 in every game, 0 unsound; Hard against the idle human: seeds 1, 5 and 6 never go to war (it wins
the Council first, seed 1 on turn 20); FR-928 Testland as a computer: every Council on turn 40, 0 unsound, mean 1,199
to Valdoria's 1,137 in its seat (1,212 to 1,175 without); FR-929 unsound 0 / 0 / 0; FR-994 (`m14Acceptance`) passes.

## The protected floors with the marker on (Normal; 24 idle, 12 aggressor, 24 trader, 24 follower seeds)

| Row (bar) | without the marker | with it (committed) |
|---|---|---|
| FR-484 (i) / (ii) / (iii) (12 / 6 / 6 of 12) | 12 / 12 / 12 | 12 / 12 / 12 |
| FR-485 workers (20) | 22 | 24 |
| FR-486 labour (16) | 17 | 21 |
| FR-487 war / capital (22) | 22 / 23 | 24 / 24 |
| FR-488 (18) | 19 | 19 |
| FR-489 capital / loses / peace (24) | 24 / 24 / 24 | 24 / 24 / 24 |
| FR-493 (18) | 24 | 24 |
| FR-497 refused / violations / idle no-pay (0) | 0 / 0 / 0 | 0 / 0 / 0 |
| FR-538 war / loss (24) | 24 / 24 | 24 / 24 |
| FR-539 Board / sold (18) | 18 / 24 | 24 / 24 |
| FR-541 (18) | 24 | 24 |
| FR-542 (i) (18) | 22 | 24 |
| FR-546 (13; pinned 20) | 20 | 21 |
| FR-545 / FR-994 (Normal 10 to 14) | 13 | 13 |
| FR-928 Testland: Councils, unsound | 8 of 8, 0 | 8 of 8, 0 |
| FR-929 unsound Easy / Normal / Hard (0) | 0 / 0 / 0 | 0 / 0 / 0 |
| FR-597 Random refused / violations / idle no-pay (0) | 0 / 0 / 0 | 0 / 0 / 0 |
| FR-125 lowest ratio (1.5) | 1.55 | 1.55 (its games play the "world" market and two-islands: no minor trades) |
| FR-247 no-pay / capital arms (0 / at least 4, both nations) | [0, 0] / at least 4 | **[6, 0] on seeds 1 and 3** / **0** for Testland there |

FR-490's replaced row reports 11 of 24 with and without the marker (not asserted). FR-597's other groups (no floor,
T-027): Standard scripted 6 -> 6, diplomat 3 -> 5, Large scripted 4 -> 3, diplomat 6 -> 3 no-pay disbands.

## FR-247 with the marker on

`v2Trade40.test.ts` plays seeds 1 to 4 with both nations planned by the script; Testland keeps its human controller, so
it plans with `BEFORE_TUNING` (FR-943), which has no crunch sales. With the marker: Testland loses 6 regiments on seeds 1
and 3 (capital arms 0); every other FR-247 bound holds (consulates by turn 5, deals with minors, no price at a bound,
Valdoria's treasury never below 0, no refusal, no invariant broken). Over seeds 1 to 72 of the same games: Testland
loses pay in 6 games with the marker (seeds 1, 3, 10, 28, 52, 57; 30 regiments) and 2 without (26, 29; 12); Valdoria
in none either way. With FR-1012 off the same 3 of seeds 1 to 24 lose pay, so the late bid is not the cause.

Seed 1, turn by turn: a spending turn (three developments and an overture on turns 24 and 25) takes Testland from
$7,095 to $1,776, below `cashReserve`; from turn 26 it places no bid and makes no goods, turns its own timber, coal and
iron into lumber and steel and expands a building every turn (FR-128's pairs), while 22 regiments cost $175 a turn ($96
on turn 35; 4, 1 and 1 disbanded on turns 36 to 38). Without the marker the same seed sells clothing and furniture
through turns 30 to 35 and ends with $2,258. Living markets change which games reach the planner's dead end; the dead
end is the frozen policy's (T-024). Options for Nathan in T-031.

## Pins moved (old -> new)

None: no game the tests play sets the marker except the new tests'. The pins that move when FR-1011's switch flips are
listed in BACKLOG T-031 (the D1 level records, FR-546's 20 -> 21, the Random map records, five FR-481 stories, FR-247's
baseline, the app's Hard start 42 -> 47, the store-built save pins); from the full run with the app and the harness
flipped: `Test Files  8 failed | 275 passed (283)`, `Tests  91 failed | 5495 passed (5586)`, all of them exact records
but one story bound, FR-481's trader human ("no bid of it is refused": its wartime bids refused 0 -> 3,
`sellers-barred`, the sim policy's own); FR-247's games were measured apart (above).

## Red before green

The tests were written after the first implementation, which the measurements needed; they were shown red by mutation
instead of on the commit before: with `livesMinors` forced to `false`, `npx vitest run tests/engine/livingMinors.test.ts`
gave `Tests  11 failed | 6 passed (17)` (the six that pass test the marker itself, `nextPrices`' new argument and the
level rows); with `lateStanding` forced empty, `npx vitest run tests/engine/scriptedTrade.test.ts` gave `Tests  2 failed
| 44 passed (46)` (both FR-1012 tests).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1005 to FR-1009, FR-1011, FR-1013 | `npx vitest run tests/engine/livingMinors.test.ts` | `Tests  17 passed (17)` |
| FR-1012 | `npx vitest run tests/engine/scriptedTrade.test.ts` | `Tests  46 passed (46)` |
| FR-1013 rows | `npx vitest run tests/engine/computerSettings.test.ts` | `Tests  37 passed (37)` |
| FR-1010 | `npx vitest run tests/ui/boardOfTrade.test.tsx` | `Tests  55 passed (55)` |
| With the marker on (app and harness default flipped for the run, then reverted) | `npm test` | `Test Files  8 failed \| 275 passed (283)`; difficultyLevels Normal `diplomatWins` 13 seeds, Easy 19, Hard 7, `"unsound": 0`; `FR-546: seeds that miss: 3, 5, 10: expected 21 to be 20`; m13 every asserted row `meets`; `m14Acceptance.test.ts (6 tests)` passed |
| FR-597 with the marker on | same run | every group `"rejected":0,"violations":0`; idle `"noPay":0` (Standard and Large) |
| FR-247 with the marker on | `npx vitest run tests/engine/v2Trade40.test.ts` (start marked for the run) | `expected [ { seed: 1, noPay: [ 6, +0 ] }, …(3) ]`; FR-243 "no price runs to its bound" passed |
| Unmarked games unchanged (gate) | `npm test` | `Test Files  284 passed (284)`, `Tests  5606 passed (5606)` (197 s) |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Build (turbopack root set for the run, reverted) | `npm run build` | `✓ Compiled successfully in 6.0s`, `✓ Generating static pages (5/5)` |

Not run here: Playwright and `npm run test:perf` (the orchestrator's integration gate; the perf limits with the marker on
are not measured, T-031).

## Integration gate (2026-12-09, orchestrator, after review fixes 985eb0c)

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit suite | `npm test` | `Test Files  284 passed (284)`, `Tests  5606 passed (5606)` |
| Types, lint | `npx tsc --noEmit`, `npx eslint . --ignore-pattern '.claude/**'` | exit 0 |
| Build | `npm run build` | exit 0 |
| e2e | `npx playwright test -c pw.local.config.ts --workers=2` | `230 passed (6.3m)` |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |
