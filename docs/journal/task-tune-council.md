# Task T5: longer games with the original Council (2026-12-12, branch `wt-t5`)

Size: M (tuning phase, owner 2026-12-12 "Longer games, rule on"; J5's calendar FR-1156 to FR-1159, marker
`originalCouncil`; BACKLOG T-053 done, new T-069 to T-072; FR-1291 to FR-1298, FR-1299 unused).

## For "Resuming here" (3 lines)

- **Tuning T5: the original Council is on, the app's game lasts 41 turns** on `wt-t5` (2026-12-12, owner "Longer games, rule on", FR-1291 to FR-1298, BACKLOG T-053 done, T-069 to T-072 new): New game and the store's first game are marked `originalCouncil` (one meeting, turn 41, the last); two islands and older saves keep the old calendar and replay as before.
- Diplomat wins Easy 21, Normal 11, Hard 6 of 24 (rule alone 23, 11, 6; with FR-1293's courting from turn 11 21, 9, 9); knobs: Normal FR-991 off and crunch sales 17 turns before the end (FR-1294), Hard's push 18 turns before the last meeting (FR-1295); every M13/M14 row, FR-247, FR-274, FR-597 and FR-928 hold; all sim pins re-recorded.
- Next: the orchestrator's Playwright run (specs moved to 41 turns or to the old calendar, FR-1298); then T-069 (a late war on the idle human) or T-070 (army upkeep before the crunch window). [Entry](journal/task-tune-council.md)

## Plan-lite

- Change: `newGame` marks a game `originalCouncil` only on a world with provinces and gives it 41 turns
  (`ORIGINAL_COUNCIL_TURN_LIMIT`); the store's first game and New game pass the marker; the harness defaults to it and
  plays the game's own limit; the scripted influence plan courts the first meeting of a marked game from turn 11; fewest
  per-level knobs to keep Easy 18-22, Normal 10-14, Hard 3-7.
- Consumers: every new game (store), the harness and every app's-game sim; the UI reads `turnLimitOf` and
  `councilSchedule` (TurnIndicator, HowToPlay, GameOverModal, NewsPanel, SavedGameDialog), so no UI change.
- Tests: FR-1291 (harness test: the store's game marked, 41 turns; two islands unmarked; councilProjection: the marker
  alone gives 41), FR-1293 (scriptedInfluence FR-1159 pact test, the seed-2 41-turn example), FR-1294/FR-1295 (the
  computerSettings change lists, FR-987, FR-942 push and saving turns), every sim pin re-recorded.
- Verify: `npx tsc --noEmit`, `npm run lint`, `npm test`; Playwright by the orchestrator.

## Decisions

- **Courting is a rule, not a knob (FR-1293).** With the marker the first meeting was never courted (the plan skips the
  first meeting, FR-542), so M13's FR-542 (i) measured 0 of 24. A Normal-only `firstMeeting` knob from turn 1 made FR-247's
  scripted Testland lose regiments (6 of 16 seed-games); from turn 18 it held FR-247, but the sims' yardstick
  (`BEFORE_TUNING`, the diplomat person) never got an embassy and M14's FR-509 ("funded wins > 0") failed. So every
  scripted nation courts the first meeting of a marked game from turn 11, read from the marker; `BEFORE_TUNING` is unchanged.
- **Normal (FR-1294).** With courting the diplomat won 9 on Normal. The recruit floor reached the band from $1,700 but let
  the idle seed 2 take a province on turn 41 (M13 FR-489 peace 23/24); `keepRecruits` 0 reached 11 but broke FR-488
  (16/24). FR-991 off: 11, every row holding. FR-597's large idle seed 2 then lost 3 regiments for want of pay on turn 27
  (also with FR-991 on, also without courting: the calendar's doing); the crunch window at 17 turns (turn 25 of 41, as
  turn 25 of 40 before) fixes it, the diplomat's 11 unchanged.
- **Hard (FR-1295).** With courting Hard fell to 9; the push from 18 turns before the last meeting: 6 (plateau 18 to 20).
  Hard's floor $1,250: 7 (not taken).
- **Easy** unchanged: 21 with courting. Changing Easy's `start` row was rejected: a session replay rebuilds the start
  with the level's row, so an older save would replay differently.
- **41, not 81.** 81 turns (two meetings), no knob: Easy 14, Normal 4, Hard 1 (T-071). Not built.
- **No rules revision.** The marker is stored in the game; `sessionReplay` rebuilds with `turnLimit` and
  `originalCouncil` from the save, so older saves (unmarked, 40 turns) replay unchanged.
- **Old calendar kept as coverage.** FR-260's `continentScore` games and FR-542's seed-12 and seed-7 examples stay
  unmarked (an older save's game). E2e specs built on the turn-10 to turn-40 meetings play that calendar through
  `oldCouncilCalendar` (FR-1298).

## Measurements (24 diplomat games a level, the app's game; probe of `difficultyLevels`)

| Variant | Easy | Normal | Hard |
|---|---|---|---|
| Today, 40 turns, pinned | 20 | 12 | 5 |
| Marker, 41 turns, no knob | 23 | 11 | 6 |
| Marker, 81 turns, no knob | 14 | 4 | 1 |
| + FR-1293 courting from turn 11 | 21 | 9 | 9 |
| + Hard `finalTurns` 18 | | | 6 |
| + Normal FR-991 off | | 11 | |
| + Normal crunch 17 (final) | **21** | **11** | **6** |

Normal floor scan and other knobs: BACKLOG T-069. Hard `finalTurns`: 16: 8, 18: 6, 19 and 20: 6, 22: 7, 24: 10.

Protected rows (final): M13 FR-484 12/12 x3, FR-485 24, FR-486 19, FR-487 23 and 24, FR-488 20, FR-489 24/24/24, FR-542
(i) 21, FR-546 21, FR-493 24, FR-538 24/24, FR-539 24 and 24, FR-541 24 (FR-490 the replaced report row); M14 all 6 pass;
D1 every level sound and against the aggressor; FR-928 means 1,254 to 1,192; FR-247 noPay 0 on every seed; FR-597 no
rejection, violation, changed scripted plan or idle unpaid disband.

## Pins moved

- `tests/engine/sim/difficultyLevels.test.ts`: all three level records and Testland as a computer (41 turns; means 1,198
  to 1,121 -> 1,254 to 1,192).
- `tests/engine/sim/harness.test.ts`: 41-turn records; seed-1 idle game (Arvelia 23, North-East 33 as before T5; the
  turn-41 Council 8 to 4; workers [0,2,5], labour 24); the scripted human game (Valdoria takes Arvelia on 18).
- `tests/engine/sim/m13Acceptance.test.ts` FR-546 recorded 22 -> 21; `m14Acceptance` reads the last meeting.
- `tests/engine/sim/randomMaps.test.ts` and `randomMapsBaseline.json`: all 72 rows (41 turns), towns 552/202/22/169 ->
  593/209/20/170, Orders 39,380 -> 40,361, unpaid disbands 22 -> 22.
- `tests/engine/v2Trade40.test.ts` FR-247: 41 turns, every seed's baseline row.
- `tests/engine/scriptedWar.test.ts` FR-274: 41 turns, one meeting (turn 41) on every seed, captures unchanged.
- `tests/engine/continentScore.test.ts` FR-260 (old calendar): seed 1's Order digest, upkeep schedule and score 1186 -> 1179.
- `tests/engine/scriptedInfluence.test.ts`: seed 12 (old calendar) grant 29 -> 26, points 47 -> 46; a new 41-turn seed-2
  example; FR-1159's pact test.
- `tests/store/randomMapReplay.test.ts`: the app's start digest da2e3b0f… -> 98711455… (old bytes kept as `appBeforeT5`).
- Store and UI tests that compare the first game or New game (`gameStore`, `persistence`, `newGameOptions`, `topBar`).
- `tests/store/historicalSaveSize.test.ts` (an unmarked historical save, Normal's T5 row after the load): T40 257936 ->
  257524 (overhead 14014 -> 14150), the finished save 258480 -> 257765 (14016 -> 14030).

## E2e (not run here; the orchestrator runs Playwright)

- "of 40" -> "of 41" in the specs that start the app's game; How to play's goal (`m12-save`) and the Stats Council line
  (`m18-readability`: "Council: turn 41 (Spring 1825)").
- Old calendar via `oldCouncilCalendar`: `m10-council`, `m10-qa`, `m4-1`, `m12-dialogs` (FR-425), `market-and-game-over`
  (the 40-turn game; its New game expects 41), `m13-hud` (the turn-39 save), `councilSave.ts` (`m14-endgame`),
  `m17-sea-war` (its saved game; the opt-in `M17_FRESH_START=1` path now plays the 41-turn game and will not meet a turn-10
  Council).
- No spec plays the 41-turn game to its end yet.
