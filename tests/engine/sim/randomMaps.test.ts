import { afterAll, describe, expect, it } from 'vitest';
import { setImmediate as yieldToRunner } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { computerOrders } from '@/engine/ai/players';
import { capitalComponent, yieldOf } from '@/engine/ai/railPlan';
import { collectingHub } from '@/engine/systems/logisticsSystem';
import type { GameState } from '@/types/GameState';
import { ORIGINAL_COUNCIL_TURN_LIMIT } from '@/engine/newGame';
import { turnLimitOf } from '@/engine/turn/gameOver';
import { atTurn, runGame } from './harness';
import { COMPUTER_ID, HUMAN_ID } from './humans';
import baseline from './randomMapsBaseline.json';

// FR-1459 (land edition 7, 2026-12-25) re-recorded FR-597: both sizes are natural land with every resource, so all 72 rows
// changed. No rejection, violation, changed scripted plan, starvation or unpaid idle disband. Per group, old -> new,
// unpaid disbands / games the human (nation-1) wins / peaceful diplomat wins: standard idle 0/0/0 -> 0/0/0, scripted
// 3/2/0 -> 3/7/0, diplomat 7/1/1 -> 0/5/5; large idle 0/0/0 -> 0/0/0, scripted 6/4/0 -> 11/5/0, diplomat 6/2/2 -> 8/7/7.
// The computer's mean score at turn 40 in the idle games: standard 972 -> 1062, large 1089 -> 1133. More seeds and what is
// left for the tuning phase: BACKLOG T-075.
//
// T2 (FR-1125, FR-1273 to FR-1275, 2026-12-12) re-recorded FR-597: Great Power deals settle at this turn's clearing price
// (rules revision j25), Normal's computer stands its late offers to the person everywhere and Normal's and Hard's computers
// recruit above $1,500 (was $2,000). Prices, treasuries and so every later Order move, so all 72 rows changed.
// No rejection, violation or idle no-pay disband. No-pay disbands (every nation's) 16 -> 22; the diplomat person's own:
// standard diplomat 3 lost one on turn 11 (none before). Winners changed in 12 games; the diplomat person's peaceful wins
// standard 1 -> 4 of 12, large 2 -> 3 of 12. Per-row changes:
// standard idle 1: firstCapture 32 -> 25, compulsory 0 -> 1, scores [461,667,1061] -> [460,564,1023], submitted 512 -> 544, townDelivered 14 -> 9, computerTownDelivered 14 -> 9
// standard idle 2: firstCapture 28 -> 23, scores [449,599,841] -> [428,519,832], submitted 556 -> 571, townOffered 20 -> 18, townDelivered 8 -> 9, computerTownDelivered 8 -> 9
// standard idle 3: firstCapture 25 -> 22, scores [495,590,1014] -> [500,577,960], submitted 528 -> 563, townDelivered 14 -> 6, computerTownDelivered 14 -> 6
// standard idle 4: firstPact 35 -> 36, scores [486,652,993] -> [494,601,963], submitted 507 -> 511
// standard idle 5: firstCapture 29 -> 25, compulsory 0 -> 1, scores [428,569,994] -> [408,539,971], submitted 550 -> 568, townDelivered 7 -> 4, computerTownDelivered 7 -> 4
// standard idle 6: firstCapture 34 -> 29, scores [476,722,964] -> [475,720,1075], submitted 528 -> 524
// standard idle 7: firstCapture 29 -> 26, scores [475,692,1233] -> [494,649,1131], submitted 534 -> 541
// standard idle 8: compulsory 0 -> 1, scores [441,599,931] -> [450,569,943], submitted 530 -> 533, townDelivered 13 -> 17, computerTownDelivered 13 -> 17
// standard idle 9: firstCapture 28 -> 24, firstPact null -> 38, compulsory 0 -> 1, scores [504,647,1129] -> [502,623,928], submitted 532 -> 537
// standard idle 10: firstCapture 25 -> 30, scores [482,646,1003] -> [484,725,1055], submitted 497 -> 487
// standard idle 11: firstCapture 21 -> 27, scores [457,598,941] -> [456,667,1013], submitted 536 -> 540
// standard idle 12: firstCapture 26 -> 23, compulsory 1 -> 0, scores [457,572,846] -> [449,580,860], submitted 519 -> 526
// standard scripted 1: submitted 525 -> 537, townDelivered 14 -> 13, computerTownDelivered 14 -> 13
// standard scripted 2: submitted 522 -> 503, townOffered 19 -> 18, townDelivered 6 -> 8, computerTownDelivered 6 -> 8
// standard scripted 3: submitted 600 -> 563, townDelivered 10 -> 12, computerTownDelivered 10 -> 12
// standard scripted 4: submitted 535 -> 565
// standard scripted 5: submitted 501 -> 527, townOffered 21 -> 16, townDelivered 14 -> 7, computerTownDelivered 14 -> 7
// standard scripted 6: winner "nation-1" -> "nation-2", submitted 508 -> 494, townDelivered 15 -> 13
// standard scripted 7: submitted 528 -> 525
// standard scripted 8: submitted 556 -> 538, townDelivered 17 -> 13, computerTownDelivered 17 -> 13
// standard scripted 9: winner "nation-1" -> "nation-2", submitted 510 -> 514
// standard scripted 10: winner "nation-1" -> "nation-2", submitted 490 -> 514
// standard scripted 11: submitted 469 -> 503
// standard scripted 12: submitted 497 -> 536
// standard diplomat 1: winner "nation-2" -> "nation-1", peacefulWin false -> true, submitted 517 -> 558, townDelivered 13 -> 12, computerTownDelivered 13 -> 12
// standard diplomat 2: submitted 522 -> 506, townOffered 19 -> 18, townDelivered 6 -> 8, computerTownDelivered 6 -> 8
// standard diplomat 3: noPay 0 -> 1, submitted 527 -> 565, townDelivered 14 -> 11, computerTownDelivered 14 -> 11, humanNoPayTurns [] -> [11]
// standard diplomat 4: winner "nation-2" -> "nation-1", peacefulWin false -> true, noPay 3 -> 2, submitted 545 -> 547
// standard diplomat 5: submitted 555 -> 546, townDelivered 10 -> 13, computerTownDelivered 10 -> 13
// standard diplomat 6: winner "nation-2" -> "nation-1", peacefulWin false -> true, submitted 505 -> 494, townOffered 26 -> 28, townDelivered 12 -> 14
// standard diplomat 7: submitted 528 -> 548
// standard diplomat 8: submitted 556 -> 544, townDelivered 6 -> 7, computerTownDelivered 6 -> 7
// standard diplomat 9: submitted 570 -> 497
// standard diplomat 10: winner "nation-1" -> "nation-2", peacefulWin true -> false, submitted 498 -> 527
// standard diplomat 11: winner "nation-2" -> "nation-1", peacefulWin false -> true, noPay 0 -> 4, submitted 547 -> 522
// standard diplomat 12: submitted 497 -> 536
// large idle 1: firstCapture 26 -> 22, scores [446,603,1109] -> [463,633,1114], submitted 549 -> 567
// large idle 2: scores [507,794,1209] -> [506,802,1158], submitted 450 -> 452
// large idle 3: firstCapture 19 -> 23, firstPact null -> 39, compulsory 0 -> 1, scores [485,604,1165] -> [504,660,1207], submitted 611 -> 582
// large idle 4: scores [522,636,1312] -> [487,645,1270], submitted 592 -> 573, townOffered 0 -> 36, townDelivered 0 -> 3, computerTownDelivered 0 -> 3
// large idle 5: scores [501,625,1051] -> [499,610,1129], submitted 549 -> 579, townDelivered 2 -> 1, computerTownDelivered 2 -> 1
// large idle 6: scores [545,637,1126] -> [545,638,1154], submitted 589 -> 573
// large idle 7: firstCapture 19 -> 18, compulsory 0 -> 1, scores [518,646,1227] -> [472,630,1233], submitted 574 -> 599, townOffered 13 -> 0
// large idle 8: scores [511,703,916] -> [511,665,791], submitted 563 -> 544
// large idle 9: firstCapture 29 -> 20, scores [497,614,1112] -> [522,649,1099], submitted 522 -> 588
// large idle 10: firstCapture 20 -> 23, firstPact 35 -> 34, compulsory 0 -> 1, scores [435,599,1104] -> [416,688,1184], submitted 589 -> 588
// large idle 11: firstPact 38 -> null, earned 1 -> 0, compulsory 0 -> 1, scores [539,746,1109] -> [538,745,1111], submitted 556 -> 548
// large idle 12: firstCapture 38 -> 19, scores [485,782,1190] -> [519,595,1057], submitted 488 -> 552
// large scripted 1: submitted 518 -> 578
// large scripted 2: submitted 463 -> 499
// large scripted 3: submitted 599 -> 591
// large scripted 4: submitted 538 -> 547, townOffered 36 -> 32, townDelivered 22 -> 10, computerTownDelivered 22 -> 10
// large scripted 5: submitted 577 -> 571
// large scripted 6: submitted 445 -> 459
// large scripted 7: submitted 554 -> 524, townOffered 15 -> 0, townDelivered 15 -> 0, computerTownDelivered 15 -> 0
// large scripted 8: turns 30 -> 40, submitted 436 -> 554
// large scripted 9: noPay 4 -> 0, submitted 519 -> 538, townOffered 20 -> 0, townDelivered 20 -> 0, computerTownDelivered 20 -> 0
// large scripted 10: winner "nation-1" -> "nation-2", submitted 572 -> 591
// large scripted 11: noPay 0 -> 6, submitted 551 -> 524
// large scripted 12: submitted 573 -> 580
// large diplomat 1: submitted 527 -> 589
// large diplomat 2: noPay 0 -> 3, submitted 462 -> 496
// large diplomat 3: submitted 580 -> 606
// large diplomat 4: submitted 539 -> 550, townOffered 36 -> 32, townDelivered 13 -> 6, computerTownDelivered 13 -> 6
// large diplomat 5: submitted 578 -> 597
// large diplomat 6: winner "nation-2" -> "nation-1", peacefulWin false -> true, submitted 583 -> 563, townOffered 0 -> 39
// large diplomat 7: winner "nation-2" -> "nation-1", peacefulWin false -> true, submitted 610 -> 585, townOffered 9 -> 0
// large diplomat 8: submitted 578 -> 583, townOffered 5 -> 6, townDelivered 5 -> 6
// large diplomat 9: noPay 3 -> 0, submitted 601 -> 591
// large diplomat 10: winner "nation-1" -> "nation-2", peacefulWin true -> false, submitted 572 -> 592
// large diplomat 11: submitted 557 -> 586
// large diplomat 12: submitted 577 -> 587
//
// T1 (FR-1270, FR-1271, 2026-12-12) re-recorded FR-597: the app's game regrows militia (FR-1191, one a province every 8
// turns up to the start quota), so wars on minors take longer and the computer's later Orders move. No rejection, violation
// or idle no-pay disband; the other 58 games matched. Per-row changes:
// standard idle 2: firstCapture 26 -> 28, scores [449,599,870] -> [449,599,841], submitted 566 -> 556, townDelivered 10 -> 8, computerTownDelivered 10 -> 8
// standard scripted 2: submitted 523 -> 522, townDelivered 7 -> 6, computerTownDelivered 7 -> 6
// standard scripted 6: submitted 502 -> 508
// standard scripted 7: submitted 534 -> 528
// standard diplomat 2: townDelivered 7 -> 6, computerTownDelivered 7 -> 6
// standard diplomat 3: submitted 534 -> 527
// standard diplomat 5: submitted 556 -> 555, townDelivered 9 -> 10, computerTownDelivered 9 -> 10
// standard diplomat 7: submitted 530 -> 528
// standard diplomat 10: submitted 511 -> 498
// large idle 1: firstCapture 25 -> 26, scores [446,608,1049] -> [446,603,1109], submitted 557 -> 549
// large idle 12: firstCapture 36 -> 38, scores [485,782,1140] -> [485,782,1190], submitted 492 -> 488
// large scripted 4: submitted 533 -> 538
// large scripted 10: submitted 582 -> 572
// large diplomat 11: submitted 564 -> 557
//
// D2 (FR-1031 to FR-1035, 2026-12-09) re-recorded FR-597: the computer now offers the person its surplus lumber, steel and
// raw inputs the person bid for last turn and counts the person's offers of raw inputs in its bids, so it submits a few more
// Orders in the games of the scripted and diplomat persons (the idle rows did not move). Units sold between the Great Powers:
// standard scripted 0 -> 3 (3 games), every other group 0 -> 0; no-pay disbands (every nation's) standard scripted 6 -> 3,
// every other group unchanged; no rejection, violation or idle no-pay disband. Per-row changes:
// standard scripted 1: submitted 519 -> 525
// standard scripted 3: noPay 3 -> 0, submitted 535 -> 600, townDelivered 14 -> 10, computerTownDelivered 14 -> 10
// standard scripted 4: submitted 531 -> 535
// standard scripted 5: submitted 494 -> 501
// standard scripted 9: submitted 506 -> 510
// standard scripted 10: submitted 521 -> 490
// standard diplomat 1: submitted 514 -> 517
// standard diplomat 4: submitted 540 -> 545
// standard diplomat 5: submitted 555 -> 556
// standard diplomat 7: submitted 527 -> 530
// standard diplomat 9: submitted 568 -> 570
// standard diplomat 10: submitted 501 -> 511
// large scripted 1: submitted 515 -> 518
// large scripted 3: submitted 592 -> 599
// large scripted 4: submitted 530 -> 533
// large scripted 6: submitted 437 -> 445
// large scripted 8: submitted 435 -> 436
// large scripted 9: submitted 514 -> 519
// large scripted 10: submitted 578 -> 582
// large diplomat 1: submitted 522 -> 527
// large diplomat 3: submitted 575 -> 580
// large diplomat 4: submitted 536 -> 539
// large diplomat 6: submitted 574 -> 583
// large diplomat 7: submitted 605 -> 610
// large diplomat 8: submitted 578 -> 579
// large diplomat 9: submitted 600 -> 601
// large diplomat 12: submitted 576 -> 577
// Review of D2 (2026-12-09: surplus offers keep the plan's reserves and the ore its bids pair with, FR-1032 counts only
// unsold offers, the world pair loop keeps the food rail's floor): large diplomat 8: submitted 579 -> 578 (one offer fewer);
// every other row unchanged.
//
// FR-616 re-measured FR-597 after port fishing changed freight, food supply and subsequent computer Orders.
// Each row lists the exact changed fields; scores are at turns 15, 25 and 40. The other 45 games matched.
// standard idle 1: scores [476,717,1108] -> [476,717,1068]
// standard idle 2: scores [465,680,1093] -> [465,680,1162]
// standard idle 3: firstCapture 33 -> 35, scores [444,693,971] -> [444,693,1059]
// standard idle 4: winner nation-2 -> nation-1, firstCapture 36 -> null, scores [462,672,1007] -> [462,649,1032]
// standard idle 5: scores [484,555,860] -> [484,562,820]
// standard idle 6: firstCapture null -> 37, compulsory 3 -> 0, scores [471,723,1106] -> [471,723,1122]
// standard idle 7: scores [477,595,1131] -> [477,635,1064]
// standard idle 12: scores [475,708,1265] -> [475,715,1200]
// standard scripted 4: winner nation-1 -> nation-2
// standard scripted 5: winner nation-1 -> nation-2
// standard diplomat 2: winner nation-2 -> nation-1, peacefulWin false -> true
// standard diplomat 6: winner nation-2 -> nation-1, peacefulWin false -> true
// standard diplomat 10: winner nation-1 -> nation-2, peacefulWin true -> false
// large idle 1: scores [472,660,1009] -> [472,660,984]
// large idle 2: scores [503,664,1238] -> [503,664,1271]
// large idle 4: firstCapture 35 -> 40, scores [503,688,1225] -> [503,688,1276]
// large idle 6: firstCapture 30 -> 38, scores [494,717,1217] -> [502,746,1138]
// large idle 8: scores [453,620,null] -> [453,615,null]
// large idle 9: firstCapture 37 -> 30, scores [500,667,1189] -> [500,657,1278]
// large idle 10: firstCapture 26 -> 25, firstPact null -> 29, compulsory 0 -> 1, scores [505,623,1302] -> [505,652,1239]
// large idle 11: scores [457,624,1218] -> [457,623,1203]
// large idle 12: firstCapture 31 -> null, compulsory 0 -> 3, scores [479,653,1235] -> [479,653,1349]
// large scripted 5: turns 30 -> 40
// large scripted 7: winner nation-2 -> nation-1
// large scripted 12: winner nation-2 -> nation-1
// large diplomat 5: turns 30 -> 40
// large diplomat 10: winner nation-2 -> nation-1, peacefulWin false -> true
//
// FR-627 / FR-628, M18h -> towns-first M18i. Town materials/goods displaced automatic raw and Fish freight.
// Changed warehouse inputs and sale income affected later plans, scores, diplomacy and payroll.
// Twelve original fixture rows moved; 20 games changed a prior campaign measurement, and 28 delivered new town freight.
// Totals: both owners 0 -> 344 delivered (778 offered), computer 0 -> 190, games delivering 0 -> 28,
// accepted computer Orders 37,557 -> 37,522 (zero rejected), unpaid disbands 50 -> 51 (idle zero).
// Standard diplomat 3: on turns 11 and 12 Fabric displaced Grain, enabling a turn-14 Clothing sale ($0 -> $800).
// The new depot/rail completed on turns 18/19; turn-21 closing cash fell $283 -> $76 before upkeep.
// Standard diplomat 3: unpaid human disband turns [24,25] -> [22,23,24]. On turn 24 Testland had $1 for $25 upkeep.
// Per-game changes below; scores are at turns 15, 25 and 40.
// standard idle 2: submitted 523 -> 516, townDelivered 0 -> 12, computerTownDelivered 0 -> 12, scores [465,680,1162] -> [465,680,1141]
// standard idle 4: townDelivered 0 -> 21, computerTownDelivered 0 -> 21, scores [462,649,1032] -> [462,649,1120]
// standard idle 8: submitted 492 -> 457, firstCapture 36 -> null, captures 1 -> 0, firstPact null -> 39, townDelivered 0 -> 9, computerTownDelivered 0 -> 9, compulsory 0 -> 3, scores [452,681,1072] -> [452,681,1177]
// standard scripted 1: townDelivered 0 -> 2
// standard scripted 3: submitted 498 -> 499, townDelivered 0 -> 20, computerTownDelivered 0 -> 5, scores [433,715,1079] -> [433,715,1033]
// standard scripted 4: submitted 511 -> 515, townDelivered 0 -> 22, computerTownDelivered 0 -> 22, scores [487,706,1029] -> [487,706,1089]
// standard scripted 6: townDelivered 0 -> 8
// standard scripted 8: townDelivered 0 -> 4, computerTownDelivered 0 -> 4
// standard scripted 11: winner "nation-1" -> "nation-2", submitted 508 -> 507, townDelivered 0 -> 12, compulsory 1 -> 2, peacefulWin true -> false
// standard diplomat 1: townDelivered 0 -> 2
// standard diplomat 3: submitted 498 -> 499, noPay 2 -> 3, townDelivered 0 -> 13, computerTownDelivered 0 -> 1, scores [433,714,1080] -> [433,714,1108]
// standard diplomat 4: townDelivered 0 -> 4, computerTownDelivered 0 -> 4, scores [443,662,1155] -> [443,662,1162]
// standard diplomat 6: townDelivered 0 -> 9
// standard diplomat 8: submitted 488 -> 493, firstCapture null -> 39, captures 0 -> 1, townDelivered 0 -> 15, computerTownDelivered 0 -> 10, scores [490,751,1263] -> [490,751,1254]
// standard diplomat 11: winner "nation-1" -> "nation-2", submitted 534 -> 528, townDelivered 0 -> 15, peacefulWin true -> false, scores [437,583,835] -> [437,583,879]
// large idle 1: submitted 593 -> 586, townDelivered 0 -> 8, computerTownDelivered 0 -> 8, scores [472,660,984] -> [472,660,1024]
// large idle 3: submitted 513 -> 548, firstCapture null -> 35, captures 0 -> 1, townDelivered 0 -> 11, computerTownDelivered 0 -> 11, compulsory 3 -> 0, scores [495,747,1276] -> [495,746,1261]
// large idle 6: townDelivered 0 -> 3, computerTownDelivered 0 -> 3, scores [502,746,1138] -> [502,746,1147]
// large idle 10: submitted 567 -> 557, townDelivered 0 -> 1, computerTownDelivered 0 -> 1, scores [505,652,1239] -> [505,652,1234]
// large scripted 1: townDelivered 0 -> 2
// large scripted 3: winner "nation-2" -> "nation-1", submitted 536 -> 540, firstCapture 39 -> 36, earned 1 -> 0, townDelivered 0 -> 12, computerTownDelivered 0 -> 12, peacefulWin false -> true, scores [495,705,1261] -> [495,733,1289]
// large scripted 4: townDelivered 0 -> 15, computerTownDelivered 0 -> 15, scores [484,705,1277] -> [484,705,1328]
// large scripted 5: townDelivered 0 -> 14
// large scripted 7: winner "nation-1" -> "nation-2", submitted 535 -> 534, townDelivered 0 -> 18, computerTownDelivered 0 -> 18, scores [453,692,1162] -> [453,692,1237]
// large diplomat 3: submitted 529 -> 516, firstCapture 39 -> null, captures 1 -> 0, townDelivered 0 -> 10, computerTownDelivered 0 -> 10, compulsory 0 -> 3, scores [495,705,1206] -> [495,733,1335]
// large diplomat 4: townDelivered 0 -> 16, computerTownDelivered 0 -> 16, scores [484,705,1224] -> [484,705,1248]
// large diplomat 6: townDelivered 0 -> 8, computerTownDelivered 0 -> 8
// large diplomat 8: winner "nation-2" -> "nation-1", submitted 578 -> 573, townDelivered 0 -> 58, peacefulWin false -> true, scores [479,600,915] -> [479,600,917]

// FR-627 / FR-628: the six groups aggregate the same per-seed freight changes.
// standard idle: submitted 6169 -> 6127, firstCapture.reached 5 -> 4, firstCapture.median 35 -> 32.5, pacts 2 -> 3, compulsoryGames 6 -> 7, compulsoryVotes 14 -> 17, towns.delivered 0 -> 42, towns.games 0 -> 3, score40.median 1061.5 -> 1066
// standard scripted: submitted 6000 -> 6004, compulsoryVotes 14 -> 15, peacefulWins 4 -> 3, towns.delivered 0 -> 68, towns.games 0 -> 6, score40.min 1029 -> 1033
// standard diplomat: noPay 9 -> 10, firstCapture.reached 3 -> 4, firstCapture.median 32 -> 35.5, peacefulWins 6 -> 5, towns.delivered 0 -> 58, towns.games 0 -> 6, score40.min 835 -> 879
// large idle: submitted 6538 -> 6556, firstCapture.reached 10 -> 11, firstCapture.median 26 -> 27, compulsoryGames 6 -> 5, compulsoryVotes 10 -> 7, towns.delivered 0 -> 23, towns.games 0 -> 4, score40.min 984 -> 1024, score40.median 1255 -> 1247.5
// large scripted: submitted 6506 -> 6509, earnedGames 6 -> 5, earnedVotes 6 -> 5, peacefulWins 3 -> 4, towns.delivered 0 -> 61, towns.games 0 -> 5, score40.median 1221 -> 1231
// large diplomat: submitted 6404 -> 6386, firstCapture.reached 9 -> 8, firstCapture.median 26 -> 25, compulsoryGames 3 -> 4, compulsoryVotes 6 -> 9, peacefulWins 2 -> 3, towns.delivered 0 -> 92, towns.games 0 -> 4, score40.min 915 -> 917, score40.median 1242.5 -> 1264.5
//
// FR-627 / FR-628, Task 60 (merged M18i -> per-offer cars). The scripted economy now gives its cars to each town offer
// in province and chain order instead of one combined commodity want. Only one of the 72 games moved:
// large diplomat 8: submitted 573 -> 577, townDelivered 58 -> 64 (Testland's own towns), scores [479,600,917] -> [479,600,907].
// On turn 31 Testland's province-nation-1-4 town ships its Fabric before its second Lumber: delivered Fabric 0 -> 1, Lumber 2 -> 1.
// Group large diplomat: submitted 6386 -> 6390, towns.delivered 92 -> 98, score40.min 917 -> 907.
// Totals: delivered 344 -> 350 of 778 offered (28 games, computer still 190), accepted computer Orders 37,522 -> 37,526.

// FR-688 / FR-689 (rules revision "conquest", 2026-12-02): a held capital collects the land around it and a Minor
// Nation's land taken by force goes back to level 0. Computer conquests of minors now feed freight; 32 of 72 rows moved,
// no rejection, violation, unpaid idle disband or starvation appeared (BACKLOG T-015). Scores at turns 15, 25 and 40.
// standard idle 3: scores [444,693,1059] -> [444,693,1063], submitted 502 -> 507
// standard idle 5: scores [484,562,820] -> [484,562,844], submitted 546 -> 545
// standard idle 6: scores [471,723,1122] -> [471,723,1140], submitted 514 -> 515
// standard idle 7: compulsory 0 -> 1, scores [477,635,1064] -> [477,635,1119], submitted 553 -> 546
// standard scripted 7: submitted 430 -> 439
// standard diplomat 7: submitted 430 -> 440
// standard diplomat 11: submitted 528 -> 522
// large idle 1: scores [472,660,1024] -> [472,660,1056], submitted 586 -> 593, townDelivered 8 -> 6, computerTownDelivered 8 -> 6
// large idle 2: scores [503,664,1271] -> [503,664,1189], submitted 603 -> 610
// large idle 3: scores [495,746,1261] -> [495,746,1260], submitted 548 -> 549, townDelivered 11 -> 10, computerTownDelivered 11 -> 10
// large idle 5: scores [458,628,1156] -> [458,628,1127], submitted 604 -> 612
// large idle 6: scores [502,746,1147] -> [502,746,1137]
// large idle 7: scores [472,681,null] -> [472,670,null], submitted 460 -> 458
// large idle 8: submitted 449 -> 459
// large idle 9: scores [500,657,1278] -> [500,657,1246], submitted 598 -> 608
// large idle 10: firstPact 29 -> 28, scores [505,652,1234] -> [505,652,1264], submitted 557 -> 610
// large idle 11: scores [457,623,1203] -> [457,623,1178], submitted 567 -> 604
// large scripted 1: submitted 575 -> 579
// large scripted 2: submitted 600 -> 594
// large scripted 5: submitted 588 -> 597
// large scripted 7: winner "nation-2" -> "nation-1", submitted 534 -> 540, townDelivered 18 -> 21, computerTownDelivered 18 -> 20
// large scripted 10: submitted 555 -> 568
// large scripted 11: submitted 591 -> 587
// large scripted 12: submitted 555 -> 556
// large diplomat 1: submitted 450 -> 453
// large diplomat 2: submitted 458 -> 463
// large diplomat 5: submitted 590 -> 597
// large diplomat 7: submitted 593 -> 588
// large diplomat 8: submitted 577 -> 584
// large diplomat 10: submitted 555 -> 568
// large diplomat 11: submitted 591 -> 586
// large diplomat 12: submitted 528 -> 529
//
// Tuning 2 (FR-992, FR-993; docs/journal/task-tuning-2.md): the harness plays the app's land edition (5) with the
// level's start, and the computer plays Normal's tuned row. All 72 rows moved (the per-row old -> new is in the journal).
// No rejection, violation, starvation or unpaid idle disband. Per group, unpaid disbands / peaceful diplomat wins /
// games the human (nation-1) wins: standard idle 0/0/3 -> 0/0/0, standard scripted 10/0/4 -> 6/0/5, standard diplomat
// 10/5/5 -> 3/1/1, large idle 0/0/0 -> 0/0/0, large scripted 16/0/7 -> 4/0/5, large diplomat 15/3/3 -> 6/2/2. Large
// scripted 6 and 8 end on turn 30 (a Council win), as no game did before.
//
// T5 (FR-1291 to FR-1294; docs/journal/task-tune-council.md): the harness plays the app's game with the original Council,
// so every game lasts 41 turns and its one meeting is turn 41 (was turns 10 to 40): all 72 rows moved (turns 40 -> 41,
// every game to the last turn; the final ballot read on turn 41). No rejection, violation, starvation, changed scripted
// plan or unpaid idle disband (with Normal's crunch sales from 16 turns before the end, large idle 2 lost 3 regiments on
// turn 27, so FR-1294 starts them 17 turns before). Unpaid disbands 22 -> 22 (the same rows). Winners moved: standard
// scripted 1 nation-1 -> nation-2, 10 nation-2 -> nation-1; standard diplomat 1, 4 and 11, large diplomat 7 nation-1 ->
// nation-2. Games the human wins per group: standard diplomat 4 -> 1, large diplomat 3 -> 2, the others unchanged.

const sizes = ['standard', 'large'] as const;
const policies = ['idle', 'scripted', 'diplomat'] as const;
type Size = typeof sizes[number];
type Policy = typeof policies[number];
const seeds = Array.from({ length: 12 }, (_, i) => i + 1);

function hasProductiveDepot(state: GameState): boolean {
  const network = state.transportNetwork.railroadNetworks?.[COMPUTER_ID];
  if (!network?.depots.some(d => d.isActive)) return false;
  const component = capitalComponent(state, COMPUTER_ID);
  const joined = new Set(network.depots.filter(d => d.isActive && component.has(`${d.x},${d.y}`))
    .map(d => `${d.x}-${d.y}`));
  return state.map.tiles.some(row => row.some(tile => {
    if (tile.ownerNationId !== COMPUTER_ID || !yieldOf(tile)) return false;
    const hub = collectingHub(state, COMPUTER_ID, tile.id);
    return hub?.kind === 'depot' && joined.has(hub.tileId);
  }));
}

function measure(size: Size, policy: Policy, seed: number) {
  let submitted = 0;
  let probes = 0;
  const changedPlans: number[] = [];
  let sick = 0;
  let starved = 0;
  let meals = 0;
  let firstDepot: number | null = null;
  let firstPact: number | null = null;
  let townOffered = 0;
  let townDelivered = 0;
  let computerTownDelivered = 0;
  const embassies = new Set<string>();
  const game = runGame({
    seed, world: 'random', randomMapSize: size, human: policy,
    observePlan(before, after, plan) {
      submitted += plan[COMPUTER_ID]?.length ?? 0;
      // 'before' conceals the entire private submission, including cash and stock reservations.
      if (policy === 'scripted' && before !== after) {
        probes++;
        if (!isDeepStrictEqual(computerOrders(before), plan)) changedPlans.push(before.turn);
      }
    },
    observe(registered, { events, state }, before) {
      if (before.turn === 1) {
        expect(before.worldId).toBe('random');
        expect(before.map.config.cols).toBe(size === 'standard' ? 30 : 40);
      }
      if (firstDepot === null && hasProductiveDepot(state)) firstDepot = before.turn;
      const free = new Set(registered.minorNations.filter(m => !m.colonyOf).map(m => m.id));
      for (const event of events) {
        // FR-628: every owner's town receipts, both Great Powers, and the computer's own deliveries.
        if (event.type === 'town-receipt') {
          for (const line of event.lines) {
            townOffered += line.offered;
            townDelivered += line.delivered;
            if (event.nationId === COMPUTER_ID) computerTownDelivered += line.delivered;
          }
        }
        if (event.type === 'workers-fed' && event.nationId === COMPUTER_ID) {
          meals++;
          sick += event.sick;
          starved += event.starved;
        }
        if (event.type === 'minor-colonised') free.delete(event.minorId);
        if (event.type !== 'overture-done' || event.nationId !== COMPUTER_ID || !free.has(event.targetId)) continue;
        if (event.overture === 'embassy') embassies.add(event.targetId);
        if (event.overture === 'pact' && embassies.has(event.targetId)) firstPact ??= before.turn;
      }
    },
  });
  const turns = game.turns;
  const last = turns.at(-1)!;
  // T5 (FR-1292): the harness plays the app's game, the original Council's one meeting on turn 41, its last
  const finalBallot = atTurn(game, turnLimitOf(game.final))?.council;
  const earned = finalBallot?.earnedMinorVotes[COMPUTER_ID];
  const allFreeVotes = finalBallot?.nominees.find(n => n.nationId === COMPUTER_ID)?.otherMinorNations;
  const captures = turns.flatMap(t => t.minorsColonised.filter(c => c.nationId === COMPUTER_ID).map(() => t.turn));
  const deliveries = turns.flatMap(t => t.greatPowerSales);
  const end = game.final.gameOver;
  return {
    seed, size, policy, turns: last.turn, reason: end ? end.reason ?? 'limit' : 'unfinished',
    winner: end?.winnerId ?? null, submitted, probes, changedPlans,
    rejections: turns.flatMap(t => t.ordersRejected.map(order => ({ turn: t.turn, ...order }))),
    violations: turns.flatMap(t => t.invariantViolations.map(message => ({ turn: t.turn, message }))),
    noPay: turns.flatMap(t => t.disbands).filter(d => d.reason === 'no-pay')
      .reduce((total, d) => total + d.count, 0),
    humanNoPayTurns: turns.filter(t => t.disbands.some(d => d.nationId === HUMAN_ID && d.reason === 'no-pay'))
      .map(t => t.turn),
    meals, sick, starved, firstDepot, firstCapture: captures[0] ?? null, captures: captures.length,
    deliveries: deliveries.length, units: deliveries.reduce((sum, sale) => sum + sale.amount, 0),
    firstPact, earned: earned ?? null, townOffered, townDelivered, computerTownDelivered,
    compulsory: earned !== undefined && allFreeVotes !== undefined ? allFreeVotes - earned : null,
    peacefulWin: end?.reason === 'council' && end.winnerId === HUMAN_ID &&
      !turns.some(t => t.warsDeclared.some(w => w.byId === HUMAN_ID)),
    scores: [15, 25, 40].map(turn => atTurn(game, turn)?.score[COMPUTER_ID] ?? null),
  };
}

type Result = ReturnType<typeof measure>;

function spread(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    reached: sorted.length,
    min: sorted[0] ?? null,
    median: sorted.length ? (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : null,
  };
}

for (const size of sizes) {
  for (const policy of policies) {
    describe(`FR-597 ${size} random, ${policy}`, () => {
      const gamesBySeed = new Map<number, Result>();
      it.each(seeds)('seed %i finishes with legal Orders, valid turns and fair information', async seed => {
        const game = measure(size, policy, seed);
        await yieldToRunner();
        gamesBySeed.set(seed, game);
        console.log('FR-597 game ' + JSON.stringify(game));
        expect(game.reason).not.toBe('unfinished');
        expect(game.turns).toBeLessThanOrEqual(ORIGINAL_COUNCIL_TURN_LIMIT);
        expect(game.submitted).toBeGreaterThan(0);
        expect(game.rejections).toEqual([]);
        expect(game.violations).toEqual([]);
        if (policy === 'idle') expect(game.noPay).toBe(0);
        if (policy === 'scripted') {
          expect(game.probes).toBeGreaterThan(0);
          expect(game.changedPlans).toEqual([]);
        }
        // The scripted partners offered finished goods and bid for inputs. Their observed zero
        // exchanges has no accepted floor. The fixture pins the accepted outcomes by seed.
        const expected = baseline[size][policy].find(row => row.seed === seed);
        expect(expected).toBeDefined();
        expect(game).toMatchObject(expected!);
      });
      afterAll(() => {
        const games = [...gamesBySeed.values()];
        const count = (predicate: (g: Result) => boolean) => games.filter(predicate).length;
        const sum = (pick: (g: Result) => number) => games.reduce((n, g) => n + pick(g), 0);
        const measured = (pick: (g: Result) => number | null) =>
          spread(games.map(pick).filter((n): n is number => n !== null));
        console.log('FR-597 group ' + JSON.stringify({
          size, policy, scheduled: seeds.length, completed: count(g => g.reason !== 'unfinished'),
          turns: sum(g => g.turns), submitted: sum(g => g.submitted), rejected: sum(g => g.rejections.length),
          violations: sum(g => g.violations.length), noPay: sum(g => g.noPay), probes: sum(g => g.probes),
          changedPlans: sum(g => g.changedPlans.length), sickGames: count(g => g.sick > 0),
          starvedGames: count(g => g.starved > 0), foodShortGames: count(g => g.sick + g.starved > 0),
          firstDepot: measured(g => g.firstDepot), firstCapture: measured(g => g.firstCapture),
          traded: count(g => g.units > 0), units: sum(g => g.units), pacts: count(g => g.firstPact !== null),
          reachedLimit: count(g => g.turns === ORIGINAL_COUNCIL_TURN_LIMIT), voted40: count(g => g.earned !== null),
          earnedGames: count(g => (g.earned ?? 0) > 0), earnedVotes: sum(g => g.earned ?? 0),
          compulsoryGames: count(g => (g.compulsory ?? 0) > 0), compulsoryVotes: sum(g => g.compulsory ?? 0),
          peacefulWins: count(g => g.peacefulWin),
          towns: { offered: sum(g => g.townOffered), delivered: sum(g => g.townDelivered), games: count(g => g.townDelivered > 0) },
          scores: [0, 1, 2].map(i => measured(g => g.scores[i])),
          early: games.filter(g => g.turns < ORIGINAL_COUNCIL_TURN_LIMIT).map(g => [g.seed, g.turns, g.reason, g.winner]),
        }));
      });
    });
  }
}

// Each seed test reconciles its own measurements to these same rows. The aggregate can run by name or on retry.
it('FR-628 towns deliver goods across the 72 generated games', () => {
  const games = sizes.flatMap(size => policies.flatMap(policy => {
    const rows = baseline[size][policy];
    expect(rows.map(row => row.seed)).toEqual(seeds);
    return rows;
  }));
  expect(games).toHaveLength(72);
  type Row = typeof games[number];
  const sum = (pick: (row: Row) => number) => games.reduce((total, row) => total + pick(row), 0);
  const towns = {
    offered: sum(g => g.townOffered), delivered: sum(g => g.townDelivered),
    gamesWithDelivery: games.filter(g => g.townDelivered > 0).length,
    computerDelivered: sum(g => g.computerTownDelivered),
  };
  console.log('FR-628 towns ' + JSON.stringify(towns));
  // FR-627 / FR-628: towns before automatic freight delivers 0 -> 344 units, including 0 -> 190 to the computer.
  // Task 60 per-offer cars (large diplomat 8): 344 -> 350.
  // FR-688 / FR-689: large idle 1 and 3 deliver 3 fewer computer town units, large scripted 7 two more: 190 -> 189.
  // Tuning 2 (FR-992, FR-993): the app's land and Normal's row: offered 778 -> 548, delivered 350 -> 272, games 28 -> 23,
  // to the computer 189 -> 240.
  // D4 (FR-1014 to FR-1020, Normal's row): delivered 272 -> 277, to the computer 240 -> 245 (standard idle 3 11 -> 14,
  // scripted 5 12 -> 14, diplomat 5 8 -> 9, diplomat 1 14 -> 13).
  // D2 (FR-1031 to FR-1035): delivered 277 -> 273, to the computer 245 -> 241 (standard scripted 3 14 -> 10: the computer's
  // trade with the scripted person changed its freight).
  // T1 (FR-1271, militia regrowth): delivered 273 -> 270, to the computer 241 -> 238 (standard idle 2 10 -> 8, scripted 2
  // 7 -> 6, diplomat 2 7 -> 6, diplomat 5 9 -> 10).
  // T2 (FR-1125, FR-1273 to FR-1275, deals at this turn's price): offered 548 -> 552, delivered 270 -> 202, games 23 -> 22,
  // to the computer 238 -> 169 (every row moved; listed at the top of this file). FR-628 has no floor beyond delivery.
  // T5 (FR-1291 to FR-1294, 41 turns, the original Council): offered 552 -> 593, delivered 202 -> 209, games 22 -> 20, to the
  // computer 169 -> 170.
  // FR-1459 (land edition 7): offered 593 -> 2592, delivered 209 -> 617, games 20 -> 48, to the computer 170 -> 315.
  expect(towns).toEqual({ offered: 2592, delivered: 617, gamesWithDelivery: 48, computerDelivered: 315 });
  // The freight changes alter subsequent plans and available payroll. Each seed above checks zero refused Orders.
  // FR-627 / FR-628: 37,557 -> 37,522 accepted computer Orders; Task 60 per-offer cars (large diplomat 8): 37,522 -> 37,526.
  // FR-688 / FR-689: conquered land feeds the computer's freight and later Orders: 37,526 -> 37,717.
  // Tuning 2 (FR-992, FR-993): 37,717 -> 38,470.
  // D4 (FR-1014 to FR-1020): 38,470 -> 38,602: +1 in most games (the guard Order alone), -7 to +16 where the war fleet,
  // the guard and the General change the plan. FR-1023 (no war fleet the treasury cannot pay the army beside): 38,602 ->
  // 38,597 (standard idle 11 540 -> 536, its computer's score 926 -> 941; standard diplomat 11 548 -> 547).
  // D2 (FR-1031 to FR-1035): 38,597 -> 38,737: the computer's surplus offers to the scripted and diplomat persons (27 rows,
  // -31 to +65, listed at the top of this file); the idle games unchanged. Review of D2: 38,737 -> 38,736 (large diplomat 8).
  // T1 (FR-1271, militia regrowth): 38,736 -> 38,678 (13 rows, -13 to +6, listed at the top of this file).
  // T2 (FR-1125, FR-1273 to FR-1275): 38,678 -> 39,380 (all 72 rows, -73 to +118, listed at the top of this file).
  // T5 (FR-1291 to FR-1294): 39,380 -> 40,361 (all 72 rows: a 41st turn, and the original Council's calendar).
  // FR-1459 (land edition 7): 40,361 -> 40,773.
  expect(sum(g => g.submitted)).toBe(40_773);
  // FR-627 / FR-628: 50 -> 51 unpaid disbands; tuning 2 (FR-992, FR-993): 51 -> 19 (none in an idle game); D2: 19 -> 16
  // (standard scripted 3 3 -> 0). T2 (deals at this turn's price): 16 -> 22 (standard diplomat 3 0 -> 1, 4 3 -> 2, 11 0 -> 4;
  // large scripted 9 4 -> 0, 11 0 -> 6; large diplomat 2 0 -> 3, 9 3 -> 0; none in an idle game). T5: 22 -> 22, the same rows.
  // FR-1459 (land edition 7): 22 -> 22, other rows.
  expect(sum(g => g.noPay)).toBe(22);
});
