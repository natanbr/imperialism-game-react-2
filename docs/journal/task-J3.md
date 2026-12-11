# Task J3: the original's world, 7 Great Powers of 8 provinces, 16 minors of 4, minor garrisons (2026-12-11, branch `wt-j3`)

Size: M (roadmap J3, OC-01, OC-02, owner's answer to card Q-25, FR-1122; rules 02 §1, 07 §3; FR-1144 to FR-1152).

## For "Resuming here" (3 lines)

- **The original's world by default** on `wt-j3` (2026-12-11, roadmap J3, OC-01, OC-02, card Q-25, FR-1122, FR-1144 to FR-1152, BACKLOG T-050, T-051): a Random size "original" builds 7 Great Powers of 8 provinces (12 x 8 tiles) and 16 minors of 4 (8 x 6), 120 provinces on 68 x 48, every FR-589 to FR-592 check held (powers and minors fair apart); a minor's capital starts with a level-1 fort, 3 Minutemen, 4 Regulars, 1 Artillery, its hamlets 3 Minutemen (this world only); the Council counts 120 votes, 81 needed, a colonised minor's provinces vote as Colonies.
- New game's panel opens on "Original world" (then Continent, Two islands, Random), and the Saved game / Game over New game start it; the store's first game and `startNewGame()` stay the continent, so no fixture, sim or pin moved. Diplomacy map names that crowd are lettered smaller (`nameSizes`).
- End Turn on it: mean 389 to 447 ms, p95 683 to 693 ms, max 722 to 755 ms over 30 turns (perf `originalWorld.perf.ts`). The computer never takes a fortified minor capital nor fights a Great Power there (T-050, T-051). Evidence: `originalWorld.test.ts` (10), `randomWorld.test.ts` FR-1145, `newGameOptions.test.tsx`, `originalWorldMap.test.tsx`, `e2e/original-world.spec.ts`.

## Plan-lite

- Change: a third Random size "original" (`types/World.ts` `ORIGINAL_WORLD`, `normalizeRandomMapSize`); `engine/world/randomWorld.ts`
  (FR-845's group layout with per-country footprints, power 12 x 8, minor 8 x 6, cells 34 x 12; 8 seats a power, 4 a minor;
  four more place names a power); `worlds.ts` / `newGame.ts` (the size's own counts 7 and 16, other counts an error);
  `army/startForces.ts` + `definisions/regiments.ts` (a minor capital's fort and garrison on this world only);
  `council/council.ts` (a colonised minor's provinces vote as Colonies); `store/gameSlice.ts` (`NEW_GAME_WORLD`),
  `hooks/mapActions.ts` (Saved game / Game over New game), `HUD/ConfirmNewGame.tsx` + `hudView.ts` (Map "Original world"
  first and selected).
- Consumers: the New game panel, the Saved game dialog, Game over; the computer players and every system on a 120-province,
  23-country world; replay (`sessionReplay.ts` already passes size and counts).
- Tests: FR-1144, FR-1146, FR-1147, FR-1148, FR-1151 in `tests/engine/originalWorld.test.ts`; FR-1145 in
  `tests/engine/randomWorld.test.ts` (checkWorld on the original size, 12 seeds x editions 1 and 5); FR-1150 in
  `tests/store/randomMapReplay.test.ts`; FR-1149 in `tests/ui/newGameOptions.test.tsx`; FR-1152 in `e2e/original-world.spec.ts`.
- Verify: `npx vitest run tests/engine/originalWorld.test.ts tests/engine/randomWorld.test.ts tests/store/randomMapReplay.test.ts tests/ui/newGameOptions.test.tsx`,
  the e2e specs of the New game panel, `npx tsc --noEmit`, `npm run lint`, full `npm test` once.
- Objection: the store's own first game (empty save slot) stays the continent, so a first-time player still sees the
  small world until they press New game; changing it would move the first-paint budget and every e2e fixture
  (`startFreshSeededGame`, `startSeededGame`) that plays the continent. FR-1122 "a new game SHALL default to" is met by every
  New game button, not by the very first page.

## Decisions

- **A Random size, not a fourth world id** (FR-1144): "original" reuses FR-845's group layout (now with per-country
  widths and the cell size as parameters; Large's draws unchanged, its sha256 pins hold) and the existing replay path
  (`sessionReplay` already passes the size and the counts). The size owns its counts: none given is 7 and 16, any other
  count throws "The original's world has 7 Great Powers and 16 minor nations, not ...".
- **Land sizes** (inferred, rules 02 §1 "a dozen or more"): a power 12 x 8 = 96 tiles, a minor 8 x 6 = 48, so 12 tiles a
  province on average; cells 34 x 12, two across: 68 x 48 = 3,264 tiles (Large 7/16: 64 x 40). Fairness (FR-592) is
  checked among the powers and among the minors apart, as a power has twice a minor's land.
- **Names** (FR-1146): the seven lists in `PROVINCE_NAMES` grow from four to eight (the stock 4-province powers read the
  first four, unchanged); a minor's capital province keeps the minor's name, its hamlets "<minor> Province 2" to "4".
  Province ids: a one-province country keeps `province-<id>`, others `province-<id>-<n>`.
- **Garrison** (FR-1147): only `isOriginalWorld(state)` (worldId "random", randomMapSize "original") gets it, in
  `withStartForces` at new game; no rules revision is needed, as no existing save can be of that world and a replay
  rebuilds the same start. The Great Powers keep FR-203's start (4 Minutemen a province: 32 each here; OC-44's 3 is another
  task).
- **Council** (FR-1148): votes were already one a province (120, 81 needed at 7 powers, FR-503). The Colonies row named
  only a colonised minor's capital province; now any province that began as a colonised minor's and is held by its
  colonist counts there too (a union with the old set, so every older world, a minor of one province, counts the same).
  Rows only: the votes each nominee gets are unchanged.
- **New game** (FR-1149): the panel's Map choice is "Original world" (first, staged), "Continent", "Two islands",
  "Random"; Random keeps Standard / Large and its counts as before. `NEW_GAME_WORLD` in `gameSlice.ts`;
  `startNewGameOnCapital` (Saved game dialog, Game over) starts it. `APP_WORLD` stays "continent" for the store's first
  game and `startNewGame()` without a world. Objection (as in the plan): a first-time player's very first game (empty
  save slot) is still the continent; changing it would move FR-339's first paint and every e2e fixture.
- **Diplomacy map names** (FR-1152): at 34 view units the 16 minors' names ran together on their islands (screenshot
  before the fix: "KestriaCarethiaDorvania"). `nameSizes` letters a name smaller where another name on its line is nearer
  than the name is wide (each keeps to its half of the distance, less 8; 12 at least). The continent, Two islands, Random
  with 2 powers and Large 4/4 keep 34 everywhere (seeds 1 to 3); Random Standard with 3 or 4 powers and Large 7/16, where
  names already overlapped, shrink a little too (28 and 25 the least).
- **Tests pinned to their old world** (they relied on the panel's default map, the continent): `tests/ui/mapFit.test.tsx`
  FR-567 (Start new game / Start Demo game: chooses Continent first), `tests/ui/newGameOptions.test.tsx` FR-595 default and
  FR-813 (Continent chosen first), e2e `play-as.spec.ts`, `two-nations.spec.ts` FR-109, `m18-dashboard.spec.ts`,
  `m18-demo.spec.ts` (Continent chosen in the panel). Re-recorded old -> new: `tests/ui/topBar.test.tsx` and
  `tests/ui/watchNation.test.tsx` (the panel's buttons: no "Set replay seed" for the staged Original world),
  `e2e/m13-hud.spec.ts` (Tab: Map -> Seed, was Map -> Set replay seed), `e2e/m18e-new-game.spec.ts` ("start the defaults"
  now starts `random`/`original`, seed 1, Normal; was the continent).
- No pinned digest, sim floor, difficulty count or harness default moved (the full suite passes unchanged).

## Red

- `npx vitest run tests/engine/originalWorld.test.ts tests/store/randomMapReplay.test.ts tests/ui/newGameOptions.test.tsx`
  before the change: `Tests  15 failed | 27 passed (42)`; reasons: "7 Great Powers and 16 minor nations need the Large
  Random map", `expected [ 'province-nation-1-1', …(3) ] to have a length of 8 but got 4`, `Arvelia: expected
  { minutemen: 3 } to deeply equal { minutemen: 3, regulars: 4, …(1) }`, `expected [ 12, 7, 12 ] to deeply equal
  [ 120, 81, 120 ]`, `Unable to find ... option "Original world"`, `expected undefined to deeply equal { greatPowers: 7, …(3) }`
  (`NEW_GAME_WORLD` missing). (The FR-1144 determinism row passed: an unknown size was Standard.)
- `npx vitest run tests/engine/randomWorld.test.ts -t "FR-1145"`: `Tests  12 failed | 1 passed | 164 skipped (177)`,
  `seed 0, original, edition 1, 7 powers, 16 minors: expected { cols: 24, rows: 16, style: 'hex' } to match object
  { cols: 68, rows: 48 }` (the negative control passed: it tests the helper).
- `tests/ui/originalWorldMap.test.tsx` without `nameSizes`: with a first fit-to-land rule the continent row failed
  (Sundmark's land is 62 units wide for a 152-unit name, so it would have shrunk); rule changed to the neighbour rule.
  Without the component change the file fails to import `nameSizes`.

## Timing (FR-1151; other agents on the machine)

| World | newGame | End Turn 1, 2, 3 (computer Orders + resolveTurn) |
|---|---|---|
| original, seed 7 | 141 ms | 595+95 = 690, 344+65 = 409, 253+46 = 299 ms |
| original, seed 2813929771 | 137 ms | 356+51 = 406, 244+45 = 289, 228+54 = 283 ms |
| Large 7/16, seed 7 | 75 ms | 304, 189, 157 ms |
| continent, seed 7 | 4 ms | 43, 10, 8 ms |

30 End Turns, original, seed 7: mean 447 ms, p95 693 ms, max 755 ms (perf file run once: newGame 184 ms, mean 389, p95 683,
max 722). No turn near 2 s.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1144, FR-1146, FR-1147, FR-1148, FR-1151 | `npx vitest run tests/engine/originalWorld.test.ts` | `Tests  10 passed (10)` |
| FR-1145; FR-845 pins and Brete digests unchanged | `npx vitest run tests/engine/randomWorld.test.ts tests/engine/biggerWorld.test.ts` | `Tests  187 passed (187)` |
| FR-1149, FR-1150, FR-1148 (council rows unchanged), FR-144 | `npx vitest run tests/ui/newGameOptions.test.tsx tests/store/randomMapReplay.test.ts tests/engine/council.test.ts tests/store/gameStore.test.ts` | `Tests  114 passed (114)` |
| pinned UI tests | `npx vitest run tests/ui/mapFit.test.tsx tests/ui/topBar.test.tsx tests/ui/watchNation.test.tsx tests/store/persistence.test.ts` | after the re-records: `Tests  53 passed (53)` (topBar, watchNation), mapFit and persistence passed in the run before |
| FR-1152 names | `npx vitest run tests/ui/originalWorldMap.test.tsx tests/ui/diplomacyG12.test.tsx` | `Tests  3 passed (3)`; `diplomacyG12.test.tsx (33 tests)` passed |
| FR-1151 perf | `npx vitest run --config vitest.perf.config.ts tests/engine/sim/originalWorld.perf.ts` | `newGame 184 ms; 30 End Turns, mean 389 ms, p95 683 ms, max 722 ms`, `1 passed` |
| FR-1149, FR-1152 e2e and the pinned specs | `npx playwright test e2e/original-world.spec.ts e2e/play-as.spec.ts e2e/two-nations.spec.ts e2e/m18-dashboard.spec.ts e2e/m18-demo.spec.ts e2e/m18e-new-game.spec.ts e2e/bigger-world.spec.ts e2e/diplomacy-map.spec.ts e2e/g12-diplomacy.spec.ts --trace off --workers=2` (local config, webpack dev server) | `16 passed (52.3s)` |
| Random 4-power names | `npx playwright test e2e/many-powers.spec.ts e2e/night-1203.spec.ts` | `4 passed (15.0s)` |
| m13-hud Tab order | `npx playwright test e2e/m13-hud.spec.ts e2e/m12-save.spec.ts e2e/h1-mini-map.spec.ts` | `28 passed`, `1 failed`: m12-save FR-626 `Expected: "ports" Received: "j9"`, **pre-existing** (fails the same with this task's `src/` stashed: the e2e pin was not moved with J9's revision) |
| types | `npx tsc --noEmit` | exit 0, no output |
| lint | `npm run lint` | exit 0, no output |
| full suite | `npm test` | `Test Files  311 passed (311)`, `Tests  5914 passed (5914)` |

Screenshots (seed 1, 1440x900): `/tmp/j3-screens/j3-new-game-panel.png`, `j3-original-map.png`, `j3-mini-map.png`,
`j3-diplomacy.png`.

## Review fixes

- `tests/ui/originalWorldMap.test.tsx` pins the measured name sizes (`FR-1152`): original world seeds 1 to 3 shrink 22, 21 and 22 of 23
  names, 18.88 the least; Two islands, Random 2 powers and Large 4/4 keep every name at 34 (seeds 1 to 3); Standard with 4 powers 4 of 8
  (27.7 the least), Large 7/16 17, 15 and 17 of 23 (24.52 the least). The FR-1152 text now says "22, 21 and 22 of 23, 18.88 the least"
  and "23 country tabs (the 22 others and ours)", matching `e2e/original-world.spec.ts`.
- FR-1149 Verify named `tests/store/gameStore.test.ts`, which does not cite it: it now names `tests/ui/newGameOptions.test.tsx`, which
  gained "the Game over screen's New game button starts the original's world" (clicks the button, gets 7 powers, 16 minors, size original).

| Check | Command | Result |
|---|---|---|
| FR-1149, FR-1152 | `npx vitest run tests/ui/originalWorldMap.test.tsx tests/ui/newGameOptions.test.tsx` | `Test Files  2 passed (2)`; all 15 files of the review run: `Tests  302 passed (302)` |
