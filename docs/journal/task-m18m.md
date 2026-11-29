# M18m — the computer's protein reservation (FR-652)

Size S. Branch `claude/m18m-protein`, base main `0751455`. Owner decisions: 2026-11-27 "Yes, lower to 14" (FR-545
floor 15 -> 14 of 24 when the reservation ships) and 2026-11-28 "Yes, start it" (start it now, ahead of the earlier
"last item" order; the end game, Council votes, stays last).

## Plan-lite

- Change: `planFreight` (`src/app/engine/ai/economy.ts`) reserves freight cars for a worker meal slot before the other
  wants, only when the normal shipment, the confirmed Canned Food run, the stock and the cans leave the slot unfed.
  Ported from the Task 60 prototype (`.gate/claude/m18m/reservation.patch`, on `8b0766c`) onto the per-offer town cars.
- Consumer: both computer freight plans (`planTransport`, `planFinalTransport`), so every scripted nation's
  `setTransportAllocations` Order. Human Orders are unchanged.
- Test rows: FR-628/FR-652 -> the two held `townFreight` tests run (the protein car feeds four workers; one Livestock and
  one Fish before a Grain buffer). FR-652 -> three review tests: a confirmed run's cans are counted, a run that takes the
  meal's own food reserves, and a normal shipment that already covers keeps `priorityPlan`'s Order. FR-545 -> floor 14
  in `m14Acceptance.test.ts`. FR-260 and FR-247 -> re-recorded pins, each with its cause, in FR-652.
- Verify: `npx vitest run tests/engine/townFreight.test.ts tests/engine/sim/m14Acceptance.test.ts`, then the full gate.
- Objection: FR-545 now has no margin (measured 14, floor 14). The next change that costs one peaceful win fails
  `m14Acceptance`, and the fix must then be at its cause, not a lower floor.

## Commits

| Commit | Kind | Content |
|---|---|---|
| `5fc5228` | feat | the reservation (`economy.ts` only) |
| `c1b2618` | test | the two tests un-skipped, FR-545 floor 14, FR-260/FR-247 pins re-recorded |
| `e75259f` | docs | FR-652 and FR-545 rows |
| `f27469b` | fix | review fixes: comments only (FR-652 cited; only the final plan sees a run; the exact-amount cost) |
| `b98b899` | test | review fixes: three FR-652 tests, a stale count in the `m14Acceptance` comment |
| `2e6b187` | docs | review fixes: FR-652 gate, FR-545 margin, guard tables, ARCHITECTURE, journal, roadmap |
| `c4026e8` | test | Codex task 69: `mealReservationBlockade.test.ts` (blockade lifts, arrives, holds, stays away; edited-save farm job) |
| `4ae6e6a` | fix | Codex task 69: `guardMeal` (the plan feeds the workers whatever food arrives) and `ownWork` in the final forecast |
| this commit | docs | Codex task 69: FR-652, FR-247 and FR-260 rows, ARCHITECTURE, journal |

## Reviews (spec and adversarial, Sonnet; no blocker)

| Finding | Outcome |
|---|---|
| Gate evidence incomplete for a production change (both reviews) | Fixed: full gate below, recorded in FR-652 |
| "Confirmed food production" clause untested (spec 2, adversarial 3) | Fixed: three tests; each of five mutants of the clause fails one of them (table below) |
| Guard tables in `m18j-developer.md` and `m18h-towns.md` still say 15/24 (spec 3, adversarial 5) | Fixed: both rows now point to FR-652 (floor 14, measured 14, no margin); FR-545 states the zero margin |
| Journal and roadmap stale (spec 4, adversarial 2) | Fixed: "Resuming here", this file, `roadmap.json` (M18 status, Q142 ruling, baseline text) |
| Comment does not cite FR-652 (spec 5) | Fixed |
| "This turn's confirmed run" misleads for the first plan (spec 6, adversarial 3) | Fixed in the comment. The scenario "first plan reserves, final plan does not" cannot happen in scripted play: `planRun` cans only while every slot stays covered, so both plans read a covered meal |
| Exact amounts for reserved food block a forecast miss's extra (adversarial 4) | Documented in `schedule`'s comment and FR-652; no behaviour change (a commodity has one place in the plan, so the extra cannot sit at the want's own position) |
| Stale text: `m14Acceptance` comment, FR-652 "commit before", ARCHITECTURE (spec 7) | Fixed |

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| New FR-652 tests pass | `npx vitest run tests/engine/townFreight.test.ts` | `Tests 20 passed (20)` |
| Mutant: run ignored (`run` = undefined) | same, on a scratch edit of `economy.ts`, reverted | `Tests 2 failed \| 17 passed (19)` (both run tests) |
| Mutant: the run's cans not counted | same | `Tests 1 failed \| 18 passed (19)` (cans test) |
| Mutant: the run's cans counted twice | same | `Tests 1 failed \| 18 passed (19)` (takes-the-meal test) |
| Mutant: stock read before the run's inputs | same | `Tests 1 failed \| 18 passed (19)` (takes-the-meal test) |
| Mutant: reserve even when the normal shipment covers | same | `Tests 1 failed \| 19 passed (20)` (keeps-the-Order test); before the new test `townFreight` and `scriptedTrade` passed it, `Tests 63 passed (63)` |
| Functional suite | `npm test` | `Test Files 198 passed (198)`, `Tests 3832 passed (3832)`, exit 0; FR-545 suite `m14Acceptance.test.ts (6 tests)` passed |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, `1 problem (0 errors, 1 warning)` (the existing unused `capital` in `logisticsSystem.test.ts`) |
| Build | `NEXT_DIST_DIR=.next-gate npm run build` (own folder, so the running dev server's `.next` is untouched; the build's `tsconfig.json` edit reverted, the folder removed) | `✓ Compiled successfully`, `✓ Generating static pages (4/4)`, exit 0 |
| Browser suite | `PORT=3123 npx playwright test --workers=1 --reporter=line` | `194 passed (16.6m)`, exit 0 |
| Wall-clock limits, run alone | `npm run test:perf` | `Tests 3 passed (3)`, exit 0; FR-497 `computerOrders p95 21.5 ms and max 111.6 ms over 3230 turns of 84 games (p95 required <= 100 ms)`; FR-481 idle seed 1 p95 40.8 ms |
| Roadmap data | `node .gate/m12/L4-check-roadmap.cjs` | `PASS` |

Logs: `.gate/claude/m18m/` (untracked): `npm-test.log`, `tsc.log`, `lint.log`, `build.log`, `e2e.log`, `perf.log`,
`roadmap-check.log`, and `mutants/` (`mutant1.log` to `mutant4.log`; `mutant5.log` before the new test, `mutant5c.log`
after it).

## Codex task 69 (review of `0751455`..`2e6b187`: one blocker, two should-fix)

Report: `.gate/codex/69/report.md`. Fixes by Opus 5.5, xhigh, plan-only; the full design and its limits are in FR-652.

| Finding | Outcome |
|---|---|
| 1 Blocker: exact food targets let the mill's Cotton take the car of a worker when a rival's blockade lifts (Grain 4 -> 7) or arrives (the forecast Fish lost) | Fixed in `4ae6e6a` (`guardMeal`): a food that ships its whole forecast may ship one more unit per unfed slot; when only food ships, the left-over food ships last up to all food shipped. On the forecast supply the Order is unchanged. Residual: with a mill or town shipping, a missing food's car still goes to it (as before) |
| 2 Should-fix: a rival's due farm job in an edited save changes the computer's final freight | Fixed in `4ae6e6a`: the final forecast reads `ownWork(view, nationId)`, like the human forecast |
| 3 Should-fix: FR-247 and FR-260 rows lack the FR-652 transitions | Fixed in this commit: both rows carry the moved values and causes |

Rejected designs, measured in a scratch check (`zzScratchGuard.test.ts`, `zzScratchGuard2.test.ts` in the session scratchpad, not committed): Grain raised only to its slot deficit (the review's counter-case); every food exact with one food last (worse than `2e6b187` in 1,006 lifted-blockade draws); a zero-forecast food last when a mill ships (no gain). Chosen design over 38,568 changed supplies: fewer fed than the base in 683 (`2e6b187` 2,257), never worse than `2e6b187`, better in 3,036; 0 changed Orders on the forecast supply in 9,642 cases.

| Claim | Command | Result (quoted) |
|---|---|---|
| Freight and the new regressions | `npx vitest run tests/engine/townFreight.test.ts tests/engine/mealReservationBlockade.test.ts` | `Tests 29 passed (29)` |
| FR-545 | `npx vitest run tests/engine/sim/m14Acceptance.test.ts` | `Tests 6 passed (6)`; full run: `Testland wins by Council by turn 40 in 14/24 games`, 12 with a paid grant, 0 before the last meeting |
| Functional suite, no pin moved | `npm test` | `Test Files 199 passed (199)`, `Tests 3841 passed (3841)`, exit 0 |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, `1 problem (0 errors, 1 warning)` (the existing one) |
| Build | `NEXT_DIST_DIR=.next-gate npm run build` (its `tsconfig.json` edit reverted, folder removed) | `✓ Compiled successfully`, `✓ Generating static pages (4/4)`, exit 0 |
| Browser suite | `PORT=3123 npx playwright test --workers=1 --reporter=line` | `194 passed (30.7m)`, exit 0 |
| Wall-clock limits, run alone | `npm run test:perf` | `Tests 3 passed (3)`, exit 0; FR-497 `computerOrders p95 26.3 ms and max 51.3 ms over 3230 turns of 84 games (p95 required <= 100 ms)`; FR-481 idle seed 1 p95 48.8 ms |

Logs: `.gate/m18m-fix/` (untracked): `freight.txt`, `m14.txt`, `npm-test.txt`, `tsc.txt`, `lint.txt`, `build.txt`, `e2e.txt`, `perf.txt`.

## Adversarial verify of the Codex task 69 fixes (review of `4ae6e6a`: one blocker, three should-fix, one nit, one note)

Opus 5.5, xhigh, alone (no subagent, no advisor). Tests `bcfe299` and `a9e4499`, fix `8f84ba9`. The full design, the
measured rates and the known cost are in FR-652.

| Finding | Outcome |
|---|---|
| 1 Blocker: a worker starves whom the base fed when a food the forecast ships does not arrive (the rival's Frigate closing the open port, Grain 7 -> 4 and Fish 5 -> 1; two cars, Grain 2 -> 0) | Confirmed: on `4ae6e6a` 13 fed and 1 starved of 14 (base 14 fed); 9 fed and 1 starved of 10 (base 10). No plan can prevent it (logistics serves each commodity once, in plan order). Fixed in `8f84ba9`: the computer's reserving Order carries `mealFloor`; logistics tops the raw food up to it before the first set amount that is not raw food and fills a car still free at the end with raw food left. Now 14 of 14 and 10 of 10 fed |
| 2 Should-fix: the test header and the Known cost claim more than holds | Fixed: the header of `mealReservationBlockade.test.ts` states the requirement its tests assert (`bcfe299`); FR-652's Known cost is replaced with the measured one |
| 3 Should-fix: more sick workers than `2e6b187` on a rise (five cars, eight workers, Grain 2 -> 3: 7 fed and 1 sick) | Confirmed and fixed: the wants keep `schedule`'s order after the reserved foods; 8 fed |
| 4 Should-fix: no test of the port closing or of a food-only plan with two foods left | Fixed in `bcfe299`: both End Turn cases, the two-car and five-car cases and a 22-case grid of single and combined changes; `mealFloor.test.ts` (`a9e4499`) covers logistics, the Order and the forecasts |
| 5 Nit: `ownWork` also drops the computer's own survey from its final forecast | Correct under FR-497; now said in the `finalFreight` comment, ARCHITECTURE and FR-652 |
| 6 Note: `planFinalTransport` runs before the computer's own war moves and peace orders | Not caused by this change; recorded in FR-652 as a known trigger that the floor covers like a rival's order |

Objection: the fix adds an Order field (the verifier's option (a)), chosen without the owner under the running-alone
default. It is an exception to FR-389's "a set amount is exact", limited to Orders that carry a floor; every human Order
and every recorded Order ships as before, so replays need no revision guard. The alternative, a plan-only cap, cannot
remove the starvation (shown on the two-car case). Rejected after measuring: a cap on the slots the cans leave shared by
every food, per-food caps alone, caps at the want, and the floor without the end fill.

Scratch differential (not committed; `zzVerifyScratch.test.ts` and copies of the base, `2e6b187` and `4ae6e6a`
planners, kept in the session scratchpad; run again on `a9e4499` with the same result): 15,000 random starts, 1,165
reserving, 9,320 changed supplies.

| Measure (of 9,320 changes) | `a9e4499` | `4ae6e6a` | `2e6b187` |
|---|---|---|---|
| Forecast supply: Order ships other than the forecast shipment | 0 | – | – |
| Starves more workers than the base `0751455` | 0 | 92 | 687 |
| Feeds fewer their preferred food than the base | 34 (19 rises, 8 falls, 7 mixed) | 60 | 222 |
| `a9e4499` feeds fewer / more than this planner | – | 75 / 112 | 79 / 317 |
| `a9e4499` starves more than this planner | – | 0 | 0 |

| Claim | Command | Result (quoted) |
|---|---|---|
| New tests red before the fix | `npx vitest run tests/engine/mealReservationBlockade.test.ts tests/engine/mealFloor.test.ts` on `bcfe299`'s code | `Tests 14 failed \| 34 passed (48)`; the port closing `expected { fed: 13, sick: +0, starved: 1 } to deeply equal { fed: 14, sick: +0, starved: +0 }` |
| Freight tests green | `npx vitest run tests/engine/mealReservationBlockade.test.ts tests/engine/mealFloor.test.ts tests/engine/townFreight.test.ts tests/engine/freightForecast.test.ts tests/engine/townFreightPlanning.test.ts` | `Test Files 5 passed (5)`, `Tests 79 passed (79)` |
| Pin moved, before the re-record | `npm test` | `Test Files 1 failed \| 198 passed (199)`, `Tests 1 failed \| 3866 passed (3867)`: the FR-260 Order digests of seeds 2 and 4 |
| The move is the floor field only | Orders of seeds 1 to 4 dumped on `bcfe299` and on the fix, `diff` | 2 of 2,230 lines differ: turn 20 of seeds 2 and 4 gains `"mealFloor":3`, allocations equal |
| FR-260 re-recorded | `npx vitest run tests/engine/continentScore.test.ts` | `Tests 30 passed (30)` |
| FR-545 | `npx vitest run tests/engine/sim/m14Acceptance.test.ts --reporter=verbose` | `Tests 6 passed (6)`; `Testland wins by Council by turn 40 in 14/24 games`, 12 with a paid grant, 0 before the last meeting |
| Functional suite | `npm test` | `Test Files 200 passed (200)`, `Tests 3880 passed (3880)`, exit 0 |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, `1 problem (0 errors, 1 warning)` (the existing one) |
| Build | `NEXT_DIST_DIR=.next-gate npm run build` (its `tsconfig.json` edit reverted, folder removed) | `✓ Compiled successfully`, `✓ Generating static pages (4/4)`, exit 0 |
| Browser suite | `PORT=3123 npx playwright test --workers=1 --reporter=line` | `194 passed (19.5m)`, exit 0 |
| Wall-clock limits, run alone | `npm run test:perf` | `Tests 3 passed (3)`, exit 0; FR-497 `computerOrders p95 24.1 ms and max 45.1 ms over 3230 turns of 84 games (p95 required <= 100 ms)`; FR-481 idle seed 1 p95 46.1 ms |

Logs: `.gate/m18m-verify/` (untracked): `red-on-bcfe299.log`, `green-affected.log`, `npm-test-1.log`,
`continentScore.log`, `m14-verbose.log`, `npm-test-2.log`, `tsc.log`, `lint.log`, `build.log`, `e2e.log`, `perf.log`.

## Codex task 70 (re-check of `26e91ea` after the main merge: one blocker)

Report: `.gate/codex/70/report.md`. Tests `e38f3e2` (Sonnet 5.5) and `15a28ba`, fix `0effdd8`, re-record `22c5177`,
Opus 5.5 xhigh, alone (no subagent, no advisor). The full design and the measured rates are in FR-652.

| Finding | Outcome |
|---|---|
| Blocker: two towns' Lumber takes the cars a lost Timber frees, and a worker starves whom the base fed (continent seed 1, a rival's Frigate closing the port: 3 fed, 1 starved; base 3 fed, 1 sick) | Confirmed: the reserving Order dropped `priorityPlan`'s `lumber: 1` (its last forecast car went to the reserved Fish), so the Lumber turned automatic and loaded before the end fill of food while the floor of 1 was met. Fixed in `0effdd8`, plan only: the reserving Order also sets every commodity `priorityPlan`'s Order sets, at its amount, after its own entries. Now 0 starved in both cases |
| Comparison left the towns' offers out | Fixed by the test author in `e38f3e2` (`tests/engine/mealSettle.ts` passes the offers in province order) |

Plan-lite. The change: `guardMeal` appends `priorityPlan`'s limits that the reserving Order lacks. Consumer: the
computer's two freight Orders (`planTransport`, `planFinalTransport`). Tests: FR-652 → the smallest case's Order keeps
Lumber 1 and ships one Fish and two Timber on the forecast; FR-652 → in all 800 grid seeds the computer's Order sets
every commodity `priorityPlan`'s Order sets and none but raw food higher; FR-652 → the floor, unmet, comes before each
kind of non-food car (4 cases). Verify: the commands below. Objection: the base's limit for a good the reserving
schedule no longer ships is a number the forecast never uses; if a later change lets the forecast reach those entries
with a car free, the forecast shipment would change. The differential shows 0 such cases, and the FR-260 digests would
show one.

Design. Logistics is unchanged: while unmet, the floor already came first against every non-food use of a car (a
mill's set amount, an automatic raw commodity, a town good set or automatic); `mealFloor.test.ts` now pins all four.
The gap was that the floor was met while the base would have sent more food: a car freed by a missing mill input went,
in the base, to the set Lumber 1 and then to automatic Fish, and in the reserving Order to an unlimited automatic
Lumber first. With every base limit kept, the reserving Order's non-food entries are each at most the base's, and its
automatic goods are the base's, in the same order.

Rejected, measured on the scratch differential (8,000 random two-town scenarios, 1,687 reserving):

| Alternative | Why not |
|---|---|
| Ship raw food left before every automatic when an Order has a floor | changes the forecast shipment in 49 of 1,687 reserving Orders (seed 52: a second Fish beyond the meal slots in place of Wool) |
| Load automatic town goods after the end fill of food | forecast unchanged in 1,687 of 1,687, but at the settlement it puts the towns behind automatic tile freight, against FR-628; not needed once the limit stays |
| A limit of 0 for the displaced good | no car for it even when cars stay free after the food, where the base ships it |
| Carry only the town goods displaced entirely (Codex's wording) | the same Orders today: every want stays in the reserving Order, so only a town good that the reserving schedule ships none of can be missing (measured: only Fabric, Lumber and Furniture were added). The general rule is shorter and also covers a future base entry |

Scratch differential (not committed; `zzDiffShared.ts`, `zzDiffHead*.test.ts` with `vi.mock` of the planner to a copy
of `e38f3e2`'s, `zzDiffFix*.test.ts`, `compare.cjs`, `variants.cjs`, kept in the session scratchpad `m18m-t70/`):

| Measure (8,000 scenarios) | fix `0effdd8` | `e38f3e2` |
|---|---|---|
| Reserving Orders | 1,687 | 1,687 |
| Scenarios whose Orders change against `e38f3e2` | 736, each only by town limits added at the end (Fabric, Lumber, Furniture) | – |
| Forecast shipment differs from `e38f3e2`'s | 0 | – |
| Orders without a floor equal to `priorityPlan`'s | 6,313 of 6,313 | 6,313 of 6,313 |
| Starves more workers than the base `priorityPlan` | 0 | 14 |
| Starves more / fewer than `e38f3e2` | 0 / 17 | – |
| Feeds fewer their preferred food than the base | 2 (sick, none starves) | 2 |

| Claim | Command | Result (quoted) |
|---|---|---|
| New tests red on the planner of `e38f3e2` | `npx vitest run tests/engine/mealReservationTowns.test.ts tests/engine/mealFloor.test.ts` with `e38f3e2`'s `economy.ts` | `Tests 17 failed \| 810 passed (827)`; the grid check `expected [ …(247) ] to deeply equal []`; the four floor cases pass (the floor already won) |
| Freight tests green | `npx vitest run` on `mealReservationTowns`, `mealFloor`, `townFreight`, `mealReservationBlockade`, `freightForecast`, `townFreightPlanning` | before the re-record `Tests 1 failed \| 892 passed (893)` (the pin below); after it `townFreight.test.ts` `Tests 20 passed (20)` |
| Pin moved | `npx vitest run tests/engine/townFreight.test.ts` before `22c5177` | `expected { grain: 1, fish: 1, fruit: 2, …(2) } to not have property "fabric"`; re-recorded to `fabric: 1` as the last entry, no Fabric shipped |
| FR-545 | `npx vitest run tests/engine/sim/m14Acceptance.test.ts --reporter=verbose` | `Tests 6 passed (6)`; `Testland wins by Council by turn 40 in 14/24 games`, 12 with a paid grant, 0 before the last meeting |
| Functional suite | `npm test` | `Test Files 206 passed (206)`, `Tests 4719 passed (4719)`, exit 0 |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, `1 problem (0 errors, 1 warning)` (the existing one) |
| Build | `NEXT_DIST_DIR=.next-gate npm run build` (its `tsconfig.json` edit reverted, folder removed) | `✓ Compiled successfully`, `✓ Generating static pages (5/5)`, exit 0 |
| Browser suite | `PORT=3123 npx playwright test --workers=1 --reporter=line` | `199 passed (19.4m)`, exit 0 |
| Wall-clock limits, run alone | `npm run test:perf` | `Tests 3 passed (3)`, exit 0; FR-497 `computerOrders p95 13.5 ms and max 48.3 ms over 3230 turns of 84 games (p95 required <= 100 ms)`; FR-481 idle seed 1 p95 22.1 ms. A first run straight after the browser suite also passed, slower on a busy machine (FR-497 p95 43.6 ms, FR-481 p95 138.6 ms; FR-481 has no p95 limit, only 15 s per game and 5 s per turn) |

Logs: `.gate/m18m-t70/` (untracked).

## Codex task 71 (re-check of `ab5fe3d`: two blockers, one should-fix)

Size S. Report: `.gate/codex/71/report.md`. Owner decision 2026-11-29, "Fix migrant, accept rest". Tests `94e8db0`
(Sonnet 5.5), fix `7dcde58` (Opus 5.5 xhigh, alone: no subagent, no advisor). The full record is in FR-652.

| Finding | Outcome |
|---|---|
| Blocker: a rival Frigate changes which food arrives, and the last car goes to Timber (continent seed 1: 1 starved, base 0; four-worker fixture: 1 starved, base 0) | Accepted by the owner as a known cost, not fixed (no new Order field, no new rule). FR-652's bar is now "far fewer deaths overall; rare constructed cases recorded". Pinned exactly in `tests/engine/mealReservationKnownCost.test.ts` (4 tests). Rate: 0 in 86,088 random End Turns and 0 in Codex's random search; found only by construction |
| Blocker: a migrant spends the can an existing worker needs (3 fed, 1 starved; base 4 fed, no migrant) | Fixed in `7dcde58`: a migrant only when the can is spare under both the Order in force and `priorityPlan`'s first freight plan |
| Should fix: `tests/engine/mealSettle.ts` kept the PR's migrant on both sides and forecast from the turn's start | Fixed by the test author in `94e8db0` (`viewAtFinalFreight`, `settleEndToEnd`); no grid, blockade or town-freight case changed, so no new known cost |

Plan-lite. The change: `planTransport` returns `priorityPlan`'s allocations when the reservation changed the Order;
`migrantLeavesTheMeal` also projects the meal under that plan (no meal floor) and needs the can spare under both.
Consumer: the computer's `recruitWorkers` (`planMigrant`, `planOptionalMigrant`). Tests: FR-652, FR-485 → in both
Frigate missions the four workers are fed and no migrant is recruited, as at base (`mealReservationMigrant.test.ts`,
5 tests). Verify: the commands below. Objection: the computer now refuses a migrant whom the reservation's own
projection could feed when the base's projection could not, so it may recruit fewer migrants than `ab5fe3d` did; no
pin moved, FR-545 still 14/24.

| Claim | Command | Result (quoted) |
|---|---|---|
| Migrant regression red before the fix | `npx vitest run tests/engine/mealReservationMigrant.test.ts` on `94e8db0` | `Tests 3 failed \| 2 passed (5)` |
| Migrant regression green | same, on `7dcde58` | `Tests 5 passed (5)` |
| Meal and freight tests | `npx vitest run` on the eight `meal*` and `townFreight*` files | `Test Files 8 passed (8)`, `Tests 897 passed (897)` |
| FR-545 | `npx vitest run tests/engine/sim/m14Acceptance.test.ts --reporter=verbose` | `Tests 6 passed (6)`; `Testland wins by Council by turn 40 in 14/24 games`, 12 with a paid grant, 0 before the last meeting |
| Functional suite | `npm test` | `Test Files 209 passed (209)`, `Tests 4730 passed (4730)`, exit 0 |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, `1 problem (0 errors, 1 warning)` (the existing one) |
| Build | `NEXT_DIST_DIR=.next-gate npm run build` (its `tsconfig.json` edit reverted, folder removed) | `✓ Compiled successfully`, `✓ Generating static pages (5/5)`, exit 0 |
| Browser suite | `PORT=3123 npx playwright test --workers=1 --reporter=line` | `199 passed (15.2m)`, exit 0. A first run, on a busy machine, took 39.6m: `2 failed`, `197 passed`, both `Test timeout of 30000ms exceeded` (`e2e/m14-endgame.spec.ts:24`, `e2e/m17-sea-war.spec.ts:185`); run alone they passed, `2 passed (26.3s)`; no timeout raised |
| Wall-clock limits, run alone | `npm run test:perf` | `Tests 3 passed (3)`, exit 0; FR-497 `computerOrders p95 11.9 ms and max 46.5 ms over 3230 turns of 84 games (p95 required <= 100 ms)`; FR-481 idle seed 1 p95 27.7 ms |

Logs: `.gate/m18m-t73/` (untracked).

## Codex task 72 (re-check of `61a7293`: one blocker, one should-fix)

Size S. Report: `.gate/codex/72/report.md`. Same owner decision (2026-11-29, "Fix migrant, accept rest"). Tests
`6522416` (Sonnet 5.5), fix `793d8da` (Opus 5.5 xhigh, alone: no subagent, no advisor). The full record is in FR-652.

| Finding | Outcome |
|---|---|
| Blocker: the reservation's first freight Order changes which consulate the trade plan opens, the goods it frees look spare, and an optional migrant (FR-486) spends the last can (sailing: 5 fed, 1 sick, 1 starved and a migrant; base 6/1/0, none) | Fixed in `793d8da`: no optional migrant on a turn whose first freight Order the reservation changed. Pinned in `tests/engine/mealReservationMigrant.test.ts` (Codex's fixture and a no-cash variant) |
| Should fix: the freight-only helper read the FR-497-filtered forecast for the base and hid a base survivor on an edited save | Fixed by the test author in `6522416`. The edited save is a second accepted known cost: Grain 7 shipped where base shipped 8, 4 fed, 3 sick, 1 starved against base 4/4/0 (`tests/engine/mealReservationKnownCost.test.ts`, FR-497 filter kept) |

Plan-lite. The change: `planOptionalMigrant` returns when `planTransport` returned `priorityPlan`'s allocations.
Consumer: the computer's optional `recruitWorkers` (FR-486). Tests: FR-652, FR-486 → in both Frigate missions of
Codex's fixture and of the no-cash variant no migrant is ordered and the existing workers eat as pinned. Verify: the
commands below. Objection: the rule refuses an optional migrant that `priorityPlan`'s own trade plan would order (the
no-cash variant: base orders one and starves a worker with it); measured, no played game reached such a turn with the
goods spare, so no labour was given up.

Design choice, measured (scratch copy of `6522416`'s planner, not committed; logs `.gate/m18m-t75/instr-*.txt`):

| Corpus | Turns the reservation changed the first freight Order | Reached the goods check | Optional migrant ordered by `6522416` |
|---|---|---|---|
| `npx vitest run tests/engine` (112 files): sims | 420 (`m13Acceptance` 170, `m14Acceptance` 143, `navalCampaign` 68, `v2Trade40` 24, `continentScore` 12, `harness` 3) | 2 (goods not spare) | 0 |
| same run: meal-test fixtures | 1,391 | 24 (Codex's fixture) | 24 (the counterfactual refused them too) |
| `npm run test:perf` (FR-497 probe, 84 games) | 37 | 1 (goods not spare) | 0 |
| 380 more 40-turn games (continent seeds 25 to 124 idle, diplomat, scripted; seeds 1 to 40 trader; random seeds 200 to 239 scripted) | 544 | 1 (goods not spare) | 0 |

The rejected counterfactual (a second trade plan under `priorityPlan`'s freight) decides the same on every played turn,
but needs the scripted player's acceptance of each Order (the upkeep guard, a policy's veto) inside `planEconomy`. On
two constructed variants it approves the migrant as base `0751455` does (six Clothing and Furniture; no cash), and that
migrant starves the worker in the sailing mission (5/1/1); the chosen rule feeds 6/1/0.

| Claim | Command | Result (quoted) |
|---|---|---|
| Migrant tests red before the fix | `npx vitest run tests/engine/mealReservationMigrant.test.ts` with `6522416`'s `economy.ts` | `Tests 5 failed \| 10 passed (15)`; sailing `expected { fed: 5, sick: 1, starved: 1 } to deeply equal { fed: 6, sick: 1, starved: +0 }`; no-cash `expected [ { kind: 'recruitWorkers', …(2) } ] to deeply equal []` |
| Migrant tests green | same, on `793d8da` | `Tests 15 passed (15)` |
| Meal, freight and worker tests | `npx vitest run` on `mealFloor`, `mealReservationBlockade`, `mealReservationKnownCost`, `mealReservationMigrant`, `mealReservationTowns`, `mealSettle`, `townFreight`, `townFreightPlanning`, `freightForecast`, `scriptedWorkers` | `Test Files 10 passed (10)`, `Tests 939 passed (939)`, exit 0 |
| FR-545 | `npx vitest run tests/engine/sim/m14Acceptance.test.ts --reporter=verbose` | `Tests 6 passed (6)`; `Testland wins by Council by turn 40 in 14/24 games`, 12 with a paid grant, 0 before the last meeting |
| No sim record moved | the 99 printed records of `npm test` against the instrumented run of `6522416` (timings masked) | identical: 72 FR-597 game records, 21 M13 table rows (FR-486 idle 22 of 24, min 20), 2 FR-628 town lines, 4 FR-125 lines |
| Functional suite | `npm test` | `Test Files 213 passed (213)`, `Tests 4767 passed (4767)`, exit 0 |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, `1 problem (0 errors, 1 warning)` (the existing one) |
| Build | `NEXT_DIST_DIR=.next-gate npm run build` (its `tsconfig.json` edit reverted, folder removed) | `✓ Compiled successfully`, `✓ Generating static pages (5/5)`, exit 0 |
| Browser suite | `PORT=3123 npx playwright test --workers=1 --reporter=line` | `200 passed (13.3m)`, exit 0 |
| Wall-clock limits, run alone | `npm run test:perf` | `Tests 3 passed (3)`, exit 0; FR-497 `computerOrders p95 12.1 ms and max 45.5 ms over 3230 turns of 84 games (p95 required <= 100 ms)`; FR-481 idle seed 1 p95 27.1 ms |

Logs: `.gate/m18m-t75/` (untracked).

## Owner decision 2026-11-29: "Accept and merge"

The two Codex task 73 constructed two-turn cases (the Steel bid: turn 6 base 6/1/0 vs PR 5/0/2, delayed variant turn 7 base 6/1/0 vs PR 3/0/4; the Gold: turn 7 base 6/1/0 vs PR 5/1/1) are accepted as recorded known costs, pinned in `tests/engine/mealReservationCascade.test.ts`. FR-652 updated. PR 62 merged with no further code change; the last full gate (code at `793d8da`) covers it.
