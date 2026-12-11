# Task J7: the original's start kit, Easy as measured (2026-12-11, branch `wt-j7`)

Size: M (roadmap J7: OC-09, OC-44; card Q-27 open; FR-1235 to FR-1239; BACKLOG T-064).

## For "Resuming here" (3 lines)

- **The original's Easy start kit (J7)** on `wt-j7` (2026-12-11, OC-09, OC-44, FR-1235 to FR-1239, card Q-27 still open): `newGame({ originalStartKit: true })` starts every Great Power alike with the kit seen live (Prospector and Engineer only; clothing 5, furniture 5, canned food 20, fabric 10, lumber 15, paper 8, steel 10, cotton 5, wool 5, timber 10, coal 5, iron 5, horses 2; 3 Minutemen a province); cash, holds, mills, minors unchanged; Demo ignores it; the game is marked `originalStartKit` (saves, replays).
- Off for New game: the one switch `NEW_GAME_ORIGINAL_START_KIT` in `store/gameSlice.ts` is false, because the kit breaks protected bands (Easy 20 -> 23, Normal 13 -> 0, Hard 5 -> 0 diplomat wins; FR-125 margin; 136 of 384 protected sim tests; T-064). No pins moved with it off.
- Evidence: `tests/engine/originalStartKit.test.ts` (9); probe numbers and the protected run in BACKLOG T-064.

## Plan-lite

- Change: `engine/world/originalStartKit.ts` (`ORIGINAL_START_KIT`, `withOriginalStartKit`), `newGame` option
  `originalStartKit` (marker, Demo excluded, applied after `withStartForces`), `withStartForces` reads the marker for 3
  Minutemen, `GameState.originalStartKit`, `persistence.ts` / `sessionReplay.ts` (marker kept and replayed), store
  `NEW_GAME_ORIGINAL_START_KIT` passed by `startNewGame`, harness `runGame({ originalStartKit })`.
- Consumers: New game (when switched on), saves and replays, the sims (measurement).
- Tests: FR-1235 kit values, every Great Power (original's world and two islands); FR-1236 3 Minutemen, field army,
  forts and minors unchanged; FR-1237 Demo identical with the option; FR-1238 marker default off, save, tamper, replay;
  FR-1239 the store switch and the harness option. All in `tests/engine/originalStartKit.test.ts`.
- Verify: that file, tsc, lint, the probe of the difficulty levels off/on, the protected sims with the kit forced on,
  full `npm test` with it off.
- Objection: the kit was measured on the person's side on Easy only; the computer's Easy kit and the other levels' kits
  are unmeasured, so "every power alike on every level" is a default (Q-27's suggestion), not a fact.

## Decisions

- **Every Great Power alike.** Rules 01 §3 give the levels as start advantages on top of one kit ("Easy: human economic
  advantage only"); FR-098 founds every power with one kit. So the kit goes to the computer's nations too, and FR-944's
  level advantages (`levelStart`) stay on top. Objection: the original's computers on Easy may have started leaner than
  the person; not measured.
- **Every level, not only Easy** (Q-27's suggested "Easy kit everywhere now"); the per-level kits wait for a Normal
  measurement.
- **Demo untouched** (owner rule in memory: the testing level starts with every resource at 100): the option is ignored on
  Demo and no marker is set, so a Demo game is byte-identical with or without it (FR-1237).
- **Kept from our start:** the field army (2 Regulars, 1 Artillery, 4 ARMS, $100 upkeep, rules 01 §3), the capital fort,
  $10,000, 4 holds, the workforce 4/2/1, the six mills, freight cars. The kit replaces the whole warehouse, so the start
  forces' 4 extra horses become the measured 2. No consulates and no standing bids: ours already has none.
- **Civilian ids** `worker-<nation>-1` (Prospector), `-2` (Engineer); later civilians take their own id schemes
  (`university-...`, `developer-...`), so no clash.
- **No rules revision:** the kit only changes how a marked game starts; turns settle as before, and old saves have no
  marker.
- **Gate:** with the kit on every game, bands fail (not only pins), so New game leaves it off; no AI tuning (T-064). The
  militia regrowth quota (J10, off) stays 4; it would need the kit's 3 if both are switched on.

## Red

- Before the module: `npx vitest run tests/engine/originalStartKit.test.ts` -> `Failed to load ... '@/engine/world/originalStartKit'`, `Tests  no tests`.
- With the kit module but `newGame` / `withStartForces` stashed: `Tests  7 failed | 2 passed (9)`: warehouse
  `expected { grain: 20, livestock: 10, … } to deeply equal { grain: +0, … }`, FR-1236 `expected { regulars: 2,
  artillery: 1, …(1) } to deeply equal { minutemen: 3, … }`, the marker `expected undefined to be true`, the store
  switch `expected undefined to be false`, the harness option; the 2 passing were the kit constant and FR-1237's Demo
  control (old behaviour kept).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1235 to FR-1239 | `npx vitest run tests/engine/originalStartKit.test.ts` | `Tests  9 passed (9)` |
| Levels, kit off -> on (measurement, not kept) | probe of 24 diplomat + 8 idle games per level (app's game, level start) | Easy 20 -> 23, Normal 13 -> 0, Hard 5 -> 0; computer mean 1069/1106/893 -> 615/672/335; unsound 0 -> 0 (T-064) |
| Protected sims with the kit on every game (measurement, reverted) | `npx vitest run tests/engine/sim/ tests/engine/scriptedWar.test.ts tests/engine/scriptedArmy.test.ts tests/engine/continentScore.test.ts tests/engine/computerNavyArmy.test.ts tests/engine/scriptedScore.test.ts` | `Tests  136 failed | 248 passed (384)` (list in T-064) |
| Types, lint | `npx tsc --noEmit`; `npm run lint` | no output; no output (`eslint`) |
| Full suite (kit off) | `npm test` | `Test Files  331 passed (331)`, `Tests  6095 passed (6095)` |

No e2e: no screen changed. No pins re-recorded: with the marker off every start is unchanged.
