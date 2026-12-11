# Task J10: militia regrowth, colony garrisons, the Admiral, fleet aggression (2026-12-11, branch `wt-j10`)

Size: M (roadmap J10: OC-16 to OC-19; owner row FR-1116; FR-1191 to FR-1199; BACKLOG T-058, T-059).

## For "Resuming here" (3 lines)

- **Army and navy of the original (J10)** on `wt-j10` (2026-12-11, OC-16 to OC-19, FR-1191 to FR-1199, builds FR-1116; BACKLOG T-058, T-059): under rules revision "j10" a colony's provinces are march and rail targets for its ruler and the ruler's regiments there defend them; five Ships-of-the-Line earn an Admiral with a free flagship (reward card; his squadron fires first on equal range); a squadron's aggression (Low / Normal / High radios with one line each in Fleet operations, `setFleetAggression`) decides whether it fights at contact (Low slips away when faster, Normal fights back, so the computer's all-Normal contacts are unchanged).
- Militia regrow one a province every 8 turns up to the start quota (rate inferred), but only behind the game marker `militiaRegrowth`, which New game leaves off: on every game it moved pinned protected rows (14 FR-597 rows, FR-260, FR-274, FR-995 Normal's seeds 5, 17 -> 4, 16 and mean 1106 -> 1113, FR-928), no band (Easy 20, Normal 13, Hard 5 either way; T-058).
- Pins re-recorded: settled revision 'j11' -> 'j10' in 12 test files and `e2e/m12-save.spec.ts`; two `randomMapReplay` digests (T10 d81d7ab6 -> 421a7fe4, T11 f8a2f13c -> e8ba0bfe). Evidence: `militiaRegrowth.test.ts` (8), `colonyGarrison.test.ts` (7), `admiral.test.ts` (6), `fleetAggression.test.ts` (10), `armyNavyJ10.test.tsx` (6).

## Plan-lite

- Change: `engine/systems/armySystem.ts` `militiaSystem` + `MILITIA_REGROWTH` (phase after `generalSystem`);
  `engine/systems/shipyardSystem.ts` `admiralSystem` + `ADMIRAL` (phase after `shipyardSystem`); `engine/navy/battle.ts`
  `engages` and the Admiral's initiative; `interceptionsSystem.ts` `contactOutcome` (FR-1196) and the Admiral kept when
  berth squadrons join; `engine/army/armies.ts` `colonyRulerOf`, `reinforceable`, `marchTargets`;
  `armyOrders.ts`, `railDeployment.ts`, `combatSystem.ts` (arrival, colony defenders), `combat.ts` (`defendersOf`,
  `attackTargets`); Order `setFleetAggression` (`fleetOrders.ts`); events `militia-regrown`, `admiral-awarded`,
  `naval-battle-avoided`; `GameState.militiaRegrowth`, `Nation.admiralAwarded`, `Fleet.aggression` "low" | "normal" |
  "high"; `RULES_REVISIONS` + "j10". UI: `SquadronPanel.tsx` `AggressionChoice`, reward card and news lines,
  `moveChoice.ts` (colony march / rail).
- Consumers: End Turn (combat, naval contact, shipyard, army steps), the Army screen's moves, Fleet operations, the
  reward pop-up, the Imperial Times; saves (marker, revision) and replays.
- Tests: FR-1191, FR-1198, FR-1199 `tests/engine/militiaRegrowth.test.ts`; FR-1192, FR-1193 `colonyGarrison.test.ts`;
  FR-1194, FR-1195 `admiral.test.ts`; FR-1196, FR-1197 `fleetAggression.test.ts`; screens `tests/ui/armyNavyJ10.test.tsx`.
- Verify: those files, `npx tsc --noEmit`, `npm run lint`, the protected sims, full `npm test` once; e2e
  `g3-shipyard`, `m17-sea-war`, `m12-save`.
- Objection: two of the four rules carry inferred numbers (the regrowth rate, the Admiral's initiative) and the
  aggression's "cornered" test (squadron speed) is ours; and the colony's own regiments stay the colony's, so "you
  control its regiments" is only half built (we reinforce and command our garrison there, not its native troops).

## Decisions

- **Militia rate (FR-1191, inferred).** Rules 08 §2 give no rate ("regrow over years"). One regiment a province every 8
  turns (two years) on turns divisible by 8, up to the start quota (Great Power 4, minor 3); the owner's best militia
  type. Growth with a province's development is not built.
- **Gating militia (CRITICAL clause).** Applied to every game it moved pinned protected rows (no band failed): 19 of 332
  protected sim tests (list in BACKLOG T-058). Following J5's precedent, the rule waits behind the game marker
  `militiaRegrowth` that New game and the sims leave off; the owner can turn it on by re-recording those pins.
- **Fleet aggression (FR-1196).** Engage: High always, Normal when firepower >= the enemy's, Low never. Both engage:
  battle; neither: no battle, both stay. One refusing: a Low squadron escapes to its berth when its squadron speed is
  higher than the engager's (cornered otherwise); a Normal one fights back. The first version let a weaker Normal escape
  too; that moved two naval pins (FR-1014's turn-4 engagement, FR-559's relief engagement) because the computer's
  squadrons are Normal and a person's default is Normal, so it was narrowed to Low (BACKLOG T-059). The old type's
  "cautious" / "bold" were never set anywhere, so renaming them "low" / "high" changes no save.
- **The Admiral (FR-1194, FR-1195).** Once a game per Great Power, at 5 Ships-of-the-Line afloat (berth and sea); the
  flagship is a Ship-of-the-Line (the best battleship of era 1); he joins the home berth squadron. His effect is +1 to the
  range that decides who fires first (inferred from "a General adds initiative"). Ships' medals (OC-17's second half) are
  not built.
- **Colonies (FR-1192, FR-1193).** Only joined or protected colonies keep land (a conquered minor's provinces pass to the
  conqueror), so the rule matters there. Our regiments march, go by rail and defend; they retreat only to our own
  provinces. The colony's own regiments are not commanded (open; would need an owner change and upkeep rules).
- **Revision.** "j10" appended after "j11" (the brief: new revisions at the end).

## Red

- Engine (before any implementation): `npx vitest run tests/engine/militiaRegrowth.test.ts tests/engine/colonyGarrison.test.ts tests/engine/admiral.test.ts tests/engine/fleetAggression.test.ts`
  -> `Tests  25 failed | 3 passed (28)`: `admiralSystem is not a function`, `expected undefined to deeply equal { shipsOfTheLine: 5, …(2) }`,
  FR-1195 `expected [ +0, +0 ] to deeply equal [ 1, +0 ]`, `not-at-war` for the colony march, no `militia-regrown`; the
  three passing were the "j11" controls (old behaviour).
- Screens, with `src/app` stashed: `npx vitest run tests/ui/armyNavyJ10.test.tsx` -> `Tests  6 failed (6)`.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1191, FR-1198, FR-1199 | `npx vitest run tests/engine/militiaRegrowth.test.ts` | `Tests  8 passed (8)` |
| FR-1192, FR-1193 | `npx vitest run tests/engine/colonyGarrison.test.ts` | `Tests  7 passed (7)` |
| FR-1194, FR-1195 | `npx vitest run tests/engine/admiral.test.ts` | `Tests  6 passed (6)` |
| FR-1196, FR-1197 | `npx vitest run tests/engine/fleetAggression.test.ts` | `Tests  10 passed (10)` |
| Screens | `npx vitest run tests/ui/armyNavyJ10.test.tsx` | `Tests  6 passed (6)` |
| Protected sims hold (marker off) | `npx vitest run tests/engine/sim/ tests/engine/scriptedWar.test.ts tests/engine/scriptedArmy.test.ts tests/engine/continentScore.test.ts tests/engine/computerNavyArmy.test.ts tests/engine/scriptedScore.test.ts` | `Test Files  13 passed (13)`, `Tests  384 passed (384)` |
| Regrowth on every game (measurement, not kept) | same files minus scriptedScore, marker check removed | `Tests  19 failed | 313 passed (332)` (all pins, T-058) |
| Levels, off -> on | probe of 24 diplomat + 8 idle games per level | Easy 20 -> 20, Normal 13 -> 13 (seeds 5, 17 -> 4, 16; mean 1106 -> 1113), Hard 5 -> 5; unsound 0 |
| Engine suite | `npx vitest run tests/engine --exclude 'tests/engine/sim/**'` | `Test Files  152 passed (152)`, `Tests  3610 passed (3610)` |
| Store suite | `npx vitest run tests/store` | `Tests  171 passed` after the digest re-pin (one failure before: T10 digest) |
| UI suite | `npx vitest run tests/ui` | `Test Files  140 passed (140)`, `Tests  1972 passed (1972)` |
| Types, lint | `npx tsc --noEmit`; `npm run lint` | no output; no output |
| e2e | `npx playwright test -c pw.local.config.ts e2e/g3-shipyard.spec.ts e2e/m17-sea-war.spec.ts e2e/m12-save.spec.ts --trace off --workers=1` (webpack `next dev` on 3117, local Chromium per the memory recipe) | `10 passed (52.4s)` |
| Full suite | `npm test` | `Test Files  320 passed (320)`, `Tests  5985 passed (5985)` |

## Pins re-recorded (old -> new)

- Settled revision 'j11' -> 'j10': `councilProjection` (FR-1162, now `slice(-3)` ['j9', 'j11', 'j10']), `oilRefinery`,
  `standingOffers`, `j8Market`, `depotOnPort`, `portBlockade`, `fortLevels`, `merchantInterception`, `developerSave` (4),
  `historicalSaveSize`, `townReplay` (2), `e2e/m12-save.spec.ts`.
- `tests/store/randomMapReplay.test.ts`: T10 current d81d7ab6aeb216f2bd0a804164af105cd5caee20fa8756e520fb9b0cb6c1e1d4 ->
  421a7fe48c0c216c7814b794d20e45e0ac5ab8e00e57a408007ac903ef259a31; T11 current
  f8a2f13c90eefadab8845a62b1d64a676e0d9c9acd27bba1c725bea9f9d5bff0 ->
  e8ba0bfea242b7d869b19fc09630996f97d4905d5abf5744b3441f3e4a4d8400 (the old values now pinned under 'j11').
- No protected sim pin moved.

## Review fixes

- **FR-1199 round trip.** `tests/engine/militiaRegrowth.test.ts`: a `militiaRegrowth: true` game saved (`saveOf`, `serializeSave`), read (`readSave`) and replayed (`replaySession`) keeps the marker and equals the live game; a marker that is not `true` is dropped on reading; a game begun without it replays without it. Mutation check: `sessionReplay.ts` with `militiaRegrowth: false` fails the test.
- **FR-1194 consolidateBerths.** `tests/engine/fleetAggression.test.ts`: a Low squadron with an Admiral slips away, joins the berth squadron (listed before or after it) and brings him; with two Admirals one squadron keeps the first in the list. Mutation check: removing the Admiral clause in `consolidateBerths` fails it.
- **FR-1193.** `tests/engine/colonyGarrison.test.ts`: the conditional fall assertion is now exact (every shot hits: the ruler's 1st Regulars is `routed` at 4 health and stands in Testland North-East); with North-East Valdoria's the same regiment is `surrendered` and gone (`combatSystem.ts` leaving loop; the report's "surrender branch"); the ruler's regiment that holds earns FR-713's medal (2 victories + the hold: `victories: 3, medals: 1`); `defendersOf` lists Arvelia's 3 Minutemen then Testland's Regulars (a free Arvelia: 3 Minutemen only); `battleEstimate`'s defence rises by exactly that regiment's FPN x health / (100 - protection) and the ratio falls.
- **FR-1197 / FR-1116 UI.** `tests/ui/armyNavyJ10.test.tsx`: the Aggression fieldset is enabled in a running game, disabled (fieldset and its radios) after game over and for a squadron with no ships.

| Claim | Command | Result (quoted) |
|---|---|---|
| New tests | `npx vitest run tests/engine/colonyGarrison.test.ts tests/engine/militiaRegrowth.test.ts tests/engine/fleetAggression.test.ts tests/engine/admiral.test.ts tests/ui/armyNavyJ10.test.tsx tests/engine/combat.test.ts` | all passed (11 + 9 + 11 + 6 + 7 + 50) |
| Types, lint | `npx tsc --noEmit`; `npm run lint` | `tsc=0`; `lint=0`, no output |
