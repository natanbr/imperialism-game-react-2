# Journal

## Resuming here

- **Less on the map, the selected unit outlined** on `claude/project-thread-kncss5` (2027-01-02, owner's comments on the differences BAR-2, MAP-10, MAP-11, size M, FR-1780 to FR-1782): no turn number in the top bar, no fish at sea, a thin white line (`--unit-outline`, `MapView.module.css`) on the selected civilian, army or squadron. Browser tests read the turn from `data-turn` on `turn-indicator`. View only. Borders (MAP-2), town names (MAP-3) and Force Size (BAR-4) wait for his picks. FR-1783 to FR-1789 free. [Entry](journal/task-declutter-map.md)
- **Diplomacy as the owner picked it** on `claude/project-thread-wf0zrk` (2027-01-02, size L, FR-1760 to FR-1768; replaces most of "Diplomacy in pictures", FR-1681 to FR-1690, [its entry](journal/task-diplomacy-icons.md)): the game's paintings, five tabs, the map with one page beside it for the country clicked; treaties as cards with war as a red one, a grant that rides the pointer, trade by country or by good, fleets as columns on the Military map. Since the owner's "I like look 3" it is a walnut desk with folders and treaty rolls (FR-1769), and Military shows the picked province's power and the sea lines (FR-1691, FR-1692). View only. FR-1680 free. [Entry](journal/task-diplomacy-picks.md)
- **The trade screen, no order by default** on `claude/project-thread-40a6l4` (2026-12-30, owner: "should be non by default ... I like the way it was setup in original game", size M, FR-1670 to FR-1679): a row has no order until Buy or Sell is pressed, then an amount with a slider (`market/RowOrder.tsx`); figures as a sum, drawn as the original's board in our wood, parchment and brass. 2026-12-31: an order stands though nobody trades the good now (`validateTradeOrder` asks no partner, FR-1678); who trades it is a button to Diplomacy (FR-1679). The block is used up. Trades stand until changed (`store/controls/standingTrades.ts`, FR-1693, FR-1694). Laid out as the original's board, picked from four pictures (FR-1695 to FR-1697; FR-1698, FR-1699 free). [Entry](journal/task-trade-screen.md)
- **The Transport screen as the original's book** on `claude/project-thread-qsnt5s` (2026-12-30, owner: "very confusing. stay closer to original", size M, FR-1720 to FR-1723): two pages with every commodity in its place, bars between two arrows, "carried / available", freight cars in use at the foot, no "Auto". View only. FR-1724 to FR-1729 free. [Entry](journal/task-transport-screen.md)
- **The land as one map** on `claude/project-thread-8nmxm2` (2026-12-28, owner picked look 1, size L, FR-1650 to FR-1654): ranges, woods and sand run across tiles, new farms and orchards, no tile lines, nothing changes under a building or beside a river (`map/landDrawing.ts`, `map/LandLayer.tsx`, `Tile/TileBuilding.tsx`, sheet `map-land.webp`). 2026-12-29: no shutter over an idle town (FR-1655), a bridge only where rail crosses the water (FR-1656), a man on a job named so, moving frame by frame at his trade (FR-1657, FR-1664, `scripts/worker-sprites/`), an army a mounted commander with banner and size bars (FR-1658, `Tile/CommanderDrawing.tsx`). 2026-12-30: no fish on river land, herds stand clear of their barn (FR-1659), no commander over a province's defenders (FR-1660), no ship cursor over land (FR-1661), disbanding at once (FR-1662, `atOnce` on the order; not view only), one canned food recipe (FR-1663). Several squadrons at sea, some of a squadron's ships, a list by place, other capitals' ports with a blockade from anywhere, war on any country (FR-1665 to FR-1669, rules revision "sqn", engine; [Entry](journal/task-squadrons-ports.md)); no FR free in this block. [Entry](journal/task-map-land.md)
- **The menu's own artwork** on `claude/project-thread-8bnrkb` (2026-12-27, owner: "I don't like the menu artwork ... not matching the theme", size M, FR-1640, FR-1641): one set of 20 brass emblems (`HUD/orders/HudIcons.tsx`) on plates of the frame's material (`.pane-plate`), in the pane and the screens' title bars. View only. FR-1642 to FR-1649 free. [Entry](journal/task-menu-art.md)
- **Upgrade asks first; mills and workshops at work and idle** on `claude/project-thread-lwaq59` (2026-12-30, owner, size M, FR-1740 to FR-1744): the Upgrade icon opens a materials question with Accept and Decline (`city/UpgradeCard.tsx`); each industrial site is drawn working (lit, goods, smoke) or idle by this turn's production plan (`city/cityStates.ts`, pictures by `scripts/city-states/make.py`). View only. FR-1745 to FR-1759 free. [Entry](journal/task-city-states.md)
- **Ships on the way, camps by size, attack only in war** on `claude/project-thread-2yk7xr` (2026-12-27, owner's play-test, FR-1624 to FR-1627): our squadron is drawn where it was sent, faded under a compass (`navy/fleetBound.ts`); four camp drawings, one flag each (`Tile/CampDrawing.tsx`); no attack mark, entry or screen for a country at peace (`warTargets`). View only. FR-1628, FR-1629 free. [Entry](journal/task-map-marks-2.md)
- **Army flags and ships on the map** on `claude/project-thread-2yk7xr` (2026-12-27, owner: "more similar to original game", FR-1620 to FR-1623): the square chips are gone; an army is one to four flagged tents by its size, a squadron a tile-wide ship under its flag, with a count only from two ships. View only. FR-1624 to FR-1629 free. [Entry](journal/task-map-marks.md)
- **Space and drag moves the map** on `claude/project-thread-9dpxu8` (2026-12-27, owner's ask, size M, FR-1600 to FR-1604): `hooks/useMapDragPan.ts`; the drag gives no order, and letting Space go never presses Advance Turn after one. [Entry](journal/task-drag-pan.md)
- **The prospector told apart** on `claude/project-thread-djmruu` (2026-12-27, owner: the icon is "too confusing with other", FR-1630): he holds a large magnifying glass instead of the miner's pickaxe; art only. FR-1631 to FR-1639 free. [Entry](journal/task-prospector-icon.md)
- **The capital's site is yours, the bank warns twice** on `claude/project-thread-f977xc` (2026-12-26, roadmap R4 and R3, FR-1570 to FR-1578, FR-1580 to FR-1585): New game on Normal and Hard opens on the choice of the capital's site; interest is half the printed rate, two warnings come before the bank sells. No level moved (T-076). Browser tests that start a Random game call `takeSuggestedSite` (`e2e/seededGame.ts`). [Entry](journal/task-capital-site-and-bank.md)
- **Ships sail by a click on any sea cell** on `claude/project-thread-65atsk` (2026-12-27, owner, FR-1610, FR-1611): open water gives the Order for the nearest coast of its sea region, named in the tooltip ("Sail to X"). View only: `coastsByTile` in `navy/fleetOnMap.ts`. [Entry](journal/task-ships-any-sea-cell.md)
- **The original's small rules, and credit from the start** on `claude/project-thread-3rksvc` (2026-12-26, roadmap R1, R2, FR-1560 to FR-1569, T-061 and T-062 done, T-076 to T-079 new): on: credit from turn 1, colony prices, the minors' ore at level 0, the Capitol upgrade, prospecting in minors, single cans. Built but off, each one word in `NEW_GAME_ORIGINAL_RULES`: the capital ring (waits for S3), slower relations (Normal 17, Hard 0 of 24), random events (FR-542 at 17, bar 18). [Entry](journal/task-small-rules.md)
- **Ergonomics measured, the default world played** on `claude/project-thread-8ert9b` (2026-12-26, roadmap S1 and S2, NR-046, NR-047, FR-1544): browser tests hold the test plan's numbers, five orders' clicks, 13 pictures, a first visit's main turn and a whole game to the Council. A change of look updates `e2e/pictures` (`docs/test-plan.md` section 1). [Entry](journal/task-S1-S2.md)
- **Tests run by themselves** on `claude/project-thread-8ert9b` (2026-12-26, roadmap S4, NR-044, NR-045, FR-1500, FR-1501, FR-1503): PR 150 merged in here (file names that Windows can tell apart, exact scouting on Demo, no barred rival in the subsidy advice; its Offer Sheet design is superseded by PR 179), and GitHub runs the checks on each pull request. [Entry](journal/task-S4.md)
- **Offer Sheets between turns** on `claude/project-thread-1g69lc` (2026-12-25, roadmap P2, FR-1520 to FR-1526): End Turn stops at each offer our bids reach; Accept, Reject, "No more offers" or "Fill the rest from my bids", then the Deal Book opens. FR-1527 to FR-1539 free. [entry](journal/task-offer-sheets.md)
- **Orders flow like the original's** on `claude/project-thread-1yrh9s` (2026-12-26, follow-up of PR 181, size M, FR-1414 to FR-1418): the next waiting civilian is selected after an order, after Advance Turn and in a new game; work lists put undeveloped tiles first; country names on the Diplomacy and tactical maps stand clear of each other; keys 1 to 4 go from screen to screen; a working civilian's report sits in the pane, and a cancel asks only when money is lost. [Entry](journal/task-order-flow.md)
- **The original's pane, screens and popups** on `claude/project-thread-1yrh9s` (2026-12-25, owner: "game ergonomics is still far behind ... follow more closely the original"; size L, FR-1400 to FR-1413): view buttons, mini map with zoom, four screen buttons (keys 1 to 4), then the orders in fixed places; a one-row top bar with a hint line; Transport, Board and Diplomacy fill the window and all four screens switch directly; New game a card; larger on large monitors; no level badges; spend questions only from $5,000. View only. Next: the next waiting unit selected after an order (roadmap P1). [Entry](journal/task-original-hud.md)
- **Standard and Large random maps as natural land** on `claude/project-thread-j0lzum` (2026-12-25, FR-1457 to FR-1459, T-075): land edition 7 grows both sizes like the original's world, every resource on each; older saves keep their maps; the 72 FR-597 games re-recorded, no floor changed. [Entry](journal/task-natural-world.md)
- **The original's world as natural land** on `claude/project-thread-j0lzum` (2026-12-25, phase 1 tasks O1 and O2, FR-1450 to FR-1455, T-074): land edition 6 redraws New game's default world: irregular countries on joined landmasses, ranges, woods, open plains, every resource; 84 x 52, 112 tiles a Great Power, 48 a minor (measured on the original). Older saves and every other world unchanged. [Entry](journal/task-natural-world.md)
- **Civilians at the original's scale** (2026-12-25, owner "worker to map ratio is wrong", FR-1325 to FR-1328): every earlier size (FR-680, FR-775, FR-1310) was capped at the 24 px button by Tailwind's `img { max-width: 100% }` and never drawn; now 0.68 of a tile on every tile, up to one tile zoomed out, the man himself outlined when selected, a stack is one man and its count; large maps open on the capital at 63 px tiles. [Entry](journal/task-worker-size.md)
- **Rivers like the original's** on `claude/project-thread-uazurr` (2026-12-25, owner: rivers still "non natural", more like the original; size M, FR-1330 to FR-1333): thin sea-blue channel, uneven bends and width, ragged earth banks with a shaded side, a tapering head, a mouth that opens through the coast's border line; pictures beside it at 70%. View only: no `hasRiver` change, no land edition. The pack's spring picture is no longer drawn (its frame stays in the map-marks sheet). Measured against `docs/report/original-comparison-2026-12-11/original/easy/e02-easy-map-10000.jpg`. [Entry](journal/task-rivers-natural.md)
- **Tuning phase: the original Council on, the app's game 41 turns** (2026-12-12, owner "Longer games, rule on", FR-1291 to FR-1298, T-053 done, T-069 to T-072 new): New game and the store's first game meet the Council once, on turn 41 (Spring 1825), with nominees by the Council Projection; two islands and old saves keep the old calendar. Computer players work toward that meeting from turn 11; Normal `war.keepNeededOnly` off and `garrison.endgameCrunchTurns` 17, Hard `influence.finalTurns` 18. Diplomat wins 21 / 11 / 6 of 24; FR-488 at 20 (bar 18). Gate: 6,237 unit, 264 e2e (5 Council-line specs fixed after merging group L), perf 5/5 (FR-481 now 41 turns), build. [Entry](journal/task-tune-council.md)
- **Original-style action HUD (roadmap L)** on `claude/project-thread-pb1cxy` (2026-12-12, owner play-test 2026-12-11): the right pane has the mini map, Orders (the selected civilian, army or squadron with the original's unit buttons: Next unit, Sleep, No orders this turn, Disband, Details) and Help (alerts, news, groups) tabs, Advance Turn at its foot; the army marker shows the army in the pane, its card from Details; fleet refusals are tooltips; one Card for every popup; larger civilians when zoomed out; ink stand-in icons (FR-1300 to FR-1310) [entry](journal/task-L.md). Review: 4 bugs, gaps fixed. Gate: 6,218 unit, 264 e2e, perf 5.
- **Tuning phase: original start kit tried, left off** (2026-12-12, FR-1288 to FR-1290, T-064 updated, T-068 new): with the kit on, the computer never bids for lumber (FR-541 0 of 24, bar 18) and diplomat wins sit at 24 / 0 / 0 (best knobs 17 / 8 / 6), so `NEW_GAME_ORIGINAL_START_KIT` stays false; built only: militia regrowth refills a Great Power province to the kit's 3 in kit games. Next: T-068 (a computer that can buy lumber and still arm). [Entry](journal/task-tune-startkit.md)
- **Tuning phase: deals at this turn's price on** (2026-12-12, owner "Yes, one rule at a time", FR-1125 now tested, FR-1273 to FR-1278, T-046 done, T-067 opened): Great Power deals settle at this turn's FR-065 price under rules "j25" (older saves and two islands replay at the board price); knobs: Normal and Hard recruit above $1,500, Normal's late standing bid, Easy courts a minor the rival leads by up to 5. Diplomat wins 20 / 12 / 5 of 24, FR-539 24 of 24, every protected floor holds. Gate: 6,218 unit, 264 e2e, perf 5/5, build. [Entry](journal/task-tune-dealprice.md)
- **Tuning phase: militia regrowth on** (2026-12-12, owner "Yes, one rule at a time", FR-1270 to FR-1272, T-058 done): New game, the store's first game and the app's-game sims regrow militia; no knob changed; diplomat wins still 20 / 13 / 5; 14 FR-597 rows, FR-260, FR-274, FR-247 seed 1, FR-928 re-recorded. FR-488 at its bar (18). [entry](journal/task-tune-militia.md)
- **J18 to J21** on `claude/project-thread-uszlzk` (night shift 2026-12-11/12): J18 "Buy from" a chosen seller (FR-1241 to FR-1247, rules "j18", T-065) [entry](journal/task-J18.md); J19 shared cotton/wool and livestock/fish sliders (FR-1248 to FR-1253, no revision: old plans ship as before) [entry](journal/task-J19.md); J20 holds in the Market book, food Transporting, Purchased in, Fuel/Oil rows by era, Help menu (FR-1254 to FR-1262) [entry](journal/task-J20.md); J21 trade without a consulate behind `tradeWithoutConsulate`, off (FR-247 fails with it, T-066), subsidy price pinned (FR-1263 to FR-1268, rules "j21") [entry](journal/task-J21.md). Review: 1 bug (double interception on a short pick), 3 gaps, 3 nits fixed. Gate: 6,203 unit, 263 + 36 e2e, perf 5.
- **I5, J4, J7** on `claude/project-thread-uszlzk` (2026-12-11, after PR 163): I5 the Tactical map button switches the main map to the province layer (FR-1222 to FR-1227) [entry](journal/task-I5.md); J4 holds spent by real deals under rules "j4" on Q-26's recommended rule, no difficulty row moved (FR-1228 to FR-1232, T-063) [entry](journal/task-J4.md); J7 the original Easy start kit behind `NEW_GAME_ORIGINAL_START_KIT`, off: Normal and Hard 0 diplomat wins with it (FR-1235 to FR-1239, T-064) [entry](journal/task-J7.md). Review: 2 gaps, 4 nits fixed. Gate: 6,124 unit, 261 e2e, perf 5. Next: J18 to J21 follow-ups.
- **Group J wave 3** on `claude/project-thread-uszlzk` (2026-12-11, PR 163): J1 later ships (FR-1171 to FR-1179, T-056) [entry](journal/task-J1.md); J15 Market book between turns and a Board tab (FR-1181 to FR-1185; FR-1115 open) [entry](journal/task-J15.md); J10 colony garrisons, Admiral, fleet aggression under rules "j10", militia regrowth behind `militiaRegrowth`, off (T-058, T-059) [entry](journal/task-J10.md); J16 tactical map, mission marks, Shipyard groups, holds in the City HUD (FR-1205 to FR-1212) [entry](journal/task-J16.md); J12 polish (FR-1213 to FR-1221; rules items T-061, T-062) [entry](journal/task-J12.md). J9's rows renumbered FR-1201 to FR-1204 (K1 took FR-1140 to FR-1143). Reviews: wave 2 (8 gaps), wave 3 (10 gaps) fixed. Gate: 6,086 unit tests.
- **Group J wave 1 and 2** on `claude/project-thread-uszlzk` (2026-12-11, PR 163, owner "keep implementing according to the roadmap"): J8 sellable stock and a 10% price floor (rules "j8"; deals at this turn's price built and held back, Hard 5 -> 9, T-046) [entry](journal/task-J8.md); J2 fort levels 2 and 3 with a free fort gun per level (rules "j2", T-048) and J17 rail limit and force size in ARMS [entry](journal/task-J2-J17.md); J14 Transport rows stock / use / haul with urgency colours and J9 depot on the port tile (rules "j9") [entry](journal/task-J14-J9.md); J3 the original's world (7 x 8, 16 x 4, fortified minor capitals) as New game's default, store's first game still the continent (T-050, T-051) [entry](journal/task-J3.md); J5 original Council calendar and projection behind `originalCouncil`, off by default (0 Council wins in 40 turns; T-053, card Q-29) and J11 relation fixes (rules "j11") [entry](journal/task-J5-J11.md). Review: 8 findings fixed. Gate: 5,948 unit, 258 e2e, perf 5.

- **Never offer a disallowed action** on `claude/project-thread-eq3ich` (2026-12-11, roadmap K1, owner: "switch the cursor showing 'not allowed' icon and blocking the click ... same for all actions", FR-1140 to FR-1143): with a civilian, regiments or a squadron selected, a tile whose click the game would refuse shows the `not-allowed` cursor with the reason as its tooltip and its click does nothing (no map line); the Diplomacy map's refused countries likewise. One gate in `useTileClickHandler` reads `selectClickCursors`. Another country's land with a civilian selected still views it. [Entry](journal/task-K1.md)
- **Diplomacy: pick an action, then click the map** on `claude/project-thread-2v2yv6` (2026-12-11, owner's answer C on card Q-24, FR-1107 to FR-1109): a map or flag click shows that country's side; on ours the band holds the tab's actions as tiles; a tile picked turns the pointer into its picture, the map dims refused countries with the reason, and a click applies it (Escape, the tile or a flag puts it down). War and grant questions, offers and this turn's orders for every country sit in our band. Code: `diplomacy/armedAction.ts`, `diplomacy/OurOrders.tsx`. Evidence: `diplomacyArmed.test.tsx` (6), re-recorded Diplomacy unit tests and 17 e2e specs.
- **Pass 3 on the original** (2026-12-11, owner: "play couple of rounds explore how politics work"): same Easy save, four turns: empire invitation placed at orange and refused by Bruhr (OC-45); minors without consulate bought our goods (OC-46); 10% subsidy cut our sale price; war on Great Power Haxaco moved only Haxaco; $8,000 grants left Bruhr orange. Screens `easy/e27`-`e34`.
- **Easy pass on the original, pass 1 corrected** on `claude/project-thread-qbb4k9` (2026-12-11, owner: "looks like a bug in normal mode try easy mode"): pass 1 below was most likely Introductory (preselected on the setup screen), not Normal. Easy, six turns, 26 screenshots in `docs/report/original-comparison-2026-12-11/original/easy/`: $10,000, 4 holds, 2 civilians, mills built, small stock incl. paper and fabric, 3 Minutemen per province (OC-44); every overture and refusal; consulate, embassy ($5,000), pact with Bruhr; war on Sindel: Chelsea taken, capital (3 Minutemen, 4 Regulars, 1 Artillery, fort) held, peace kept Chelsea; only the victim's neighbours' relations fell (OC-43). Q-27 rewritten (Easy kit everywhere suggested). Normal still unmeasured.
- **Live pass on the original** on `claude/project-thread-qbb4k9` (2026-12-11, roadmap J13 done): a Normal game, two turns, 17 screenshots in `docs/report/original-comparison-2026-12-11/original/`. Confirmed 8 provinces per power and 4 per minor, the holds rule (Q-26), deal at this turn's price, shared transport sliders with demand marks, automatic credit, the Deal Book opening itself, the F5 civilian book. Refuted "Engineer rests the turn he moves" (J6 closed, no change). Measured the Normal start: $50,000, 16 holds, mills built, 5 civilians, full stock, 4 consulates, 4 standing bids (Q-27 rewritten; rules 01 §3 annotated [L1]). New OC-41, OC-42 into J12. 🚨 `Save\slotA.imp` was rewritten when the game closed (no backup existed); the runbook now backs up `Save\` before launch.
- **Gaps against the original** on `claude/project-thread-qbb4k9` (night shift 2026-12-10/11, docs only): the original Imperialism was NOT played live that night, because the PC control approval card timed out twice (the game was closed and the LG made primary again each time). 40 gaps found from `docs/rules/` against the code (three read-only Sonnet audits, P1 claims re-read), 8 decided deviations, stale CODE MISMATCH notes listed (rules files not edited), our game's screens in `docs/report/original-comparison-2026-12-11/ours/`. Roadmap group J (J1 to J13) and cards Q-25 to Q-27; J13 is the live pass, waiting on the owner. Report: [README](report/original-comparison-2026-12-11/README.md).
- **Mini map Cartouche look, shared with the Diplomacy map** on `claude/project-thread-cuqora` (2026-12-10, owner asked for 4 looks and picked "D. Cartouche"; then "same item in the political map", FR-1098, FR-1099): the mini map has a "World" ribbon, round smoothed coasts with an ink edge, softened flag colours, capital stars (ours gold), outside the view dimmed and brass corners; the Diplomacy map uses the same filters (`map/politicalLook.tsx`) with its clear colours and a smoothed selection band. Comparison sheet: project files screens/mini-map-looks/. Evidence: `miniMap.test.tsx` (7), `diplomacyG12.test.tsx` FR-1099, `e2e/h1-mini-map.spec.ts`, `e2e/g12-diplomacy.spec.ts`.
- **Military tab** on `claude/project-thread-2v2yv6` (2026-12-10, owner's suggestion in the Diplomacy notes, roadmap I4, FR-1104-1106): a fifth Diplomacy tab with the province map (owner colours, province edges, country borders), gold columns for our regiments and red for others' we see (exact in our land, the scouts' range elsewhere, "?" unscouted), squadrons on the water, and a band listing provinces. I5 (the same layer on the main map) still open. Evidence: `militaryMap.test.tsx` (6), `e2e/i4-military.spec.ts`.
- **Diplomacy by point of view** on `claude/project-thread-2v2yv6` (2026-12-10, owner's play-test notes in docs/report/feedback/2026-12-10-diplomacy/, roadmap I1-I3, FR-1100-1103): tabs Information / Diplomatic / Relationships / Trade; our tab first in the list with the orders; another country's tab shows its side read-only (map, list marks and band measured from it); Great Powers with a full colour border, minors apart; marks beside each flag per tab. Q-24 built on its recommended answer. Next: I4 Military tab. Evidence: `diplomacyPointOfView.test.tsx` (7), re-recorded Diplomacy unit and e2e specs.
- **No mission radios in Fleet operations** on `claude/project-thread-2v2yv6` (2026-12-10, owner's "no travel type for ships", FR-1097): the Task Force Report on the map keeps its facts and says which map clicks give the orders; Patrol/Blockade/Landing/Move radios and OK removed. Evidence: `taskForceAndDefender.test.tsx` FR-1097.
- **Owner's 2026-12-10 list (roadmap group H)** on `claude/project-thread-2v2yv6` (FR-1091 to FR-1095): sick workers in the City HUD with the labour they cost (H3, stand-in icon, art request in art/missing-art.md section 13); Next unit cycles armies then idle squadrons with the next unit's picture (H5); a ship's coast click only moves it, and once there a click lands (war, province), blockades (war, dock) or patrols (peace) with no orders dialog (H4); the computer asks a person for an alliance on every level, Easy without pairing computers, and Propose alliance sits in the Diplomacy band's title row (H2, card Q-23 "Both"). Evidence: `cityView.test.tsx`, `nextUnit.test.tsx`, `fleetOnMap.test.tsx` FR-1093, `computerDiplomacy.test.ts` FR-1094, `allianceShortcut.test.tsx`, `difficultyLevels.test.ts` (Easy still 18 to 22). A mini map at the HUD's foot, owners' colours and the visible area framed, click or drag to move the map (H1, FR-1096; `miniMap.test.tsx`, `e2e/h1-mini-map.spec.ts`).
- **City picture areas named on hover** on `claude/project-thread-2v2yv6` (2026-12-10, owner preview comment, FR-1090, B-U18): the Trade School and Foreign Office halves and the Railyard train show their name plate on hover and focus; no standing labels. Evidence: `tests/ui/cityMapG8.test.tsx` FR-1090 (2), `e2e/g8-city-map.spec.ts` FR-1090 (hover and focus), screenshot g8-city-area-label-1440.png.
- **Free workers in the HUD's terms, Transport popup, banner polish** on `claude/project-thread-2v2yv6` (2026-12-10, owner preview comment and feedback, FR-1084 to FR-1089): refusals name why no worker is free (a trained worker needs 2 free labour, an expert 4; the HUD counts points), the Armoury, University and Trade School cost lists end with the labour, each recipe shows the free labour under its labour term, the Transport popup has the City banner and 36 px goods, the level sits on the title's baseline and the Upgrade icon has its word. Evidence: `docs/journal/task-free-labour.md`.
- **Transport Office and Railyard apart** on `wt-g11` (2026-12-10, roadmap G11, owner feedback 2026-12-09 "Idea to explore (G11)", FR-1075 to FR-1077): the City's station (old Railyard label) is the Transport Office, its label and picture opening Transport Orders as the HUD's "Transport orders" button does; the train is the Railyard, a label-less button over a traced train outline (`TRAIN_OUTLINE`, `trainArea`, tighter than the manifest's, so the lumber mill's yard stays its own), "Open Railyard", focus outlines the train, no hover tint, opening the unchanged G2 freight-car popup; labels now paint over picture areas (`.plot` z-index 1); phone: one card each. [Entry](journal/task-G11.md)
- **Diplomacy like the original** on `wt-g12` (2026-12-09, roadmap G12, owner feedback 2026-12-09 originals 08 to 10, FR-1067 to FR-1074; FR-751 and FR-1066 replaced in part): the Diplomacy screen has the City popups' banner (cash at its right) and four file-card tabs on a case (Information first, Diplomatic overtures, Foreign grants, Trade policies; a keyboard tablist instead of the map-mode dropdown). The map fills the Great Powers with flag colours (`--color-flag-map-<slot>`), free minors with parchment, a colony with its ruler's colour mixed in, names every country, outlines the selection and carries each screen's badges (`diplomacy/worldMapView.ts`, `DiplomacyWorldMap.tsx`); the slim country list stays beside it. Under the map a fixed-height band per screen: Information (facts, Military word, status, a minor's major exports and trade effects as pictures, the map key, G7's Goods from abroad), overture tiles, grants (Bad-to-Good key, eight large Give buttons), trade policy toggles (steps, Boycott, Colony boycott, Total boycott = both) sending `setTradePolicy` at once; this turn's orders at its right. Same Orders, refusals and confirmations. Stand-ins: info medallion, padlock, total-boycott ring (missing-art section 12). [Entry](journal/task-G12.md)
- **Warehouse like the original, source notes to the Foreign Office** on `wt-g7` (2026-12-09, roadmap G7, owner feedback 2026-12-09, FR-1064 to FR-1066): the Warehouse (from the City, the top bar and the Capital alike) has the City popups' banner and the original's bands by production chain (Cloth, Wood, Metal, Food, then Oil and Horses side by side): resources left, materials middle, finished goods right, each a 48 px picture with its name small beside it and its count large; no card, cash, labour or source note. The source notes (Wool, Fish, Oil, Fuel, Horses: consulate, war, boycott, who may sell) are the Diplomacy screen's "Goods from abroad" line between the world map and the country panes, same words plus the stock held (`diplomacy/GoodsAbroad.tsx`); the panes keep 210 px. [Entry](journal/task-G7.md)
- **Shipyard like the original, fleets on the map** on `wt-g3` (2026-12-09, roadmap G3, owner feedback 2026-12-09, FR-1061 to FR-1063): the City's Shipyard popup is G4's unit grid: ship tiles (Trader, Indiaman, Clipper with Streamlined Hulls; Frigate, Ship-of-the-Line on a map with provinces) with − count + sending `setShipyard` (both arrows `validateOrder`ed, disabled with the reason), an info panel with stats from `SHIPS`/`WARSHIPS`, cost as 48 px pictures with "N (M)" and "Building: N" (ships cost no cash). Fleet operations left the Shipyard: selecting our squadron on the map shows them at the map's top right (`navy/SquadronPanel.tsx`, moved from `capital/FleetPanel.tsx`): Task Force Report, destination and voyage, Sail, landing site, Return, Cancel, relief sortie, closed ports, sightings, same Orders; FR-698's `openShipyard` is gone. The Capital's Shipyard keeps its rows and points to the map. [Entry](journal/task-G3.md)
- **One unit grid: Armoury, University, Trade School** on `wt-g4` (2026-12-09, roadmap G4, G5, G6, owner feedback 2026-12-09, FR-1055 to FR-1060): the Armoury (now on the City popups' banner and frame, no cash line) and the City's University and Trade School popups share `city/UnitGrid.tsx`: an info panel for the selected item (name, category, stats beside a 112 px portrait, what it does, cost as 48 px pictures with "N (M)" = needed (left after this turn's orders), the price and "Training: N" beside it, the refusal) and 80 px tiles with − count +, sending the same Orders (`setRecruitment`, `setUniversity`, `trainWorkers`, `recruitWorkers`), a refused arrow disabled with the engine's reason (the Trade School's "+" used to toast). The Capital's Trade School and University sections keep their rows. [Entry](journal/task-G4.md)
- **City map, City HUD buttons, City loading** on `wt-g8` (2026-12-09, roadmap G8, G9, G10, bugs B-U13 to B-U15, owner feedback 2026-12-09, FR-1046 to FR-1054): the City popup has the top bar's brick frame (7 px), its title on the ribbon, a brick band before the HUD strip; no Board of Trade, Trade School, Foreign Office or Capitol label; the Capitol's picture is two buttons cut at its middle (left Trade School popup, right Foreign Office = Diplomacy); the University and Armoury pictures open them; the HUD strip starts with "Transport orders", "Board of Trade orders", "Diplomacy orders" icon buttons; no hover tint; every City picture is fetched and decoded once from the first input after the map shows and kept, and the City shows only when what it draws is decoded (FR-339's first paint unchanged: 9 files, none from the City). The whole Capital opens from the top bar now (judgement). No animation: the shipped set has no animation data (missing-art section 11). [Entry](journal/task-G8.md)
- **One popup style for every City building** on `wt-g1` (2026-12-09, roadmap G1 and G2, owner feedback 2026-12-09, FR-1038 to FR-1045): every City building popup starts with one banner flush at its top (picture, title, "Level N", an Upgrade icon with its cost as the tooltip, sending the Expand order, and the ×); no labour bar, Labour/Food rows or framed cards; production popups, the Power Plant and the Railyard show the recipe equation from RECIPES in 52 px pictures (metal works: 2 labour + 2 steel => hardware / armaments) and one slider per product sending the same Orders as the old buttons; the Railyard is the freight-car equation and one "Freight cars" slider (its transport button and Town income stay in the top bar and the Capital). Trade School, University and Shipyard sit under the banner unchanged (G3 to G6). The Capital keeps its cards. Upgrade badge and freight-car pictures are stand-ins (missing-art section 10). [Entry](journal/task-G1.md)
- **Computer economy and trade** on `wt-d2` (2026-12-09, roadmap D2, FR-1031 to FR-1037, BACKLOG T-009 done, T-012 done but building a plant, T-002's follow-up fix done, T-042 to T-044 new): on every level a computer offers the lumber, steel and raw inputs it holds beyond next turn's use to a Great Power that bid for them last turn (last, into free holds only) and buys raw inputs another Great Power offered (knobs `trade.surplusOffers`, `trade.rivalSupply`): units sold between two computers on 3/4-power Random maps 0 -> 401 in 144 games (Easy 81, Normal 214, Hard 106; mostly steel); its plan counts and fuels a Power Plant it has (`workforce.powerPlant`; none ever owns Oil Drilling in 40 turns, T-043); its trade bids keep a food rail's price above the upkeep reserve (`trade.keepFoodRail`; Codex task 73's Steel pins are regressions now, the Gold case stays, T-044). All knobs off in `BEFORE_TUNING`; planning only, so no marker. The diplomat wins Easy 20, Normal 13, Hard 5 of 24 (unchanged), 0 unsound, every protected floor holds. Pins re-recorded: Hard's mean score 893 -> 894, 27 FR-597 rows and their totals, the meal cascade's Steel pins. Review fixes (offers keep the plan's reserves and paired ore, supply is the rivals' unsold offers, no half pair, BACKLOG T-045): units 401 -> 314 (no lumber), levels still 20 / 13 / 5, Hard's mean score back to 893, one FR-597 row. [Entry](journal/task-D2.md)
- **Computer alliances and diplomacy** on `wt-d3` (2026-12-09, roadmap D3, FR-1024 to FR-1030, BACKLOG T-008 done but T-037, T-014 alliances done, T-017 measured, T-037 to T-041 new): on Normal and Hard the computer offers an alliance against a common threat (a third power at war with one of the pair or on its border and stronger than each; from relation level 4 on Normal, 3 on Hard; one alliance each; a person gets a proposal once every `offerAgainTurns` turns), asks a minor at dark green where it holds an embassy to join, and, in a game begun with D3's answers (`GameState.computerDiplomacy`, set by New game, so old saves resolve as before), takes an invaded pact partner under protection at peace and at least as strong as the aggressor; Easy keeps all three off (knobs `overtures` in `COMPUTER_SETTINGS`). The diplomat wins Easy 20, Normal 13, Hard 5 of 24 (unchanged), 0 unsound, every protected floor holds; on 3/4-power Random maps Normal makes 50 alliances in 48 games (was 0), Hard 43 with 7 joins and 2 interventions. Review fixes: one alliance each holds (no ally taken while a proposal to a person is pending, each computer asks a person on its own turn), one intervention a phase, against the aggressor's coalition, fallen powers left out. Open: asking an ally to join a war (T-037, no engine request), alliance chains with 7 powers (T-038), Join never on the continent (T-039), a 4-power attacker short of pay (T-040), a person's alliance proposal answered in the turn its computer pairs with another (T-041). Only the app start digest moved. [Entry](journal/task-D3.md)
- **Computer army and navy** on `wt-d4` (2026-12-09, roadmap D4, FR-1014 to FR-1023, BACKLOG T-004, T-016, T-018 done, T-007 and T-010 in part, T-032 to T-036 new): on Normal and Hard the computer builds a war fleet at war with a Great Power it can blockade (1 Frigate) and enough Frigates to outgun a squadron off its coast (Normal 2, Hard 3), only while its army wants no arms and its treasury is at the recruit floor and pays the army's upkeep for every turn left (FR-1023: aggressor games, 12 a level, lose no regiment for want of pay on any level, a new protected check; was seed 11 on Normal); a worn blockader comes home below half its hull; it recruits each category's best type for its technologies, sets its capital keep to defend and sends a General to its attack (knobs in `COMPUTER_SETTINGS`, all off in `BEFORE_TUNING`). The diplomat wins Easy 20, Normal 13 (unchanged), Hard 5 (was 6) of 24, 0 unsound, every protected floor holds; with D5's marker 21 / 14 / 3, D7's 19 / 13 / 3 (the war fleet's; T-035, T-032). Open: the fleet sails late and seldom (T-036), no Generals earned (T-033), no military inventions (T-034). Pins re-recorded old -> new; old saves replay unchanged (FR-1022). [Entry](journal/task-D4.md)
- **Living minor markets, behind a marker** on `wt-d7` (2026-12-09, roadmap D7, Q-02 "Build with the tuning", FR-1005 to FR-1013, BACKLOG T-031, gaps C6): a game begun with `newGame({ livingMinors: true })` grows each minor (1 a turn, 1 a unit traded, 1 a unit of developed land; up to twice its 1815 market), its land offer and goods demand grow with it and answer the price (P/P0 and P0/P within 0.5 to 1.5), its supply and demand join the price step, the Board's Details give each minor's market in percent, and the computer gets a late standing steel bid and per-level living starts (Easy 4, Hard 17 points); with it on Easy 19, Normal 13, Hard 7 of 24 (Hard at its band's top), 0 unsound, every M13/M14/FR-597/FR-928 floor holds, but FR-247's no-pay bound misses (Testland, the frozen script's person nation, 6 regiments on seeds 1 and 3; T-024's class), so the store does not set it yet (FR-1011, for Nathan). No pin moved. [Entry](journal/task-D7.md)
- **Research gates and computer technology, behind a marker** on `wt-d5` (2026-12-08, roadmap D5, Q-08 value rule, FR-997 to FR-1004, BACKLOG T-005, T-019 built, T-029, T-030 new): a game begun with `newGame({ researchGates: true })` gates every development level on its invention, starts no one with the hill and mountain rail inventions, gives Demo free development, and the computer buys inventions by payback (Normal/Hard 10 turns, Easy 8; Hard's research start 8 points) and never into its army's pay for the turns left (review round 1: FR-597's Large idle miss was the economy spending to its own floor on near-zero income, the price only got it there sooner): with it on Easy 21, Normal 11, Hard 3 of 24 (bands 18-22, 10-14, 3-7) and M13's floors hold, but FR-528 (FR-125's 1.5 margin, lowest 1.23) and FR-597's Large idle no-pay row (1 regiment, seed 1, was 5; the economy's spending, T-030) miss, so the store does not set it yet (FR-1003, for Nathan). No pin moved. [Entry](journal/task-D5.md)
- **Computer tuning 2: Normal tuned, the protected sims on the app's game** on `wt-tune2` (2026-12-08, roadmap D2 to D4 second pass, owner "Clear steps" 2026-12-07, FR-985 to FR-996, BACKLOG T-021, T-023, T-013 done, T-025 to T-028): the sim harness, FR-125, FR-260, FR-247, FR-274, FR-481, FR-542, FR-597, M13, M14 and D1 play land edition 5 with the level's start, every pin re-recorded old -> new (only old-save replay pins stay on edition 1); Normal's war, garrison and training knobs (minor factor 1.5, war on a Great Power from turn 30, campaign before the embassy from 18, a kept recruit, $2,000 floor, saving for the next recruit, crunch sales in the last 16 turns) bring the diplomat's wins to Easy 20, Normal 13, Hard 6 of 24 (were 20, 16, 6; owner about 20, 12, 5), 0 unsound games on every level (Normal was 2), and every M13 floor held (FR-487 war 17 -> 22, FR-488 12 -> 19); Normal's diplomacy and start rows stay `BEFORE_TUNING`'s, so old saves replay unchanged (FR-996). Open: T-026 (two floors at their bar), T-027, T-028 (Normal attacks the idle human later than Easy). Journal `docs/journal/task-tuning-2.md`.
- **Computer tuning 1: Easy and Hard on the app's land** on `wt-tune` (2026-12-07, roadmap D2 to D4, FR-940 to FR-945, BACKLOG T-022 to T-024): measured on edition 5 with each level's start, the frozen diplomat wins Easy 20, Normal 16, Hard 6 of 24 (were 24, 16, 16; owner: 20, 12, 5; review fixes FR-946 to FR-948: Hard's push keeps its army paid, last-meeting grants go where the vote is open); Easy and Hard sell their way out of a cash crunch (0 unsound games, were 2 and 4), Hard contests the Council (FR-941, FR-942) and starts with 12 more points with every minor (FR-944, `levelStart`, replay-safe); a person's nation planned by the script reads the computer before tuning (FR-943). Normal is left untuned (T-023: its candidate lowers FR-487 and FR-489 on the original land); every engine baseline is unchanged. Journal `docs/journal/task-tuning-1.md`.
- **Oil land and full terrain on the fixed worlds** on `wt-d6` (2026-12-07, roadmap D6, B-A07, BACKLOG T-001 and T-011 done, FR-930 to FR-934): land edition 5 (the app's start) gives each Great Power island two oil swamps, a gold mountain, a wool pasture, scrub and dry plains, Arvelia a gems mountain, and every town seat (continent and Random) a Town tile with no resource that only the Engineer works (a click there opens Construction Options, with Build Fort); old saves keep their land. Random seats are chosen before the resources on edition 5, so FR-592's fairness holds (review fix; editions 1 to 4 pinned unchanged); a seat's lost resource can lower a town's tier (continent North-East wood 4 -> 3). Engine baselines stay on edition 1: measured on edition 5, FR-487 (17/24), FR-488 (12/24), FR-497 (2 disbands), the soundness rows FR-929 (Easy 3, Normal 4, Hard 4 unsound games) and FR-928 (2), and on Random FR-597's idle no-pay row (2 of 24 games) miss their floors (edition 4 missed six), kept and reported (T-021, FR-934); only the app start digest moved. T-006 skipped (a rule, not land). [Entry](journal/task-D6.md)
- **Difficulty levels that change the computer** on `wt-d1` (2026-12-07, roadmap D1, FR-918 to FR-929, B-A08): one table of the computer's settings per level (`engine/ai/computerSettings.ts`), read by every computer system through `computerSettings(state)` from the saved game's level (Normal for an old save); Normal and Demo play the pre-D1 computer number for number (no pin moved); New game offers Easy, Normal, Hard and Demo (Demo kit unchanged). Easy and Hard are untuned first cuts (BACKLOG T-020): the diplomat human wins 24 / 17 / 15 of 24 Councils on Easy / Normal / Hard; Hard equals Normal against an idle human. B-A08: Testland as a computer plays sound games and wins every Council (mean score 1197 vs Valdoria's 1132). [Entry](journal/task-D1.md)
- **Scouting Report estimates** on `wt-c2` (2026-12-07, roadmap C2, owner decision Q-04, FR-900 to FR-904): the report is fogged like the original: each regiment's type is made out at 40% (+20 consulate or +30 embassy in the owner, +30 our squadron lying off the province; all inferred, gaps.md D9), the rest a range of "units of unknown type", with a line saying how sharp it is; deterministic per seed, turn, viewer and province from the seeded RNG helpers. A read only: the Attack preview and `scoutingReport` stay exact, no pin moved. [Entry](journal/task-C2.md)
- **Board wording, Details under the Board, Military words from Stats** on `wt-c3c6` (2026-12-07, roadmap C3 and C6, decisions Q-07 "Let me choose" and Q-05 "Use the Stats strength" taken with their suggestions, FR-905 to FR-909): the rival's last turn reads "Valdoria sought 2 last turn." / "Valdoria had 1 for sale last turn."; Details are a section under the Board's table, no tab (replaces FR-575, FR-577); the Information map's Military word reads the Stats strength (`militaryWordOf`, militia and forts left out), same five words and steps. Playwright not run. [Entry](journal/task-C3-C6.md)
- **'Feed workers first'** on `wt-c7` (2026-12-07, roadmap C7, owner decision Q-13, FR-910 to FR-913): a tick box in the Transport dialog (default off) sends the meal floor with the human's freight Order (`workersMealFloor`, the meal slots the stock and cans leave); ticked, food takes the cars before a mill or a town and a set food may ship above its set amount (FR-389 exception); a floor of 0 is kept so the tick stays on. No protected result moved. [Entry](journal/task-C7.md)
- **Foreign Minister auto-subsidy** on `wt-c8` (2026-12-07, roadmap C8, Q-14 "Auto-subsidy only", FR-914 to FR-917): in the Board of Trade's Trade policies a Minor Nation's row has "Favoured partner: N%", and a Ctrl-click (or Cmd-click) on a Minor Nation on the map or its List name does the same: the smallest subsidy step that makes us its favoured trading partner on the existing ranking (`favouriteSubsidyStep`, `autoSubsidyStep` in `engine/market/partners.ts`), or 100% if none does, sent as the existing `setTradePolicy` order. No rule, turn or protected result moved; no Offer Sheet. [Entry](journal/task-C8.md)
- **Longer rivers in the pack's style** on `claude/project-thread-dh6hfx` (2026-12-05, owner play-test, FR-874, FR-875): land edition 4 (the app's start) gives each Great Power island two rivers (5 and 4 tiles, was one of 2) and the Random map up to two per power and one per minor (`engine/world/rivers.ts`); rivers draw with the pack's ink edge, sand banks, currents and spring picture. [Entry](#2026-12-05-longer-rivers-in-the-packs-style)
- **Diplomacy world map** on `claude/project-thread-w7zc5y` (2026-12-05, owner request, roadmap A8, FR-751, FR-752): the Diplomacy screen shows the world map above its panes, as the original does, in Political status (default), Relationships or Information with the key; a click on a country selects it in the list, the list's choice is outlined on the map. It reuses the Board of Trade's diplomatic map; a view only. [Entry](#2026-12-05-diplomacy-world-map)
- **Arrow by the destination, ships moved on the map** on `claude/project-thread-qt7qxc` (2026-12-05, owner play-test, FR-778, FR-890 to FR-892): move and attack arrows are 84 px (were 56) with the tip by the city they go to; our squadron on the map is selected with a click (no City or Capital opens), a click on a coast or the water beside it asks the Task Force orders there (the four missions, Return to berth, Cancel), Escape drops it, the ship cursor shows where it can go. [Entry](#2026-12-05-arrow-by-the-destination-ships-moved-on-the-map)
- **Hills and mountains apart** on `claude/project-thread-dh6hfx` (2026-12-04, owner play-test, FR-690 to FR-692): land edition 3 (the app's start) draws a three-mountain range and two bare hills on each Great Power island and mountains for every second mineral hill of a Random province; the human starts without Compound Steam Engine and Dynamite (hill rail and depots, mountain rail), the computer keeps them (BACKLOG T-019); a mine draws its hills or mountains behind it. Drawn mines per land asked for in missing-art section 8. [Entry](#2026-12-04-hills-and-mountains-apart)
- **City picture and thin rivers** on `claude/project-thread-uye3fy` (2026-12-04, owner play-test, FR-870 to FR-873): the City's painted capital loads in the playable preview (its custom-property URLs resolved against the page); rivers are one thin curving line each over the tile pictures, widening to the shore and fading into the sea, bending round hills and stopping at the first mountain's foot. The four river pieces left the map-tiles sheet (43 frames). [Entry](#2026-12-04-city-picture-and-thin-rivers)
- **Era-3 regiments** on `night-b3` (2026-12-04, roadmap B3, FR-860 to FR-865): the nine era-3 types (Conscripts, Rangers, Infantry, Machine Gunners, Mech. Infantry, Armor, Mech. Artillery, Railroad Guns, Saboteurs) unlocked by Machine Guns, Internal Combustion, Large Artillery and Dynamite, in the Armoury and the upgrades; 4 Fuel each as the third input (inferred); Armor never entrenches; the pack's era-3 figures. The computer stays on its era-1 lists (T-007), no pin moved. [Entry](journal/task-B3.md)
- **Bigger world** on `night-b2` (2026-12-04, roadmap B2, FR-840 to FR-849): on a Large Random map New game offers up to 7 Great Powers (Rosvenia, Aldmere, Kalderon) and a "Minor nations" choice of 4 to 16 (twelve new minors), each with its colour and flag; a 64 x 40 map for 7 and 16; End Turn p95 342 ms. Defaults and Large maps with up to 4 and 4 unchanged. Computer play untuned: BACKLOG T-017. [Entry](journal/task-B2.md)
- **Port blockades** on `night-b1` (2026-12-04, roadmap B1, FR-820 to FR-830): each port and coastal capital has a lighthouse (green open, red blockaded) and a Tile Info sea route; under rules revision "ports" overseas trade sails from an open port joined by rail, a Blockade loots half a caught sale, captures a merchant ship 1 in 4 and wears its ships 2 hull a turn (all inferred); "Relief sortie to X" sails the home squadron against a blockade of our port the same turn. [Entry](journal/task-B1.md)
- **Rivers and town sizes** on `claude/project-thread-ixr6tz` (2026-12-03, roadmap A2, FR-732 to FR-734): river tiles draw the pack's four river pieces joined across tiles (no more GiRiver marker); town seats draw hamlet, village or town by development (rivals' by their public depot or port only, FR-625); the civilians' tray is measured again after a zoom or scroll (B-A05).
- **Board price marks** on `claude/project-thread-hylwxs` (2026-12-03, roadmap A3, FR-735): the Board of Trade draws the pack's price-up or price-down mark beside each price that moved since last turn, with "Up $5 from $100 last turn" as its name. Last turn's prices are store session data (saved with the game); the engine is untouched. Five save pins changed only by the new field (two digests now leave it out, three sizes +~245 characters).
- **Sea Battle report** on `claude/project-thread-e0euwn` (2026-12-03, roadmap A4, FR-736, FR-737): a naval engagement's News line opens a read-only "Sea Battle off …" dialog: result from our side, both squadrons (ours first), each ship with its picture, hull bar and the pack's damaged or sunk mark. A view only, no battle rule moved. [Entry](#2026-12-03-sea-battle-report)
- **One map-tiles sheet** on `claude/project-thread-k7svef` (2026-12-03, roadmap A6, FR-739): every tile picture (41: terrains, town, wool pasture, improvements 1 to 3) is a 128 px frame of `map-atlases/map-tiles.webp`, the forts are on map-marks; first paint 20 files to 7 (1.46 MB), and the FR-339 file limit is now 12. A new tile picture goes on the sheet: add it to `MAP_TILE_FRAMES` and `scripts/build-map-tiles-atlas.mjs`, then rebuild.
  Gate 2026-12-03: `npm test` 5,239 passed; lint and `tsc` clean; build ok; Playwright 211 passed; `test:perf` 3 passed; FR-339 e2e logged "7 pack files, 1456455 bytes".
- **Warning and success toasts** on `claude/project-thread-58o2qr` (2026-12-03, roadmap A5, FR-738): toasts gain the warning (amber, brass bell) and success (green, check mark) tones from the pack; End Turn opens a short turn with a warning toast for the meal and the upkeep, the defender prompt's deploy confirms with a success toast. [Entry](#2026-12-03-warning-and-success-toasts-fr-738)
- **A1 land purchase undo** on `claude/project-thread-rjpl2p` (2026-12-03, FR-777): the open M18j item (an undone move puts the civilian last on its tile) is fixed in the view: the tray lists civilians by type then id, so an undo leaves it as it was; the engine order stays for old saves' replay. Phone layout parked by the owner (roadmap F2).
- **Roadmap rebuilt** on `claude/project-thread-rjpl2p` (2026-12-03, owner request): the progress page is now schema 4 (`docs/report/README.md`): tasks A to F in execution order with parallel worktrees (A1, A2…), feature labels and hour estimates, progress by work time (79%, 72% with the parked battles), per-screen bars, 12 owner decisions with full context, bugs split into owner-reported and AI-found with a fix slot. Next build: group A (no decision needed). The old page and its data are in `docs/report/archive/`.
- **Night shift 2026-12-03** on `claude/project-thread-emw264`: play-test fixes FR-809 (place names for the Random map's provinces, land edition 2) and FR-810 (City button picture); then "You play" any Great Power (FR-811 to FR-813): New game lists the map's Great Powers, Testland becomes a computer player. [Night shift](journal/night-shift-2026-12-03.md)
- **City painted capital** on `claude/project-thread-rjpl2p` (2026-12-02, FR-731): the owner chose mockup A; the City draws `city/city-ground.png` with the buildings in its lots (spots in `CITY_SPOTS`), cards below 900 px.
- **Three or four Great Powers** on `claude/project-thread-coyi8y` (2026-12-02, FR-800 to FR-808): New game, Map Random, "Great Powers" 2, 3 or 4 adds Corvenia and Estmoor (computer players, violet and navy) on a taller three-band Random map. Continent and Two islands keep 2; the default is 2, so no protected result moved. Allied defence and separate peace now happen in play (the computer still proposes no alliance: BACKLOG T-014).
- **Army groups** on `claude/project-thread-vpkhgw` (2026-12-02, military lane, FR-717 to FR-719): regiments are Active (they go as a group: the Army screen opens with them ticked, "Next army" over the map selects the next province's group) or set to defend (`setStance`, on guard: no march or disband, the Defense Minister leaves them). The Army screen has Active and Defend tabs with "Tick all", "Set to defend" and "Make active". Escape drops an army selection. No battle rule moved.
- **City popups and HUD** on `claude/project-thread-rjpl2p` (2026-12-02, FR-729, FR-730): a City building opens its own popup (its card or panel with the labour bar), the Capitol the whole Capital; a HUD panel at the City's right (labour, food, stock, Capital/Transport/Trade/Diplomacy). Three art options mocked in the project files (`screens/city-options/`), waiting on the owner's pick.
- **Conquered land** on `claude/project-thread-vhr36y` (2026-12-02, FR-688, FR-689, rules revision "conquest"): a held capital collects the land around it and is a rail start; a Minor Nation's land taken by force goes back to level 0 (holdings keep theirs; joining the empire keeps all). The computer's conquests now feed its freight: sim pins re-recorded, BACKLOG T-015.
- **Voyages through the sea regions** on `claude/project-thread-7r0b66` (2026-12-02, FR-780 to FR-785): a squadron crosses the named sea regions at its slowest ship's speed (sea zones per turn), so a far coast can take more than one turn; at sea it holds no coast, fights nobody and is not repaired; the Fleet panel says how long a voyage takes and the map draws it at sea in a dashed frame. Coasts stay the destinations (Q144). No protected result moved; four naval tests that assumed one-turn crossings were updated.
- **New-player tutorial** on `claude/project-thread-uzmgns` (2026-12-02, FR-790 to FR-796): "Start the tutorial" in How to play and "Tutorial" in About show a card of ten steps over the page (goal, civilians, City, a mill, production, Diplomacy, Board of Trade, army, End Turn, finish) with a ring around each step's control; a step the store shows done moves on by itself. A view only: no Order, no engine change. Battles are one line (the redesign is parked).
- **City view** on `claude/project-thread-rjpl2p` (2026-12-02, screens lane, FR-726 to FR-728): a "City" button over the map (bottom left) and the key "c" show the capital as its buildings in place of the map; each building opens its screen (Capital on its section, Warehouse, Market, Diplomacy, Armoury), unbuilt ones are faint lots that say why. The top bar is unchanged. Missing art (two office buildings, an empty capital ground) in `docs/art/missing-art.md` section 6.
- **Ships and sea regions on the map** on `claude/project-thread-9amnrr` (2026-12-02, FR-696 to FR-699): nine named compass seas with faint lines, every squadron drawn on the water (ship picture, count, owner colour, blockade or landing mark); ours opens the Capital's Shipyard; the Task Force Report and Tile Info name the sea. A view only: squadrons still sail to coasts, no rule moved.
- **Play-test round 2** (2026-12-02, FR-774 to FR-776): short arrows by the source city, way cursors in "Choose on map", larger civilians on towns.
- **Play-test feedback** on `claude/project-thread-syebq7` (2026-12-02, FR-770 to FR-773): regiments are sent with a click on the map ("Choose on map"), the march arrow is the attack arrow in green, town names on the map, rail and sea are ways of going in "March to" with a walk/rail/sea/attack mark on each arrow (the deployment panels are gone). The 100-of-everything start is the Demo level (FR-679). Battle redesign is a separate brainstorm.
- **Council end game** on `claude/project-thread-c658lp` (2026-12-02, FR-760 to FR-762): the human elected by the Council before the last meeting may decline and play on (rules 01 §4, v1.1 readme); a "Decline and play on" button on the game-over screen. Pull request 62 was already merged (2026-11-29); its FR-545 floor of 14 of 24 is computer balance, logged as BACKLOG T-013. The score sheet still does not decide the winner (card Q148).
- **Night shift 2026-12-02** on `claude/project-thread-1nkkho`: open issues by priority; triage and evidence in [night shift](journal/night-shift-2026-12-02.md).
- **Power Plant** (2026-12-01, Task 86, FR-685 to FR-687): Fuel becomes labour the same turn, 1 for 1 (assumed, gaps.md A9); factory ladder from nothing after Oil Drilling; a card in the capital's Industry section. Kept out of `buildings` so the computer's plans and every start digest are unchanged.
- **FR-585 land edition 2** on `claude/project-thread-hibqry` (2026-12-01, Task 83): new games draw rivers, mountains and a wool pasture on the hand-made worlds (FR-684 records the edition; old saves and engine baselines keep the original land). Oil land and Great Power terrain moved protected floors: BACKLOG T-011. Parallel threads own military, diplomacy and screens; this lane owns map and buildings, FR-684 to FR-699.
- **Standing offers between the Great Powers** on `claude/project-thread-mwibe1` (2026-12-01): FR-746 to FR-749. An offer nobody bought stays buyable by the other Great Power's bid for one turn (rules revision `m18t`); the Board says how many are still for sale. Computer-to-computer trade still never settles (BACKLOG T-009). [Standing offers](journal/task-standing-offers.md)
- **M18u score sheet** on `claude/project-thread-w9y1yq` (2026-12-01): FR-723, FR-724, the original's nine categories with inferred weights on the game-over screen; ranking unchanged (card Q148 open).
- **Task Force Report and defender prompt** (2026-12-01, military track): FR-700 to FR-707. Patrol, Blockade, Landing and Move as standing missions (Blockade default; Patrol keeps ports open and catches merchants on its sea at 1/4); a "Garrison Threatened" prompt with the Defense Minister's rail deployment. Era-2 regiments and upgrades: FR-708 to FR-712 (military task 2). Medals and Generals: FR-713 to FR-716 (military task 3), under a new rules revision "medals". The military track's three pull requests are done.
- **Alliances with effect and Join the Empire** on `claude/project-thread-mwibe1` (2026-12-01): FR-740 to FR-745. Join the Empire at dark green with an embassy (the minor keeps its land, trades with us alone, votes for us), intervention for an invaded pact partner, allied defence and separate peace (needs a third Great Power to fire). Against the computer an intervention usually loses the capital the same turn (offer text warns; BACKLOG T-008). The computer uses none of it. [Task 83](journal/task-83-alliances.md)
- **M18t reward pop-ups** on `claude/project-thread-w9y1yq` (2026-12-01, coordinator's screens track, ids FR-720 to FR-739): FR-721, FR-722, a card per reward at the start of the turn (the Developer today). FR-720 (first colony's two Clippers) parked: it moves 25 protected results; tuning backlog T-006, card Q147. Next on this track: the original-style score sheet.
- **Computer tuning deferred** (owner 2026-11-30, answer D on the research-gates card): all computer-player tuning waits for the difficulty levels. Every balance item goes in [`docs/ai-tuning/BACKLOG.md`](ai-tuning/BACKLOG.md) with its numbers; the research-gates patch is beside it.
- **Review round 2, debug tools** on `claude/project-thread-qz1n1v` (2026-11-30): FR-681 to FR-683. Free development on the Demo dashboard, each level's requirements in Tile Info, the Driller hidden until Oil Drilling. The research gates wait on the owner's choice of strictness (full gates cost FR-125 and FR-545).
- **Play-test round 2026-11-30, city and camp art** on `claude/project-thread-qz1n1v`: FR-675 to FR-677. Town seats draw the town, their marks and the army chip use the pack. First paint is now at the FR-339 limit of 20 files (1,868,697 bytes): the next first-paint picture must go on a sheet.
- **M18s the computer blockades** on `claude/project-thread-qz1n1v` (2026-11-30, picked by Claude as PM): FR-672 to FR-674. A scripted Great Power at war sails an undamaged squadron it already has to the enemy home approach (not into a stronger squadron), holds it while the war or a contest lasts, comes home after. It still buys warships only for coastal defence, so games without a human squadron are unchanged.
- **M18r merchants intercepted at sea** on `claude/project-thread-fwyfmt` (2026-11-29): FR-667 to FR-671 (FR-663 to FR-666 are the art batch). Odds inferred (1/2, escorted 1/4); the computer does not blockade yet. M18p, M18q and FR-365 merged in pull requests 67 to 69.
- **M18o Imperial Times** on `claude/project-thread-fwyfmt` (2026-11-29): FR-656, FR-657, NR-042, the newspaper of world headlines opened from the News. Opens from the News, not by itself: owner may ask for the automatic paper. M18n merged in pull request 65, the roadmap tabs in 63.
- **M18n play-test fixes** on `claude/project-thread-fwyfmt` (2026-11-28, owner chose "Play-test and fix"): a fresh 12-turn play-test found three issues, fixed as FR-653 (civilians' tray inside the map), FR-654 ("cannot work the capital") and FR-655 (rival news in the third person). [Entry below](#2026-11-28-task-73--m18n-play-test-fixes)
- **M18m** on `claude/m18m-protein` (pull request 62): the computer reserves freight cars for a worker meal its normal shipment leaves unfed (FR-652, the FR-628 follow-up). Owner 2026-11-27 "Yes, lower to 14", started on "Yes, start it" (2026-11-28): FR-545 floor 15 -> 14 of 24, measured 14 (seed 24 lost), so **no margin**. Spec and adversarial reviews found no blocker. Codex task 69 found one (a rival’s blockade lifting or arriving could let the mill take a starving worker’s car) and two should-fix; fixed in `4ae6e6a` (plan only, `guardMeal`, `ownWork`). Its adversarial verify found one more blocker (a food that does not arrive gave its car to a mill, and no plan alone can prevent that) and three should-fix: fixed in `8f84ba9` with a meal floor on the computer's freight Order (an FR-389 exception only for Orders that carry one; human and recorded Orders ship as before), tests `bcfe299` and `a9e4499`; only the FR-260 Order digests of seeds 2 and 4 moved (the new field), FR-545 still 14/24. Objection recorded: an Order field chosen without the owner (a human 'Feed workers first' is roadmap Q-13). Codex task 70 (re-check after the main merge) found one more blocker: the reserving Order dropped a town's Lumber limit, so both towns' Lumber took the cars a lost Timber freed and a worker starved; fixed in `0effdd8` (plan only: the Order keeps every limit `priorityPlan` sets), tests `e38f3e2` and `15a28ba`, one FR-652 test re-recorded in `22c5177`, no protected result moved, FR-545 14/24. Codex task 71 (owner 2026-11-29 "Fix migrant, accept rest"): a migrant spent the can a worker needed, fixed in `7dcde58` (a migrant only when the can is spare under `priorityPlan`'s freight too), tests `94e8db0`; the Frigate food-mix death (1 starved, base 0; 0 in 86,088 random End Turns, found only by construction) is an accepted known cost, pinned; FR-652's bar is now "far fewer deaths overall; rare constructed cases recorded"; no pin moved, FR-545 14/24. Codex task 72: the reservation's first freight Order changed which consulate the trade plan opened, and an optional migrant spent the last can (1 starved, base 0); fixed in `793d8da` (no optional migrant on a turn the reservation changed the first freight Order; none was ordered on any of 1,001 such turns of played games), tests `6522416`; an edited save's due job naming a rival's farmer is a second recorded known cost (Grain 7 shipped where base shipped 8: 4 fed, 3 sick, 1 starved against 4/4/0; FR-497 kept); no pin moved, FR-545 14/24. Codex task 73: two constructed two-turn cases (a Steel bid and a $200 Gold shortfall leave no cash for a food rail the next turn), pinned; owner 2026-11-29 "Accept and merge": accepted as known costs, PR 62 merged. Fixes and gates in [M18m](journal/task-m18m.md). The end game (Council votes) stays last. M18i merged: towns-first freight (FR-628, pull request 56) and the Task 60 fixes (pull request 58, `521a7b4`), [Task 60](journal/task-60-m18i.md) · M18h merged in pull request 55, [milestone journal](journal/archive-M18h.md)
- **M18k and M18l** merged at `0751455` (pull request 61, branch `claude/m18k-qa-fixes`): five play-test fixes FR-643 to FR-647 and two screens, the Scouting Report (FR-650) and the Information map (FR-651). Four Codex rounds (tasks 65 to 68). Gate 72 green with the split NR-041 check. The owner kept the cautious sortie forecast (FR-646, 2026-11-28). F5 meaning of Allocated and M18l open questions 1 to 4 are roadmap Q-04, Q-05, Q-06 (question 5 built as FR-725). [Tasks 65–68](journal/task-65-m18kl.md)
- **M18j merged** in pull request 59 at `c9ea9d7` (the Developer, Buy land, overseas profit, FR-629 to FR-642). Three Codex reviews (tasks 62 to 64) found and closed 5 blockers. No protected result moved against main `521a7b4`. The M18j inferred defaults in the spec are roadmap Q-10; the pre-existing undo stack order (FR-632) was fixed in roadmap A1 (FR-777). [Build, reviews and gate 69](journal/task-62-m18j.md)
- M18g merged in pull request 53 (Stats rankings and history, Trade Book, Garrison Book, two diplomatic map modes), [journal](journal/archive-M18g.md). M18f (human credit, interest, forced sales, signed cash and supply notes) merged at `9d2f9eb` in pull request 52. The inferred credit numbers and FR-609 debt scoring wait for the owner as roadmap Q-10. [M18f journal and gate evidence](journal/archive-M18f.md) · [Task 39 report](../.gate/codex/39/report.md) · [Earlier journal archives](journal/)
- M18e merged at `21ea18b`. Choose Random, Large and `Brete` to replay seed `2813929771`. The 400-turn historical calendar remains an owner decision (FR-593, FR-594).
- M18 (play-test comfort, `docs/specs/m18-playtest-comfort.md`): M18a merged into main `af24381` (pull request 43), M18b part 1 (FR-563, FR-568, FR-569) in `5e80bab` (pull request 44), part 2 (FR-564 nation colours and flags) in `4098bfe` (pull request 45). NR-037 in progress.
- M18b part 3 (FR-565, FR-566) merged into main `cd5b1be` (pull request 46); FR-567 into `994a0ca` (pull request 47), partial: the narrower pane is left for the owner; FR-570 (rail) into `751b74b` (pull request 48). Icons wait for the art (spec section 3).
- M18c (FR-572 to FR-578) merged in `896d1fb` (pull request 49). The three-tab Board of Trade and Trade School evidence is in `.gate/claude/53/`. The owner’s FR-575 decision about moving Details is still open.
- FR-579 Trade policies map (owner chose the map, 2026-11-24): built by Codex (tasks 29, 30), reviewed by Sonnet 5.5, gate green (`.gate/claude/54/`, screenshots `.gate/codex/30/`), merged via the pull request from `claude/m18c-policy-map`. Open Market → Trade policies; Tab to a country to see its keyboard focus.
- To try Demo: New game, Start Demo game; then Dashboard in the top bar (Economy, Military, Trade, Diplomacy, Council, Bug report).
- M17 merged into main `65a4d5a` (pull request 42; task evidence in `.gate/codex/21/` to `.gate/codex/28/`). M16 part 1 merged in `9bd5a91`: the human can buy technology; the computer makes no purchases on main.
- M16b is parked. On `claude/m16b-technology` (`95634c6`), FR-523 resource gates plus the buyer brought FR-125 down to 1.286× (minimum 1.5×). On `claude/m16b-buyer` (`49406e9`), the buyer alone bought Streamlined Hulls on turn 3 and ordered a Clipper on turn 6 in all 24 idle games. The spending weakened the computer. FR-546 earned a minor vote in 10/24 (13 required) and FR-489 captured a player province in 15/24 (18 required).
- FR-547 (Q143) is the buyer branch's proposed value rule. Measure technology availability, purchase timing and the value of the first unlocked action in the original game before tuning. See `docs/verify-and-tune.md`.
- Task 19 passed the load trials and full gate on `claude/perf-tests`. Finish future gates with `npm run test:perf` alone. The measured results and six functional logs are indexed in `.gate/codex/19/summary.md`.
- To play M17 on continent seed 1, set Armaments and Fabric production to 1. Build a Ship-of-the-Line on turn 6, declare and sail on turn 7, set the site on turn 8, and land the four-ARMS army on turn 9. On turn 10 see the survivors at Sundmark and its colony vote in Council.

## 2026-12-08 Art handoff 2026-12-07 wired (PR 132, FR-950 to FR-964)

Night shift on Nathan's machine, branch `claude/project-thread-ijqjpy`, worktree `.claude/worktrees/art-handoff`. The handoff
zip was extracted to `C:/Users/brnat/Documents/handoff-2026-12-07` (outside the repo). It holds four things:
- `art/`: the 260-file pack; 13 files are new (batch 4). Wired in FR-950 to FR-957: era-2 Militia, era-3 Conscripts and
  Combat Engineers, the General, Foreign and Defense Minister portraits, the Empire scroll, the port lighthouses (indices
  22 and 23 of the map-marks sheet). The Trade Minister is unused (no Trade Minister speaks yet).
- `city-development/`: base plus 48 registered patches. The City draws them since FR-958 to FR-964, each production
  building at its built capacity's ladder step. This retires `city/capital-ground.png` and the two office sprites,
  wired a few hours earlier in FR-954/FR-955.
- `city-v3/`: an animated restyle of the largest city only. Not used: roadmap Q-18.
- `ui-kit/`: four HUD and popup theme candidates. Not used until Nathan picks one: roadmap Q-17.
Gate: eslint clean; vitest tests/ui 1742, tests/engine + tests/systems 3554; full Playwright 219 of 219 (Chromium, local).
On Windows `city/CityView.tsx` and `city/cityView.ts` clash by case (tsc TS1149, vitest "element type is invalid");
this is on main too, and Linux is unaffected. Open: Q-17 (theme), Q-18 (animated city), Q-19 (warehouse, railyard,
shipyard sizes). PR 132 merged 2026-12-08 after main (PR 131) came in; its FR-930 to FR-944 became FR-950 to FR-964 and its Q-16 to Q-19 became Q-17 to Q-20, since PR 131 took those ids first; its City task is roadmap A9.

## 2026-12-05 Diplomacy world map

Size M. Owner 2026-12-05: "it would be much easier if diplomacy would have a mini map like the real game".
Plan-lite: the change is `DiplomacyModal` drawing `TradePolicyMap` (FR-579, FR-651) in an Information mode above the
panes, its `select` setting the list's selection; consumers: the Diplomacy screen only; tests FR-751 (map, modes, key,
mode kept after a close, above the list) and FR-752 (click and Enter select, list choice outlined, Home selects nothing)
in `tests/ui/diplomacyMap.test.tsx`, plus `e2e/diplomacy-map.spec.ts` at 1280 x 720; verify with those two and the gate.
Objection: the original's map fills two thirds of its screen; here it takes about two fifths so the overtures stay
readable, and the original's own map screenshots could not be fetched from the container (lparchive blocked by the
proxy), so the layout follows rules 11 section 3.1's description.
Red before the change: `npx vitest run tests/ui/diplomacyMap.test.tsx` on main: 7 failed (no "World map", no "Map" choice).
The dialog grows from 920 x 640 to 1240 x 960 (capped by the window).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-751, FR-752 covered | `npx vitest run tests/ui/diplomacyMap.test.tsx` | `Tests  7 passed (7)` |
| Unit suite | `npm test` | `Test Files  266 passed (266)`, `Tests  5363 passed (5363)` |
| Lint, types, build | `npm run lint`; `npx tsc --noEmit`; `npm run build` | all `EXIT 0` |
| e2e | `npx playwright test` (local config, 2 workers) | `212 passed`, 3 failed: the new spec (a name over the land took the click) and two FR-250 backdrop clicks at (20, 20), now inside the larger dialog |
| e2e after the fix (32 px backdrop kept round the dialog, the spec clicks the name and the land) | `npx playwright test e2e/diplomacy-map.spec.ts e2e/m6-dialogs.spec.ts e2e/m6-diplomacy.spec.ts` | `7 passed (23.1s)` |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |
| Review (Sonnet, no blocker; fixed: tests for flags, embassy, colony, Home in Information; pane heights at 1280 x 720; a dropped no-op filter) | `npx vitest run tests/ui/diplomacyMap.test.tsx`; `npx playwright test e2e/diplomacy-map.spec.ts` | `Tests  8 passed (8)`; `1 passed` |
## 2026-12-05 Arrow by the destination, ships moved on the map

Size: M. Owner play-test (2026-12-05): "green arrow should be closer to the destination city and larger"; "Warships should
behave like in a real game (when selected don't open the city map only allow to move on the map)".

Plan-lite: (1) `placeArrow` keeps FR-273's tip 15 px short of the destination marker and reaches back `ARROW_MAX_PX` = 84
(FR-778, replaces FR-774). (2) Imp1 (rules 11 sections 5.1, 5.3): click the fleet, click where it goes, the Task Force
Report gives the mission. Store `fleetSelection`/`fleetTarget`; the squadron mark toggles the selection (FR-890, replaces
FR-698's Shipyard); a tile click with a squadron selected resolves a coast (`coastAt`: a coastal province's tile or the
water beside one) and opens `FleetOrdersDialog`, which reuses the Fleet panel's `TaskForceReport` and sends the same
`setFleetMission` Order (FR-891); `fleetCursors` shows the ship cursor (FR-892). No engine change. Tests: FR-778 in
`tests/ui/armyMarkers.test.tsx`, e2e m8/m9; FR-890 to FR-892 in `tests/ui/fleetOnMap.test.tsx` (new, 7 tests; red on main:
no `fleetSelection`), `tests/ui/seaMap.test.tsx`, `e2e/sea-map.spec.ts`. Objection: the Imp1 Task Force dialog may open
on arrival rather than on the click; asking at the click keeps one order per turn as the engine has it.

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit suite green | `npm test` | "Test Files 266 passed (266) · Tests 5365 passed (5365)" (after the review fixes) |
| Types and lint clean | `npx tsc --noEmit`, `npm run lint` | no output |
| Build | `npm run build` | "○ (Static) prerendered as static content" |
| Arrow and ship e2e | `npx playwright test e2e/sea-map.spec.ts e2e/m8-armies.spec.ts e2e/m9-war.spec.ts` | "3 passed (23.0s)" |
| Playwright suite | `npx playwright test --workers=2` | "214 passed (7.9m)" |
| Wall-clock limits | `npm run test:perf` (alone) | "Tests 4 passed (4)" |
| Review fixes re-checked | `npx playwright test e2e/sea-map.spec.ts e2e/m8-armies.spec.ts e2e/m9-war.spec.ts e2e/m8-qa.spec.ts` | "5 passed (22.9s)" |

Review (code-review, medium, PR 128): 2 important, 4 nits. Fixed: our army chip swallowed a click meant for its coast
(it now passes through while a squadron is selected, unit test added); Return to berth is the Fleet panel's
`FleetButton` (disabled with the reason); Move at the coast held says "holds off"; the selected ring wins over hover;
`fleetCursors` moved below `armyCursors`' comment. Kept: `openShipyard` (tests reach the Shipyard with it; the City's
Capitol opens the Capital).

## 2026-12-05 Longer rivers in the pack's style

Size: M. Owner 2026-12-05: "I would prefer to use artwork for rivers, also there are not enought revers and they are too
short". FR-874 (the rivers lane's last reserved id, unused by PR 123), FR-875.

Plan-lite: drawing, `riverCourse.ts` adds each channel's middle line (`currents`) and springs (`springs`, angle of the
outflow); `RiverLayer.tsx` strokes the banks twice (ink, sand) under the water and draws the currents and the pack's
spring picture (cropped to the pond, rotated); `RIVER_PEN` widened to the pack piece. Land, edition 4:
`EDITION_4_ISLAND_RIVERS` in `twoIslands.ts`, `traceRivers` in `engine/world/rivers.ts` for Random. Tests:
`tests/engine/longerRivers.test.ts`, `tests/ui/riverArtwork.test.tsx`; FR-871's 3 px bound moved to FR-874's.
Objection: the pack has no thin river, so "artwork" is the pack's colours, edge and spring on a drawn curve rather than the
four tile pieces (FR-732), which the owner found too heavy on 2026-12-04; a drawn thin set could replace it (missing-art).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-875 | `npx vitest run tests/engine/longerRivers.test.ts tests/engine/landEdition.test.ts tests/engine/hillsAndMountains.test.ts` | "Tests  26 passed (26)" |
| FR-874 | `npx vitest run tests/ui/riverArtwork.test.tsx tests/ui/riversAndTowns.test.tsx tests/ui/inkArt.test.ts tests/ui/palette.test.ts tests/ui/uiAtlas.test.tsx` | "Tests  80 passed (80)" |
| spring on the map-marks sheet (FR-339) | `npx playwright test e2e/m11-map.spec.ts` (local recipe) | "6 passed"; first run had caught the loose `terrain/river-source.png` |
| full gate | `npm test`; `npx tsc --noEmit`; `npm run lint`; `npx playwright test` | "Tests  5364 passed (5364)"; tsc clean; lint clean; e2e 213 passed, 1 failed (the FR-339 one above, fixed); after merging main (PR 128): `npm test` "Tests  5373 passed", e2e "214 passed" |
| app start re-pinned | `npx vitest run tests/store/randomMapReplay.test.ts` | app 77600402… -> a29645a4…, edition 3 kept as `appEdition3` |
| computer probe | idle human, 40 turns, editions 3 vs 4 | continent identical; Random small moves (BACKLOG T-019) |

## 2026-12-04 Hills and mountains apart

Size: M. Owner play-test 2026-12-04: "original game has hills and mountains, our game only mountains (the main difference
is the train tech - it requires different updates to be able to build rails on hills or mountains)". FR-690 to FR-692
(map lane block). Rivers are another thread's (FR-870 to FR-874): it draws only, reading the terrain, and changes no
`hasRiver` placement, so no shared edition data.

Findings: the engine already had barren and fertile hills and mountains, with rail gated per terrain (`railTerrainAllowed`),
but (1) every power started with Compound Steam Engine and Dynamite (Q131, NR-015), so the gates never bit; (2) the only
hills were mineral hills, and once mined they drew the same rocky mine as a mountain; (3) Great Power islands had no
mountains.

Plan-lite: land edition 3 (`LandEdition`, `CURRENT_LAND_EDITION`, saves keep 2 and 3) with `EDITION_3_ISLAND_LAND` in
`twoIslands.ts` and `raiseMountains` in `randomWorld.ts`; `newGame` drops `HILL_RAIL_TECHNOLOGIES` from the human on
edition 3; `tileGroundArt` + `TileIcon ground` for mines. Consumers: store new games, replay, the map. Tests: FR-690/691
`tests/engine/hillsAndMountains.test.ts`, FR-692 `tests/ui/hillMines.test.tsx`, FR-684 rows moved to edition 3.
Objection: the computer keeps the two gifts (it buys no technology), so the gate is the human's alone until the tuning
phase (T-019). Tests were written after the code; the red run below stashes the source.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-690, FR-691 | `npx vitest run tests/engine/hillsAndMountains.test.ts tests/engine/landEdition.test.ts` | "Tests 20 passed (20)"; the Random edition-2 digest equals main 930d320's (f64459fb…) |
| FR-692 | `npx vitest run tests/ui/hillMines.test.tsx` | "Tests 3 passed (3)" (incl. a town seat on a mine) |
| store pins moved to the app edition | `npx vitest run tests/store` | "Tests 168 passed (168)"; app start digest 8d465be2… -> 77600402…, edition 2 kept as `appEdition2` |
| red without the source | same two new files with `src` stashed | "Tests 9 failed | 1 passed (10)" |
| unit suite | `npm test` | "Tests 5353 passed (5353)" |
| types, lint | `npx tsc --noEmit`, `npm run lint` | no output |
| e2e, perf | Playwright (2 workers); `npm run test:perf` | "214 passed (8.5m)"; "Tests 4 passed (4)" |
| review (Sonnet 5.5, one reviewer on the diff) | | no blocker; fixed: FR-691 names its side effects (mountain mine level 3, Saboteurs), FR-690 says minors too, tests for a town seat on a mine and a Random edition-2 pin |

## 2026-12-04 City picture and thin rivers

Size M. Owner play-test with the original's map as reference. Plan-lite: (1) the City view's three custom-property
pictures resolved against the page, consumed by City.module.css; (2) `riverDrawing` replaces `riverPieces`, consumed by a
new `RiverLayer` group in MapView's overlay SVG; tests FR-870 cityView, FR-871 to FR-873 riversAndTowns; verify the gate.
Objection: drawing over the tile pictures could read as "overlapping" again; answered by the 1 to 3 px line (screenshots
checked at 3x on the continent's two rivers and a test river through hills to a mountain). Hills as their own terrain is
the other thread's (FR-690 to FR-695); this thread changes no `hasRiver` placement.
Review (one agent): fixed the mouth chosen along a coast (an end beside the water first), the mouth's water from the main
stem, a guide point past the shore (no kink), hills passed on one hand per river, neighbours' terrain in the memo signature.

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit suite | `npm test` | "Test Files 263 passed (263) / Tests 5344 passed (5344)"; after the review fixes `npx vitest run tests/ui/` "1673 passed" |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | no output, no problems |
| Build | `npm run build` | ok |
| Playwright | full suite, 2 workers | 213 passed, 1 failed (FR-339 frame count 47 to 43, updated); re-run "12 passed", "FR-339 first paint: 7 pack files, 1479449 bytes" |
| Perf | `npm run test:perf` | "Tests 4 passed (4)" |

## 2026-12-03 Rivers and town sizes (A2)

Size: M. Roadmap A2 and bug B-A05. FR-732 (river courses), FR-733 (town sizes), FR-734 (tray after zoom).

Plan-lite: `components/map/riverCourse.ts` works out each river tile's pieces from its six brick neighbours (river links and water) as linear maps of the pack pictures; `Tile/TileRiver.tsx` draws them after the tile picture. `townSize`/`publicTownSize` in `towns/townView.ts` feed `selectTownMarkers`' new `size`, which `seatTileArt` turns into the picture. `TileWorkers` re-measures the open tray on a zoom change or a map scroll (next frame). Consumers: Tile, MapView. Verify: the tests below and the gate. Objection: the rules do not say what makes a town a hamlet, village or town; the size follows our town's development, and a rival's shows only its public depot or port so FR-625 holds. Hamlets are what every new game's towns show now (none is connected on turn 1). The six pictures are appended to A6's map-tiles sheet (frames 42 to 47), so the first paint stays one sheet request.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-732 to FR-734 | `npx vitest run tests/ui/riversAndTowns.test.tsx` | "Tests 11 passed (11)" (incl. all 63 link mixes on an even and an odd row) |
| FR-734 red before the fix | same, with `TileWorkers.tsx` stashed | "Tests 1 failed" (the zoom case) |
| older map tests updated | `npx vitest run tests/ui/railLine.test.tsx tests/ui/townInspection.test.tsx tests/ui/mapIcons.test.tsx tests/ui/cityCampArt.test.tsx tests/ui/inkArt.test.ts tests/ui/icons.test.tsx` | all pass |
| gate after merging main (A6 sheet) at `58892d5` | `npm test`; `npm run build`; Playwright (2 workers); `npm run test:perf` | "Tests 5258 passed (5258)"; build ok; "211 passed", "FR-339 first paint: 7 pack files, 1503877 bytes"; "Tests 3 passed (3)" |
| review (Sonnet 5.5 xhigh) | one reviewer on the diff | no blocker; fixed: the false "tile name says River" claim, stale GiRiver and art-count docs, a test over every link mix; nits kept (memo keyed on the map, selector on the whole map) |

## 2026-12-03 Sea battle report

Size: S (roadmap A4, owner "Finish and fix"; FR-736, FR-737 from the screens block, allotted by the coordinator).
Plan-lite: a naval engagement's News line carries its event (`NewsItem.seaBattle`) and opens `SeaBattleModal`
(store `seaBattleShown`, one dialog at a time); `seaBattleView` turns the event into the result, the outcome words
(`navalOutcomeText`, now shared with the News line) and per-ship hull and fate; the three marks join `NAVAL_MARK_ART`.
Tests: win, loss, sinking, drawn battle seen from outside, old report (unit); the Sundmark sea-war e2e opens the report.
Objection: written alongside the code rather than red first; the e2e confirms it on a real engine battle.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-736, FR-737 | `npx vitest run tests/ui/seaBattleReport.test.tsx` | `Tests 5 passed (5)` |
| unit suite | `npm test` | `Tests 5243 passed` after the screenArt list took the three marks |
| types, lint | `npx tsc --noEmit`, `npm run lint` | no output |
| build | `npm run build` | `Compiled successfully` |
| e2e | `npx playwright test` (2 workers) | `211 passed (7.2m)` |
| perf | `npm run test:perf` | `Tests 3 passed (3)` |

## 2026-12-03 Warning and success toasts (FR-738)

Size S/M (roadmap A5). Plan-lite: two more `ToastTone`s with `NOTICE_ART.warning`/`success` and CSS edges; consumers are
`endTurn` (new `store/controls/turnStartWarnings.ts`, the HUD's food and upkeep texts) and `DefenderPrompt`; tests in
`tests/ui/toastTones.test.tsx` plus the FR-707 deploy test; verify `npx vitest run tests/ui/toastTones.test.tsx`.
Objection: the turn-start warning repeats the HUD alert line; kept because the toast is what catches the eye after End
Turn, and it goes after 6 s. Only `endTurn` (the UI path) shows it, so headless runs and perf are untouched.

## 2026-12-02 Army groups: Active and Defend

Size: M. Owner play-test 2026-12-02 (army part of his message): armies travel as a group instead of being hand-picked; Defending guards cannot be selected; active troops are auto-selected and "Next" selects the next one as a group; two tabs, Active and Defend, with bulk moves between them. FR-717 (the `setStance` order and the guard rules), FR-718 (the tabs, the group ticked on open, bulk moves), FR-719 (Next army, Escape).

Plan-lite: engine `Regiment.stance?: "defend"`, order `setStance`, status `guarding`; `checkOwnRegiments` refuses guards a march or a disband; `defenceDeployment` skips them. UI `ArmyModal` tabs, `stanceControl`, `activeGroupIds`, `nextArmyGroup`, `NextArmyButton`. Tests `tests/engine/armyStance.test.ts`, `tests/ui/armyGroups.test.tsx`; older Army screen tests start from no ticks (the helper clears the group) and open the Defend tab for militia. Objection: auto-ticking on open means closing the screen leaves the group selected, so the next click on one of our provinces marches it. That is the owner's "auto selected" and the map line and ringed marker show it; Escape now drops it. His third state ("inactive (stay)") is folded into Defend, as his two-tab suggestion says. Tests were written with the code, not red first.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-717 | `npx vitest run tests/engine/armyStance.test.ts` | "Tests 6 passed (6)" |
| FR-718, FR-719 | `npx vitest run tests/ui/armyGroups.test.tsx` | "Tests 11 passed (11)" |
| older Army screen tests | `npx vitest run tests/ui/armyDialog.test.tsx` | "Tests 38 passed (38)" |
| lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | clean, clean, "Compiled successfully" |

| after merging main (voyages, tutorial) | `npm test`; `npm run build`; `npx playwright test` (2 workers); `npm run test:perf` | "Tests 5119 passed (5119)"; "Compiled successfully"; "206 passed (6.3m)"; "Tests 3 passed (3)" |

Review (Sonnet 5.5): no blocker. Fixed: an empty province no longer wipes a group selected elsewhere (F3), an empty Defend tab says so (F5), the Escape doc line (F7), and the test gaps (F1, F2: FR-279 return, kept ticks, Active Tick all, an attack, rail and sea for a guard, a guard through an upgrade). Logged: the computer's `fieldRegiments` does not filter guards, BACKLOG T-016 (F8; T-014 is held by the Great Powers thread). Left: F4 (unticking all and closing re-ticks the group on reopen: a null selection means none chosen) and F6 (the arrow keys assume two tabs).



## 2026-12-02 The City is the painted capital (FR-731)

The owner picked mockup A of three (`/mnt/project-files/screens/city-options/`). Above 1100 px the City draws `city/city-ground.png` at 3:2 (a size container), the plots on `CITY_SPOTS`; the painted Capitol is the Capitol's hit area; a masked patch of the picture's own grass covers its mine (the file stays byte for byte). At 1100 px and below the FR-726 cards stay, the two modes complementary media queries. FR-343's "city-ground unused" rule gives way (FR-272, FR-318, FR-319, FR-343 rows annotated).

| Check | Result |
|---|---|
| `npx vitest run tests/ui/cityView.test.tsx tests/ui/inkArt.test.ts` | 53 passed |
| `npm test` | 5112 of 5113; the 1 was the palette guard (two colour literals in the new CSS), fixed with tokens and re-run: `tests/ui/palette.test.ts` + City 50 passed |
| `npx tsc --noEmit`, `npm run lint`, `npm run build` | clean |
| e2e (local recipe, 2 workers) | 206 passed |
| `npm run test:perf` (alone) | 3 passed |
| Review (subagent) | applied: the guard scanned `city-ground` and the new `--city-ground` property matched it (renamed `--city-scene`, scan `city-ground.png`); a fractional gap between 900 and 901 px media queries (now `not (max-width: 1100px)`); labels too wide for the picture at 901 to 1100 px (cards there); stale docs fixed |

## 2026-12-02 City popups and HUD (FR-729, FR-730)

Owner play-test, relayed: "when clicking on the build inside the city it should open the inner popup / also the city should have it's own HUD similar to the original game". Plan-lite: a store field `cityBuilding` and a `CityBuildingModal` that reuses the Capital's card and panel components for one building; a read-only `CityHud` at the City's right. The art itself waits on the owner's pick of three mockups (`/mnt/project-files/screens/city-options/`). No screenshot of the original city screen was in the project files; the HUD follows rules 11 §4 (labour list and stock at the edges).

| Check | Result |
|---|---|
| `npx vitest run tests/ui/cityView.test.tsx` | 19 passed |
| `npm test` | 244 files, 5053 passed |
| `npx tsc --noEmit`, `npm run lint`, `npm run build` | clean |
| e2e (local recipe, 2 workers) | 203 passed |
| `npm run test:perf` (alone) | 3 passed |
| Review (subagent) | no bugs; applied: HUD narrower at 900 to 1200 px, HUD named "City summary", unused export dropped |
## 2026-12-02 Conquered land — the former capital collects, minor land undeveloped

Size M (fix). Owner play-test: after taking Arvelia's capital nothing around it reached Transport, and the land should be
undeveloped. Rules: conquered land works like home land and its resources enter the network (08 §4 [M p18, p35]); a
conquered minor's depots link to the former capital (04 §3 [04:W7]); tiles developed by others remain (03 §5 [M p35]);
conquered land needs no purchase [M p80], so re-developing uses the ordinary civilians, not Buy land.
Root cause: conquest removed the minor's rail, depots and ports and the winner had no hub there, so `hubOf` found none;
the minor's level-1 ring and its hand-mined seams kept their levels.
Plan-lite: FR-688 `transportConnectivitySystem` records `formerCapitals` from the map (capital tiles a nation holds that are
not its own), adds them to the graph and the search starts, `hubsOf` collects there (kind `former-capital`); FR-689
`passProvince` puts a minor's tiles at level 0 except holdings. Both behind rules revision "conquest" (FR-641 replays).
Objection: the former capital needs no sea link and ignores blockade (assumed, no source); the computer's rail plan still
starts only at its own capital (T-015).

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the fix | `npx vitest run tests/engine/conqueredLand.test.ts` (src stashed) | "Tests  6 failed \| 2 passed (8)" |
| Green after | same | "Tests  9 passed (9)" |
| Moved pins re-recorded, nothing else | 14 affected files | "Tests  289 passed (289)" (see T-015 for every number) |
| Review finding fixed (former capital fished through blockades) | `npx vitest run tests/engine/conqueredLand.test.ts` | red "1 failed \| 9 passed (10)" without, "Tests  10 passed (10)" with |
| Gate | `npm test`, lint, `tsc --noEmit`, build | "Tests  5021 passed (5021)", lint/tsc/build exit 0 |
| e2e (2 specs updated: FR-505 line gone, "conquest" marker) | local Playwright recipe | "200 passed", then the 2 updated specs "5 passed" |
| Perf | `npm run test:perf` | "Tests  3 passed (3)" |
## 2026-12-02 Voyages through the sea regions

Size M. Roadmap item "zone-by-zone ship movement" (coordinator, finishing the roadmap). Plan-lite: (1) the change: `engine/navy/voyages.ts` gives a voyage a route of sea regions (FR-696) and a length of `ceil(boundaries / slowest speed)` turns; `interceptionsSystem` moves a squadron along it, a squadron at sea carries `voyage` and no approach; (2) consumers: fleet orders, the computer's blockade and coastal defence, the shipyard berth, the map marks, the Fleet panel and Task Force Report; (3) tests: FR-780 to FR-783 in `tests/engine/seaVoyages.test.ts` (11), FR-784, FR-785 in `tests/ui/seaVoyage.test.tsx` (4); (4) verify: `npm test`; (5) Objection: owner card Q144 chose one-turn crossings to coasts on 2026-11-22; this keeps coasts as destinations and adds travel time only, reversible by setting every voyage to one turn.

Tests were written after the engine change (not red first); recorded here. Moved tests (the rule change, not a regression): `navalFleet.test.ts` FR-549 now sails until arrival and checks the turns equal `voyageTurns`, FR-552's third squadron is made fast to arrive in the same turn; `sim/navalOutcomes.test.ts` FR-559 sails the Ship-of-the-Line until it arrives, and makes the relief fast for the simultaneous-sortie case; `sim/navalCampaign.test.ts` FR-559's scripted landing makes the human's Ship-of-the-Line fast so its pinned timeline (sail 2, station 3, land 4) holds. No computer-only game changed: the 48 FR-559 campaign games (24 seeds, idle and diplomat) and every protected floor passed unchanged.

| Claim | Command | Result (quoted) |
|---|---|---|
Review (code-review skill, medium, on the diff against main): five findings. Fixed: a pending Return now says when it arrives; the Fleet panel's destination starts on the coast the squadron is bound for (Patrol no longer sends it to the first listed coast by default); the army's transport line says the squadron is at sea; FR-780's text no longer claims the route region is always the drawn tile. Not a bug: "a Blockade voyage arrives after peace still blockading": a Blockade is stored as no mission, exactly as a plain Sail (valid without war), and `isPortClosed` closes a port only for a squadron at war with its owner, so a peace coast is not closed (same as a one-turn Sail there before this change).

| unit suite | `npm test` | "Test Files  246 passed (246)", "Tests  5064 passed (5064)" |
| types | `npx tsc --noEmit` | no output |
| lint | `npm run lint` | no warnings |
| build | `npm run build` | "○  (Static)  prerendered as static content" |
| browser suite | `npx playwright test` (local recipe, 2 workers) | "201 passed", 2 failed in `m17-sea-war.spec.ts` (both sail a Ship-of-the-Line one turn); re-recorded for the two-turn voyage (the landing turn moves to 11, where the Council also meets), then "5 passed" for `m17-sea-war` and `sea-map` |
| timing | `npm run test:perf` | "Tests  3 passed (3)" |
## 2026-12-02 New-player tutorial

Size: M. Roadmap "New-player guidance" was partial (How to play and first-turn hints, no tutorial; card Q98's second option). FR-790 to FR-796 from the coordinator's block FR-790 to FR-799. UI only: the store gains `tutorialStep` (reset by a new or restored game); `components/tutorial/` holds the pure steps (`tutorialSteps`, `tutorialSnapshot`) and the card with its ring.

Plan-lite: the change is a card and a ring over the page, consumed by page.tsx, started from How to play and About; tests `tests/ui/tutorial.test.tsx` (FR-790 entry points and reset, FR-791 card and view-only, FR-792 steps and marks, FR-793 each auto-advance, FR-794 `targetBox` and the ring, plus `e2e/tutorial.spec.ts` for FR-795 at 390x844); verify with those and the gate. Objection: the card sits over every dialog at the map's bottom right, so on the Capital it covers part of the second row of cards (the player can press Next or End tutorial); a card docked in the dialog itself would mean touching every dialog.

Red before the build: `npx vitest run tests/ui/tutorial.test.tsx` with the source stashed gave "Failed to resolve import "@/components/tutorial/Tutorial"", "Test Files 1 failed (1)".

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-790 to FR-794 (first build) | `npx vitest run tests/ui/tutorial.test.tsx` | "Tests 27 passed (27)" |
| FR-790 to FR-796 in the page | `npx playwright test e2e/tutorial.spec.ts` | "3 passed (27.4s)" |
| neighbours (About, City, names, palette) | `npx vitest run tests/ui/about.test.tsx tests/ui/cityView.test.tsx tests/ui/accessibleNames.test.tsx tests/ui/palette.test.ts tests/ui/noEmoji.test.ts` | "Tests 70 passed (70)" |
| lint, types | `npm run lint`, `npx tsc --noEmit` | clean |
| full unit suite | `npm test` | "Tests 1 failed / 5075 passed (5076)": FR-236's scan found the literal role text in a Tutorial.tsx comment; reworded, `npx vitest run tests/ui/dialogs.test.tsx` "Tests 52 passed (52)" |
| build | `npm run build` | "Compiled successfully" |
| e2e (2 workers) | `npx playwright test` | "206 passed (6.8m)" |
| review (Sonnet 5.5 xhigh): no blocker; should-fix: the army step moved on at the first tick, Back bounced forward, the phone card covered City, a covered control still got a ring, two islands has no minors or army | fixed (FR-793 change-only and Army screen closed, FR-794 `elementFromPoint`, FR-795 under the top bar, new FR-796, production moves on when the Capital closes, Demo stock from `DEMO_START`); `npx vitest run tests/ui/tutorial.test.tsx` and `e2e/tutorial.spec.ts` | "Tests 32 passed (32)"; "3 passed (17.4s)" |
| after the fixes: neighbours, lint, types, perf | `npx vitest run tests/ui/dialogs.test.tsx tests/ui/tutorial.test.tsx tests/ui/about.test.tsx tests/ui/palette.test.ts`; `npm run lint`; `npx tsc --noEmit`; `npm run test:perf` | "Tests 122 passed (122)"; clean; clean; "Tests 3 passed (3)" |

Left open (nits): with a dialog open its focus trap keeps the card out of the Tab order (the pointer still works); at 1280 px the card can overlap the right end of the map's status line during the army step.

## 2026-12-02 Three or four Great Powers

Size: M. Coordinator's lane, roadmap "Number of Great Powers" and IS-20 (allied defence needed a third power). FR-800 to FR-808.

Plan-lite: `newGame({ greatPowers })` (2 default) feeds `buildWorld`, which allows 3 or 4 only on Random (`MANY_POWER_WORLDS`); `randomWorldPlan` lays out three bands on a taller map (24 x 24, 32 x 30) with `manyPowerOrigins`, and with 2 keeps the old draw order; `EXTRA_FOUNDINGS` adds Corvenia and Estmoor; colour slots 3 and 4; the New game panel and Stats; `replaySession` passes the count. Tests: FR-800, FR-801, FR-803 to FR-805 in `tests/engine/manyPowers.test.ts`; FR-802 in `tests/engine/randomWorld.test.ts`; FR-806 `tests/ui/newGameOptions.test.tsx`, `tests/ui/statsPage.test.tsx`, `e2e/many-powers.spec.ts`; FR-807 palette, flag and watchNation tests; FR-808 `tests/store/randomMapReplay.test.ts`. Objection: the hand-made worlds stay at 2 (a third island moves every continent baseline); the owner may want 3 or 4 on the Continent too.

The engine needed no change for more powers: a 40-turn headless sweep (3 and 4 powers, both sizes, idle, scripted and diplomat humans, seeds 1 and 2) found no invariant violation and no refused computer Order before any test was written. Tests were written after the code; red shown by stashing `src/`: "Tests 14 failed (14)". Balance (the human wins less, Large 4-power Councils end early, computers make no alliances) is BACKLOG T-014, measured on 72 games.

Review (Sonnet 5.5 xhigh): no blocker; 2-power worlds byte-identical to the parent on 600 seeds x 2 sizes; widened FR-802 to 700 seeds, no overlap. Should-fix, all fixed: `replaySession` rebuilt a 4-power save with 2 powers (FR-808), FR-803 asserted less than its row (idle humans, the end, the two-thirds threshold, an unequal-strength vote), Stats line unit test, FR-807 grass contrast and hex cross-check.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-800, FR-801, FR-803 to FR-805 | `npx vitest run tests/engine/manyPowers.test.ts` | "Tests 16 passed (16)" |
| FR-802 (67 seeds x 2 sizes x 3 and 4 powers) | `npx vitest run tests/engine/randomWorld.test.ts` | "Tests 150 passed (150)" |
| FR-806 to FR-808 and the palette | `npx vitest run tests/store/randomMapReplay.test.ts tests/ui/statsPage.test.tsx tests/ui/palette.test.ts` (with manyPowers) | "Tests 64 passed (64)" (one red first: the unequal-vote test, fixed in the test) |
| full unit suite before merging main | `npm test` | "Tests 5140 passed (5140)" |
| lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | clean, "BUILD EXIT 0" |
| e2e before the review fixes | `npx playwright test` (2 workers) | "205 passed (8.2m)" (the m18e keyboard pin gained the Great Powers field) |
| gate after merging main (tutorial, voyages, conquered land) | `npm test`; `npm run lint`; `npm run build`; `npx playwright test` (2 workers); `npm run test:perf` alone | "Tests 5198 passed (5198)"; clean; "Compiled successfully"; "208 passed (7.6m)"; "Tests 3 passed (3)" |

## 2026-12-02 City view — the capital's buildings open its screens

Size: M. Owner play-test 2026-12-02: "I would prefer like the original game to have a city with all the buildings that I can click on". FR-726 (the City view, its map button and the key "c"), FR-727 (a building opens its screen), FR-728 (empty lots). UI only: no Order, no engine change; the store gains `isCityOpen` and `capitalAt` (the Capital's opening section), both reset by a new or restored game.

Plan-lite: the change is `components/city/` (a pure `cityPlots` view and the `CityView` layer under the top bar), consumed by the page and the top bar; tests in `tests/ui/cityView.test.tsx` (FR-726 order, names, art, back/Escape, top bar; FR-727 each target; FR-728 lots and notes); verify with that file and the gate. Objection: the way in is a button over the map, not the top bar. A first build put City first in the top bar: e2e found the game-over bar 68 px too wide at 1800 px and the phone strip scrolled, so it moved to the map's bottom left (above the zoom steps). Swapping Open Capital for the City instead would move about 30 e2e steps; the owner can still ask for it.

`city/city-ground.png` stays unused (FR-343): it bakes in a capitol, a mine and houses. The plots draw `terrain/grass-base.png` and the shipyard `open-water.png`. Re-recorded pin: the How to play first-turn line (tests/ui/about.test.tsx). Review (Sonnet 5.5 xhigh): 1 blocker and 2 should-fix were the top-bar placement, gone with the move; fixed the rest: map and pane `inert` under the City, the map's keys and Ctrl+wheel off there (Escape kept a selection), focus back on close, tests for the restore reset, the card scroll, the Power Plant, "Not built", pending capacity and a parity test with the Capital's cards.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-726 to FR-728 | `npx vitest run tests/ui/cityView.test.tsx` | "Tests 15 passed (15)" |
| full unit suite (after merging main `4f53c95`) | `npm test` | "Tests 5026 passed (5026)" |
| lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | clean, "Compiled successfully" |
| e2e | `npx playwright test` (2 workers) | "201 passed", 1 failed: FR-339 first paint 21 files (the button's capitol picture); drawn from the interface sheet instead, rerun "FR-339 first paint: 20 pack files, 1895669 bytes", "1 passed" |
| first build in the top bar | `npx playwright test` | "7 failed, 195 passed": FR-467 game over at 1800x1000 "the score block ends at 361.09375, past the buttons' start at 293.625", m18f-credit strip scrolled 5 px, five Tab-order pins; hence the move to the map |
| perf | `npm run test:perf` (alone) | "Tests 3 passed (3)" |
| after merging main `03d962b` (ships on the map) | `npm test`; `npm run build`; `npx playwright test` (2 workers); `npm run test:perf` | "Tests 5049 passed (5049)"; "Compiled successfully"; "203 passed (7.1m)", "FR-339 first paint: 20 pack files, 1895669 bytes"; "Tests 3 passed (3)" |

## 2026-12-02 Ships and sea regions on the map

Size: M. Owner play-test: "I don't see any ships after building them", "I don't see sea regions". FR-696 to FR-699 (map lane, top of its block). The regions are a view of the water (`engine/map/seaRegions.ts`); squadrons still sail to a coast's approach, so no save, digest or protected result moves. The squadron marks load the ship pictures only when a squadron exists, so the FR-339 first paint is unchanged (a new game has none).

Plan-lite: pure `seaRegionsOf(map)` and `approachTiles(state, approach)`; views in `components/navy/squadronView.ts`; `SeaNames` and `SquadronMarks` in `components/map/SeaLayer.tsx`; `openShipyard` in the overlay slice. Tests: FR-696 regions cover the water once, connected, named once; FR-697 marks on water, missions, two tiles off one coast; FR-698 button opens the Shipyard; FR-699 report and Tile Info wording. Objection: the original's sea zones were also movement spaces (speed in zones a turn); here they are names only, so a squadron still reaches any coast in one turn.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-696, FR-697 engine | `npx vitest run tests/engine/seaRegions.test.ts` | "Tests 14 passed (14)" |
| FR-696 to FR-699 UI | `npx vitest run tests/ui/seaMap.test.tsx` | "Tests 9 passed (9)" |
| FR-706 wording, FR-160 store key | `npx vitest run tests/ui/taskForceAndDefender.test.tsx tests/store/computerNations.test.ts` | "Tests 21 passed (21)" |
| review (Sonnet): the report's sea could differ from the mark's; a third "Lesser" name repeated | fixed in `2551630`; `npx vitest run tests/engine/seaRegions.test.ts tests/ui/seaMap.test.tsx tests/ui/taskForceAndDefender.test.tsx` | "Tests 32 passed (32)" |
| full unit suite after merging main (FR-774 to FR-776) | `npm test` | "Tests 5034 passed (5034)" |
| lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | clean |
| e2e (incl. `e2e/sea-map.spec.ts`), perf | `npx playwright test` (2 workers); `npm run test:perf` | "203 passed (7.4m)"; "Tests 3 passed (3)" |

## 2026-12-02 Play-test round 2 — short arrows, way cursors, larger civilians

Size: S. FR-774 (arrows at most 56 px, next to the city they leave), FR-775 (civilians on towns at 32 px; way marks 20 px), FR-776 (with regiments selected, the cursor shows the way a click sends them). UI only. The migrant cap question went to the owner (gaps.md B8 guess); conquest bugs, the City view, ships on the map and sea regions went to their own threads or the roadmap.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-774 to FR-776 | `npx vitest run tests/ui/armyMarkers.test.tsx tests/ui/marchOnMap.test.tsx tests/ui/accessibleNames.test.tsx` | "Tests 42 passed (42)" |
| full unit suite | `npm test` | "Tests 5011 passed (5011)" |
| lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | clean |
| e2e | `npx playwright test` (2 workers) | "200 passed", then the 2 updated arrow specs "1 passed" each; perf "Tests 3 passed (3)" |

## 2026-12-02 Play-test feedback — moving armies and town names

Size: M. Owner play-test of the rebuilt preview. FR-770 (send by a map click), FR-771 (green attack-shaped arrow), FR-772 (town names), FR-773 (rail and sea folded into the move, a mark per way). No engine rule changed: `pendingArmyOrders` now keeps the way (`via`) of each pending move for the arrows. Assumptions in the requirements section. The owner's "100 of everything" is FR-679's Demo level, which the previous preview (PR 77) predated.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-770 to FR-773 | `npx vitest run tests/ui/marchOnMap.test.tsx tests/ui/armyMarkers.test.tsx tests/ui/armyDialog.test.tsx` | "Tests 8 passed (8)", "18 passed", "37 passed" |
| full unit suite | `npm test` | "Tests 5010 passed (5010)" |
| lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | clean |
| e2e, perf | `npx playwright test` (2 workers); `npm run test:perf` | "202 passed (7.8m)"; "Tests 3 passed (3)" |

## 2026-12-02 Task 87 — Council end game: decline an early election

Size: S. Coordinator task (night shift): merge pull request 62 and finish the Council end game. Pull request 62 was already merged at `f3fa5f0` (2026-11-29); the roadmap still called it open. What the original has and the remake lacked: the v1.1 rule "a solo player elected before 1915 may refuse and keep playing" (rules 01 §4).

Plan-lite: a `declineCouncil` Order, the one order accepted after game over, human winner of a non-last meeting only; consumed by the game-over screen's "Decline and play on". Tests: FR-760 engine (validate, apply, refusals, purity), FR-761 the screen, FR-762 replay of a declined session. Verify: the three test files, then the full gate. Objection: the original's refusal may have had a cost (relations, a war) that no source records; assumed none and written in the FR section.

Red (before implementing): `npx vitest run tests/engine/declineCouncil.test.ts` "Tests 5 failed | 2 passed (7)" (expected `{ ok: true }`, got `game-over`).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-760 engine | `npx vitest run tests/engine/declineCouncil.test.ts tests/engine/validate.test.ts` | "Tests 218 passed (218)" |
| FR-761, FR-762 screen and replay | `npx vitest run tests/ui/declineCouncil.test.tsx tests/ui/scoreAndGameOver.test.tsx tests/ui/councilDialog.test.tsx` | "Tests 75 passed (75)" |
| lint, types | `npm run lint`, `npx tsc --noEmit` | "0 errors, 1 warning" (the warning is on main), tsc clean |
| full unit suite | `npm test` | "Tests 1 failed / 4985 passed": FR-302's purity scan (validation now reaches `decline.ts`); narrowed with a pin, `tests/engine/purity.test.ts` "Tests 11 passed (11)" |
| review | one reviewer agent on the diff | no blocker; fixed: the list wording of several declines; recorded: the declined turn's news still says "Game over" |
| build, e2e, perf | `npm run build`; `npx playwright test`; `npm run test:perf` | build clean; "202 passed (6.4m)"; "Tests 3 passed (3)" |

## 2026-12-01 Task 86 — the Power Plant

Size M. Roadmap item "Add the Power Plant (card Q134)". Owner's standing rule: an undocumented number gets a reasonable default, recorded as an assumption. Used gaps.md A9's default (1 Fuel -> 1 labour) and rules 05's factory ladder.
Plan-lite: change `types/Industry.ts` (`powerPlant?`), `definisions/powerPlant.ts`, orders `expandPowerPlant` and `setPowerPlant` (`orders/industryOrders.ts`, `validate.ts`, `apply.ts`), `industry/productionPlan.ts` (fuel burned first, power joins the labour), `systems/productionSystem.ts` (steps in service, two events), the capital's `PowerPlantCard`; tests FR-685 → no plant at start, Oil Drilling, ladder and cost, cancel; FR-686 → order limits, labour total, stock limit and events, extra production, computer untouched; FR-687 → card hidden, build, fuel control, short note. Verify `npx vitest run tests/engine/powerPlant.test.ts tests/ui/powerPlantCard.test.tsx`. Objection: a separate `powerPlant` field rather than a `BuildingType`; adding a building type would add an entry to every nation's start state (every start digest) and to the computer's plans, which then would need tuning.

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the build | the two files with src restored to main | `Tests  12 failed \| 2 passed (14)` |
| FR-685 to FR-687 | same, built | `Tests  10 passed (10)`, `Tests  4 passed (4)` |
| Review (one reviewer pass) | blocker: FR-003 needed accepted examples for the two orders (added); should-fix: lowering the fuel could take labour already committed, now refused with `insufficient-labour` (the plan clamps work, so the check compares the lowered total with today's committed labour); nits: setting fuel with no plant refused, the card uses the shared Oil Drilling check | `npx vitest run tests/engine/powerPlant.test.ts tests/ui/powerPlantCard.test.tsx tests/engine/validate.test.ts` `Tests  226 passed (226)` |
| First full run after merging main | `npx vitest run` | `Tests  5 failed \| 4967 passed (4972)`: four `labourOf` shapes (the new `power` field; now present only when the plant makes power) and FR-333's card count (the card's test id began `building-`; now `power-plant`) |
| Gate | `npx vitest run`; tsc; lint; build; Playwright (2 workers); `npm run test:perf` alone | `Tests  4972 passed (4972)`; tsc exit 0; lint 0 errors; build exit 0; Playwright `202 passed (6.4m)`; perf `Tests  3 passed (3)` |
| Computer | not changed | its labour budget leaves out power: BACKLOG T-012 |

## 2026-12-01 Task 83 — FR-585 rivers and land in the hand-made worlds

Size M. Roadmap item "Draw terrain and rivers into the two fixed starting worlds". FR-585 says "stop on movement", so each placement was measured one at a time against the protected floors before it was kept.
Plan-lite: change `engine/world/twoIslands.ts` (river), `continent.ts` (minor land, Arvelia river), `startWorld.ts`, `worlds.ts`, `newGame.ts` (option `landEdition`), `store/gameSlice.ts` (app starts edition 2), `sessionReplay.ts` and `persistence.ts` (replay the recorded land); tests FR-585 → placements, rivers reach a mouth, coastline/capitals/provinces/twins unchanged, only the drawn tiles differ; FR-684 → recorded, ignored on random, app default, replay old/new, save read. Verify `npx vitest run tests/engine/landEdition.test.ts`. Objection: engine tests keep measuring edition 1, so a later change could move edition 2's floors unseen; edition 2 was measured once here.
Decision (no owner input needed): a game records its land edition so that saves made before FR-585 replay on their own land (FR-587); without it, every old save's replay changed (developerSave, legacyTechnology, the 400-turn campaign all failed in the first attempt).

| Claim | Command | Result (quoted) |
|---|---|---|
| Baseline on main 951e69f | `npx vitest run` | `Tests  4810 passed (4810)` |
| First attempt (river + six Great Power tiles, no edition) | `npx vitest run` | `Tests  61 failed \| 4749 passed (4810)`; FR-125 seed 3, FR-124 dead end, FR-487 20/24, FR-489 23/24 |
| Placements one at a time | the four protected files, see BACKLOG T-011 | river alone `117 passed (117)`; each Great Power tile red; minor mountains, scrub (10-1) and Pellis wool `117 passed (117)` |
| Red before the build | `npx vitest run tests/engine/landEdition.test.ts` with src stashed | `Tests  6 failed \| 4 passed (10)` |
| FR-585, FR-684 | same, built | `Tests  10 passed (10)` |
| Edition 2's protected results | default edition set to 2 for one run: `npx vitest run tests/engine/scriptedScore.test.ts tests/engine/scriptedRail.test.ts tests/engine/sim/ tests/engine/continentScore.test.ts tests/engine/twoIslandsGolden.test.ts tests/engine/v2Trade40.test.ts` | `Tests  3 failed \| 302 passed (305)`: only the exact FR-247 trade baseline (2) and the FR-481 seed-1 trader record; every floor green |
| Store pins | `npx vitest run tests/store` | app start digest `de74b00e…` -> `8d465be2…` (FR-684), the original land's digest kept as `appOriginalLand`; store comparisons name `landEdition: 2` |
| Browser, first run | Playwright (2 workers) | `5 failed \| 195 passed (6.9m)`: FR-339 first paint 21 files (Pellis's `wool-1.png`), Pellis now sells Wool (m18f twice, m7 Board title), m15 bought 7 of 8 (Lorran scrub cut its timber) |
| Fixes | scrub dropped; `wool-town.webp` sheet (wool-1 + town, `scripts/build-capital-farmland-atlas.mjs`); three e2e expectations re-recorded with FR-585 notes | the four specs `14 passed (38.5s)`, `FR-339 first paint: 20 pack files, 1895669 bytes`; edition 2's protected run again `3 failed \| 302 passed (305)` (the same exact records only) |
| Browser, full | Playwright (2 workers) | `200 passed (6.6m)` |
| Review (Sonnet, high) | one reviewer pass over the diff | no blockers; fixed: TileIcon render test for the sheet (town plain and crowded, wool frame 0), replay of Demo and two-islands games on edition 2 after a turn with orders, `startNewGame` keeps an explicit edition only when given; FR-339's count quoted above |
| Unit gate | `npx vitest run`; `npx tsc --noEmit`; `npm run lint` | `Tests  4822 passed (4822)`; tsc exit 0; lint: only the untracked local Playwright config and the existing warning |
| Gate after merging main | `npx vitest run`; tsc; build; Playwright (2 workers); `npm run test:perf` alone | `Tests  4953 passed (4953)`; tsc exit 0; build exit 0; Playwright `202 passed (6.9m)`; perf `Tests  3 passed (3)` |

## 2026-12-01 Military task 3 — medals and Generals

Size M. Coordinator 2026-12-01, military track part 2b. Plan-lite: survivors count victories and defeats; a medal per 3 or 5 (max 4) adds 25% firepower and initiative; a General at 20, 75 and 130 ARMS adds one medal to the regiments of his province (defending it or attacking from it), moved at once by `moveGeneral`; a reward card. Consumers: `fightBattle`, `combatSystem`, a new `generalSystem` after `upgradeSystem`, the Army screen, the reward queue, the news. A new rules revision "medals" (FR-641) keeps old saves replaying exactly; it also gates FR-711's free militia, which answers military task 2's objection. Test rows: FR-713 to FR-715 → `tests/engine/generalsAndMedals.test.ts`; FR-713, FR-715, FR-716 → `tests/ui/generalsAndMedals.test.tsx`.
Objection: a General is a nation-level record in a province, not a regiment, so he does not march with an army; the player brings him over from the Army screen. The pack has no General picture (the card uses the Cuirassiers' rider).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-713 to FR-716 | `npx vitest run tests/engine/generalsAndMedals.test.ts tests/ui/generalsAndMedals.test.tsx` | `12 passed`, `5 passed` |
| Protected results | `npm test` with medals and Generals | `Tests 4917 passed (4917)`. Moved and re-pinned: the rules marker in 10 assertions ('m18r' to 'medals'); NR-038 turn 10 and 11 digests, marker only (each 'm18r' substitution recovers the old digest); FR-357 save sizes +2 (marker) and +56 (battle counts at turn 40); FR-003 has a `moveGeneral` example. No FR-125, FR-545, FR-546, FR-488/489, FR-260, FR-597 change: the computer never reaches 20 ARMS (tuning backlog T-009). |
| Review (Sonnet, one pass) | fixed: a rival's General and withdrawal hid from our news (FR-722); a test for the defending General and his "m18r" replay. Not changed: an "attacker-won" battle with every attacker routed cannot happen (defenders fire first each round); FR-711's gate only differs for a save played in the 20 minutes between PR 84 and this change with Breech-Loading Rifles | `npx vitest run tests/engine/generalsAndMedals.test.ts tests/ui/generalsAndMedals.test.tsx` `13 passed`, `6 passed` |
| Full gate | `npm test`; tsc; lint; build; Playwright (3 workers); `npm run test:perf` alone | `Tests 4919 passed (4919)`; tsc exit 0; lint 0 errors; build exit 0; Playwright `199 passed`, 1 failed on the 'm18r' marker in `e2e/m12-save.spec.ts`, updated to 'medals' and re-run `4 passed`; perf `3 passed` |

## 2026-12-01 Task 84 — M18u the original-style score sheet

Size S. Coordinator task: an original-style score screen, inspired by the genre, not the original's art. FR-723 `scoreSheet` gives the nine categories of rules 01 §5 with inferred weights (`definisions/scoreSheet.ts`) and inferred difficulty multipliers; FR-724 shows the player's sheet on the game-over screen above the unchanged standings. The sheet decides nothing, so no protected result moves; whether it should rank is card Q148.
Objection: two totals on one screen (the sheet's and FR-067's Score) can confuse until Q148 is decided.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-723 | `npx vitest run tests/engine/scoreSheet.test.ts` | `Tests  5 passed (5)` |
| FR-724 | `npx vitest run tests/ui/scoreSheet.test.tsx tests/ui/scoreAndGameOver.test.tsx tests/ui/dialogs.test.tsx` | `Tests  81 passed (81)` |
| FR-724 in the app | `npx playwright test e2e/m18u-score-sheet.spec.ts` (1280x720, 390x844; screenshots `/mnt/project-files/screens/score-sheet-*.png`) | `2 passed (18.7s)` |
| Full gate (on main `c7c2f53`) | `npm test`; tsc; lint; build; Playwright (2 workers); `npm run test:perf` alone | `4850 passed (4850)`; tsc exit 0; lint only the untracked local config and the existing warning; build exit 0; `202 passed (8.3m)`; perf `3 passed` |
## 2026-12-01 Military task 2 — era-2 regiments and upgrades

Size M. Coordinator 2026-12-01, military track part 2a (generals and medals follow as their own pull request, since they change combat for every game). Plan-lite: nine era-2 types with their unlocking technology; the Armoury offers each category's best type; `setUpgrade` pays now and settles after the recruits; militia upgrade free. Consumers: the Armoury view and order, the Army screen row, the turn phases (`upgradeSystem` after `recruitSystem`), the news. Test rows: FR-708 to FR-711 → `tests/engine/era2Regiments.test.ts`; FR-709, FR-712 → `tests/ui/era2Upgrade.test.tsx`. No protected result moves: the computer owns no technology on main, so it never meets an era-2 type.
Objection: an upgrade raises the new type's ordinal counter, so new regiment ids may skip numbers (still unique and rising). An old save replayed through the turn it bought Breech-Loading Rifles would now turn its Minutemen into Militia.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-708 to FR-712 | `npx vitest run tests/engine/era2Regiments.test.ts tests/ui/era2Upgrade.test.tsx` | `10 passed`, `4 passed` |
| Review (Sonnet, one pass) | no blocker; fixed: health kept proven against a no-upgrade run, cash refusal, refund of cash, two ordinals, Combat Engineers refused, exact Militia names, the UI reason; an upgrade refused for a regiment ordered to disband; technology texts; computer recruit lists logged as T-007 | `npx vitest run tests/engine/era2Regiments.test.ts tests/ui/era2Upgrade.test.tsx` `14 passed` |
| Full gate | `npm test`; tsc; lint; build; Playwright (3 workers); `npm run test:perf` alone | `Tests 4852 passed (4852)` (FR-199 and FR-272 tests now name era 1, FR-003 has a `setUpgrade` example); tsc exit 0; lint 0 errors; build exit 0; Playwright `200 passed (5.0m)`; perf `3 passed` |

## 2026-12-01 Task 83 — M18t reward pop-ups

Size S. Coordinator task (owner: "see what can be done in parallel"). Rules 11 §9: a reward card over the Imperial Times. The game grants one reward today, the Developer (FR-629), so FR-721 queues a card for each of the player's rewards at End Turn, shown after the Battle and Council screens and before Accept Offer; FR-722 keeps another nation's private. Tried FR-720 (rules 06, 07: the first colony gives two Clippers, for every controller): `25 failed | 4788 passed (4813)`, FR-545 13/24, FR-489 23/24, so reverted and logged as tuning backlog T-006 with its patch; card Q147 decided "wait for difficulty levels" under the owner's 2026-11-30 rule.
Objection: one card type only; the queue earns its keep when Generals, medals and the Clippers arrive.

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the build | `npx vitest run tests/ui/rewardPopup.test.tsx` before `RewardModal.tsx` existed | import of `@/components/RewardModal` failed |
| FR-721, FR-722 | `npx vitest run tests/ui/rewardPopup.test.tsx` | `Tests  5 passed (5)` |
| FR-720 measured | `npm test` with the Clippers patch | `Tests  25 failed \| 4788 passed (4813)` |
| Full gate | `npm test`; tsc; lint; build; Playwright (2 workers); `npm run test:perf` alone | `4815 passed (4815)`; tsc exit 0; lint only the existing warning; build exit 0; `200 passed (7.8m)`; perf `3 passed` |
## 2026-12-01 Military task 1 — Task Force Report and defender prompt

Size M. Coordinator 2026-12-01 (military track, FR-700 to FR-719 reserved). Plan-lite: squadrons get a standing mission (Blockade default, Patrol, Move, Landing = the site) through `setFleetMission`; Patrol and Move keep ports open, Patrol exposes enemy merchants on its sea at 1/4 (1/8 escorted); a Task Force Report in Fleet operations builds the Orders. The defender prompt names the most threatened province at the start of a turn and lets the Defense Minister rail free regiments there. Consumers: `isPortClosed`, `exposureOf`, the interception phase, sea landings, the Fleet panel, the page. Test rows: FR-700 to FR-703 → `tests/engine/taskForce.test.ts`; FR-704, FR-705 → `tests/engine/defenderPrompt.test.ts`; FR-703, FR-706, FR-707 → `tests/ui/taskForceAndDefender.test.tsx`. No protected result moves: the computer never sets a mission, so every existing squadron keeps Blockade.
Objection: the prompt warns before an attack instead of during it (no tactical map); the earlier skip (Task 75) called it pointless. It now carries a real choice: the minister's rail reinforcement or your own deployment. The tests were written after the engine change, not red first.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-700 to FR-707 | `npx vitest run tests/engine/taskForce.test.ts tests/engine/defenderPrompt.test.ts tests/ui/taskForceAndDefender.test.tsx` | `10 passed`, `7 passed`, `7 passed` |
| Review (Sonnet, one pass) | 1 should-fix: with a blockade and a larger patrol on one approach the patrol was named at blockade odds; fixed (`closesPorts` in `exposureOf`), new test red before the fix; test gaps (Blockade/Move pending, prompt close, next turn, offer wait) added | `npx vitest run tests/engine/taskForce.test.ts` before the fix `1 failed \| 10 passed`; after, with the UI file, `20 passed` |
| Full gate | `npm test`; tsc; lint; build; Playwright (3 workers); `npm run test:perf` alone | `Tests 4834 passed (4834)`; tsc exit 0; lint `0 errors, 1 warning` (existing); build exit 0; Playwright `2 failed \| 198 passed (8.8m)`: the idle war games now meet the prompt, so `e2e/idleWar.ts` closes it, then `3 passed`; perf `3 passed` |

## 2026-12-01 Task 85 — docs: settled decision cards Q84 to Q143, fort drawing finished

Size S. Roadmap items "Clean up the old decision cards Q84 to Q143 that later builds already settled" and "Finish fort drawing (FR-388)".
- Cards: of 55 open cards in Q84 to Q143, 49 are `settled` with a ruling naming the requirement rows that built their default (each row tested, or an owner decision such as FR-546 or FR-616); Q133, Q137, Q138 and Q143 are `done`, deferred to the difficulty levels like Q147 (computer behaviour). Still open: Q128 (living minors, never built) and Q134 (era-2 units; the Power Plant half is FR-685 to FR-687).
- FR-388: the two clauses that "wait for a decision" are written as the code and its tests behave: the mark follows `fortLevel`, the fort a battle counts, so a minor's capital (rated 1 by `fortLevelOf` only to block building there) shows none; FR-346's 30% check does not count the fort mark. Status tested; card Q88 settled. The roadmap's remaining item there is a finger drag on a real phone (FR-365), for the owner.
Objection: settling 49 cards in one pass trusts each row's status; a card whose default the owner never saw stays reopenable, and every ruling says so.

| Claim | Command | Result (quoted) |
|---|---|---|
| Cards settled | a script over `docs/report/roadmap.json` and the FR rows naming each card | `49 4` (settled, deferred); open in Q84 to Q143 afterwards: Q128, Q134 |
| FR-388 tests | `npx vitest run tests/ui/mapIcons.test.tsx tests/ui/accessibleNames.test.tsx` | `Tests  29 passed (29)` |

## 2026-11-30 Task 82 — review round 2: debug tools for development

Size S. Owner picked "Research gates and debug panel" (2026-11-30). Built what holds under any gate choice: FR-681 (Demo dashboard switch, free development: no invention, no price, via the order `setDebugOption`; refused off Demo and for a computer), FR-682 (Tile Info lists each level's price and the rules' invention: owned, needed, not yet required, or skipped on Demo) and FR-683 (the University's Driller row waits for Oil Drilling). Not built, for the owner's card: the gates themselves. Measured with every rules 02 §3 gate on plus a scripted buyer (patch `/mnt/project-files/notes/research-gates-experiment-2026-11-30.patch`): FR-125 at turn 15 fell to 1.40 to 1.47 (floor 1.5), FR-545 to 13/24 (floor 14), FR-488 to 12/24; reverted.
Objection (FR-682): "not yet required" shows an invention the engine does not yet ask for; it tells the tester what the gates would be.

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the build | `npx vitest run tests/engine/debugFreeDevelopment.test.ts` with src stashed | `Failed Tests 3` |
| FR-681 to FR-683 | `npx vitest run tests/engine/debugFreeDevelopment.test.ts tests/engine/validate.test.ts tests/ui/debugTools.test.tsx` | `5 passed`, `205 passed`, `6 passed` |
| Full gate | `npm test` (then the 4 failing re-run); tsc; lint; build; Playwright (2 workers); `npm run test:perf` alone | first `4 failed \| 4806 passed (4810)`: Tile Info's level list was a second list (made lines), and the University's seven rows (Oil Drilling given in those tests); then `86 passed`; tsc exit 0; lint only the untracked local config and the existing warning; build exit 0; Playwright `1 failed \| 199 passed (6.5m)`, the University's rows in `m15-people-ships` (Oil Drilling given), then `2 passed`; perf `3 passed` |

## 2026-11-30 Task 81 — review round 2: Demo kit and civilians without a box

Size M. Owner's review round 2 (2026-11-30). Built: FR-679 (Demo: 100 of every commodity, consulates with every minor) and FR-680 (civilians without a box, 36 px on open ground). Not built, for the owner: the town-tile rule ("a city tile shouldn't have any resource"). Measured both ways: making non-capital seats Town terrain with no resource at a new game failed `180` tests in 12 files (world digests, FR-215 seams, random-map sims, the m13 acceptance); refusing development and prospecting on a seat failed `87` in 6 files (FR-260 Order digests, seed-1 computer score 1207 -> 1181, FR-215 seams, an M18i save's replay). Both reverted; it needs its own task with a rules marker and re-recorded measurements.
Objection (FR-680): the large figure covers more of the tile's own picture; it takes no pointer, so clicks are unchanged.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-679 | `npx vitest run tests/engine/demoStart.test.ts` | `Tests  8 passed (8)` |
| Demo start pins re-recorded | `npx vitest run tests/store/randomMapReplay.test.ts tests/engine/developer/unlock.test.ts` | `Tests  40 passed (40)` |
| FR-680 | `npx vitest run tests/ui/accessibleNames.test.tsx tests/ui/mapIcons.test.tsx` | `Tests  29 passed (29)` |
| Full gate | `npm test` (then the 7 failing re-run as above); tsc; build; Playwright (2 workers); `npm run test:perf` alone | first `7 failed \| 4790 passed (4797)`, all 7 the Demo pins and two layout checks, fixed; tsc and build exit 0; `200 passed (6.7m)`; perf `3 passed` |

## 2026-11-30 Task 80 — play-test round: city and camp art

Size M. Owner's note: "city and camp not using the correct art resources". Seen in the browser on main 0986d07: no town picture anywhere on the map (a seat drew its terrain), the seat's mark a glyph in a gable, the army chip Game Icons (tent, pitchfork). FR-665 had kept the chip's and gable's icons because the pictures "do not read" at 8 to 14 px; the owner's note overrides that.
Plan-lite: change `inkArt.ts` (`seatTileArt`, `campArt`, camps 2 to 4 and the militia on the map-marks sheet, 18 frames), `scripts/build-ui-atlas.mjs`, `Tile.tsx`, `TileArmy.tsx`, `townView.ts` (marks by picture), `Tile.module.css`; tests FR-675 to FR-677 → `tests/ui/cityCampArt.test.tsx`, re-targeted `mapIcons`, `uiAtlas`, `inkArt`, e2e `m11-map` FR-350. Objection: a painted militia mark at 10 to 11 px has far less ink at 3:1 than the old pitchfork (0.10 and 0.14 against FR-350's 0.25, ink deepened by CSS); the count beside it carries the meaning, and the owner asked for the pack's art.

| Claim | Command | Result (quoted) |
|---|---|---|
| Red on the old code | `npx vitest run tests/ui/cityCampArt.test.tsx` with src stashed | `Failed Tests 4` |
| FR-675 to FR-677 and re-targeted suites | `npx vitest run tests/ui` | `Test Files  83 passed (83)`, `Tests  1461 passed (1461)` |
| Full gate | `npm test`; `npx tsc --noEmit`; `npm run lint`; `npm run build`; Playwright (2 workers); `npm run test:perf` alone | `Test Files  216 passed (216)`, `Tests  4796 passed (4796)`; tsc exit 0; lint: the repo's 1 existing warning; build exit 0; `200 passed (7.5m)` with `FR-339 first paint: 20 pack files, 1868697 bytes` and `militia mark share at 3:1: 0.1, 0.14`; perf `3 passed` |
| Browser fit | first Playwright run | 5 failed on a widened chip (FR-346 capital 31% covered, march arrows' anchors, FR-350, fit): the chip was kept at 24 px and the town mark at 14 px where the gable stood |

## 2026-11-30 Task 79 — M18s the computer blockades

Size M (picked by Claude as PM; owner 2026-11-30 "you are in control: the PM and coordinator keep developing according to the plan"). Closes the M18r objection that only the human's squadron ever intercepted. Rules 10: the AI navy "enters your seas" and "prefers an extended blockade before landing".
Plan-lite: change `ai/navalDefence.ts` (`blockadeOrder`), `ai/scriptedPlayer.ts` (after `coastalDefenceOrder`, only when it has nothing to relieve); consumers: the scripted player's turn, FR-667 exposure; tests FR-672 → sails to the enemy home approach, not at peace, not damaged, not with a mission pending, not into a stronger squadron, relief first; FR-673 → holds at war or in a contest, returns otherwise; FR-674 → one resolution closes the approach and deals are then caught with the computer as blockader; a world with no fleets gets no fleet order. Verify `npx vitest run tests/engine/navalBlockade.test.ts`. Objection: the computer buys a warship only when threatened (FR-557), so it blockades only after answering a human squadron; a computer that builds a navy to blockade would change spending, which weakened it in M16b (FR-545 has no margin).

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the build | `npx vitest run tests/engine/navalBlockade.test.ts` | `Tests  7 failed \| 3 passed (10)` (no `blockadeOrder`) |
| FR-672 to FR-674 | same | `Tests  11 passed (11)` |
| Two older expectations | `npx vitest run tests/engine/navalDefence.test.ts tests/store/m17CombatReplay.test.ts` | first full run `2 failed \| 4789 passed`: FR-557's idle squadron now blockades (expectation updated, FR-672), and an old save's squadron contesting a minor's approach was sent home (fixed: a contest is kept, FR-673); then `Tests  23 passed (23)` with the new file |
| Full gate | `npm test`; `npx tsc --noEmit`; `npm run lint`; `npm run build`; Playwright (2 workers); `npm run test:perf` alone | `Test Files  215 passed (215)`, `Tests  4792 passed (4792)`; tsc exit 0; lint `0 errors, 1 warning` (existing); build exit 0; `200 passed (7.7m)`; perf `3 passed`, FR-497 p95 17.4 ms |
| Review | self-review of the diff (M) | no blockers. Left: a blockading squadron leaves the home berth, so its own merchants lose the FR-668 escort (accepted: the original's AI also sails out) |

## 2026-11-29 Task 78 — M18r merchants intercepted at sea

Size L (owner's pick, card "Pick the next build"). Plan-lite: rules 06, 08 and 11 say an enemy blockade intercepts merchant deals, home-port warships escort, and the screen "Enemy Merchants Intercepted!" names commodity, quantity and partner. The odds are not documented, so FR-668's 1/2 and 1/4 with an escort are **inferred** for the owner. Build: `engine/navy/interception.ts` (exposure when an enemy squadron closes the home approach), an `Interceptor` hook in `settlePartnerTrade` checked before each deal of the three steps (the units pass on as for a barred trade), the "interception" RNG stream, the `merchants-intercepted` event with cause "intercepted" on unfilled bids and unsold offers, News lines for carrier, blockader and onlookers, and `InterceptionsModal`. Marker `m18r` (FR-671); replays under `m18q` intercept nothing. Objection: the computer never blockades (navalDefence only defends), so in play only the human's squadron intercepts; the AI side is future work.

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the build | `npx vitest run tests/engine/merchantInterception.test.ts` | red before the engine existed: no `merchants-intercepted` event, marker still 'm18q' (run before the build; not re-quoted here) |
| Engine and screen | the same, with `tests/ui/merchantsIntercepted.test.tsx` | `6 passed`, `3 passed` |
| Old saves | `tests/store/*` | marker 'm18q' -> 'm18r'; seed-7 digests with 'm18q' substituted equal the Task 76 ones |
| Browser | `npx playwright test e2e/m18r-interception.spec.ts` | `1 passed (19.5s)`: on seed 1 the squadron catches Valdoria's merchants on turn 2; the News line opens the report |
| Full gate | `npm test`, `tsc`, `lint`, `build`, Playwright (2 workers), `npm run test:perf` alone | `Test Files  205 passed (205)`, `Tests  3861 passed \| 2 skipped`; tsc, build exit 0; lint `0 errors, 1 warning` (existing); `200 passed (7.5m)`; perf `3 passed`, FR-497 p95 15.8 ms |
| Review | one reviewer pass (L) | no blockers; fixed: an interception now counts only the units the buyer's holds and money could carry (a buyer with no cash keeps its `no-cash` miss). Left: the Deal Book names "intercepted" for all of a commodity's unfilled units even when some went unfilled for another reason (cosmetic) |

## 2026-11-29 Art batch 2, FR-365, M18o to M18q (archived)

FR-663 to FR-666 put the pack's art on the screens, icons and map marks; Task 77 made a finger drag pan the map (FR-365); Tasks 74 to 76 built the Imperial Times (M18o), ministers' advice (M18p) and the refinery on our own oil (M18q). [Entries and evidence](journal/archive-2026-11-29.md)

## 2026-11-28 Task 73 — M18n play-test fixes

Size M. Plan-lite: play a new continent game in the running app as a new player (12 turns at 1366x768: production, four consulates, sales, the turn-10 Council; every top-bar dialog at 390x844 and 1280x720) and fix what a player hits. Consumers: Tile and TileWorkers (tray), `tileSiteText` (refusal), `newsItems` (News). Test rows: FR-653 → `tests/ui/trayEdge.test.tsx`, `e2e/playtest-1128.spec.ts`; FR-654 → `tests/ui/tileOffers.test.tsx`; FR-655 → `tests/ui/otherNationNews.test.ts`. Verify: those, the FLOW gate. Objection: the tray shift is measured once when it opens; zooming with the tray open does not re-measure (the tray closes on the next map click anyway).

Seen and left alone: no dialog overflowed at either size and no console error in 12 turns; the idle Driller keeps "7 civilians without orders" all game (card Q132 keeps the start civilians); tied scores list in FR-106 order (Valdoria "2" at 240 against 240).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-653 red | `npx vitest run tests/ui/trayEdge.test.tsx`; e2e on HEAD's TileWorkers | `Tests  2 failed \| 1 passed (3)`; `Received: -10.7265625` (1366x768), `-18.4296875` (390x844) |
| FR-654 red | `npx vitest run tests/ui/tileOffers.test.tsx -t FR-654` | `Received "A farmer cannot work capital."` |
| FR-655 red | `npx vitest run tests/ui/otherNationNews.test.ts` | `Tests  1 failed \| 1 passed (2)` |
| Green | the three files and `e2e/playtest-1128.spec.ts` | `3 passed`, `50 passed (50)` with mapStatus, `2 passed (2)`, e2e `3 passed (9.7s)` |
| Existing test changed | `tests/ui/gameText.test.ts` FR-232 | "Valdoria: Arvelia is now our colony." -> "its colony." (FR-655) |
| Types, lint, build | `npx tsc --noEmit`, `npm run lint`, `npm run build` | exit 0; `0 errors, 1 warning` (existing); build exit 0 |
| Functional suite | `npm test` (after the gameText FR-232 update) | `Tests  1 failed \| 3832 passed \| 2 skipped (3835)` before the update (that row); the file then `111 passed (111)` |
| Browser suite | `npx playwright test --workers=2` (local Chromium 1243 via a launch path, not committed) | `197 passed (7.2m)` |
| Performance, alone | `npm run test:perf` | `Tests  3 passed (3)`; FR-497 p95 14.5 ms over 3,230 turns (limit 100 ms) |

## 2026-11-26 Task 60 — M18i review fixes

Size M. The first candidate fixed the one-car starvation, four-car allocation and confirmed expansion but missed three floors. The second restored FR-487 and FR-489. It missed FR-545 by one peaceful win. Development stopped under the two-attempt rule. A bisect traced the lost win to the protein reservation alone (seed 24: Valdoria's expert, sick on turns 28–31 since M18h, is fed and wins minor-3). The coordinator shipped everything else and held the reservation for the owner. [Test evidence, historical save and all measured changes](journal/task-60-m18i.md)

## 2026-11-26 Task 57 — M18h review fixes

Size M. Tile Info and Capital show growth when resources and capacity already support the next tier. Port advice identifies the missing connection. A News receipt names its province and selects its recorded seat. Raw AI estimates skip town settlements, and the town view looks up each founder's capital once. The pre-fix run reported `4 failed | 123 passed (127)` in the three affected suites. All 127 passed with the fixes.

All 3,584 functional tests, TypeScript, build, 31 Chromium checks and three final isolated performance tests passed. Lint reported its existing warning. All four goldens and 72 generated records matched byte for byte. Across 3,230 turns in 84 games, the FR-497 AI planning p95 rose from 19.8 to 24.6 ms against the 100 ms limit. [Commands, results and guard hashes](../.gate/codex/57/report.md)

## 2026-11-26 Task 56 — M18h town development

Size L. T-01 through T-04 built province town growth, shared rail freight and owner-scoped views. T-05 checks Continue, autosave and replay from a paid historical Order, compares every protected campaign and records the measured save changes under FR-627. [Tasks 52–56 and gate evidence](journal/archive-M18h.md) · [Protected results](journal/task-56-guards.md) · [Town activation by seed and player](journal/task-55-campaigns.md)

## 2026-11-25 Task 50 — Verify the saved replay checkpoint

The M18d writer verifies that a compact save restores the original historical position and market bid order. Authored terrain and rivers in the fixed worlds and ordinary refinery Oil remain open. [Task 50 gate and replay measurements](journal/archive-M18d.md#2026-11-25-task-50--verify-the-saved-replay-checkpoint) · [Task 49 handoff](journal/task-49-m18d.md) · [Task 48 screenshots](journal/task-48-m18d.md)

## 2026-11-25 Task 49 — M18d review fixes

Size M. Historical saves retain the original replay position using only differences from the current game. The turn-11 save shrank from 183,728 to 111,446 characters. A completed Large random campaign used 238,671 of the 2,000,000-character budget. The three rail regressions failed when the depot cash check was removed and passed with it restored. [Task 49 measurements, review and gate](journal/task-49-m18d.md)

## 2026-11-25 Task 48 — Fish within the existing loading budget

Size M. Kept the FR-339 limit at 20. The Fish/Coal atlas saved one request and 11,966 bytes from the Task 47 first paint. The new-depot payroll reserve, FR-616 re-records and historical replay changes passed the full gate, including 3,487 functional tests, 180 browser tests and 3 isolated performance tests. The roadmap checker reported PASS. [Task 48 results](journal/task-48-m18d.md) · [Old and new gameplay measurements](verify-and-tune.md#m18d-recorded-results)

## 2026-11-25 Task 47 — new depot payroll reserve

Size M for the scripted-player rule, followed by the existing Task 45 M18d closure package. A field army with four phases of weak world-market trade reserves six payrolls before ordering a new depot. All four fixed-continent games paid the army and fed healthy workers for 40 turns. The score ratio reached 1.533× at its lowest checkpoint, the diplomat won 15/24 games, and the privacy probe changed 0/280 plans. All 72 generated games passed their guards. Only one variant was needed. The full browser suite then found one additional Fish artwork request. FR-339 allows 20, and the page requests 21. The Task 45 stop rule leaves the package awaiting owner review. [Task 47 report](journal/task-47-m18d.md) · [Task 45 and 46 journal entries](journal/archive-M18d.md)

## 2026-11-24 Task 33 — Seeded random world (M18e T-01)

Size L. Two map sizes, a private generator stream and the existing start kit. Engine, store starts and replay consume the numeric seed and size. Fixed-world compatibility is a stop condition. The generation plan reserves the six coastal country footprints and the food rings before partitioning them into provinces. A six-country site budget keeps hidden seams and minor land in the same fairness measure.

| Check | Evidence |
|---|---|
| Red before implementation | `f91b982`: 4 suites red. The parser was missing, the registry and replay rejected Random, and the harness still played Continent. A subsequent case in `361b0fb` caught an extra size field when replaying an omitted-size Standard save. |
| FR-588–592 | 134 generated starts and 536 minor markets checked, with two pinned Brete fingerprints, disconnected-sea and split-province controls, and deliberately unequal ore and food fixtures. |
| NR-038 | The seven fixed suites passed 139/139 before and after. All 247 deterministic output lines matched, including FR-125 at 903/563, the four FR-464 hashes, FR-545 at 15/24, FR-546 at 13/24, and 0/280 changed private-Order plans. Includes original inputs for scripted scores, four pinned Order logs, Council balance, the private-Order probe, persistence, legacy tech and M17 combat replay. Six additional SHA-256 pins cover serialized starts and a 400-turn v1 save before and after its turn-10 Council. |
| FR-597 | 72/72 games reached a decision. No rejected computer Orders (37,475 submitted), invariant failures (2,790 turns), no-pay disbands in 940 idle turns, or changes to 930 probed plans. See the spec for policy outcomes and the per-seed fixture. |
| Open balance question | Scripted Great Power trade settled in 0/24 games. On seed 1 both powers offered finished goods and bid for inputs. Trade with minors settled. A Great Power trade target is open for the owner. |

Final gates: 3,292/3,292 tests across 161 files in 164.88 s, including the 72-game sweep (+29.53 s over the eight-game repository run). Lint returned 0 errors and 2 existing warnings. TypeScript and the production build passed. Isolated performance passed 3/3 before and after, with FR-497 p95 14.0 ms and 12.4 ms over 3,210 turns (100 ms limit). The test-first, guard, sweep and trade logs are in `.gate/codex/33/`.

Task 34 can pass an accepted `parseMapSeed` result and Random size to `startNewGame`. Empty input uses the store's existing seed draw. Build only Normal/Demo controls and the existing calendar display.

## 2026-11-23 to 2026-11-24 M18a, M18b, M18c and FR-579 (archived)

Demo level and debug dashboard (M18a), Buy and Sell, Stats, toasts, nation colours, the fitted map and the ink-and-wash rail (M18b), the three-tab Board of Trade and Trade School (M18c), and the Trade policies map (FR-579, tasks 29 and 30). All merged. [Entries and evidence](journal/archive-M18abc.md)

## 2026-11-22 to 2026-11-23 M17 Sea war and reach, with Task 19 before it (archived)

Size L. Merged into main `65a4d5a` (pull request 42). The entries are in [archive-M17.md](journal/archive-M17.md): Task 19 (the
wall-clock checks run alone with `npm run test:perf`, the gate's last step), Task 20 (the plan: NR-036, FR-548 to FR-559, cards
Q144 to Q146), Task 21 (the implementation, T-01 to T-13), Tasks 23 and 25 (two reviews; FR-552 and FR-560 per Q145) and Task 28
(naval measurement and intercepted landings). Guards held throughout: FR-545 15/24, FR-546 13/24, FR-125 minimum 903/563.
Evidence in `.gate/codex/19/` to `.gate/codex/28/`.

## 2026-11-21 Tasks 11 and 13 — M16 Technology (archived)

The [M16 part 1 journal archive](journal/archive-M16-part-1.md) records the original checkpoint, ten red tests, the seeded Clipper unlock and the full candidate's measurements, and Task 13's checkpoint review (four findings fixed: legacy replay, invention news, the oil supply, FR-029's six worker cases).

## 2026-11-20 M15 implementation and review (archived)

[The M15 journal archive](journal/archive-M15.md) preserves Task 07's implementation, review and browser checks
and Task 09's original diplomat and Council replays. Task 10 records the owner's accepted 15/24 peaceful wins and 13/24 earned minor votes, each measured with the unchanged human policies.

## 2026-11-20 M14 A game that can end well (archived)

The final Council, peaceful campaign and UI review evidence are in [archive-M14.md](journal/archive-M14.md).

## 2026-11-02 Revival setup

Size: L (process). Decisions: continue not restart; gold $200 / gems $500; delete superseded
branches and untrack old tool configs; v3 AI scripted and LLM behind one interface. Light
flow adopted from the work-repo SDD flow; reviews batched per milestone to cut cost.

## 2026-11-03 M1 headless core (archived)

Entries in `docs/journal/archive-M1.md`. Engine in `src/app/engine/` (Order, validate, apply,
resolveTurn, systems `(state, ctx)`, seeded RNG, scripted player); the store holds one
`GameState` plus UI state and the UI only submits orders. FR-001 to FR-026 tested; 280 unit
tests, Playwright 7 passed. Two objections went to M2: the job completion flags and the
`newGame` import of a test fixture (both settled in M2 part A).

## 2026-11-03 M2 economic loop (archived)

Entries in `docs/journal/archive-M2.md`. Production buildings with capacity and standing orders,
recipes, labour, food and sickness, training, migration, freight cars from lumber + steel + labour,
the Spring 1815 calendar, real job durations and costs; the engine owns the start world; capital
dialog, HUD date and food warning. FR-027 to FR-059 tested; 472 unit tests, Playwright 8 passed,
1 skipped. Merged as PR 13. Open: decision Q9 (freight cars count this turn; the rules say next turn).

## 2026-11-03 M3 money and score (archived)

Entries in `docs/journal/archive-M3.md`, with the decision cards Q10 to Q15. One world market
(sell, buy, cargo holds, price drift), the score (treasury + industry + development), game over after
40 turns, the market dialog, HUD score and game-over screen. FR-060 to FR-078 tested; 588 unit tests,
Playwright 10 passed, 1 skipped. Merged as PR 14 (review: merge, nothing must-fix; carried-forward list
in the archive's review entry).

## 2026-11-04 M3.5 small map and clean look (archived)

Entries in `docs/journal/archive-M3.5.md`. The rail line fix (FR-079), the 24x16 two-island start
world with island 2 kept for M4 (FR-080 to FR-083), Game Icons, faint terrain tints, the minimalist
palette and 42 px tiles (FR-084 to FR-090), and the review fix round (FR-091 to FR-096); 654 unit
tests, Playwright 15 passed, 1 skipped. Merged as PR 15; the carried-forward list is in "Resuming
here" and the archive's last entry.

## 2026-11-09 M4 second nation (archived)

Entries in `docs/journal/archive-M4.md`. Nation 2 "Valdoria" on island 2, played by the scripted player
at End Turn (FR-097 to FR-105); the score table, news per nation, Valdoria read-only, New game, 24 px
worker buttons and the tray (FR-106 to FR-111); review fix round. Merged as PR 17. Carried forward: the
list in `docs/journal/archive-resuming-before-M12.md`.

## 2026-11-10 M4.1 play-test fixes (archived)

Entries in `docs/journal/archive-M4.1.md`, with its review fix round. Civilians share tiles, one job per
tile (FR-112 to FR-115); one production plan for the phase, the labour and the capital dialog (FR-116 to
FR-120); commodity icons in the market and capital (FR-121); a scripted engineer that builds depots and
joins them by the shortest rail path (FR-122 to FR-124). Merged as PR 18 (main b4d26ee).

## 2026-11-10 M4.2 scripted player score (archived)

Entries in `docs/journal/archive-M4.2.md`, with its review fix round. `engine/ai/economy.ts`: every
lumber + steel pair becomes capacity, goods fill the holds, pairs bought under $1,000, cheapest
development level first, depots only when they pay back (FR-125 to FR-132). Against the frozen M4 player,
seeds 1 to 4: turn 15 1.60 to 1.65 times, turn 25 1.76 to 1.81, turn 40 2.39 to 2.55. Merged as PR 19 (main a267a03).
## 2026-11-12 M4.3 transport popup and rail links (archived)

Entries in `docs/journal/archive-M4.3.md`, with its review fix round. The transport popup with icons, groups by
kind and columns (FR-133 to FR-135); rail links are only the sections built, the triangle bug (FR-136 to
FR-139); the scripted engineer orders sections. Lowest FR-125 ratio 1.60 to 1.55. Merged as PR 20 (main
274ef62).

## 2026-11-12 M4.4 Recruiting AI and empty groups (archived)

Entry in `docs/journal/archive-M4.4.md`, with its probe tables and review fix round. The transport popup lists only
what the network can carry and hides empty groups (FR-141, FR-142); the furniture bound counts 2 lumber (FR-140);
recruiting measured and not built (probe in `scripts/probes/m4-4/`, card Q21 option a). Merged as PR 21 (main e018d85).

## 2026-11-13 v2 plan (night shift, NR-030; archived)

Entry in `docs/journal/archive-v2-plan.md`. Plan in `docs/REVIVAL_PLAN.md` section 5b (M5 to M10, seven architecture
decisions); rules 01, 06, 07, 08 extended and 11-screens.md new; FR-144 to FR-234; decision cards Q22 to Q37.

## 2026-11-13 M5 World and seams for v2 (archived)

Entries in `docs/journal/archive-M5.md`: engine half, UI half, review fix round (19 findings), QA fix round (FR-235).
The continent world (two Great Power islands of 4 provinces each, Arvelia as the land bridge, Sundmark, Lorran and
Pellis on islands), minor nations apart from `nations`, `state.diplomacy` by pair, intents, `ctx.rngFor`, province and
minor borders on the map, the minor tile panel. FR-144 to FR-160 and FR-235 tested; 976 unit tests, Playwright 24
passed, 1 skipped; every v1 baseline unchanged on two-islands. Merged as PR 23 (main 0bfd870).

## 2026-11-13 M6 Diplomacy (archived)

Entries in `docs/journal/archive-M6.md`: engine half, UI half, review fix round (20 findings), QA fix round (FR-236 to FR-241)
and the fixes of its review. Five diplomacy order kinds stored as intents, the diplomacy phase before trade, relation points,
trade policies, the scripted answers and peace offers; the Diplomacy screen in two panes, Accept Offer and one shared Modal.
FR-161 to FR-181 and FR-236 to FR-241 tested; 1283 unit tests, Playwright 30 passed, 1 skipped; every v1 baseline unchanged.
Merged as PR 24 (main 2a60a3b). Open: the decision card "who receives a grant" (review fix round decision 3).

## 2026-11-13 M7 Nation-to-nation trade (archived)

Entries in `docs/journal/archive-M7.md`: engine half, UI half, review fix round (20 findings), QA fix round (FR-251 to FR-258) and
the review of the QA fix round (FR-259). The partners market on the continent (minors offer and buy, favourite partners, barriers),
the Board of Trade and the Deal Book, the scripted player trading through it, one money formatter. FR-183 to FR-198 and FR-242 to
FR-259 tested; 1458 unit tests, Playwright 32 passed, 1 skipped; every v1 baseline unchanged. Merged as PR 25 (main d16afa7).
Open: card Q47 (the World market's greyed "−").

## 2026-11-13 M8 Armies (archived)

Entries in `docs/journal/archive-M8.md`: engine half, UI half, review fix round (20 findings, FR-260 to FR-262), QA fix round (FR-263 to
FR-269) and the review of the QA fix round (FR-270, FR-271). Regiments, one army per country per province, recruit / march / disband
orders, upkeep and its forecast, the scripted garrison; the map markers and march arrows, the Army screen and the Armoury. FR-199 to
FR-215 and FR-260 to FR-271 tested; 1709 unit tests, Playwright 35 passed, 1 skipped; every v1 baseline unchanged. Merged as PR 26
(main c91f2fd). Open: decision 1 of the review fix round (the reserve step at turn 33) and decision 2 (warn, do not refuse) for Nathan.

## 2026-11-13 M9 War and the attack screen (archived)

Entries in `docs/journal/archive-M9.md`: engine half, UI half, review fix round (17 findings, FR-274, FR-275), QA fix round (FR-276 to
FR-280) and the review of the QA fix round (FR-281). Attacks as `moveArmy` intents, one battle per attacked province in the combat phase,
conquest, colonies and the conquest game over, the scripted war on minors; the Attack and Battle screens, the red attack arrow, the art pack
in the war screens. FR-216 to FR-228, FR-230 to FR-234, FR-272 to FR-281 tested; 1885 unit tests, Playwright 36 passed, 1 skipped; every
v1 baseline and FR-260 unchanged. Merged as PR 27 (main f817da2). Open: the cards of the M9 decisions (Attack button, crossing strikes, ramp).

## 2026-11-13 M10 Council of Governors, engine half (archived)

Entry in `docs/journal/archive-M10.md`: `engine/council/council.ts` (meeting turns, standing, nominees, one ballot per province,
the count, the winner), the `council-met` event and the Council game over in `resolveTurn`, the API the UI half builds on, and
the decision cards Q50 to Q56. FR-290 to FR-296, FR-302 and FR-305 tested; 1940 unit tests; every baseline unchanged.

## 2026-11-13 M10 Council of Governors, UI half and fix rounds (archived)

Entries in `docs/journal/archive-M10.md`: the UI half (FR-297 to FR-301, FR-303, FR-304: the Council screen, the news line, the
game-over line, the HUD's Next Council line), the review fix round (13 minor findings; FR-306 to FR-309), the QA fix round (FR-310
to FR-317: abstention reasons, the player first, the projection, the room at game over) and its review (F1, F2). 2001 unit tests,
Playwright 38 passed, 1 skipped; every baseline unchanged. Merged as PR 28 (main 69ed08b).

## 2026-11-14 M11 Ink-and-wash restyle (NR-032; FR-318 to FR-356; archived)

Size: L. Branch `claude/m11-ink-restyle`, merged as PR 30 (main 3d819d6) after the orchestrator's gate on 84b2333: 2111 unit tests, lint
0 errors, tsc and build clean, Playwright 51 passed and 1 skipped (--workers=1); engine, store and types unchanged. The art pack now
shows across the game and 7 dialogs fit at 5 window sizes. Everything is in `docs/journal/archive-M11.md`: lanes 1 to 3, the integration
step, the review fix round (FR-339 to FR-345, card Q77), the QA fix round (FR-346 to FR-355, card Q78) and its review (FR-356).
Carried: nation 2's blue is 2.97:1 on the grass; the Capital dialog's Clothing card and "Cotton or Wool" wrap were already cut at 1280x720.

## 2026-11-14 to 2026-11-16 M12 Honest game (NR-033, NR-034; FR-357 to FR-464, cards Q79 to Q107; archived)

Size: L. Merged as pull request 34 (main 91d7edc). Everything is in `docs/journal/archive-M12.md`: the audit (160 findings, themes T1 to
T16, milestones M12 to M18), the four lanes, the integration, two review rounds, the QA fix round (FR-444 to FR-453), the AI margin hunt
(FR-454 to FR-460, cards Q105 to Q107), the close-out (FR-461 to FR-464) and gates 4 to 6 (gate 6: 2447 unit tests, Playwright 92 passed).
Parked after M12: the FR-125 margin's thin points (seed 3 at turn 25 passes by 58.5 points), cards Q103 to Q107; FR-372 was closed by M12b.

## 2026-11-17 M12b Better HUD (NR-034; FR-465 to FR-480, FR-529 to FR-537, cards Q108 to Q113; archived)

Size: L, UI only. Merged as pull request 35 (main 74f595c). Everything is in `docs/journal/archive-M12b.md`: the four tasks (the frame,
the top bar, the right pane, the gate), the review fix round (15 findings) and the by-eye QA fix round with the final gate (FR-529 to
FR-537; gate 2: 2525 unit tests, Playwright 125 passed). Not verified: Firefox and WebKit.

## 2026-11-17 M13 Computer nations that play (archived)

The implementation, review and by-eye QA entries are in [archive-M13.md](journal/archive-M13.md).
They record the original failures to buy steel and win a minor vote, and the FR-541 lumber fix; with them the review fixes of
pull request 36 (eight findings) and the close-out (FR-539 standing steel bid from turn 7, FR-542 replacing the turn-30 vote
target, both at 18 of 24 games; gate: 2731 unit tests, 129 Chromium passed).
