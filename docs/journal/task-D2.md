# Task D2: computer economy and trade (2026-12-09, branch `wt-d2`)

Size: M (roadmap D2; BACKLOG T-009, T-012, T-002's follow-up fix, T-015 read for context; FR-1031 to FR-1037; BACKLOG
T-042 to T-044 new). Branch `wt-d2` from `4a5e23e` (D3 integrated).

Owner targets held: the peaceful diplomat wins about 20 / 12 / 5 of 24 on Easy / Normal / Hard (bands 18 to 22, 10 to
14, 3 to 7), every protected floor holds, old saves replay unchanged, the frozen yardstick (`BEFORE_TUNING`, the sims'
script-planned persons) unchanged.

## Outcome

- **T-009, trade between two computers (FR-1031, FR-1032):** a computer offers the lumber, steel and raw inputs it holds
  beyond next turn's use to a Great Power that bid for them last turn, up to that bid, last and only into a hold nothing
  else took (`offerSurplus`, so no earlier order moves); its bids for its mills' raw inputs may take what another Great
  Power offered last turn (`supply` in `greatPowerTradeCaps`). On 3/4-power Random maps units sold between two computers
  go from 0 to 401 in 144 games (Easy 81, Normal 214, Hard 106), mostly steel.
- **T-012, the Power Plant (FR-1033, FR-1034):** the plan counts the plant's labour (`planLabour`: 1 per Fuel the order
  burns) and a plant in service is fuelled to the labour the run is short of (`planPowerPlant`). No computer can build
  one within 40 turns: none owns Oil Drilling, a plant or any Fuel on any level, with or without the research rules (T-043).
- **T-002's follow-up (FR-1035):** while an engineer is free, the meal is short and the engineer's first rail section
  joins a food depot, the trade bids keep the upkeep reserve plus that section's price (`foodRailFloor`, `foodRailCost`).
  Codex task 73's Steel case and its delayed variant are regressions now. FR-539's standing bid keeps its own floor.
- **No marker:** every change is in what the computer orders at End Turn, none in how a turn resolves (FR-1037).

## Plan-lite

- Change: `ai/computerSettings.ts` (knobs `trade.surplusOffers`, `trade.rivalSupply`, `trade.keepFoodRail`,
  `workforce.powerPlant`; false in `BEFORE_TUNING`, true on every level); `ai/scriptedGreatPowerTrade.ts` (`supply`,
  `wanted`); `ai/economy.ts` (`planLabour`, `planPowerPlant`, `offerSurplus`, `foodRailFloor`, the raw-bid cap);
  `ai/railPlan.ts` (`foodRailCost`).
- Consumers: the scripted player at End Turn (computers only; a person's nation the script plans reads `BEFORE_TUNING`).
- Tests: `tests/engine/computerEconomy.test.ts` (new, 12: FR-1031 to FR-1034); `mealReservationCascade.test.ts`
  (FR-1035, the Steel pins turned regressions, plus the knob-off control); `computerSettings.test.ts` (FR-1036).
- Verify: the touched tests, the sims, `npx tsc --noEmit`, `npm run lint`, `timeout 1500 npm test`.
- Objection: steel sold to another computer may cost the seller a pair it could make next turn (the seller's score
  dips about 1.5% on Normal and Hard, within the sweep's noise; T-042). Two stricter rules were measured and not kept.

Red first: `npx vitest run tests/engine/computerEconomy.test.ts` before the implementation: `Tests 8 failed | 4 passed
(12)` (the 4 passing were the negative controls; `planLabour` not a function, no offer, no `supply`, no plant order).

## Knobs (FR-1036)

| Knob | BEFORE_TUNING | Easy | Normal | Hard |
|---|---|---|---|---|
| `trade.surplusOffers` (FR-1031) | false | true | true | true |
| `trade.rivalSupply` (FR-1032) | false | true | true | true |
| `trade.keepFoodRail` (FR-1035) | false | true | true | true |
| `workforce.powerPlant` (FR-1033, FR-1034) | false | true | true | true |

## Per level (the app's game: edition 5, level start, 24 diplomat seeds; `difficultyLevels.test.ts`)

| Run | Easy | Normal | Hard | unsound E / N / H |
|---|---|---|---|---|
| before D2 (pinned) | 20 | 13 | 5 | 0 / 0 / 0 |
| **D2** | **20** | **13** | **5** | 0 / 0 / 0 |
| band / owner | 18 to 22 / 20 | 10 to 14 / 12 | 3 to 7 / 5 | |

Only Hard's mean computer score against the diplomat moved (893 -> 894); the idle games, FR-928 (Testland as a
computer) and FR-1023 (aggressor no-pay) are unchanged.

## Random maps, 3 or 4 Great Powers (seeds 1 to 4; idle, scripted and diplomat person; 12 games a row)

`runGame({ world: 'random', randomMapSize, greatPowers, human, seed, difficulty, checkInvariants: false })`, before (the
source of `4a5e23e`) -> D2. "C-C" units sold by one computer to another (games with any); "C->P" computer to the person;
no-pay is the computers' regiments disbanded for want of pay; score is the computers' total at the end.

| Level, powers, size | C-C units (games) | C->P | refused | no-pay | person wins | computers' score |
|---|---|---|---|---|---|---|
| Easy 3 standard | 0 -> 12 (6) | 0 -> 4 | 0 | 0 -> 0 | 1 -> 2 | 23,893 -> 23,912 |
| Easy 3 large | 0 -> 19 (9) | 0 -> 2 | 0 | 0 -> 0 | 1 -> 1 | 28,830 -> 28,650 |
| Easy 4 standard | 0 -> 25 (10) | 0 -> 1 | 0 | 1 -> 0 | 0 -> 0 | 30,659 -> 32,155 |
| Easy 4 large | 0 -> 25 (10) | 0 -> 0 | 0 | 0 -> 0 | 2 -> 0 | 36,855 -> 36,121 |
| Normal 3 standard | 0 -> 26 (10) | 0 -> 3 | 0 | 1 -> 4 | 1 -> 2 | 22,702 -> 22,557 |
| Normal 3 large | 0 -> 45 (12) | 0 -> 4 | 0 | 6 -> 2 | 2 -> 1 | 26,717 -> 27,075 |
| Normal 4 standard | 0 -> 76 (12) | 0 -> 2 | 0 | 6 -> 12 | 0 -> 0 | 29,464 -> 28,666 |
| Normal 4 large | 0 -> 67 (12) | 0 -> 8 | 0 | 9 -> 1 | 1 -> 1 | 31,092 -> 29,989 |
| Hard 3 standard | 0 -> 19 (8) | 0 -> 2 | 0 | 0 -> 0 | 4 -> 3 | 20,121 -> 19,828 |
| Hard 3 large | 0 -> 26 (8) | 0 -> 1 | 0 | 0 -> 0 | 1 -> 1 | 25,633 -> 25,338 |
| Hard 4 standard | 0 -> 26 (11) | 0 -> 1 | 0 | 0 -> 0 | 0 -> 0 | 25,612 -> 25,696 |
| Hard 4 large | 0 -> 35 (11) | 0 -> 2 | 0 | 23 -> 25 | 2 -> 2 | 28,746 -> 27,817 |

Totals: C-C units 0 -> 401 in 119 of 144 games (by commodity: steel 324, lumber 65, coal 9, iron ore 2, timber 1;
Easy 81, Normal 214, Hard 106); computers' no-pay 46 -> 44 (Easy 1 -> 0, Normal 22 -> 19, Hard 23 -> 25); person wins
15 -> 13; lowest computer treasury on any turn never below 0 (before 0, after 3); no computer worker starved or fell sick
in either run. With FR-1035 off the D2 sweep is identical (the food-rail floor never acted here, T-044).

### Measured and not kept (T-042)

| Variant (48 games a level) | C-C units E / N / H | computers' score E / N / H | no-pay E / N / H |
|---|---|---|---|
| before D2 | 0 / 0 / 0 | 120,237 / 109,975 / 100,112 | 1 / 22 / 23 |
| **D2 (kept)** | 81 / 214 / 106 | 120,838 / 108,287 / 98,679 | 0 / 19 / 25 |
| no steel offered | 23 / 47 / 33 | 119,694 / 110,575 / 100,153 | 1 / 22 / 18 |
| next turn's mill output counted before surplus | 6 / 69 / 4 | 118,105 / 110,647 / 99,521 | 0 / 37 / 18 |

Kept: the most trade, no floor lost; score totals move 1 to 2% under any of these small changes.

## Two-power Random maps (FR-597, 72 pinned games)

Only the scripted and diplomat persons' rows moved (27 rows, mostly the computer's submitted Orders: it now answers the
person's bids). Units sold between the two powers: standard scripted 0 -> 3, every other group 0; no-pay (every
nation's) 19 -> 16 (standard scripted 3: 3 -> 0); town deliveries 277 -> 273; submitted 38,597 -> 38,737. No refusal,
violation or idle no-pay. Per-row list at the top of `tests/engine/sim/randomMaps.test.ts`.

## Power Plant (T-012)

Continent, 24 diplomat games a level, computers at turn 40: Oil Drilling owned 0 of 72 (0 with the research rules), plants
0, Fuel held 0. So FR-1033 and FR-1034 move no sim; the unit tests carry them.

## The food rail (T-002's follow-up)

The Steel case (turn 6, 3 Grain): was a Steel bid leaving $3,502 against a $3,500 reserve, no rail, 5 fed and 2
starved; now no Steel bid, the rail built, 7 fed. The delayed variant (7 Grain): was 6 fed on turn 6 and 3 fed, 4
starved on turn 7; now 7 fed on both turns. With the rail's price added to FR-539's standing bid as well, FR-539's
Board row fell 18 -> 17 of 24 and the continent's pins moved (Easy, Normal and FR-928 records, FR-546 20 -> 21); with
the standing bid on its own floor nothing on the continent moves. FR-545, FR-125 and the FR-260 digests hold.

## Pins re-recorded

- `tests/engine/mealReservationCascade.test.ts`: the Steel-bid pins become regressions (the computer plays the control);
  the old values are quoted and a knob-off test reproduces them. Intended (T-002's follow-up).
- `tests/engine/sim/difficultyLevels.test.ts`: Hard's mean computer score 893 -> 894 (intended: computer trade).
- `tests/engine/sim/randomMapsBaseline.json` and the FR-628 totals in `randomMaps.test.ts`: 27 rows, submitted, one
  no-pay and one town-delivery row (intended: the computer answers the person's bids).
- `tests/engine/scriptedTrade.test.ts`: the caps carry `supply` and `wanted` (empty there).
- `tests/engine/computerSettings.test.ts`: the new knobs in each row.

## Review fixes (2026-12-09)

Size: S (one fix round on the review of D2; findings 1 to 7). Each finding has a test in
`tests/engine/computerEconomy.test.ts`, red first: `Tests 5 failed | 13 passed (18)` (the furniture lumber offered: 2,
expected 0; coal offered 3 with a 2 iron-ore bid, at most 2 expected; a sold offer counted as supply `{ coal: 5 }`; the
shared caps not frozen; half a pair at $4,400). The rewritten pairing tests were green before the fix by design and were
checked against a mutant (the pairing term removed from `offerSurplus`): the 4 + 4 test fails, `expected 2 to be +0`.

| # | Finding | Fix | Test |
|---|---|---|---|
| 1 | The surplus offer sold lumber and steel the plan keeps | lumber and steel offers capped by `stockAfterCommitments` (the hull, the war fleet's next Frigate, the migrant's furniture, the garrison's armaments) and lumber also by next turn's furniture (2 a furniture factory point, as `planRun` keeps it) | FR-1031 furniture factory of 6: no lumber offered (was 2) |
| 2 | Coal or iron ore offered while bidding for the other | for coal and iron ore the steel mill keeps `min(capacity, next[other] + this turn's bid for other)` | FR-1031 4 coal, mill of 4, a 2 iron-ore bid: at most 2 coal offered (was 3) |
| 3 | FR-1032 read rivals' offers as placed | `supply` sums `unsoldOffersOf` (FR-747), what is still buyable (FR-748) | FR-1032 a sold offer is no supply; 2 unsold of 5 give 2 |
| 4 | The paired-lumber test was vacuous (a pair bid skipped the offer) | the test prices the pair at PAIR_VALUE and makes the steel this turn, so the offer reaches the pairing rule; counterpart 6 lumber, 4 steel: offered, at most 2 | both FR-1031 pairing tests |
| 5 | Half a pair after the world pair loop | the bids' floor computed once (`bidFloor`) and used by the loop's guard on a level with `trade.keepFoodRail`; `BEFORE_TUNING` keeps the old guard (its research saving can still split a pair: BACKLOG T-045) | FR-1035 no half pair at any treasury from $4,000 to $6,000 (was 1 lumber, 0 steel at $4,400) |
| 6 | `NONE` caps a shared mutable object | frozen to the leaves | FR-1032 the world market's caps are frozen |
| 7 | `foodRailCost` ran `unjoinedDepots` twice | one pass (`depotSections`, shared with `nextRailSections`) | FR-1035's cascade tests unchanged |

### Per level (the app's game, 24 diplomat seeds)

| Run | Easy | Normal | Hard | unsound E / N / H |
|---|---|---|---|---|
| D2 | 20 | 13 | 5 | 0 / 0 / 0 |
| **review fixes** | **20** | **13** | **5** | 0 / 0 / 0 |

Only Hard's mean computer score against the diplomat moved: 894 -> 893 (its value before D2); the same winning seeds, idle
games, FR-928 and FR-1023 rows.

### Random maps, 3 or 4 Great Powers (the same sweep as above, 144 games), D2 -> review fixes

The D2 column was re-run from `42e405d`'s planner and equals the table above exactly.

| Level, powers, size | C-C units (games) | C->P | refused | no-pay | person wins | computers' score |
|---|---|---|---|---|---|---|
| Easy 3 standard | 12 (6) -> 6 (6) | 4 -> 0 | 0 | 0 -> 0 | 2 -> 1 | 23,912 -> 23,944 |
| Easy 3 large | 19 (9) -> 14 (5) | 2 -> 0 | 0 | 0 -> 0 | 1 -> 1 | 28,650 -> 28,520 |
| Easy 4 standard | 25 (10) -> 24 (10) | 1 -> 1 | 0 | 0 -> 0 | 0 -> 0 | 32,155 -> 32,087 |
| Easy 4 large | 25 (10) -> 17 (10) | 0 -> 0 | 0 | 0 -> 0 | 0 -> 0 | 36,121 -> 36,493 |
| Normal 3 standard | 26 (10) -> 24 (10) | 3 -> 0 | 0 | 4 -> 4 | 2 -> 2 | 22,557 -> 22,216 |
| Normal 3 large | 45 (12) -> 35 (12) | 4 -> 2 | 0 | 2 -> 2 | 1 -> 1 | 27,075 -> 27,116 |
| Normal 4 standard | 76 (12) -> 73 (12) | 2 -> 1 | 0 | 12 -> 11 | 0 -> 0 | 28,666 -> 28,013 |
| Normal 4 large | 67 (12) -> 59 (12) | 8 -> 9 | 0 | 1 -> 6 | 1 -> 0 | 29,989 -> 30,566 |
| Hard 3 standard | 19 (8) -> 8 (6) | 2 -> 0 | 0 | 0 -> 0 | 3 -> 4 | 19,828 -> 20,055 |
| Hard 3 large | 26 (8) -> 5 (3) | 1 -> 0 | 0 | 0 -> 0 | 1 -> 1 | 25,338 -> 25,633 |
| Hard 4 standard | 26 (11) -> 23 (9) | 1 -> 1 | 0 | 0 -> 0 | 0 -> 0 | 25,696 -> 26,296 |
| Hard 4 large | 35 (11) -> 26 (8) | 2 -> 1 | 0 | 25 -> 23 | 2 -> 2 | 27,817 -> 28,933 |

Totals: C-C units 401 -> 314 in 119 -> 103 of 144 games (Easy 81 -> 61, Normal 214 -> 191, Hard 106 -> 62; by commodity
steel 324 -> 304, lumber 65 -> 0, coal 9 -> 8, iron ore 2 -> 2, timber 1 -> 0); C->P 30 -> 15; computers' no-pay 44 -> 46
(Easy 0 -> 0, Normal 19 -> 23, Hard 25 -> 23); person wins 13 -> 12; computers' score per level Easy 120,838 -> 121,044,
Normal 108,287 -> 107,911, Hard 98,679 -> 100,917 (before D2: 120,237 / 109,975 / 100,112); lowest computer treasury 3
(unchanged); no order refused; no computer worker starved or fell sick. No lumber is sold any more: next turn's furniture
keeps it (finding 1). Logged on T-042.

### Pins re-recorded (intended: the offers keep the plan's reserves)

- `tests/engine/sim/difficultyLevels.test.ts`: Hard's mean computer score 894 -> 893.
- `tests/engine/sim/randomMapsBaseline.json`: large diplomat 8 submitted 579 -> 578; FR-628's total 38,737 -> 38,736
  (comments in `randomMaps.test.ts`). No other row moved.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1031 to FR-1034 red first | `npx vitest run tests/engine/computerEconomy.test.ts` (before the implementation) | `Tests 8 failed \| 4 passed (12)` |
| FR-1031 to FR-1034 covered | `npx vitest run tests/engine/computerEconomy.test.ts` | `Tests 12 passed (12)` |
| FR-1035 regressions | `npx vitest run tests/engine/mealReservationCascade.test.ts` | `Tests 15 passed (15)`; the old pins failed once the fix was in (`Tests 4 failed \| 22 passed (26)`, run with `computerEconomy.test.ts`), and the knob-off test reproduces the old cost |
| Levels unchanged (20 / 13 / 5) | `npx vitest run tests/engine/sim/difficultyLevels.test.ts` | `Tests 9 passed (9)` |
| M13 floors (FR-539 back at 18 of 24) | `npx vitest run tests/engine/sim/m13Acceptance.test.ts tests/engine/sim/difficultyLevels.test.ts` | `Tests 1 failed \| 50 passed (51)` (only the Hard mean-score pin, re-recorded), then green in the full run |
| FR-597 re-recorded | `npx vitest run tests/engine/sim/randomMaps.test.ts` | `Tests 73 passed (73)` |
| Gate | `npx tsc --noEmit`; `npm run lint`; `timeout 1500 npm test` | exit 0; 0 problems; `Test Files 287 passed (287)`, `Tests 5664 passed (5664)` |
| Review fixes red first | `npx vitest run tests/engine/computerEconomy.test.ts` (before the fixes) | `Tests 5 failed \| 13 passed (18)` |
| Review fixes covered | `npx vitest run tests/engine/computerEconomy.test.ts` | `Tests 18 passed (18)` |
| Review fixes: levels and pins | first full `timeout 1500 npm test` after the fixes | `Tests 2 failed \| 5668 passed (5670)` (Hard 894 -> 893, large diplomat 8 579 -> 578; both re-recorded) |
| Review fixes: gate | `npx tsc --noEmit`; `npm run lint`; `timeout 1500 npm test` | exit 0; 0 problems; `Test Files 287 passed (287)`, `Tests 5670 passed (5670)` |

### Integration gate (branch claude/project-thread-2v2yv6 at main 230f7f9 + D2 c00ef5c)

| Check | Result |
|---|---|
| `npm test` (wt-d2, after review fixes) | Test Files 287 passed (287), Tests 5670 passed (5670) |
| `npx tsc --noEmit`, `npm run lint` | exit 0, 0 problems |
| `npm run build` | exit 0 |
| Playwright (local browser recipe, 2 workers) | 229 passed, 1 failed: FR-268 news list bottom 605 vs 604.5 (half-pixel layout under load); alone `--repeat-each=3`: 6 passed |
| `npm run test:perf` | Test Files 4 passed (4), Tests 4 passed (4) |
