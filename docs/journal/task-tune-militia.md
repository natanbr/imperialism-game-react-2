# Task T1: militia regrowth on in New game (2026-12-12, branch `wt-t1`)

Size: M (tuning phase, owner 2026-12-12 "Yes, one rule at a time"; J10's rule FR-1191, FR-1199, marker `militiaRegrowth`;
BACKLOG T-058; FR-1270 to FR-1272).

## For "Resuming here" (3 lines)

- **Tuning T1: militia regrowth on** on `wt-t1` (2026-12-12, owner "Yes, one rule at a time", FR-1270 to FR-1272, BACKLOG T-058 DONE): the store's first game and New game pass `militiaRegrowth: true` (J10's FR-1191: one militia a province every 8 turns up to the start quota), the sim harness and the app's-game sims follow; an unmarked older save never regrows. No knob changed.
- Bands hold: diplomat wins Easy 20, Normal 13 (seeds 5, 17 -> 4, 16; computer mean 1106 -> 1113), Hard 5; unsound 0; FR-928 means 1,213 to 1,177. FR-488 now at its bar (19 -> 18 of 24); M13's aggressor person wins every game's turn-20 Council (was 6 at turn 30).
- Pins re-recorded: 14 FR-597 rows (+ totals), FR-260 seed 1 digest, FR-274 seed 2 capture 26 -> 27, FR-247 seed 1 treasury 2258 -> 2433, Normal's and FR-928's seed 2, the app's start digest. [Entry](journal/task-tune-militia.md)

## Plan-lite

- Change: `store/gameSlice.ts` passes `militiaRegrowth: true` in the store's first game and in `startNewGame` (settings
  may override); `tests/engine/sim/harness.ts` `runGame` defaults it on; the app's-game sims built without the harness
  (`continentScore` FR-260, `scriptedWar` FR-274, `v2Trade40` FR-247, `scriptedInfluence` FR-542) begin with it. No knob.
- Consumers: every new game in the app (End Turn's army step regrows militia every 8 turns), the protected sims, saves
  and replays (an unmarked older save stays unmarked).
- Tests: FR-1270 `tests/engine/militiaRegrowth.test.ts` (first game and New game marked, settings may turn it off, a New
  game regrows on turn 8) and the store comparisons (`gameStore`, `computerNations`, `persistence`, `randomMapReplay`,
  `harness` FR-481); FR-1271 `tests/engine/sim/harness.test.ts` (the harness's start equals New game's, off on request)
  and the re-recorded protected rows; FR-1272 `militiaRegrowth.test.ts` (an unmarked save loads, continues to turn 9 and
  replays with no regrowth; the same save marked regrows) and `randomMapReplay` (the app's start before T1 keeps its bytes).
- Verify: those files, the protected sims (`tests/engine/sim/`, `scriptedWar`, `scriptedArmy`, `continentScore`,
  `computerNavyArmy`, `scriptedScore`, `v2Trade40`, `scriptedInfluence`), `npx tsc --noEmit`, `npm run lint`, `npm test`.
- Objection: the rate (one militia a province every 8 turns) is inferred; with it on, every war on a minor gets harder to
  finish over time (T-050), and the J7 start kit (3 a province, still off) would be refilled to 4 by this rule (T-064).

## Decisions

- **No knob.** Every band and protected floor holds with the rule on (below), so nothing is tuned (the brief: "No knob
  change expected"). `BEFORE_TUNING` and `COMPUTER_SETTINGS` untouched.
- **Which sims carry the marker.** As D3 did for `computerDiplomacy`: the harness default and the store comparisons. Also
  the four sims that build "the app's game" by hand since tuning 2 (FR-992): `continentScore`'s `APP_LAND`, FR-274's
  acceptance, FR-247's `play`, FR-542's `idleGame`, because J10 measured FR-260 and FR-274 moving with the rule and the
  brief says the protected sims run with it on. FR-125 plays two islands (no provinces): unaffected, left as is.
- **FR-260's army-less game keeps it off.** `bare` is the continent without FR-203's start forces (FR-215); regrowth
  raises militia up to that same FR-203 quota, so with it the "army-less" game regrew its army (seed 2 total 1517 ->
  1136, capacity 88 -> 56) and measured nothing of its own. It passes `militiaRegrowth: false`; its pin does not move.
  Objection: J10's 19-pin count included this pin; leaving it off means the seam no longer plays exactly the app's rules.
- **T-064 (start kit).** Not touched: the kit (off) gives 3 militia a province and `MILITIA_REGROWTH.greatPowerQuota` is 4;
  the start-kit task decides.

## Red

- `npx vitest run tests/engine/militiaRegrowth.test.ts tests/engine/sim/harness.test.ts` before the change ->
  `Tests  4 failed | 28 passed (32)`: FR-1270 `expected undefined to be true` (the store's first game unmarked) and
  `expected [ 'minutemen' ] to have a length of 2 but got 1` (a New game regrows nothing); FR-1271 `expected undefined to
  be true` (the harness start unmarked); FR-481 `expected { turn: 13, …(24) } to deeply equal { turn: 13, …(23) }` (the
  store comparison now expects the marker). FR-1272 passed before and after: it guards behaviour that must not change.
- After the store and harness change, before re-recording: `npx vitest run tests/store` -> `Tests  9 failed | 162 passed
  (171)` (the New game comparisons and the app's start digest).

## Measured (the app's game; protected sims before -> after)

Before (clean branch): protected sims `Test Files  15 passed (15)`, `Tests  437 passed (437)`. With the rule on, before
re-recording: `Test Files  5 failed | 10 passed (15)`, `Tests  20 failed | 418 passed (438)`: J10's 19 pins (14 FR-597
rows, FR-260 digest and `bare`, FR-274, FR-995 Normal, FR-928) plus FR-247's measured baseline (J10 did not run
`v2Trade40`). No floor or band failed.

| Level (band) | Diplomat wins | Seeds | Computer mean score | Unsound | Idle games |
|---|---|---|---|---|---|
| Easy (18 to 22) | 20 -> 20 | same | 1069 -> 1069 | 0 -> 0 | unchanged |
| Normal (10 to 14) | 13 -> 13 | 5, 17 -> 4, 16 | 1106 -> 1113 | 0 -> 0 | seed 2: war 32 -> 33, score 1144 -> 1151 |
| Hard (3 to 7) | 5 -> 5 | same | 893 -> 893 | 0 -> 0 | unchanged |

- FR-928 (Testland as a computer): sound, every Council won; seed 2 war 32 -> 33, score 1188 -> 1194; means 1,212 to
  1,176 -> 1,213 to 1,177.
- M13 table (`m13Acceptance`, printed): every row meets its bar. Moved: **FR-488 19 -> 18 of 24 (bar 18, no margin
  now)**; FR-484 (ii) 12 of 12 with attacks a game min 2 / median 5 / max 6 -> 1 / 2 / 3; aggressor games' last turn
  20,20,20,30,30,30,30,20,30,30,20,30 -> all 20 (the aggressor person wins the turn-20 Council; probe of `runGame({ human:
  'aggressor', militiaRegrowth })`, seeds 1 to 12: provinces at the end 7 or 8 to 1 or 2 either way; cause not traced);
  FR-497 probe 250 -> 240 turns checked (aggressor seed 4 ends at 20). FR-545 13 of 24 (FR-994 band 10 to 14).
- FR-125 (two islands): unchanged, lowest ratio 1.55. FR-247's floors (no-pay 0, 4 capital arms, treasury >= 0, no
  refusal) hold. FR-274's acceptance (war by 25, capital by 40 in 3 of 4) holds. FR-597: 0 rejections, 0 violations,
  0 idle no-pay in 72 games. FR-1023: no aggressor-game disband on any level.

## Pins re-recorded (old -> new)

- `tests/store/randomMapReplay.test.ts` NR-038 `app` start digest 85b906bc… -> da2e3b0fae9413d03cb58424403c95f6303fcecfcc03f8281a3672924fc05267;
  the old bytes stay pinned as `appBeforeT1` (FR-1272).
- Store comparisons of New game with `newGame(...)` now pass `militiaRegrowth: true`: `gameStore` (7), `computerNations`,
  `persistence` (2), `randomMapReplay` FR-588, `harness` FR-481.
- `tests/engine/continentScore.test.ts` FR-260 Order digest seed 1 d9f28753… -> f4f21b189eabab41f86e650452cd2ab4fb3fd4961cfdaf73b735b2f0feee9d56
  (seeds 2 to 4 and every turn-40 score unchanged); `bare` kept off (decision above), unchanged.
- `tests/engine/scriptedWar.test.ts` FR-274 captures [22, 26, 22, 24] -> [22, 27, 22, 24] (declared 21, lowest treasury
  981, no-pay 0 for seed 2 unchanged; meeting cells unchanged).
- `tests/engine/v2Trade40.test.ts` FR-247 seed 1 treasury [2258, 9884] -> [2433, 9884].
- `tests/engine/sim/difficultyLevels.test.ts`: Normal diplomat wins [1, 2, 5, 6, 8, 9, 10, 12, 15, 17, 20, 21, 22] ->
  [1, 2, 4, 6, 8, 9, 10, 12, 15, 16, 20, 21, 22], mean 1106 -> 1113, idle seed 2 appRow(2, 32, 1144) -> appRow(2, 33,
  1151); FR-928 idleRow(2, 32, 1188) -> idleRow(2, 33, 1194), means [1212, 1176] -> [1213, 1177] (test title too).
- `tests/engine/sim/randomMapsBaseline.json` and `randomMaps.test.ts` (FR-597, 14 rows; listed at the top of the test):
  standard idle 2 (firstCapture 26 -> 28, scores [449,599,870] -> [449,599,841], submitted 566 -> 556, town 10 -> 8);
  standard scripted 2 (523 -> 522, town 7 -> 6), 6 (502 -> 508), 7 (534 -> 528); standard diplomat 2 (town 7 -> 6), 3
  (534 -> 527), 5 (556 -> 555, town 9 -> 10), 7 (530 -> 528), 10 (511 -> 498); large idle 1 (firstCapture 25 -> 26,
  scores [446,608,1049] -> [446,603,1109], 557 -> 549), 12 (firstCapture 36 -> 38, scores [485,782,1140] ->
  [485,782,1190], 492 -> 488); large scripted 4 (533 -> 538), 10 (582 -> 572); large diplomat 11 (564 -> 557). FR-628
  totals: delivered 273 -> 270, to the computer 241 -> 238; accepted computer Orders 38,736 -> 38,678.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1270 store comparisons, FR-1271, FR-481 | `npx vitest run tests/store tests/engine/militiaRegrowth.test.ts tests/engine/sim/harness.test.ts` | `Test Files  18 passed (18)`, `Tests  203 passed (203)` |
| FR-1271 protected sims hold with the rule on | `npx vitest run tests/engine/sim/ tests/engine/scriptedWar.test.ts tests/engine/scriptedArmy.test.ts tests/engine/continentScore.test.ts tests/engine/computerNavyArmy.test.ts tests/engine/scriptedScore.test.ts tests/engine/v2Trade40.test.ts tests/engine/scriptedInfluence.test.ts` | `Test Files  15 passed (15)`, `Tests  438 passed (438)` |
| FR-1270, FR-1272 (with FR-1191, FR-1198, FR-1199); other harness users | `npx vitest run` biggerWorld, computerDiplomacy, computerSettings, creditSettlement, livingMinors, manyPowers, originalStartKit, originalWorld, researchGates, scriptedTechnology, transportPairs, militiaRegrowth | `Test Files  12 passed (12)`, `Tests  181 passed (181)` |
| Types, lint | `npx tsc --noEmit`; `npm run lint` | `tsc=0`; `lint=0`, no problems |
| e2e on the store's first game (long games) | `PORT=3171 npx playwright test -c pw.local.config.ts e2e/m10-qa.spec.ts e2e/market-and-game-over.spec.ts e2e/m4-1.spec.ts e2e/m10-council.spec.ts e2e/m12-dialogs.spec.ts e2e/m12-save.spec.ts --trace off --workers=1` (webpack `next dev`, local Chromium) | `16 passed`, 2 failed: m10-qa (its own browser launch, no headless shell 1194) and m12-dialogs FR-175 (dev server `SyntaxError: Unexpected end of JSON input` on first compile); rerun of both files with `PLAYWRIGHT_BROWSERS_PATH` symlink: `9 passed (1.4m)` |
| Full suite | `npm test` | `Test Files  340 passed (340)`, `Tests  6207 passed (6207)` (4 m 43 s) |
