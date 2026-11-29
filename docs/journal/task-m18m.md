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
