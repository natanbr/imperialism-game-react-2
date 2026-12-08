# Task D6: Oil land and new terrain on the fixed worlds (2026-12-07, branch `wt-d6`)

Size: M (one system: the world builders; a new land edition, FR-930 to FR-934). Roadmap D6, bug B-A07, BACKLOG T-001,
T-006, T-011. The owner's tuning phase: protected results may move here, floors may not be lowered.

## Plan-lite

- Change: land edition 5 (`LandEdition`, `CURRENT_LAND_EDITION = 5`, `RECORDED_LAND_EDITIONS`). `EDITION_5_ISLAND_LAND`
  in `engine/world/twoIslands.ts` (both hand-made worlds), `EDITION_5_MINOR_LAND` (gems) in `continent.ts`,
  `withTownSeats` in `provinces.ts` used by `continentWorld` and `randomWorld` on edition 5; saves keep 2 to 5.
- Consumers: the app's new games (store), replay (`sessionReplay` reads the recorded edition), the map (every new terrain
  already has its picture on the map-tiles sheet), the computer (it plans on whatever land it gets).
- Test rows: FR-930 placements on both twins and both worlds, only those tiles differ on two-islands, drilling land on
  edition 5 and none on 4 (B-A07), the oil found with Oil Drilling and refused without, a driller may open it, the gold
  found and a miner may open it, editions 1 to 4 unchanged; FR-931 the gems tile, Arvelia one coal fewer, gems only on
  minor land; FR-932 the six continent seats Town with no resource, only the listed tiles differ from edition 4, every
  field civilian refused on a seat and the Engineer allowed, every Random seat a Town tile (review: chosen before the resources, FR-592 on edition 5, editions 1 to 4 pinned);
  FR-933 app on 5 for every map, replay on 5 and on 4, saves keep 2 to 5, Demo all commodities >= 100, edition 4 start
  byte for byte. All in `tests/engine/fullTerrain.test.ts`.
- Verify: `npx vitest run tests/engine/fullTerrain.test.ts tests/engine/landEdition.test.ts tests/engine/longerRivers.test.ts
  tests/store/randomMapReplay.test.ts`, then the protected set with the default edition set to 5 for one run, then the gate.
- Objection: the engine baselines keep measuring edition 1, so the floors the owner protects are not measured on the land
  the app plays. Measured here (below): edition 5 misses three floors (FR-487 war, FR-488, FR-497) and the soundness
  rows FR-929 and FR-928, and after the review fix FR-597's idle no-pay row on Random too; edition 4 (the app's land
  until now) missed six, so moving the baselines must wait for the tuning of the computer on this land (FR-934, T-021).

## Decisions

- **Town seats through the land, not a rules revision.** A seat on edition 5 is a Town tile with no resource; the
  civilians' terrains leave Town out, so every field job there is `invalid-site` with no new rule code. Old saves keep
  their seats (no replay moves); T-001 asked for a rules marker because it tried a rule for all games.
- **Gems on minor land only** (rules 02's pick, `surveyDeposit` already finds gems only in minor-origin mountains), so
  two-islands has none. Arvelia's 10-4 coal became gems: one coal fewer in its offers.
- **Random map:** only the town seats (T-001 is a rule for every seat). It still has no oil, scrub, dry plains, wool or
  gold land: outside D6's "fixed worlds"; a follow-up for the map lane.
- **Random seats before the resources (review fix).** Turning seats to Town after `placeResources` broke FR-592 (each
  resource within one site between countries): only the Great Powers lost sites. On edition 5 `randomWorldPlan` now picks
  each country's seats from its footprint first (geometry only), leaves them out of the budget, and every country cycles
  one game-wide order of the seven resources, so a Great Power's 20 sites and a minor's 23 still differ by at most one
  per resource. The draws come in a new order, so a seed lays out differently on 5 than on 4; editions 1 to 4 draw as
  before (digest pins). Kept `withTownSeats` for the continent (no RNG there).
- **Engineer on a town (review fix).** A click opened a $5,000 fort straight away on edition 5; it now opens
  Construction Options, which lists Build Fort (on a Town tile) beside Build Depot and Build Port, as a click on the seat
  did on edition 4.
- **T-006 (first colony's two Clippers) skipped:** a reward rule, not land; it needs a rules revision and moved the
  edition 1 baselines below FR-545's floor (13/24) when measured. Note in BACKLOG T-006.
- **Floors kept, baselines kept on edition 1 (stop point).** Measured on edition 5, FR-487, FR-488, FR-497 and the D1
  soundness rows miss; per the owner's rule they were reported, not lowered, and the protected tests were not moved to
  edition 5 (so none of their exact pins was re-recorded). Edition 5 is still the app's land: it is better than
  edition 4 on four floors and worse on two (table below). After the Random fix FR-597's idle no-pay row misses on
  Random edition 5 (2 of 24 idle games); reported, not tuned (T-021).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Baseline, protected set (edition 1) | `npx vitest run tests/engine/scriptedScore.test.ts tests/engine/scriptedRail.test.ts tests/engine/sim/ tests/engine/continentScore.test.ts tests/engine/twoIslandsGolden.test.ts tests/engine/v2Trade40.test.ts` | `Tests  310 passed (310)` (116 s) |
| Red before the build | `npx vitest run tests/engine/fullTerrain.test.ts` with `src` stashed (main a91dc14) | `Tests  16 failed \| 3 passed (19)` (the 3: editions 1 to 4 unchanged, the replay of an edition 4 game, the edition 4 digest) |
| FR-930 to FR-933 | same, built | `Tests  19 passed (19)` |
| Land tests | `npx vitest run tests/store/randomMapReplay.test.ts tests/engine/longerRivers.test.ts tests/engine/landEdition.test.ts tests/engine/fullTerrain.test.ts tests/engine/hillsAndMountains.test.ts` | `Tests  56 passed (56)` |
| First full run | `npm test` | `Tests  2 failed \| 5486 passed (5488)`: the app start digest and FR-875's replay test, which started its edition 4 game from the app default |
| Gate: unit suite | `npm test` | `Test Files  278 passed (278)`, `Tests  5488 passed (5488)` |
| Gate: lint, types | `npx eslint . --ignore-pattern '.claude/**'`; `npx tsc --noEmit` | both exit 0, no output |
| Gate: build | `npm run build` (Turbopack root set to `/home/user` for the run, reverted) | exit 0, `○  (Static)  prerendered as static content` |
| Not run | Playwright, `npm run test:perf` | outside this task's gate; the e2e specs that name seats (m8 4-4, m9 7-3) use the army markers, which a Town seat keeps |
| Protected set on edition 4 (probe, default edition 4) | same set | `Tests  91 failed \| 219 passed (310)` (exact pins and Random rows, and the floors below) |
| Protected set on edition 5 (probe, default edition 5) | same set | `Tests  106 failed \| 204 passed (310)` |
| FR-545, FR-125 per edition | `npx vitest run tests/engine/sim/m14Acceptance.test.ts tests/engine/scriptedScore.test.ts --reporter=verbose`, default edition 1, 4, 5 | diplomat wins 17/24, 19/24, 16/24; FR-125 lowest 1.53, 1.53, 1.55 (bar 1.5) |

### Review fixes (2026-12-07, on 1a28fe4)

The review found no blocker; fixed: FR-592 on Random edition 5 (seats taken after the resources: spread > 1 in all 40
sampled games), the Engineer's click on a town (a fort straight away), FR-931's purchase untested, the tier loss
unrecorded; and the nits (Tile Info "the town", FR-875/FR-589/FR-661 marked replaced in part, FR-584 note, FR-930's
B-A07 note, stale comments in `GameState.ts` and `productionPlan.ts`, the "three floors" wording). FR-590 needed no mark:
every clause of it holds on edition 5 (`checkWorld` checks it there).

| Claim | Command | Result (quoted) |
|---|---|---|
| Editions 1 to 4 of Random unchanged | digests of `newGame` Random (seed 3; 11 Large; 5 with 4 powers; 9 Large 7 powers 16 minors) on editions 1 to 5, before and after the fix | `diff`: only the four edition 5 lines differ; pins for editions 1, 3, 4 in `fullTerrain.test.ts` `RANDOM_PINS` |
| Red: the fairness checks catch the old seats | `npx vitest run tests/engine/randomWorld.test.ts` with 1a28fe4's `randomWorld.ts` | `Failed Tests 146`, e.g. `seed 9, standard, edition 5, fruit sites: nation-1=2, nation-2=3, nation-3=4, ...` |
| FR-589 to FR-592, FR-802, FR-845 on editions 1 and 5 | `npx vitest run tests/engine/randomWorld.test.ts` | `Tests  164 passed (164)` |
| Red: the Engineer's town click | `npx vitest run tests/workers/engineerWorker.test.ts` with 1a28fe4's `EngineerWorker.ts` | `Tests  2 failed \| 2 passed (4)` |
| Touched tests | `npx vitest run tests/engine/fullTerrain.test.ts tests/engine/randomWorld.test.ts tests/workers/engineerWorker.test.ts tests/ui/tileOffers.test.tsx tests/ui/tileCursor.test.ts tests/engine/landEdition.test.ts tests/engine/longerRivers.test.ts tests/store/randomMapReplay.test.ts` | `Tests  290 passed (290)` |
| First full run | `npm test` | `Tests  1 failed \| 5494 passed (5495)`: `tileCursor.test.ts` expected the fort cursor on a town; now the Construction Options cursor |
| Protected set on edition 5 again | the protected set, default edition 5 for one run | `Tests  106 failed \| 204 passed (310)`; the fixed-world floors as in the first run |
| FR-597 on Random per edition | `npx vitest run tests/engine/sim/randomMaps.test.ts`, default edition 4, 5 (seats after), 5 (seats first) | 0 refusals, 0 violations in all three; idle no-pay games: none, none, 2 (Large seeds 2 and 8, 3 each) |
| Town tiers on Random | one-off probe, seeds 1 to 51 Standard, 408 Great Power provinces | tile-limited tier sums textile/wood/metal 63/84/10 (edition 4), 62/68/8 (edition 5) |
| Gate: unit suite | `npm test` | `Test Files  278 passed (278)`, `Tests  5495 passed (5495)` (227 s) |
| Gate: lint, types | `npx eslint . --ignore-pattern '.claude/**'`; `npx tsc --noEmit` | both exit 0, no output |
| Gate: build | `npm run build` (Turbopack root set to `/home/user` for the run, reverted) | exit 0, `○  (Static)  prerendered as static content` |

### The floors per edition (probe runs, not pinned)

| Floor | bar | edition 1 | edition 4 | edition 5 |
|---|---|---|---|---|
| FR-125 lowest ratio | 1.5 | 1.53 | 1.53 | 1.55 |
| FR-545 diplomat wins | 14/24 | 17 | 19 | 16 |
| FR-486 labour | 16/24 | ok | **13** | 19 |
| FR-487 (war) | 22/24 | ok | **19** | **17** |
| FR-487 (capital) | 22/24 | ok | 23 | 22 |
| FR-488 | 18/24 | ok | **16** | **12** |
| FR-489 (capital, loses, peace) | 24/24 | ok | 24 | 24 |
| FR-497 no-pay disbands | 0 | 0 | **7** | **2** |
| FR-539 (Board) | 18/24 | ok | **15** | 18 |
| FR-546 | 13/24 | ok | **11** | 20 |
| FR-929 unsound games (Easy / Normal / Hard) | 0 | 0 | **Easy 1** (others not recorded) | **3 / 4 / 4** |
| FR-928 unsound games (Testland as a computer) | 0 | 0 | **3** | **2** |
| FR-597 Random idle no-pay disbands (24 idle games) | 0 | 0 | 0 | 0 before the fix, **6 in 2 games** after |

The edition 5 column was measured again after the Random fix (`newGame`'s default set to 5 for one run, reverted):
`Tests  106 failed | 204 passed (310)`, every fixed-world number the same as the first run (the continent and two
islands did not change). FR-597 on Random, 72 games: 0 refused orders and 0 broken invariants on editions 4 and 5;
no-pay disbands in all games 47 (edition 4), 55 (edition 5, seats after the resources), 33 (edition 5, seats first), of
which 6 now fall in idle games (Large seeds 2 and 8), where FR-597 allows none.

### Pins moved (old -> new)

| Pin | File | Old | New |
|---|---|---|---|
| App start digest (seed 7) | `tests/store/randomMapReplay.test.ts` `app` | `a29645a4…` (edition 4, kept as `appEdition4`) | `ed5324a2…` |
| App's land edition | `tests/engine/landEdition.test.ts` (FR-684 rows) | 4 | 5 |
| FR-875 replay | `tests/engine/longerRivers.test.ts` | edition 4 from the app default | edition 4 started by name (no value moved) |

No sim pin, FR-125, FR-545, FR-546, FR-260, FR-464, FR-215, FR-597 or D1 level pin moved: they run on edition 1.

## Integration gate (2026-12-07, orchestrator)

Playwright on 1a28fe4 and 3993ea2: 212 passed, 3 failed, all from the new land: Arvelia sells 2 coal (was 3, FR-931)
in `e2e/m7-trade.spec.ts` (two lines) and Wool now has a local source (FR-930) in `e2e/m18f-credit.spec.ts`.
Re-recorded with comments; the two specs then `5 passed` and `2 passed (13.0s)`. `npm run test:perf`: `Tests  4 passed (4)`.
