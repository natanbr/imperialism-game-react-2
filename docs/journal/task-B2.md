# Task B2: a bigger world, up to 7 Great Powers and 16 minors (2026-12-04)

Size: M (roadmap B2, card Q-03, owner 2026-12-04 "can we do B phase"; night shift, branch `night-b2`). FR-840 to FR-849.

## Plan-lite

- Change: `greatPowers` 2 to 7 (Rosvenia, Aldmere, Kalderon, FR-840, FR-841) and `minorNations` 4/8/12/16 (twelve more
  minors, FR-843), both beyond the stock only on a Large Random map; a group layout for that map (FR-845); colours and
  flags for slots 5 to 7 and minors 5 to 16 (FR-842, FR-844); New game panel, Stats and replay (FR-846, FR-847); a
  30-turn headless 7+16 game (FR-848) and an End Turn perf limit (FR-849).
- Consumers: `newGame`/`buildWorld`/`randomWorldPlan`, `nationMark` (every flag and border), `ConfirmNewGame`,
  `StatsDialog`, `replaySession`, the sim harness (`minorNations` option).
- Tests: FR-840/841/843/848 `tests/engine/biggerWorld.test.ts`; FR-845 `tests/engine/randomWorld.test.ts` (12 seeds x 7
  counts through the FR-589 to FR-592 `checkWorld`, sha256 pins of the 2/3/4-power Large plans recorded on main);
  FR-842/844 `tests/ui/nationFlag.test.tsx`, `tests/ui/palette.test.ts`; FR-846 `tests/ui/newGameOptions.test.tsx`,
  `e2e/bigger-world.spec.ts`; FR-847 `tests/store/randomMapReplay.test.ts`; FR-849 `tests/engine/sim/biggerWorld.perf.ts`.
- Verify: `npm test`, lint, tsc, build, Playwright, `npm run test:perf`.
- Objection: 23 colours cannot all stay 20 apart under colour blindness (a search over the sRGB cube found 2 more dark
  colours at most), so the new ones keep that rule only in normal vision and the flag pattern separates colour-blind
  look-alikes (inferred, owner question). Also a 64 x 40 map is 2,560 tiles in the DOM.

Decisions (inferred, for the owner): 5 to 7 powers and more than 4 minors on Large only; minor counts 4, 8, 12, 16;
cells of 32 x 10 tiles, two across from 4 groups; the names; the perf limit (about 3x the measured p95).

## Red (before the implementation)

- `npx vitest run` on the six touched unit files, `-t "FR-84|FR-800 FR-840"`: `Tests 17 failed | 1 passed | 77 skipped`
  (all FR-840 to FR-848 rows, FR-842/844 colours, FR-846 panel, FR-847 replay).
- `npx vitest run tests/engine/randomWorld.test.ts -t "FR-845"`: `Tests 13 failed | 1 passed`.
- `npx tsc --noEmit`: missing `EXTRA_MINOR_FOUNDINGS`, `normalizeMinorNations`, `MinorNationCount`, `minorNations`.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-840, FR-841, FR-843, FR-848 | `npx vitest run tests/engine/biggerWorld.test.ts` | `Tests 10 passed (10)` (the 30-turn 7+16 game in about 9 s) |
| FR-845 | `npx vitest run tests/engine/randomWorld.test.ts` | `Tests 164 passed (164)` (Brete pins and the 2/3/4-power Large pins unchanged) |
| FR-842, FR-844 | `npx vitest run tests/ui/nationFlag.test.tsx tests/ui/palette.test.ts tests/ui/watchNation.test.tsx` | `Tests 68 passed (68)` |
| FR-846 | `npx vitest run tests/ui/newGameOptions.test.tsx` | `Tests 14 passed (14)` |
| FR-847 | `npx vitest run tests/store/randomMapReplay.test.ts` | `Tests 11 passed (11)` |
| FR-849 | `npm run test:perf` (biggerWorld.perf.ts alone first) | `FR-849 7 powers, 16 minors, seed 7: 30 End Turns, mean 243 ms, p95 342 ms, max 366 ms` |
| FR-846 e2e | `npx playwright test e2e/bigger-world.spec.ts e2e/many-powers.spec.ts e2e/play-as.spec.ts` | `4 passed (29.5s)`; 64 x 40 map, 23 capitals |
| 7-power play, 40 turns x 6 | temporary `runGame` loop, seeds 1 to 3, idle and scripted | no error, all reach turn 40; numbers in BACKLOG T-017 |
| Gate: unit | `npm test` | `Test Files 259 passed (259)`, `Tests 5297 passed (5297)` |
| Gate: lint, types, build | `npm run lint`; `npx tsc --noEmit`; `npm run build` | clean; clean; `Compiled successfully` |
| Gate: Playwright | `PORT=3202 npx playwright test -c pw.local.config.ts --workers=2 --trace off` | `212 passed (7.9m)` |
| Gate: perf | `npm run test:perf` | `Test Files 4 passed (4)`, `Tests 4 passed (4)`; `FR-849 ... mean 233 ms, p95 310 ms, max 325 ms` |

Self-review: every FR-840 to FR-849 row has a test that cites it; FR-800 and FR-807 carry "replaced by" notes for the
lines FR-840 and FR-842 changed; no protected result moved (Brete pins, Large 2/3/4-power plan pins, every sim floor in
`npm test` unchanged). Owner questions: the names, minor counts 4/8/12/16, Large only for more than 4, the colour-blind
rule relaxed to "flag pattern differs" for the new colours, the FR-849 limit.
