# Task tuning 2: Normal on the app's land, the protected sims moved there (2026-12-08, branch `wt-tune2`)

Size: L (roadmap D2 to D4, second pass; FR-985 to FR-996; BACKLOG T-021, T-023, T-013 resolved, T-025 to T-028).

Owner, 2026-12-07 ("Clear steps"): the peaceful diplomat wins about 20 / 12 / 5 of 24 on Easy / Normal / Hard; Demo
and testing start with every resource at 100; old saves replay unchanged. Step 1: move the protected sims to the app's
land and hold every floor there by fixing the computer's plans, not the bars; restate FR-545 per level. Step 2: tune
Normal toward 12 (band 10 to 14), Easy and Hard kept.

## Plan-lite

- Change: the sim harness defaults to the app's game (`CURRENT_LAND_EDITION` 5, `levelStart`); FR-125, FR-260,
  FR-247, FR-274's acceptance, FR-481, FR-597, M13, M14 and D1 run there (FR-992); seven new knobs, off in
  `BEFORE_TUNING` (FR-985 to FR-991), set on Normal's row only (FR-993).
- Consumers: the Normal (and Demo) computer; a person's nation planned by the script still reads `BEFORE_TUNING`
  (FR-943), so the frozen diplomat stays the yardstick; Easy and Hard rows unchanged (their new knobs are the defaults).
- Tests: FR-985, FR-987, FR-988, FR-996 in `tests/engine/computerSettings.test.ts`; FR-986, FR-989 to FR-991 in
  `tests/engine/scriptedWar.test.ts`; FR-992 to FR-995 in the moved sims (`difficultyLevels`, `m13Acceptance`,
  `m14Acceptance`, `randomMaps`, `harness`, `continentScore`, `scriptedScore`, `v2Trade40`, `scriptedWar`,
  `scriptedInfluence`); FR-357's save sizes re-recorded for the turns played after a load (`historicalSaveSize`).
- Verify: the touched tests, `npm test`, `npx eslint . --ignore-pattern '.claude/**'`, `npx tsc --noEmit`,
  `npm run build`.
- Objection: Normal's row reaches 13 by holding the war on the human to turn 30 (FR-990), so FR-926's idle ordering
  (Easy attacks later than Normal) still does not hold (T-028), and two M13 floors sit at their bar (T-026). The
  alternative levers (full crunch sales, an earlier campaign) measured worse (below).

## Decision: old saves

The computer's Orders are logged and replayed, never planned again, so the war, garrison and training knobs are
replay-safe. What a turn reads while it resolves is the diplomacy row (`scriptedAnswers.ts`) and the `start` row
behind the saved `levelStart` marker; Normal keeps both as `BEFORE_TUNING` (`start` 0, so a Normal game is never
marked). FR-996's test plays 20 turns with the old row, saves, loads and replays under the tuned row: same state.

## Per level, before and after (app's game: edition 5, `levelStart`, 24 diplomat and 8 idle seeds)

| Level | diplomat wins before | after | owner | band (FR-995) | computer unsound before | after | idle: Councils won by the computer |
|---|---|---|---|---|---|---|---|
| Easy | 20 | 20 (row unchanged) | about 20 | 18 to 22 | 0 | 0 | 8 of 8 on turn 40 |
| Normal | 16 (untuned) | 13 | about 12 | 10 to 14 | 2 | 0 | 8 of 8 on turn 40 |
| Hard | 6 | 6 (row unchanged) | about 5 | 3 to 7 | 0 | 0 | 5 on turn 30, 3 on turn 40 |

B-A08 (Testland as a computer, Normal, now on the app's game): unsound 0, every Council won, mean score 1,212 to
Valdoria's 1,175 (was 1,197 to 1,132 on the original land).

### The protected floors on the app's game, Normal (24 idle, 12 aggressor, 24 trader, 24 follower seeds)

| Row (bar) | before (`BEFORE_TUNING`) | after (Normal tuned) |
|---|---|---|
| FR-125 lowest ratio (1.5) | 1.55 | 1.55 (seed 2, turn 15; two-islands, no army) |
| FR-484 (i) / (ii) / (iii) (12 / 6 / 6 of 12) | 12 / 12 / 12 | 12 / 12 / 12 |
| FR-485 workers (20) | 21 | 22 |
| FR-486 labour (16) | 19 | 17 |
| FR-487 war (22) / capital (22) | **17** / 22 | 22 / 23 |
| FR-488 (18) | **12** | 19 |
| FR-489 capital / loses / peace (24) | 24 / 24 / 24 | 24 / 24 / 24 |
| FR-493 traded (18) | 24 | 24 |
| FR-497 refused / violations / idle no-pay (0) | 0 / 0 / **2** | 0 / 0 / 0 |
| FR-538 war / loss (24) | 24 / 24 | 24 / 24 |
| FR-539 Board / sold (18) | 18 / 24 | 18 / 24 |
| FR-541 follower (18) | 24 | 24 |
| FR-542 (i) (18) | 24 | 22 |
| FR-545 diplomat (was at least 14; FR-994 10 to 14) | 16 | 13 (9 with a paid grant, 0 early) |
| FR-546 (13) | 20 | 20 |
| FR-509 idle Councils / Valdoria wins (23 / 20) | not run | 24 / 24 |
| FR-928 Testland unsound (0) | 2 | 0 |
| FR-929 unsound Easy / Normal / Hard (0) | 0 / 2 / 0 | 0 / 0 / 0 |
| FR-597 Random refused / violations / idle no-pay (0) | 0 / 0 / **6** (2 games) | 0 / 0 / 0 |

At the bar, no margin: FR-487 (war) 22 of 22 and FR-539 (Board) 18 of 18 (T-026).

## Knobs and plan logic (FR-985 to FR-991, FR-993)

| Knob | `BEFORE_TUNING` (Easy, Hard) | Normal | Where |
|---|---|---|---|
| `war.minorStrengthFactor` (FR-989) | 2 | 1.5 | `scriptedWar.ts` `campaignNeed` (a minor's defence; a Great Power keeps `strengthFactor` 2) |
| `war.greatPowerDeclareFromTurn` (FR-990) | 0 | 30 | `planWarDeclaration`: the army gathers from turn 20 and waits at the front |
| `war.campaignFirstFromTurn` (FR-985) | Infinity | 18 | `scriptedArmy.ts` `wantedRegiment`: no embassy saving from then |
| `war.keepRecruits` (FR-986) | 0 | 1 | `workersKeptForCampaign` while not short: a recruit for the Great Power never fought |
| `war.keepNeededOnly` (FR-991) | off | on | `workersKeptForCampaign` while short: only the missing regiments |
| `war.campaignSaving` (FR-988) | off | on | `economy.ts` `trainingCash` less `campaignSaving` (floor + $500) |
| `garrison.treasuryFloor` | $2,500 ($2,750 Easy, $2,000 Hard) | $2,000 | `wantedRegiment` |
| `garrison.endgameCrunchTurns` (FR-987) | 0 | 16 | `cashCrunch`: FR-940's sales in the last 16 turns |

Why each: the minor war came late on edition 5 (FR-487 17), so the minor's factor and the campaign before the embassy
bring it to turn 20 to 21; an idle human never makes peace, so a war on it from turn 20 kept 20 turns of upkeep reserve
(FR-486 labour and FR-546 fell) and turn 30 keeps 10; training made every trained worker an expert during the minor
war, so the Great Power campaign had no Cuirassier recruit (idle seed 8: no war on Testland), hence FR-986 and FR-991;
the floor and FR-988 keep the recruit's cash; the endgame crunch pays the army to turn 40 (FR-497's 2 disbands, seed 7).

### Measured and not built (probe `tests/probe/tune2.test.ts`, not committed)

- `campaignFirstFromTurn` 10 to 16: FR-486 labour 4 to 14 of 24, and the computer won the turn-30 meeting against the
  idle human (FR-485, FR-486, FR-489 then read a game ended at turn 30).
- Full crunch sales on Normal (Easy's and Hard's FR-940): diplomat 23 to 24 of 24 (the sales lower the computer's
  score, its Council standing with it, and most games end 6 to 6 on standing).
- `keepRecruits` 2 or 3: FR-486 labour 3 to 9 of 24.

## Pins moved (old -> new)

- `tests/engine/computerSettings.test.ts`: `BEFORE_TUNING` gains the seven knobs (off); "Normal is `BEFORE_TUNING`" ->
  Normal's eight changed knobs; FR-946 "Normal does not raise Cuirassiers at $2,500" -> it does ($2,000 floor; Easy
  does not).
- `tests/engine/scriptedWar.test.ts`: FR-488/FR-538 declaration turn 20 -> 30 (turn 29 waits); FR-274 floor $3,000 /
  $2,999 / $2,600 / $2,599 -> $2,500 / $2,499 / $2,100 / $2,099; FR-274 declaration 4 Regulars (40) -> 3 (30), short 3
  -> 2, Cuirassiers 3 -> 2; FR-458 before the campaign 3 train -> 2 (Hard 3); FR-460 moved to Hard (Normal keeps the
  recruit's $2,500). FR-274 acceptance on the app's land: colonised [26, 26, 26, 25] -> [22, 26, 22, 24] (declared 21,
  21, 20, 22; lowest treasury 51, 981, 484, 853; no-pay 0); Councils unchanged.
- `tests/engine/continentScore.test.ts` (FR-260 on the app's land; FR-215 seams stay on edition 1): Order digests
  b5801617… / 1fd2a49e… / e6ff9ba5… / 630b38d8… -> dd674c62… / 2dc97680… / e8b16eef… / 10fdbf66…; upkeep seed 1
  [[100,11],[125,1],[150,10],[175,1],[200,10],[225,7]] -> [[100,11],[125,1],[150,3],[175,12],[200,5],[225,8]], seeds 2
  to 4 -> [[100,11],[125,1],[150,3],[175,7],[200,2],[225,16]]; capital arms [4,7,4,4] -> [4,4,4,4]; turn-40 scores
  [1264,1225,1333,1337] -> [1143,1237,1260,1245]; army-less (treasury, capacity, levels, total) (6642,88,56,1506) /
  (10385,80,57,1473) / (9270,84,57,1502) / (9664,88,56,1536) -> (10135,84,57,1511) / (7742,88,56,1517) /
  (11221,80,57,1482) / (9453,88,57,1544); two-islands [1485,1353,1456,1511] -> [1454,1391,1390,1478]; Council winners
  [N2,N2,N1,N1] -> [N2,N2,N2,N2]; vote columns: every seed fourToFour(10), colony at 20, afterColony at 30, tied 6 to 6
  at 40 (were seed-by-seed).
- `tests/engine/scriptedScore.test.ts` (FR-125 on two-islands edition 5): checkpoints seed 1 701/445, 936/573, 1485/749
  -> 702/446, 932/573, 1454/758; seed 2 693/437, 896/537, 1353/723 -> 691/445, 928/586, 1391/761; seed 3 690/450,
  916/578, 1456/742 -> 703/452, 938/577, 1390/754; seed 4 699/436, 944/532, 1511/724 -> 702/436, 949/539, 1478/713;
  lowest ratio 1.53 -> 1.55.
- `tests/engine/v2Trade40.test.ts` (FR-247, [Testland, Valdoria]): seed 1 deals [85,103] -> [80,104], purchases
  [47,66] -> [48,68], minors dealt [4,4] -> [3,4], treasury [3501,8862] -> [2258,9884]; seed 2 deals [78,107] ->
  [101,96], purchases [44,69] -> [55,60], minors [4,4] -> [3,4], treasury [2699,2904] -> [11884,9780], capital arms
  [4,6] -> [4,4]; seed 3 deals [67,108] -> [103,106], purchases [34,70] -> [51,69], minors [4,4] -> [3,4], treasury
  [6128,11964] -> [19318,7095]; seed 4 deals [65,71] -> [82,90], purchases [33,42] -> [49,55], treasury [8032,1596] ->
  [4143,8861].
- `tests/engine/sim/harness.test.ts` (FR-481): the store comparison builds the app's game; scripted human: Arvelia
  taken on turn 16 -> 18 (Testland retakes it on turn 32); idle seed 1: war on Arvelia 25 -> 21, taken 26 -> 22, war on
  Testland 34 -> 31, North-East taken 35 -> 32; workers at turn 40 [0,1,6] -> [0,2,5], labour 26 -> 24; trader: 17
  units (unchanged), refused wartime bids 3 -> 0 (Valdoria offers it nothing it bids for after turn 30).
- `tests/engine/sim/difficultyLevels.test.ts`: Normal's original-land record (17 of 24) dropped; Normal on the app's
  game [1, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 20, 21, 22, 23] (16), score 1,047, idle wars [31, 31, 32, 0, 33, 34,
  0, 34], unsound 2 -> [1, 2, 5, 6, 8, 9, 10, 12, 15, 17, 20, 21, 22] (13), score 1,106, idle wars [31, 32, 30, 36,
  30, 40, 30, 33] (seed 6 takes no province), scores [1120, 1172, 1167, 1177, 1183, 1151, 1174, 1254], unsound 0; B-A08
  wars [38, 31, 32, 30, 30, 33, 29, 27] -> [31, 32, 30, 36, 30, 30, 30, 33], scores [1193, 1165, 1177, 1127, 1173,
  1304, 1225, 1214] -> [1166, 1214, 1140, 1217, 1204, 1242, 1216, 1296], means 1,197 / 1,132 -> 1,212 / 1,175. Easy and
  Hard pins unchanged. The idle games are measured in their own test (each test about 20-30 s; timeout 90 s).
- `tests/engine/sim/m13Acceptance.test.ts`: FR-546 recorded 19 -> 20 of 24; FR-484 (iii) counts Valdoria's provinces
  on the app's start.
- `tests/engine/sim/m14Acceptance.test.ts`: FR-545 "at least 14" -> 10 to 14 (FR-994), measured 14 (original land) ->
  13.
- `tests/engine/sim/randomMaps.test.ts` and `randomMapsBaseline.json` (FR-597, 72 games): every row moved; towns
  offered 778 -> 548, delivered 350 -> 272, games 28 -> 23, to the computer 189 -> 240; accepted computer Orders
  37,717 -> 38,470; no-pay disbands 51 -> 19 (idle 0 -> 0). Per row:

  - standard idle 1: firstCapture null -> 32, compulsory 3 -> 0, scores [476,717,1068] -> [461,667,1061], submitted 500 -> 511, townOffered 0 -> 17, townDelivered 0 -> 14, computerTownDelivered 0 -> 14
  - standard idle 2: firstCapture null -> 26, compulsory 3 -> 0, scores [465,680,1141] -> [449,599,870], submitted 516 -> 565, townOffered 28 -> 20, townDelivered 12 -> 10, computerTownDelivered 12 -> 10
  - standard idle 3: firstCapture 35 -> 25, scores [444,693,1063] -> [495,590,1038], submitted 507 -> 535, townOffered 6 -> 25, townDelivered 0 -> 11, computerTownDelivered 0 -> 11
  - standard idle 4: winner "nation-1" -> "nation-2", firstCapture null -> 27, firstPact null -> 35, compulsory 0 -> 1, scores [462,649,1120] -> [486,652,993], submitted 494 -> 506, townOffered 30 -> 0, townDelivered 21 -> 0, computerTownDelivered 21 -> 0
  - standard idle 5: firstDepot 6 -> 5, firstCapture 30 -> 29, firstPact 21 -> null, compulsory 1 -> 0, scores [484,562,844] -> [428,569,994], submitted 545 -> 549, townOffered 0 -> 21, townDelivered 0 -> 7, computerTownDelivered 0 -> 7
  - standard idle 6: firstDepot 5 -> 6, firstCapture 37 -> 34, compulsory 0 -> 1, scores [471,723,1140] -> [476,722,964], submitted 515 -> 527
  - standard idle 7: firstCapture 27 -> 29, compulsory 1 -> 0, scores [477,635,1119] -> [475,692,1279], submitted 546 -> 538
  - standard idle 8: firstCapture null -> 28, firstPact 39 -> null, compulsory 3 -> 0, scores [452,681,1177] -> [441,599,931], submitted 457 -> 529, townOffered 15 -> 25, townDelivered 9 -> 13, computerTownDelivered 9 -> 13
  - standard idle 9: firstCapture null -> 28, compulsory 3 -> 0, scores [458,625,1056] -> [504,647,1129], submitted 498 -> 531
  - standard idle 10: winner "nation-1" -> "nation-2", firstCapture null -> 25, compulsory 0 -> 1, scores [472,610,994] -> [482,646,1001], submitted 525 -> 496
  - standard idle 11: winner "nation-1" -> "nation-2", firstCapture null -> 21, firstPact 35 -> null, scores [467,643,965] -> [457,598,941], submitted 519 -> 535
  - standard idle 12: firstCapture null -> 26, compulsory 3 -> 1, scores [475,715,1200] -> [457,572,890], submitted 503 -> 515
  - standard scripted 1: submitted 529 -> 518, townOffered 5 -> 17, townDelivered 2 -> 14, computerTownDelivered 0 -> 14
  - standard scripted 2: winner "nation-1" -> "nation-2", submitted 522 -> 525, townOffered 0 -> 19, townDelivered 0 -> 7, computerTownDelivered 0 -> 7
  - standard scripted 3: noPay 1 -> 3, submitted 499 -> 534, townOffered 31 -> 25, townDelivered 20 -> 14, computerTownDelivered 5 -> 14
  - standard scripted 4: winner "nation-2" -> "nation-1", submitted 515 -> 530, townOffered 32 -> 0, townDelivered 22 -> 0, computerTownDelivered 22 -> 0
  - standard scripted 5: noPay 3 -> 0, submitted 490 -> 487, townOffered 0 -> 21, townDelivered 0 -> 12, computerTownDelivered 0 -> 12
  - standard scripted 6: submitted 517 -> 501, townOffered 18 -> 29, townDelivered 8 -> 15
  - standard scripted 7: turns 30 -> 40, noPay 0 -> 3, submitted 439 -> 533
  - standard scripted 8: noPay 3 -> 0, submitted 457 -> 555, townOffered 6 -> 25, townDelivered 4 -> 17, computerTownDelivered 4 -> 17
  - standard scripted 9: winner "nation-2" -> "nation-1", noPay 3 -> 0, submitted 490 -> 505
  - standard scripted 10: winner "nation-2" -> "nation-1", submitted 522 -> 513
  - standard scripted 11: submitted 507 -> 468, townOffered 26 -> 0, townDelivered 12 -> 0
  - standard scripted 12: winner "nation-1" -> "nation-2", submitted 526 -> 496
  - standard diplomat 1: winner "nation-1" -> "nation-2", peacefulWin true -> false, submitted 529 -> 508, townOffered 5 -> 20, townDelivered 2 -> 14, computerTownDelivered 0 -> 14
  - standard diplomat 2: winner "nation-1" -> "nation-2", peacefulWin true -> false, submitted 522 -> 525, townOffered 0 -> 19, townDelivered 0 -> 7, computerTownDelivered 0 -> 7
  - standard diplomat 3: noPay 3 -> 0, submitted 499 -> 533, townOffered 35 -> 25, townDelivered 13 -> 14, computerTownDelivered 1 -> 14, humanNoPayTurns [22,23,24] -> []
  - standard diplomat 4: winner "nation-1" -> "nation-2", peacefulWin true -> false, noPay 0 -> 3, submitted 446 -> 539, townOffered 37 -> 0, townDelivered 4 -> 0, computerTownDelivered 4 -> 0
  - standard diplomat 5: submitted 484 -> 543, townOffered 0 -> 21, townDelivered 0 -> 8, computerTownDelivered 0 -> 8
  - standard diplomat 6: winner "nation-1" -> "nation-2", peacefulWin true -> false, submitted 472 -> 504, townOffered 9 -> 26, townDelivered 9 -> 12
  - standard diplomat 7: turns 30 -> 40, submitted 440 -> 526
  - standard diplomat 8: winner "nation-1" -> "nation-2", peacefulWin true -> false, noPay 1 -> 0, submitted 493 -> 555, townOffered 42 -> 25, townDelivered 15 -> 6, computerTownDelivered 10 -> 6
  - standard diplomat 9: noPay 3 -> 0, submitted 514 -> 564
  - standard diplomat 10: winner "nation-2" -> "nation-1", peacefulWin false -> true, submitted 515 -> 500
  - standard diplomat 11: submitted 522 -> 546, townOffered 24 -> 0, townDelivered 15 -> 0
  - standard diplomat 12: noPay 3 -> 0, submitted 508 -> 496
  - large idle 1: firstCapture 27 -> 25, scores [472,660,1056] -> [446,608,1049], submitted 593 -> 556, townOffered 24 -> 0, townDelivered 6 -> 0, computerTownDelivered 6 -> 0
  - large idle 2: firstCapture 28 -> 34, firstPact 21 -> null, compulsory 1 -> 0, scores [503,664,1189] -> [507,794,1209], submitted 610 -> 449
  - large idle 3: firstCapture 35 -> 19, scores [495,746,1260] -> [485,604,1258], submitted 549 -> 610, townOffered 26 -> 0, townDelivered 10 -> 0, computerTownDelivered 10 -> 0
  - large idle 4: firstCapture 40 -> 21, scores [503,688,1276] -> [522,636,1312], submitted 514 -> 591
  - large idle 5: firstCapture 20 -> 21, compulsory 0 -> 1, scores [458,628,1127] -> [501,625,1075], submitted 612 -> 551, townOffered 0 -> 34, townDelivered 0 -> 2, computerTownDelivered 0 -> 2
  - large idle 6: firstCapture 38 -> 21, scores [502,746,1137] -> [545,637,1181], submitted 513 -> 580, townOffered 3 -> 0, townDelivered 3 -> 0, computerTownDelivered 3 -> 0
  - large idle 7: turns 30 -> 40, earned null -> 1, compulsory null -> 0, scores [472,670,null] -> [518,646,1218], submitted 458 -> 568, townOffered 6 -> 13
  - large idle 8: turns 30 -> 40, firstCapture 25 -> 22, earned null -> 1, compulsory null -> 0, scores [453,615,null] -> [511,703,916], submitted 459 -> 562
  - large idle 9: firstCapture 30 -> 29, firstPact 21 -> null, compulsory 1 -> 0, scores [500,657,1246] -> [497,614,1112], submitted 608 -> 521
  - large idle 10: firstDepot 5 -> 6, firstCapture 25 -> 20, firstPact 28 -> 35, earned 0 -> 1, compulsory 1 -> 0, scores [505,652,1264] -> [435,599,1104], submitted 610 -> 588, townOffered 16 -> 0, townDelivered 1 -> 0, computerTownDelivered 1 -> 0
  - large idle 11: firstCapture 25 -> 27, firstPact null -> 38, earned 0 -> 1, compulsory 1 -> 0, scores [457,623,1178] -> [539,746,1109], submitted 604 -> 555
  - large idle 12: firstCapture null -> 36, compulsory 3 -> 0, scores [479,653,1349] -> [485,782,1140], submitted 557 -> 491
  - large scripted 1: noPay 3 -> 0, submitted 579 -> 514, townOffered 40 -> 0, townDelivered 2 -> 0
  - large scripted 2: winner "nation-2" -> "nation-1", noPay 4 -> 0, submitted 594 -> 462
  - large scripted 3: winner "nation-1" -> "nation-2", noPay 3 -> 0, submitted 540 -> 591, townOffered 26 -> 0, townDelivered 12 -> 0, computerTownDelivered 12 -> 0
  - large scripted 4: winner "nation-1" -> "nation-2", noPay 3 -> 0, submitted 490 -> 529, townOffered 28 -> 36, townDelivered 15 -> 22, computerTownDelivered 15 -> 22
  - large scripted 5: submitted 597 -> 576, townOffered 14 -> 0, townDelivered 14 -> 0
  - large scripted 6: submitted 409 -> 436
  - large scripted 7: winner "nation-1" -> "nation-2", submitted 540 -> 553, townOffered 45 -> 15, townDelivered 21 -> 15, computerTownDelivered 20 -> 15
  - large scripted 8: turns 40 -> 30, submitted 563 -> 434
  - large scripted 9: winner "nation-2" -> "nation-1", noPay 3 -> 4, townOffered 0 -> 20, townDelivered 0 -> 20, computerTownDelivered 0 -> 20
  - large scripted 10: submitted 568 -> 576, townOffered 16 -> 0
  - large scripted 11: submitted 587 -> 552
  - large scripted 12: winner "nation-1" -> "nation-2", submitted 556 -> 572
  - large diplomat 1: turns 30 -> 40, noPay 3 -> 0, submitted 453 -> 521
  - large diplomat 2: turns 30 -> 40, winner "nation-2" -> "nation-1", peacefulWin false -> true, noPay 1 -> 0, submitted 463 -> 461
  - large diplomat 3: noPay 3 -> 0, submitted 516 -> 572, townOffered 26 -> 0, townDelivered 10 -> 0, computerTownDelivered 10 -> 0
  - large diplomat 4: noPay 1 -> 0, submitted 494 -> 535, townOffered 28 -> 36, townDelivered 16 -> 13, computerTownDelivered 16 -> 13
  - large diplomat 5: noPay 1 -> 0, submitted 597 -> 577
  - large diplomat 6: winner "nation-1" -> "nation-2", peacefulWin true -> false, submitted 519 -> 568, townOffered 10 -> 0, townDelivered 8 -> 0, computerTownDelivered 8 -> 0
  - large diplomat 7: submitted 588 -> 600, townOffered 26 -> 9
  - large diplomat 8: winner "nation-1" -> "nation-2", peacefulWin true -> false, submitted 584 -> 577, townOffered 79 -> 5, townDelivered 64 -> 5
  - large diplomat 9: submitted 519 -> 584
  - large diplomat 10: noPay 3 -> 0, submitted 568 -> 570, townOffered 16 -> 0
  - large diplomat 11: submitted 586 -> 563
  - large diplomat 12: noPay 0 -> 3, submitted 529 -> 575
- `tests/engine/scriptedInfluence.test.ts` (FR-542): the recruit's price reads the level's floor, $3,000 (`SCRIPTED_GARRISON`
  $2,500 + $500) -> $2,500 (Normal's $2,000); the training example $1,500 trains 1 -> $4,500 recruits Grenadiers ($1,000)
  and trains 1 ($4,499 none), since FR-988 keeps the next recruit's $2,500. The real games move to the app's game: the
  pre-meeting grant example seed 13 -> 1 (seed 13 pays its first grant on turn 39): embassy 17, pact 18, grant 28
  unchanged, turn-30 vote 0, Sundmark's points 44 -> 45; "commerce and a pact without a grant" seed 1 -> 7 (seed 1 now
  pays the turn-28 grant): embassy 17 -> 18, pact 18 -> 19, votes {10:0, 20:1, 30:0, 40:2} -> {10:0, 20:1, 30:1, 40:2},
  turn-10 cell `['province-minor-2']` unchanged.
- `tests/store/historicalSaveSize.test.ts` (FR-357): the turns played after loading a historical save plan with Normal's
  tuned row; the saved turns replay unchanged (T11 stays 111690, +2370). Continent T40 204555 -> 207464 characters,
  replay overhead 10830 -> 10958; Large seed 1 T40 250522 -> 252520, overhead 14080 -> 14063; after T40 255877 ->
  253366, overhead 14117 -> 14064. All well under the 2,000,000 budget.

Kept on edition 1 (old-save replay): the FR-464 two-islands golden (`tests/engine/scriptedGame.ts` `play` defaults to
edition 1), FR-215's frozen M4 seams, the save and replay tests.

## Evidence

Commits: 4d76329 (Normal's row and its unit tests), 62f9c01 (the sims on the app's game, pins re-recorded), then this
journal and the docs. The gate ran with the probes (`tests/probe/`, never committed) moved out of the worktree.

| Claim | Command | Result (quoted) |
|---|---|---|
| Before: `BEFORE_TUNING` on the app's game misses FR-487 war, FR-488, FR-497 no-pay and FR-929 on Normal | probe `tests/probe/tune2.test.ts` (not committed), 24 idle / 12 aggressor / 24 trader seeds | FR-487 war 17 of 24, FR-488 12, FR-497 idle no-pay 2, Normal unsound 2, diplomat 16 (floor table above) |
| FR-985 to FR-991, FR-993, FR-996 | `npx vitest run tests/engine/computerSettings.test.ts tests/engine/scriptedWar.test.ts` (in the touched run) | `✓ tests/engine/computerSettings.test.ts (37 tests)`, `✓ tests/engine/scriptedWar.test.ts (37 tests)`; `✓ … FR-996 a Normal game whose computer played the row before tuning 2 replays from its order log to the…` |
| FR-992 to FR-995: the moved sims and their pins | the touched tests (12 files, below) | `Test Files 12 passed (12)`, `Tests 370 passed (370)`, `Duration 147.58s` |
| FR-994 Normal's diplomat | same run | `✓ … Testland wins by Council by turn 40 in 13/24 games (FR-545 restated by FR-994: 10 to 14/24 on Normal; …` |
| FR-995 bands and sim time per test | `tests/engine/sim/difficultyLevels.test.ts` (in the touched run, 12 files in parallel) | Easy `24802ms`, Hard `25509ms`, Normal `25613ms`, Normal idle `5979ms`, B-A08 `4942ms`; alone 22.0 s, 23.1 s, 20.4 s |
| M13 floors held (FR-484 to FR-489, FR-493, FR-497, FR-538, FR-539, FR-541, FR-542, FR-546) | `tests/engine/sim/m13Acceptance.test.ts` (in the touched run) | `✓ tests/engine/sim/m13Acceptance.test.ts (42 tests)`; FR-487 war 22 and FR-539 Board 18 at their bar (T-026) |
| FR-597 Random, 72 records | `tests/engine/sim/randomMaps.test.ts` | `✓ tests/engine/sim/randomMaps.test.ts (73 tests)` |
| FR-542 real games, FR-357 sizes | `tests/engine/scriptedInfluence.test.ts tests/store/historicalSaveSize.test.ts` | `✓ … scriptedInfluence.test.ts (41 tests)`, `✓ … historicalSaveSize.test.ts (18 tests)` |
| Full suite | `npm test` | `Test Files 278 passed (278)`, `Tests 5516 passed (5516)`, `Duration 301.71s` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Build | `npm run build` (turbopack root `/home/user` for the run, then reverted) | `✓ Compiled successfully in 8.2s`, route `/` 228 kB, exit 0 |

## Integration gate (2026-12-08, orchestrator)

Review (Opus high): no blocker; follow-up c84f2f5 (FR-986, FR-991 tests, BACKLOG notes).

| Claim | Command | Result (quoted) |
|---|---|---|
| e2e | `npx playwright test -c pw.local.config.ts --workers=2` | `215 passed (9.6m)` |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |

FR ids renumbered at the merge with main (2026-12-08): the art handoff thread took FR-950 to FR-964 first, so this
pass's FR-949 to FR-960 are now FR-985 to FR-996 (949 -> 985, ..., 960 -> 996) in code, tests and docs.

After merging main (PR 132, 133): `npm test` `Test Files  281 passed (281)`, `Tests  5567 passed (5567)`; tsc, eslint clean;
build ok; Playwright `230 passed (9.1m)`.
