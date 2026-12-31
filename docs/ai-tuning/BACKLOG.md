# Computer-player tuning backlog

Owner, 2026-11-30: "let's keep ALL computer tuning to the end when we introduce difficulty levels. For now make sure you
record all those items as you keep encountering them with all the relevant and needed context."

Rule for every thread: when a change would move the computer's strength or a protected measurement, do not tune the
computer in that task. Build what is safe, revert the rest, and add an entry here: what was tried, the patch or branch,
the commands, and every number that moved. Newest first.

## Protected measurements (what any tuning must hold or consciously move with the owner)

| Row | Bar | Test |
|---|---|---|
| FR-125 (NR-023) | Scripted nation scores at least 1.5x the frozen M4 player at turns 15, 25 and 40, seeds 1 to 4, two-islands | `tests/engine/scriptedScore.test.ts` |
| FR-545, FR-994 | per level since tuning 2: Normal (the sims' level) 10 to 14 of 24 on the app's game (`m14Acceptance`, measured 13; 11 since T5's 41-turn game); was at least 14 | requirements rows FR-545, FR-994 |
| FR-546 | at least 13 of 24 (`m13Acceptance`) earned minor votes | requirements row FR-546 |
| FR-488, FR-489 | 18 of 24 player-province captures and its pair | requirements rows |
| FR-464 goldens, FR-597 random-map records, FR-215 seams, FR-260 Order digests | byte-exact pins | requirements rows |
| FR-926 (D1) | per level: the diplomat's winning seeds, the computer's mean score against it, each idle game's first war, provinces taken, score and win; Easy > Normal > Hard in the diplomat's wins | `tests/engine/sim/difficultyLevels.test.ts` |
| FR-995 (tuning 2; was FR-945, FR-927) | on the app's game (edition 5, level start; since T5 41 turns with the original Council): Easy 18 to 22 (20; T5 21), Normal 10 to 14 (13; T5 11), Hard 3 to 7 (6; T5 6) of 24 diplomat wins, Easy > Normal > Hard; every level sound (0, 0, 0); each level's records pinned; Testland as a computer (FR-928) sound | `tests/engine/sim/difficultyLevels.test.ts` |
| FR-992 (tuning 2) | the protected sims (FR-125, FR-260, FR-247, FR-274, FR-481, FR-597, M13, M14, D1) play the app's game; edition 1 only for old-save replay pins (FR-464, FR-215) | requirements row FR-992 |

## Open items

### T-091 The computer declares only wars its army can reach, and could now use several squadrons (2026-12-30, FR-1665, FR-1669)

- A person may declare war on any country (FR-1669). `planWarDeclaration` (`engine/ai/scriptedWar.ts`) asks `canReachWar` first, so
  the computer's wars are as before. To tune: whether it should declare overseas and then build the ships for it.
- FR-1665 lets a nation keep several squadrons at sea. The computer still plans as if it had one (`homeFleet`, `deployedFleet`), but
  a second squadron it sends to the coast it already blockades (FR-1015's reserve) now joins the first at End Turn.
- Measured: `npx vitest run tests/engine/sim`, 206 of 206 pass with no pin of a level moved.

### T-076 Credit from the start helps a person who borrows most on Easy; computer players do not borrow, search abroad or make a single can (2026-12-26, roadmap R1, R2, FR-1561, FR-1568, FR-1569)

Games: 24 diplomat games and 8 idle games a level, the app's game, each rule on alone. Unsound events 0 in every cell.

| Rule on | Easy (18 to 22) | Normal (10 to 14) | Hard (3 to 7) | Computer mean score E / N / H |
|---|---|---|---|---|
| none (before) | 21 | 11 | 6 | 1120 / 1116 / 909 |
| open-credit | **23** | 12 | 7 | 1116 / 1114 / 907 |
| colony-prices | 21 | 11 | 6 | unchanged |
| minor-mines | 21 | 11 | 6 | unchanged |
| capital-ring | 21 | 11 | 6 | unchanged |
| slow-relations | 21 | **17** | **0** | 1118 / 1102 / 954 |
| random-events | 19 | 11 | 6 | 1146 / 1103 / 954 |
| New game's three (credit, colonies, mines), 2026-12-26 | 23 | 12 | 7 | 1116 / 1114 / 907 |
| the same with bank-warnings (R3, FR-1580): 4 warnings in 72 games, no auction | 23 | 12 | 7 | 1116 / 1114 / 907 |

- **Credit is on although Easy reads 23.** The frozen diplomat spends the $200 as soon as it may. A person could already open the
  line on turn 1 with one press, so the game got no easier than it was; the band was set for a script that pays cash, and
  the protected sims keep it cash only (`HARNESS_ORIGINAL_RULES`). With the line open in them, `m13Acceptance` (42) and
  `m14Acceptance` (6) pass; 3 recorded games of `randomMaps` change.
- For the tuning phase: decide whether the bands should be measured with credit, then bring Easy back if so. Teach the
  computer to borrow (`hasOpenCredit` is human only), to send a Prospector abroad, and to make an odd can
  (`ai/economy.ts` still cans in twos).

### T-080 A person may place the capital, a computer player may not (2026-12-26, roadmap R4, FR-1570)

- The suggested site is already the best or next to it: on the original's world, seeds 1 to 24, it feeds 8 people (we have 7 workers)
  in every game; the best site feeds 8 in 21 games and 9 in 3 (seeds 6, 10, 23). So the choice gives a person at most one meal.
- The level sims play the continent, which has no choice, so no level can move. If a later land edition makes the suggestion
  worse, measure again. Whether the original's rivals choose their own site is not known.

### T-077 The capital ring that rises with inventions waits for a check in the original (2026-12-26, roadmap R2, S3, FR-1564, OC-13)

- Built, off. The manual says the capital works its land at the best level technology allows; nobody has seen it in the
  running game. No level moved (table in T-076), so if S3 confirms it, add "capital-ring" to `NEW_GAME_ORIGINAL_RULES`.
- Live 2026-12-26 (Normal, 5 turns): the capital's grain and orchards start at level 1, as Seed Drill allows; no later
  invention came, so the rise is still unseen. It needs a game to 1831 (roadmap S6). Still off.
- The continent's 24 seeds cannot show its full effect: measure on the Random maps too, whose capitals have timber beside
  them that the start inventions would raise to level 3 on turn 1.

### T-078 Slower relations break Normal and Hard (2026-12-26, roadmap R2, FR-1565, OC-20)

- Built, off: 3 trades a point give Normal 17 and Hard 0 of 24 (table in T-076). The pace itself is a wiki number that
  mixes in Imperialism II. First measure it in the original (S3), then tune both levels' influence rows with it.

### T-079 Random events take a protected floor one game under its bar (2026-12-26, roadmap R2, FR-1566, OC-36)

- Built, off. The levels hold (table in T-076), but `m13Acceptance` FR-542 (i), an embassy and a pact by turn 29, falls to
  17 of 24 (bar 18; misses 5, 8, 9, 11, 17, 23, 24). No source says how often the events come: 1 in 40 is a guess, so
  a better source or a look at the original comes before any tuning.

### T-073 The three switched-off rules on the 41-turn game: none is ready to switch on (2026-12-25, roadmap D5.4, D7.2, D8.3, card Q-29)

- Measured alone and together with `runGame` as `difficultyLevels` does: 24 diplomat games (seeds 1 to 24) and 8 idle
  games (seeds 1 to 8) a level, no knob changed. The harness has no `tradeWithoutConsulate` option; it was added for the
  run and reverted. Diplomat wins of 24, the computer's mean score in brackets:

| Rules on | Easy (18 to 22) | Normal (10 to 14) | Hard (3 to 7) |
|---|---|---|---|
| none (today) | 21 (1120) | 11 (1116) | 6 (909) |
| researchGates | 18 (943) | **8** (972) | **10** (789) |
| livingMinors | 18 (1181) | **15** (1099) | 7 (965) |
| tradeWithoutConsulate | 21 (1118) | 10 (1109) | 3 (924) |
| all three | 19 (1012) | 14 (966) | **12** (839) |

- In every row the computer had no refused order, no regiment lost for want of pay and no broken invariant (invariants
  checked in the idle games only), and won all 8 idle games by Council. It declared war on the idle human in 8 of 8, except
  Easy with researchGates and with all three: 7 of 8.
- With researchGates Hard is easier for the diplomat than Normal (10 against 8), so the levels are out of order.
- tradeWithoutConsulate alone fails FR-247 (`v2Trade40.test.ts`, option added to its `newGame`): seed 3, Testland loses 2
  regiments for want of pay. Its recorded baseline moves too. The computer's nation loses none.
- Not run with the rules on: `m13Acceptance`, `m14Acceptance`, `randomMaps`, `scriptedScore`, and FR-247 for the other two.
- Next: tune the computer per rule (T-029, T-030, T-031, T-066), then measure again. When: in phase 2 (owner 2026-12-26, card Q-29).

### T-075 On natural Standard and Large maps the computer sometimes spends its reserve on a third depot and cannot pay (2026-12-25, FR-1459)
- Idle human, Normal, 41 turns, seeds 1 to 100, land edition 6 -> 7: games with a no-pay disband 10 -> 2 on Standard (seeds 49, 59), 3 -> 1 on Large (seed 50); mean computer score at turn 40 943 -> 999 and 1,082 -> 1,136.
- In the games looked at, cotton lies near the capital but little of it is shipped: cotton in store falls to 0 around turn 15, a third depot is bought at the same time and cash runs out by turn 18 to 21, with timber, coal and iron unsold.
- FR-597's zero for idle games is measured on seeds 1 to 12 and holds; trial layouts with the same rate (2 to 3 in 100) missed it on one seed (3 or 11), so it is close to a matter of seeds. A computer that keeps upkeep in hand before a depot would settle it.
- The diplomat person wins more often: peaceful wins Standard 1 -> 5 of 12, Large 2 -> 7 of 12. The difficulty bands are measured on the continent, which did not change.

### T-074 On the natural original's world two of four games disband one regiment for want of pay (2026-12-25, FR-1455)
- Idle human, Normal, 41 turns, seeds 1 to 4, original's world, land edition 5 -> 6, means over the six computer powers at turn 40: score 797 / 813 / 769 / 810 -> 773 / 765 / 789 / 779; labour 19.3 / 18.5 / 17.7 / 18.7 -> 17.5 / 15.3 / 19.8 / 14.5; regiments 50 -> 48; provinces taken 9 / 8 / 12 / 9 -> 12 / 15 / 13 / 8.
- No-pay disbands 0 -> 0 / 1 / 1 / 0. No order refused, no invariant broken. In seed 2 one power stays at 460 points from turn 20 to 40.
- Likely cause: fewer worked resources beside each depot (plains between them). Not tuned (owner: AI tuning waits for the difficulty phase). The difficulty bands are measured on the continent, which did not change.

### T-072 FR-991's `keepNeededOnly` is off on every level since T5 (2026-12-12, tuning T5, FR-991, FR-1294)

- Normal was its only user. In the 41-turn game with FR-1293 the diplomat won 9 of 24 with it on, 11 with it off; the
  code stays (`scriptedWar.ts` `workersKeptForCampaign`) and its tests switch it on for their describe
  (`tests/engine/scriptedWar.test.ts` `withKeepNeededOnly`).
- To do (difficulty-levels phase): use it on a level again or remove it with its knob.

### T-071 Two meetings (81 turns) are out of every band (2026-12-12, tuning T5, FR-1156, FR-1291)

- Measured (probe of the 24 diplomat games a level, the marker, `turnLimit` 81, no courting rule, no knob): Easy 14,
  Normal 4, Hard 1 of 24 (bands 18 to 22, 10 to 14, 3 to 7). The computer's lead grows over the second 40 turns.
- To do: if the owner wants games past the first meeting, a separate tuning task; T5 built 41 turns only.

### T-070 A computer whose army outgrows its income runs out of cash before the crunch sales start (2026-12-12, tuning T5, FR-597, FR-987, FR-1294)

- Seen in FR-597's large random idle seed 2 under the original Council (41 turns): from turn 21 Valdoria's treasury fell
  $1,704 -> $4 by turn 26 with 19 regiments and no recruit (only `expandBuilding`, steel buys and production Orders), and
  on turn 27 3 regiments were disbanded for want of pay. With the old calendar the same seed never fell short. Normal's
  crunch sales (FR-987) only run in its last `endgameCrunchTurns`; at 16 they started on turn 26 of 41, at 17 (FR-1294) on
  turn 25 as in a 40-turn game, and no regiment is lost (18 and 20 likewise).
- Not tuned further: the army's upkeep forecast does not cover the turns before the crunch window. To do: a reserve for the
  army's upkeep at all times, or crunch sales whenever upkeep outruns income.

### T-069 Normal's recruit floor is sensitive in the 41-turn game: above $1,650 an idle game's army takes a province on the last turn (2026-12-12, tuning T5, FR-489, FR-1275, FR-1294)

- Measured (rule on with FR-1293, 24 diplomat games, Normal): floor $1,500: 9, $1,550: 9, $1,600: 8, $1,650: 9, $1,700:
  11, $1,725: 11, $1,750: 8, $1,800: 10, $1,850: 11, $1,875 and $1,900: 13, $1,950 to $2,250: 15 diplomat wins. From
  $1,700 the idle game of seed 2 declares on Testland on turn 40 and takes a province on turn 41, so M13's FR-489 (peace)
  fell to 23 of 24 (bar 24). Other Normal knobs at $1,500: `endgameCrunchTurns` 8, 10, 12: 10, 20: 9;
  `greatPowerDeclareFromTurn` 32: 10, 33: 8, 34: 11 (would move FR-488); `keepRecruits` 0: 11 but FR-488 16 of 24 (bar 18);
  `campaignSaving` false: 7; `campaignFirstFromTurn` 22: 10; `warFrigates` 0: 7; `minorStrengthFactor` 1.6,
  `generalToFront` false, `contestFrigates` 1, `minDepotGain` 3, `migrantIdleCapacity` 6, grant 500, grant turns 3,
  embassy from 30 points: 9 each. Chosen: FR-991 off (11), with the crunch window at 17 (FR-1294).
- To do: a war on a Great Power that does not start in the last turns (FR-489's peace before the end).

### T-068 On the start kit's stock the computer never bids for lumber, so M13's FR-541 has nothing to answer (2026-12-12, tuning T4, FR-541, FR-1235, FR-1288)

- Measured (`docs/journal/task-tune-startkit.md`; probe of the follower scenario, Normal, the app's game): without the kit
  Valdoria bids for lumber on turns 1 to 9 to 13 (seeds 1 to 3: 7, 6, 9 lumber bought from the follower); with the kit
  (lumber 15, steel 10, coal 5, iron 5) it bids for lumber on no turn in 40 (0 bought, the follower keeps its 15), so
  FR-541 measured 0 of 24 (bar 18). Two causes: FR-493 (a)'s pair bid pairs the stock first, and with more lumber than
  steel it bids steel only; and the mills' raw-input bids fill all 4 holds before the pair bids (`economy.ts`), the kit's
  raw stock being thin.
- Tried (reverted): a Normal knob that keeps one lumber in the pair bid and places it before the mills' inputs. FR-541's
  follower then sold 15 of 15 offers, but the computer stopped recruiting: in the diplomat game (seed 1) its regiments
  stayed at 15 to 16 from turn 10, it declared no war in 40 turns and its treasury grew to $36,396 (without the knob: war
  on Arvelia turn 13, on Testland turn 30, 23 regiments). Likely cause (not confirmed): the bought lumber pairs with its
  steel into capacity (FR-128's pairs), so no steel is left for armaments. The diplomat then won 24 of 24 on Normal,
  with any computer start cash (+2,000, +5,000) or relation points (+4, +8).
- Running the follower scenario on the start before the kit was refused (it would exempt a protected row from the rule).
- To do: a computer that keeps its steel for armaments while it buys lumber, or an owner decision on FR-541 under the kit.

### T-067 The person loses a regiment for want of pay on turn 11 under "j25": the upkeep forecast and the overseas profit read the board price (2026-12-12, tuning T2, FR-1125, FR-1273)

- Measured (`docs/journal/task-tune-dealprice.md`, pins re-recorded): in the random-map sims (`randomMaps.test.ts`,
  FR-597) the standard diplomat seed 3's person disbands a regiment for want of pay on turn 11 (none before "j25");
  the no-pay events over every nation went 16 -> 22 (none idle).
- Likely cause (not confirmed): under "j25" deals settle at this turn's clearing price, which depends on the other powers'
  private orders (FR-497) and so is not known when an order is placed. The upkeep forecast (FR-392) and the overseas
  profit (FR-636) still read the board price, so a forecast can be off by one price step and a person who spends down
  to the forecast is short at End Turn.
- Not tried: forecasting with the step's expected price, or holding a margin of one step. Either changes what the
  computer and the sims' scripted persons order, so it belongs to the tuning phase, measured per level.

### T-049 The computer still caps cotton, wool, livestock and fish one by one; a person has one slider per pair (2026-12-11, roadmap J19, OC-15, FR-1250)

- J19 adds the pair keys `cotton+wool` and `livestock+fish` to the transport plan (`engine/systems/transportPairs.ts`,
  `transportShipments`): one cap for both members, the haul split by what is left of each. The Transport dialog sends
  only pair keys for those four goods. The computer's freight plan (`engine/ai/economy.ts` `priorityPlan`, `planFreight`,
  `guardMeal`) still sets each member on its own, a finer control than the person's slider: e.g. its meal reservation
  sets Livestock and Fish separately and orders them around the mills' set amounts.
- No rules revision: a plan without a pair key ships exactly as before, so no computer Order and no recorded Order
  changed. Measured on branch `wt-j19`: `difficultyLevels`, `m13Acceptance`, `m14Acceptance`, `randomMapReplay`,
  `historicalSaveSize` (`Tests 88 passed (88)`); `randomMaps` (FR-597), `scriptedScore` (FR-125), `scriptedWar`,
  `continentScore`, `v2Trade40`, `scriptedTrade`, `livingMinors` (FR-247) (`Tests 267 passed (267)`). Nothing moved.
- Not tried: making the computer plan by pairs (folding its member amounts into one pair key at the first member's
  place). The totals per pair would stay, but a member set late in its plan (e.g. Fish after the mills, from `base`)
  would move ahead of the mills, and the split could change which good reaches the warehouse; it may move the
  protected rows, so it belongs to the tuning phase, measured per level.

### T-065 The computer never picks a seller (J18 `buyFrom`); it keeps the automatic purchases (2026-12-11, roadmap J18, FR-1115, FR-1241 to FR-1245)

- J18 (rules revision "j18") lets a Great Power pick, per commodity it bids for, how many units to buy from which seller
  (`buyFrom`, `orders/tradeOrders.ts`); the trade phase keeps those units for that seller (`market/settlePartners.ts`
  `honourPicks`). A person can now steer purchases to sellers that are cheaper with a subsidy, that it wants relations
  with (FR-191), or away from a minor a rival is courting. The computer's trade plan (`engine/ai/economy.ts`,
  `scriptedPartners.ts`) places no `buyFrom`, so its bids are still filled minors in id order, then the Great Powers.
- Measured with J18 built (branch `wt-j18`): every protected row passes unchanged, because the computer orders exactly as
  before and a round without picks settles byte for byte as under "j4" (`tests/engine/buyFrom.test.ts` FR-1245):
  `difficultyLevels`, `m13Acceptance`, `m14Acceptance` (`Tests 57 passed (57)`); `randomMaps` (FR-597), `scriptedScore`
  (FR-125), `scriptedWar`, `continentScore`, `v2Trade40`, `scriptedTrade`, `livingMinors` (FR-247) (`Tests 267 passed (267)`).
  Only the marker pins moved ("j4" -> "j18").
- Not tried: a computer that picks sellers (e.g. the minor it subsidises, or one whose relation it wants to raise toward
  an embassy or the Council). It would move its prices paid and its minor relations, so the Council votes and the
  difficulty bands; it belongs to the tuning phase, measured per level with the rows above.

### T-066 Trade with minors without a consulate breaks FR-247's garrison floor, so it waits behind a game marker (2026-12-11, roadmap J21, OC-46, FR-1263 to FR-1268)

- The original (live passes 3 and 4): minors with no consulate of ours bought our clothing and furniture (Zinlu, Loke) and
  sent us offer sheets ("Purchase Not Recommended": no consulate, no diplomatic purpose). The consulate gives the trade its
  relation gain, subsidies and the embassy, not the right to trade (rules 06 sections 2 and 7.4, 07 sections 1 and 2).
- Built on branch `wt-j21` under rules "j21" behind the game marker `tradeWithoutConsulate`
  (`newGame({ tradeWithoutConsulate: true })`): no "no-consulate" barrier with a free minor (FR-1263), and only a trade
  where the Great Power holds a consulate raises relations (FR-1264). New game leaves it off; no protected row moved with
  it off.
- The computer is unchanged (FR-1267): it plans its consulates, bid caps and offer caps by `plannedTradeBarrier`, the old
  consulate barrier, so it orders as before; the trade phase lets every Great Power deal with any open minor.
- Measured with the rule on in every game (variant A, the computer unchanged), the protected sims
  (`npx vitest run tests/engine/sim/difficultyLevels.test.ts tests/engine/sim/m13Acceptance.test.ts
  tests/engine/sim/m14Acceptance.test.ts` and `tests/engine/sim/randomMaps.test.ts tests/engine/scriptedScore.test.ts
  tests/engine/scriptedWar.test.ts tests/engine/continentScore.test.ts tests/engine/v2Trade40.test.ts
  tests/engine/scriptedTrade.test.ts tests/engine/livingMinors.test.ts`):

| Row | Off (pinned) | On, variant A |
|---|---|---|
| Easy diplomat wins (band 18 to 22) | 20 | 20 (unchanged record) |
| Normal diplomat wins (band 10 to 14) | 13, computer mean 1106 | 13, computer mean 1101 |
| Hard diplomat wins (band 3 to 7) | 5 [3, 6, 10, 11, 22], mean 893 | 6 [3, 6, 11, 13, 18, 22], mean 895 |
| M13, M14 acceptance | pass | pass (48 tests) |
| FR-125 (scriptedScore), FR-247 bounds, FR-597 legality | pass | pass |
| **FR-247 FR-213 garrison** (no regiment lost for want of money) | 0 everywhere | **fails: seed 2 Testland 3 no-pay disbands, capital arms 4 -> 0** |
| FR-247 baseline, Testland (minor deals / purchases / treasury) | seed 1 80 / 48 / 2258; seed 2 102 / 56 / 11706; seed 3 103 / 51 / 19332 | 65 / 35 / 455; 66 / 31 / 7664; 77 / 39 / 9868 (Valdoria about the same) |
| FR-597 records | pinned | 38 of 72 rows moved (scores, submitted); 0 rejections, 0 violations, idle no-pay 0 |

- Testland loses most: Valdoria, which held no consulate in Testland's minors, now buys there when it is the favourite,
  and Testland's bids, still sized on its consulate minors, come back unfilled.
- Variant B (measured, not built: the computer plans with every open minor and opens a consulate wherever it has none):
  worse. Easy 20 -> 14 [1, 4, 5, 6, 7, 11, 12, 13, 15, 17, 18, 19, 20, 23], Normal 13 -> 9, Hard 5 -> 3 [12, 13, 14] (mean
  963), FR-993 one idle Normal game no longer won by the computer, FR-247 baseline moved (garrison held).
- For the tuning phase: teach the computer that every minor is open (variant B's planning) and re-tune the consulate,
  favourite and Council-influence rows around it; then switch New game on (one line in `store/gameSlice.ts`'s
  `startNewGame` options) and re-record the protected rows.

### T-063 The computer does not use the J4 holds rule: it still offers only into holds its bids leave (2026-12-11, roadmap J4, OC-05, FR-1228, FR-1232)

- J4 (rules revision "j4") lets a Great Power offer up to all its holds per commodity, the bids together capped by the
  holds, and spends the holds at End Turn on the deals that happen, in the Board's order (`engine/market/holds.ts`,
  `orders/tradeOrders.ts`, `market/settlePartners.ts`). The computer's trade plan (`engine/ai/economy.ts` `offer`, `bid`,
  `offerSurplus`, the late standing bid; `scriptedInfluence.ts`, `scriptedPartners.ts`) still budgets with
  `tradeCapacityOf(...).free`, holds less offers and bids together, so it offers and bids exactly as before J4: its
  unsold offers still keep holds from its bids, which a person no longer suffers.
- Measured with J4 built (branch `wt-j4`): every protected row passes unchanged, because no computer order changed and
  the looser order check accepts everything the old one did: `difficultyLevels`, `m13Acceptance`, `m14Acceptance`
  (`Tests 57 passed (57)`); `randomMaps` (FR-597), `scriptedScore` (FR-125), `scriptedWar`, `continentScore`, `v2Trade40`,
  `scriptedTrade`, `livingMinors` (FR-247) (`Tests 267 passed (267)`). Only the marker pins moved ("j10" -> "j4").
- Not tried: letting the computer offer up to its holds per commodity (e.g. `offer` capped by `holds` instead of `free`,
  bids by `bidHoldsOf(...).free`). It would raise the computer's sales, and with them its cash and score, so it moves the
  difficulty bands; it belongs to the tuning phase, measured per level with the rows above.

### T-064 The original's Easy start kit breaks the protected bands, so it waits behind a game marker (2026-12-11, roadmap J7, FR-1235 to FR-1239, OC-09, OC-44, card Q-27) — UPDATED 2026-12-12 (tuning T4, FR-1288 to FR-1290): still off

- **T4 (2026-12-12, branch `wt-t4`, owner "Yes, one rule at a time"): re-measured on today's game (T1 militia regrowth and
  T2 deals at this turn's price on) and tuned; left off.** Built only the militia quota (FR-1290: a kit game refills a
  Great Power province to 3). Probe: 24 diplomat games a level (the app's game, level start, the kit on, the quota 3 where
  noted in the table), each knob a patch of `COMPUTER_SETTINGS` for the run; `kitStart` was a trial per-level start for kit games
  (cash, minor relation points; reverted):

| Level (band) | Kit, no knob | Tries (diplomat wins of 24) |
|---|---|---|
| Easy (18 to 22) | 24 (measured with quota 4; idle: no war on the human, 0 provinces taken; tries below with quota 3) | computer relation points +1: 16, +2: 11, +3: 4, +4: 17, +5: 23; cash +3,000: 24; +1 and +1,000: 10 |
| Normal (10 to 14) | 0 (quota 3 and quota 4; war on the diplomat turn 30 in all 24, votes 7-5 or 8-4) | treasury floor 2,000: 0; relation points -5: 1, -10: 1; Great Power war declared from 35: 1, from 38: 5; no Great Power war: 8; no Great Power war and minor factor 2: 7; attack ratio 1.6: 0, 1.65 to 4: 23 (no minor or province taken); with T-068's lumber knob: 24 whatever else |
| Hard (3 to 7) | 0 (measured with quota 4; war on the diplomat turns 19 to 22; tries below with quota 3) | relation points 12 -> 0: 1; 0 and Great Power war from 25: **6**; 4 and from 25: 8; 8 and from 25: 1 |

- Why it fails: with the kit every seed plays alike (the 24 games of a setting give the same vote split, 12 votes, 7
  needed, ties to the higher standing), so each knob is a step: Normal's computer either takes the diplomat's province
  on turn 30 (0 wins) or takes nothing at all (23 wins); without its war the ties at 6 to 6 go to its higher standing
  (8 wins). Easy's start points are not monotonic (0: 24, 3: 4, 5: 23). And M13's FR-541 fails with the kit on every game
  (0 of 24, bar 18; T-068). Hard alone reached its band (6 with a kit start of 0 points and Great Power war from 25),
  but not below Normal.
- Protected sims with the kit on (harness default and the app's-game sims flipped, quota 3, no knob): `npx vitest run
  tests/engine/sim/m13Acceptance.test.ts tests/engine/sim/m14Acceptance.test.ts tests/engine/scriptedWar.test.ts
  tests/engine/v2Trade40.test.ts tests/engine/scriptedInfluence.test.ts tests/engine/sim/harness.test.ts` -> `Tests  14
  failed | 147 passed (161)`: bars FR-541 (0 of 24, bar 18) and FR-545/FR-994 (0 of 24, band 10 to 14); pins FR-546
  (20 -> 24, bar 13), FR-274's fourth Council row, FR-247's baseline, two FR-542 examples, 7 FR-481 harness rows. FR-488,
  FR-274's acceptance and FR-247's floors held.
- Next: T-068 first (a computer that can buy lumber and still arm), then a graded Normal knob; or the owner's answer on
  Q-27 (per-level kits: the original's Normal start may be richer).

- The original's Easy start, seen live (rules 01 §3 [L1]): 2 civilians (Prospector, Engineer); warehouse clothing 5,
  furniture 5, canned food 20, fabric 10, lumber 15, paper 8, steel 10, cotton 5, wool 5, timber 10, coal 5, iron 5,
  horses 2; 3 Minutemen a province. Ours on every level: 7 civilians (a Driller among them), grain 20, fruit 10,
  livestock 10, timber, cotton, wool, coal, iron 10 each, lumber, steel, canned food 10 each, horses 4, 4 Minutemen.
- Built on branch `wt-j7` for every Great Power alike (the person's and the computer's; FR-944's level advantages stay on
  top) behind the game marker `originalStartKit` (`newGame({ originalStartKit: true })`, harness
  `runGame({ originalStartKit })`); Demo ignores it. New game passes `NEW_GAME_ORIGINAL_START_KIT` (`store/gameSlice.ts`),
  false: the one switch.
- Difficulty levels, 24 diplomat games and 8 idle games each (app's game, level start; probe of
  `tests/engine/sim/difficultyLevels.test.ts`), off -> on:

| Level | Diplomat wins | Computer mean score vs diplomat | Unsound | Idle games: first war on the human | Idle provinces taken | Idle computer score |
|---|---|---|---|---|---|---|
| Easy (band 18 to 22) | 20 -> **23** (seeds 7, 8, 23 added) | 1069 -> 615 | 0 -> 0 | turns 29 to 39 -> **never** | 8 -> 0 | 1137-1261 -> 629-787 |
| Normal (band 10 to 14) | 13 -> **0** | 1106 -> 672 | 0 -> 0 | turns 30 to 40 -> turn 30 every game | 7 -> 8 | 1141-1303 -> 640-768 |
| Hard (band 3 to 7) | 5 -> **0** | 893 -> 335 | 0 -> 0 | turns 29 to 38 -> 17 to 20 | 8 -> 8 | 691-1117 -> 274-376; Council won on turn 20 in 7 of 8 |

- Easy > Normal > Hard fails (0 = 0). Every computer and the frozen diplomat score about half as much: the start has no
  Farmer, Rancher, Forester or Miner and no raw food, so both sides develop and feed far less in 40 turns.
- The protected sims with the kit on every game (newGame's and the harness's default flipped for the run, then
  reverted): `npx vitest run tests/engine/sim/ tests/engine/scriptedWar.test.ts tests/engine/scriptedArmy.test.ts
  tests/engine/continentScore.test.ts tests/engine/computerNavyArmy.test.ts tests/engine/scriptedScore.test.ts` ->
  `Tests  136 failed | 248 passed (384)`: randomMaps 72 (every FR-597 record), scriptedScore 24 (FR-125's band:
  `withMargin` false at turn 15 on seed 1; FR-126 to FR-132, FR-454 scenarios built on the old civilians and stock),
  continentScore 17 (FR-215 seams, FR-260 digests and scores), scriptedWar 9, harness 7 (FR-481 rows), difficultyLevels 4
  (FR-926, FR-945, FR-994, FR-995, FR-928), m13Acceptance 2 (FR-541 follower lumber 0 of 24, bar 18; FR-546 pin 20 -> 24,
  above its bar), m14Acceptance 1 (FR-545 / FR-994: 0 of 24, band 10 to 14).
- So bands fail (FR-125, FR-545/FR-994, FR-541, FR-995 on every level), not only pins: turning the kit on for New game
  needs the computer (and the frozen diplomat) retuned for a lean start, the tuning phase's work. The militia regrowth
  quota (T-058, `MILITIA_REGROWTH.greatPowerQuota` 4) would also need to follow the kit's 3. Not tuned (owner 2026-11-30).

### T-061 Two trade and industry rules of the original not built: colony buy price and one can for one labour (2026-12-11, roadmap J12, OC-23, OC-25) — DONE 2026-12-26 (FR-1562, FR-1569, numbers in T-076)

- OC-23 (rules 06 §7.3, a [?] reading of one Fall 1838 ledger): a colony sells to its ruler at min(base, market) and buys
  at max(base, market), the saving counted as overseas profit. It changes every colony deal's price and the Deal Book's
  Overseas Profits (`engine/market/settlePartners.ts` `take` and `dealPrice`), so it needs a rules revision and moves the
  random-map records and the difficulty sims wherever a computer holds a colony. Not built, not measured (no sim run): the
  rule itself is a reading, not a printed rule.
- OC-25 (rules 05 §2: "1 labour per can"; gaps.md B6): food processing makes 2 cans from 2 grain + 1 fruit + 1 livestock
  or fish for 2 labour. One can for one labour needs half a fruit and half a meat, which no source settles (round up,
  round down, or carry a remainder): an owner choice before it can be built. It would move every nation's canned food
  and migrant recruiting, so every settled-state pin. Not built, not measured.
- To do it: card for the owner on the half-can recipe; then a task with rules revision "j12"-style gating and re-recorded
  pins, with the protected rows above run before and after.

### T-062 Two growth rules of the original not built: the Capitol upgrade and minor coal and iron at level 0 (2026-12-11, roadmap J12, OC-24, OC-35) — DONE 2026-12-26 (FR-1567, FR-1563; the upgrade needs no Order: it comes with a conquered Great Power capital; the minors' offers do not move)

- OC-24 (rules 05 §4): the Capitol can be upgraded so that migrants per turn grow to floor(provinces / 3). Ours caps
  migrants at `migrantCap` (`engine/industry/industryState.ts`) with no upgrade. It needs a new Order, its cost (not in
  the rules file), the computer's use of it and UI, and it raises every nation's growth: every economy pin and the
  difficulty bands move. Not built, not measured.
- OC-35 (rules 02 §2): a minor's coal and iron start at level 0, ours at level 1 (`engine/world/continent.ts`). A world
  generation change: every world digest (FR-215 seams, FR-597 records, FR-464 goldens) and the minors' offers of coal and
  iron move, so the computer's steel and the protected sims move with them. Not built, not measured.
- To do it: one task per rule behind a rules revision (OC-24) or a world edition (OC-35), protected rows run before and
  after, numbers recorded here.

### T-058 Militia regrowth moves the protected rows, so it waits behind a game marker (2026-12-11, roadmap J10, FR-1191, FR-1199, OC-16) — DONE 2026-12-12 (tuning T1, FR-1270 to FR-1272)

- **T1 (2026-12-12, branch `wt-t1`, owner "Yes, one rule at a time"): switched on, no knob changed.** The store's first
  game and New game pass `militiaRegrowth: true` (FR-1270); the harness and the app's-game sims built without it
  (`continentScore` FR-260, `scriptedWar` FR-274, `v2Trade40` FR-247, `scriptedInfluence` FR-542) begin with it (FR-1271);
  an older unmarked save stays unmarked (FR-1272). FR-260's army-less game (`bare`, FR-215) keeps it off: regrowth would
  raise FR-203's start forces again. Final numbers (24 diplomat and 8 idle games a level, the app's game), before -> after:

| Level (band) | Diplomat wins | Seeds | Computer mean score | Unsound | Idle games |
|---|---|---|---|---|---|
| Easy (18 to 22) | 20 -> 20 | same | 1069 -> 1069 | 0 -> 0 | unchanged |
| Normal (10 to 14) | 13 -> 13 | 5, 17 -> 4, 16 | 1106 -> 1113 | 0 -> 0 | seed 2: war on the human 32 -> 33, score 1144 -> 1151 |
| Hard (3 to 7) | 5 -> 5 | same | 893 -> 893 | 0 -> 0 | unchanged |

- Protected rows after: FR-928 Testland as a computer sound, every Council won, means 1,212 to 1,176 -> 1,213 to 1,177
  (seed 2: war 32 -> 33, 1188 -> 1194); FR-545 13 of 24 (band 10 to 14); FR-125 unchanged (two islands, no provinces,
  lowest ratio 1.55); FR-247's floors hold (no-pay 0, 4 capital arms, treasury >= 0, no refusal), its measured baseline
  seed 1 Testland treasury 2258 -> 2433; FR-274's acceptance holds (seed 2 takes Arvelia on turn 26 -> 27); FR-597 0
  rejections, 0 violations, 0 idle no-pay in 72 games (14 rows re-recorded, accepted computer Orders 38,736 -> 38,678,
  town deliveries 273 -> 270); every M13 row meets its bar, but **FR-488 is now at its bar: 19 -> 18 of 24** (Valdoria's
  war on the idle Testland by turn 32), and FR-484 (ii)'s spread fell (attacks a game min 2 / median 5 / max 6 -> 1 / 2 /
  3, still 12 of 12). In M13's 12 aggressor games the aggressor person wins the Council at turn 20 in all 12 (was 6 at
  turn 20 and 6 at turn 30; provinces at the end 7 or 8 to 1 or 2 either way); cause not traced (a probe of
  `runGame({ human: 'aggressor', militiaRegrowth })`, seeds 1 to 12). Pins in `docs/journal/task-tune-militia.md`.
- Still open: the J7 start kit (T-064, off) gives 3 militia a province while this rule refills a Great Power's province
  to 4 (`MILITIA_REGROWTH.greatPowerQuota`): the start-kit task decides whether the quota follows the kit. Decided by T4
  (FR-1290): it follows the kit, the original's 3 (`MILITIA_REGROWTH.kitGreatPowerQuota`), in a game begun with the kit;
  a game begun without it refills to 4 as before.


- Rules 08 §2: militia "regrow over years" after a loss or a conquest; no rate in any source. Built (branch `wt-j10`):
  one militia a province every 8 turns (two years, inferred) up to the start quota (Great Power 4, minor 3), the owner's
  best militia type (`militiaSystem`, `MILITIA_REGROWTH`), behind the game marker `militiaRegrowth`
  (`newGame({ militiaRegrowth: true })`, harness `runGame({ militiaRegrowth })`), which New game leaves off.
- Measured with the rule applied to every game (marker check removed for the run): the protected sims
  (`tests/engine/sim/`, `scriptedWar`, `scriptedArmy`, `continentScore`, `computerNavyArmy`) gave 19 failures of 332,
  all pins and no band: 14 FR-597 random-map records (standard idle 2; scripted 2, 6, 7; diplomat 2, 3, 5, 7, 10; large
  idle 1, 12; scripted 4, 10; diplomat 11), both FR-260 pins (Order digest d9f28753... -> f4f21b18...), FR-274's fourth
  Council row (seed 2 turn 26 -> 27), FR-995 Normal's record and FR-928's Testland-as-computer record (seed 2: score
  1188 -> 1194, war on the human turn 32 -> 33).
- Difficulty levels, 24 diplomat games and 8 idle games each (app's game, level start), off -> on:

| Level | Diplomat wins | Seeds | Computer mean score | Unsound | Provinces taken in idle games |
|---|---|---|---|---|---|
| Easy | 20 -> 20 | same | 1069 -> 1069 | 0 -> 0 | 16 -> 16 |
| Normal | 13 -> 13 | 5, 17 -> 4, 16 | 1106 -> 1113 | 0 -> 0 | 15 -> 15 |
| Hard | 5 -> 5 | same | 893 -> 893 | 0 -> 0 | 16 -> 16 |

- The original's world (Random size "original", idle Testland, Normal, 40 turns; T-050's runs), off -> on: seed 7: 6 wars,
  11 battles, 9 provinces taken, 0 colonised both ways, militia at the end 389 -> 416; seed 11: 5 wars, 15 battles, 9
  taken, 0 colonised both ways, 389 -> 408. So it does not yet change who wins, but it makes every war on a minor harder
  to finish over time (each province refills), which matters for T-050.
- Every band holds, so the owner may turn it on for New game by re-recording those pins (old -> new) without tuning.
  Not tuned (owner 2026-11-30).

### T-059 The computer never uses fleet aggression and never earns an Admiral (2026-12-11, roadmap J10, FR-1194, FR-1196)

- J10 built fleet aggression (low / normal / high, `setFleetAggression`, FR-1196, FR-1197) and the Admiral (five
  Ships-of-the-Line, FR-1194). The computer keeps every squadron "normal" (as the task asked), so its contacts fight as
  before: with "low" escaping only, the naval sims (`navalCampaign`, `navalOutcomes`, FR-1014, FR-559) did not move. A
  first version that let a weaker "normal" squadron slip away when faster moved FR-1014 (Normal's two Frigates no longer
  engage the landing squadron on turn 4: engagements 1 -> 0) and FR-559 (the relief sortie's engagement 1 -> 0), so "normal" fights back instead.
- The computer builds Frigates only (D4, FR-1014: 1 to 3), so it never reaches 5 Ships-of-the-Line and never earns the
  Admiral; a person who builds five gets a squadron that fires first on equal range (FR-1195).
- For the tuning: a computer blockader could go "low" against a stronger home squadron (keep the blockade, avoid the
  loss), and its war fleet plan could count Ships-of-the-Line and the Admiral. Not tuned (owner 2026-11-30).

### T-050 The original's world: the computer never takes a fortified minor capital (2026-12-11, roadmap J3, FR-1144, FR-1147)

- J3 made the app's New game start the original's world: 7 Great Powers of 8 provinces, 16 minors of 4, each minor
  capital with a level-1 fort (one fort gun), 3 Minutemen, 4 Regulars and 1 Artillery (OC-02). Only this world has it.
- Measured (idle Testland, Normal, land edition 5, level start, 40 turns, `runGame`, no invariants): seed 7: 6 wars, all
  on minors, 11 battles, 9 provinces taken, **0 minors colonised**; seed 11: 5 wars, all on minors, 15 battles, 9
  provinces taken, **0 colonised**. The same seeds on the Large 7/16 world (one-province minors, 3 Minutemen, no fort):
  3 and 5 colonised. So the computer takes hamlets but no capital; a minor's market and votes never become its colony's.
- Not tuned (owner 2026-11-30). For the tuning: the war plan's force against a minor capital should count the fort gun
  and the garrison (`defenceOf` already does, FR-1131), and aim at the capital province first (rules 07 §3: taking the
  capital takes the minor, FR-224).

### T-051 The original's world: no war between Great Powers in 40 turns (2026-12-11, roadmap J3, FR-1144)

- Same runs as T-050: every war the computer declared was on a minor (seed 7: 6 of 6; seed 11: 5 of 5); on the Large
  7/16 world the same seeds gave 9 wars each, 5 of them between Great Powers. Each Great Power starts with 32 Minutemen
  (4 in each of 8 provinces, FR-203) and 8 provinces to cross, so the computer's war measure finds no Great Power weak
  enough. Every Council before the last elected nobody (81 of 120 votes needed); turn 40 elected Corvenia (seed 7) and
  Kalderon (seed 11). Final provinces seed 7: 8 / 9 / 10 / 10 / 11 / 9 / 8; seed 11: 8 / 8 / 11 / 11 / 8 / 9 / 10.
- Related: OC-44 (the original starts 3 Minutemen a province, not 4) is another roadmap task; it would lower the
  32 to 24. Not tuned here.

### T-053 The original Council (first meeting turn 41, every 40 turns; nominees by the Council Projection) moves the protected levels (2026-12-11, roadmap J5, FR-1156 to FR-1159, OC-06, OC-47) — DONE 2026-12-12 (tuning T5, FR-1291 to FR-1298)

- 2026-12-12: owner chose "Longer games, rule on" (an earlier "keep 40 turns" tap was a mistake). Tuning task T5.
- **T5 (2026-12-12, branch `wt-t5`): switched on, the app's game 41 turns.** The store's first game and New game pass
  `originalCouncil: true` and a marked game lasts 41 turns (FR-1291; two islands and older saves unmarked, 40 turns); the
  harness and the app's-game sims play it (FR-1292; `continentScore` FR-260 keeps the old calendar); every scripted nation
  courts the first meeting from turn 11 (FR-1293, a rule, not a knob: without it M13's FR-542 (i) measured 0 of 24, and a
  Normal-only knob left the yardstick's diplomat without an embassy, so M14's FR-509 failed). Knobs: Normal FR-991 off and
  crunch sales 17 turns before the end (FR-1294), Hard's push from 18 turns before the last meeting (FR-1295); Easy, the
  floors and `BEFORE_TUNING` unchanged; no rules revision. Final numbers (24 diplomat and 8 idle games a level):

| Level (band) | Today (40 turns) | Rule on, no knob | + FR-1293 courting | Tuned (FR-1294, FR-1295) | Computer mean score |
|---|---|---|---|---|---|
| Easy (18 to 22) | 20 | 23 | 21 | **21** | 1058 -> 1120 |
| Normal (10 to 14) | 12 | 11 | 9 | **11** | 1068 -> 1116 |
| Hard (3 to 7) | 5 | 6 | 9 | **6** | 915 -> 909 |

- Protected rows after: every level sound; FR-928 Testland as a computer wins every Council on turn 41 (means 1,254 to
  1,192); M13 all rows meet (FR-488 20, FR-489 24/24/24, FR-542 (i) 21, FR-546 21 (recorded 22 -> 21), FR-539 24 and 24,
  FR-541 24 of 24); M14 meets (FR-545 11); FR-247 no unpaid regiment; FR-274 four Councils won on turn 41, captures
  unchanged; FR-597 all 72 rows re-recorded (41 turns), no rejection, violation or unpaid idle disband; FR-125 unchanged
  (two islands). Tightest: Normal 11 (band 10), FR-488 20 (18), FR-489 (peace) 24 of 24 with a floor above $1,650 failing
  (T-069). New items T-069 to T-072. Journal: `docs/journal/task-tune-council.md`.

- The rules (rules 01 §2, §4, 4a; live pass 4: the first Council met in Winter 1825, about turn 41): meetings in Spring
  1825, 1835, ... 1915; the two nominees from interior, diplomatic and military strength (weights unknown, gaps E1).
- Built on branch `wt-j5` behind the game marker `originalCouncil` (`newGame({ originalCouncil: true })`), which New game
  leaves off: `councilSchedule` gives turn 41 and every 40 turns, `councilStanding` the Council Projection (FR-1157:
  round(1000 x the mean of the interior, diplomatic and military shares, equal weights, all inferred)). Every other game
  keeps turn 10, every 10, and FR-291's score + 100 x provinces + 10 x strength.
- Measured with a probe of `tests/engine/sim/difficultyLevels.test.ts`'s 24 diplomat games per level (app's game, level
  start; `runGame` now takes `originalCouncil` and `turnLimit`):

| Variant | Easy | Normal | Hard | Computer mean score E / N / H |
|---|---|---|---|---|
| pinned (FR-995) | 20 | 13 | 5 | 1069 / 1106 / 893 |
| projection standing in every game, old calendar | 21 [1-6, 9-22, 24] | 12 [1, 2, 6, 8, 9, 10, 12, 15, 17, 20, 21, 22] | 6 [3, 6, 10, 11, 12, 22] | 1069 / 1106 / 893 |
| original calendar, 40 turns (no meeting) | 0 | 0 | 0 | 1161 / 1077 / 1090 |
| original calendar, 41 turns (one meeting) | 21 | **9** | **8** | 1193 / 1116 / 1138 |

- The projection alone stays inside every range but moves the pinned seeds (the final meeting's tie-break "by standing"
  decides 5 to 10 of the 24 games a level) and one FR-597 row (standard scripted seed 11: winner nation-2 -> nation-1); re-recording
  the protected pins was not done in the task (it needs the owner). The original calendar takes the Council out of a
  40-turn game (0 wins); a 41-turn game breaks Normal (9 < 10), Hard (8 > 7) and Easy > Normal > Hard (Hard > Normal).
- Owner's decision needed: the game length with the original calendar (the original runs to 1915, 400 turns), whether the
  projection replaces FR-291 in every game (pins re-recorded), and the projection weights. Not tuned.

### T-056 The computer builds no later ship and keeps obsolete ones (2026-12-11, roadmap J1, FR-1171 to FR-1179, OC-03)

- J1 added the Paddlewheeler (8 holds, Paddlewheels), the Freighter (12 holds inferred, Marine Engineering) and the
  Raider, Ironclad, Armoured Cruiser, Advanced Ironclad, Battle Cruiser and Dreadnought (rules 08 §6 stats; costs inferred
  but the Raider's) at the Shipyard. The computer was not taught them: `economy.ts` still builds Indiamen for holds and
  `warFleet.ts` / `navalDefence.ts` only Frigates (`WAR_FLEET_SHIP`).
- Measured (idle Testland, continent, app's game: land edition current, level start, `runGame`, 40 turns or fewer when it
  ends first): Easy, Normal, Hard seeds 1 to 6 (18 games): every computer power ends owning only its 5 start technologies,
  none of the five ship technologies, so no protected sim could build these ships even if the computer were taught; its
  warehouse at the end holds 4 to 16 coal and 0 to 5 steel (a Paddlewheeler needs 2 steel + 10 coal, a Raider 10 coal).
- Not built either (rules 08 §6): obsolete ships broken up when the replacing technology arrives (Frigate at Armoured
  Cruiser, Ship-of-the-Line at Advanced Ironclad, Raider at Battle Cruiser, Ironclad at Dreadnought) and older types no
  longer buildable. Both would remove the computer's only warship (the Frigate) once it researches Marine Engineering.
- For the tuning: the holds plan should weigh holds per material (Paddlewheeler 8 for 18 units incl. coal vs Indiaman 4
  for 10), the war fleet should pick the best warship its technologies allow (firepower per armaments), and research
  (when it exists for the computer) should value Paddlewheels for its holds. Then add the scrapping rule behind a rules
  revision and re-measure FR-125, FR-597 and the difficulty pins.

### T-046 Deals at this turn's clearing price move the protected levels: Hard 5 -> 9 diplomat wins (2026-12-11, roadmap J8, FR-1125, OC-11) - DONE (T2, 2026-12-12)

- **DONE in T2 (2026-12-12, branch `wt-t2`, FR-1273 to FR-1278, journal `docs/journal/task-tune-dealprice.md`):** variant C
  built under rules revision "j25" (appended last; older revisions and two islands settle at the board price; switch
  `DEALS_AT_CLEARING_PRICE` on). Re-measured from T1's baseline: rule off 20 / 13 / 5, rule on with no knob Easy 22,
  Normal 17, Hard 9, FR-539 Board 15 of 24. Reading: the computer's sale income falls about 2.7%, it buys fewer grants
  and embassies, and the diplomat wins the tied Councils on standing (more regiments kept; Normal's turn-30 war took a
  province in 3 games instead of 8). Knobs: Normal and Hard `garrison.treasuryFloor` 2000 -> 1500 (FR-1275), Normal
  `trade.lateStanding` (FR-1012's late steel bid in every game, FR-1274), Easy `influence.rivalLead` 0 -> 5 (FR-1276).
  Final: diplomat wins Easy 20, Normal 12, Hard 5 of 24, unsound 0; FR-539 Board 24 of 24 (min 10 bids), FR-546 22;
  M13, M14, FR-125, FR-247 floors, FR-274, FR-597 floors (0 refused, 0 violations, 0 idle no-pay), FR-928 hold. Pins
  re-recorded (all 72 FR-597 rows; town deliveries 270 -> 202, to the computer 238 -> 169; no-pay 16 -> 22).
- Follow-ups: the upkeep forecast (FR-392) and overseas profit (FR-636) still read the board price (one price step off
  under "j25"; the clearing price depends on other powers' private orders, FR-497); random-map town deliveries fell
  270 -> 202; standard diplomat seed 3's person loses a regiment for want of pay on turn 11 (none before).

- The rule (rules 06 section 7.2, confirmed live 2026-12-11: furniture Board $900 sold at $906, hardware $900 at $927):
  the Board shows last turn's price and the deals settle at this turn's. Built in J8 (branch `wt-j8`) and reverted;
  J8 shipped only the sellable stock (FR-1123, FR-1124) and the 10% floor (FR-1126), which move no protected row.
- What was built (variant C): in `partnersTrade` (tradeSystem.ts), under rules "j8" on a province map, the FR-065 step
  ran first on the Great Powers' ordered units (offers = supply, bids = demand; the D7 pressure as before; floor 10%),
  and `settlePartnerTrade` took those prices as the P of every deal (`dealPrices`), each bid's reserve still at the board
  price (it was paid at the board price when ordered). About 25 lines; FR-1125's text in requirements.md is the spec.
- Measured with `tests/engine/sim/difficultyLevels.test.ts` (24 diplomat seeds, app's game) and a probe of the same games:

| Variant | Easy | Normal | Hard |
|---|---|---|---|
| pinned (before J8) | 20 | 13 | 5 |
| C: step on the orders first, deals at it (10% floor) | 21 [1,3-15,17-20,22-24] | 14 [1,3,5,6,10,11,13,15,16,18-22] | **9** [2,3,5,10,13,18,20,21,22] |
| B: as C with the old 50% floor | 21 | 14 | 9 (identical to C) |
| D: step on a dry run of the deals, then deals at it | 20 | **15** | **10** |
| E (shipped): sellable stock + 10% floor, step after the deals | 20 | 13 | 5 (identical to the pins) |

- Under C also: mean computer score against the diplomat Easy 1069 -> 1051, Normal 1106 -> 1061, Hard 893 -> 895; Hard's
  idle Councils on turn 30 went from seeds 2, 3, 4, 5, 8 to 1, 5, 6; Normal idle seed 7 score 1168 -> 955; Testland as a
  computer (FR-928) seed 7 1212 -> 997, every Council still won, 0 unsound. M13 (`m13Acceptance`): FR-539's Board row
  (Valdoria's steel bid seen on at least 9 of turns 3 to 20) 18 -> **15** of 24, required 18 (misses seeds 1, 6, 9, 10,
  14, 17, 19, 21, 22); FR-546 20 -> 22 (floor 13 holds). FR-597 random-map rows moved too (large diplomat seed 1 won by
  Testland instead of Valdoria; large diplomat seed 2 noPay 0 -> 3), FR-247's v2 baseline (seed 2 treasuries
  11706 / 9681 -> 6613 / 15604), FR-274 and FR-481 harness rows (Arvelia falls turn 22 -> 23).
- Reading: the floor is not the cause (B = C); paying this turn's price shifts every computer's trade cash, and the Hard
  row's advantage leans on it. Decide with the owner whether the levels are re-tuned around the original's deal price
  (the rule itself is confirmed live) or the deal price waits; then FR-1125's rows and the pins above are re-recorded.

### T-048 The computer never builds or raises a fort; fort guns enter its war measure (2026-12-11, roadmap J2, FR-1130, FR-1131)

- J2 lets an Engineer build forts of level 2 (Bessemer Converter, $7,500) and 3 (Large Artillery, $10,000), and every
  fort level fields one free fort gun (Artillery stats) in battle, under rules revision "j2". The computer's planners
  (`engine/ai/`) never order a fort at any level: `grep -rni fort src/app/engine/ai` finds nothing. The original's
  computer fortifies its capitals (rules 08 §2: "capital fortified and stronger").
- `defenceOf` (the computer's war measure, `scriptedWar.ts`) now counts the guns: a capital with no regiment reads
  22.86 (16 / 0.7) instead of 0 (`tests/engine/scriptedWar.test.ts` FR-488 re-recorded). No pinned sim moved: the full
  `npm test` on `wt-j2` (5852 tests) failed only on hand-built cases (capitals emptied for a conquest, the save-marker
  pins); FR-125, FR-247, FR-597, M13, M14 and the difficulty win counts held. Reason: minor capitals carry no fort (Q30)
  and the campaign leaves capitals out of its measure (FR-488), so no measured target has a fort.
- To decide at tuning: whether the computer raises its capital's fort when a rival borders it or once it owns the
  Bessemer Converter, and its price against recruiting. Measure the diplomat's wins per level and FR-597 rows after.

### T-090 The computer's consulate plan counts a minor as another's when that other may not trade there (2026-12-10, review of the phase C port, FR-1501, FR-1503, FR-245)

- `planConsulate` (`engine/ai/scriptedPartners.ts`) counts a minor's offers and demand as covered only where
  `favouritePartner(after, minor) === nationId`. `favouritePartner` is the ranking's first, barred or not. When that
  first is a Great Power that may not trade with the minor (no consulate, at war, a boycott, FR-185), the trade phase
  deals with the next open one (`settlePartnerTrade`), which may be this nation; the plan then counts too little and
  can buy a consulate it does not need. `scriptedInfluence` already passes over a barred one; the human's Foreign
  Minister (FR-1501) and the Diplomacy band (FR-1503) now do too, through `firstOpenPartner`.
- Not changed: the plan's consulates move FR-125, FR-995 and the other protected sims.
- How often (scratch probe, not committed: each turn's record before orders, `diplomacyAfterThisTurn` per nation, a
  computer nation that may trade with a minor where the ranking's first is barred and the first open one is itself;
  Normal, 40 turns, seeds 1 to 4; counts are (nation, minor) pairs over the game, then turns with any):
  - continent, idle person: 34 on 19 turns, 41 on 31, 35 on 23, 38 on 31 (first on turn 22, 10, 9, 10);
  - continent, diplomat person: 0 on every seed;
  - Random, 3 Great Powers, diplomat: 0, 16 on 16 turns (from turn 5), 0, 0;
  - Random, 4 Great Powers, diplomat: 0 on every seed; idle: 5 on 5 turns (from 36), 35 on 34 (from 7), 0, 37 on 37 (from 4).
  How many consulates it adds is not measured.
- Fix with the difficulty levels: read `firstOpenPartner(after, minor) === nationId` in `favoured`, then measure every
  protected row above.

### T-045 BEFORE_TUNING's world-market pair loop can buy half a pair while it saves for research (2026-12-09, review of D2, FR-128, FR-1001)

- In "world", after the first bid, `planTrade` bids for whole pairs while the treasury less the recruit floor
  (`cashReserve`) holds a pair's price, but each bid keeps `cashReserve` plus the wanted invention's price
  (`researchSaving`, FR-1001) as its floor. When the invention's price sits between the two, the lumber bid is placed
  and the steel bid refused: half a pair. The review of D2 put the bids' own floor in that guard on every level (with
  `trade.keepFoodRail`, where the food rail's floor caused the same half pair: FR-1035's test sees it at $4,400 to
  $5,000 before the fix); the levels save for no invention (`technology.saving` false), so on them the guard is exact.
  `BEFORE_TUNING` (the frozen yardstick, FR-943) saves for research and keeps the old guard, so the sims' scripted
  person does not move. It acts only in a game begun under the research rules (`researchGates`) in the world market.
  Fix it with the next yardstick change (one line: the guard reads `bidFloor` on every row).

### T-044 The food-rail floor (FR-1035) acts only in constructed cases; the Gold case stays open (2026-12-09, roadmap D2, FR-1035, FR-652)

- In the 144-game Random sweep of D2 (3 or 4 Great Powers, Easy, Normal, Hard) and on the continent the floor never
  changed an Order: every result equals the run without it, and no computer worker starved or fell sick in those games.
  It answers Codex task 73's Steel case and its delayed variant (now regressions), not the Gold case (no trade bid: the
  reserved Fish takes a $200 Gold car and the next turn opens below the rail's reserve). That needs a different fix, for
  example counting the reserved food's lost sale against next turn's rail; measure it in aggregate first.

### T-043 The computer never builds a Power Plant: it never owns Oil Drilling (2026-12-09, roadmap D2, FR-1033, FR-1034, FR-685)

- Measured (D2): on the continent, 24 diplomat games a level, with and without the research rules, no computer owns Oil
  Drilling ($25,000, FR-1000's payback never picks it), a Power Plant or any Fuel by turn 40 (72 computers each way). Its
  treasury stays under about $4,000. So D2 counts and fuels a plant it has (FR-1033, FR-1034) and builds none; building
  one also needs a refinery and drillers. Revisit with a longer game or a research start that includes Oil Drilling.

### T-042 Surplus steel sold between computers: more trade, a little less score on Normal and Hard (2026-12-09, roadmap D2, FR-1031)

- Random maps, 3 or 4 Great Powers, 48 games a level, the computers' total score at the end, before D2 -> D2: Easy
  120,237 -> 120,838, Normal 109,975 -> 108,287, Hard 100,112 -> 98,679; computers' no-pay disbands 1 / 22 / 23 ->
  0 / 19 / 25; person wins 4 / 4 / 7 -> 3 / 4 / 6. Most units sold are steel (computers hold steel beyond lumber and
  their lumber bids, and every computer bids for steel).
- Measured and not kept: (a) no steel offered (lumber and raw only): units 81 / 214 / 106 -> 23 / 47 / 33, score
  119,694 / 110,575 / 100,153, no-pay 1 / 22 / 18; (b) the steel or lumber the other mill makes next turn counted before
  any surplus: units 6 / 69 / 4, score 118,105 / 110,647 / 99,521, no-pay 0 / 37 / 18. Small changes move these totals
  by 1 to 2%, so the score is within the sweep's noise; (b) raised Normal's no-pay disbands. Revisit with more seeds.
- Review of D2 (2026-12-09; offers keep the plan's reserves and next turn's furniture lumber, the ore its bids pair with;
  FR-1032 counts only unsold offers): units 81 / 214 / 106 -> 61 / 191 / 62 (lumber 65 -> 0, steel 324 -> 304), score
  121,044 / 107,911 / 100,917, no-pay 0 / 23 / 23, person wins 2 / 3 / 7. Hard's score is back above before D2;
  Normal's stays about 2% under (docs/journal/task-D2.md, "Review fixes").

### T-041 A person's alliance proposal can give a computer a second ally in the End Turn it pairs with another (2026-12-09, review of D3, FR-1024, FR-166)

- The one-alliance-each limit of FR-1024 is a planning rule: a computer with an ally, or with its own alliance proposal
  awaiting a person's answer, offers none (review of D3). The answer to an alliance a person proposes to a computer is
  `acceptsAlliance`, read at resolution, which checks the relation level only; when a person proposes to a computer in
  the same End Turn that this computer and another one agree their mutual offers, both alliances can take effect.
- Not measured in play: no sim policy proposes alliances (the 48-game 3/4-power sweeps of Normal and Hard never show a
  nation with two allies). Changing `acceptsAlliance` moves resolution, so it would need a game marker (FR-1028) or the
  `computerDiplomacy` marker already there, to keep old saves replaying (FR-1030).

### T-040 A 4-power war with allies can leave the attacker short of pay on the last turn (2026-12-09, roadmap D3, FR-1024, FR-743)

- Measured (Hard, Random Large, 4 Great Powers, idle person, seed 2): Valdoria (nation-2) and Corvenia (nation-3) ally on
  turn 20 against Estmoor (nation-4); Estmoor declares war on Valdoria on turn 24 and Corvenia defends it (FR-743);
  on turn 40 Estmoor has $19 and disbands 3 regiments for want of pay. Without D3 that game is sound. Over the 48-game
  3/4-power sweep a level the unsound count is unchanged (Normal 29, Hard 18; most are the frozen scripted person's own).
- Not protected (FR-597 and FR-1023 are two-power rows). Where to look: `planWarDeclaration` on a Great Power could count
  the target's allies' strength (`coalitionStrength`, scriptedAlliances.ts) before it declares, and FR-1023's
  every-turn-left pay check could apply to the war's upkeep.

### T-039 The computer never asks a minor to join on the continent: no embassy at dark green (2026-12-09, roadmap D3, FR-1026)

- FR-1026 is built and fires on Random maps (Hard, 3-power Large: 6 joins in 12 games), but on the two-power continent no
  computer holds an embassy in a minor at 80 points: its embassy goes to a Council candidate in the 25 to 49 band
  (FR-542), never past 66 points in the diplomat sims. On Hard its points with its border minor reach 80 to 89 by turns
  20 to 24 (the +12 start and trade), with a consulate but no embassy, and its campaign takes that minor (a colony by
  turn 26 to 28) anyway.
- Tried (not kept): a knob that buys the consulate, then the embassy, in the minor with the most points from 70, 75 or 80
  points while the treasury keeps the recruit floor: Hard's 24 diplomat games did not move, because its treasury on
  turns 12 to 28 is $200 to $2,800 (seeds 1 and 2), below the $5,000 embassy plus the $2,000 floor.
- Where to look: join the border minor instead of conquering it when it is at dark green (cheaper than a war, keeps its
  land developed, FR-689), which needs the embassy saved for like FR-542's.

### T-038 With 7 Great Powers alliances triple the wars between Great Powers (2026-12-09, roadmap D3, FR-1024, FR-743)

- Measured (Normal, Random Large, 7 powers, 16 minors, idle and scripted person, seeds 1 to 3, 6 games): alliances 0 ->
  36, broken 18, wars between Great Powers 16 -> 47, minors colonised 24 -> 24, unsound 7 -> 7, the person wins 0 of 6.
  With several partners each (an earlier cut) one war on turn 30 became fourteen declarations and the wars rose to 78,
  so FR-1024 allows one alliance each; with pairs it is still a chain: FR-743 treats an owed defence war as a
  declaration, so it obliges the target's own ally, and so on through every pair (seed 2: 2 > 7, 6 > 2, 4 > 6, 7 > 4 ...
  on one turn). The wars are short (peace within about 2 turns, which breaks the alliances by separate peace, and the
  pairs form again the next turn).
- Rule question for the owner: should an owed war raise further duties (rules 07 section 5: "if two allied Great Powers
  are at war with a third, the allies must be at war too"), and should a computer re-ally the turn after a separate
  peace broke the alliance? The 3/4-power maps move little (wars between Great Powers +0 to +5 in 12 games).

### T-037 The computer never asks its ally to join a war it starts (2026-12-09, roadmap D3, rules 07 section 5)

- Rules 07 section 5: "Ally is the aggressor and asks you to join: refusal only ends the alliance, no penalty" [M p81,
  p84]. The engine has no such request: FR-743 obliges only the defence of an attacked ally (a "defence" proposal or a
  computer's owed war). Building it needs a new proposal kind ("join"), its Accept Offer text and answer for a person,
  the computer's answer (join when at peace and as strong as the target, else decline and end the alliance) and the
  break without penalty. Not built in D3: the computer allies only against a common threat (FR-1024), so its ally's
  wars are mostly that threat's, which FR-743 already brings both into when the threat attacks.

### T-036 The war fleet waits for the army, so it sails late (2026-12-09, roadmap D4, FR-1014, FR-1023; the aggressor's lost pay fixed)

- **Measured** (the app's game, no marker): with FR-1014's gates (no war fleet while its army wants arms or its
  treasury is below the recruit floor) the computer adds a Frigate in 0 of 24 Normal and 2 of 24 Hard diplomat games
  (commissioned on turns 32 and 33), 1 of 24 idle games on each, 1 of 12 Hard aggressor games (seed 8, turn 35; 0 with FR-1023, below). Without the
  gates it built more and lost pay: aggressor seed 7 on Normal 4 regiments and seed 6 on Hard 5, both on turn 17.
- **Fixed (FR-1023, same day):** aggressor seed 11 on Normal lost 5 regiments for want of pay on turn 17 (before D4
  none of the 12 did; with `navy.warFrigates` 0 it kept them). Its war fleet was wanted on turns 6 and 7 (the human
  declared; no arms wanted yet), its run made 2 steel and 1 armament instead of a clothing sale (treasury after
  turn 7 $2,469 -> $1,518), the campaign's Cuirassiers came a turn earlier with those armaments, and no Frigate was
  built. From turn 14 recruits, developments and workers took it from $4,205 to $206 on turn 15 while its income fell below its
  upkeep; two turns of upkeep (FR-213 (a)) did not carry 10 regiments through turns 16 and 17. Now the war fleet is
  wanted only while the treasury also pays the army's upkeep for every turn left (`upkeepOf` x (turns left + 1), as
  D5's invention purchase): seed 11 no longer wants it on turn 6 ($2,835 against $3,500), its treasury after turn 7
  is $2,469 and it keeps its regiments. Aggressor games lose no regiment for want of pay on any level (0 of 12 on Easy,
  Normal and Hard, with and without either marker), guarded by `difficultyLevels.test.ts` FR-1023. The diplomat's wins
  and means are unchanged (20 / 13 / 5; with D5's marker 21 / 14 / 3, D7's 19 / 13 / 3) and every protected floor holds
  as before; four pins moved (FR-247 seed 4, FR-597 standard seed 11 idle and diplomat, the T40 historical save).
- For the tuning phase: a war fleet only from a turn of the war, or its materials bought rather than made; and the
  upkeep reserve in a war the human declared (FR-488 keeps every turn left only in a war of choice).

### T-035 Under the research rules Normal's war fleet takes Normal to its band's top (2026-12-09, roadmap D4, FR-1014, FR-1003)

- **Measured** (24 diplomat seeds, the app's game, `researchGates` on, Normal): before D4 11 wins, with D4 14 (band 10
  to 14, owner: about 12). With `navy.warFrigates` 0 (everything else of D4 kept) 11, the same seeds as before D4: the
  war fleet's run moves the economy in turns where it is wanted, though a Frigate is built in 1 game only. Easy 21 -> 21,
  Hard 3 -> 3. An earlier candidate without FR-1014's gates gave 16 (out of band).
- Not built: the marker is off in the app (FR-1003, T-030). When it flips: re-measure; Normal `warFrigates` 0 is 11.
- With the marker on every M13 row `meets` (FR-485 24, FR-486 20, FR-487 24 / 24, FR-488 20, FR-489 24 / 24 / 24,
  FR-538 24 / 24, FR-539 18 / 24, FR-541 24, FR-542 (i) 22, FR-546 23, FR-493 24, FR-497 0 / 0 / 0); `m14Acceptance`
  passes; FR-929 0 / 0 / 0; FR-597 refused and violations 0, Large idle no-pay 1 (as before D4, T-030).

### T-034 The computer buys no military invention and orders no upgrade (2026-12-09, roadmap D4, FR-1018, FR-710)

- FR-1018 maps its lists to the best types its technologies allow, but it owns none of the military inventions in any
  sim: D5's buyer (FR-1000) buys only an invention that unlocks a development level or rail. So no era-2 or era-3
  regiment is ever raised, and no regiment upgraded (FR-710 is never ordered by the computer).
- For the tuning phase: a military invention's value (its regiments' strength per $), an upgrade rule (`upgradeOf`) and
  a Fuel supply for era-3 types (4 Fuel a regiment, FR-861; the computer drills no oil for its army).

### T-033 The computer still earns no General (2026-12-09, roadmap D4, FR-1020, FR-713)

- FR-1020 sends a General it holds to the front, but in every D4 sim (24 diplomat games a level, 8 idle, with and
  without the markers) no computer reached the first General's 20 ARMS of force size (0 Generals awarded). Its armies
  stay at 4 to 11 ARMS (T-010's probe).
- For the tuning phase: thresholds per level (rules 10: the computer's Generals), or larger campaign armies on Hard.

### T-032 With the living minors Hard falls to its band's floor (2026-12-09, roadmap D4, FR-1021, FR-1011)

- **Measured** (24 diplomat seeds, the app's game, `livingMinors` on): Hard's diplomat wins 7 -> 3 (band 3 to 7, owner:
  about 5); with `navy.warFrigates` 0 (all else of D4) 7, the same seeds as before D4. Easy 19 -> 19, Normal 13 -> 13.
  Without the marker Hard is 6 -> 5 [3, 6, 10, 11, 22] (seed 2 now the computer's), mean computer score 916 -> 893.
- With the marker every M13 row `meets` (FR-485 24, FR-486 21, FR-487 24 / 24, FR-488 19, FR-489 24 / 24 / 24, FR-538
  24 / 24, FR-539 24 / 24, FR-541 24, FR-542 (i) 24, FR-546 22, FR-493 24, FR-497 0 / 0 / 0); `m14Acceptance` passes;
  FR-929 0 / 0 / 0; FR-597 refused, violations and idle no-pay 0.
- Not built: the marker is off in the app (T-031). When it flips: Hard's `warFrigates` 0, or its `influence.outbid` 2
  (measured without the marker before FR-1014's gates: outbid 2 gave 4 where 3 gave 3).

### T-031 The living minor markets switch: measured with the marker on, one bound missed (2026-12-09, roadmap D7, Q-02, FR-1005 to FR-1013)

- **Built behind the marker (`GameState.livingMinors`):** each minor grows by 1 a turn, 1 a unit traded with a Great
  Power and 1 a unit a turn of developed land held there, its market `1 + min(growth, 200) / 200` times its 1815 size
  (FR-1006); its land offer and its demand for goods grow with it and answer the board price (P / P0 and P0 / P within
  0.5 to 1.5, FR-1007, FR-1008); its supply and demand join the price step as unrounded units (FR-1009); the Board's
  Details give each minor's market in percent (FR-1010); the computer's late standing steel bid (FR-1012); each level's
  `livingStart` (Easy 4 points, Hard 17, Normal none; FR-1013). Every number is inferred (gaps C6). The app's New game
  and the sim harness leave the marker off (FR-1011) while FR-247's no-pay bound misses with it on (below). To flip,
  pass `livingMinors: true` in `store/gameSlice.ts` (both `newGame` calls), make it the harness default
  (`tests/engine/sim/harness.ts`), play FR-247's games with it (`tests/engine/v2Trade40.test.ts`) and re-record the pins
  below.
- **Measured with the marker on** (the app's land, edition 5, level start; harness default flipped for the run, then
  reverted; the runs in `docs/journal/task-D7.md`):
  - Diplomat wins (FR-995 bands): Easy 19 (18 to 22; owner about 20), Normal 13 (10 to 14; about 12), Hard 7 (3 to 7,
    **at its top**: no margin; about 5); Easy > Normal > Hard; FR-929's unsound events 0, 0, 0; FR-993 (Normal, idle
    human: war and the Council on turn 40 in 8 of 8, 0 unsound) holds; FR-994 (`m14Acceptance`, Normal) passes.
    Without the marker: 20, 13, 6.
  - M13 (bar): FR-484 12 / 12 / 12 of 12; FR-485 24 (20); FR-486 21 (16); FR-487 war 24 (22), capital 24 (22); FR-488
    19 (18); FR-489 24 / 24 / 24; FR-493 24 (18); FR-497 0 / 0 / 0; FR-538 24 / 24; FR-539 Board 24 (18; was 18 at the
    bar, T-026), sold 24; FR-541 24; FR-542 (i) 24 (18); FR-546 21 (13; pinned 20 without the marker).
  - FR-928 (Testland as a computer, idle Valdoria, 8 seeds): wins every Council on turn 40, 0 unsound; mean score 1,199
    to Valdoria's 1,137 in its seat (1,212 to 1,175 without the marker).
  - FR-597 (72 Random games): refused 0, violations 0, idle no-pay 0 (Standard and Large); other groups (no floor,
    T-027): Standard scripted 6, diplomat 5, Large scripted 3, diplomat 3 (without: 6, 3, 4, 6).
  - FR-125: unchanged (its games play the "world" market and two-islands, where no minor trades).
  - **Miss, FR-247 (`v2Trade40.test.ts`, both nations scripted, seeds 1 to 4): "no regiment lost for want of pay" and
    "4 arms in each capital province".** Testland, a person's nation planned by the frozen script (FR-943,
    `BEFORE_TUNING`), loses 6 regiments on seeds 1 and 3 (capital arms 0); Valdoria, the computer, none. Over 72 such
    games (seeds 1 to 72): Testland loses pay in 6 with the marker (seeds 1, 3, 10, 28, 52, 57; 30 regiments) and in 2
    without (26, 29; 12 regiments); Valdoria in none either way. The late bid is not the cause (the same 3 of seeds 1 to
    24 with it off). Cause (seed 1): a spending turn (three developments and an overture, turns 24 and 25: $7,095 ->
    $1,776) leaves Testland below `cashReserve`; from turn 26 it places no bid and makes no goods, turns its own timber,
    coal and iron into lumber + steel and expands a building every turn (FR-128's pairs), while its army's $175 a turn
    drains the rest ($96 on turn 35; 4, 1 and 1 regiments disbanded on turns 36 to 38). The planner has no crunch sales
    for a person's nation (T-024); living markets only change which games reach that state.
  - The other FR-247 bounds hold with the marker: consulates by turn 5, deals with minors, no price at a bound at turn
    40, Valdoria's treasury never below 0, no order refused, no invariant broken.
- **For Nathan:** (a) count FR-247's no-pay bound for the computer's nation only, as FR-945 and FR-995 count FR-929
  (T-024: the frozen policy's own disbands are its policy's); (b) cure the frozen policy's economy (FR-940's crunch
  sales for a person's nation planned by the script), which moves every FR-545 and FR-995 measure; (c) keep the switch
  off (today). The bar is not lowered here.
- **Pins that move when the switch flips** (exact records, not floors; from the full run with the app and the harness
  flipped): the D1 level records (`difficultyLevels`: Normal's wins [1, 2, 5, 6, 8, 9, 10, 12, 15, 17, 20, 21, 22] ->
  [1, 3, 4, 5, 6, 8, 9, 13, 15, 16, 20, 21, 23], mean computer score 1,106 -> 1,107; Easy 20 -> 19 wins, mean 1,069 ->
  1,183; Hard [2, 3, 6, 10, 11, 22] -> [4, 8, 14, 16, 17, 20, 22], mean 916 -> 924, and against the idle human seeds 1,
  5 and 6 never go to war (the Council is won first, seed 1 on turn 20); every idle record; Testland's records, means
  1,212 / 1,175 -> 1,199 / 1,137), FR-546's recorded 20 -> 21, the Random map records (`randomMaps`, all 72), FR-481's
  stories (`harness.test.ts`: the store-built game builds its start without the marker, so it must add it; the
  scripted human's game, first province taken on turn 18 -> 22; idle seed 1's war on Testland turn 31 -> 30 and its
  workers at turn 40, expert 5 -> 6, trained 2 -> 1; the trader human's wartime bids refused 0 -> 3, `sellers-barred`,
  the sim policy's own), FR-247's baseline, the app's Hard start 42 -> 47 points (`computerSettings.test.ts`) and
  every save pin built through the store's New game (`gameStore`, `computerNations`, `persistence`,
  `randomMapReplay`).
- **Long-run price balance (review; no code change, a balance item):** the pressure is measured against the 1815 size,
  so at full growth (factor 2) raw materials balance only at P = 0.5 P0 (the price floor) and goods at P = 2 P0. A
  grown minor pushes raw prices to the floor and goods up whatever the Great Powers trade (in 40 turns Great Power
  buying offset it, timber 88 to 110); likely source of the grants shift. Options when the switch is tuned: measure the
  pressure against the grown size, or move the clamp (gaps C6).
- **Also measured:** with the marker on and no level's living start, the peaceful diplomat wins Easy 23 of 24, Hard 8
  (12 points): living markets carry its trade and its grants; Normal's living start has a cliff (3 points 17 wins, 4
  points 7), so Normal keeps none. Hard's 17 points: 15 -> 9, 16 to 18 -> 7, 19 -> 3, 20 -> 0. Not measured: D5's and
  D7's markers together; the wall-clock limits (`npm run test:perf`) with the marker.

### T-030 The research rules switch: measured with the marker on, not ready to flip (2026-12-08, roadmap D5, FR-997 to FR-1004)

- **Built behind the marker (`GameState.researchGates`):** gates on every level (FR-997), no hill and mountain rail gifts
  for anyone (FR-998), Demo free to develop (FR-999), the computer's buyer by value (FR-1000) with per-level knobs
  (FR-1001), Hard's research start (FR-1004). The app's New game and the sim harness leave the marker off (FR-1003)
  while two floors miss with it on: FR-528 (T-029) and FR-597's idle no-pay row on Large Random maps (below; 1
  regiment since review round 1, was 5). To flip,
  pass `researchGates: true` in `store/gameSlice.ts` (both `newGame` calls), make it the harness default
  (`tests/engine/sim/harness.ts`), play FR-125's games with it (`tests/engine/scriptedGame.ts`) and re-record the pins
  below.
- **Measured with the marker on** (the app's land, edition 5, level start; 24 diplomat seeds per level; M13's 24 idle,
  12 aggressor, 24 trader, 24 follower seeds; the knobs as committed; review round 1, 2026-12-09, with a purchase that
  keeps the army's pay for the turns left; the first commit's numbers in brackets):
  - Diplomat wins (FR-995 bands): Easy 21 [19] (18 to 22; owner about 20), Normal 11 [13] (10 to 14; about 12), Hard 3
    [6] (3 to 7, at its floor; about 5); Easy > Normal > Hard; FR-929's unsound events 0, 0, 0; FR-993 (Normal, idle
    human: war and the Council on turn 40 in 8 of 8, 0 unsound) holds; FR-994 (`m14Acceptance`, Normal) passes.
    Without the marker: 20, 13, 6.
  - M13 (bar): FR-484 12 / 12 / 12 of 12; FR-485 24 (20); FR-486 20 [16] (16); FR-487 war 24 (22), capital 24 (22);
    FR-488 20 [21] (18); FR-489 24 / 24 / 24; FR-493 24 (18); FR-497 0 / 0 / 0; FR-538 24 / 24; FR-539 Board 18 [19]
    (18, at the bar), sold 24; FR-541 24; FR-542 (i) 22 (18); FR-546 23 [19] (13; pinned 20 without the marker).
  - FR-928 (Testland as a computer, idle Valdoria, 8 seeds): wins every Council on turn 40, sound; mean score 1,060
    [1,075] to Valdoria's 1,038 in its seat (1,212 to 1,175 without the marker).
  - FR-125 / FR-528: unchanged, lowest 1.23 (T-029): two-islands has no armies, so the pay check never applies.
  - The soundness test (`scriptedTechnology.test.ts`, FR-1000 FR-497): idle games seeds 1 to 4, no order of the
    computer refused, no invariant broken, its treasury never below 0; inventions bought 3, 2, 1, 3 [4, 4, 3, 4], so
    its bar is at least 1 a game and 8 in all (was 3 a game).
  - **Miss, FR-597 idle no-pay (0): 1 [5].** Large Random idle seed 1 loses 1 regiment on turn 19; seeds 2 and 5 [2 and
    3 regiments] now 0; none on Standard; refused orders and violations 0 in all 72 games. Other groups (no floor,
    T-027): Large scripted 9 (seed 1: 4, the human's on turns 19 to 21; seed 2: 5, the human's on turn 30), the rest 0.
    Cause of the first commit's miss (corrected): not too little kept by the purchase: Normal's `cashKept` $1,000
    applied (seed 2 held $2,977 after Square-Set Timbering). The economy then spends down to its own floor (two
    turns' pay, `spendsTheUpkeep`) while the gated nation's income is near zero, and Normal sells nothing in a crunch
    before its last 16 turns (`cashCrunch`, FR-987); the $1,500 price only got it there sooner. Fix (committed):
    `planTechnology` never buys into `cashCrunch`'s test (treasury after the price below upkeep x (turns left + 1)),
    whatever the level's `crunchSales`. What is left: seed 1 now buys nothing before turn 27 (the check refuses
    Square-Set Timbering on turn 5, $4,269 - $1,500 < $3,600) and its economy alone runs the treasury down (turn 9
    training and a construction, $3,721 -> $371; $70 on turn 19 with $100 a turn of upkeep); with the purchase it had
    the mines' income and never went below $211. No purchase rule clears both seed 1 and seed 2 (each made the same
    turn-5 purchase). **Next:** the economy's own spending on a gated, low-income start (training, construction,
    expansions down to two turns' pay) should keep the army's pay to the end, as `cashCrunch` does; measured on the
    Large idle seeds, and on unmarked games, since the economy plays both.
  - FR-1000 (b)'s rail value counts the depot site's whole gain (Compound Steam Engine on continent seed 1: 17-4's 10
    units), not its gain over the best site open without the invention (17-5's 8): it overvalues a rail invention when
    an almost-as-good site is open already. Not changed (a tuning item); measured: Compound Steam Engine bought in 1 to
    3 of 24 diplomat games.
  - The wall-clock limits with the marker (harness default forced on for the run, then reverted): `npm run
    test:perf` 4 files, 4 tests passed; FR-481 idle seed 1 0.8 s, `computerOrders` p95 34.1 ms, max 35.8 ms; FR-497
    p95 19.4 ms, max 35.2 ms over 3,180 turns of 84 games (100 ms required); FR-849 p95 345 ms (builds its own
    unmarked game); FR-570 new turn 27 to 28 ms.
  - Pins that move when the switch flips (exact records, not floors): the D1 level records (`difficultyLevels`: idle
    scores lower, e.g. Normal seed 1 1,120 -> 1,039; Testland seed 1 1,166 -> 1,045), FR-546's recorded 20 -> 23, the
    Random map records (`randomMaps`: scores, town deliveries, submitted orders, the no-pay total 19 -> 10), FR-125's
    recorded scores, and every save pin built through the store's New game.
- **How the buyer was chosen** (Normal, 24 diplomat seeds): saving for the invention (training and bids keep its
  price) 16 wins for the diplomat; saving and the grants kept 24; neither 13. Without the first embassy kept from a
  purchase, M13's FR-542 (i) fell to 1 of 24, FR-546 to 4 and FR-486 to 7; with it but without the campaign's recruit
  kept, FR-487 (war) fell to 16, FR-488 to 7, FR-486 to 15 and FR-489 (peace) to 23. Easy with Normal's buyer 22, with
  8 turns and no $1,000 kept 19. Hard's research start, over the buyer's iterations: 12 points 0 to 2, 10 points 2 to
  3, 9 points 3 to 8, 8 points 6 to 7; with the committed buyer 8 points 6, 9 points and $1,000 6.

### T-029 FR-528: the scripted player's margin under the research rules (2026-12-08, roadmap D5, FR-125, FR-528)

- **What:** FR-528 asks FR-125's margin (nation 2 at least 1.5 times the frozen M4 player at turns 15, 25 and 40,
  two-islands, seeds 1 to 4) with the gates on both players. On the app's land (edition 5) with FR-1000's buyer on
  Normal it misses at turns 15 and 25 on every seed: scripted / M4 (ratio)
  - seed 1: 647/468 (1.38), 820/626 (1.31), 1263/794 (1.59)
  - seed 2: 643/466 (1.38), 772/626 (1.23), 1239/795 (1.56)
  - seed 3: 648/472 (1.37), 823/638 (1.29), 1233/801 (1.54)
  - seed 4: 647/458 (1.41), 784/611 (1.28), 1174/776 (1.51)
  Without the marker (pinned): 702/446 (1.57), 932/573, 1454/758; 691/445 (1.55), 928/586, 1391/761; 703/452, 938/577,
  1390/754; 702/436, 949/539, 1478/713.
- **Cause:** both sides. The gates take away levels the score counts (grain L2 waits for Steel and Iron Plows, cotton,
  wool and livestock L1 for Cotton Gin and Feed Grasses), and an invention's price leaves the treasury without adding a
  point (FR-067: cash, capacity and levels only). The frozen M4 player, which never buys, banks the cash it can no longer
  spend on levels and scores more than before (turn 15 446 -> 468, turn 25 573 -> 626, turn 40 758 -> 794; it ends with
  about $28,000 instead of $800).
- **Review round 1 (2026-12-09):** a purchase now keeps the army's pay for the turns left (T-030); on two-islands there
  is no army, so the numbers above are re-measured unchanged (lowest 1.23, seed 2 turn 25).
- **Bound:** no buyer knob reaches the bar at turn 15. Probe (FR-125's games, Normal's `technology` patched): buys
  nothing (`paybackTurns` 0) 1.36 to 1.40 at turn 15, 1.27 to 1.42 at turn 25; 6 turns lowest 1.23; 20 turns lowest
  1.27; saving for it lowest 1.19.
- **For Nathan:** FR-528 says the gates park when it fails. Options: (a) keep the switch off (today); (b) count owned
  inventions in the score at their price (FR-067 is the project's own formula, Q11), so research is not a pure loss on
  the scoreboard; (c) restate FR-528 for the research rules (a margin or checkpoint the gated game can show), as FR-545
  was restated per level. Each is the owner's call; the bar is not lowered here.

### T-028 Normal attacks an idle human later than Easy (2026-12-08, tuning 2, FR-926, FR-995)

- **What:** FR-926's idle ordering (Easy's first war on the idle human later on average than Normal's) does not hold on
  the app's game: Normal's mean first war is turn 32.75 (31, 32, 30, 36, 30, 40, 30, 33), Easy's 32.25. FR-990 holds
  Normal's war on a Great Power to turn 30 on purpose (an idle human never makes peace, so an earlier war costs 10 more
  turns of upkeep reserve: FR-486 and FR-546 fell). Tuning 1 measured the same miss (Normal 34.6, Easy 32.3).
- **Also seen:** idle Normal seed 6 declares on Testland on turn 40 and takes nothing (FR-990 plus a late recruit).
- **Next:** if the owner wants the ordering, give Easy a later declaration turn (`war.greatPowerDeclareFromTurn` 34,
  say) and re-measure Easy's 20 of 24; not tried.

### T-027 Random maps: unpaid disbands outside the idle games (2026-12-08, tuning 2, FR-597)

- **Measured** (FR-597's 72 games on edition 5 with Normal's tuned row, `tests/engine/sim/randomMaps.test.ts`): 0
  refused orders, 0 invariant violations, 0 idle no-pay (was 6 in 2 games on edition 5 before tuning 2); 19 no-pay
  disbands in the scripted and diplomat games (were 51 on edition 1), most of them the human policy's (a person's nation
  planned by the script, T-024); large scripted seed 9 has 4 of the computer's. Large scripted seeds 6 and 8 end on
  turn 30 (a Council won early), as no game did before. Per group (no-pay / peaceful diplomat wins / human wins):
  standard idle 0/0/3 -> 0/0/0, standard scripted 10/0/4 -> 6/0/5, standard diplomat 10/5/5 -> 3/1/1, large idle
  0/0/0 -> 0/0/0, large scripted 16/0/7 -> 4/0/5, large diplomat 15/3/3 -> 6/2/2.
- **Kept for a campaign ahead:** `keptForCampaignAhead` keeps a worker for any Great Power not yet fought, bordering or
  not (measured harmless, FR-597).
- **Not changed:** FR-597 has no floor outside the idle games. The Random diplomat wins fewer games on Normal now (3 of
  24, was 8), measured, not tuned: FR-995's bands are the continent's.

### T-026 Two M13 floors at their bar with Normal's tuned row (2026-12-08, tuning 2, FR-993)

- **What:** on the app's game FR-487 (war on a minor by turn 25) measures 22 of 24 against a bar of 22, and FR-539
  (Board: Valdoria's steel bid shown on at least 9 of turns 3 to 20) 18 of 24 against 18; no margin, as FR-545 had
  before (T-013). FR-487's two misses declare after turn 25 (first wars: min 20, median 21, max 32); FR-539 was
  already 18 on edition 5 before tuning 2.
- **Next:** the next change that costs one of them fails `m13Acceptance.test.ts`; fix it at its cause (the minor war's
  start or the standing steel bid), never by lowering the bar.
- **Two more near-bar margins** (same note: fix at the cause, never lower the bar): FR-486 labour is 17 against a bar
  of 16 (the pressure is `keepRecruits`, FR-986: a kept recruit is a worker not trained, and 2 or 3 kept gave 3 to 9);
  FR-274's acceptance lowest treasury is $51 on seed 1 against a bar of never below 0 (was $305 or more), from the
  $2,000 floor (FR-993) plus FR-989.

### T-025 Tuning 2: Normal on the app's game (2026-12-08, FR-985 to FR-996) — DONE

- **Measured** (edition 5, `levelStart`; 24 diplomat, 24 idle, 12 aggressor, 24 trader, 24 follower seeds;
  `tests/engine/sim/difficultyLevels.test.ts`, `m13Acceptance.test.ts`, `m14Acceptance.test.ts`):

  | Row (bar) | Normal untuned (`BEFORE_TUNING`) | Normal tuned |
  |---|---|---|
  | diplomat wins (owner about 12; FR-995 10 to 14) | 16 | 13 |
  | FR-484 (i)/(ii)/(iii) (12, 6, 6 of 12) | 12/12/12 | 12/12/12 |
  | FR-485 workers (20) | 21 | 22 |
  | FR-486 labour (16) | 19 | 17 |
  | FR-487 war (22) / capital (22) | **17** / 22 | 22 / 23 |
  | FR-488 (18) | **12** | 19 |
  | FR-489 capital / loses / peace (24) | 24/24/24 | 24/24/24 |
  | FR-497 idle no-pay (0) | **2** (seed 7) | 0 |
  | FR-539 Board (18) / sold (18) | 18 / 24 | 18 / 24 |
  | FR-542 (i) (18) | 24 | 22 |
  | FR-546 (13) | 20 | 20 |
  | FR-929 Normal unsound, computer (0) | **2** | 0 |
  | FR-597 Random idle no-pay (0) | **6** in 2 games | 0 |

- **Knobs** (FR-993): `war.minorStrengthFactor` 1.5 (FR-989), `war.greatPowerDeclareFromTurn` 30 (FR-990),
  `war.campaignFirstFromTurn` 18 (FR-985), `war.keepRecruits` 1 (FR-986), `war.keepNeededOnly` (FR-991),
  `war.campaignSaving` (FR-988), `garrison.treasuryFloor` $2,000 and `garrison.endgameCrunchTurns` 16 (FR-987). Its
  diplomacy and start rows stay `BEFORE_TUNING`'s, so old saves replay unchanged (FR-996).
- **Measured and not built:** the campaign before the embassy from turn 10 to 16 (`campaignFirstFromTurn`): FR-486
  labour 4 to 14 of 24 and the computer won the turn-30 meeting against the idle human; full crunch sales (Easy's and
  Hard's FR-940) on Normal: diplomat 23 to 24 of 24 (the sales lower the computer's score and with it its Council
  standing); `keepRecruits` 2 or 3: FR-486 labour 3 to 9; T-023's tuning 1 candidate (contest, push, start points):
  not needed. Probes: `tests/probe/tune2.test.ts`, `tests/probe/trace.test.ts` (not committed).
- **Pins moved:** every engine baseline (FR-992), old -> new in `docs/journal/task-tuning-2.md`.

### T-024 The frozen diplomat loses regiments for want of pay on the app's land (2026-12-07, tuning 1, FR-945)

- **Tuning 2 (2026-12-08):** still open; the Random maps show the same (T-027).

- **What:** on edition 5 the FR-545 diplomat (a person's nation planned by the script, FR-943) has no-pay disbands in
  about 2 to 4 of its 24 games on every level (Normal before tuning: seeds 8 and 23, turns 34 to 38; Easy: 7, 8, 21,
  23). It is the frozen policy's economy, not the computer's: on the app's game FR-929 counts the computer's own since
  tuning 1 (the original land and B-A08 keep D1's count of every nation).
- **Not changed:** the frozen policy is the yardstick (FR-509). FR-940's crunch sales would cure it but would move every
  FR-545 measure; left for the owner.

### T-023 Normal is left untuned: its target of 12 conflicts with the original-land floors (2026-12-07, tuning 1) — DONE 2026-12-08 (tuning 2, T-025)

- **Resolved:** the owner moved the baselines to the app's game (2026-12-07, "Clear steps"; FR-992) and Normal is tuned
  there (FR-993): the diplomat wins 13 of 24 (was 16) with every floor held (T-025's table).

- **Owner target:** the diplomat wins about 12 of 24 on Normal. Measured on the app's game: 16 (unchanged by tuning 1).
- **The candidate, measured and not built** (edition 5, `levelStart`, 24 diplomat + 24 idle seeds; probe
  `tests/probe/tuning.test.ts`, not committed): FR-940's crunch sales, FR-941/942 (rivalLead 15, outbid 3, embassies 3,
  fromPoints 25, finalTurns 14, finalGrant $10,000), floor $2,000:

  | Normal start relations | diplomat wins | FR-484 (i) recruits (bar 12/12) | FR-487 war (22) | FR-488 (18) | FR-489 cap/peace (24) | FR-546 |
  |---|---|---|---|---|---|---|
  | 0 | 20 | 12 | 21 | 21 | 24/24 | 24 |
  | +1 | 18 | 12 | 20 | 20 | 24/24 | 24 |
  | +2 | 17 | 8 | 20 | 20 | 23/23 | 23 |
  | +3 | 14 | 1 | 20 | 20 | 23/23 | 23 |
  | +4 | 19 | - | 20 | 20 | 20/20 | 20 |

  Start cash (+$1,000 to $3,000) made the computer win the turn-30 meeting against the idle human (FR-485/486/489 then
  read a game that ended at turn 30). Chaotic: one seed's Council turns on a point or a few dollars.
- **Why not built:** on the original land (the engine baselines, FR-934) the same Normal row moved floors down: FR-487
  (war) 22 -> 19 of 24 (the crunch alone: 16), FR-489 (peace) 24 -> 23 (seed 11: a province taken on turn 40, the last
  turn, so no peace turn follows), FR-274's acceptance (seeds 1 to 4), and every exact pin (FR-260 digests, FR-215
  upkeep, FR-247, FR-597's 72 records, the FR-481 seed-1 stories). +3 relation points also left the aggressor games'
  computer without armaments to recruit in turns 6 to 15 (FR-484 (i) 12 -> 1 of 12): a few dollars less from minor trade
  and no armament made between threats (`armsWanted` is false between two of the aggressor's wars).
- **Next:** with the owner: move the baselines to edition 5 (FR-934) and build the row above (start +1, 18 of 24), or
  fix the armaments plan first (keep making armaments a few turns after a war on it ends) and take +3 (14 of 24).

### T-022 Tuning 1: Easy and Hard on the app's game (2026-12-07, FR-940 to FR-945) — DONE for Easy and Hard

- **Measured** (edition 5, `levelStart`, FR-545's 24 diplomat seeds; `tests/engine/sim/difficultyLevels.test.ts`):

  | Level | diplomat wins before | after | owner | unsound (computer) before | after |
  |---|---|---|---|---|---|
  | Easy | 24 | 20 | about 20 | 2 (diplomat games 2, 4, Valdoria no-pay) | 0 |
  | Normal | 16 | 16 (untuned, T-023) | about 12 | 2 (idle seed 7, turns 39 and 40) | 2 |
  | Hard | 16 | 7, then 6 (review fixes FR-946 to FR-948) | about 5 | 4 | 0 |

- **Knobs:** Easy: `garrison.crunchSales` (FR-940). Hard: crunch sales, floor $2,500 -> $2,000, FR-941/942's contest
  and push (rivalLead 15, outbid 3, embassies 3, fromPoints 40 -> 25, finalTurns 14, finalGrant $10,000), and FR-944's
  start of 12 more relation points with every minor. Hard 12 points: 7 wins; 10 points + $3,000: 1; 10 + $1,500: 0.
  Against the idle human Hard wins 5 of 8 Councils at the turn-30 meeting (no floor binds Hard there).
- **Review fixes** (2026-12-07, Hard only; diplomat wins, seeds): the push's grants leave the army's pay to the last
  turn (FR-947): 7 -> 7 (mean score 914 -> 916, idle games unchanged); for the last meeting a minor already
  led by `outbid` comes last (FR-948): 7 -> 6 (seed 12 lost, score 916). Measured and not built: the same order before
  an earlier meeting too (the review's sort key everywhere): 7 (seed 7 won, 12 lost; score 897; a lead below 50 points
  is no vote there, FR-293); training kept from the push's embassy (`pushSaving` in `trainingCash`): 6 -> 8 (seeds 12,
  17), so FR-947 states it as not kept from training. With that training rule the key everywhere gave 11, and with a
  50-point floor in the shortfall too 11 (`outbid` 6: 9, 10: 11).
- **Tried, no effect on the diplomat's wins:** war knobs (attackRatio 1.25 or 1.1, greatPowerFromTurn 14,
  greatPowerPeaceTurns 4); a longer push (finalTurns 9 to 18: the push only binds after the turn-30 meeting, where
  the upkeep reserve of a war on the human blocks its embassy).
- **Why the diplomat wins:** most games end 6-6 at the last meeting (Valdoria's 4 provinces and Arvelia's colony, one
  minor; Testland 4 and two minors) and go to the higher standing, Testland's by about 50 to 60 points (FR-291).
- **Not used:** T-004, T-007, T-008/T-014, T-009, T-012, T-016 (none binds on the two-power continent's Council).

### T-021 The protected floors miss on the app's land (2026-12-07, roadmap D6, FR-934) — DONE 2026-12-08 (tuning 2, FR-992, FR-993)

- **Resolved:** with Normal's tuned row every floor of the table below holds on edition 5 and the baselines moved there
  (FR-992): FR-125 lowest 1.55, FR-545 13 of 24 (restated as 10 to 14, FR-994), FR-486 17, FR-487 (war) 22, (capital)
  23, FR-488 19, FR-489 24, FR-497 0, FR-539 18, FR-546 20, FR-929 0 / 0 / 0, FR-928 0, FR-597 Random idle no-pay 0.
  FR-487 (war) and FR-539 sit at their bar (T-026).

- **Tuning 1 (2026-12-07):** Easy and Hard are sound on edition 5 (T-022). Normal is unchanged (T-023), so this item's
  edition 5 column stands for it; with T-023's candidate row it would read FR-487 (war) 20 or 21, FR-488 20 or 21,
  FR-486 20, FR-489 24, FR-546 24, FR-929 0, while the original land lost FR-487 (war) and FR-489 (peace).

- **What:** the engine baselines (FR-125, FR-545, the M13 table, D1's levels, the FR-260/FR-464 pins) all run on the
  original land (edition 1); the app has started on editions 2 to 5 since FR-585. Measured in D6 by setting `newGame`'s
  default edition for one run of `npx vitest run tests/engine/scriptedScore.test.ts tests/engine/scriptedRail.test.ts
  tests/engine/sim/ tests/engine/continentScore.test.ts tests/engine/twoIslandsGolden.test.ts tests/engine/v2Trade40.test.ts`
  (the Random rows of FR-597 change their exact pins with the default; only their soundness rows are counted). Edition 5
  was measured twice: first with the Random seats turned to Town after the resources, then (the review fix, FR-932) with
  them chosen before the resources; the fixed worlds' numbers are the same in both runs:

  | Floor | bar | edition 1 (baselines) | edition 4 (app before D6) | edition 5 (app since D6) |
  |---|---|---|---|---|
  | FR-125 lowest ratio (t15, seeds 1-4) | 1.5 | 1.53 | 1.53 | 1.55 |
  | FR-545 diplomat Council wins | 14/24 | 17 | 19 | 16 |
  | FR-486 Valdoria labour >= 24 at t40 | 16/24 | ok | 13 | 19 |
  | FR-487 (war) on a minor by t25 | 22/24 | ok | 19 | 17 |
  | FR-487 (capital) | 22/24 | ok | 23 | 22 |
  | FR-488 war on Testland by t32 | 18/24 | ok | 16 | 12 |
  | FR-489 capital kept / loses at most 1 / peace | 24/24 | ok | 24 | 24 |
  | FR-497 no-pay disbands (idle) | 0 | 0 | 7 | 2 |
  | FR-539 (Board) | 18/24 | ok | 15 | 18 |
  | FR-546 voluntary minor vote | 13/24 | ok | 11 | 20 |
  | FR-929 unsound games (Easy / Normal / Hard) | 0 | 0 | Easy 1 (others not recorded) | 3 / 4 / 4 |
  | FR-928 unsound games (Testland as a computer) | 0 | 0 | 3 | 2 |
  | FR-597 Random idle no-pay disbands (24 idle games) | 0 | 0 | 0 | 0 first, **6 in 2 games** after the fix |

  FR-597 on Random (72 games, both sizes, three policies): no refused order and no invariant broken on any edition;
  no-pay disbands in all games 47 (edition 4), 55 (edition 5, seats after the resources), 33 (edition 5, seats first),
  but two of them now in idle games (Large seeds 2 and 8, 3 each), which FR-597 forbids.

- **Kept:** the floors were not lowered and the baselines were not moved to edition 5 (the owner's rule for D6: a floor
  that would drop is reported, not lowered). Exact pins on edition 5 were therefore not re-recorded.
- **Why it moves:** Valdoria's island on editions 3 to 5 has mountains, bare hills and longer rivers (and on 5 the town
  seats lose their grain and timber and new land replaces range, forest and a plantation); its war timing (FR-487,
  FR-488) and its upkeep cash (FR-497) follow. Edition 5 is better than 4 on FR-486, FR-497, FR-539, FR-546 and worse on
  FR-487 and FR-488.
- **A seat's lost resource can lower a town's support tier** (FR-932): a town's tier for a chain is capped by its
  province's known tiles (`townsOf`, 2 tiles a tier). The continent's North-East seat (7-3) held timber, so on edition 5
  that province has 7 timber, not 8, and its wood tier falls from 4 to 3 (`tests/engine/fullTerrain.test.ts`). The review
  counted about 15 of 204 Random provinces losing a tier with the seats taken after the resources. With the seats chosen
  first (the fix) a Great Power has 20 resource sites, not 23, so the tiers are lower in sum, not province by province:
  seeds 1 to 51 Standard, 408 Great Power provinces, tile-limited tier sums textile/wood/metal 63/84/10 on edition 4 and
  62/68/8 on edition 5 (a one-off probe, not pinned). A tuning item: the computer's town plans and the human's towns grow
  slower on the app's land.
- **For the tuning phase:** tune the computer on edition 5 until every row holds, then move the baselines to it
  (FR-934); first candidates: the minor war start (`war.fromTurn`) and the Great Power war turn on this land, and the
  garrison's treasury floor against the no-pay disbands.

### T-020 Difficulty levels: Easy and Hard are untuned first cuts (2026-12-07, roadmap D1, FR-918 to FR-929) — DONE 2026-12-07 for Easy and Hard (tuning 1, T-022); Normal in T-023 (DONE 2026-12-08, tuning 2)

- **Built:** one table of the computer's settings, `COMPUTER_SETTINGS` in `src/app/engine/ai/computerSettings.ts`, a row
  per level, read by every computer system through `computerSettings(state)` (the saved game's `difficulty`; Normal for
  an old save). Normal is the computer before D1 number for number (no pin, digest or sim floor moved). New game offers
  Easy, Normal, Hard and Demo (FR-924); Introductory plays Easy's row, Nigh on Impossible Hard's, Demo Normal's.
- **The rows (Easy / Normal / Hard; only these differ):** war.fromTurn 12 / 10 / 10; war.attackRatio 1.75 / 1.5 / 1.5;
  war.greatPowerFromTurn 25 / 20 / 16; war.greatPowerPeaceTurns 12 / 10 / 8; garrison.treasuryFloor 2750 / 2500 / 2500;
  navy.defensiveFrigates 1 / 1 / 2; diplomacy.allianceLevel 5 / 6 / 7 (shown "level 6 / 7 / 8");
  diplomacy.peaceAfterTurns 4 / 6 / 8; diplomacy.offerAgainTurns 4 / 6 / 8. The same on every level: war.strengthFactor 2
  (at least 2 keeps FR-495's border warning ahead of a war on a Great Power, FR-538), minorWarUpkeepTurns 4, capitalArms
  4, the garrison's armaments 2 / upkeep 2 / disrupted 6 / endgame 8, influence ($1,000 grants on 4 turns, 40 to 49
  points, embassy from 25), trade (2 pairs, standing steel 1 from turn 7), minDepotGain 2, migrantIdleCapacity 4.
- **Measured** (`npx vitest run tests/engine/sim/difficultyLevels.test.ts`; continent; the human's policy planned on a
  Normal view so only the computer changes): the frozen diplomat (FR-509) on FR-545's 24 seeds wins **24 on Easy, 17 on
  Normal, 15 on Hard** (Hard loses seeds 7 and 24); the computer's mean score against it 1058 / 1053 / 1040. Against an
  idle human, seeds 1 to 8: the computer's first war on the human, Easy 36, 31, 36, 31, 32, 31, 31, 32 (mean 32.5),
  Normal 34, 31, 32, 30, 30, 31, 29, 27 (mean 30.5), Hard the same games as Normal, game for game; one province taken
  from the human in every idle game; the computer wins every idle game's Council on turn 40 at every level. No computer
  order refused, no invariant violation, no regiment lost for want of pay at any level (FR-929).
- **Hard is only a little harder, and not against a passive human.** The first cut's Hard (campaign from turn 8, a
  $2,000 recruit floor, 5 grant turns) was weaker, not stronger: on idle seeds 2 and 4 it never declared on the human.
  Measured one knob at a time (D1 probe, not kept), an earlier campaign (turn 8 or 9), a lower floor ($2,000 or $2,250)
  and 5 grant turns each weakened Hard or broke a soundness check (5 grant turns: 16 of 24 diplomat wins, 15 without),
  so they stay at Normal's. A war.strengthFactor of 2.5 on Easy made it recruit more (a bigger army), not less, so the
  factor stays 2 everywhere. A separate strength factor for wars on minors (tried) changed nothing measured and was
  dropped.
- **B-A08, Testland as a computer player** (FR-928; FR-811 seat swap: the human plays Valdoria, idle, seeds 1 to 8, Normal):
  no order refused, no invariant violation, no regiment lost for want of pay; Testland's first war on the human 38, 31,
  32, 30, 30, 33, 29, 27; one province taken in each; its scores 1193, 1165, 1177, 1127, 1173, 1304, 1225, 1214 (**mean
  1197**) against **Valdoria's 1132** in the same seat (1171, 1100, 1134, 1136, 1110, 1112, 1157, 1135); it wins every
  Council on turn 40, as Valdoria does. So the computer plays Testland's seat soundly and scores a little more there than in
  Valdoria's; nothing to tune for B-A08.
- **For the tuning phase (D2 to D7):** the original's levels change the computer's start (cash, warehouse,
  relations, an army on Nigh on Impossible; rules 01, rules 10), not its play: a start-advantage knob family is the
  faithful lever and is not in the table yet; give Introductory and Nigh on Impossible their own rows; a Hard that presses a
  passive human (the computer turns on a Great Power only when no bordering minor is left to take, FR-274, FR-488;
  in the idle games Hard's turn 16 changed nothing, the games are Normal's); the protected floors (FR-125,
  FR-545) hold on Normal only, so decide with the owner whether Easy and Hard get floors of their own. Every row change moves its FR-927 pin on purpose.
- Review 2026-12-07: Hard still scores x1.5 and Easy x0.75 (`DIFFICULTY_MULTIPLIER`, definisions/scoreSheet.ts) while their computers are untuned first cuts; owner card Q-15 on the roadmap asks whether to score them x1 until D2 to D7. The recruit check's `treasuryFloor` in `wantedRegiment` (scriptedArmy.ts) is covered per level only by the Easy sim pin; add a unit case when D4 tunes the army.

### T-019 Hills and mountains apart: the computer keeps the hill and mountain rail gifts (2026-12-04, FR-690 to FR-692) — ENDED 2026-12-08 for a game begun under the research rules (D5, FR-998); live when FR-1003's switch flips (T-029, T-030)
- **Built (land edition 3, the app's start):** a three-mountain range and two bare hills on each Great Power island
  (FR-690), mountains for every second mineral hill of a Random province, and the human starts without Compound Steam
  Engine and Dynamite (FR-691). **The computer keeps both** (Q131's NR-015 gifts): it buys no technology (rules 09; the
  M16b buyer branch is parked), so without them it could never rail to its coal and iron. This is an asymmetry in the
  computer's favour; the original makes every power research them. For the human the two also gate a mountain mine's
  level 3 and the Saboteurs (Dynamite), as before purchases existed in the original.
- **Protected results:** none moved; they run on editions 1 and 2. The FR-357 Large seed-1 save-size pin now builds an
  edition-2 game explicitly, because on edition 3 the idle human loses that game to a Council at turn 30 (was 40).
- **Probe, idle human 40 turns, edition 2 -> 3** (`createGameStore({ game: newGame({ seed, world, landEdition }) })`):
  continent seeds 1 to 6, the computer's rail tiles 12/12/14/12/11/14 -> 10/12/11/10/10/10, its resource levels
  56/56/55/53/52/54 -> 56/55/46/50/53/55, its treasury 3639/1984/2181/1910/212/4513 -> 5190/4169/288/284/4768/3932; no game
  ended early. Random seeds 1 to 6: the same rail and levels, treasury moved on seeds 2 and 3 only.
- **Rivers (FR-875, land edition 4, 2026-12-05):** same probe, edition 3 -> 4: continent seeds 1 to 6 unchanged in
  every number (the new river tiles hold no rule the computer's plans use there); Random seeds 1 to 6 levels
  38/37/35/36/43/34 -> 38/37/35/38/39/35, rail unchanged, treasury moved on seeds 1, 3, 4, 5, 6 (2863 -> 1223,
  7143 -> 6439, 4230 -> 4099, 5111 -> 4313, 2113 -> 3677). Rivers cost the Iron Railroad Bridge to cross and give river
  ports; the computer keeps that gift too.
- **For the tuning phase:** a technology buyer for the computer, then drop its two gifts so hills and mountains gate
  everyone; or keep the gifts as an easy-level aid.

### T-018 A computer blockade wears down to 1 hull and stays (2026-12-04, roadmap B1, FR-828, FR-673) — DONE 2026-12-09 (D4, FR-1017)

- **Resolved (D4, FR-1017):** below half its hull (`navy.repairBelowHull` 0.5, every level but `BEFORE_TUNING`) a
  deployed squadron comes home to be repaired, and with a war fleet an undamaged squadron at the berth joins the one
  holding the approach (FR-1015). Latent in the protected sims: the computer blockades in 2 of 24 Hard diplomat games (none
  on Easy or Normal) from turns 33 and 34, and the lowest blockading hull before turn 40 is 19 of 35 (19 with the D5 or
  D7 marker on).

Blockade wear (FR-828, inferred: 2 hull a turn per ship, never below 1, rules revision "ports") is not read by the
computer: `blockadeOrder` (`src/app/engine/ai/navalDefence.ts`, FR-673) holds a squadron on the enemy approach for as long
as the war lasts, whatever its hull. FR-672 only checks hulls before sailing. So a long war leaves a 1-hull squadron
blockading, and any relief sortie sinks it at the first hit. Not tuned in B1.
- Measured (headless, continent seed 1, Valdoria scripted at war with an idle Testland, one Frigate at its berth, rng seed 1):
  hull after each End Turn: T2 33 (on Testland's approach), T3 31, … T17 3, T18 1, then 1 from T19 to T26 (still blockading).
- Options for the tuning phase: come home below a hull share (for example a half) to repair (25% a turn, FR-552), or
  relieve it in turns; either moves the FR-674 behaviour. No protected sim floor moved with wear on (computer blockades
  happen only after a human squadron, T-004).

### T-017 The computer with 7 Great Powers and 16 minors: few minors taken, no alliances, the human never wins (2026-12-04, roadmap B2, FR-840 to FR-849) — alliances DONE 2026-12-09 (D3, FR-1024); the minors and the Council open

- **D3 (2026-12-09):** the powers now ally (36 alliances in 6 games, T-038 for the wars they bring). Minors colonised
  are unchanged (24 in 6 games, at most 5 of 16 a game): the campaign takes one bordering minor at a time and only at
  peace with every country (`campaignTarget`), so more wars between Great Powers do not free it; an earlier `war.fromTurn`
  alone would start the first minor sooner but not run two at once. Not tuned: a campaign on a second minor while the
  first war lasts, or a level knob for maps with more than 8 minors, are for the tuning phase.

- What changed: a Large Random map may now hold up to 7 Great Powers (Rosvenia, Aldmere, Kalderon scripted like the
  others) and 16 minors on a 64 x 40 map. The default stays 2 and 4, so no protected row moved. Not tuned.
- Measured (`runGame({ world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16, human, seed })`, 40
  turns, seeds 1 to 3; about 10 to 12 s a game): no error, every game reached turn 40 and ended in a Council election.

  | human, seed | winner | wars (GP vs GP) | provinces taken | minors colonised | alliances | battles |
  |---|---|---|---|---|---|---|
  | idle 1 | Valdoria | 7 (1) | 5 | 4 | 0 | 5 |
  | idle 2 | Estmoor | 5 (1) | 4 | 4 | 0 | 6 |
  | idle 3 | Aldmere | 4 (1) | 4 | 3 | 0 | 4 |
  | scripted 1 | Kalderon | 6 (1, on the human) | 5 | 3 | 0 | 6 |
  | scripted 2 | Aldmere | 3 (0) | 1 | 1 | 0 | 1 |
  | scripted 3 | Estmoor | 2 (1, on turn 40) | 1 | 1 | 0 | 1 |

- Odd behaviour to look at: (1) the computer leaves most of the 16 minors alone: at most 4 colonised and first wars on
  minors only from turn 21 to 33, so 12 or more minors are still independent at turn 40; (2) no Great Power ever proposes
  an alliance (as T-014), so allied defence needs a human; (3) the scripted human, a fair copy of the computer, wins none of
  3 (the other powers' provinces vote for the stronger nominee, FR-292; 30 of 44 votes needed); the
  Council winner was not the top scorer in any of the 6 games (e.g. scripted 3: Estmoor won with 950, the lowest computer
  score); (4) a treasury can run near 0 (Testland scripted seed 1 minimum $1, Estmoor idle seed 1 $21).
- End Turn time (FR-849, seed 7, one worker): mean 243 ms, p95 342 ms, max 366 ms over 30 turns.
- Where to look at the difficulty levels: minor colonisation pace with many minors, alliances, the Council share with 7
  powers (two-thirds of 44), whether 7-power games need a longer turn limit.

### T-016 The computer never uses army stances (2026-12-02, army groups, FR-717) — DONE 2026-12-09 (D4, FR-1019)

- **Resolved (D4, FR-1019):** `fieldRegiments` leaves out a regiment on guard and `capitalKeep` takes guards first (every
  level); on a level with `garrison.guardCapital` (every level but `BEFORE_TUNING`) the capital keep is set to defend as
  the turn's last Order. Its play is unchanged (the keep never marched; a stance changes no battle); the extra Order moved
  the Order pins (FR-260 digests, FR-597 `submitted`, the save sizes).

The computer never sets a regiment to defend, so its play and every protected result are unchanged by FR-717. Latent hazard for the difficulty levels: `fieldRegiments` in `src/app/engine/ai/scriptedWar.ts` does not filter `stance`; if a computer ever drives a nation with guards (a hand-over or a future "computer takes my nation"), one guard in its `moveArmy` list makes the whole order fail validation. Measured: no stance in any computer state today (the only writer is the human's `setStance`). Tuning: filter guards there, and decide whether the computer keeps a home guard.

### T-015 Conquered land now feeds the computer's freight (2026-12-02, FR-688, FR-689)

- **What changed (rules, not tuning):** a held capital collects the land around it and starts the rail search (FR-688); a
  Minor Nation's land taken by force goes back to level 0 (FR-689). Both under the new rules revision "conquest"; old saves
  replay unchanged. The computer conquers minors in many sims, so its freight, cash and later Orders move.
- **What moved:** FR-597 random maps, 32 of 72 rows (one winner flip, large scripted 7 nation-2 -> nation-1; accepted
  computer Orders 37,526 -> 37,717; computer town deliveries 190 -> 189; no rejection, violation, idle unpaid disband or
  starvation); FR-260 Order digests of continent seeds 1, 3, 4 and turn-40 scores [1207,1225,1317,1330] ->
  [1264,1225,1333,1337]; FR-215 upkeep schedules of seeds 1, 3, 4 (noPay still 0); FR-247 trade baseline all 4 seeds;
  FR-481 idle seed 1 workers [0,2,5] -> [0,1,6], labour 24 -> 26, trader blocked bids 1 -> 3; FR-546 earned votes
  16 -> 19 of 24 (floor 13); FR-542 seed 13 Sundmark points 45 -> 44. FR-545 (14 of 24, no margin) and FR-125 did not move.
  Per-row changes are in the comments of `tests/engine/sim/randomMaps.test.ts`, `tests/engine/continentScore.test.ts`,
  `tests/engine/v2Trade40.test.ts`.
- **For the difficulty levels:** the computer's rail plan (`engine/ai/railPlan.ts`) still searches from its own capital
  only, so it never lays rail or depots from a conquered capital to reach the rest of the conquered land; only the ring
  next to the former capital is collected. It also never redevelops conquered land (Farmer, Forester, Miner on level 0).
  The depot-site rule (`gathers` in `engine/orders/queries.ts`) and the plan's `isHub` still count only the own capital,
  so the computer may plan a depot next to a former capital that already collects there.
- Measure: `npx vitest run tests/engine/sim/randomMaps.test.ts tests/engine/continentScore.test.ts tests/engine/sim/m14Acceptance.test.ts`.

### T-014 The computer with 3 or 4 Great Powers: no alliances, few wars between computers, early Councils on Large (2026-12-02, FR-800 to FR-807) — alliances DONE 2026-12-09 (D3, FR-1024, FR-1025)

- **D3 (2026-12-09):** on Normal and Hard the computer offers an alliance against a common threat (FR-1024; a person
  gets a proposal once every `diplomacy.offerAgainTurns` turns, FR-1025). Same 48 games a level as below: Normal
  alliances 0 -> 51, Hard 0 -> 43; wars between Great Powers Normal 58 -> 68, Hard 53 -> 58; the person wins Normal
  3 -> 4, Hard 7 -> 7; unsound unchanged. Table in docs/journal/task-D3.md. Still open: which rival to arm against with
  several, and the Council share with 3 or more powers.

- What changed: the Random map may start with 3 or 4 Great Powers (Corvenia and Estmoor are scripted like Valdoria). The
  default stays 2, so no protected row moved. The scripted player was written for one rival and was not tuned for more.
- Measured (Random map, seeds 1 to 4, 40 turns, `runGame` with `greatPowers`; "early" = a Council elected before turn 40):

  | Powers, size | idle human | scripted human | diplomat human |
  |---|---|---|---|
  | 2 standard | human wins 1/4, no early end | 2/4 | 3/4 |
  | 2 large | 0/4 | 2/4 | 0/4, 2 early ends (turn 30) |
  | 3 standard | 0/4 | 1/4 | 0/4 |
  | 3 large | 0/4 | 2/4 | 1/4 |
  | 4 standard | 0/4 | 1/4 | 0/4 |
  | 4 large | 0/4, 3 early ends (turns 20, 20, 30) | 2/4, 2 early (30, 30) | 0/4, 3 early (30, 30, 30) |

- Wars between Great Powers over the 72 games with 3 or 4: 18, of which 7 between two computers (all 4-power games).
  Defence demands to the human: 0. The scripted player never proposes an alliance (FR-174 answers only), so allied
  defence and separate peace (FR-743) fire in play only when the human allies or a test sets one (FR-804, FR-805).
- The diplomat human wins far less with more powers (3/4 on 2 standard, 0/4 on 3 and 4 standard): the two-thirds rule
  (FR-503) applies from 3 powers, and the extra powers' provinces vote for the stronger nominee.
- Where to look at the difficulty levels: computer alliances (propose to a power at grey or better, against a common
  threat), which rival to watch and arm against when there are several (`scriptedArmy`, `borderThreat`), the Council
  share with 3 or more powers on small maps, and whether the extra powers should start weaker on easy levels.
- Measure with a `runGame({ world: 'random', greatPowers, randomMapSize, human, seed })` loop (tests/engine/sim/harness.ts).

### T-013 The peaceful diplomat wins 14 of 24 Councils, no margin (2026-12-02, end game, FR-545) — DONE 2026-12-08 (tuning 2, FR-994)

- **Resolved:** FR-545 is restated per level (FR-994): on Normal, the sims' level, 10 to 14 of 24 on the app's game;
  measured 13 (9 with a paid grant), so a win either way is inside the band.

- Pull request 62 (M18m, merged 2026-11-29) lowered the FR-545 floor from 15 to 14 of 24 with the owner's approval; measured
  14 (seed 24 lost), so the bar has no margin. The roadmap's last item asked to "finish the end game" after it; the
  diplomat's win rate is computer balance (how hard the scripted Valdoria contests minors and votes), so it is not tuned here.
- Where to look at the difficulty levels: the scripted grants before a Council (FR-490/FR-542), minor relation drift, and the
  FR-546 earned-vote pin (13 of 24). Measure with `npx vitest run tests/engine/sim/m14Acceptance.test.ts` (diplomat row) and
  `tests/engine/sim/m13Acceptance.test.ts`.
- FR-760 (decline an early election, human only) does not move it: the sims never issue the order.

### T-012 The computer ignores Power Plant labour (2026-12-02, Power Plant, FR-685 to FR-687) — DONE 2026-12-09 (D2, FR-1033, FR-1034) but building a plant (T-043)

- **D2 (2026-12-09):** on every level (knob `workforce.powerPlant`, off in `BEFORE_TUNING`) the computer's plan counts
  the plant's labour, 1 per Fuel the standing order burns from the stock (`planLabour` in `engine/ai/economy.ts`: the run,
  the pairs the labour allows, the paper for training), and with a plant in service it burns the Fuel its run is short of
  labour for, up to the plant's capacity (`planPowerPlant`, FR-1034). It does not build one: in 40 turns no computer owns
  Oil Drilling ($25,000), a plant or any Fuel on any level, with or without the research rules (24 diplomat games a
  level, 72 computers each way; T-043). No sim result moved.

The computer's economy plan (`engine/ai/economy.ts`) budgets labour from `labourTotal(industry)`, which leaves out
the labour a Power Plant adds (1 per Fuel burned, gaps A9). The computer never builds or fuels a plant today, so
nothing moves; once it does, its plan will under-count labour by the fuel it burns. No sim measurement moved: the
plant needs Oil Drilling and an explicit order, and the computer issues neither. Fix with the difficulty levels.

### T-011 Oil land, Gold/Gems mountains and new terrain on the Great Power islands (2026-12-01, FR-585) — DONE 2026-12-07 (D6)
- **Done in D6 (land edition 5, FR-930, FR-931; the app's land):** on each Great Power island (island col,row) swamps with
  hidden oil at (3,2) and (10,11), hidden gold in the bare mountain (7,2), a wool pasture at (2,4), scrub at (8,13), dry
  plains at (3,12); gems in Arvelia's mountain 10-4 (was coal). Fixes B-A07 (two-islands had no drilling land).
- **Pins moved (old -> new):** only the app's start digest, `tests/store/randomMapReplay.test.ts` `app`
  a29645a4… -> ed5324a2… (edition 4's kept as `appEdition4`). No sim pin, FR-125, FR-545, FR-260, FR-464 or FR-215 value
  moved: the engine baselines stay on edition 1. Measured on edition 5, three floors miss (FR-487, FR-488, FR-497):
  T-021, FR-934.
- **Built instead (FR-585, FR-684, land edition 2):** rivers on both Great Power islands (island columns 9-10, row 8) and
  on Arvelia (12-4, 12-5); mountains keeping their coal on Arvelia 12-3, Sundmark 12-10, Pellis 11-14; a wool pasture
  at Pellis 12-14. Scrub at Lorran 10-1 held the floors but cut Lorran's timber offers (scrub is not sold abroad),
  which broke a browser purchase; dropped. All protected floors hold on edition 2; the exact FR-247 trade baseline and
  the FR-481 seed-1 trader record move (they only run edition 1).
- **Tried and reverted, one at a time on top of the rivers** (`tests/engine/scriptedScore.test.ts`,
  `scriptedRail.test.ts`, `sim/m13Acceptance.test.ts`, `sim/m14Acceptance.test.ts`):
  - Great Power island tile (island col,row) -> result: swamp with hidden Oil at (3,2): 2 failed; mountains with the
    hidden coal at (5,3): FR-545 13/24 (bar 14), FR-489 peace, FR-546 pin; mountains with the iron at (8,3): 1 failed;
    wool pasture at (7,4): FR-546 pin + 1; scrub at (3,1): 4 failed; dry plains at (3,12): FR-545 12/24, FR-487, FR-546.
  - All six together: FR-125 seed 3 below 1.5, FR-124 dead end at turn 15, FR-487 20/24 (bar 22), FR-489 23/24 (bar 24).
  - Minor land: swamp (no deposit) replacing Lorran's iron 13-1, Pellis's cotton 13-13 or 11-13, or Arvelia's forest
    10-3 / 13-4: FR-497 no-pay disbands (1 to 2) or FR-488/FR-489 red. Wool replacing Sundmark's cotton 12-8: FR-487,
    FR-539. Scrub on both Lorran forests: the FR-247 trade baseline moved more (Lorran sells no timber; rules 02).
- **Why it moves:** any tile the computer can develop or whose minor sells it changes the seeded plans; the sims are
  chaotic, so most changes move a floor on some seed.
- **For the tuning phase:** give the Great Power islands wool, oil and a mountain, then retune; or per-difficulty maps.

### T-010 The computer earns no Generals and few medals (2026-12-01, military task 3, FR-713 to FR-716) — PARTLY DONE 2026-12-09 (D4, FR-1020); the rest in T-033

- **Resolved (D4, FR-1020):** a General the computer holds goes where its campaign fights (the province most of this
  turn's attackers leave from, else the staging province or the campaign front), every level but `BEFORE_TUNING`.
  Still open (T-033): it earns none, so the knob moved no result.
- **Built for every controller:** medals from battles survived (+25% firepower each, initiative within the arm) and a
  General at 20, 75 and 130 ARMS of Force Size, +1 medal to the regiments he commands (`GENERALS`, `MEDALS` in
  `src/app/definisions/combatRules.ts`). No protected result moved (`npm test`: `Tests 4917 passed`).
- **Why nothing moved:** a 60-turn all-computer probe (continent and random, seeds 1 to 3) gave 0 to 4 battles a game,
  a largest Force Size of 4 to 11 ARMS, no General and no medal. The computer never reaches the first threshold.
- **The computer never moves a General** (`moveGeneral`): rules 10 ("never uses Generals to move armies"). A General it
  earns stays in its capital province, which only strengthens its capital's defence.
- **Ideas for the tuning phase:** thresholds per difficulty; let a computer that plans a campaign move its General to the
  attack's staging province; check FR-488/489 captures once the computer's armies grow.

### T-009 Trade between two computer Great Powers never settles (2026-12-01, FR-746 to FR-749) — DONE 2026-12-09 (D2, FR-1031, FR-1032)

- **D2 (2026-12-09):** on every level (knobs `trade.surplusOffers`, `trade.rivalSupply`, off in `BEFORE_TUNING`) a
  computer offers the lumber, steel and raw inputs it holds beyond next turn's use to a Great Power that bid for them
  last turn, last and only into a free hold (FR-1031), and its bids for its mills' raw inputs may take what another Great
  Power offered last turn (FR-1032). Random maps with 3 or 4 Great Powers (seeds 1 to 4, idle, scripted and diplomat
  person, 48 games a level): units sold between two computers Easy 0 -> 81 (35 games), Normal 0 -> 214 (46), Hard
  0 -> 106 (38); mostly steel. No order refused, no computer treasury below 0, no computer starves; the continent bands
  hold (20 / 13 / 5). The computers' total score moves within the sweep's noise (Easy +0.5%, Normal and Hard -1.5%;
  T-042). Details in `docs/journal/task-D2.md`.
- **What happens:** in "partners" the scripted Great Power offers only clothing, furniture and hardware (FR-245 (c)) and
  bids toward the other Great Power only for lumber and steel (FR-493 (a), `src/app/engine/ai/scriptedGreatPowerTrade.ts`).
  Two scripted powers therefore never meet: Task 33 measured 0 of 24 random-map games with any trade between them.
- **Built instead (no computer decision changed):** an offer left unsold stays buyable for one more turn (FR-748), so a
  person's bids and offers meet the computer's more often (trader seed 1: 14 -> 17 units over 40 turns).
- **Ideas for the tuning phase:** let the computer offer lumber or steel it holds beyond its next expansion when the
  other Great Power bid for it last turn; let it bid for a good the other one left unsold when its own mill is idle;
  measure with the random-map sweep (`tests/engine/sim/randomMaps.test.ts`) and the FR-545 and FR-125 bars.

### T-008 The computer and the new diplomacy (2026-12-01, alliances and Join the Empire, FR-740 to FR-745) — DONE 2026-12-09 (D3, FR-1024 to FR-1030) but the ally's war (T-037)

- **D3 (2026-12-09):** on Normal and Hard the computer asks a minor at dark green where it holds an embassy to join
  (FR-1026; on the continent it never holds one there, T-039) and, in a game begun with D3's answers
  (`computerDiplomacy`, FR-1028), accepts an intervention at peace and at least as strong as the aggressor (FR-1027);
  it offers alliances when threatened (FR-1024). Easy keeps all three off. Asking an ally to join its war is T-037.
- **Built for the human only, by default:** the scripted Great Power never requests Join the Empire (FR-740), always
  declines an intervention offer for its pact partners (`acceptsIntervention` in
  `src/app/engine/diplomacy/scriptedAnswers.ts` returns false, FR-742), and never asks an ally to join a war it starts.
  It does defend an ally a Great Power attacks (FR-743, a rule, not a choice), which no two-power world can trigger.
- **Why not more:** each would change what the computer orders in its own wars and spending. FR-545 has no margin, and
  the owner deferred all computer behaviour to the difficulty levels.
- **Measured:** nothing moved: the full `npm test` after the change kept every FR-260 digest, FR-125, FR-545, FR-546 and
  FR-597 record (only 8 expectations of the colony's offers, its vote and the Diplomacy screen were re-recorded).
- **Ideas for the tuning phase:** intervene when its strength is at least the aggressor's and it is at peace; request
  Join the Empire from a minor at dark green with its embassy (FR-490's grants already push minors there before
  meetings); offer alliances when threatened (rules 07 section 7.2: "the AI offers one when it feels threatened").
- **Found in review (PR 83, probes of 16 Join games and 8 intervention games, 40 turns, continent seeds 1 to 4):**
  - *Intervention gains nothing against the computer.* Valdoria declares war on our pact minor (turn 16 in the probe),
    our offer and its first attack both come on turn 17, and combat runs after the diplomacy phase in the same End Turn:
    it takes the capital and the colony passes to it (`minor-colonised` to nation-2, 4 of 4 seeds). Accepting costs a war
    and -40 with Valdoria. The offer's text now warns of this (FR-742). Ideas: the aggressor waits a turn before its first
    attack on a minor with a human pact partner, or the human answers the plea before End Turn of the declaring turn.
  - *Valdoria's campaign ignores colonies.* When the human joins the border minor (minor-1, seeds 1 to 4) Valdoria
    declares no war at all in 40 turns: its target choice skips colonies and finds no other.
  - *Horse bids.* After the human joins minor-1, Valdoria's horses bid goes from allowed to `sellers-barred`
    (`bidSellersOf` counts a rival's colony among the sellers, as FR-644 intends, so the bid toward Testland is not
    offered). Kept: changing it changes a computer order.
  - *A joined minor's war with the computer has no exit.* The computer never proposes peace to minors and we are not at
    war with it (`not-at-war` blocks our peace), so the war runs until it takes the capital or makes peace with us.
  - *Rival holdings stay in a joined colony* (FR-637): nothing ends them until the colony boycott Order exists. Done
    2026-12-02: the colony boycott Order (FR-750, commit 9a5a223) ends them.

### T-007 The computer recruits era-1 names only (2026-12-01, FR-708 to FR-712) — PARTLY DONE 2026-12-09 (D4, FR-1018); the rest in T-034

- **Resolved (D4, FR-1018):** its threat and campaign lists are read through `bestTypeOf` (`threatRegimentsOf`,
  `campaignRegimentsOf`) for the recruit, the kept workers and horses, the saving and the run's armaments (an era-3 type's
  ARMS, Infantry 4, Armor 10), and `hasRecruitFor` checks an era-3 type's Fuel. No pin moved by it: the computer owns no
  military invention in any sim. Still open (T-034): it buys none, orders no upgrade (FR-710) and plans no Fuel supply.
- `SCRIPTED_WAR.threatRegiments` and `campaignRegiments` (`src/app/definisions/combatRules.ts`) list era-1 types. A
  nation owning Breech-Loading Rifles (or Bessemer, Rifled Artillery) has those types refused (`invalid-target`, FR-709),
  so the scripted garrison would stop recruiting them. Harmless on main: the computer buys no technology (M16b parked).
- When the computer buys technology: map each entry through `bestTypeOf`, and decide whether it orders upgrades (FR-710).
- 2026-12-04, era 3 (FR-860 to FR-865, roadmap B3; recruiting era 3 is roadmap D4): the computer's recruit code does
  not pick "best type per category"; it walks the two fixed era-1 lists above, so it never chooses an era-3 type by
  itself and was left on them. The start technologies include Dynamite (NR-015), which unlocks only the Saboteurs, a
  type nobody recruits, so `recruitableFor(START_TECHNOLOGIES)` is still the seven era-1 types (asserted in
  `tests/engine/era3Regiments.test.ts`). Measured: `npm test` 5,287 passed with every pin (FR-125, FR-545, FR-260
  digests, FR-597 records) unchanged. For D4: era-3 types also take 4 Fuel each (FR-861, inferred), so `hasRecruitFor`
  and the run's armaments step would need a Fuel check and a Fuel supply plan (the computer does not drill oil for
  regiments today); Armor costs $9,000 and 10 arms (upkeep $250 a turn), which the garrison's `treasuryFloor` of $2,500
  does not account for.

### T-006 First colony gives two free Clippers (2026-12-01, reward pop-ups, FR-720)
- **Rule:** rules 06 §2 and 07 §4 ([M p80], wiki Reward): a Great Power's first colony gives it two free Clippers.
- **Tried:** in `makeColony` (`src/app/engine/army/conquest.ts`), add `{ clipper: 2 }` to the owner's merchant marine
  once a game (`nation.rewards`), emit `reward-granted`. Patch: [`first-colony-clippers-2026-12-01.patch`](first-colony-clippers-2026-12-01.patch)
  (apply on `main` at `951e69f`; includes `tests/engine/rewards.test.ts`).
- **Measured (full `npm test`):** `25 failed | 4788 passed (4813)`. The computer colonises minors in the pinned games,
  so its extra 8 holds change its trade: FR-545 13/24 (bar 14); FR-489 capital kept 23/24 (bar 24); FR-546 measured 15/24
  (pinned); FR-260 Order digests and turn-40 scores, FR-215 seams, FR-247 v2 baseline, FR-481 harness, 13 FR-597
  random-map records, FR-637, FR-641 save replay and two FR-357 save sizes moved.
- **Built instead:** the reward pop-up for the Developer (FR-721, FR-722); the Clippers card is a few lines once the
  rule lands.
- **Ideas for the tuning phase:** grant the Clippers per difficulty (human only on easy levels), or re-pin with the owner.
- **D6 (2026-12-07): not done there.** Listed in roadmap D6's changes, but it is a reward rule, not land: it needs a rules
  revision (old saves replay), it moves the edition 1 baselines (FR-545 measured 13/24 with it, below the floor of 14),
  and D6's rule is to report a floor that would drop rather than lower it. Left for the tuning phase with T-021.
### T-005 Research gates on every development level (2026-11-30, review round 2) — BUILT 2026-12-08 behind the research rules marker (D5, FR-997); live when FR-1003's switch flips (T-029, T-030)
- **Owner's ask:** farmers and the other developers may not raise level 2 or 3 until the invention is owned (rules 02 §3).
  Today `requiredDevelopmentTechnology` (`src/app/definisions/developmentTechnology.ts`) gates only mountains, wool and
  oil; the full table is `rulesDevelopmentTechnology` in the same file. Tile Info already shows each level's invention
  as "not yet required" (FR-682).
- **Tried:** gate every level, plus a scripted buyer `planTechnology` that buys the cheapest offered invention unlocking
  level 1 or 2 on a tile its civilians can work, keeping cash of at least max(cash reserve, upkeep reserve) after the
  invention and the level price. Patch: [`research-gates-2026-11-30.patch`](research-gates-2026-11-30.patch) (apply on
  `main` after PR 78; adds `src/app/engine/ai/scriptedTechnology.ts`, wired after `planEconomy` in `scriptedPlayer.ts`).
- **Measured (full `npm test`):** 8 protected results red.
  - FR-125 turn 15 ratios by seed: 1.43, 1.44, 1.40, 1.47 (bar 1.5). Turn 25 about 1.53 to 1.57, turn 40 at least 1.73.
  - FR-545 13/24 (bar 14). FR-488 12/24 (bar 18). FR-486, FR-487, FR-489, FR-546, FR-539 also red.
  - Two-islands seed 1 purchases: Cotton Gin t1, Feed Grasses t3, Square-Set Timbering t33, Steel and Iron Plows t35,
    Spinning Jenny t36. Grain level 2 blocked until turn 35 is the likely main loss.
- **Earlier:** the parked M16b branches. On `claude/m16b-technology` (`95634c6`), gates plus a buyer gave FR-125 a
  minimum of 1.286x. On `claude/m16b-buyer` (`49406e9`), the buyer alone bought Streamlined Hulls on turn 3 and a Clipper
  on turn 6, leaving FR-546 at 10/24 and FR-489 at 15/24. See `docs/verify-and-tune.md` Q133, Q143 (FR-547).
- **Ideas for the tuning phase:** buy the Steel and Iron Plows earlier (grain first); per-difficulty gates (Demo and easy
  levels ungated); lower the floors with the owner only per difficulty level.

### T-004 The computer buys warships only for coastal defence (2026-11-30, M18s) — DONE 2026-12-09 (D4, FR-1014 to FR-1016)

- **Resolved (D4):** on Normal and Hard the computer builds a war fleet at war with a Great Power it can blockade
  (`navy.warFrigates` 1) and enough Frigates to outgun a hostile squadron off its coast (`navy.contestFrigates` 2 and 3),
  its materials kept from expansion after the migrant's goods (`engine/ai/warFleet.ts`), while its army wants no arms
  and its treasury is at the recruit floor. Normal's diplomat wins 13 -> 13, Hard's 6 -> 5; Easy has none (with
  Normal's: 20 -> 21). Every M13 floor and FR-545 (13, band 10 to 14) holds. It sails late and seldom (T-036); with the
  markers T-032 and T-035.
- `blockadeOrder` (`src/app/engine/ai/navalDefence.ts`, FR-672 to FR-674) blockades only with a squadron it already has.
  It buys a warship only when threatened (FR-557), so it blockades only after answering a human squadron.
- A computer that builds a navy to blockade would change its spending, which weakened it in M16b. FR-545 has no margin.

### T-003 Interception odds are inferred (2026-11-29, M18r)
- Merchants intercepted at sea: 1/2, or 1/4 when escorted (FR-667 to FR-671). No source; the owner may revise.

### T-002 The computer's freight meal reservation, known costs and a follow-up fix (2026-11-28/29, M18m, PR 62) — follow-up fix DONE 2026-12-09 (D2, FR-1035); the Gold case stays an accepted known cost (T-044)

- **D2 (2026-12-09):** on every level (knob `trade.keepFoodRail`, off in `BEFORE_TUNING`) the computer's trade bids
  keep the upkeep reserve plus the price of the engineer's first rail section when it joins a depot gathering food, an
  engineer is free and the meal is short of the warehouse. The Steel-bid pins in
  `tests/engine/mealReservationCascade.test.ts` are regressions now (the computer plays the control: rail built, all
  seven fed on turns 6 and 7; with the knob off the old two starved come back). FR-539's standing steel bid keeps its
  old floor: with the rail's price added its Board row fell 18 -> 17 of 24, below its bar. FR-545, FR-125 and the FR-260
  digests did not move (full `npm test`); in the 144-game Random sweep the floor never acted (T-044).
- FR-652: the computer reserves freight cars for a worker meal. Accepted known costs (pinned): the Frigate food-mix death
  (1 starved, base 0), an edited save's due job naming a rival's farmer, two constructed two-turn cases (a Steel bid and a
  $200 Gold shortfall). Details in `docs/journal/task-m18m.md`. FR-545 floor lowered 15 to 14 by the owner.
- Two more recorded effects (FR-652 row in `docs/requirements.md`): in 34 of 9,320 changed supplies fewer workers eat
  their preferred food than under the base; they eat another raw food and are sick, none starves. And an Order with a
  floor may ship a set raw food above its set amount (an exception to FR-389; human Orders carry no floor).
- Follow-up fix, a change of its own after PR 62, done inside roadmap D2 (about 2 hours of D2's 12, an estimate): the
  computer keeps money for an available food rail before an extra trade bid, keeping the upkeep reserve. It answers the
  Codex task 73 Steel-bid case and its delayed variant only; their pins in `tests/engine/mealReservationCascade.test.ts`
  then become regressions. It does not answer the Gold case: there is no trade bid, the reserved Fish takes a $200 Gold
  car, and the next turn opens below the rail's reserve. That stays an accepted known cost, or needs a different fix
  (for example counting the reserved food's lost sale against the next turn's rail). Measure in aggregate. It moves the
  computer's cash, so re-measure FR-545 (no margin), FR-125 and the FR-260 digests. The pins are labelled accepted (2026-12-04).
- Open owner question: a human "Feed workers first" option in the Transport dialog is roadmap Q-13 and task C7.

### T-001 Town seats keep a resource (2026-11-30, review round 2) — DONE 2026-12-07 (D6)
- **Done in D6 (land edition 5, FR-932):** every province seat that is not a capital is a Town tile with no resource
  (continent's six Great Power seats, every Random map seat), so only the Engineer works it. Gated on the land edition,
  so older saves replay unchanged and no engine pin moved (the pins moved are listed under T-011); its effect on the
  computer is in T-021's edition 5 column. On the Random map the seats are chosen before the resources and left out of
  the budget (review fix), so FR-592's fairness holds; a seat's lost resource can lower a town's support tier (T-021).
- Owner: "a city tile shouldn't have any resource". Not computer tuning on its own, but it moves the computer's score.
- Measured: making non-capital seats Town terrain with no resource failed 180 tests in 12 files (world digests, FR-215
  seams, random-map sims, m13 acceptance). Refusing development and prospecting on a seat failed 87 in 6 files (FR-260
  Order digests, seed-1 computer score 1207 to 1181, FR-215 seams, an M18i save's replay). Both reverted. Needs its own
  task with a rules marker (`RULES_REVISIONS`) and re-recorded pins; can go ahead before the tuning phase if the owner
  accepts the score move.
