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
