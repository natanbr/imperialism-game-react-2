# Task tuning 1: the computer per level on the app's land (2026-12-07, branch `wt-tune`)

Size: L (roadmap D2 to D4: soundness, per-level tuning, pins; FR-940 to FR-945; BACKLOG T-022 to T-024).

Owner, 2026-12-07 ("Clear steps"): the peaceful diplomat (FR-545's scripted human) wins about 20 of 24 on Easy, 12 on
Normal and 5 on Hard; Demo and testing start with every resource at 100.

## Plan-lite

- Measure on the app's land (edition 5) with the sim harness (`landEdition`, `levelStart`); soundness first (FR-929,
  FR-928, FR-497), then the knobs per level, then the pins.
- Change: `computerSettings(state, nationId)` (FR-943: a person's nation planned by the script reads `BEFORE_TUNING`,
  so the frozen diplomat stays the yardstick); FR-940 crunch sales (`garrison.crunchSales`); FR-941 contest knobs
  (`rivalLead`, `outbid`, `embassies`); FR-942 push for the last meeting (`finalTurns`, `finalGrant`, `pushSaving`);
  FR-944 start advantages per level (`start`, `newGame({ levelStart })`, the `levelStart` marker kept by saves and
  replays).
- Verify: `npx vitest run tests/engine/computerSettings.test.ts tests/engine/sim/difficultyLevels.test.ts`, then
  `npm test`, `npx eslint . --ignore-pattern '.claude/**'`, `npx tsc --noEmit`, `npm run build`.

## Decision: where the protected sims run

The levels (FR-945) are measured on the app's game: edition 5 with the level's start. The engine baselines (M13, M14,
FR-125, FR-260, FR-247, FR-597, FR-481) stay on the original land (edition 1): FR-934's rule moves them only when every
floor holds on edition 5, and FR-487 (war) does not hold there with or without tuning (17 before, 20 or 21 with T-023's
candidate). Normal is measured on both lands in `difficultyLevels.test.ts`; its original-land pins are D1's, unchanged.

## Measurements (edition 5, `levelStart`, 24 diplomat seeds and 8 idle seeds; computer-only soundness)

| Level | diplomat wins before | after | owner | computer unsound before | after | idle: Councils won by the computer |
|---|---|---|---|---|---|---|
| Easy | 24 | 20 | ~20 | 2 | 0 | 8 of 8 on turn 40 |
| Normal | 16 | 16 (untuned) | ~12 | 2 | 2 (T-021) | 8 of 8 on turn 40 |
| Hard | 16 | 7 | ~5 | 4 | 0 | 5 on turn 30, 3 on turn 40 |

Normal on the original land (FR-927, FR-928, FR-929): unchanged (17 of 24, unsound 0, Testland 1,197 to 1,132).

Knobs: Easy + crunch sales. Hard + crunch sales, floor $2,000, contest (rivalLead 15, outbid 3, embassies 3, from 25
points), push (14 turns, up to $10,000), 12 start points with every minor. Normal: none (T-023).

## Normal: why it is not tuned (T-023)

The candidate (crunch sales, contest, push, floor $2,000, +1 start point) measured 18 of 24 on edition 5 with every
M13 floor there but FR-487 (war) 20 of 22; +3 points gave 14 but broke FR-484 (i) (12 -> 1 of 12, no armaments between
the aggressor's wars). On the original land the same row lowered FR-487 (war) 22 -> 19, FR-489 (peace) 24 -> 23 (a
province taken on turn 40) and FR-274's acceptance, and moved every exact pin (FR-260, FR-215, FR-247, FR-597, FR-481,
FR-546). Building it would lower floors that hold; the owner's call (move the baselines to edition 5 first, FR-934).

## Pins moved (old -> new)

- `difficultyLevels.test.ts`: Easy and Hard now on the app's game. Easy diplomat wins 24 -> 20 (seeds lost: 5, 7, 8,
  23), mean computer score 1,058 -> 1,069, idle wars 36,31,36,31,32,31,31,32 -> 29,32,32,31,39,30,31,34. Hard 15 -> 7
  (wins [2, 3, 6, 10, 11, 12, 22]), score 1,040 -> 914, idle wars Normal's -> 32,29,29,29,29,38,34,29 (5 Councils on
  turn 30). New: Normal on the app's game, 16 wins, score 1,047, unsound 2.
- No engine baseline moved: Normal's row is `BEFORE_TUNING`, and `newGame` without `levelStart` starts as before.

## Evidence (first pass, 80a911a and 01eb387)

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-945 levels pinned | `npx vitest run tests/engine/sim/difficultyLevels.test.ts` | `6 passed` (alone 70 s; Normal on the app's game 16.6 s, Easy 16.4 s, Hard 17.3 s) |
| FR-918 to FR-924, FR-943, FR-944 | `npx vitest run tests/engine/computerSettings.test.ts` | `22 passed` |
| Full suite | `npm test` | `Test Files 278 passed (278)`, `Tests 5500 passed (5500)`, `Duration 227 s` |
| Lint, types | `npx eslint . --ignore-pattern '.claude/**'`; `npx tsc --noEmit` | exit 0; exit 0 |
| Build | `npm run build` (turbopack root set for the run, then reverted) | exit 0, route `/` 228 kB |

Not run: Playwright and `test:perf` (not in this task's gate). A new Hard game in the app starts with 42 relation points
with each minor for the computer (was 30); no e2e reads it. Scratch probes (`tests/probe/`, not committed):
`tuning.test.ts` (diplomat, idle, M13 scenario rows per level and land with knob overrides), `levels.test.ts`.

## Review fixes (2026-12-07, on 01eb387)

The review found no blocker; seven items fixed. Plan-lite: the change is below per item; consumers are the Hard
computer (only its row has `outbid`, `finalTurns` above 0); test rows FR-940 to FR-942, FR-944, FR-946 to FR-948 in
`tests/engine/computerSettings.test.ts`; verify as the gate below. Objection: FR-948 keeps the old order before an
earlier meeting (the review asked for the new key everywhere); measured, the key everywhere gives Hard 7 wins and a
lower score (897) against 6 and 916, and before an earlier meeting a minor under 50 points abstains, so a lead is not
yet a vote.

1. Behaviour tests (11 new): `cashCrunch` true at $2,099 and false at $2,100 on turn 20 ($100 upkeep, 21 turns), false
   on Normal, for a person's nation and without an army; `planRun` in a crunch makes 3 furniture of 6 lumber and 2
   hardware of 4 steel (Normal: 1 furniture, the rest kept for pairs); `candidates` band and order (`rivalLead`,
   `outbid`, Normal's id order); the push (embassy first, then $10,000, a refused grant tries $5,000 then $3,000);
   `pushSaving`'s window (turns 23 to 39 but the meeting turn 30) and `cashReserve` $7,500; `wantedRegiment` with $2,500
   raises Cuirassiers on Hard and not on Normal, $2,499 nothing on Hard (`candidates` is exported for them).
2. `pushSaving` vs training: FR-942 corrected, not the code (FR-947): the saving is kept from the bids and the
   pairs-first run of a nation with an army (`cashReserve`), not from training. Measured on Hard: `trainingCash` keeping
   it too (as `max(embassySaving, pushSaving)`) moved the diplomat's wins 6 -> 8 (seeds 12, 17).
3. The push's grant skips an amount that leaves less than `upkeepOf` x (`turnsAfter` + 1) (FR-947); red on 01eb387
   (`$10,999` gave $10,000). Measured alone: Hard 7 -> 7 wins, mean score 914 -> 916, idle games unchanged.
4. Candidate order (FR-948): for the last meeting `short <= 0 ? Infinity : short`; before an earlier one as before.
   Measured on the final code: at the last meeting only 7 -> 6 (seed 12 lost, score 916); the review's key at every
   meeting 7 (seed 7 won, 12 lost; score 897). With training kept from the push saving (item 2's other option) the key
   everywhere gave 11, with a 50-point floor in the shortfall also 11 (`outbid` 6: 9, 10: 11).
   Red on 01eb387 (turn 31's order).
5. FR-929: `unsoundIn` counts every nation for `record('normal', 'original')` and B-A08's Testland, as D1 did; the
   computer's only on the app's game (T-024). Both still 0.
6. Docs: FR-921, FR-922 marked replaced in part (FR-940 to FR-944, FR-946 to FR-948); FR-941, FR-942 in part by FR-948,
   FR-947; new FR-946 (Hard's $2,000 floor), FR-947, FR-948; FR-929 status and FR-945's Hard number; Hard's docblock
   (no longer says the $2,000 floor was left at Normal's); the sim's time comment (about 15 to 17 s); comment lines over
   120 columns in the touched code wrapped; this evidence as FLOW's table.
7. `readSave`: `levelStart` false, `"yes"` or 1 dropped, `true` kept; the kept save replays to the same game, the
   dropped one with 12 points fewer with minor 2.

### Per level after the fixes (app's game, edition 5 with `levelStart`, 24 diplomat seeds)

| Level | diplomat wins | owner | FR-945 band | computer unsound | pinned record |
|---|---|---|---|---|---|
| Easy | 20 | about 20 | 18 to 22 | 0 | unchanged |
| Normal | 16 (untuned, `BEFORE_TUNING`) | about 12 | at least 14 | 2 (T-021) | unchanged |
| Hard | 6 | about 5 | 3 to 7 | 0 | moved (below) |

Normal on the original land: 17 of 24, unsound 0 (every nation's); Testland B-A08: unsound 0, mean 1,197 to 1,132.

### Pins moved (old -> new)

- `difficultyLevels.test.ts` Hard: diplomat wins [2, 3, 6, 10, 11, 12, 22] -> [2, 3, 6, 10, 11, 22] (7 -> 6), mean
  computer score 914 -> 916; idle games unchanged. No other pin moved (Easy, Normal on both lands, Testland).

### Evidence (review fixes)

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-940 to FR-942, FR-944, FR-946 to FR-948 behaviour | `npx vitest run tests/engine/computerSettings.test.ts` | `Tests 33 passed (33)` |
| FR-947, FR-948 tests red before the fix | same file on 01eb387's `scriptedInfluence.ts` (with `candidates` exported) | `Tests 2 failed \| 30 passed (32)` (FR-948 order, FR-947 pay) |
| FR-945 bands, pins, FR-929 counts | `npx vitest run tests/engine/sim/difficultyLevels.test.ts` | `Tests 6 passed (6)`, `Duration 66.90s` (each measure 15.4 to 16.5 s) |
| Full suite | `npm test` | `Test Files 278 passed (278)`, `Tests 5511 passed (5511)`, `Duration 207.72s` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0 |
| Types | `npx tsc --noEmit` | exit 0 |
| Build | `npm run build` (turbopack root `/home/user` for the run, then reverted) | `Compiled successfully`, route `/` 228 kB, exit 0 |

Not run: Playwright and `test:perf` (not in this gate).

## Integration gate (2026-12-07, orchestrator, 643b60c)

| Claim | Command | Result (quoted) |
|---|---|---|
| e2e | `npx playwright test -c pw.local.config.ts --workers=2` | `215 passed (6.3m)` |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |
