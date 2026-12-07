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

## Evidence

- `npx vitest run tests/engine/sim/difficultyLevels.test.ts`: 6 passed (alone 70 s; each level's measure about 16 to
  17 s: Normal on the app's game 16.6 s, Easy 16.4 s, Hard 17.3 s).
- `npx vitest run tests/engine/computerSettings.test.ts`: 22 passed (FR-918 to FR-924, FR-943, FR-944 incl. a replay
  of a marked and an unmarked Hard game through the store).
- `npm test`: Test Files 278 passed (278), Tests 5500 passed (5500), Duration 227 s.
- `npx eslint . --ignore-pattern '.claude/**'`: exit 0. `npx tsc --noEmit`: exit 0.
- `npm run build` (turbopack root set for the run, then reverted): exit 0, route `/` 228 kB.
- Not run: Playwright and `test:perf` (not in this task's gate). A new Hard game in the app starts with 42 relation
  points with each minor for the computer (was 30); no e2e reads it.
- Scratch probes used for the measurements (`tests/probe/`, not committed): `tuning.test.ts` (diplomat, idle, M13
  scenario rows per level and land with knob overrides), `levels.test.ts` (the pinned records).
