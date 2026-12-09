# Task D4: computer army and navy (2026-12-09, branch `wt-d4`)

Size: L (roadmap D4; BACKLOG T-004, T-007, T-010, T-016, T-018; FR-1014 to FR-1023; BACKLOG T-032 to T-036 new).
Branch `wt-d4` from `7c81f74` (main with D5 and D7 behind their markers).

Owner targets: the peaceful diplomat wins about 20 / 12 / 5 of 24 on Easy / Normal / Hard (FR-995 bands 18 to 22,
10 to 14, 3 to 7); every protected floor holds on the app's land; old saves replay unchanged; computer tuning waits for
the difficulty phase, so anything that cannot hold the floors is logged in BACKLOG with its numbers.

## Outcome

- **War fleet (T-004, FR-1014 to FR-1016):** on Normal (1) and Hard (1), at active war with a Great Power whose home
  approach is on its own sea, the computer wants Frigates beyond FR-557's coastal defence, keeps their lumber, fabric
  and armaments from expansion and makes them in its run, and orders them (`ai/warFleet.ts`, `planWarships`). It does
  so only while its army wants no arms and its treasury is at the level's recruit floor ($2,000) and pays the army's
  upkeep for every turn left (FR-1023): without those gates aggressor games lost regiments for want of pay. Against a hostile squadron off its coast it wants one Frigate more
  than that squadron's firepower (Normal up to 2, Hard 3), and an idle squadron joins its blockade.
- **Worn blockader home (T-018, FR-1017):** below half its hull a deployed squadron returns to be repaired (every
  level but `BEFORE_TUNING`).
- **Best regiment types (T-007 part, FR-1018):** the threat and campaign lists are read through each category's best
  type for its technologies (Rifle Infantry with Breech-Loading Rifles; an era-3 type needs its Fuel); a rule on every
  level. Latent: the computer owns no military invention in any sim (T-034).
- **Army stances (T-016, FR-1019):** the capital keep is set to defend as the turn's last Order; a regiment on guard
  never marches.
- **Generals (T-010 part, FR-1020):** a General the computer holds goes to the province its attack leaves from.
  Latent: no computer earned a General in any D4 sim (T-033).
- **Results (24 diplomat seeds, the app's game):** Easy 20 -> 20, Normal 13 -> 13 (the same seeds, mean computer score
  1,106 unchanged), Hard 6 -> 5; 0 unsound on every level; every protected floor holds. With D5's marker 21 / 14 / 3
  (before 21 / 11 / 3), with D7's 19 / 13 / 3 (before 19 / 13 / 7): inside the bands, Normal at the top with D5's and
  Hard at the floor with D7's, both the war fleet's (T-035, T-032).
- **Aggressor pay (FR-1023, follow-up below):** no aggressor game loses a regiment for want of pay on any level (was:
  seed 11 on Normal, 5 regiments on turn 17); a new protected check in `difficultyLevels.test.ts`.
- **Not met / open:** the war fleet sails late and seldom (0 of 24 Normal, 2 of 24 Hard diplomat games; T-036); no
  Generals (T-033); no military inventions or upgrades (T-034).

## Plan-lite

- Change: `ai/warFleet.ts` (new: `warshipsWanted`, `warshipsHeld`, `warshipShortfall`); economy.ts `planWarships`,
  `stockAfterCommitments(…, keepWarship)`, `planRun`'s warship block, `garrisonTarget` = `armamentsWanted`;
  navalDefence.ts (worn squadron home, the reserve joins the blockade); scriptedWar.ts (`bestRegiments`,
  `threatRegimentsOf`, `campaignRegimentsOf`, `hasRecruitFor` Fuel, `planGuard`, `onGuard`, `capitalKeep` guards first,
  `planGeneral`); scriptedArmy.ts `armamentsWanted`; scriptedPlayer.ts plans the guard last and the General after the
  war moves; computerSettings.ts five knobs (`war.generalToFront`, `garrison.guardCapital`, `navy.warFrigates`,
  `navy.contestFrigates`, `navy.repairBelowHull`), all off in `BEFORE_TUNING`.
- Consumers: the scripted player at End Turn only (`computerOrders`), so a replay never reads them (FR-1022).
- Tests: `tests/engine/computerNavyArmy.test.ts` (new, 18: FR-1014 to FR-1020, FR-1022);
  `tests/engine/sim/navalCampaign.test.ts` (FR-1014 FR-1015 on Normal); `tests/engine/computerSettings.test.ts` (the
  rows).
- Verify: the touched tests, `npm test`, `npx eslint . --ignore-pattern '.claude/**'`, `npx tsc --noEmit`,
  `npm run build`; the protected sims, and again with the harness default of each marker flipped for the run.
- Objection: the war fleet makes its materials in the run, which competes with the goods that pay the army; the gates
  (no arms wanted, treasury at the floor) answer it but leave the fleet rare (T-036). Buying its materials instead is
  for the tuning phase.

## Knobs (FR-1021)

| Knob | BEFORE_TUNING | Easy | Normal | Hard |
|---|---|---|---|---|
| `war.generalToFront` | false | true | true | true |
| `garrison.guardCapital` | false | true | true | true |
| `navy.warFrigates` | 0 | 0 | 1 | 1 |
| `navy.contestFrigates` | 0 | 0 | 2 | 3 |
| `navy.repairBelowHull` | 0 | 0.5 | 0.5 | 0.5 |

Easy keeps no war fleet: with Normal's (`warFrigates` 1, `contestFrigates` 2) its diplomat wins 21 of 24 (20 without).
Hard's `influence.outbid` stays 3 (tuning 1's).

## Per level (the app's game: edition 5, level start, 24 diplomat seeds)

| Run | Easy | Normal | Hard | mean computer score E / N / H |
|---|---|---|---|---|
| before D4 (pinned on main) | 20 | 13 | 6 [2, 3, 6, 10, 11, 22] | 1,069 / 1,106 / 916 |
| D4 without the gates (an earlier candidate) | 20 | 12 | 3 | - / 1,090 / 905 |
| **D4 (committed)** | **20** | **13** (same seeds) | **5** [3, 6, 10, 11, 22] | 1,069 / 1,106 / 893 |
| before D4, `researchGates` on | 21 | 11 | 3 | |
| **D4, `researchGates` on** | **21** | **14** | **3** [5, 7, 12] | 975 / 923 / 821 |
| D4 with `warFrigates` 0, `researchGates` on | | 11 | | |
| before D4, `livingMinors` on | 19 | 13 | 7 | 1,183 / 1,107 / 924 |
| **D4, `livingMinors` on** | **19** | **13** | **3** [14, 20, 22] | 1,183 / 1,092 / 923 |
| D4 with `warFrigates` 0, `livingMinors` on | | | 7 | |
| band (FR-995) / owner | 18 to 22 / 20 | 10 to 14 / 12 | 3 to 7 / 5 | |

0 unsound games (refused orders, invariant breaks, no-pay disbands; FR-929) on every level in every row above.
D1's idle records: Normal's 8 idle games keep their wars and Councils, scores move (below); Hard's keep their wars and
Councils. FR-928 (Testland as a computer): every Council on turn 40, 0 unsound, mean 1,212 to Valdoria's 1,176 (was
1,175).

The war fleet in the sims (no marker): a Frigate added in 0 of 24 Normal and 2 of 24 Hard diplomat games (seeds 5 and
7, commissioned on turns 33 and 32, blockading from turns 33 and 34, lowest hull 19 of 35), 1 of 24 idle games on each,
0 of 12 Normal and 1 of 12 Hard aggressor games. With a marker: 1 or 2 games a level, from turns 33 to 36.

## Protected floors (Normal; 24 idle, 12 aggressor, 24 trader, 24 follower seeds)

| Row (bar) | before D4 | D4 | D4, `researchGates` | D4, `livingMinors` |
|---|---|---|---|---|
| FR-484 (i) / (ii) / (iii) (12 / 6 / 6 of 12) | 12 / 12 / 12 | 12 / 12 / 12 | 12 / 12 / 12 | 12 / 12 / 12 |
| FR-485 workers (20) | 22 | 22 | 24 | 24 |
| FR-486 labour (16) | 17 | 17 | 20 | 21 |
| FR-487 war / capital (22) | 22 / 23 | 22 / 23 | 24 / 24 | 24 / 24 |
| FR-488 (18) | 19 | 19 | 20 | 19 |
| FR-489 capital / loses / peace (24) | 24 / 24 / 24 | 24 / 24 / 24 | 24 / 24 / 24 | 24 / 24 / 24 |
| FR-493 (18) | 24 | 24 | 24 | 24 |
| FR-497 refused / violations / idle no-pay (0) | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| FR-538 war / loss (24) | 24 / 24 | 24 / 24 | 24 / 24 | 24 / 24 |
| FR-539 Board / sold (18) | 18 / 24 | 18 / 24 | 18 / 24 | 24 / 24 |
| FR-541 (18) | 24 | 24 | 24 | 24 |
| FR-542 (i) (18) | 22 | 22 | 22 | 24 |
| FR-546 (13; pinned 20) | 20 | 20 | 23 | 22 |
| FR-545 / FR-994 (`m14Acceptance`, Normal 10 to 14) | 13 | 13 | 14 (passes) | 13 (passes) |
| FR-928 Testland: Councils, unsound | 8 of 8, 0 | 8 of 8, 0 | (pin moves) | (pin moves) |
| FR-929 unsound Easy / Normal / Hard (0) | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| FR-597 Random refused / violations / idle no-pay (0) | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 1 (Large; as before D4, T-030) | 0 / 0 / 0 |
| FR-125 lowest ratio (1.5) | 1.55 | 1.55 | not run | not run |
| FR-247 no-pay / capital arms (0 / at least 4) | [0, 0] / at least 4 | [0, 0] / at least 4 | not run | not run |
| FR-274 lowest treasury, seeds 1 to 4 (at least 0) | 51, 981, 484, 853 | 99, 981, 484, 853 | not run | not run |

The marker columns are from `npx vitest run tests/engine/sim` with the harness default flipped for the run, then
reverted; FR-125, FR-247 and FR-274 build their games outside the harness.

## Aggressor games (FR-497 counts the idle games; protected by FR-1023 since the follow-up)

12 aggressor seeds a level, Valdoria's no-pay disbands: before D4 0 / 0 / 0. D4 candidates: with the war fleet always
on, Normal seed 7 lost 4 regiments and Hard seed 6 lost 5, both on turn 17; the intermediate gates (a threat, then the
treasury floor) moved the loss to Normal seed 11 (5 regiments, turn 17); with "no arms wanted" added (commit 3b93bc5), still
seed 11 on Normal only (Easy 0, Hard 0). With either marker on, 0 of 12 on Normal. Fixed by FR-1023 (below): 0 on
every level, with and without either marker. Seed 11's trace (T-036): its war fleet is
wanted on turns 6 and 7, the run makes 2 steel and an armament instead of a clothing sale (turn 7 treasury $2,469
without the fleet, $1,518 with it), the campaign's Cuirassiers come a turn earlier with those armaments, no Frigate is
ever built; from turn 14 recruits, developments and workers take $4,205 to $206 while income falls below upkeep, and
two turns of reserve do not carry 10 regiments through turns 16 and 17. With `navy.warFrigates` 0 the seed keeps its
regiments. Logged, not tuned.

## Pins moved (old -> new)

- `difficultyLevels.test.ts` (FR-926, FR-945): Normal idle scores [1120, 1172, 1167, 1177, 1183, 1151, 1174, 1254] ->
  [1160, 1144, 1141, 1177, 1164, 1151, 1168, 1303] (diplomat wins and mean unchanged); Hard wins [2, 3, 6, 10, 11, 22]
  -> [3, 6, 10, 11, 22], mean 916 -> 893, idle scores [1071, 737, 735, 731, 691, 1073, 1192, 700] -> [1021, 737, 734,
  711, 691, 1073, 1117, 700]; Testland as a computer [1166, 1214, 1140, 1217, 1204, 1242, 1216, 1296] -> [1148, 1188,
  1153, 1217, 1219, 1216, 1212, 1345], means 1,212 / 1,175 -> 1,212 / 1,176. Easy unchanged.
- `continentScore.test.ts` (FR-260): digests dd674c62… -> d9f28753…, 2dc97680… -> 107e957b…, e8b16eef… -> 990d7715…,
  10fdbf66… -> db2c3e0f…; scores [1143, 1237, 1260, 1245] -> [1143, 1233, 1260, 1206].
- `v2Trade40.test.ts` (FR-247; Testland plays `BEFORE_TUNING`): seed 1 unchanged; seed 2 deals [101, 96] -> [102, 97],
  purchases [55, 60] -> [56, 62], minors [3, 4] -> [4, 4], treasury [11884, 9780] -> [11706, 9681]; seed 3 deals
  [103, 106] -> [103, 108], purchases [51, 69] -> [51, 71], treasury [19318, 7095] -> [19332, 4726]; seed 4 deals
  [82, 90] -> [75, 100], purchases [49, 55] -> [40, 65], treasury [4143, 8861] -> [10918, 5847]. No-pay [0, 0] and
  capital arms unchanged; the lowest turn-40 treasury 2,258 (unchanged).
- `randomMaps.test.ts` and `randomMapsBaseline.json` (FR-597, FR-628): `submitted` 38,470 -> 38,602 (+1 in 49 of 72
  games, the guard Order; -7 to +16 in the rest); town units delivered 272 -> 277, to the computer 240 -> 245; idle
  computer scores move in 9 games; no-pay 19 unchanged; every group 0 refused, 0 violations, idle no-pay 0.
- `historicalSaveSize.test.ts`: T11 111690 -> 111984 (overhead 2370 -> 2455), T40 207464 -> 207787 (10958), Large
  252520 -> 254453 (14063 -> 14134), after T40 253366 -> 255143 (14064 -> 14080).
- `townReplay.test.ts`: 27228a02… -> f87efb9e… (the continued turn sets the guard).
- Fixtures moved to Easy (no war fleet), their numbers unchanged: `navalDefence.test.ts` (FR-557 cases),
  `navalCampaign.test.ts` FR-559 (plus a new Normal test of the same wars), two FR-213 tests of
  `scriptedArmy.test.ts` (`noWarFleet`). `randomMapReplay.test.ts`'s NR-038 rules chain plays Normal's row before D4
  (`withNormalBeforeD4`), its digests unchanged.

## Red before green

With the D4 source stashed (`git stash push -- src/app/engine/ai/{computerSettings,economy,navalDefence,scriptedArmy,
scriptedPlayer,scriptedWar}.ts`; `warFleet.ts`, untracked, stayed), `npx vitest run
tests/engine/computerNavyArmy.test.ts` gave `Failed Tests 17` (e.g. `expected [ +0, +0, +0 ] to deeply equal [ +0, 1,
1 ]`). The gate test (none while the army wants arms or below the floor) with only the two gates removed:
`Tests  1 failed | 17 passed (18)` (`expected 1 to be +0`).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1014 to FR-1020, FR-1022 | `npx vitest run tests/engine/computerNavyArmy.test.ts` | `Tests  18 passed (18)` |
| FR-1014, FR-1015 in a game; FR-559 on Easy | `npm test` (navalCampaign.test.ts) | `✓ tests/engine/sim/navalCampaign.test.ts (50 tests) 29932ms` |
| FR-1021 rows | `npm test` (computerSettings.test.ts) | `✓ tests/engine/computerSettings.test.ts (37 tests) 1332ms` |
| FR-1021 per level, FR-928, FR-929 (pins re-recorded) | `npm test` (difficultyLevels.test.ts) | `✓ tests/engine/sim/difficultyLevels.test.ts (6 tests) 61974ms` |
| M13 floors (no marker) | `npm test` (m13Acceptance.test.ts) | every row `meets` (table above); `FR-497 rejected orders of Valdoria 0 (required 0), invariant breaks 0 (required 0), no-pay disbands in idle games 0 (required 0)` |
| FR-125, FR-274 | `npm test` (scriptedScore, scriptedWar) | `FR-125 seed 2: t15 691/445 (1.55)` (the lowest); `FR-274 per seed (declared, colonised, lowest treasury, no-pay disbands): [[1,21,22,99,0],[2,21,26,981,0],[3,20,22,484,0],[4,22,24,853,0]]` |
| With `researchGates` on (harness default flipped for the run, reverted) | `npx vitest run tests/engine/sim` | `Tests  81 failed \| 121 passed (202)`, all exact records (D1 pins, FR-481 stories, FR-597 rows, FR-546's pinned 20 -> 23); every M13 row `meets`; `m14Acceptance` passed; FR-929 passed; FR-597 every group `rej 0 viol 0`, Large idle `noPay 1` |
| With `livingMinors` on (same way) | `npx vitest run tests/engine/sim` | `Tests  82 failed \| 120 passed (202)`, all exact records (FR-546 20 -> 22); every M13 row `meets`; `m14Acceptance` passed; FR-929 passed; FR-597 every group `rej 0 viol 0`, idle `noPay 0` |
| Per level with each marker | probe (24 diplomat games a level, not committed) | gates `21 / 14 / 3`, living `19 / 13 / 3`, `unsound 0` each; with `warFrigates` 0 gates Normal `11`, living Hard `7` |
| Gate: unit suite | `npm test` | `Test Files  285 passed (285)`, `Tests  5625 passed (5625)`, `Duration  215.66s` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output (after one unused-variable warning in the new test was fixed; the file re-run: `Tests  18 passed (18)`) |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Build (turbopack root set for the run, reverted) | `npm run build` | `✓ Compiled successfully in 9.7s`, `✓ Generating static pages (5/5)` |

Not run here: Playwright and `npm run test:perf` (the orchestrator's integration gate).

## Follow-up: the war fleet keeps the army paid (FR-1023, 2026-12-09)

Size: M (T-036's lost pay; FR-1023 new).

- Change: `warFleet.ts` `fundsAFleet`: the war fleet (FR-1014) is wanted only while the treasury is at the larger of the
  recruit floor and the army's upkeep for every turn left, this one included (`upkeepOf` x (turns left + 1), as D5's
  invention purchase checks). FR-1015's contest is not held back. The army's campaign recruit already stops the fleet
  (`armsWanted`, FR-1014), so no separate campaign-strength gate was added.
- Consumers: `warshipsWanted` -> `warshipShortfall` -> economy.ts `planRun`, `stockAfterCommitments`, `planWarships`;
  the computer at End Turn only (FR-1022).
- Tests: `computerNavyArmy.test.ts` FR-1023 (at the pay a Frigate, a dollar below none, a larger army asks for more, a
  hostile squadron still answered; the FR-1014 floor case moved to turn 30, where the pay is below the floor);
  `difficultyLevels.test.ts` FR-1023 (12 aggressor games a level, Easy, Normal, Hard: no no-pay disband of Valdoria's).
- Verify: the touched tests, `npm test`, eslint, tsc, build; the per-level probe and `tests/engine/sim` with each
  marker's harness default flipped for the run.
- Objection: the pay rule is strict early in a war (turn 6: 35 turns of pay), so a war fleet is all but never wanted
  in the first half of a long war; measured, it costs no diplomat game and no floor, and the fleet was rare anyway.

Seed 11 (Normal, aggressor) with the rule: the fleet is no longer wanted on turn 6 ($2,835 against $100 x 35 =
$3,500); on turn 7 ($4,031 against $3,400) it is, but the run makes nothing for it and no Frigate is ordered; the
treasury after turn 7 is $2,469 (as with `warFrigates` 0, was $1,518) and no regiment is lost.

| Run (24 diplomat seeds; 12 aggressor seeds) | Easy | Normal | Hard | aggressor no-pay E / N / H |
|---|---|---|---|---|
| D4 (3b93bc5) | 20 | 13 | 5 | 0 / 5 regiments (seed 11, turn 17) / 0 |
| **FR-1023** | **20** (same seeds, mean 1,069) | **13** (same seeds, mean 1,106) | **5** [3, 6, 10, 11, 22] (mean 893) | **0 / 0 / 0** |
| FR-1023, `researchGates` on | 21 (mean 975) | 14 [2, 3, 6, 7, 8, 9, 10, 11, 16, 17, 18, 19, 23, 24] (923) | 3 [5, 7, 12] (821) | 0 / 0 / 0 |
| FR-1023, `livingMinors` on | 19 (1,183) | 13 (1,092) | 3 [14, 20, 22] (923) | 0 / 0 / 0 |

Every per-level number equals D4's (0 unsound on every level). The war fleet (a Frigate ordered while short, no
marker): Normal diplomat 0, aggressor 0, idle 1 of 24 (seed 10, turn 33); Hard diplomat 2 (seeds 5 and 7, turns 33 and
32), aggressor 0 (was 1: seed 8, turn 35), idle 1 (seed 1, turn 33).

Protected floors: every row of the D4 table above holds with the same numbers, without a marker (`npm test`:
FR-484 12 / 12 / 12, FR-485 22, FR-486 17, FR-487 22 / 23, FR-488 19, FR-489 24 / 24 / 24, FR-493 24, FR-497 0 / 0 / 0,
FR-538 24 / 24, FR-539 18 / 24, FR-541 24, FR-542 (i) 22, FR-546 20, FR-545 / FR-994 13, FR-928 and FR-929 pinned and
passing, FR-125 lowest 1.55, FR-247 no-pay [0, 0] in every seed, FR-274 lowest treasuries 99, 981, 484, 853), with
`researchGates` (`Tests  81 failed | 124 passed (205)`: the same exact records as D4's column; every M13 row `meets`
with D4's numbers, FR-546 23; FR-1023 and FR-929 pass; FR-597 every group `rejected 0, violations 0`, Large idle no-pay
1 as before) and with `livingMinors` (`Tests  82 failed | 123 passed (205)`, the same as D4's column; FR-546 22; FR-597
idle no-pay 0). The 3 more passing tests in each are FR-1023's.

Pins moved (old -> new):

- `v2Trade40.test.ts` (FR-247) seed 4: minorDeals [75, 100] -> [80, 99], minorPurchases [40, 65] -> [44, 63], treasury
  [10918, 5847] -> [11009, 6964]; no-pay [0, 0] and capital arms unchanged.
- `randomMaps.test.ts` / `randomMapsBaseline.json` (FR-597): standard idle seed 11 submitted 540 -> 536, its computer's
  score 926 -> 941; standard diplomat seed 11 submitted 548 -> 547; the total 38,602 -> 38,597; every group still 0
  refused, 0 violations, idle no-pay 0.
- `historicalSaveSize.test.ts`: T40 207787 -> 207673 (replay overhead 10958 unchanged); T11 unchanged.
- No D1 pin (`difficultyLevels.test.ts`), FR-260 digest, FR-481 story or M13/M14 record moved.

Red before green: with `warFleet.ts` stashed, `npx vitest run tests/engine/computerNavyArmy.test.ts` gave
`Tests  1 failed | 18 passed (19)` (FR-1023: `expected 1 to be +0`). The sim check's red is the D4 commit's own record:
seed 11 on Normal, 5 regiments on turn 17 (probe at 3b93bc5: `[[17,"nation-2"]]`).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1023 (unit), FR-1014 to FR-1020, FR-1022 | `npx vitest run tests/engine/computerNavyArmy.test.ts` | `Tests  19 passed (19)` |
| FR-1023 (12 aggressor games a level), D1 pins unchanged | `npm test` (difficultyLevels.test.ts) | `✓ tests/engine/sim/difficultyLevels.test.ts (9 tests) 78173ms` |
| Pins re-recorded | `npm test` | `✓ tests/engine/v2Trade40.test.ts (9 tests)`, `✓ tests/engine/sim/randomMaps.test.ts (73 tests)`, `✓ tests/store/historicalSaveSize.test.ts (18 tests)` |
| M13 floors (no marker) | `npm test` (m13Acceptance.test.ts) | every row `meets` with D4's numbers; `FR-497 rejected orders of Valdoria 0 (required 0), invariant breaks 0 (required 0), no-pay disbands in idle games 0 (required 0)` |
| FR-125, FR-274 | `npm test` | `FR-125 seed 2: t15 691/445 (1.55)` (the lowest); `FR-274 per seed (declared, colonised, lowest treasury, no-pay disbands): [[1,21,22,99,0],[2,21,26,981,0],[3,20,22,484,0],[4,22,24,853,0]]` |
| With each marker (harness default flipped for the run, reverted) | `npx vitest run tests/engine/sim` | `researchGates`: `Tests  81 failed \| 124 passed (205)`; `livingMinors`: `Tests  82 failed \| 123 passed (205)` (exact records only, as D4's columns; FR-1023 passes in both) |
| Per level and aggressor no-pay with and without each marker | probe (not committed) | `AGG easy nopay []`, `AGG normal nopay []`, `AGG hard nopay []` in each run; `DIP ... wins 20 / 13 / 5`, gates `21 / 14 / 3`, living `19 / 13 / 3`, `unsound 0` each |
| Gate: unit suite | `npm test` | `Test Files  285 passed (285)`, `Tests  5629 passed (5629)`, `Duration  222.04s` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Build (turbopack root set for the run, reverted) | `npm run build` | `✓ Compiled successfully in 5.7s`, `✓ Generating static pages (5/5)` |

## Follow-up: the recruit keeps its armaments (review of D4, 2026-12-09)

Size: S (review should-fix and nits; FR-1016 row extended).

- Change: economy.ts `planWarships` counts its Frigates from `stockAfterCommitments(..., { keepWarship: false })`, so
  the garrison's armaments (FR-213, `armamentsWanted`) are kept; before, it read the raw warehouse armaments. FR-1015's
  contest is not gated on `armsWanted`, so under an FR-213 land threat with a hostile squadron offshore a Frigate took
  the threat recruit's armaments and the recruit waited (Hard wants up to 3 Frigates, each taking 2). Comment in
  `planEconomy` and the JSDoc of `planWarships` and `stockAfterCommitments` say so.
- Nits: `stockAfterCommitments`'s third argument is an options object `{ keepWarship }`; `warFleet.ts`'s
  `wantedCache` is keyed on the state, then the level's row (a row swapped in place, FR-996, is measured again), then
  the nation; `navalDefence.ts` says the reserve joins only with the war-fleet knobs on, on purpose.
- Test: `computerNavyArmy.test.ts` FR-1016 FR-213 (land threat + Testland's Frigate on Valdoria's approach, Normal and
  Hard: with the garrison's armaments only, no Frigate and the recruit; with 2 more, one Frigate and the recruit; with
  4 more, two). Red with the raw warehouse read restored: `Tests  1 failed | 19 passed (20)`,
  `expected [ [ 1 ], +0 ] to deeply equal [ [], 1 ]` (the Frigate ordered, no recruit).
- Pins: none moved. `navalCampaign.test.ts`'s FR-1015 case (2 Frigates on turn 3), the per-level bands (Easy 18-22,
  Normal 10-14, Hard 3-7) and D1 pins, every M13 floor and FR-1023 pass unchanged: no sim game had a land threat and a
  hostile squadron offshore at once with armaments short.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1016 (recruit keeps its armaments), FR-1014 to FR-1023 | `npx vitest run tests/engine/computerNavyArmy.test.ts` | `Tests  20 passed (20)` |
| FR-1015 in a game, FR-559 | `npm test` | `✓ tests/engine/sim/navalCampaign.test.ts (50 tests) 27569ms` |
| Bands, D1 pins, FR-1023 | `npm test` | `✓ tests/engine/sim/difficultyLevels.test.ts (9 tests) 74217ms` |
| M13 floors | `npm test` | `✓ tests/engine/sim/m13Acceptance.test.ts (42 tests) 23306ms`; `FR-497 rejected orders of Valdoria 0 (required 0), invariant breaks 0 (required 0), no-pay disbands in idle games 0 (required 0)` |
| Gate: unit suite | `npm test` | `Test Files  285 passed (285)`, `Tests  5630 passed (5630)`, `Duration  213.05s` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Build (turbopack root set for the run, reverted) | `npm run build` | `✓ Compiled successfully in 5.6s`, `✓ Generating static pages (5/5)` |

## Integration gate (2026-12-09, orchestrator, at ebdcecd)

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit suite | `npm test` | `Test Files  285 passed (285)`, `Tests  5630 passed (5630)` |
| Build | `npm run build` | exit 0 (at e9a811e merged with main) |
| e2e | `npx playwright test -c pw.local.config.ts --workers=2` | `230 passed (6.6m)` (at e9a811e merged with main; 8a4fd84 changes only the computer's Frigate stock read) |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |
