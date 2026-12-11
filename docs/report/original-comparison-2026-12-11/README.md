# Our game against the original Imperialism (night shift 2026-12-10/11)

## Recap

- 👤 You asked (through the project chat): play the original Imperialism on your PC and compare it with our web game; list the gaps in rules, logic, screens and controls with screenshots, put them on the roadmap, no fixes yet. Then: "looks like a bug in normal mode try easy mode", and a deeper pass with war and the diplomacy stages.
- 🤖 First pass (2026-12-11 01:00 UTC): the PC card timed out twice, so the gaps were found from our rules knowledge base (`docs/rules/`) against the code (three Sonnet 5.5 xhigh read-only audits, P1 claims re-read by me). Our game's screens are in `ours/`.
- 🛡️ Live pass 1 (03:00 UTC, `original/01` to `17`): I reported it as a **Normal** game. It was most likely **Introductory**: the setup screen selects Introductory by default (`original/01`, `original/easy/e01`), and the start ($50,000, 16 holds, 5 civilians, consulates open) matches the rules' Introductory, not Normal. You caught it. Its rule checks (holds, prices, transport, credit, Deal Book) still hold; its start kit is the Introductory kit.
- ✅ Live pass 3 (04:00 to 04:30 UTC, `easy/e27` to `e34`): the same Easy game four turns further: asked Bruhr to join the empire, a 10% subsidy, grants every turn, and a war on the Great Power Haxaco.
- ✅ Live pass 2 (03:15 to 03:45 UTC, `original/easy/e01` to `e25`): an **Easy** game over six turns (Spring 1815 to Fall 1816). Start kit measured; every diplomatic overture tried with its refusal; consulate, embassy and pact with the minor Bruhr; war on the minor Sindel: one province taken, an attack on its fortified capital failed, peace kept the province.
- 🚨 The original autosaves to `Save\slotA.imp`. Pass 1 overwrote your slot (no backup existed then). Pass 2 backed up the folder first (`imperialism-original-runner\save-backups\`), but that backup already held pass 1's game.
- ✅ Live pass 4 (2026-12-10 evening, `intro/i01` to `i03`, full log in `long-game-log.md`): one **Introductory** game played for 42 turns, from 1815 to the first Council of Governors in Winter 1825. Economy, two alliances offered by the computer, a war on the minor Idolon, four technologies, the Status screen and the Council vote.
- ⚠️ Pass 4: ordering a ship to move on the small zoomed-out map crashed this copy of the original twice (a known bug of this version; you confirmed that moves work on the large regular map). So no overseas battle was seen in pass 4.
- ✅ Playing together (2026-12-11, the owner drove, I took over on request): market view between turns, offer sheets, fleet missions and the blockade mistake, rail limit, peace offer, the battle for Tiksi (`together/t01` to `t07`). Your ideas became FR-1110 to FR-1121 and roadmap J14 to J17.
- 🤖 Result: **46 gaps** (8 P1), 8 differences you decided on purpose, and stale "CODE MISMATCH" notes in the rules files.
- 🧠 Three decisions for you, below; Q-27 is rewritten with the real Easy start.
- 🎯 Next: roadmap group **J** holds the work. Normal's start is still unmeasured.

## Decisions

### 🧠 Q-25 **Should countries have the original's size: 8 provinces per Great Power, 4 per minor with a fortified capital?**

- Now: a Great Power has 4 provinces and a minor 1 (`engine/world/randomWorld.ts:198-206`, `types/MinorNation.ts:2-3`); a minor is held by 3 militia and has no fort (`engine/army/startForces.ts:24-26`). The default "continent" world has 12 provinces in all.
- Original: 7 Great Powers of 8 provinces, 16 minors of 4 (one fortified capital with a mixed garrison), 120 provinces (rules 02 §1, 07 §3, 08 §2). ✅ Live, both games: our country has 8 provinces, a minor 4, 7 powers and 16 minors (`original/07`, `original/10`, `easy/e06`). ✅ Live, Easy: Sindel's capital held **3 Minutemen, 4 Regulars, 1 Artillery** behind a fort and beat off our 2 Regulars and 1 Artillery; its other province, Chelsea, held 3 Minutemen and fell at once (`easy/e19`, `e20`, `e23`).
- Options: **A. Original sizes on the bigger world only** (the default continent stays small for quick games). **B. Original sizes everywhere.** **C. Keep today's sizes**, give minors only a fortified capital garrison.
- 💡 Suggestion: A. The Council's 120 votes, conquest steps and minor strength all follow from province counts, so the bigger world becomes the faithful mode while the 40-turn continent stays your test bed.
- 🛡️ My objection to B: the continent map has no room for 8 provinces per power; it would need a new map and every e2e baseline changes.
- 🛡️ My objection to C: minors stay one-click conquests and the Council arithmetic keeps differing from the original.

### 🧠 Q-26 **Should merchant holds work as in the original (each offer capped at the holds, spent by the deals that happen)?**

- Now: bids and offers together must fit the holds when you place them (`engine/orders/tradeOrders.ts:45`), so an offer nobody buys still blocks a hold.
- Original: each offer can be as large as all your holds; holds are spent only by real deals, top-down in Board order (rules 06 §2, §3, §7.1). ✅ Live (pass 1): with 16 holds I offered 10 clothing, 10 furniture and 10 hardware (30 units). The Deal Book shows 10 furniture and 6 hardware sold (16, exactly the holds); clothing had no buyer, and the 4 bids came back as "X offered to sell us …" because no hold was left (`original/09`, `original/15`).
- Options: **A. Original rule.** **B. Keep today's rule.**
- 💡 Suggestion: A. Today you lose trade every turn a minor does not buy, and the Board order (clothing first) stops mattering.
- 🛡️ My objection to B: it is simpler to explain, but it punishes over-offering, which the original encourages.

### 🧠 Q-27 **Should our start follow the original's per-level kits, with Easy as measured live?**

| | Ours (every level) | Original Easy (live) | Original Introductory (live, pass 1) |
|---|---|---|---|
| Cash | $10,000 | $10,000 | $50,000 |
| Merchant holds | 4 | 4 | 16 |
| Civilians | 7: one of each, a Driller included | 2: Prospector, Engineer | 5: 2 Prospectors, Engineer, Miner, Farmer |
| Mills | built | built | built |
| Capital site | placed for you | placed for you | you pick it |
| Consulates, standing bids | none | none | 4 consulates, 4 bids |
| Goods | none | clothing 5, furniture 5 | clothing, furniture, hardware, armaments 10 each |
| Materials | lumber 10, steel 10, canned food 10 | canned food 20, fabric 10, lumber 15, paper 8, steel 10 | canned food, fabric, lumber, paper, steel 20 each |
| Raw | grain 20, fruit, livestock, timber, cotton, wool, coal, iron 10 each | cotton 5, wool 5, timber 10, coal 5, iron 5, horses 2 | cotton, wool 20, timber 40, coal, iron 30, horses 10 |
| Militia per province | 4 | 3 | 3 |
| Capital field army | 2 Regulars, 1 Artillery | 2 Regulars, 1 Artillery | (not checked) |
| Upkeep, credit after turn 1 | $100 | $100, credit $500 | $150, credit $2,362 |

Screens: `easy/e02` (cash), `e03` (civilians), `e04` (Board), `e05` (mills), `e13`, `e14` (army). Ours: `engine/world/startWorld.ts:22-38, 122-130`, `definisions/regiments.ts:206-212`.

- Options: **A. Easy kit on every level now**, Introductory kit later (paper and fabric to start the University, 2 civilians, 3 militia). **B. Per-level kits** (Introductory as measured, Easy as measured, Normal after a third live check). **C. Only fix the obvious** (no Driller before Oil Drilling, add paper and fabric).
- 💡 Suggestion: A. Easy matches our cash, holds and army already; only civilians, stock and militia move, and nothing needs guessing.
- 🛡️ My objection to B now: Normal is still unmeasured, so a third of it would be a guess.
- 🛡️ My objection to C: our seven civilians against the original's two make the first ten turns far easier than any level of the original.

## Live pass results

### Pass 1 (believed Introductory, two turns)

| Row | Verdict | What the original showed | Screenshot |
|---|---|---|---|
| OC-01 | ✅ confirmed | 8 provinces per Great Power, 4 per minor, 7 + 16 countries | `original/07`, `original/10` |
| OC-05 | ✅ confirmed | 30 units offered with 16 holds; 16 sold; unsold offers cost nothing | `original/09`, `original/15` |
| OC-07 | ✅ confirmed (corrected 2026-12-11) | laying track is itself the Engineer's move (one tile of new track, or a long jump by rail); he cannot start a depot or a port on the turn he moved (owner). My first reading ("he works on the move turn") was wrong. Ours matches: a moved civilian cannot start a job (`engine/orders/validate.ts` checkActor, "worker-moved") | `original/13` |
| OC-09 | ✅ measured | the Introductory kit (see Q-27) | `original/02`, `04`, `08`, `11` |
| OC-11 | ✅ confirmed | deals at this turn's price: furniture board $900, sold at $906; hardware $900, sold at $927. Untraded prices also moved (armaments $924, canned food $93, paper $321, clothing unsold $846) | `original/15`, `original/17` |
| OC-15 | ✅ confirmed | Transport: fish and livestock share one slider, cotton and wool another; every slider carries a red and a green mark; capacity 11 / 15 | `original/16` |
| OC-21 | ✅ confirmed | credit is automatic: "Credit Limit = $2,362" after turn 1, no opt-in | `original/15` |
| OC-27 | ✅ confirmed | the Deal Book opens by itself after the trade round | `original/15` |
| OC-32 | ✅ confirmed | F5 opens a "Civilian Units" book listing every civilian with its province | `original/11` |
| B6 (decided) | as known | bids and offers stayed on the next turn's Board | `original/17` |
| prices | match | depot $2,000, port $3,000, fort $5,000; start prices goods $900, materials $300, raw $100, horses $300 | `original/08`, `original/12` |

### Pass 2 (Easy, six turns)

| Topic | What the original showed | Ours | Screenshot |
|---|---|---|---|
| Start kit | see Q-27 | see Q-27 | `easy/e02` to `e05`, `e13` |
| Embassies at start | an embassy with every Great Power, none with minors | same (rules 07 §1) | `easy/e07` |
| Pick an overture, then click the map | the overture tile stays picked; a click on a country places it, cost charged at once (consulate $500, embassy $5,000); no confirmation, not even for war | same since PR 152 (Q-24 answer C) | `easy/e07`, `e09`, `e21` |
| Refusals | a minister's report: "We must build a trade consulate before we can establish a formal embassy"; "… we must establish an embassy before we can propose such an elaborate treaty" (pact, grant); "we can only offer non-aggression pacts to Minor Nations" | same rules (`engine/orders/diplomacyOrders.ts:92, 105-106, 122`); ours shows them as a dimmed country with the reason | `easy/e08`, `e11` |
| Grants | two tiles per size: "Grant $1,000" once and "Grant $1,000 Every Turn" (locked); charged at once; "Promised Grants" shows the sum | same | `easy/e10`, `e22` |
| Alliance offer | Zimm (Great Power) refused; the newspaper reported it next turn | same | `easy/e15` |
| War and peace | war starts next turn; the newspaper reports it; peace offered after one won and one lost battle was accepted the next turn and Chelsea stayed ours (provinces 8 → 9) | same flow | `easy/e15`, `e24` |
| Pact | Bruhr signed a pact while still orange (two steps below neutral) | ours: always accepted (rules 07 §1) | `easy/e24` |
| Relations after the war | Sindel red; **Bruhr, Kathay and Dedge**, its neighbours, orange; every other minor and every Great Power unchanged yellow; after peace Sindel orange | ours: **every** other minor loses 5 points (`definisions/diplomacyRules.ts:44-45`, `engine/systems/diplomacySystem.ts:381`) | `easy/e22`, `e25` |
| Army moves | one province a turn; arrows pick how many of each type go (Minutemen have none: they cannot leave); a green arrow shows the order; clicking the enemy's city tile opens a Scouting Report instead of attacking, a plain tile in the province orders the attack | ours: move or attack by clicking the province | `easy/e14`, `e16` |
| Scouting | estimates change between turns ("2 Militia, 1 Heavy Infantry, 1 Heavy Artillery", later "3 Regular Infantry, 1 Heavy Infantry, 2 Heavy Cavalry"); the real garrison was 3 Minutemen, 4 Regulars, 1 Artillery | ours: exact inside our land, a range elsewhere (I4) | `easy/e16`, `e20` |
| Battle | "deploy the troops for you?" prompt, a tactical field, Next Target, End Unit's Turn, Retreat All, Otto-Play; Province Taken! / Attack Failed! card; a battle report page with both armies before the Deal Book | battle is parked (your decision) | `easy/e17` to `e20`, `e23` |
| Turn order | battles, then the Deal Book, then the newspaper | ours: same order of reports | `easy/e20` |
| Help menu | "?" opens Advice (minister briefings), Tips, Newspaper, Deal Book, Battle Report, Status | ours: no one menu for the past reports | `easy/e26` |

### Pass 3 (same Easy game continued, Fall 1816 to Fall 1817, four turns)

| Topic | What the original showed | Ours | Screenshot |
|---|---|---|---|
| Join the Empire | the invitation to Bruhr (orange) could be placed; Bruhr refused it next turn in the newspaper ("Bruhr Remains Independent") | ours refuses the order below dark green (`engine/orders/diplomacyOrders.ts:107-108`, `EMPIRE_MIN_POINTS` 80) | `easy/e27`, `e31` |
| Subsidy | 10% to Bruhr: Bruhr bought 4 clothing "@ $875 / unit" while the Board said $973, so the subsidy comes off our sale price | same rule (rules 06) | `easy/e28`, `e30` |
| Selling without a consulate | the next turns sold clothing and furniture to Zinlu and Loke, where we have no consulate | ours: a minor without our consulate cannot trade with us ("no-consulate", `engine/market/partners.ts:182-200`) | `easy/e34` |
| Offers capped per row | each offer slider opened at 4, our holds, not at the 5 in stock | same as Q-26 option A | (Board, Fall 1816) |
| War on a Great Power | Haxaco turned red and lost our embassy icon; every other Great Power and minor kept its colour | ours also moves other countries by their standing with the victim (`diplomacySystem.ts:383-386`) | `easy/e29`, `e32` |
| Grants and relation pace | $1,000 every turn for three turns, then a one-off $5,000 (which replaced the every-turn grant: "Promised Grants" went back to $0), on top of a pact and the 10% subsidy: Bruhr stayed orange after $8,000 over four turns, still marked by our war on its neighbour | ours: a $5,000 grant is 6 points; one colour step is 10 (`definisions/diplomacyRules.ts:25`) | `easy/e33` |

New gaps from pass 3: OC-45 (the Empire invitation is refused by the minor, not by the order) and OC-46 (selling to minors without a consulate). The relation pace (OC-20) looks slower in the original than ours; measuring it needs a longer run.
New gaps from pass 2: OC-43 (relations after a war on a minor) and OC-44 (start militia 3, not 4). Confirmed: OC-02 (minor capital garrison).

Not checked live: Normal's start, capital ring levels (OC-13), depot on port (OC-14), relation pace over many turns (OC-20), favourite tie-break (OC-38), Power Plant (OC-39), Shipyard and Armoury cards.

### Pass 4 (Introductory, one game over 42 turns, Spring 1815 to Spring 1825)

Full turn-by-turn log: `long-game-log.md` (about 60 findings). The ones that change our assumptions:

| Topic | What the original showed | Ours | Screenshot |
|---|---|---|---|
| First Council | the Council of Governors first met in **Winter 1825, about turn 41, ten years in**; before that the Council tab said "has not yet convened" | first meeting at turn 10, then every 10 turns (`definisions/council.ts:6-7`) | `intro/i03` |
| Council vote | Zimm 11 votes against Deneb 10 (own provinces 8 and 8, minors 3 and 2, other Great Powers 0); each vote is a flag on the voting province; nobody won and the game went on. Help: owned provinces back you only if you are nominated; nomination needs a lead in industrial strength | the vote shares match (`definisions/council.ts:9-10`); no ballot map (OC-30) | `intro/i03` |
| Status screen | bar charts per Great Power: Council Projection, Interior Strength, Military Strength and more; we were 6th of 7 in the projection, 2nd in military (32 Minutemen) | Rankings without Interior or a projection (OC-30) | `intro/i02` |
| The computer's alliances | two Great Powers (Haxaco turn 11, Zimm turn 21) offered us an alliance unasked; AI-to-AI alliances are reported in the newspaper | AI tuning, parked (computer settings, FR-1024) | `intro/i01` |
| Recruiting | every regiment costs 1 untrained worker + 1 armaments + cash, cavalry also 1 horse; with $112,000 and 0 armaments no regiment could be raised | same cost model (`definisions/regiments.ts`, `armamentsCost`) | (log T19, T21) |
| Production orders | orders persist, but when an input runs out the order is silently reset to 0 (steel, fabric); by 1821 every factory stood at 0 with 13 labour idle | not checked | (log T19, T27) |
| Transport loop | capacity stayed at 15 and was full; coal and iron never arrived, so no steel for more freight capacity: the economy stalls without a clear warning | not compared | (log T27) |
| Technologies | new inventions appear by date with a price ($1,000 in 1819, $1,500 from 1821), bought in one click, shown on a full-screen card the next turn | OC-33 | (log T19, T25, T35) |
| Grants | the grants panel shows four amounts, each in two forms (plain and with a padlock); relations on a 9-step colour scale | the padlock form is not identified yet | (log T22) |

New gap from pass 4: OC-47 (Council timing). Confirmed: OC-30 (Status and Council screens), OC-33 (technology by year).

### Playing together (2026-12-11, the owner drives, I take over on request)

| Topic | What the original showed | Ours | Screenshot |
|---|---|---|---|
| Market between turns | after End Turn, a book pages through each commodity: offering nations with units (us: 1 hardware), bidding nations with flags | no such view (OC-22); roadmap J15, card Q-28 | `together/t01` |
| Purchases | what you can buy in a turn is capped by your holds (owner) | OC-05, J4 | (owner) |
| Transport needs | the panel marks a commodity red only when stock runs low and use exceeds transport | FR-1110 to FR-1112, roadmap J14 | (owner) |
| Civilian work list | clicking a resource in the list cycles through the tiles that have it | FR-1114, J12 (OC-41) | (owner) |
| Ships and cities | warships cannot attack a city; in the zone a fleet can Patrol, Blockade a named port or set a Landing site, and the army attacks from the next turn. My click on Kem's port set a Blockade, not a landing (owner corrected) | FR-1120, J16 | `together/t02` |
| Fleet orders on the zoomed-out map | crash the game (v1.1 bug); orders only on the main map, where navigation by the mini map is slow | FR-1117 tactical map, J16 | (owner) |
| Rail move limit | army transfer size 4 with transport 21: force size up to capacity / 5, counted in ARMS (owner: Artillery counts 2) | ours limits it already, does not show it: FR-1121, J17 | (owner) |
| Force Size shown | 8 for 4 Minutemen, 2 Regulars, 1 Light Artillery, 1 Artillery | ours would count 6 (ARMS, militia excluded); to check | `together/t02` |
| Shipyard | cargo ships and warships in separate groups; holds shown on the Trade screen only | FR-1118, FR-1119, J16 | (owner) |
| Buying between turns | owner wants to choose what to buy and from whom on the market view | FR-1115, J15 | (owner) |
| Hardware sellers | AI nations sell 1 to 4 hardware a turn (rules 10); nothing in the original uses hardware, so it is pure trade goods | no change | (owner) |
| Peace offer | a map of the warring sides and "Warning: Accepting will break our alliances with their enemies"; Reject or Accept | OC-29 (J11): add the alliance warning | `together/t03` |
| Offers between turns | after End Turn each seller's answer to our bids comes as an Offer Sheet: units editable, a "No more offers of X" box, Reject or Accept, the Trade Book shows holds left (14). I rejected a lumber offer that answered your bid: my mistake | FR-1113, FR-1115, J15 | `together/t04` |
| Battle start | "Our forces are attacking the province of Tiksi, defended by the forces of Kem. Do you wish me to deploy the troops for you?" Cancel or OK | parked (battle redesign) | `together/t05` |
| Battle controls | right panel: Next Target (jumps the view to an enemy in range), End Unit's Turn, Retreat All Units, the General's portrait = Auto-Play; the hint shows in the title bar on hover; the field scrolls when the mouse touches its edge | parked (battle redesign) | `together/t06`, `t07` |
| Battle flow | units act one at a time in a fixed order (light artillery, both Regulars, both Artillery); green dots mark where the unit can move (owner), red dots seem to mark ground in enemy range; one shot ends the unit's turn; Kem's 4 Minutemen started in trenches and left them to advance | parked (battle redesign) | `together/t07` |
| Battle tactics | artillery out of militia range wore the defenders down; I moved the light artillery too far forward, it was hit; you finished the battle. Winning with few losses needs infantry screening the guns | parked (battle redesign) | (owner) |

## Gaps (new work)

Impact: P1 = changes how the game plays or is wrong; P2 = missing information or control; P3 = minor. "Rules" cites `docs/rules/<file> §section`. Code paths are under `src/app/`.

### P1

| Id | Area | Original (rules) | Ours now (code) | Live | Roadmap |
|---|---|---|---|---|---|
| OC-01 | World scale | 8 provinces per Great Power, 4 per minor, 120 in all (02 §1) | 4 and 1 (`engine/world/randomWorld.ts:198-206`) | tiles per province | J3, Q-25 |
| OC-02 | Minor defence | fortified capital, e.g. 3 Minutemen + 4 Regulars + 1 Artillery (07 §3, 08 §2) | 3 militia, no fort (`engine/army/startForces.ts:24-26`) | ✅ confirmed (Easy): 3 Minutemen, 4 Regulars, 1 Artillery, fort; other provinces 3 Minutemen | J3, Q-25 |
| OC-03 | Ships | Paddlewheeler (8 holds), Freighter; 8 warships from Frigate to Dreadnought (06 §3, 08 §6) | Trader, Indiaman, Clipper (max 4 holds), Frigate, Ship-of-the-Line (`definisions/ships.ts:5-26`); Paddlewheels, Advanced Iron Working, Steel Armour Plate, Marine Engineering, Improved Range-Finding unlock nothing (`definisions/technologies.ts`) | Freighter and warship costs | J1 |
| OC-04 | Forts | levels 1 to 3 ($5,000 / $7,500 / $10,000), level 2 needs Bessemer, 3 needs Large Artillery, a free gun per level (03 §6, 08 §4) | level 1 only (`engine/orders/queries.ts:202`, `engine/systems/developmentSystem.ts:128`); combat already scales with level (`definisions/combatRules.ts:16-18`) | no | J2 |
| OC-05 | Holds | each offer capped at the holds, spent by real deals (06 §2, §3) | bids and offers together capped when placed (`engine/orders/tradeOrders.ts:45`) | no | J4, Q-26 |
| OC-06 | Council nominees | chosen from interior, diplomatic and military strength (01 §4) | score + 100 x provinces + 10 x military (`engine/council/council.ts:53-63`) | weights unknown (gaps E1) | J5 |
| OC-07 | Engineer | cannot start a depot or port the turn he moves; laying track is the move itself (03 §1; owner 2026-12-11) | same (`engine/orders/validate.ts` checkActor) | ✅ matches | no work (J6 stays removed) |
| OC-47 | Council timing | first meeting in Winter 1825, ten years in, about turn 41 (live, pass 4); rules 01 §4: about every 10 years | first meeting at turn 10, then every 10 turns (`definisions/council.ts:6-7`) | ✅ first meeting seen | J5 |
| OC-08 | Tech gates | every resource level needs its invention; 2 start techs (09 §1-2) | gates off in new games (`engine/newGame.ts`, `researchGates = false`); 5 start techs, the Iron Railroad Bridge gift included (`definisions/technologies.ts:50`) | no | D5, Q-21 (answer Q-21; also decide whether the bridge gift stays) |

### P2

| Id | Area | Original (rules) | Ours now (code) | Live | Roadmap |
|---|---|---|---|---|---|
| OC-09 | Start kit | per level; Easy, live: $10,000, 4 holds, 2 civilians, mills built, small stock incl. paper and fabric (Q-27) | 7 civilians incl. a Driller, raw stock only, no paper or fabric (`engine/world/startWorld.ts:22-38, 122-130`) | done | J7, Q-27 |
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
| OC-41 | Civilian panel | selecting a civilian shows, for the whole country, how many tiles it can work and of which resources (Prospector "Search in", Farmer cotton 1, grain 2, fruit 2; original/05) | tile info only for the selected tile | J12 |
| OC-42 | Order feedback | HUD buttons say "Give Transport Orders (no new orders yet)"; a "Civilian Report" shows the job and "Time to completion" with Rescind / Confirm (original/13); city food icons say "Needed 4, Transporting 7" | no per-turn order status on the HUD buttons | J12 |
| OC-43 | Relations after a war on a minor | original (live, Easy): only the victim's neighbours turned worse (Bruhr, Kathay, Dedge), other minors and the Great Powers unchanged (rules 07: four geographic families); ours: every other minor loses 5 points | `definisions/diplomacyRules.ts:44-45`, `engine/systems/diplomacySystem.ts:381` | J11 |
| OC-45 | Join the Empire | original (live, Easy): the invitation can be placed at any relation and the minor refuses it in the newspaper; ours refuses the order below dark green | `engine/orders/diplomacyOrders.ts:107-108` | J11 |
| OC-46 | Trade with minors | original (live, Easy): minors without our consulate (Zinlu, Loke) bought our clothing and furniture; ours blocks trade with a minor until we have a consulate there | `engine/market/partners.ts:182-200` | J8 |
| OC-44 | Start militia | original (live, Easy): 3 Minutemen per Great Power province; ours: 4 | `definisions/regiments.ts:211` | J7 |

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

## Still to check live (next session)

Back up `Save\` first, and pick the level on the setup screen explicitly (Introductory is preselected). Normal's start kit, capital ring levels (OC-13), an inland depot without a depot on the port tile (OC-14), ten turns of prices and relation steps (OC-11, OC-20), Shipyard and Armoury cards (OC-03, gaps D1, D2, H7, H9).

## Original screens (`original/` = pass 1, believed Introductory; `original/easy/` = pass 2, Easy; patched v1.1, 640x480)

01 new-game setup (Introductory selected) · 02 select the city site · 03 Imperial Times at the start · 04 map with $50,000 · 05 Farmer panel · 06 city and steel mill · 07 Capitol (8 provinces) · 08 Board of Trade at the start · 09 three offers above the holds · 10 Diplomacy Information · 11 Civilian Units book (F5) · 12 Engineer panel and prices · 13 Engineer lays track on the move · 14 alliance offer · 15 Deal Book after turn 1 · 16 Transport · 17 Board of Trade on turn 2.

`intro/` (pass 4, Introductory): i01 alliance offer from Haxaco · i02 Council Projection in 1820 · i03 Council of Governors, Winter 1825.

`together/`: t01 market between turns (hardware: offering and bidding nations); t02 our fleet blockading Kem City; t03 peace offer; t04 offer sheet between turns; t05 battle deploy prompt; t06, t07 battle for Tiksi.

`easy/`: e01 setup (Introductory is the default) · e02 Easy map, $10,000 · e03 civilians · e04 Board of Trade · e05 mills built · e06 Diplomacy Information · e07 overtures with a consulate placed · e08 embassy refused · e09 war placed · e10 grants map · e11 grant refused · e12 trade policies · e13 army list · e14 capital army · e15 war declared (newspaper) · e16 scouting report · e17 defender prompt · e18 battle field · e19 Province Taken · e20 battle report · e21 embassy $5,000 · e22 relations after the war · e23 Attack Failed · e24 peace and pact (newspaper) · e25 relations after peace · e26 help menu.

These are screenshots of the original for comparison only; nothing of its art goes into the game.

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