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
  field civilian refused on a seat and the Engineer allowed, every Random seat a Town tile and nothing else moved;
  FR-933 app on 5 for every map, replay on 5 and on 4, saves keep 2 to 5, Demo all commodities >= 100, edition 4 start
  byte for byte. All in `tests/engine/fullTerrain.test.ts`.
- Verify: `npx vitest run tests/engine/fullTerrain.test.ts tests/engine/landEdition.test.ts tests/engine/longerRivers.test.ts
  tests/store/randomMapReplay.test.ts`, then the protected set with the default edition set to 5 for one run, then the gate.
- Objection: the engine baselines keep measuring edition 1, so the floors the owner protects are not measured on the land
  the app plays. Measured here once (below): edition 5 misses three floors, and edition 4 (the app's land until now)
  missed six, so moving the baselines must wait for the tuning of the computer on this land (FR-934, T-021).

## Decisions

- **Town seats through the land, not a rules revision.** A seat on edition 5 is a Town tile with no resource; the
  civilians' terrains leave Town out, so every field job there is `invalid-site` with no new rule code. Old saves keep
  their seats (no replay moves); T-001 asked for a rules marker because it tried a rule for all games.
- **Gems on minor land only** (rules 02's pick, `surveyDeposit` already finds gems only in minor-origin mountains), so
  two-islands has none. Arvelia's 10-4 coal became gems: one coal fewer in its offers.
- **Random map:** only the town seats (T-001 is a rule for every seat). It still has no oil, scrub, dry plains, wool or
  gold land: outside D6's "fixed worlds"; a follow-up for the map lane.
- **T-006 (first colony's two Clippers) skipped:** a reward rule, not land; it needs a rules revision and moved the
  edition 1 baselines below FR-545's floor (13/24) when measured. Note in BACKLOG T-006.
- **Floors kept, baselines kept on edition 1 (stop point).** Measured on edition 5, FR-487, FR-488, FR-497 and the D1
  soundness rows miss; per the owner's rule they were reported, not lowered, and the protected tests were not moved to
  edition 5 (so none of their exact pins was re-recorded). Edition 5 is still the app's land: it is better than
  edition 4 on four floors and worse on two (table below).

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
| FR-929 / FR-928 unsound games | 0 | 0 | **1 / 3** | **3 / 2** |

### Pins moved (old -> new)

| Pin | File | Old | New |
|---|---|---|---|
| App start digest (seed 7) | `tests/store/randomMapReplay.test.ts` `app` | `a29645a4…` (edition 4, kept as `appEdition4`) | `ed5324a2…` |
| App's land edition | `tests/engine/landEdition.test.ts` (FR-684 rows) | 4 | 5 |
| FR-875 replay | `tests/engine/longerRivers.test.ts` | edition 4 from the app default | edition 4 started by name (no value moved) |

No sim pin, FR-125, FR-545, FR-546, FR-260, FR-464, FR-215, FR-597 or D1 level pin moved: they run on edition 1.
