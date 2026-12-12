# Task T4: the original's start kit, measured and left off (2026-12-12, branch `wt-t4`)

Size: M (tuning phase, owner 2026-12-12 "Yes, one rule at a time"; J7's kit FR-1235 to FR-1239, marker
`originalStartKit`; BACKLOG T-064, T-058, new T-068; FR-1288 to FR-1290, FR-1291 to FR-1297 unused).

## For "Resuming here" (3 lines)

- **Tuning T4: the start kit stays off** on `wt-t4` (2026-12-12, owner "Yes, one rule at a time", FR-1288 to FR-1290, BACKLOG T-064 updated, T-068 new): with the kit on every game M13's FR-541 fails (0 of 24, bar 18: on the kit's stock the computer never bids for lumber; forcing a lumber bid stops its army) and no knob tried put Normal in its band (kit alone Easy 24, Normal 0, Hard 0; best Normal 8, Hard 6).
- Built only the militia quota decision: a game begun with the kit regrows a Great Power province to the kit's 3 (`MILITIA_REGROWTH.kitGreatPowerQuota`), every game without it to 4 as before; no revision, no pin moved.
- Next: T-068 (a computer that buys lumber and still arms), then a graded Normal knob, or the owner's answer on Q-27. [Entry](journal/task-tune-startkit.md)

## Plan-lite

- Change (planned): `NEW_GAME_ORIGINAL_START_KIT` true, the store's first game, the harness default and the app's-game
  sims (`continentScore` APP_LAND, FR-274, FR-247, FR-542) with the kit, as T1 did for `militiaRegrowth`; FR-125 (two
  islands, not the app's game) left as is; the militia quota following the kit; per-level knobs to bring the diplomat
  back to Easy 18-22, Normal 10-14, Hard 3-7.
- Change (kept): only the quota (`armySystem.ts` `MILITIA_REGROWTH.kitGreatPowerQuota`, FR-1290).
- Consumers: a game begun with both `militiaRegrowth` and `originalStartKit` (none in the app: New game has never set the
  kit; the harness only on request).
- Tests: FR-1290 in `tests/engine/militiaRegrowth.test.ts` (the rate row with the new key; a kit game refills a Great Power
  province to 3, a minor's to 3; a game without the kit to 4).
- Verify: that file, `npx tsc --noEmit`, `npm run lint`, `npm test`.
- Objection: the kit is the original's Easy start; card Q-27 is open on whether Normal and Hard start richer. If they do,
  the kit on every level is the wrong rule to tune for, which fits what the probe found (every level collapses).

## Decisions

- **The quota follows the kit (T-058).** The original gives 3 Minutemen a province (OC-44, the kit's own number), so a
  province of a kit game regrows to 3, not to FR-203's 4. Read from the marker, no rules revision: New game has never set
  `originalStartKit` (no screen offers it; the switch is false), so no saved game has both markers and every save replays
  as before (FR-1272's unmarked games keep 4).
- **Left off (FR-1288).** The brief: "If after honest tuning a protected row still fails, stop, leave the rule off and
  report." FR-541 (an M13 row) fails structurally (T-068) and Normal did not reach its band. Every switch, harness default,
  sim option and knob tried was reverted; `BEFORE_TUNING` and `COMPUTER_SETTINGS` are unchanged.
- **Not done:** running FR-541's follower scenario on the start without the kit was tried and refused (it would exempt a
  protected row from the rule under test); it is not proposed.

## Red

- `git stash` of `armySystem.ts`, then `npx vitest run tests/engine/militiaRegrowth.test.ts` -> `Tests  2 failed | 12
  passed (14)`: FR-1191 `expected { everyTurns: 8, …(2) } to deeply equal { everyTurns: 8, …(3) }` and FR-1290 `expected [
  'minutemen', 'minutemen', …(2) ] to have a length of 3 but got 4`. FR-1290's second case (no kit: 4) passed before and
  after: it guards behaviour that must not change.

## Measured (off -> on -> tuning tries)

Probe (untracked, deleted): 24 diplomat games per setting, `runGame({ human: diplomat at Normal, difficulty, originalStartKit:
true })`, the app's game; knobs patched into `COMPUTER_SETTINGS` for the run; `kitStart` a trial per-level start of kit
games (computer cash and minor relation points, applied like `livingStart`; reverted).

| Level (band) | Kit off (pinned) | Kit on, no knob | Best tried |
|---|---|---|---|
| Easy (18 to 22) | 20 | 24 (idle: never a war on the human) | kit start +4 points: 17; +1: 16 (0: 24, +2: 11, +3: 4, +5: 23; +3,000 cash: 24; +1 and +1,000: 10) |
| Normal (10 to 14) | 12 | 0 (war on the diplomat turn 30 in every game; votes 7-5 or 8-4 of 12) | no Great Power war: 8; war from turn 38: 5; attack ratio 1.65 or more: 23 (nothing taken); 1.6: 0 |
| Hard (3 to 7) | 5 | 0 (war on turns 19 to 22) | kit start 0 points and Great Power war from 25: 6 (4 points: 8; 8 points: 1) |

Computer mean score against the diplomat, kit on: Easy 585, Normal 598 (quota 3: 662), Hard 343 (off: 1058, 1068, 915).
Unsound: 0 on every setting. Each setting's 24 games split the vote alike (seeds hardly differ), so every knob is a step.

Protected sims with the kit on every game (harness and app's-game sims flipped, quota 3, no knob; reverted):
`Tests  14 failed | 147 passed (161)` over m13Acceptance, m14Acceptance, scriptedWar, v2Trade40, scriptedInfluence,
harness: bars FR-541 (0 of 24, bar 18) and FR-545/FR-994 (0 of 24); the rest pins (BACKLOG T-064).

FR-541 detail (follower probe, seeds 1 to 3, Normal): kit off, Valdoria's lumber bids `2022212110…` and 7, 6, 9 lumber
bought; kit on, no lumber bid in 40 turns, 0 bought. With a trial knob (one lumber kept in the pair bid, placed before the
mills' inputs) 15 of 15 bought, but in the diplomat game the computer's regiments stayed at 15-16 from turn 10, no war,
treasury $36,396 at turn 40; the diplomat then won 24 of 24 whatever else was set (T-068).

## Pins moved

None: the kit stays off, and the quota change reads a marker no pinned game carries.

## e2e

No spec changed: the store's first game and New game start as before (kit off). Specs that would need new figures when
the kit is switched on (they read the store's first game's civilians or warehouse): `g7-warehouse`, `g1-city-popups`,
`m18-capital`, `m13-hud`, `m13-trade`, `m15-people-ships`, `m11-lists`, `m6-dialogs`, `m8-armies`, `play-turns`,
`playtest-1128`, `m5-hud-scroll`, `b3-era3`, `m18f-credit` (grep for civilian names and warehouse in `e2e/`; not run).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1290, FR-1191, J7's rows | `npx vitest run tests/engine/militiaRegrowth.test.ts tests/engine/originalStartKit.test.ts` | `Test Files  2 passed (2)`, `Tests  23 passed (23)` |
| Types, lint | `npx tsc --noEmit`; `npm run lint` | `tsc=0`; eslint, no problems |
| Full suite (kit off) | `npm test` | `Test Files  341 passed (341)`, `Tests  6220 passed (6220)` (306 s) |
