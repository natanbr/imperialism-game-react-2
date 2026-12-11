# 01 - Turn structure, calendar, starting state, victory and score

> **Implementation notes**
> - One turn = one season (3 months), 4 turns per year, a random game starts in **Spring 1815** and ends by the last Council vote in **1915** at the latest (400 turns). All nations give orders at the same time; resolution always runs in the same fixed phase order (section 1).
> - The game is won by a Council of Governors vote: 1 vote per province, >2/3 of all votes. First meeting 1825, then every 10 years; the tenth (1915) forces every governor to choose. Only the two top powers are nominated, from three strengths (interior, diplomatic, military).
> - A score exists but its formula is unknown. v1 must define its own (see section 5); the project plan proposes treasury + industrial capacity + developed tiles.
> - CODE MISMATCH: the phase list and difficulty (list at the bottom; the phase list still true on 2026-11-15, difficulty rechecked 2026-12-07 in D1). Start year RESOLVED in M2 (FR-027); "No Council in code" RESOLVED 2026-11-15 (M10: `engine/council/council.ts`).
> - UPDATE 2026-11-12: section 4a adds five observed Council votes with the four-source breakdown (Controlled, Colonies, Other Great Powers, Other Minor Nations) and the score screen layout with one worked total. The first meeting drew 62 votes in the Let's Play against 20-23 in the wiki reports above (conflict F18).

Source tags: `[M pN]` manual PDF page marker; `[W#]` web source (see Sources); `[?]` unverified or inferred.

## 1. Turn order

Orders are entered by all rulers during the turn and can be cancelled until End Turn. When all have ended, everything resolves simultaneously in this fixed order: [M p15] [M p16]

| # | Phase | Notes |
|---|---|---|
| 1 | Diplomatic offers exchanged, accepted or rejected | status changes take effect next turn [M p16] |
| 2 | Trade deals offered, accepted or rejected | see 06; units bought arrive next turn [M p16] |
| 3 | Industrial production | everything built (units, buildings, cars) is usable next turn [M p16] |
| 4 | Military conflicts resolved | [M p16] |
| 5 | Intercepted or blockaded trades cancelled | [M p16] |
| 6 | Transported commodities and delivered trades go to the warehouse | for use next turn [M p16] |

- Worker jobs (prospect, develop, construct) are also advanced when the turn ends; the manual treats them as map orders, not a numbered phase. [M p25] [?]
- Technology purchases become final at End Turn and work next turn. [M p94]
- Between turns the player sees, in order: diplomatic offers, trade offers (accept/reject), battle reports, Deal Book (balance sheet incl. overseas profits and upkeep), newspaper, then the new turn. [M p84] [M p73] [W1]
- LP screens seen at turn end (Imp1): "Accept Offer" for AI alliance and peace offers (red REJECT, blue ACCEPT), "Enemy Merchants Intercepted!" with the blockade and the victim's deal, battle book, Deal Book, Imperial Times front page (treaties, "Mone Declares War!"). Screens: `11-screens.md`. [W19]

## 2. Calendar

| Rule | Value | Source |
|---|---|---|
| Turn length | 3 months; seasons Spring, Summer, Fall, Winter | [M p15] |
| Start (random world) | Spring 1815 | [M p60] [W2] |
| Scenarios | Recovery of France 1820, Unification Movements 1848-1890, Naval Competition 1882 (needs registration), plus fan scenarios | [M p95] [M p96] |
| Turns in a game | about 400 (Spring 1815 to 1915) | [M p15] |
| Technology windows | by year, see 09 | [M p93] |
| Council meetings | start of Spring in 1825, 1835, 1845, 1855, 1865, 1875, 1885, 1895, 1905, 1915 | [M p19] [W3] |

## 3. Starting state of a random world (Normal unless noted)

| Item | Value | Source |
|---|---|---|
| Countries | 7 Great Powers (one human or all AI) + 16 Minor Nations; 120 provinces | [M p17] [M p18] |
| Cash | $10,000 [W4]; **live 2026-12-11, patched v1.1: Easy $10,000; Introductory (believed; first reported as Normal) $50,000** (see `docs/report/original-comparison-2026-12-11`, Q-27) | [W4] [L1] |
| Population | 4 untrained, 2 trained, 1 expert (12 labour) | [W5] [?] |
| Merchant marine | 4 holds | [W5] |
| Transport | about 15 freight cars | [W6] |
| Civilians | an Engineer, 1-2 Prospectors, sometimes a Miner or Farmer; counts not documented | [W7] [?] |
| Army / navy | a few starting regiments (about 4 arms points, $100 upkeep per turn), one warship at the capital, militia in every province | [W4] [W7] [?] |
| Industry | six mills/factories exist (capacity 2 / 1) on Introductory and Easy; Normal and above you build them. **Live 2026-12-11: Easy** has the mills built, 4 holds, 2 civilians (Prospector, Engineer), 3 Minutemen per province, capital placed for you; **Introductory** (believed) has the mills, 16 holds, 5 civilians, consulates with 4 minors, 4 standing bids and the capital site picked by the player. Normal not measured | [M p61] [M p62] [L1] |
| Warehouse | limited stock of commodities (amounts not documented) | [M p9] |
| Techs | High Pressure Steam Engine, Seed Drill | [M p93] |
| Embassies | with every other Great Power; no Minor Nation consulates (a few at Introductory) | [M p80] [W8] |
| Capital site | auto-chosen on Introductory and Easy; player-chosen otherwise | [M p9] [M p22] |
| LP start board (Imp1, difficulty not stated [?]) | cash $9,900 on the Board of Trade (not $10,000, conflict F12) and $8,900 on the first offer sheet after two $500 consulates; 4 holds; warehouse clothing 5, furniture 5, canned food 20, fabric 7, lumber 8, paper 8, steel 10, all else 0; credit limit $200; military upkeep $100 = 4 arms points x $25 | [W24] |

Difficulty (five levels): the level changes only starting advantages, not AI cleverness. [M p9] [W9]

| Level | Briefings | Capital / factories | Advantages |
|---|---|---|---|
| Introductory | automatic | auto; factories built; military set to Defend | human: more minerals likely, bigger warehouse, better relations with some Minor Nations (the readme says these are larger than on Easy) |
| Easy | on request | auto; factories built | human: economic advantage only |
| Normal | on request | player picks, builds own | none; AI equals human |
| Hard | on request | player picks | AI powers get advantages like the human's Introductory ones (readme: like Easy) |
| Nigh-On-Impossible | on request | player picks | AI also gets a large military lead |

Sources: [M p9] [M p10] [W10] (readme V).

## 4. Winning: Council of Governors

| Rule | Value | Source |
|---|---|---|
| Votes | each province has one governor = one vote; 120 votes in a random world | [M p19] [W3] |
| Win condition | a Great Power with **more than two-thirds** of all votes wins at once (81+ of 120) | [M p19] |
| Meetings | about every 10 years: 1825 first, 1915 tenth | [M p19] [W11] |
| Nominations | only the **two** leading powers are nominated, from the Council Projection: interior strength (industry, infrastructure, labour), diplomatic strength (relations, alliances, wars), military strength (arms of men and ships; size counts, not quality) | [M p14] [M p19] [W12] |
| Large army alone | not enough: an underdeveloped economy or diplomatic pariah is not nominated | [M p19] |
| Nominee's own votes | all provinces it owns: original, conquered, colonial | [M p19] |
| Other governors | most Minor Nation governors abstain early; support grows with the nominee's diplomatic, military and economic success; Minor Nation votes follow relations; at the tenth meeting every governor must choose a nominee | [M p19] |
| Votes seen | 1825: nominees together got only 20-23 of 120 (about 10-12% for the leader); 1845: 29 vs 28 in one game, 67 (56%) in another; 1855: 63 vs 27; 1895: win in a long game | [W13] [W14] |
| Cross-voting | provinces of a non-nominated power can vote for another nominee ("nearly every province voted for GB in 1835") | [W15] |
| v1.1 changes | governors are somewhat less likely to vote in early elections; a solo player elected before 1915 may refuse and keep playing | [W16] |
| No winner by 1915 | forced vote; the nominee with more governors wins | [M p19] [W11] |
| Early wins | possible if one power is far ahead; scenarios may remove early meetings (Recovery of France: none before 1835; Naval Competition 1882: only 1915) | [W16] [W17] |
| Loss | losing your capital loses the game for a human player | [M p13] |
| Diplomatic isolation | after repeated broken alliances only conquest can win | [M p84] |

The Status screen has Council Projection charts for merchant marine, world exports, industry, labour, overseas profits, transport and the combined projection. [M p14]

Weights of the three strengths, the exact governor decision rule and the nominee noise are **not documented** (gaps.md).

### 4a. The vote screen and observed votes (Let's Play, 2026-11-12)

Version: **Imp1**. The Let's Play (LP, Kangra, nation Visisik) is the 1997 game: Spring 1815 start, 7 Great Powers, 120 provinces [W19]. One game only; the numbers are samples, not rules. Screen layout: see `11-screens.md`.

| Meeting | Nominee 1: total = Controlled + Colonies + Other Great Powers + Other Minor Nations | Nominee 2 | Votes cast | Source |
|---|---|---|---|---|
| 1825 | Mone 51 = 8 + 0 + 40 + 3 | Visisik 11 = 8 + 0 + 0 + 3 | 62 of 120 | [W20] |
| 1835 | Mone 58 = 10 + 8 + 39 + 1 | Visisik 21 = 8 + 3 + 0 + 10 | 79 | [W20] |
| 1845 | Yakakkie 35 = 11 + 12 + 1 + 11 | Mone 31 = 13 + 12 + 3 + 3 | 66 | [W20] |
| 1855 | Visisik 36 = 18 + 10 + 0 + 8 | Yakakkie 27 = 11 + 16 + 0 + 0 | 63 | [W20] |
| Winning meeting | Visisik 95 = 23 + 10 + 37 + 25 | other 25 = 13 + 12 + 0 + 0 | 120 | [W20] |

| Rule | Value | Source |
|---|---|---|
| What the screen shows | title "Council of Governors" (win screen "<Nation> Wins!"), the world map with a ballot icon on every province that has voted, and only the **two** nominees, each with crest, big total and four rows: Controlled, Colonies, Other Great Powers, Other Minor Nations | [W20] |
| Win | 95 of 120 (79%); at the winning meeting every province votes (95 + 25); the LP author says every country except Wan and Unaraco declared the player supreme; a score screen follows | [W20] [W21] |
| Controlled, Colonies | Controlled = the nominee's own provinces, conquered included (18 on the diplomacy info page in Fall 1854 and 18 Controlled in Spring 1855; both nominees show 8 in 1825, so a Great Power starts with about 8 provinces [?]). Colonies = provinces of its colonised Minor Nations; wiki: up to 4 votes per colony when the owner is one of the top two [?] (the wiki page mixes in Imp2 numbers, and the screens do not show it: Colonies 3 in 1835 and 10 at the winning meeting, where every province voted, are not multiples of 4). One province = one vote. | [W20] [W23] |
| Other Great Powers swing early | their provinces went to the militarily strongest nominee (40 in 1825, 39 in 1835) and dropped to 0-3 later; Other Minor Nations 1-11 | [W20] |
| Votes needed (F9 supported) | manual >2/3 = 81+ of 120; a 95-vote win is shown. A wiki author believed 90 were needed ("How do we proceed to get 90 votes?" at 67 = 56%, 1845) and later wrote "it was only 84 votes. I thought it had to be 90": 90 is that author's guess, no screen states a threshold, and it is not stated that the 84-vote meeting ended the game (v1.1 lets a solo player refuse). | [W23] [W16] |
| Projection is not the vote | only two powers are nominated; the Council Projection bars are "an estimate of who is likely to be nominated". The LP player was nominated while two others had longer bars; in another game the projection leader got 11 votes against 12 for the runner-up at the first meeting. Nomination "does take into account the nation's size". | [W22] [W23] |
| The three strengths, in the game's words | Interior = industrial development and infrastructure (industry, labour, transport charts). Diplomatic = mostly relations with other countries including Minor Nations; changes little except through alliances, war and big shifts. Military = men under arms plus naval power; governors do not care about quality or success, mostly size. Early on military dominates (one power led the projection with 4-5 army units). Weights unknown (E1). | [W22] |
| Minor Nation votes | follow the diplomatic edge: a wiki game report says the 1855 meeting went 63-27 with fewer Minor Nation votes for the player because a rival had the edge (the LP 1855 shows 36 + 27 = 63 cast, conflict F18); Recovery of France: 1835 "nearly every province" voted for the nominee, 1845 each nominee got only its own | [W23] [W15] [?] |
| Projection charts | seven bars (crest, name) sorted longest first, no numbers: Council Projection, Interior, Diplomatic, Military Strength, Merchant Marine, World Exports, Industry, Labor, Transport | [W22] |

## 5. Score

- The final score reflects what the player built: military size, labour force, transport network, merchant marine, diplomatic standing, number of provinces. Weights and scale are not documented. [W11] [W18]
- The high-score cabinet shows small integers (Bismarck 10, Metternich 9, Morgan 8), so the scale may be 1-10 [?]. [W11]
- Project decision (not original): v1 score = treasury + industrial capacity + developed tiles, shown in the HUD with a "game over after N turns" screen. See `docs/REVIVAL_PLAN.md` milestone M3.
- Score screen (A7 partly, Imp1 LP): "Victory for <Nation>!", "Points for:" Labor, Transport, Industry, Provinces Controlled or Colonized, Year (left column) and Military, Navy, Diplomatic Relations, Merchant Marine (right column), then Subtotal, Difficulty (a multiplier) and Total. Example: 300 + 474 + 236 + 330 + 200 and 807 + 498 + 216 + 430 = 3,491, difficulty x2, total 6,982. Weights unknown. The total is far above the 1-10 cabinet scale above (conflict F19). [W21]

## CODE MISMATCH

- RESOLVED 2026-12-02 (FR-760 to FR-762), was "no way to refuse an early election": `engine/council/decline.ts` lets the human elected before the last meeting decline and play on (the v1.1 row of section 4); the game-over screen offers it.

- RESOLVED in M2 (FR-027), was: `constants/gameConstants.ts` `TIME_CONFIG.STARTING_YEAR = 1900`; random worlds start Spring 1815. `TURNS_PER_YEAR = 4` is right.
- CODE MISMATCH (rewritten 2026-11-15; the old text named a `TurnOrderSummary` type and a `systems/runTurnPhases.ts`, neither of which exists now): `engine/turn/phases.ts` `TURN_PHASES` runs 13 systems (development, diplomacy, trade, disband, upkeep, production, combat, recruit, interceptions, transport connectivity, logistics, trade delivery, food) against the manual's six. The extra ones are internal and acceptable. The manual's phase 5 (intercepted trades cancelled) does not run: `systems/interceptionsSystem.ts` is a documented no-op stub (card Q37; the navy is M17). The manual's phase 6 (commodities and delivered trades to the warehouse) is `logisticsSystem` plus `tradeDeliverySystem`, and `foodSystem` runs after them.
- CODE MISMATCH (checked 2026-12-07, D1): `GameState.difficulty` names match the five levels. New game offers Easy, Normal, Hard and Demo (FR-924); the level sets the score's multiplier and the computer's settings row (`engine/ai/computerSettings.ts`, FR-918 to FR-923), which changes how the computer plays (war timing, recruit floor, diplomacy thresholds), and Demo the human's kit. The original's levels give the computer start advantages (cash, warehouse, relations, army) and leave its play alone; those advantages are not in code (BACKLOG T-020).
- RESOLVED 2026-11-15, was "No Council in code": the Council of Governors exists since M10 (`engine/council/council.ts`, `definisions/council.ts`, `types/Council.ts`; `resolveTurn` holds the meeting). Calendar seasons, cash start ($10,000) and start population: RESOLVED in M2 (FR-027, FR-043). Score: the project score of section 5 is in M3 (FR-067; weights are decision Q11), with game over after 40 turns, Winter 1824 (FR-068; decision Q12).

## Sources

- [M] Imperialism manual (1997), text extracted with PDF page markers.
- [W1] https://imperialism.fandom.com/wiki/Buy_(Imp1) and v1.0 readme https://imperialism.fandom.com/wiki/README.TXT (section I tutorials)
- [W2] https://imperialism.fandom.com/wiki/Gameplay_(Imp1)
- [W3] https://lparchive.org/Imperialism/Update%2004/ (first meeting Spring 1825, one vote per province) and wiki game reports Brete_(Imp1), Ocpal_(Imp1), Key_Scotland_(Imp1)_Blue
- [L1] Live play of the original, Introductory (believed) and Easy, 2026-12-11: `docs/report/original-comparison-2026-12-11/README.md`, screenshots in `original/`
- [W4] https://imperialism.fandom.com/wiki/Key_1815_purple (cash $10,000, upkeep $100)
- [W5] https://imperialism.fandom.com/wiki/Brete_(Imp1) (population 4/2/1, 4 holds)
- [W6] https://imperialism.fandom.com/wiki/Freight_car
- [W7] https://imperialism.fandom.com/wiki/Starting_a_game_of_Imperialism
- [W8] https://imperialism.fandom.com/wiki/Diplomacy_(Imp1)
- [W9] https://imperialism.fandom.com/wiki/Difficulty_(Imp1)
- [W10] v1.0 readme https://imperialism.fandom.com/wiki/README.TXT (section V)
- [W11] https://imperialism.fandom.com/wiki/Gameplay_(Imp1)
- [W12] https://lparchive.org/Imperialism/Update%2004/ (descriptions of the three strengths)
- [W13] https://imperialism.fandom.com/wiki/Brete_(Imp1), Ocpal_(Imp1), Key_Scotland_(Imp1)_Blue, Resurrection_of_Holland_1815 (1825 totals)
- [W14] https://imperialism.fandom.com/wiki/Nepal_(Imp1)_Purple and https://lparchive.org/Imperialism/Update%2021/
- [W15] https://imperialism.fandom.com/wiki/Recovery_of_France_1820
- [W16] v1.1 readme https://imperialism.fandom.com/wiki/README11.TXT and v1.0 readme (section III)
- [W17] https://imperialism.fandom.com/wiki/Scenario_(Imp1)
- [W18] https://imperialism.fandom.com/wiki/Imperialism_(video_game) page text mirrored in https://imperialism.fandom.com/wiki/Imperialism
- [W19] Let's Play "Imperialism" by Kangra, https://lparchive.org/Imperialism (nation Visisik, random world, Spring 1815). Imp1: retail 1997 UI, 7 Great Powers, 16 Minor Nations, nine-swatch relation bar.
- [W20] Council vote screens: https://lparchive.org/Imperialism/Update%2004/16-Per0z4i.png (map before the numbers), https://lparchive.org/Imperialism/Update%2004/17-bC41Cof.png (1825), https://lparchive.org/Imperialism/Update%2007/16-IW5ETBl.png (1835), https://lparchive.org/Imperialism/Update%2009/26-y4Yd5zj.png (1845), https://lparchive.org/Imperialism/Update%2012/29-ybYr3Cw.png (1855), https://lparchive.org/Imperialism/Update%2021/22-ej4UicT.png (win); provinces count https://lparchive.org/Imperialism/Update%2012/27-1biATBM.png
- [W21] Score screen: https://lparchive.org/Imperialism/Update%2021/23-qKDxqel.png
- [W22] Council Projection and strength charts: https://lparchive.org/Imperialism/Update%2004/18-vhJTsb3.png, https://lparchive.org/Imperialism/Update%2004/20-MItvZt7.png; LP text https://lparchive.org/Imperialism/Update%2004/
- [W23] Wiki game reports (Imp1; read through search excerpts, medium): https://imperialism.fandom.com/wiki/Key_Scotland_(Imp1)/Purple, https://imperialism.fandom.com/wiki/Nepal_(Imp1)/Purple; colony votes from https://imperialism.fandom.com/wiki/Trade_(Imp1) (page mixes in Imp2 numbers)
- [W24] First Board of Trade, Spring 1815 (cash, holds, warehouse): https://lparchive.org/Imperialism/Update%2001/8-TE5s18z.png; first offer sheet https://lparchive.org/Imperialism/Update%2002/2-clspY6F.png; ledger with upkeep and credit limit https://lparchive.org/Imperialism/Update%2003/15-ZlRQkoR.png
