# Our game against the original Imperialism (night shift 2026-12-10/11)

## Recap

- 👤 You asked (through the project chat): play the original Imperialism on your PC and compare it with our web game; list the gaps in rules, logic, screens and controls with screenshots, put them on the roadmap, no fixes yet.
- 🚨 **The original was not played.** Twice the Windows approval card for controlling `Imperialism.exe` timed out (only you can accept it at the PC). I closed the game both times and your LG is primary again. Every "Original" cell below therefore comes from our rules knowledge base (`docs/rules/`: the 1997 manual, the readmes and the Let's Play screenshots), not from a live session. Rows marked **Live** need the real game to confirm.
- 🤖 What I did instead: played our game (seed 1, Normal, 4 turns) and captured 18 screens (`ours/`), and had three Sonnet 5.5 (xhigh) read-only audits check every rule file against the current code with file and line evidence. I re-read 9 of the P1 claims in the code myself; all held.
- 🤖 Result: **40 gaps**, 8 of them P1 (change how the game plays), plus 8 places where we differ from the original on purpose because you decided so, and 15 stale "CODE MISMATCH" notes in the rules files.
- 🧠 Three decisions for you (world scale, the holds rule, the start kit), below.
- 🎯 Next: roadmap group **J** (J1 to J13) holds the work; J13 is the live pass on the original, waiting for you to accept the PC card.

## Decisions

### 🧠 Q-25 **Should countries have the original's size: 8 provinces per Great Power, 4 per minor with a fortified capital?**

- Now: a Great Power has 4 provinces and a minor 1 (`engine/world/randomWorld.ts:198-206`, `types/MinorNation.ts:2-3`); a minor is held by 3 militia and has no fort (`engine/army/startForces.ts:24-26`). The default "continent" world has 12 provinces in all.
- Original: 7 Great Powers of 8 provinces, 16 minors of 4 (one fortified capital with a mixed garrison), 120 provinces (rules 02 §1, 07 §3, 08 §2).
- Options: **A. Original sizes on the bigger world only** (the default continent stays small for quick games). **B. Original sizes everywhere.** **C. Keep today's sizes**, give minors only a fortified capital garrison.
- 💡 Suggestion: A. The Council's 120 votes, conquest steps and minor strength all follow from province counts, so the bigger world becomes the faithful mode while the 40-turn continent stays your test bed.
- 🛡️ My objection to B: the continent map has no room for 8 provinces per power; it would need a new map and every e2e baseline changes.
- 🛡️ My objection to C: minors stay one-click conquests and the Council arithmetic keeps differing from the original.

### 🧠 Q-26 **Should merchant holds work as in the original (each offer capped at the holds, spent by the deals that happen)?**

- Now: bids and offers together must fit the holds when you place them (`engine/orders/tradeOrders.ts:45`), so an offer nobody buys still blocks a hold.
- Original: each offer can be as large as all your holds; holds are spent only by real deals, top-down in Board order (rules 06 §2, §3, §7.1).
- Options: **A. Original rule.** **B. Keep today's rule.**
- 💡 Suggestion: A. Today you lose trade every turn a minor does not buy, and the Board order (clothing first) stops mattering.
- 🛡️ My objection to B: it is simpler to explain, but it punishes over-offering, which the original encourages.

### 🧠 Q-27 **Should the start depend on the level, as in the original (Normal: build your own mills, fewer civilians, a small stock of goods)?**

- Now: every level starts with the six mills built (`definisions/industryBuildings.ts:12`), one civilian of each type including a Driller before Oil Drilling exists (`engine/world/startWorld.ts:122-130`), and raw materials only, no paper or goods (`startWorld.ts:26-38`), so the University cannot train on turn 1. The capital site is always placed for you.
- Original: Introductory and Easy get the mills; Normal and up build them and pick the capital site; civilians are an Engineer, 1 or 2 Prospectors, sometimes a Miner or Farmer; the Let's Play board starts with clothing 5, furniture 5, canned food 20, fabric 7, lumber 8, paper 8, steel 10 (rules 01 §3, 05 §1, 06 §7.1).
- Options: **A. Per-level start kit** (mills on Easy only, original civilians and stock on Normal and Hard). **B. Only fix the obvious** (no Driller before Oil Drilling, add paper and some goods), same on every level. **C. Keep.**
- 💡 Suggestion: B now, A after the live pass confirms the Normal start (row J13).
- 🛡️ My objection to A now: the civilian counts are undocumented ("counts not documented" in 01 §3), so we would guess twice.
- 🛡️ My objection to C: a Driller with nothing to drill and a University that cannot train on turn 1 look like bugs to a new player.

## Gaps (new work)

Impact: P1 = changes how the game plays or is wrong; P2 = missing information or control; P3 = minor. "Rules" cites `docs/rules/<file> §section`. Code paths are under `src/app/`.

### P1

| Id | Area | Original (rules) | Ours now (code) | Live | Roadmap |
|---|---|---|---|---|---|
| OC-01 | World scale | 8 provinces per Great Power, 4 per minor, 120 in all (02 §1) | 4 and 1 (`engine/world/randomWorld.ts:198-206`) | tiles per province | J3, Q-25 |
| OC-02 | Minor defence | fortified capital, e.g. 3 Minutemen + 4 Regulars + 1 Artillery (07 §3, 08 §2) | 3 militia, no fort (`engine/army/startForces.ts:24-26`) | garrison mix | J3, Q-25 |
| OC-03 | Ships | Paddlewheeler (8 holds), Freighter; 8 warships from Frigate to Dreadnought (06 §3, 08 §6) | Trader, Indiaman, Clipper (max 4 holds), Frigate, Ship-of-the-Line (`definisions/ships.ts:5-26`); Paddlewheels, Advanced Iron Working, Steel Armour Plate, Marine Engineering, Improved Range-Finding unlock nothing (`definisions/technologies.ts`) | Freighter and warship costs | J1 |
| OC-04 | Forts | levels 1 to 3 ($5,000 / $7,500 / $10,000), level 2 needs Bessemer, 3 needs Large Artillery, a free gun per level (03 §6, 08 §4) | level 1 only (`engine/orders/queries.ts:202`, `engine/systems/developmentSystem.ts:128`); combat already scales with level (`definisions/combatRules.ts:16-18`) | no | J2 |
| OC-05 | Holds | each offer capped at the holds, spent by real deals (06 §2, §3) | bids and offers together capped when placed (`engine/orders/tradeOrders.ts:45`) | no | J4, Q-26 |
| OC-06 | Council nominees | chosen from interior, diplomatic and military strength (01 §4) | score + 100 x provinces + 10 x military (`engine/council/council.ts:53-63`) | weights unknown (gaps E1) | J5 |
| OC-07 | Engineer | cannot work the turn he moves (03 §1) | moves and starts building in one turn (`engine/orders/validate.ts:184-218`) | quick | J6 |
| OC-08 | Tech gates | every resource level needs its invention; 2 start techs (09 §1-2) | gates off in new games (`engine/newGame.ts`, `researchGates = false`); 5 start techs, the Iron Railroad Bridge gift included (`definisions/technologies.ts:50`) | no | D5, Q-21 (answer Q-21; also decide whether the bridge gift stays) |

### P2

| Id | Area | Original (rules) | Ours now (code) | Live | Roadmap |
|---|---|---|---|---|---|
| OC-09 | Start kit | per level; Normal builds own mills, picks capital; few civilians; goods in stock (01 §3, 05 §1) | same on all levels, 7 civilians incl. a Driller, no paper (`engine/world/startWorld.ts:26-38, 122-130`) | civilian counts | J7, Q-27 |
| OC-10 | Sellable stock | warehouse minus inputs ordered for industry (06 §2) | raw warehouse; the sale silently shrinks production (`engine/market/partners.ts:398`, `components/capital/ProductionCard.tsx:82`) | no | J8 |
| OC-11 | Price | deal at this turn's clearing price; horses fall to $30, 10% of start (06 §4, §7.2) | deal at last turn's price, step after (`engine/market/settlePartners.ts:135`); clamp 50% to 250% (`engine/market/marketPrices.ts:56-65`) | yes (gaps A1, H1) | J8 |
| OC-12 | Prospecting abroad | Prospector works in a minor with an embassy; hidden foreign minerals (02 §2, 03 §1) | own land only (`engine/orders/validate.ts:235`); a minor's hidden seam can never be found | no | Q-10 (together with civilians in minors, FR-631) |
| OC-13 | Capital ring | capital collects 6 neighbours at the highest level technology allows (02 §1) | ring starts at level 1 and never rises (`engine/world/startWorld.ts:190`) | yes | J9 |
| OC-14 | Depot on port | inland depots connect through a port tile only if it also has a depot (04 §1) | any depot reachable from an open port lights (`engine/systems/transportConnectivitySystem.ts:96-98`) | no | J9 |
| OC-15 | Transport dialog | cotton and wool share a slider; red and green marks show what industry needs (04 §4) | one row each, no demand marks (`components/TransportAllocationModal.tsx`, screenshot 07) | no | J9 |
| OC-16 | Militia | grow as provinces develop, regrow after loss (08 §2) | created only at the start (`engine/army/startForces.ts:22-25`) | rate | J10 |
| OC-17 | Admiral | 5 Ships-of-the-Line give an Admiral and a flagship; ships earn medals (08 §3, §6) | `admiral` never set (`types/Navy.ts:59`), experience unused | threshold | J10 |
| OC-18 | Colony army | you command a colony's regiments and can reinforce it (07 §4) | march targets need our own province (`engine/army/armies.ts:159-160`) | no | J10 |
| OC-19 | Fleet aggression | low / normal / high decides whether a squadron accepts battle (08 §6) | field exists, never read (`types/Navy.ts:64`) | exact effect | J10 |
| OC-20 | Relation pace | about 139 trades from yellow to dark green (07 §7.1, wiki only) | about 50 (`engine/diplomacy/relations.ts:14`, `definisions/partnersMarket.ts:44`) | yes | J11 |
| OC-21 | Credit | automatic for every power; $200, $337, $922, $2,050; "Interest (12%)" (06 §6) | opt-in, human only, 3% or 6% (`engine/credit/definitions.ts`) | yes (gaps A8, H3) | Q-10 |

### P3

| Id | Area | Gap | Code | Roadmap |
|---|---|---|---|---|
| OC-22 | Trade Book | no rival bidders or rival holds on the current page (11 §1.2) | `components/market/TradeBook.tsx:75-111` | J12 |
| OC-23 | Colony prices | buy at min(base, market) missing (06 §7.3) | `engine/market/settlePartners.ts:220` | J12 |
| OC-24 | Migration | no Capitol upgrade (floor(provinces/3)) (05 §4) | `engine/industry/industryState.ts:34` | J12 |
| OC-25 | Canned food | 1 labour per can, not batches of 2 (05 §2) | `definisions/ResourceConversions.ts:23-25` | J12 |
| OC-26 | Board rows | Fuel and Oil shown from turn 1; original adds them in the oil era, Fuel between Steel and Cotton (06 §7.1, gaps H6) | `definisions/partnersMarket.ts:31`, screenshot 04 | J12 |
| OC-27 | Deal Book | does not open after the trade phase (11 §2) | `components/HUD/ActionButtons.tsx:63` | J12 |
| OC-28 | Foreign Grants | "Promised Grants" counts this turn's orders only, not standing grants (11 §3.3) | `components/diplomacy/diplomacyView.ts:228-230` | J11 |
| OC-29 | Peace offer | no "will break our alliances" warning (11 §3.5) | `components/diplomacy/diplomacyView.ts:683-685` | J11 |
| OC-30 | Rankings and Council | no Interior or Diplomatic Strength chart; vote screen is a table, no ballot map (11 §8) | `components/HUD/StatsRankings.tsx:9-17`, `components/CouncilModal.tsx:78-100` | J5 |
| OC-31 | Information band | other countries show no Industry word (11 §3.1) | `components/diplomacy/subjectView.ts:116-121` | J11 |
| OC-32 | Keys | original F5 / F6 / F7 select civilians, armies, ships; next idle civilian; 4 opens Diplomacy. Ours: n (End Turn), c (City), Escape, + / -, arrows and Enter on the map | `hooks/useKeyboardShortcuts.ts:31`, `hooks/useMapKeyboard.ts` | J12 |
| OC-33 | Technology list | owned techs show no "Purchased in"; "From turn N" instead of a year; no per-game jitter (09 §1, 11 §9) | `components/TechnologyModal.tsx`, `engine/technology.ts:10-13` | J12 |
| OC-34 | Army orders | original sends N of a category with arrows; ours ticks single regiments | `components/army/moveChoice.ts`, screenshot 12 | J12 |
| OC-35 | Minor minerals | minor coal and iron start at level 0 (02 §2) | level 1 (`engine/world/continent.ts:142`) | J12 |
| OC-36 | Random events | transport accident, free peasants (04 §5, 05 §4) | none | J12 (after the live pass) |
| OC-37 | Minister extras | "too deeply under the influence" refusal, minor families, isolation (07 §2, §5) | none | J12 (triggers unknown) |
| OC-38 | Favourite tie-break | one fixed Great Power order (06 §7.4) | seed rotation (`engine/market/partners.ts:121-143`) | J13 live first |
| OC-39 | Power Plant | numbers undocumented (05 §3) | inferred: 1 fuel = 1 labour (`engine/industry/powerPlant.ts:8-20`) | J13 live first |
| OC-40 | Map wrap | random worlds wrap east-west | bounds clipped (`engine/map/mapHelpers.ts:19`) | not recommended |

## Different on purpose (your decisions, no new work)

- Bids and offers last one turn, with a "Repeat last turn's trades" button (NR-018, FR-397); the original keeps them.
- No Offer Sheet; all trade settles at End Turn, auto-subsidy only (Q-14).
- A fallen capital hands the whole country to the winner; the original drops the rest into anarchy (Q34, `engine/army/conquest.ts:172-190`).
- Other countries' pending diplomatic moves are not shown (FR-1103, I1 / I3).
- Council every 10 turns of a 40-turn game, more than half of the votes with two powers (Q50, FR-503; the 400-turn calendar F1 is parked).
- First colony's two free Clippers: patch ready, waits on Q-10 (T-006).
- Difficulty changes the computer's play and relation start only, not its cash or army (D1, BACKLOG T-020).
- Technology years squeezed into 40 turns (follows F1).

Parked, listed only: Sappers, Combat Engineers and Saboteurs (battle redesign E1); the computer never lands by sea and starts wars without a relations test (AI tuning, BACKLOG T-033 to T-037).

## Live pass script (J13, when you accept the PC card)

Start a Normal random game in the original and record, with screenshots under this folder's `original/`:

1. Turn 1: civilians, warehouse, mills built or not, capital-site choice (OC-09, F12 cash $10,000 or $9,900).
2. Provinces and tiles per province of our country and one minor; the minor's garrison (OC-01, OC-02).
3. An Engineer: can he build on the turn he moves (OC-07)? Rail, depot and port next to the capital; does an inland depot need a depot on the port tile (OC-14)?
4. Transport dialog: shared cotton/wool slider and the demand marks (OC-15); capital ring tile levels (OC-13).
5. Board of Trade: offer more than the holds on two goods; which sells (OC-05); the price on the deal line against the board (OC-11); Fuel/Oil rows present? (OC-26).
6. Ten turns: price series of 5 goods, credit limit and interest lines in the Deal Book (OC-11, OC-21), relation steps with one minor (OC-20).
7. Shipyard and Armoury cards for every unit shown (OC-03, gaps D1, D2, H7, H9).

## Our screens (`ours/`, seed 1, Normal, 1280x720)

| File | Screen |
|---|---|
| 01-map-turn1 | map and side panel, turn 1 |
| 02-warehouse | Warehouse |
| 03-capital | Capital, Industry tab |
| 04-board-of-trade | Board of Trade |
| 05-deal-book | Deal Book with the credit line |
| 06-diplomacy | Diplomacy, Information tab |
| 07-transport | Transportation of Commodities |
| 08-stats | Stats overview |
| 10-city | City view |
| 11-civilian-tray, 18-worker-selected | civilians on the capital |
| 12-army-selected | Army in a province |
| 13-armoury, 15-shipyard, 16-university | City buildings |
| 14-technology | Invest in Technology |
| 17-tile-info | Tile info |
| 20-map-turn4 | map after three ended turns |

The New game dialog was not captured (its button did not open in the script). The original's screens are linked, not stored: see the Let's Play links in `docs/rules/11-screens.md` and your own originals in `docs/report/feedback/2026-12-09/` and `2026-12-10-diplomacy/`.

## Appendix A: stale "CODE MISMATCH" notes in docs/rules (not edited in this PR)

Now fixed in code, note is stale: 01:7 and 01:130 (turn phases; 22 systems now), 02:7 and 02:111 (rivers are an overlay; the `River`/`Coast` enum values remain unused), 03:5, 03:7, 03:109 (civilian training and fees exist), 03:110 (Developer exists), 04:7, 04:117, 04:119 (river ports, blockades, town development exist), 04:122 fish clause, 05:7 and 05:151 (University, Shipyard, Power Plant exist), 06:205 partly (Trade Book exists), 06:206 (credit exists), 06:208 last sentence (colony boycott exists), 07:7 and 07:142 (Join, intervention, colony profit exist), 08:7, 08:201-202 (27 regiments with unlocks, 2 warships), 09:7, 09:84 (28 technologies, purchase, per-nation state).

Still true: 03:105 (PROSPECT_COST), 03:108 (`Worker.efficiency` unused), 04:118 (= OC-14), 04:125 (= OC-15), 06:204 (`TradeRoute` unused), 10:97 (no AI personalities), 01:131 partly (Introductory and Nigh-On-Impossible dormant).

## Appendix B: how this was made

- Our game: dev server on this worktree at port 3107, Playwright capture scripts (seed 1). On Windows the Capital crashed until imports were pointed at the exact files: `city/unitGrid.ts` vs `UnitGrid.tsx` and `cityView.ts` vs `CityView.tsx` differ only by letter case. Known, Windows only, local; the edit was reverted and is not in this PR.
- Audits: three Sonnet 5.5 subagents at xhigh effort, read-only (map/transport/tech; industry/trade; diplomacy/military/screens), each row with file and line. Orchestration and spot checks: Opus 5.5.
