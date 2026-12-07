# Task D1: Difficulty levels that change the computer (2026-12-07, branch `wt-d1`)

Size: L (engine-wide: every computer system now reads its knobs from the game's level; FR-918 to FR-929).

Opens the tuning phase the owner set on 2026-11-30 (CLAUDE.md): the frame, not the tuning. Easy and Hard are modest,
untuned first cuts; every number is in `docs/ai-tuning/BACKLOG.md` T-020. Resolves B-A08 (Testland as a computer
player, measured).

## Plan-lite

- Change: `src/app/engine/ai/computerSettings.ts` holds `COMPUTER_SETTINGS`, a row of knobs per `Difficulty`, and
  `computerSettings(state)` (the game's `difficulty`, Normal for an old save). Normal's row is the rule constants and the
  AI files' former local constants, so the Normal computer is the pre-D1 one, number for number. Every computer system
  (`scriptedWar`, `scriptedArmy`, `economy`, `navalDefence`, `diplomacy`, `scriptedInfluence`, `scriptedGreatPowerTrade`,
  `railPlan`, `diplomacy/scriptedAnswers`) reads its knobs there. New game offers Easy, Normal, Hard and Demo.
- Consumers: the computer players (through `computerOrders`), the scripted answers to the human's proposals, the
  Diplomacy screen's help (FR-925), New game (FR-924), the sim harness (`difficulty`, `playAs`).
- Test rows: FR-918 Normal's values and every level's knobs; FR-919 the read, the fallback, a played game's computer
  orders equal on Normal, Demo and with the field removed; FR-920 one test per varied knob showing the system's plan
  change with the level; FR-921, FR-922 the knobs that differ and strengthFactor >= 2 everywhere; FR-923 the shared
  rows; FR-924 New game's choices and starts, Easy and Hard start as Normal, Demo's kit; FR-925 the help per level;
  FR-926 to FR-929 measured games per level (24 diplomat and 8 idle), pinned, ordered, sound; FR-928 Testland's seat.
- Verify: `npx vitest run tests/engine/computerSettings.test.ts tests/engine/sim/difficultyLevels.test.ts
  tests/ui/newGameOptions.test.tsx tests/ui/diplomacyDialog.test.tsx tests/engine/scriptedWorkers.test.ts`, then
  `npm test`, `npx eslint . --ignore-pattern '.claude/**'`, `npx tsc --noEmit`, `npm run build`.
- Objection: the original's levels give the computer start advantages (cash, warehouse, relations, an army on Nigh on
  Impossible) and leave its play alone (rules 01, rules 10). The roadmap's D1 asks for knobs of the computer's play, so
  this frame is the remake's; the faithful lever (start advantages) is logged for the tuning phase in T-020.

Tasks (one agent, in order): T-01 [test] FR-918 to FR-925 unit and UI tests; T-02 [impl] the table and the wiring;
T-03 [test] FR-926 to FR-929 measured sims; T-04 [impl] Easy and Hard knob values, measured one knob at a time;
T-05 docs and gate.

## Decisions

- **Normal references the rule constants.** `SCRIPTED_GARRISON`, `SCRIPTED_DIPLOMACY` and `SCRIPTED_INFLUENCE` are
  Normal's rows themselves (not copies), so a screen or test that reads the constant reads Normal's row (the Diplomacy
  dialog test that changes `SCRIPTED_DIPLOMACY` still drives the answers). `SCRIPTED_WAR`'s regiment lists stay rules.
- **Demo plays Normal's computer** (FR-497 fair play, NR-037): Demo changes only the human's kit, which stays as it was
  (every resource at least 100, FR-561, FR-679; the owner's rule).
- **Easy and Hard are offered; Introductory and Nigh on Impossible stay dormant** and share Easy's and Hard's rows
  until the tuning phase. Suggested card for the owner (roadmap.json not edited in this task): "Offer Introductory and
  Nigh on Impossible now, with Easy's and Hard's computer, or keep them out until D2 to D7 tune them?" Suggestion: keep
  them out.
- **strengthFactor stays 2 on every level.** At least 2 keeps the human's border warning (FR-495, more than twice)
  ahead of a war on a Great Power (FR-538); 2.5 on Easy made it recruit a bigger army, not a gentler one.
- **Hard's sharper war and economy knobs were measured and left at Normal's** (campaign from turn 8 or 9, a $2,000 or
  $2,250 floor, 5 grant turns): each weakened Hard or broke a soundness check (T-020). So Hard is a little harder for a
  peaceful human (fewer Council wins) and the same as Normal for an idle one; recorded, not tuned.
- **The ordering is measured with the human planned on a Normal view** (`atNormal` in the test), so the diplomat
  policy plays the same whatever the level and only the computer's level changes between the rows.

## Red (tests first)

With the new table module in place and every system, screen and harness change stashed (`git stash`), the five touched
test files: `Test Files 4 failed | 1 passed (5)` / `Tests 16 failed | 126 passed (142)`. Each failure for the expected
reason: the nine FR-920 tests saw Normal's plan on every level (for example `expected [ 2500, 2500, 2500 ] to deeply
equal [ 2500, 2500, 2750 ]`, `expected [ true, true, true ] to deeply equal [ true, true, false ]`); FR-924's four UI
cases found only Normal and Demo; FR-925 quoted Normal's row on every level; FR-926 Easy and Hard measured Normal's
games. The FR-918, FR-919 and Normal sim tests were green before and after: Normal is the pre-D1 computer. `git stash
pop` restored the change.

## Measured (FR-926 to FR-929, `tests/engine/sim/difficultyLevels.test.ts`)

| Level | Diplomat's Council wins (of 24) | Computer's mean score vs diplomat | Idle: first war on the human, seeds 1 to 8 (mean) | Unsound |
|---|---|---|---|---|
| Easy | 24 | 1058 | 36, 31, 36, 31, 32, 31, 31, 32 (32.5) | 0 |
| Normal | 17 (FR-545 floor 14) | 1053 | 34, 31, 32, 30, 30, 31, 29, 27 (30.5) | 0 |
| Hard | 15 (loses seeds 7 and 24) | 1040 | Normal's, game for game | 0 |

Every idle game: one province taken from the human, the computer wins the Council on turn 40.

**B-A08, Testland as a computer player** (FR-928; the human plays Valdoria, idle, seeds 1 to 8, Normal): no order
refused, no invariant violation, no regiment lost for want of pay. Testland's first war on the human 38, 31, 32, 30, 30,
33, 29, 27; scores 1193, 1165, 1177, 1127, 1173, 1304, 1225, 1214 (mean 1197) against Valdoria's 1132 in its own seat;
it wins every Council on turn 40, as Valdoria does. Sound; nothing to tune. B-A08 can close with D1.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-918 to FR-925 covered | `npx vitest run tests/engine/computerSettings.test.ts tests/ui/newGameOptions.test.tsx tests/ui/diplomacyDialog.test.tsx` (in the touched run below) | `computerSettings.test.ts (17 tests)`, `newGameOptions.test.tsx (17 tests)`, `diplomacyDialog.test.tsx (83 tests)`, all passed |
| FR-926 to FR-929 measured and pinned | `npx vitest run tests/engine/sim/difficultyLevels.test.ts` (in the touched run below) | `difficultyLevels.test.ts (5 tests)` passed; in `npm test` Normal 20065 ms, Easy 18136 ms, Hard 19183 ms (each level under about 20 s) |
| Touched and neighbouring suites | `npx vitest run` on the five touched files plus `scriptedWar`, `scriptedArmy`, `navalDefence`, `scriptedInfluence`, `scriptedDiplomacy` tests | `Test Files  10 passed (10)` / `Tests  294 passed (294)` |
| Full suite, final tree | `npm test` | `Test Files  277 passed (277)` / `Tests  5468 passed (5468)` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output (the first run found `o.help` possibly undefined in the FR-925 test; fixed with `?? ''`) |
| Build | `npm run build` (see note) | `✓ Compiled successfully in 6.4s`, `✓ Generating static pages (5/5)`, exit 0 |
| No protected result moved | `npm test` | every pin, digest, golden and sim floor test green with no expectation changed: the only edits to existing tests are the FR-924 choices (`newGameOptions`), a new FR-925 test (`diplomacyDialog`) and an import (`scriptedWorkers` reads `MIGRANT_IDLE_CAPACITY` from Normal's row) |

Build note: in this worktree `node_modules` is a symlink outside the project, and `next build --turbopack` stops with
`TurbopackInternalError: Next.js package not found`. The build passed with a temporary, uncommitted
`turbopack: { root: "/home/user" }` in `next.config.ts`, restored right after (`git diff next.config.ts` empty).

Not run in this task (orchestrator's gate): Playwright, `npm run test:perf`, the app screenshot, the L-task review.

## Review and integration gate (2026-12-07, orchestrator)

Review (Opus high, one round): no blocker. Fixed: FR-920 source scan (no computer file reads a moved constant),
Easy/Hard sim tests get 2x time, stale comments (types/Diplomacy.ts, FR-539). Logged in T-020: the x0.75 / x1.5
score multiplier on untuned levels (owner card Q-15), the per-level unit case for the recruit `treasuryFloor`.

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit suite | `npm test` | `Test Files  277 passed (277)`, `Tests  5469 passed (5469)` |
| Types, lint | `npx tsc --noEmit`, `npx eslint . --ignore-pattern '.claude/**'` | exit 0 |
| Build | `npm run build` | exit 0 |
| e2e | `npx playwright test -c pw.local.config.ts --workers=2` | `215 passed (6.4m)` |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |
