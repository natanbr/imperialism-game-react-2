# Architecture

How the code is built. Rewritten 2026-11-03 for M1 (headless core); each later milestone added its parts, M12
("honest game") on 2026-11-16 (the sections "Saving and loading" and "M12: the screens tell the truth" below). Goals and milestones:
`docs/REVIVAL_PLAN.md`. Rules of the original game: `docs/rules/README.md`. How work runs:
`docs/FLOW.md`. Requirements: `docs/requirements.md`.

## Overview

A web remake of Imperialism (1997): Next.js 15, React 19, TypeScript strict, Zustand, Vitest,
Playwright. The code has three layers, and each one only depends on the one below it:

```
components/, hooks/        React: read the store, build Orders, call submitOrder / advanceTurn
        |
store/                     Zustand: one GameState (`game`) plus UI state
        |
engine/                    headless game core: Orders, validation, turn resolution, systems
```

The engine never imports React, Zustand, Next, the store, components or hooks, and never uses
DOM globals, `Math.random` or `Date.now`. An ESLint rule enforces this for `src/app/engine/**`
(`eslint.config.mjs`, tested by `tests/engine/lintGuard.test.ts`).

### M17 sea war and reach

The Shipyard reserves hull costs from the catalogue in `definisions/ships.ts`. Commissioning creates operational ships in `GameState.fleets` after combat. Each nation indexes its own squadrons. Merchant holds continue to belong to its merchant marine.

`engine/navy/approaches.ts` labels connected ocean hexes. A port or home berth has one outlet. A fleet Order moves a squadron on that sea, establishes a site on a later turn, or brings it home. The interception phase settles movement and public engagements before land combat. The combat and freight phases use the resolved positions. Ports connected independently by rail can continue collecting.

Army Orders store the selected transport mode on existing per-regiment intents. The engine checks capacity on edit and dispatch, then sends qualified troops through the normal march or battle. Rail uses in-service cars and leaves the goods allowance intact. The scripted defender examines public port threats after its existing commitments. Optional mission and site fields allow older saves and their historical Orders to use the same turn loop.

### M16 technology

The catalogue in `definisions/technologies.ts` records the manual's first year, prerequisite IDs, price and effect. The clock in `engine/technology.ts` scales the historical years to the saved game's turn limit. `TIME_CONFIG.TURN_LIMIT` remains the single default for future game lengths.
Each Great Power owns its `Nation.technologies`. The two order kinds reserve or refund the price immediately. The technology phase grants the pending IDs at End Turn, and the invention news lists public releases. Rail, civilian recruitment, refinery and ship construction check the acting nation's holdings. The version-1 loader copies the old shared purchases into independent lists, including any legacy oil permission.
Version-1 saves retain the original order log and record the turn and count of orders already applied when the rules change. For a campaign whose history would diverge under current rules, `store/sessionReplay.ts` replays from the historical position, including partway through a turn. The localStorage slot holds the current game and only the differences needed to reconstruct that position. Continue also accepts earlier saves containing a full checkpoint.
The loader fills historical news reports from the same invention calendar as the turn engine, so Continue shows the releases for the turn being opened.
The Capital Technology dialog lists releases, ownership and prerequisites and submits orders through the store. Development permissions and computer technology purchasing are parked pending balance decisions.

## M15 people and ships

The Capital submits `setUniversity` and `setShipyard` with the total requested for each type this turn.
The order handlers reserve costs immediately and return the difference when a count falls. A pending
civilian disband reserves that worker on the map. The Shipyard phase commissions ships after recruiting
and after market settlement. The University phase places graduates and returns surviving disbanded
civilians to industry after the meal, ready for next turn. Both queues and the disband flag survive save/load.

Merchant fleets retain their hold count for version-1 saves. The ships table specifies the cargo and
materials per type. A nation tracks its own settled cargo use over the last four trade phases. The
continent planner uses that history when ordering a ship. The map and ordinary collection and market
systems supply horses from a level-zero ranch owned by each Great Power and a third ranch in Arvelia.

## Folders

```
src/app/
  engine/                  the headless core (no UI imports)
    index.ts               public API: Order types, validateOrder, applyOrder, tryApplyOrder,
                           resolveTurn, newGame, scriptedPlayer, GameEvent, seasonOf, labourOf,
                           migrantCap, foodForecast, railLinksOf; since M5 WORLDS, the country and
                           province queries, transferProvince, pairKey, relationLevel, intentOrder; since M12
                           hasLandRoute, collectingHub, beatenInWar
    newGame.ts             the start state: Spring 1815 on a world of WORLDS (default "two-islands"),
                           START_TECHNOLOGIES, rail networks built, start diplomacy, no intents; on a
                           world with provinces the FR-203 start forces (army/startForces.ts)
    army/armies.ts         M8 (FR-204): reads of state.armies (armiesOf, armyAt, findRegiment, forceSize,
                           strength, strengthIn, upkeepOf, capitalProvinceOf), the screens' helpers
                           (armyMarkers, regimentStatus, marchTargets, recruitingOf, freeWorkersOf;
                           pendingArmyOrders and beforeRecruiting, FR-263, FR-264), and
                           the edits orders and phases share (raiseRegiments, placeRegiments,
                           removeRegiments, mapRegiments, withRecruiting), which keep one army per country
                           per province
    army/upkeepForecast.ts FR-261: the upkeep End Turn will charge and the cash it will find (after the standing
                           locked grants and what this turn's bids cost above their reserve, FR-392); `shortBy`
                           and `regimentsLost` (the newest first, FR-393); `extraSpend` for money not yet
                           ordered (FR-422); upkeepIn, one province's share (FR-266)
    army/startForces.ts    FR-203: field army, militia, capital forts, extra horses
    calendar.ts            seasons; the year advances after winter; yearOfTurn (the year of any turn)
    council/council.ts     M10 (FR-290 to FR-294): the Council of Governors as pure queries: isCouncilTurn,
                           nextCouncilTurn, councilStanding, councilNominees, councilVote (ballots, rows, the
                           winner), councilMeeting (what resolveTurn calls), councilCell, abstainedProvinces;
                           an abstaining ballot says why (`abstention`, FR-310), so the screen explains a
                           meeting from its event; standing ties in intentOrder of the state's turn (FR-309); numbers in
                           definisions/council.ts, types in types/Council.ts.
                           J5 (FR-1156 to FR-1161): councilProjection (interior + diplomatic + military strength);
                           councilSchedule(state) is the calendar (turn 10 every 10; `COUNCIL.original`, turn 41
                           every 40, for a game marked `GameState.originalCouncil`, set by newGame, kept by
                           saves (persistence.ts) and replays (sessionReplay.ts)); the marker also makes
                           councilStanding the projection. UI: components/council/BallotMap.tsx draws a
                           vote screen's flag per voting province (`BallotMap`, FR-1161). Random size "original"
                           (FR-1144, 7 Great Powers x 8 provinces, 16 minors x 4) is New game's default
                           (`NEW_GAME_WORLD`); the store's first game stays the continent (`APP_WORLD`)
                           `GameState.originalRules` (FR-1560) is one list for the small original rules, read by
                           `playsRule`; New game begins with `NEW_GAME_ORIGINAL_RULES` (newGame.ts); the systems of
                           two that are off: systems/capitalRingSystem.ts, systems/randomEventsSystem.ts
    rng.ts                 seeded RNG: createTurnRng(seed, turn); RNG_STREAMS and createStreamRng
                           for the per-system streams (FR-150)
    diplomacy/relations.ts the diplomacy state (FR-151): pairKey, startDiplomacy, relationOf,
                           relationLevel, RELATION_SWATCHES
    diplomacy/queries.ts   M6 reads: warBetween, warActive (for the M9 attack rule), hasLandRoute (M12, FR-406),
                           diplomacyIntentsOf (this turn's, with cost), proposalsOf,
                           pendingProposalsFor, proposalAnswer, militaryStrength (FR-174, FR-204:
                           `strength` of all the country's regiments); minorFamily (J11, FR-1163): the 3 nearest
                           other minors by capital distance (ties by id), the only minors a war on a minor moves
                           under rules "j11"
    diplomacy/scriptedAnswers.ts  FR-174: acceptsAlliance, acceptsPeace, losingWar; M12 (FR-408): beatenInWar
    orders/                Order.ts (union + RejectReason), validate.ts, apply.ts,
                           industryOrders.ts (production, expansion, cars, training, migration),
                           diplomacyOrders.ts (the five diplomacy orders: validate and apply),
                           armyOrders.ts (setRecruitment, moveArmy, cancelArmyMove, disbandRegiments,
                           cancelDisband),
                           queries.ts (read-only lookups and construction-site rules)
    industry/              labour.ts (labourOf: total, committed, free), industryState.ts
                           (createIndustry, buildingOf, migrantCap), foodForecast.ts (the meal
                           this turn would serve)
    world/                 twoIslands.ts (the 24x16 two-island map as a text template,
                           CAPITAL_SITES), startWorld.ts (START_FOUNDINGS, foundNation, settleIsland, civilians,
                           START_TECHNOLOGIES), worlds.ts (WORLDS: "two-islands", "continent"),
                           continent.ts (the minor land, MINOR_FOUNDINGS, the province split),
                           countries.ts (countryName, isGreatPower, countryOfTile, minorNationAt),
                           provinces.ts (provinceOf, provincesOf, adjacentProvinces, transferProvince),
                           originalStartKit.ts (J7, FR-1235 to FR-1238: withOriginalStartKit, the original's Easy start
                           behind the game marker `originalStartKit`; off in New game while card Q-27 is open)
    turn/                  resolveTurn.ts, phases.ts (TURN_PHASES), context.ts (TurnContext, GameEvent),
                           intents.ts (intentOrder, byIntentOrder, addIntent, dropResolvedIntents)
    systems/               one file per turn system, each (state, ctx) => state; logisticsSystem.ts also
                           exports transportShipments and collectingHub (M12, Transport below)
    map/mapHelpers.ts      neighbours, adjacency, rail sites
    ai/scriptedPlayer.ts   a Player is (state, nationId) => Order[]; after the civilians' orders it calls
                           planFinalTransport (a rail finished this turn joins a hub before logistics)
    ai/economy.ts          the scripted player's economy: transport, training, cars, expansion, run, trade;
                           M12: priorityPlan, collectedAtLogistics, planFinalTransport (the transport plan
                           under exact amounts, FR-389, FR-405); D2: planLabour and planPowerPlant (the Power
                           Plant's labour and fuel, FR-1033, FR-1034), offerSurplus (FR-1031), foodRailFloor (FR-1035)
    ai/railPlan.ts         read-only rail and tile planning: depot sites, rail paths, tilesByReach; D2:
                           foodRailCost, the price of the first rail section when it joins a food depot (FR-1035)
    ai/players.ts          PLAYERS (controller -> Player) and computerOrders(state) (FR-099)
    ai/diplomacy.ts        the scripted player's peace offers when losing a war (FR-174, FR-408) and, M13, once
                           it holds the province its war on a Great Power was for (FR-489)
    ai/scriptedArmy.ts     M8 (FR-213): armyThreat, planGarrison; M13: wantedRegiment (FR-482, FR-483) and
                           upkeepReserve (moved from scriptedPlayer.ts, which re-exports it)
    ai/scriptedWar.ts      M9 (FR-228, FR-274): the campaign; M13: campaignRecruit, a Great Power target from
                           turn 20 (FR-488), one province then no further attack (FR-489)
    ai/scriptedPartners.ts M7 (FR-245): planConsulate, partnerSupply, partnerDemand (its bid and offer caps)
    ai/scriptedInfluence.ts M13 (FR-490, FR-542): embassy saving, pacts and grants before a Council. The
                           one engine/ai file that reads the council code (FR-302 narrowed)
    ai/scriptedGreatPowerTrade.ts M13 (FR-493): greatPowerTradeCaps, the bids and offers toward the other
                           Great Power from last turn's public orders (FR-491); D2: `supply` (their offered raw
                           inputs, FR-1032) and `wanted` (their bids, which its surplus answers, FR-1031)
    ai/computerSettings.ts D1 (FR-918, FR-919): COMPUTER_SETTINGS, the computer's knobs, one row per difficulty
                           level, and computerSettings(state), the row of the game's level (Normal for an old
                           save); every other engine/ai file and diplomacy/scriptedAnswers.ts read their knobs there
    ai/warFleet.ts         D4 (FR-1014, FR-1015): warshipsWanted, warshipsHeld, warshipShortfall: the Frigates the
                           computer wants beyond coastal defence (a war fleet, the contest of a hostile squadron);
                           economy.ts orders them (planWarships) and its run makes their materials (FR-1016)
    ai/scriptedAlliances.ts D3 (FR-1024 to FR-1026): commonThreat, allianceOffer, joinEmpireOrders, planOvertures:
                           the computer's alliance offer against a common threat (one alliance each) and its
                           Join the Empire request; planned by scriptedPlayer.ts after its peace offers
    ai/scriptedTechnology.ts D5 (FR-1000, FR-1001): planTechnology, the computer's invention purchase by value
                           (inventionValues, wantedInvention, researchSaving); a no-op in a game without the
                           research rules marker
    market/                market.ts (the world market, nextPrices), partners.ts (M7 reads: marketModeOf,
                           minorOffers, minorDemand, partnerTieOrder (M12), partnerRanking, favouritePartner, tradeBarrier,
                           settledTradeBarrier, diplomacyAfterThisTurn, boardOfTrade; M13: lastTradeOrdersOf,
                           bidSellersOf; D7: minorMarketPressure; J21, FR-1263, FR-1267: tradesWithoutConsulate, true in a
                           game marked `tradeWithoutConsulate` from rules "j21", and plannedTradeBarrier, the old consulate
                           barrier the computer plans by), settlePartners.ts (the "partners" deals;
                           `dealPrice`, FR-189), offerSheet.ts (FR-1521, FR-1525: what a sheet shows and the
                           minister's advice), dealBook.ts (FR-244 data), marketRound.ts (J15, FR-1181/1182: the
                           `trade-round` event's pages, marketRound, marketRoundOf), minorMarkets.ts (D7, FR-1005 to FR-1010:
                           livesMinors, growthFactor, the price answers, withMinorGrowth; numbers in
                           definisions/minorMarkets.ts), holds.ts (J4, FR-1228 to FR-1231: holdsSpentByDeals, true on a
                           province map in the partners market from rules "j4"; bidHoldsOf, the holds the bids leave)
  store/
    rootStore.ts           createGameStore(options) and the app's useGameStore
    gameSlice.ts           game, activeNationId, lastRejection, eventLog, orderLog, submitOrder,
                           advanceTurn, endTurn (the locked End Turn of the button and the key "n"),
                           startNewGame, restoreGame, saveFailed; the type `GameSession` (what a save holds)
    persistence.ts         M12 (FR-357 to FR-363): the one save slot in localStorage (readSave, writeSave,
                           startAutosave, the How to play flag); only page.tsx uses it ("Saving and loading")
    controls/              UI slices: tile selection, camera (and `zoom`), overlays, dialogs, the map's
                           status line (`mapStatus`) and the spend question (`pendingSpend`)
    selectors.ts           memoized selectors (reselect); selectClickCursors: the cursor of every tile for the
                           selected civilian (M12)
  components/              React components; gameText.ts (display text: orders, refusals, news,
                           commodity names, the date, the food warning), railSegments.ts (map overlay),
                           Modal.tsx (the one modal dialog every game dialog is built on, FR-236);
                           M12: SavedGameDialog.tsx and HowToPlay.tsx (mounted by page.tsx), ConfirmSpend.tsx
                           and MapStatus.tsx (mounted by MapView), tileSiteText.ts (what Tile Info says about a
                           site: price, reason, spend and cancel questions, the collection line; no React),
                           Tile/TileFort.tsx (the fort mark), gameText.ts `tilePlaces` and `PlaceOf` (a news
                           line's province)
    capital/               the capital dialog's parts: capitalView.ts (what it shows, no React),
                           ProductionCard, LabourPanel (LabourBar, TradeSchoolPanel, CapitolPanel),
                           FreightCars, UniversityPanel, ShipyardPanel, Capital.module.css
    market/                the market dialog's view (marketView.ts, no React) and the CSS module
                           shared by MarketModal, BoardOfTrade, DealBookModal and GameOverModal;
                           M7: BoardOfTrade.tsx and boardView.ts (the Board of Trade, no React in the
                           view), Stepper.tsx ("− n +", both market dialogs), dealBookView.ts (the Deal
                           Book's ledger lines from the engine's dealBook); J15: MarketBook.tsx and
                           marketBookView.ts (the Market book of a round, FR-1184), shown by MarketRoundModal.tsx
                           between turns and by the Board's "Market" tab
    diplomacy/             the Diplomacy screen's parts: diplomacyView.ts (rows, controls with their
                           refusal text, the refusal lines, grant and policy buttons, the Accept Offer
                           sentence; no React), worldMapView.ts (the five screens, each country's
                           fill, words and badges per screen; no React),
                           iconNames.ts (which picture stands for what; no React), DiplomacyIcons (the
                           pack's paintings, FR-1760), armedAction.ts (the grant on the pointer and where
                           it can go, FR-1764; no React), countryPageView.ts (the steps of friendship, war,
                           the goods of a country's page; no React), CountryPage (Information, Treaties,
                           our own page), GrantsPage, TradePage, whoTradesView.ts + WhoTrades (trade by
                           good, FR-1766), MilitaryPage beside MilitaryMap (militaryMapView.ts,
                           seaChart.ts: the sea regions' lines, FR-1692; no React), SubjectBand (the world as
                           another country sees it), PageHeader,
                           ScreenTabs, DiplomacyWorldMap (the SVG map), CountryList (the list's popup),
                           CountryDetails (feelings, facts, questions, offers),
                           CountryPage.module.css (the page), DiplomacyScreen.module.css (frame, case, map),
                           Diplomacy.module.css (shared parts, also used by AcceptOfferModal)
    army/                  M8: armyView.ts (the map markers by seat tile, the march arrows in map pixels,
                           the Army screen's rows and its
                           March / Disband controls with their refusal text; no React), armouryView.ts
                           (the Armoury's regiments, no React; rendered by city/UnitGrid), Army.module.css
                           (ArmyModal, ArmouryModal);
                           the markers themselves are Tile/TileArmy.tsx
  hooks/                   React hooks; tileClickOrders.ts (what a tile click asks for, its status text, its spend
                           question and the cursor table `clickCursors`, no React); useMapKeyboard.ts (M12:
                           "+", "-" and Escape on the map, and the zoom step `zoomBy`)
  workers/                 per worker type, the action it offers on a tile (map cursor and click)
  types/                   GameState, Tile, Worker, Nation, Industry, jobs, ...
  definisions/             rule tables: prices (workPrices), durations (workerDurations, the only
                           one), recipes and worker costs (ResourceConversions), buildings
                           (industryBuildings), terrains, resources, diplomacy numbers
                           (diplomacyRules: overture costs, grant sizes and points, war effects,
                           the scripted answer thresholds)
  testing/                 test fixtures only: worldInit (5x5 test world), mockNation (two nations)
  constants/, styles/, utils/
tests/
  engine/                  orders, turn, systems, determinism, two nations (npm run test:engine)
  store/                   the store: shape, submitOrder, advanceTurn, what reaches the engine, the save slot
                           (persistence.test.ts: the autosave, the Saved game dialog, How to play)
  ui/                      click policy, display text, the "UI only submits orders" scan, and
                           component tests (*.test.tsx, jsdom + Testing Library): capital dialog
                           order dispatch, warehouse dialog, HUD, market dialog, score and
                           game-over screen
  workers/                 the miner's possible actions and job starts
e2e/                       Playwright smoke suite (cursor icons, three turns played, canned food
                           ordered in the capital, a sale on the market, 40 turns to game over;
                           SCREENSHOT_DIR saves the M2 and M3 screenshots); m12-save, m12-dialogs, m12-map and
                           m12-money cover the M12 screens
```

## Game state and UI state

`GameState` (`types/GameState.ts`) is the whole game as the engine sees it: turn, year, `seed`,
`worldId`, the Great Powers (`nations`), the minor nations, provinces, diplomacy and intents (M5,
below), map, transport network and allocations, technology, and `difficulty` (set to "normal" by `newGame` and read
nowhere: no rule depends on it yet, FR-441). It holds game data
only (FR-018).

### Worlds, countries and the v2 seams (M5)

- **Worlds** (FR-144): `newGame({ seed, turnLimit, world })` builds a key of `WORLDS`
  (`engine/world/worlds.ts`); `newGame(seed)` is `newGame({ seed })`. The engine's default is
  `"two-islands"`, the v1 start, so every v1 call, fixture and baseline is unchanged; the store
  (`APP_WORLD` in `store/gameSlice.ts`) starts `"continent"`, and `startNewGame({ world })` picks one.
- **The continent** (FR-145): the two-island start (Great Powers founded on the two-island map first,
  because settling floods an island over land) plus the channel land of four minor nations: Arvelia,
  the one land bridge, and the islands Sundmark, Lorran and Pellis.
- **Countries** (FR-146): a country id (`CountryId`) is a Great Power (`state.nations`) or a minor
  (`state.minorNations`: id, name, capital tile, `colonyOf?`, the one home of the colony relation;
  `Nation` has no colony list). A minor has no treasury, warehouse, industry, civilians or controller
  and gives no orders, so every system and view that iterates `state.nations` sees the Great Powers
  only. `countryName`, `isGreatPower`, `countryOfTile`.
- **Provinces** (FR-147, FR-148): each land tile of a world with provinces has `provinceId`;
  `state.provinces` holds id, name, owner (a country id), seat tile and tile ids. Land changes hands
  only through `transferProvince`, the one writer of `ownerNationId` after `newGame`, so its read
  sites keep meaning "owned by this Great Power"; a minor's tiles have none (so they are closed to
  Great Power civilians, FR-149). The migrant cap counts `provincesOf(state, nationId)`. A minor's
  capital keeps the Capital terrain when it changes hands, so the rules that mean "this nation's own
  capital" ask `isGreatPowerCapital(state, tile)` (`orders/queries.ts`: the depot rule, the scripted
  player's hubs and reach); a depot site is blocked only by its own country's capital, depot or port.
- **Diplomacy** (FR-151): `state.diplomacy[pairKey(a, b)]`, one entry per pair with at least one
  Great Power: points 0 to 89 (level floor(points / 10) on nine swatches), consulates, embassies,
  pact, alliance, war (`{ aggressors, since, captures?, lastPeaceOffer? }`), boycotts, subsidies,
  locked grants, and `startTreaties` on a Great Power pair while its consulates and embassies are
  the ones of the start (a war between the two removes it; FR-240).
- **Intents** (FR-152): an order that involves a second country (M6 to M9) stores an intent with
  `addIntent`; a phase resolves the turn's intents nation by nation in `intentOrder(state, turn)`
  (founding order rotated by the turn); `resolveTurn` drops the resolved turn's intents after the
  phases. `Intent` is the stored shape (`kind` a string); each milestone narrows its own kinds
  (M6: `DiplomacyIntent` in `types/Intent.ts`).

### Diplomacy (M6)

- **Orders** (FR-161, FR-162): `proposeOverture` (consulate, embassy, pact, alliance, war, peace),
  `giveGrant`, `setTradePolicy`, `withdrawOverture`, `answerProposal` (`orders/diplomacyOrders.ts`).
  Each stores an intent and changes nothing of the target; a consulate ($500), an embassy ($5,000)
  and a grant are paid when ordered and refunded in full on a withdrawal.
- **The phase** (`systems/diplomacySystem.ts`, FR-163 to FR-173): the turn's diplomacy intents by kind
  (peace, war, consulate, embassy, pact, alliance, grants then the locked repeats, trade policies),
  each kind in `intentOrder`; every intent is checked again and fails with its cost refunded
  (`overture-failed`). It runs before the trade phase, so a consulate or policy counts in that turn's
  trades. It works on its own copies and draws no random number.
- **Proposals** (FR-166): an alliance or a peace to a human Great Power becomes `state.proposals`
  (`{ id, fromId, toId, kind, turn }`, optional on a hand-built state, read through `proposalsOf`),
  answered with `answerProposal` on the next turn; one still open at that End Turn is refused and
  removed. A scripted Great Power answers by `scriptedAnswers.ts` (FR-174) in the same End Turn; a
  minor always accepts peace.
- **Relations** (FR-168, FR-172): grants, a pact and wars move the points (trade deals too, in the trade
  phase, FR-191);
  a war's effects are summed per pair and clamped once, so the declarations' order changes nothing;
  `relation-changed` is emitted once per Great Power of a pair whose level moved in the phase, with
  `wars` (`{ aggressorId, targetId }`) when declarations of that phase moved the pair (FR-239).

### Armies (M8)

- **State** (FR-204): `state.armies`, at most one army per country per province
  (`{ id: "army-<owner>-<province>", ownerId, provinceId, regiments }`), a regiment
  `{ id: "regiment-<n>", type, name, health, movedOnTurn? }`. A higher id is a newer regiment; names are
  ordinals per owner and type (`state.regimentsRaised` counts them). `Nation.recruiting` holds this turn's
  recruits. The regiment table and the M8 rule numbers are `definisions/regiments.ts` (FR-199).
- **Orders** (`orders/armyOrders.ts`): `setRecruitment` pays at once and gives back on lowering, like
  `setProduction`; `moveArmy` and `disbandRegiments` store an intent (`army-move`, `disband`), one per
  regiment (a later order replaces the earlier); `cancelArmyMove` takes regiments out of the moves and
  `cancelDisband` out of the disbands. `setRecruitment` and the End Turn refund share `withRecruiting`
  (`army/armies.ts`). A march into another country's province is refused (`not-at-war`) unless a war with it
  is active; then it is an attack (M9, below; M8 refused it with `attack-not-available`, now gone).
- **Phases** (`systems/armySystem.ts`, `systems/combatSystem.ts`): after trade the disbands (FR-207), then
  the upkeep, $25 per arms point, disbanding the newest regiments when the treasury cannot pay (FR-202);
  in the combat phase the marches resolve together and the regiments that did not move heal 10 (FR-206,
  FR-208); after it the recruits join in the capital province, or are refunded (`recruits-refunded`) when
  the nation no longer holds it (FR-201). None draws a random number; a world without armies (two-islands)
  passes every one unchanged.
- **Upkeep forecast** (FR-261, `army/upkeepForecast.ts`): what the upkeep step will charge after this turn's
  disbands and the cash it will find after the standing locked grants; the Army screen, the Armoury and the
  HUD (`HUD/UpkeepWarning.tsx`, `selectUpkeepForecast`) show it and warn while it is short.
- **Scripted player** (FR-213): it never moves or disbands; under a threat (`armyThreat`) it recruits 1
  Regulars a turn, its run makes the armaments first, expansion leaves their steel and the world market
  gets none of its 2; it never spends below `upkeepReserve` (`ai/scriptedPlayer.ts`: two turns of upkeep,
  in the last 8 turns every turn's left).
- **Screens** (FR-210 to FR-212): `selectArmyMarkersBySeat` (`store/selectors.ts`, on `components/army/armyView.ts`)
  gives MapView each seat tile's markers; `Tile/TileArmy.tsx` draws them half over the seat's left edge (ours
  are buttons that call `showArmy(provinceId)` (`HUD/orders/ArmyOrders.tsx`, FR-1305): the army shows in the right pane, whose Details calls `openArmy(provinceId)`, store flag `armyProvinceId`). `ArmyModal.tsx` (the Army screen)
  and `ArmouryModal.tsx` (store flag `isArmouryOpen`, opened from the capital dialog on a world with
  provinces) build `moveArmy`, `cancelArmyMove`, `disbandRegiments`, `cancelDisband` and `setRecruitment` and
  ask `validateOrder` first: a control it would refuse is disabled, its reason beside it and as its description.
  This turn's own orders show on the map before End Turn (FR-263): `selectMarchArrows` (`marchArrows`) gives
  MapView one dashed arrow per pair of provinces, drawn in its own SVG overlay at z-index 4 (above the tile
  icons and civilians, below the markers), and a marker with regiments to disband carries "−1". Marches both ways
  between two provinces each keep 10 px to their own right (FR-270). The marker's centre is copied from
  Tile.module.css into `armyView.ts`; e2e/m8-armies.spec.ts measures the arrow ends against the drawn markers (FR-271).

### War (M9)

- **Attacks** (FR-216): `moveArmy` into a province of a country at war (war active) stores an `attack` intent
  (`targetId` = the province's owner); `cancelArmyMove` takes back marches and attacks; peace drops the attacks
  (FR-169). `regimentStatus` reads "attacking", `pendingArmyOrders` lists `attacks` beside `marches`.
- **Battles** (`systems/combatSystem.ts`): marches first (FR-206), then one battle per attacked province in id
  order, then healing (not for a regiment that moved or fought, `foughtOnTurn`). The round model is
  `army/combat.ts` `fightBattle` (pure, fed `ctx.rngFor("combat")` only; numbers in `definisions/combatRules.ts`);
  regiments leaving a battlefield (attackers home, routed defenders) are placed after the last battle, so none
  fights twice a turn. Every battle is fought before any capital falls: the falls of the capitals taken in the
  phase apply after the last battle, in the winners' `intentOrder` (`fallCapital`), so crossing strikes on both
  capitals go to the first in `intentOrder`. Each battle emits `battle-resolved` with the whole report
  (`types/Battle.ts`) and the province it took, then the falls' events.
- **Conquest** (`army/conquest.ts`, FR-222 to FR-224): `takeProvince` moves the land (`transferProvince`), clears
  rail, depots, ports and jobs, sends the old owner's civilians home and records the capture in the war; a fallen
  Great Power's capital takes all its land and regiments and ends its wars (`nation-fallen`); a minor's makes it
  a colony (`colonyOf`, `minor-colonised`), which trades with its owner alone at max(start price, P), and to
  which no overture, grant or policy is valid (reason "colony"); a colony passes with its capital province, and a
  fallen Great Power's colonies pass to its conqueror.
  `resolveTurn` ends the game when one Great Power is left (`gameOver.reason` "conquest", `conquestWinner`).
- **Screens' reads**: `battleEstimate`, `defendersOf`, `attackTargets`, `attackStatus` (`army/combat.ts`);
  `battleFrames`, `battleOutcome`, `battlesFoughtBy` (`army/battleReport.ts`).
- **Scripted war** (`ai/scriptedWar.ts`, FR-228, FR-274 which replaces FR-229): the capital keeps its oldest 4 arms; at war the field
  attacks at an estimate of 1.5 or more and otherwise marches toward the province facing the strongest enemy;
  at peace from turn 10 a campaign on the weakest bordering minor raises Cuirassiers (tuned, journal M9) through
  the garrison's recruit (`armsWanted` in `ai/scriptedArmy.ts`), declares war at twice its defence and attacks.
  With such a field army the upkeep reserve (`upkeepReserve`, FR-275) rises one turn of upkeep a turn from turn 28.
- **War screens** (UI, FR-230 to FR-233): React-free views in `components/army/` (`attackView.ts`, `battleView.ts`,
  `armyView.ts`'s `attackArrows` and `attackScreenControl`) read the engine and word it; `AttackModal.tsx` sends the
  attack as one `moveArmy`, `BattleModal.tsx` replays a report from the report alone and builds no order. The Army
  screen's ticks are the store's `armySelection`, kept when it closes, so a map click on a bordering enemy province
  opens the Attack screen (`attackPlanAt`, `hooks/useTileClickHandler.ts`). One dialog at a time (FR-279): the Attack
  screen closes the Army screen, and a plan with `fromArmyScreen` reopens it on close. End Turn queues the battles the player
  fought (`battleQueue`, `battlesFoughtBy`); a battle's news line (`newsItems` in `gameText.ts`) opens its replay.
- **City view** (UI, FR-726 to FR-730): `components/city/cityLayout.ts` lists the capital's plots from the game (the same
  rules as the Capital's cards, pinned by a parity test); `CityView.tsx` is a layer under the top bar, not a dialog, shown
  while the store's `isCityOpen`; a plot calls `openCityTarget`, which opens a dialog (Warehouse, Armoury, Diplomacy for
  the Foreign Office) or `CityBuildingModal.tsx` on the store's `cityBuilding`; the whole Capital opens from the pane's
  Help menu (FR-1401). Its HUD's holds item (FR-1210, FR-1230) is `holdsItem.ts`: the holds the bids leave under rules "j4"
  (`bidHoldsOf`), what offers and bids leave together otherwise (`tradeCapacityOf`). The scene (FR-958 to FR-963) is `cityDevelopment.ts`: the development set's base and one registered
  patch per site at the building's size (`layerLevel`: built capacity on its ladder), each lone plot's label on its layer
  and its picture a click area clipped to its outline; the Capitol's picture is two buttons, its outline cut at the middle
  (`capitolHalves`: Trade School, Foreign Office; FR-1048); the station is the Transport Office (Transport Orders,
  FR-1075) and the train the Railyard, a button over `TRAIN_OUTLINE` (`trainArea`, FR-1076; `cityAreas` lists the
  picture-only plots). `cityArtPreload.ts` fetches and decodes every City picture
  once from the first input on the map and keeps them; the scene shows when what it draws is decoded (FR-1052,
  FR-1053). `CityHud.tsx` is the City's right-hand strip (the three orders buttons, FR-1050; labour and food, read-only).
  The Armoury, the University popup and the Trade School popup share one layout (G4 to G6, FR-1055 to FR-1059):
  `city/unitGridView.ts` (no React) builds per item its picture, stats, cost inputs as "need (left)", price, the count
  ordered and the Orders of its "+" and "−" (validated, with the refusal in words); `city/UnitGrid.tsx` renders the info
  panel and the tiles and sends those Orders. The Capital's Trade School and University sections keep their panels.
  While the City shows,
  `page.tsx` makes the map and the pane `inert` and the map's keys and Ctrl+wheel do nothing.
- **Council screens** (UI, M10, FR-297 to FR-301): `components/council/councilView.ts` words one `council-met` event (the
  table's cells and the provinces behind them, the abstentions and their reasons, the result) from the event alone, the
  player's column first (`playerFirst` in `gameText.ts`, FR-313); `CouncilModal.tsx`
  shows the store's `councilShown` and builds no order. End Turn sets it to the meeting just held; it waits while a
  Battle screen is to be seen, and `GameOverModal.tsx` waits for it, so the order after a turn is battles, Council, final
  scores, one dialog at a time (since M12 Accept Offer waits too, for any open dialog: FR-409, `isDialogOpen`). The meeting's news line,
  the first line of the news (FR-306), opens it again. `HUD/TurnIndicator.tsx` names the next meeting
  (`nextCouncilTurn`, `NextCouncil`) as line 2 of the top bar's turn block (turn and date on line 1, FR-307, FR-466), and
  `CouncilProjection` shows `councilVote(state)` as the projection (`councilProjectionText`, FR-314) in the right pane's
  Nation group (M12b, FR-474); the Council line names it by its fixed id as its `aria-describedby`, also while the group is
  closed.
- **Art pack** (NR-031, FR-272, FR-273): `public/assets/ink-and-wash/` as supplied; `components/art/inkArt.ts` is the
  one table from game ids to its files (regiments, forts, the red attack arrow), `art/ArtPicture.tsx` draws them. A
  march keeps its measured line and head (FR-270, FR-271) in the pack's green; an attack is the pack's own red arrow,
  scaled and turned onto the two markers (`attackArrows` matrix). Their colours are tokens copied from the SVGs.

The store (`store/rootStore.ts`) holds that state under `game`, and UI state beside it:

| Store key | What | Kind |
|---|---|---|
| `game` | the `GameState` | game |
| `activeNationId` | the nation this client plays | session |
| `lastRejection` | `{ order, reason }` of the last refused order | UI |
| `eventLog` | `{ turn, year, events, treasuries }` per resolved turn, last 20 (`treasuries`: each nation's at the turn's start and end, FR-256) | UI |
| `orderLog` | `{ turn, nationId, orders }` per nation per resolved turn, all turns (FR-100) | session |
| `ordersThisTurn` | the active nation's orders applied this turn, logged at End Turn | session |
| `selectedTileId`, `selectedWorkerId`, `hoveredTileId` | selection | UI |
| `cameraX`, `cameraY` | map scroll | UI |
| `isWarehouseOpen`, `isCapitalOpen`, ... | overlays and dialogs | UI |
| `armyProvinceId`, `armyTargetId`, `isArmouryOpen` | the Army screen's province (null: closed), the "March to" entry it reopens on when the Attack screen gives it back (FR-279), and the Armoury (FR-211, FR-212) | UI |
| `armySelection`, `attackPlan`, `battleQueue` | the Army screen's ticks kept on the map, the open Attack screen, the battle reports still to replay (FR-230 to FR-232); End Turn and New game reset them | UI |
| `councilShown` | the `council-met` event the Council screen shows, or null (FR-298, FR-299); End Turn sets the meeting just held, New game clears it | UI |
| `zoom` | the map's zoom, 1, 1.5 or 2 (FR-368); `zoomTo(zoom, camera)` sets it with the camera; a new game keeps it | UI |
| `mapStatus`, `pendingSpend` | the map's status line `{ text, id }` (FR-373) and the open spend question `{ question, price, order, selectTileId? }` (FR-383); a new or restored game clears both | UI |
| `isHowToPlayOpen` | the How to play dialog (FR-430); counted by `isDialogOpen` (`controls/overlaySlice.ts`), which Accept Offer waits on (FR-409) | UI |
| `endTurnLocked` | End Turn ignored for `END_TURN_LOCK_MS` (600) after a turn, so a double click ends one (FR-423) | UI |
| `pendingTurn` | End Turn waiting on an Offer Sheet (FR-1524): the planned orders, the answers so far, the sheet; null otherwise. Never saved: leaving the page returns to just before End Turn. Counted by `isDialogOpen` | UI |
| `saveFailed` | the last autosave write was refused by the browser (FR-363); written by `store/persistence.ts` | session |

Only `game` is ever passed to the engine (tested with spies in
`tests/store/engineBoundary.test.ts`). Display text is derived, not stored: a worker's job text
comes from `workerJobLabel(tile, worker)`, news lines from `eventText(event)`, refusals from
`refusalText(...)` (all in `components/gameText.ts`).

A finished job leaves its tile in the resolution that finishes it (FR-032): jobs carry no
`completed` flags, and the map's "done" pulse reads the last turn's completion events
(`selectTilesCompletedLastTurn` in `store/selectors.ts`).

## Order flow (a player action)

Everything a player can do is an `Order` (`engine/orders/Order.ts`): a union discriminated on
`kind`, each naming its `nationId` and the exact worker, tile or building. 27 kinds today (`ORDER_KINDS`;
M12 added none): the 17 of v1 (moveWorker, moveAndBuildRail, startProspecting, startDevelopment,
startConstruction, moveAndStartProspecting, moveAndStartDevelopment, moveAndStartConstruction,
cancelWorkerAction, setTransportAllocations, changeTransportCapacity (freight cars), setProduction,
expandBuilding, trainWorkers, recruitWorkers, sellCommodity, buyCommodity), the five of diplomacy (M6) and the
five of armies (M8). After game over every order is refused with `game-over`.

```
click / button / slider
  -> hook or component builds Order(s) with nationId = activeNationId
  -> store.submitOrder(order)
       order for another nation?   -> refused: not-owner
       engine tryApplyOrder(game, order)
         validateOrder(game, order) -> { ok: false, reason }  -> lastRejection = { order, reason }, game unchanged
                                    -> { ok: true }            -> game = applyOrder(game, order), lastRejection = null
  <- returns the ValidationResult
```

- `validateOrder` never changes the state and returns a reason from a fixed list
  (`RejectReason`), so the UI and AI players can switch on it.
- `applyOrder` performs the immediate effects: move the worker, start the job, charge the
  treasury or warehouse. A refused order returns the same state object.
- A tile click can try several orders (`hooks/tileClickOrders.ts`): a job on another tile is
  tried as move-and-start, then as a plain move; an engineer moving next to its rail network
  tries rail-on-move first. `submitFirstAccepted` stops at the first accepted order, or at
  `insufficient-funds` (an unaffordable job never turns into a plain move); since M12 it returns
  `{ order, last, firstRefusal? }`, which `clickStatusText` words for the map's status line (FR-374).
  `clickCursors` walks the same orders with `validateOrder`, so a tile's cursor is the picture of the
  order the click would really send (FR-379).
- No component or hook writes the store or calls the engine's apply or resolve functions
  (`tests/ui/uiWritesOnlyOrders.test.ts` scans the sources).

## Turn flow (Advance Turn)

The human's orders take effect when they are submitted, so the turn resolves with no orders from the
UI; the computer nations (controller not "human", FR-099) plan on that state and their orders
resolve with the turn:

```
(HUD Advance Turn, key "n") -> store.endTurn()           ignored for 600 ms after a turn (FR-423) and while a sheet waits
  -> computerOrders(game), planned once and kept in `pendingTurn`
  -> resolveTurnOrAsk(game, orders, us, game.seed)       stops after the trade phase at an offer without an answer (FR-1521)
       an offer: pendingTurn = { orders, answers, sheet }; `game` is untouched; the Offer Sheet asks;
                 store.answerOfferSheet adds an `answerOffer` Order and runs the turn again from its start
       settled:  as below, the answers logged with our orders
store.advanceTurn()                                      (tests and headless runs call this one directly; it never asks)
  -> computerOrders(game)                                engine/ai/players.ts (nation 2: scriptedPlayer)
  -> resolveTurn(game, computerOrders, game.seed)        engine/turn/resolveTurn.ts
       game over already?  return the same state; each given order -> order-rejected game-over
       applyTurnOrders     orders given here, nations in state order (the computer nations')
       TURN_PHASES         development, diplomacy, trade (deals, then prices), disband and upkeep
                           (M8), production (freight cars first), fleet movement and interception,
                           combat, recruits, Shipyard, transportConnectivity, town development, logistics,
                           tradeDelivery (units bought), food, University, technology
       promoteFreightCars  the cars built this turn go into service (FR-101, NR-016)
       resetWorkers        everyone may move again; working only while the job is unfinished
       advanceClock        turn + 1, year + 1 after winter (turn 1 = Spring 1815)
       conquest?           one Great Power left: gameOver reason "conquest" (M9), no Council
       Council?            turn 10, 20, 30, 40 with provinces: council-met on the state after the clock;
                           a winner (7 of 12 with two powers): gameOver reason "council" with the vote and decidedBy (M14)
       last turn?          turn == turnLimit (40): gameOver = { turn, year, scores }, game-over event
  <- { state, events }
  -> game = state; eventLog += { turn, year, events }; orderLog += one entry per nation
     (the human's applied orders, the computer nations' orders); lastRejection = null
```

Why immediate: the UI must show the effect at once (the worker moves, the money goes), and
`resolveTurn(s, { n: orders })` gives the same result as applying the orders first and resolving
with none (tested in `tests/engine/resolveTurn.test.ts` and `tests/store/gameStore.test.ts`).
The `ordersByNation` argument is the seam for other players: since M4 a computer nation's orders go
in there, `resolveTurn(game, computerOrders(game), game.seed)`. The store's `orderLog` holds every
nation's orders per turn in state order, so replaying it through `resolveTurn` from the start state
gives the same game (`tests/store/computerNations.test.ts`).

## Randomness and replay

`GameState.seed` is the only random state. A new game draws a seed (`randomSeed()` in the
store; tests pass 1). Each turn's RNG is `createTurnRng(seed, turn)`, handed to systems in the
turn context. The trade phase draws one number per tradeable commodity every turn (after the
development system's draws), so prices depend only on the seed, the turn and the orders. Only those
two systems read `ctx.rng` (FR-150, a scan in `tests/engine/purity.test.ts`); a new system draws from
its own stream, `ctx.rngFor(name)` for a name of `RNG_STREAMS` ("diplomacy", "combat"):
`createTurnRng((seed ^ fnv1a32(name)) >>> 0, turn)`, one stream per name and turn, so its draws never
shift the price or development draws. The same initial state and orders always give the same result
(`tests/engine/determinism.test.ts`); two scripted nations play 20 turns headlessly in
`tests/engine/twoNations.test.ts`. The seed shows in the right pane's closed group "Details for bug reports", for every
player (M12b, FR-476, Nathan's card Q102; it replaced FR-377's `?debug` rule). Its lines mount only while the group is
open: the server and the browser each draw a new game's seed (FR-019), so a seed in the server's HTML fails hydration.

## How to add an order kind

1. `engine/orders/Order.ts`: add the interface, add it to the `Order` union and `ORDER_KINDS`;
   add a `RejectReason` only if no existing one fits.
2. `engine/orders/validate.ts`: a `case` with every rule, returning a reason when refused.
3. `engine/orders/apply.ts`: a `case` with the immediate effects, returning a new state.
4. `components/gameText.ts`: the order's name in `ORDER_TEXT` (TypeScript asks for it).
5. The UI builds the order with `nationId: activeNationId` and calls `submitOrder`.
6. Tests first: rows in `tests/engine/validate.test.ts` and `tests/engine/apply.test.ts` with
   the FR id; the frozen-input checks there cover purity.

## How to add a turn system

1. `engine/systems/<name>.ts`: `export const <name>: TurnSystem = (state, ctx) => state`. Never
   mutate the input; randomness only from its own stream `ctx.rngFor(name)` (add the name to
   `RNG_STREAMS` in `engine/rng.ts`; `ctx.rng` is the development and price draws only, FR-150);
   report what happened with `ctx.emit(...)`.
2. A new event type goes into `GameEvent` (`engine/turn/context.ts`) and gets a line in
   `eventText` (`components/gameText.ts`) so the HUD shows it.
3. Add the system to `TURN_PHASES` in `engine/turn/phases.ts`, in the manual's phase order.
4. Tests first in `tests/engine/systems/`; `tests/engine/purity.test.ts` runs every phase on a
   deep-frozen state.

## Map and tiles

`state.map.tiles[y][x]`; tile ids are `"x-y"` (`utils/tileIdUtils.ts`). Rows are a brick
pattern: odd rows are shifted half a tile, so each tile has six neighbours
(`engine/map/mapHelpers.ts`). A tile has terrain, an optional resource (type, level 0 to 3,
hidden until prospected for minerals and oil), its workers, at most one prospecting,
development and construction job, the owner, and infrastructure (`port`, `depot`, `fortLevel`,
`connected`).

## Transport

After connectivity settles, `townDevelopmentSystem` advances eligible province seats for each Great Power.
`GameState.townProgress` stores the owner's startup clock, matured tiers and unfinished upgrades by province.
`transferProvince` clears the record when the owner changes. See [town development](specs/m18h-towns.md) for the timing and capital exceptions.

Each nation has a per-turn transport capacity. `transportConnectivitySystem` builds the rail
graph from the capital, depots and ports; `logisticsSystem` moves collected resources into the
warehouse up to the capacity, following the player's allocation
(`setTransportAllocations` order). Since M12 (FR-389) an amount in the allocation is exact: a set commodity
ships at most that amount (0 ships nothing), in the allocation's order, and only the commodities with no
entry ("Auto") share the capacity left, in tile order. Since FR-628 the Auto share loads mature town offers first, by
province and chain, then tile and Fish supply. `transportShipments(capacity, collected, plan, collectionOrder)` is that
one rule, and the Transport screen reads the same numbers as "carried / available" (FR-1721). It never names the Auto
share: `useTransportAllocations` leaves a row that carries everything out of the plan and sets the others at what they
carry, so one change moves no other row (FR-1722). Since J19 (FR-1248 to FR-1253, `systems/transportPairs.ts`) a plan key may also be a pair, `cotton+wool` or
`livestock+fish` (the original's shared sliders): it caps both members together at its place in plan order, split by
what is left of each (`splitPairHaul`, largest remainder), and the food pair is raw food for the meal floor. The popup
shows one row per pair (`TRANSPORT_PAGES`) and sends the pair key; the computer still sets members one by one. `collectingHub(state, nationId, tileId)` names the hub that collects a tile (`{ tileId, kind }`: the
tile's own hub, else the first hub next to it, in the order capital, active depots, active ports; the logistics
phase's own rule, `hubOf`), and Tile Info's "Collected by ..." line reads it (FR-391). Capacity is freight cars from
the railyard: 1 lumber + 1 steel each when ordered and 2 labour each in the production phase
(`changeTransportCapacity` order); the production phase builds them and `promoteFreightCars` puts
them in service after the phases, so they carry goods from the next turn (FR-101, NR-016).

The rail graph per nation (`transportNetwork.railroadNetworks`, built in `systems/railroadSystem.ts`)
has a node for every tile with rail, a depot, a port or the capital, and one link per rail section
built (FR-136): a rail job records the tile its section starts from (`constructionJob.railFrom`, chosen
by the order, FR-137), and when it finishes the tile is linked to that tile only. Neighbouring rail tiles
are not linked by themselves, and a finished depot or port joins no section until one is built into or
out of it. (Only a map that already holds rail, a hand-made test map, starts with every neighbouring
pair linked: a map stores no sections.) The map's rail overlay draws exactly the links (`railLinksOf`,
then `components/railSegments.ts` and `railDrawing.ts` for the pixels); the depot lights (`transportConnectivitySystem`),
logistics and the scripted player's planning (`ai/railPlan.ts`, which orders missing sections, FR-138)
read the same graph (FR-079).

The scripted player's transport plan (FR-405): its wants, each raised to what the old top-up rule would ship, the
rest automatic (`priorityPlan`, `ai/economy.ts`), so its shipments equal what they were before exact amounts. Since
FR-628 the cars left after the raw wants (the meal's food and the mills' capped inputs, `shippingWants`) go to its own
forecast town offers, one by one in province and chain order, then to the raw fill; only the chosen town units are
set. The freight-car purchase (`planFreightCars`) still counts raw wants only. Since FR-652 `planFreight` keeps that
plan unless its shipment leaves a meal slot unfed that the collected food could fill, after the stock, the cans and
this turn's confirmed Canned Food run (`uncoveredMeal`); then the cars first carry that food and the same rule fills the
rest (`schedule`). `guardMeal` (Codex task 69 and its adversarial verify) then builds an Order that still ships
exactly that on the forecast's supply but feeds the workers first when the settlement collects other food (a rival's
private fleet order opening or closing a port, FR-497). A plan alone cannot do that, as logistics serves each commodity
once in plan order (FR-389), so the Order carries a meal floor (`mealFloor`, kept per nation in
`transportMealFloorByNation` until its next freight Order): `transportShipments` tops the raw food up to it from any
raw food left before the first set amount that is not raw food, and fills a car still free at the end with raw food
left. The floor is what the plan's food ships on the forecast, so there it ships nothing more. Recorded Orders and
unticked human Orders carry no floor and ship as FR-389 says. A human Order carries one while the Transport dialog's
"Feed workers first" is ticked (C7, FR-910 to FR-913): the meal's need, `workersMealFloor` (the same `uncoveredMeal`),
which may ship more food on the forecast too; a floor of 0 is kept so the tick stays on. The forecasts (`projectedFreightPlan`, `knownFreightPlan`) apply the
floor only to the plan in force (`mealFloorOf`). In the plan, the reserved foods with collection left come first at
their shipment, then the ones the forecast ships whole, each allowed one more unit per meal slot of its own left unfed
(or up to its want when the forecast already leaves a worker starving). Last come the limits of every commodity that
`priorityPlan`'s Order sets and the reserving one would not (Codex task 70: a town good whose last car the reserved food
took would otherwise turn automatic and load before the end fill of food); every car is taken before them on the
forecast, so they ship nothing there, and no use of a car other than raw food is looser than in the base. It plans
twice: `planEconomy` on the state as it is, and `planFinalTransport` after its civilians' orders, because a
rail ordered that turn finishes in the development phase and joins a hub before logistics, and the plan must see
that collection (`collectedAtLogistics` runs the development and connectivity phases on the planned state, with only
the jobs its own workers hold and no survey finishing, its own included, as a survey's result is drawn only in the
settlement: `ownWork`, FR-497, as its human's forecast does). The
planned trade (`planTrade`, `projectTurn`) runs no development phase and keeps the first plan's view.

## Industry, labour and food

Each nation has `industry` (`types/Industry.ts`): its production buildings with a capacity, a
capacity ordered this turn and standing production orders; its industrial workforce (untrained,
trained, expert); the sick workers and the trainees of this turn; and the migrants ordered this
turn. Labour is never stored: `labourOf(nation)` derives it (1, 2, 4 per healthy worker not in
training) and what the standing orders and this turn's cars commit.

- Orders (`engine/orders/industryOrders.ts`): `setProduction` (a standing order per output,
  checked against capacity, stock and labour; lowering is always allowed), `expandBuilding`
  (1 lumber + 1 steel per capacity point, counts from next turn), `trainWorkers` (cash + paper,
  the trainee gives no labour this turn), `recruitWorkers` (canned food + clothing + furniture).
- `productionSystem` (phase 3): cars first, then each building in `BUILDING_ORDER` makes
  min(order, capacity, inputs, labour); outputs reach the warehouse after all buildings ran;
  expansions take effect; food processing forgets its orders; trainees are promoted.
- `foodSystem` (after logistics): every worker eats one food (preferred raw, then canned, then
  any raw and falls sick, else starves; the untrained take the bad places first), then this
  turn's migrants join.
- Rule tables: `definisions/ResourceConversions.ts` (recipes, labour per worker, car, training,
  migrant and expansion costs) and `definisions/industryBuildings.ts` (buildings, order, capacity
  steps).

- `foodForecast(state, nationId)` (FR-049) runs the turn's phases on the current state with no
  further orders and reads the meal: `{ mouths, fed, sick, starved, short }`. The HUD's food
  warning reads it through `selectFoodForecast` (memoized on `game`).
- Start technologies (FR-520, Q131): each Great Power owns the two historical technologies and the three NR-015 rail gifts listed in `definisions/technologies.ts`. Rail and depot sites check the tile owner's holdings. On land edition 3 (FR-691) `newGame` takes Compound Steam Engine and Dynamite (`HILL_RAIL_TECHNOLOGIES`) from the human power only.

The last scheduled Council forces each free minor to choose between the nominees it is at peace with,
by relation points, then standing. The vote threshold is a strict majority for a two-power world and
more than two thirds for three or more. A final Council below threshold decides by vote count, standing,
then intent order. Its vote, event and game-over record carry the optional decision reason. Version-1
saves without the reason retain their historic result.

## World market, score and game over

- One market per game (`GameState.market`, `types/Market.ts`), shared by every nation:
  `prices` (whole dollars, per tradeable commodity), this turn's `orders` by nation
  (`{ sell, buy }`) and the `deliveries` on their way. `marketOf(state)` falls back to the start
  market for hand-built states. Rule table: `definisions/marketPrices.ts` (`TRADE_COMMODITIES`,
  `START_PRICES`, drift, push, bounds, `MAX_BUY_BIDS`).
- Orders (`engine/orders/tradeOrders.ts`): `sellCommodity` and `buyCommodity` set this turn's
  amount of one commodity. Offered units leave the warehouse and bids are paid at the world price
  when ordered; a lower amount gives the difference back. Units sold plus bought are at most the
  nation's cargo holds (`tradeCapacityOf`), at most 4 commodities bid on, never both sides of
  one commodity. No raw food, gold or gems.
- `tradeSystem` (phase 2): pays the sales (`goods-sold`), moves the bids to `deliveries`
  (`goods-bought`), clears the orders, then `nextPrices` (random drift of at most 3% plus 0.5% per
  net unit, at most 3%, within 50% to 250% of the start price). `tradeDeliverySystem` (after
  logistics) puts the deliveries in the warehouse, so bought units are usable next turn but feed
  this turn's meal.
- **Market mode** (M7, FR-242): `market.mode` is "partners" on the continent (`WORLD_MARKET` in
  `engine/world/worlds.ts`; `newGame({ market })` overrides it); a market without the key is "world",
  the v1 shape above, kept so every v1 assertion holds (`marketModeOf`). The orders are the same in
  both modes; `tradeSystem` dispatches. "partners" (`engine/market/settlePartners.ts`, pure, no random
  draw): per commodity in `BOARD_ORDER` (`definisions/partnersMarket.ts`), (1) each minor's offer
  (`minorOffers`: a unit per tile, at most 6) to the Great Powers that bid, in the minor's
  `partnerRanking` (points + subsidy / 2; ties in the minor's own `partnerTieOrder`, FR-401: the founding order rotated by a hash of the seed and the minor's id, the same on every turn), (2) each minor's demand
  (`minorDemand`: 2 of each good) from the Great Powers that offer, (3) Great Power to Great Power,
  in `intentOrder`; only where `settledTradeBarrier` (war, boycott, no consulate with a minor) allows:
  the diplomacy phase ran first, so the record is this turn's. Deal price floor(P x (1 ± s)); a bid's
  reserve pays first, the treasury the rest; a unit nobody can take passes on (`offer-missed`), bid units
  no seller let it have are `bid-unfilled`, unsold offers come home (`offer-unsold`). Under rules "j18" (J18,
  FR-1243, FR-1244) a buyer's picks (`buyFrom`, kept in its `TradeOrders.from`) narrow what each seller may fill
  (`Want`: the pick there plus the unpicked units); a pick its seller cannot fill is released (`pick-short`) and a
  fallback pass offers it the minors', Great Powers' and standing offers left. Each pair gains a
  relation point per commodity type dealt. Then `tradeSystem` moves the prices by FR-065 on the units
  the Great Powers bought minus those they sold (FR-243), the same draws as "world": the minors' fixed
  offers and demand alone move nothing. `boardOfTrade` and `dealBook` (`engine/market/dealBook.ts`)
  are the screens' data; `components/market/dealBookView.ts` writes the ledger lines. After its deals the
  settlement emits one public `trade-round` event (J15, FR-1181: per commodity the sellers with units, a minor's
  preferred bidders, and the bidders), display data only; the store keeps it on the latest `eventLog` report alone.
- **Living minor markets (D7, FR-1005 to FR-1013):** behind the start marker `GameState.livingMinors` (set by
  `newGame({ livingMinors: true })`, passed back by `sessionReplay.ts` and kept by `readSave` only when `true`). Each
  minor carries `growth` points (`MinorNation.growth`, absent is 0), added by `partnersTrade` after the settlement
  (`withMinorGrowth`: the turn, the units the phase's deals moved with it, the developed land held there); `minorOffers`
  and `minorDemand` scale FR-183's land count and FR-184's 2 by `growthFactor` and the board price's answer
  (`engine/market/minorMarkets.ts`, numbers in `definisions/minorMarkets.ts`), and `nextPrices` takes the minors'
  `minorMarketPressure` of the board the deals started from as extra unrounded units (same draws). Without the marker
  every read gives the fixed minors and no growth is added, so an old save and every engine baseline replay unchanged.
  The store does not set it yet (FR-1011, BACKLOG T-031).
- Before End Turn, the Board of Trade and the scripted player ask `tradeBarrier`, which runs
  `diplomacySystem` on the state (events dropped, cached per state object in a WeakMap) and reads the
  result: what the trade phase will find after this turn's diplomacy phase (FR-246).
- The scripted player in "partners" (`engine/ai/scriptedPartners.ts` and `planTrade` in
  `ai/economy.ts`, FR-245): a consulate only when the minors that favour it do not cover its holds,
  with the first minor that offers or wants what it lacks, while $2,500 stays; bids for the raw its
  mills lack (timber, coal, iron ore, cotton) capped at what its partner minors offer; offers of
  clothing, furniture and hardware capped at what they want.
- Score (`engine/score/score.ts`): `scoreOf(state, nationId)` = floor(treasury / 100) + 10 per
  capacity point of the capped buildings + development + work in progress, with the parts
  (`points: { treasury, industry, development, workInProgress }`, and `jobsPaid`, the money in open jobs);
  `scoreTable(state)` ranks all nations. Weights: `definisions/scoreWeights.ts`. Since M12: development is the sum
  of `levelPoints` [10, 10, 50] up to each own tile's resource level (FR-403: a level is worth its price;
  `pointsPerLevel` stays for the scripted player's FR-131 rule only); work in progress is floor(price / 100) of every
  unfinished development or construction job whose worker belongs to the nation (FR-402; prospecting has no price),
  so ordering a job does not lower the score.
  M14 counts conquered development only in reach of the current owner's collecting hubs (FR-391).
  A province records its founding owner. A version-1 continent save without that field retains the
  founding country in its province ID. Home provinces regain ordinary scoring when recaptured.
- Game over (`engine/turn/gameOver.ts`): `turnLimitOf(state)` (`newGame({ seed, turnLimit })`,
  default 40 = Winter 1824); resolving that turn sets `gameOver = { turn, year, scores }`; after it
  `validateOrder` refuses everything with `game-over` and `resolveTurn` is a no-op.

## Saving and loading (M12)

The browser keeps one game so a reload does not lose it (FR-357 to FR-363). The engine knows nothing of it (FR-018):
a save is the store's session as JSON, and a restored game plays on to the same result (FR-361, tested for seeds 1 to 3
at turns 1, 10 and 25).

- **Slot** (`store/persistence.ts`): one localStorage key, `imperialism-remake.save` (`SAVE_KEY`). A `SavedGame` is the
  `GameSession` (`game`, `activeNationId`, `eventLog`, `orderLog`, `ordersThisTurn`, `turnStartTreasuries`, declared in
  `gameSlice.ts`) plus `version` (`SAVE_VERSION`, 1) and `savedAt`. No UI state is saved. The 40-turn budget is
  2,000,000 characters of serialized JSON, as measured by the persistence tests. `readSave()` never throws and returns `empty` (also when the browser
  blocks storage), `usable`, or `unusable` (does not parse, another version, no game with turn, nations and map).
  `writeSave` returns false when the browser refuses.
- **Settled rankings (FR-610, FR-611).** The optional `GameSession.rankHistory` stores the turn played and each
  Great Power's place per measure. `advanceTurn` derives it from the resolved game and its events in the same update
  as the turn report. Stats can therefore read turns older than the 20-report limit. Missing records appear as gaps.
  The engine continues to receive only `GameState` and Orders.
- **Autosave** (`startAutosave(store)`): a change of `game` that comes with a new `eventLog` (End Turn, a new game, a
  restore) is written at once; one without it (an accepted order) 500 ms after the first of a burst
  (`SAVE_DELAY_MS`), one write per burst. Each write sets the store's `saveFailed`, which the HUD shows
  ("Not saved: ...", `NationStats.tsx`) until a write succeeds. `beforeUnload()` writes a pending save and is true only
  when the last write failed, so the page asks before leaving only then (FR-363).
- **Only `page.tsx` loads a save.** The store never reads the slot and starts no autosave by itself, so no test or
  component writes it. `useSavedGame` reads the slot once per page load (a ref: React's development double effects
  would otherwise read the game the first run had just written):

```
empty slot   play the store's new game; start the autosave; open How to play if this browser has not closed it
usable save  SavedGameDialog ("Saved game": nation, turn of the limit, date), no Escape and no backdrop close:
               Continue (focused)  -> restoreGame(save), centre on the capital, start the autosave
               New game            -> startNewGameOnCapital, open How to play if not seen, start the autosave
unusable     the same dialog with the reason and New game only (FR-362)
```

  The autosave starts only after that choice, so a usable save is never overwritten while the dialog waits.
  `restoreGame(session)` and `startNewGame` share one reset of the UI (`NO_SELECTION_NO_DIALOG` in `gameSlice.ts`:
  refusal, selection, dialogs, map status, spend question, End Turn lock, `saveFailed`); a finished game continues on
  its game-over screen.
- **How to play** (`HowToPlay.tsx`, FR-430, FR-431): a Modal with the goal, how money is made and a first turn.
  `howToPlayText(state)` reads its numbers from the game and the rule tables (turn limit, Council turns, `votesNeeded`,
  `OVERTURE_COST`, `MINOR_DEMAND`); a world without provinces has no Council line. It opens on a browser's first new
  game that `page.tsx` starts and from About's "How to play" button; closing it (Close or Escape) writes the flag
  `imperialism-remake.howto-seen` (`HOW_TO_PLAY_SEEN_KEY`). New game in the HUD or on the game-over screen does not open
  it. `playwright.config.ts` sets the flag for every spec (`storageState`); a spec about the dialog clears it.

## Components

### The right pane and the Card (roadmap L, FR-1300 to FR-1310)

- `components/card/Card.tsx`: every popup is a `Card` (over `Modal.tsx`): one `CardBanner` flush at the top (icon,
  title, actions, ×), the body, an optional footer. City popups build `BuildingBanner` on `CardBanner`.
- `HUD.tsx`: mini map, the tabs Orders and Help, `HUD/EndTurnButton.tsx` at the foot. Orders is `HUD/orders/HudOrders.tsx`,
  which picks the selection (`hudSelection`: civilian, else squadron, else army, else tile) and renders
  `CivilianOrders`, `FleetOrders`, `ArmyOrders` or Tile Info; Help holds Alerts, NewsPanel and HudGroups. A new
  selection switches to Orders. Unit buttons are `HudAction` (a refusal makes it `aria-disabled` with the reason as its
  tooltip, K1's rule); questions are one `QuestionCard`; icons are ink SVG stand-ins in `HudIcons.tsx`.
- `store/controls/unitOrdersSlice.ts`: view state only, never saved: `skippedUnitIds` (until End Turn),
  `sleepingUnitIds` (until woken or an accepted order names the unit, `unitKeysOf`), `hudArmyProvinceId` (the army the
  pane shows). Next unit, F5 to F7 and the idle count pass over both lists (`asideOf`).
- Fleet operations (`navy/SquadronPanel.tsx`) open in a Card from the pane's Details; `squadronSituation` and
  `pendingOrderLine` are shared with `FleetOrders`, and `fleetOrderRefusal` words every refusal as a sentence.

`page.tsx` renders `TopBar`, `MapView`, `HUD` (in that order, the order Tab follows: FR-535) and the modals (`HowToPlay` and `SavedGameDialog` included). The capital dialog (`CapitalModal.tsx`)
renders views from `capital/capitalView.ts`: the city's labour bar above (`LabourBar`: labour, grades,
sick, trainees, the food forecast; FR-566) and below it one section at a time (FR-565), chosen with
disclosure buttons: Industry (a production card per built building: inputs with stock, the standing
order and the most `validateOrder` accepts, Expand), Trade School, Capitol, Transport (freight cars),
University and Shipyard; the closed sections stay mounted and `hidden`. Each button sends one order,
and a refusal shows as a toast (FR-569). Dialog styles are CSS modules
(`capital/Capital.module.css`, `WarehouseModal.module.css`) on the tokens in `styles/tokens.css`.
The warehouse dialog lists every commodity by display name in three groups (`COMMODITY_GROUPS`).
The market dialog (`MarketModal.tsx`, opened from the HUD or the capital's Trade button) renders
`market/marketView.ts`: per tradeable commodity its price, stock, offer and bid with "− n +"
buttons that send `sellCommodity` / `buyCommodity` with this turn's new total, plus cash, cargo
holds and buy bids; refusals show as in the capital. That is the "world" mode; in "partners" (M7,
FR-194) `MarketModal` renders `market/BoardOfTrade.tsx` instead, on `market/boardView.ts` (the
engine's `boardOfTrade` with names and words): the rows in `BOARD_ORDER` with Price, Available, the
row's order (`RowOrder.tsx`, FR-1670 to FR-1672: none until Buy or Sell is pressed, then the amount and a slider
between two arrows, FR-1696, on `components/useSliderDraft.ts`, shared with the City popups); the good's card opens who trades it (`GoodsCard.tsx`, FR-1697:
Diplomacy on the good, `store/controls/overlaySlice.ts` `diplomacyTarget`); beside them the holds, goods and money left (`BoardSide` in `BoardFigures.tsx`, FR-1695), under them the Details with the money's sum (`BoardSum`). An order nobody
could fill now is valid (FR-1678): `partnerRefusal` (`engine/market/partners.ts`, FR-252, FR-253) only gives the row's note
and keeps the scripted player to what it can trade. A fixed frame
(at most the window's height less 16 px): the board scrolls under a sticky head, and on a new game all
17 rows fit at 1280x720. The Deal Book (`DealBookModal.tsx`, FR-195, store flag `isDealBookOpen`, HUD
button) reads only the last `eventLog` report: `dealBook` + `dealBookView`, Sold and Bought side by
side, Not traded under them (each line with its `cause`, FR-255), the bottom line Sold, Bought, Trade net (sold less
bought, so it adds up; the army upkeep is a Treasury line, FR-396) and the Treasury table from the report's `treasuries`
(FR-256, with a line per type recruited, FR-262); it builds no order. The Market book (`MarketRoundModal.tsx`,
J15, store flag `isMarketRoundOpen`, set when the player traded in a round without an Offer Sheet; after answered
sheets the Deal Book opens instead, FR-1526) opens after the
Battle, Council and reward screens and before Accept Offer, and its "Deal Book" button goes on to the Deal Book. Every dollar
amount goes through `money` in `components/gameText.ts` (FR-258). The Diplomacy screen (`DiplomacyModal.tsx`,
M6, store flag `isDiplomacyOpen`, opened from the HUD or the capital) renders
`diplomacy/diplomacyView.ts` on the City popups' banner: five tabs (Information, Treaties, Grants, Trade, Military; FR-1760)
over a case with the world map, each screen's badges on it (`worldMapView.ts`), and beside it the page of the country
clicked (FR-1761): its feelings, figures and goods; its steps of friendship and the war card, each sending its order; the grants,
of which the picked one rides the pointer to every country clicked (`armedAction.ts`, FR-1764); its trade with our subsidy, or
trade by good; its provinces. The offers to us head the page; this turn's orders stand on the map too, taken back by a click
there (FR-1685); the list of countries is a popup. The screen and the selection are the dialog's own state, so they outlive a close. Each
control holds its order and, when `validateOrder` would refuse it, the refusal text: the button is
disabled or left out with the reason in its place ("Stop grant" also carries a screen-only refusal while this turn's grant would be what
its order takes back; "Declare war" at war says "we are already at war with them", FR-241). Accept Offer (`AcceptOfferModal.tsx`)
opens for each `pendingProposalsFor` the player at the start of a turn, once no other dialog is open (FR-409); Accept/Reject
(Enter/Escape) send `answerProposal`, and closing it adds the id to `dismissedProposalIds` (reset by New game); a closed
offer stays answerable in the proposer's Diplomacy panel (FR-410). Every dialog renders its content in `Modal.tsx` (FR-236): `role="dialog"`, `aria-modal`, named by
its title (`aria-labelledby`); the focus moves to its first control on open (Accept Offer: the dialog
itself, again for each next offer through `focusKey`) and back to the opener on close; Tab and
Shift+Tab are trapped, and the dialog remembers (on `focusin`) the element that last took the focus
and its place among the controls, so after an order disables or removes the focused control and
Chrome drops the focus to the page, Tab goes on from there; Escape (`onEscape`, else `onClose`) and a
click that starts and ends on the backdrop call `onClose`. A module-level stack lets only the newest
open dialog answer the keys (Diplomacy over Capital, the transport plan inside Capital); a part
shown inside a dialog can take Escape first with `useEscapeFirst` (a context of the dialog: the war
question keeps the peace wherever the focus is). About
renders into `document.body` (`portal`), since the HUD clips it. The game-over screen (`GameOverModal.tsx`)
shows the recorded scores with provinces, military strength and standing (Council or conquest winner first; score order at a points finish) whenever the game is over, unless the player closed it
(`isGameOverHidden`, reopened by the HUD's "Final scores"). After game over the HUD's Advance
Turn is disabled and the store's `advanceTurn` returns at once, so no empty turn is logged. The End Turn key "n"
(`hooks/useKeyboardShortcuts.ts`, mounted by `page.tsx`) is ignored in a form field and while any `role="dialog"` is
in the page (FR-178), and calls `endTurn`, the locked End Turn (FR-423). A tile is `components/Tile.tsx` plus
sub-components in `components/Tile/` and three hooks: `useTileActions` (which action the
selected worker offers, from `workers/*`), `useTileVisuals` (grid line and the cursor, which is the tile's entry of `clickCursors`; since M11 a tile
has no background colour of its own, FR-321) and `useTileClickHandler` (the click, as orders). The
selection ring is an element of `TileBase` above the border overlay (FR-110), drawing the pack's corner
brackets (FR-326). `TileWorkers` draws the player's civilians as 24 px
buttons (one alone, or a stack button with the count whose tray opens while the tile is selected and
no worker is) and another nation's as a marker, not a button (FR-108, FR-110); the store's
`selectWorker` / `setSelectedWorkerId` ignore any worker that is not the player's
(`store/controls/playersWorker.ts`), and the HUD's tile panel shows another nation's tile read-only. Look (M3.5 part B,
restyled in M11): the pictures are the art pack's (the paragraph after this one). Game Icons (CC BY 3.0, credited in
the HUD's About panel) from `react-icons/gi` remain only where the pack has no picture (FR-335, Q60): the 17
`UI_ICONS` in `components/icons.ts` (market, Deal Book, Diplomacy, Center, Advance Turn, final scores, About, New
game, the civilians' stack, the three job markers, the army chip's tent and militia, attack, battle, Council) and the
river marker `GiRiver` (removed by FR-732: rivers are the pack's river pieces, `TileRiver`); `GI` holds exactly those, and `GameIcon.tsx` draws one with `data-icon`. Colours are CSS variables defined only in
`styles/tokens.css`; `styles/theme.ts` names them for TypeScript and holds `TILE_PX` (42) and
`HUD_PX` (a test checks both files agree, and that no colour literal sits in components, hooks or
`globals.css`). Under the tile rows `components/map/MapGround.tsx` draws the map's ground as one SVG
(FR-321): `map/shoreline.ts`, a TypeScript port of the pack demo's shoreline, turns the land and water pattern into
rounded masks for deep water, shallows, a sand rim and the grass, with desert and tundra as areas and a tint under
mountains, hills and woods (FR-1650); textures repeat at
their own 512 px; the SVG is memoised on the land and water signature (the same DOM node after End Turn) and its layer
is isolated (`contain: strict`; e2e/m11-map.spec.ts measures the frames while scrolling); past the map the scroller's
background is the same open-water texture, scrolling with the map from its origin (FR-340). The land on it is one drawing
over the whole map (FR-1650 to FR-1653): `map/landDrawing.ts` (pure) turns terrain, rivers and town seats into field parcels
(SVG, in the rivers' SVG and under them) and pictures at a place (`map/LandLayer.tsx`), worked out again only when
`landSignature` or the rivers change, so nothing built, found or ordered can alter it. A tile adds its town
(`Tile/TileIcon.tsx`) or its buildings (`Tile/TileBuilding.tsx`, FR-1654). The sprites are cut from the pack into
`map-atlases/map-land.webp` by `scripts/build-map-land-atlas.mjs`, which writes `map/landSprites.json`. On a capital or town that
holds civilians or a minor's name tag the tile picture moves to the top centre at 24 px, above the civilians' button
(FR-341). MapView's SVG overlay
draws, above the tile pictures and below every tile mark and the selection, first a pale halo (`--color-map-halo`,
`border-halo`) under every border, then in this order the dotted lines between two provinces of one owner
(`--color-province-border`), each nation's territory border, each minor nation's dashed border (`--color-minor`, on
top where it meets a Great Power's) and the rail: each link a line that paints nothing (FR-348), and each railed tile's
piece drawn in code tile by tile (`components/railDrawing.ts`, cached per tile; `map/RailLayer.tsx`, FR-570) (`components/territoryBorders.ts`,
FR-153, FR-327). A minor's capital tile carries the minor's name
(`Tile/TileName.tsx`). A tile belongs to a country by `countryOfTile` (the owner of its province, else
`ownerNationId`): the tile's name, the click (another country's tile, a minor's included, is only
viewed) and the tile panel (owner, "(minor nation)", the province) all ask it (FR-155).
Cursors (FR-330) are the pack's pictures, each drawn once at runtime into a 32 x 32 px canvas and used as a PNG
data URI (`hooks/tileCursor.ts`, read by `useTileVisuals` through `useSyncExternalStore`, so a drawn cursor
re-renders only the tiles that show it); `pointer` until a picture is ready and where no canvas exists (server render, jsdom).
`cursorOf` only reads; a tile starts its picture loading when it subscribes, after the commit, and a failed load is tried
again on the next request (FR-342). `components/art/prefetch.ts` `prefetchPictures` loads pictures ahead of their `<img>`
(the pointer on a tile with the player's stack, or the focus on the stack button, loads the tray's figures); both keep
their Image, since Chromium fetched a picture again for a later `<img>` once a detached Image was gone. No source file under
`src/app` holds an emoji (tests/ui/noEmoji.test.ts). The HUD (M12b, docs/specs/hud.md) is two parts. The top bar
(`HUD/TopBar.tsx`, FR-1405) is one row: the nation, "Turn: N of 41" and the date, the cash with last turn's change, and at its
right end the hint line (`HUD/HoverHint.tsx`: the tooltip or name of what the pointer or the focus is on). It has no buttons.
The right pane (`HUD.tsx`, FR-1400) follows the original's: `HUD/PaneButtons.tsx` `ViewButtons` (Tactical map, Technology, the
Game and Help menus, `PaneMenu.tsx`), the mini map with `ZoomButtons` and `CenterButton` on its ribbon, `ScreenButtons`
(Transport, City, Board of Trade, Diplomacy; keys 1 to 4), the Orders and Reports tabs, and Advance Turn, the one End Turn
control on the page (card Q113). The four main screens carry `card/ScreenSwitch.tsx` in their banner; its `showScreen` opens
one in place of another. Transport, the Board and Diplomacy fill the window under the bar (`--win-w`, `--win-h`), and
`--ui-zoom` (tokens.css, FR-1408) enlarges the pane and the dialogs on large monitors: code that places something inside a
dialog from pointer coordinates must divide by it. The pane's tabs show the selected unit's orders and
Tile Info (or the line "No tile selected", FR-470), the alerts (`HUD/Alerts.tsx`: not saved, food and upkeep warnings,
wars, idle civilians, FR-471), the news of the last turn and the last refused order (`components/HUD/NewsPanel.tsx`;
`newsLines` puts the player's lines first and names the other nations on theirs), then three groups closed by default
(`HUD/HudGroups.tsx`, the WAI-ARIA accordion, open state in `HUD`'s component state, never in the store or the save,
FR-473): Nation (Council projection, score parts, every nation ranked by score with its flag mark and name,
`HUD/ScoreTable.tsx`, `NationFlag.tsx`, upkeep and treasury lines), Work in progress and Details for bug reports. Their
texts come from pure helpers in `HUD/hudView.ts` (`workInProgressRows`, `leftInWindow` for what hangs from the bar and others), tested without React.
On the Demo level (FR-562) the Game menu adds a Dashboard entry (`HUD/DebugDashboard.tsx`, a portal `Modal`, open state in
the pane's component state): one card per Great Power in its nation colour, with section buttons; its lines come from
`HUD/dashboardView.ts` (pure reads, no orders), and Details for bug reports moves from the pane into it. The pane's
information scrolls on its own (`.hud-content`). `.hud-content` is a flex column: the
news panel takes the height left, and its list scrolls on its own in whole lines (a size container and
`round()` in globals.css, FR-268), so the fade at the bottom never covers a line of news. New game (the Game menu, asked on a card, FR-1409, and
the game-over screen) calls `hooks/mapActions.ts` `startNewGameOnCapital`: the store's `startNewGame`
clears the session (selection, dialogs, logs) and the camera goes back to the capital. The
camera is the scroll position of MapView's container (FR-083), so the browser keeps it inside the
map; the store's `cameraX`/`cameraY` mirror it (written on each scroll event) and `setCamera`
scrolls the container. The page frame (M12b, FR-465): `components/HUD/TopBar.tsx` spans the window's top at
`--topbar-height` (40 px at every width; `styles/theme.ts` `TOPBAR_PX` says the same and
tests/ui/palette.test.ts checks both), and the right pane (`.hud-container`) and the map scroller both start under it, so
the map area is the window less the bar and the pane, 250 px or 320 px from 1600 px of width (`hudPx`; `camera.ts` `mapAreaOf`: 1030 x 680 at 1280x720). A news
place line and a Work in progress row both go through `HUD/showTile.ts` (select the tile, centre it, focus Tile Info's
heading). The first
view and the HUD's Center button centre the capital
(`components/camera.ts`, `cameraOnCapital`); the map has right padding of `--hud-width` so its last
column can scroll out from under the HUD. Edge scroll (`hooks/useEdgeScroll.ts`) scrolls the
container near the map area's edges, only while the pointer is inside the map scroller and not inside
`[data-edge-scroll]` (the HUD, the top bar) or a dialog, and it stops when the pointer leaves the window; the right zone is the 20 px
left of the HUD (`rightInset`, FR-366). e2e specs wait for
`data-ready` on `map-scroll` (set after MapView's first view) before clicking: the server-rendered
map shows before React handles clicks, and on 1280x720 the whole map fits, so the first view no
longer scrolls.

The art pack (NR-031, NR-032; M9 to M11): `components/art/inkArt.ts` is the one table from game ids to the pack's files
in `public/assets/ink-and-wash/`, which stay as supplied (`.gitattributes` marks the folder `-text`, so a
`core.autocrlf=true` checkout keeps the manifest's checksums). Each export gives a URL `/assets/ink-and-wash/<manifest
file>` (no query string), or `undefined` where the pack draws nothing: `terrainArt(terrain, resource?)` (fertile hills
with wool: the wool pasture), `improvementArt(resource, level)` (levels 1 to 3; none at 0, for fish and horses),
`townTileArt(tile, seat)` and `tileBuildingArt(tile)` (FR-1650, FR-1654: a capital's or town's picture; the improvement of
a level 1 to 3 resource), `resourceMarkArt(tile)` (a known coal, iron ore, gold, gems or oil), `goodsArt(commodity)`,
`civilianArt(workerType)`, `gradeArt(grade)` and `LABOUR_ART`, `buildingArt(industryType)` and `CAPITOL_ART`,
`regimentArt(type)`, `fortArt(level)`, `DEPOT_ART`, `PORT_ART`, `RAIL_ART` / `SELECTION_ART` (`{ url, width, height }`),
`STATION_ART.connected` / `.disconnected` (`STATION_ART_PX` 12), `GROUND_ART.grass` / `.water` / `.desert` / `.tundra`
(`GROUND_ART_PX` 512), `CURSOR_ART` (prospect, constructFort, constructRail, constructModal; develop is
`civilianArt(action.workerType)`) and `ATTACK_ARROW_ART`. `INK_ART_FILES` lists every file the table names once (family,
width, height, anchor), `INK_ART_UNUSED` every other manifest file with its reason; `artFileOf(url)` gives the manifest
file and `artInfoOf(url)` its entry. tests/ui/inkArt.test.ts checks the table against the manifest, every pack file
(the five the manifest does not list too) against `docs/art/ink-and-wash-SHA256SUMS.txt`, and that no other source file
names the pack or one of its files. The City view does not draw the pack: it draws the development set of 2026-12-07
(`public/assets/city-development/`, a base and a registered patch per building size), named only by
`components/city/cityDevelopment.ts` (`CITY_LAYERS`, the level rule `layerLevel`, `cityPatches`, `labelAnchor`), which
tests/ui/cityDevelopment.test.ts checks against that set's own manifest (FR-958 to FR-964). `components/art/ArtPicture.tsx` `InkPicture` draws one picture as a plain
`<img>` (`alt` required, `""` beside the text that names it) with `data-art` (the manifest file, as `data-icon` names a
Game Icon) and `data-art-anchor`; `size`, or `width` and `height`, set its box in px, `inline` puts it on a text line
(1.25em, the `img[data-art-inline]` rule in globals.css; its `max-width: none` undoes Tailwind's `max-width: 100%`, which
let a table size a column as if the picture were 0 wide), and globals.css draws `data-art-anchor="bottom-center"`
pictures (workers, army, buildings) from the bottom centre. `RegimentPicture`, `FortPicture` and `CapitolPicture` are
InkPictures. The pack's look has its own tokens (FR-329): `--color-ground-water`, `-shallows`, `-sand`, `-grass`,
`-desert`, `-tundra` and `--color-map-halo` (THEME `groundWater` ... `mapHalo`); the border colours reach 3:1 on the
halo and the rail on the grass. The per-terrain tints (`--terrain-<type>`, `TERRAIN_TINT`) and `--color-selected` were
removed in M11's closing step (Q71): tiles lie on the ground and the selection is the pack's brackets.

## M12: the screens tell the truth

What M12 (audit of 2026-11-14, rows FR-357 to FR-443 in `docs/requirements.md`) added or changed in the UI, and the
engine reads behind it. The save and load flow is in the section above. The rules stay as before: the UI builds
Orders only, every dialog renders `Modal.tsx`, only `components/art/inkArt.ts` names art-pack files.

**Map and Tile Info**

- **Scroll, zoom, centring** (FR-364 to FR-368): MapView's container is `overflow: auto` with no drawn scrollbar and
  `touch-action: pan-x pan-y`. The zoom steps are `ZOOM_STEPS` (1, 1.5, 2): CSS `zoom` on the viewport
  (`data-testid="map-viewport"`, `data-zoom`) scales every layer and the clicks together; `cameraAfterZoom` keeps the middle of
  the map area in place; the buttons at the map area's bottom left and the keys "+" and "-" (`useMapKeyboard`) call
  `zoomBy`. A map smaller than the window is centred by `mapOffset`. The `camera.ts` functions take a zoom, and
  `cameraOnTileId` centres any tile.
- **Space and drag** (FR-1600 to FR-1603): `hooks/useMapDragPan.ts` sets the container's scroll position from the drag. It listens on the
  window in the capture phase, so it can stop the click a drag ends with and the press Space's release gives a focused
  button. The container's `data-pan` ("ready", "dragging") draws the hand and pauses `useEdgeScroll`.
- **Keyboard** (FR-369, FR-370): one tile is the map's Tab stop (the keyboard's tile, else the selected one, else the
  capital); the arrow keys move to a neighbour (`neighbourTileId` in `MapView.tsx`), Enter or Space (at its release) is a click, Escape
  drops the civilian and then the tile (`useMapKeyboard`, not while a dialog is open), and Tile Info's heading has a
  "Close tile info" button. The civilians' and armies' buttons keep their own Tab stops.
- **Status line** (FR-373, FR-374): `MapStatus.tsx` (`role="status"`, the map area's bottom centre) shows the store's
  `mapStatus` for 6 s (`MAP_STATUS_MS`) or until the next map click. `useTileClickHandler` and `submitAndSay` (Tile
  Info's and Construction Options' buttons) write it from the refusal and the tile's facts.
- **Province layer** (J16 FR-1205 to FR-1208, I5 FR-1222 to FR-1226): the "Tactical map" switch beside the zoom steps sets
  the camera slice's `mapLayer` (`toggleMapLayer`, remembered in the tab's sessionStorage, read back by `restoreMapLayer`
  when MapView mounts). On `"provinces"` MapView keeps the terrain container mounted but `inert` and hidden, disables the
  zoom, leaves out Fleet operations and draws `map/TacticalLayer.tsx` over the map area: the Diplomacy Military map
  (`diplomacy/MilitaryMap.tsx` in its `tactical` mode) with `map/tacticalMap.ts` (no React) deciding each province's
  cursor and click from the main map's own `moveChoice`, `armyCursorTo` and `setFleetMission` checks.
- **Offers** (FR-378, FR-381, FR-382, `tileSiteText.ts`): `jobOffers` lists each job of the selected civilian's type,
  each checked by `validateOrder`; Tile Info shows a row per job with its price and turns (`costText`) and, when refused,
  its reason (`offerRefusalText`, the engine's reason worded with the tile's facts); Construction Options does the same
  (a refused button there is `aria-disabled`, so it stays in the Tab order). The engineer is offered a fort only where
  `isFortSite` holds.
- **Questions, not `window.confirm`** (FR-383, FR-386, FR-387): a job costing $5,000 or more, or more than the treasury holds (`asksFirst`,
  `spendQuestion`) is held in `pendingSpend` and asked by `ConfirmSpend` ("Spend $X" or "Keep the money"); a map click
  keeps the civilian selected until the answer. Tile Info's Cancel asks `cancelQuestion`, worded from the refund the
  engine gives (this turn the price comes back, earlier it is lost); a job started in the same turn as its move is
  undone by two `cancelWorkerAction` orders.
- **Selection** (FR-384, FR-385, FR-433): an accepted plain move ends the civilian's selection; with a civilian selected,
  a click on another tile's civilian selects that one ("Select <type>"), a stack opens its tray, and a move onto the tile
  is a click outside the buttons. The tray shows each civilian's type under its figure.
- **Cursors** (FR-379, FR-380): `selectClickCursors` (`store/selectors.ts`) computes, from `clickCursors`, the cursor of
  every tile once per game and selection, not per scroll; `Tile.tsx` reads its own entry (`{ type: "move" }` is the
  pointer, no entry is `auto`).
- **Marks and lines on Tile Info** (FR-388, FR-391): `Tile/TileFort.tsx` draws the fort (`fort-mark`, titled "Fort level
  N", 16 px, top right or, beside a depot, port or count, top left) where `tile.fortLevel >= 1`; Tile Info shows
  "Fort: level N" and, on the player's own tile with a known resource, `collectionText` ("Collected by the capital: 2
  grain a turn", "Not collected: ..."), read from `collectingHub`.
- **News** (FR-375, FR-376, FR-414): `tilePlaces(game, nameOf)` gives a `PlaceOf`; `eventText` and `newsItems` take it as
  their last argument and add " in <province>" to tile lines (resource found, development, construction and rail
  finished) and `NewsItem.tileId`. `NewsPanel` shows an item with a `tileId` as a `news-place` button: it drops the
  civilian selection, selects the tile and centres the camera (`cameraOnTileId`). The Council line sorts the nominees by
  votes, most first; the event and the Council screen keep the standing order.

**HUD**

- Order (FR-371): header, TurnIndicator, NationStats, ScoreIndicator, TileInfoPanel, ScoreTable, FoodWarning,
  UpkeepWarning, NewsPanel, Debug (only with `?debug`, FR-377). TurnIndicator also shows "At war with X (since turn N)"
  (FR-412) and "N civilians without orders" (FR-432). Advance Turn is `aria-disabled` and `aria-busy` while locked, not
  `disabled`, so it keeps the focus (FR-423).
- ScoreIndicator takes focus; hovering or focusing it shows `score-parts` (treasury, industry, development, work in
  progress, FR-404). UpkeepWarning words `upkeepWarningText(forecast)`: the shortfall and the regiments at risk (FR-393).
- Under 500 px of height the action buttons are two columns and New game and About are icons (FR-424); under 700 px of
  width MapView shows a dismissable "narrow window" line (FR-429).

**Dialogs**

- **Board of Trade** (FR-394, FR-397 to FR-400, FR-434): a buyer or seller we subsidise reads "pays $X with our N%
  subsidy" or "charges $X with our N%" (`BoardBuyer.subsidy`, `BoardSeller.subsidy`, read after this turn's diplomacy);
  Sell starts with what the minors we may trade with want; a new game shows the first-sale line; trades stand
  until changed (FR-1693): the store keeps `standingTrades` and `settle` in `gameSlice.ts` orders them again on the new
  turn (`controls/standingTrades.ts`), logged like any order; the engine still settles one turn's orders.
- **Diplomacy** (`diplomacyView.ts`, `CountryDetails.tsx`; FR-395, FR-407, FR-410, FR-411, FR-416 to FR-418, FR-422): a help line after
  each overture, policy and grant (`overtureHelp`, `subsidyHelp`, `boycottHelp`, `grantHelp`), its numbers read from
  `definisions/diplomacyRules.ts` and `council.ts`; a grant asks first and names the treasury after it (`grantAsk` uses
  `upkeepForecast` with `extraSpend`, because components may not call `tryApplyOrder`, FR-022); Strength and Council vote
  blocks (`compareStrength`, `voteOf`); war on a country no army can reach says so (`no-land-route`).
- **Council and game over** (FR-413, FR-415, FR-425): rank marks read "1st by standing"; the screen says once how nominees
  are chosen; when another nation wins, the Council heading reads "X wins. We lost." and `GameOverModal` begins "Defeat: ...
  " (only when the game names a winner, so a turn-limit end has no defeat line); the Council dialog is a column whose body
  alone scrolls.
- **Capital, Diplomacy, Board at 800x600 and 390 px** (FR-426 to FR-428): a measured fade over the cut edge of a scrolling
  Capital column (`useCutAtBottom`), narrow rules at `max-width: 599.98px` (columns stack, Board rows become blocks).
- **Attack, Battle, Army, Armoury** (FR-419 to FR-421): "N more below" under a scrolling list (`useMoreBelow` in
  `AttackModal.tsx`, also used by `BattleModal.tsx`); "Cancel attack on <province>" per planned attack (`attackCancels`);
  Move and Range marked "(neither is used in battle yet)" (FR-647).

**Engine reads behind them**

- **War needs a reachable province** (FR-406, FR-550). Diplomacy validates and rechecks either the land route or a commissioned squadron on a sea shared by an open embarkation port, an available regiment and the target coast.
- **Scripted peace offers** (FR-408): `combatSystem` records each battle of a war in `War.battles` (`WarBattle`:
  `provinceId`, `turn`, `winnerId`, `loserId`); `beatenInWar(state, nationId, enemyId)` is true when the enemy took a
  province or won a battle; `ai/diplomacy.ts` proposes peace only then, and again after `SCRIPTED_DIPLOMACY.offerAgainTurns`
  (6) turns from its last offer. Its answer to an offer is still `losingWar` (FR-174).
- Also changed, described in their own sections: exact transport amounts and `collectingHub` (Transport), the fixed
  partner tie order (World market), the score parts (Score), `upkeepForecast` (Armies).

**Removed in M12** (FR-442; each name had no importer, checked with grep before the delete): `types/Cursor.ts`,
`types/Sea.ts`, `workers/DeveloperWorker.ts`, and the unused names `getDeveloperActions`, `mockMap5x5` (`testing/mockNation.ts`),
`isValidTileId`, `FORT_LEVEL_COST`, `BuildingId`, `ResourceProductionLevel`. Behaviour replaced: `window.confirm` (now
`Modal` questions), the engine's private `getAllocatedResources` (now `transportShipments`), the turn argument of
`partnerRanking`, `SCRIPTED_DIPLOMACY.offerEveryTurns` (now `offerAgainTurns`), the Deal Book's "Military upkeep" bottom
line, edge scroll under the HUD, the cursor taken from a tile's possible action (now `clickCursors`), and Accept Offer
opening over another dialog.

## M13: computer nations that play

Rows FR-481 to FR-500 (`docs/specs/m13-m16.md`). Every rule is the scripted player's, acts only through Orders, and acts
only on a world with provinces (FR-482 to FR-490) or in "partners" (FR-491 to FR-494), so the two-islands games do not
move (FR-498). New state fields are optional, so M12 saves load and `SAVE_VERSION` stays 1.

- **Army** (`ai/scriptedArmy.ts`, `ai/scriptedWar.ts`, `definisions/combatRules.ts`): `wantedRegiment` orders the first
  regiment of `SCRIPTED_WAR.threatRegiments` (under a threat) or `campaignRegiments` (a campaign) that it can raise this
  turn (FR-482); under a threat the cash floor is `upkeepReserve` counted with the recruit (FR-483). From turn 20, with
  no minor left, `campaignTarget` may name the other Great Power (FR-488) unless a peace with it is under 10 turns old
  (`PairDiplomacy.peaceTurn`, written by `makePeace` in `systems/diplomacySystem.ts`). Once it holds a province it took
  from that country, `warAimHeld` / `warAimHeldSince` (`diplomacy/scriptedAnswers.ts`) stop its attacks there and bring
  a peace offer (FR-489), also within 6 turns of an earlier offer made before the capture. A war on a minor waits for
  `SCRIPTED_WAR.minorWarUpkeepTurns` (4) turns of upkeep in the treasury (M13 T-15).
- **Workforce** (`ai/economy.ts`, `planMigrants`): one migrant a turn while it has fewer healthy workers than a new
  game (FR-485) or its run leaves capacity idle for want of labour (FR-486); never with the can its meal needs this turn
  (`migrantLeavesTheMeal`, read from the warehouse after this turn's run and shipment, M13 T-15).
- **Votes** (`ai/scriptedInfluence.ts`, FR-490, FR-542). Campaign recruitment and training reserve the embassy price.
  Valdoria seeks an embassy in an eligible free minor, proposes a pact, and can pay grants in the four turns before a Council. It reads
  `nextCouncilTurn` and `councilNominees`, as a human reads the HUD's Council line; `tests/engine/purity.test.ts` lets
  this file, and no other in `engine/ai`, reach the council code.
- **Trade between Great Powers** (FR-491 to FR-494): the "partners" trade phase records each Great Power's bids and
  offers in `market.lastOrders` before it clears the orders; `lastTradeOrdersOf` reads it. `partnerRefusal` finds nothing
  against a bid while another Great Power we may trade with exists (`bidSellersOf`) and an offer once that power bid for it
  last turn. `ai/scriptedGreatPowerTrade.ts` caps the scripted player's lumber and steel bids and its goods offers toward
  the other power (`greatPowerTradeCaps`); a bid that power answered last turn goes before the mills' inputs
  (`offeredLastTurn`, M13 T-15), and so does a bid it placed last turn in answer to an offer of the turn before (FR-541:
  the trade phase moves `lastOrders` to `market.ordersTwoTurnsAgo`, read by `tradeOrdersTwoTurnsAgoOf`; without it the
  computer's answer and the person's offer stayed one turn apart). The Board of Trade shows last turn's line ("Valdoria
  bid for 2 last turn"). From turn 7, FR-539 gives one steel bid priority over mill inputs when an eligible human
  rival can trade and the expansion plan needs steel. The bid preserves the upkeep reserve. D2 (FR-1031, FR-1032), on a
  level with the knobs: the caps' `wanted` holds the lumber, steel and raw inputs the other powers bid for last turn,
  and `planTrade` ends with `offerSurplus`, which offers what the nation holds of them beyond next turn's use into the
  holds nothing else took (so no earlier order moves); the caps' `supply` adds the other powers' offered raw inputs of
  last turn to the caps of the mills' input bids. Both work between two computers, which before D2 never traded.
- **Fair play** (FR-497): `diplomacyAfterThisTurn(state, viewerId)` is the FR-246 forecast as one nation sees it: only
  that nation's intents of this turn run through `diplomacySystem`, so neither the Board nor the scripted player sees
  another nation's war, boycott or consulate before it resolves. `tradeBarrier`'s fourth argument names the viewer.
- **HUD and news** (FR-495, FR-496): `borderThreat` in `components/HUD/hudView.ts` (one line for the strongest rival
  army at our border); the news drops the other side's copy of a peace or alliance the player made.
- **Sim harness** (FR-481, FR-500): `tests/engine/sim/harness.ts` plays a 40-turn continent game as the store does with
  one human policy of `tests/engine/sim/humans.ts` (idle, scripted, aggressor, trader) and records every turn;
  `tests/engine/sim/m13Acceptance.test.ts` holds the sim thresholds over seeds 1 to 24.

## D1: difficulty levels that change the computer

Rows FR-918 to FR-929, FR-940 to FR-948, FR-985 to FR-996 and FR-1014 to FR-1023 (`docs/requirements.md`), tuning items in
`docs/ai-tuning/BACKLOG.md` T-020 to T-028 and T-032 to T-036.

- **Where the table lives:** `src/app/engine/ai/computerSettings.ts`, pure data in the headless engine. `ComputerSettings`
  groups the knobs (war, garrison, navy, diplomacy, influence, trade, build, workforce); `COMPUTER_SETTINGS` has a row
  for every `Difficulty`. `BEFORE_TUNING` is the computer before D1: it takes `SCRIPTED_GARRISON`, `SCRIPTED_DIPLOMACY`
  and `SCRIPTED_INFLUENCE` themselves (by reference, so a test or screen that reads the rule constant reads that row)
  and `SCRIPTED_WAR`'s numbers, plus the former local constants of the AI files; every knob added since is off in it.
  Easy, Normal (tuning 2) and Hard spread it and change a few knobs; Introductory shares Easy's row, Nigh on Impossible
  Hard's, Demo Normal's. `SCRIPTED_WAR`'s regiment
  lists stay rule constants (`campaignRegiments`, `threatRegiments`), not knobs; since D4 (FR-1018) the computer reads
  them through `threatRegimentsOf` and `campaignRegimentsOf` (scriptedWar.ts), each type replaced by its category's best
  for the nation's technologies, on every level.
- **D4's knobs (FR-1014 to FR-1021):** `war.generalToFront` (its General goes to the attack's province, `planGeneral`),
  `garrison.guardCapital` (the capital keep set to defend as the turn's last Order, `planGuard`), `navy.warFrigates`,
  `navy.contestFrigates` (the war fleet, `ai/warFleet.ts`: wanted only while the army wants no arms and the treasury is
  at the recruit floor and pays the army's upkeep for every turn left, FR-1023) and `navy.repairBelowHull` (a worn blockader comes home, navalDefence.ts `blockadeOrder`); all
  off in `BEFORE_TUNING`. They are read only while the computer plans at End Turn, so old saves replay unchanged
  (FR-1022).
- **D3's knobs (FR-1024 to FR-1029), the `overtures` group:** `threatAllianceLevel` (it offers an alliance against a
  common threat from that relation level, `ai/scriptedAlliances.ts`; between two computers both offers meet in one End
  Turn, FR-166, and the resolution-time answer `acceptsAlliance` is unchanged, so an offer planned on one computer's view
  can still be refused; a person is asked on each computer's own turn), `joinEmpire` (Join the Empire at dark
  green with its embassy) and `interveneStrength` (`acceptsIntervention`, behind the `computerDiplomacy` marker); all
  off in `BEFORE_TUNING` and on Easy.
- **How systems read it:** each computer rule calls `computerSettings(state)` at the point of use and takes the field it
  needs (`computerSettings(state).war.attackRatio`). The level is `GameState.difficulty`, saved with the game and set at
  New game, so the read is pure and per game: no global, no store, no context. A state without the field, or with a
  word the table lacks, reads Normal, so old saves and recorded Order logs replay as before. The readers:
  `scriptedWar.ts`, `scriptedArmy.ts`, `economy.ts` (and through its `cashReserve` and `upkeepReserve`,
  `scriptedPartners.ts` and `scriptedDeveloper.ts`), `navalDefence.ts`, `diplomacy.ts`, `scriptedInfluence.ts`,
  `scriptedGreatPowerTrade.ts`, `railPlan.ts` and `diplomacy/scriptedAnswers.ts` (a Great Power's answers to the
  human). The Diplomacy screen quotes the same row (`diplomacyView.ts`, FR-925).
- **Per nation (tuning 1, FR-943):** the computer systems call `computerSettings(state, nationId)`. A nation a person
  plays (controller not "scripted") that the script plans anyway, the sims' frozen humans, reads `BEFORE_TUNING` (the
  computer before tuning 1) on every level, so tuning a level never moves its yardstick.
- **Replay (FR-996):** the computer's Orders are logged and replayed, not planned again, so a row's war, garrison,
  trade or influence knobs can change without moving an old save. What a turn reads while it resolves is the diplomacy
  row (`scriptedAnswers.ts`) and, at the start, the `start` row behind the saved `levelStart` marker (FR-944): change
  those only with a rules revision or a new marker.
- **The research rules (D5, FR-997 to FR-1004):** a second start marker, `GameState.researchGates`, set by
  `newGame({ researchGates: true })` and passed back by `sessionReplay.ts` like `levelStart`. `validateOrder` has no
  turn context, so a rule that changes what an order may do is keyed on a marker of the game, not on
  `ctx.rulesRevision`. The gate query is `neededDevelopmentTechnology(state, tile, level)` (orders/queries.ts), read by
  the validator, the scripted developer, the buyer and Tile Info; with the marker the start also drops the hill and
  mountain rail inventions for every nation (FR-998) and Demo starts with free development (FR-999), and `withLevelStart`
  reads the row's `researchStart` instead of `start` (FR-1004). The store does not set it yet (FR-1003, BACKLOG T-030).
  A third, `GameState.livingMinors` (D7, FR-1005, the living minor markets above): `withLevelStart` reads the row's
  `livingStart` in such a game (FR-1013; `researchStart` wins under both), and `greatPowerTradeCaps` adds the late
  standing steel bid (`lateStanding`, FR-1012).
  A fourth, `GameState.computerDiplomacy` (D3, FR-1028), is the one the store does set (`createGameSlice`'s first game and
  `startNewGame`; the sim harness follows): an answer read while a turn resolves (`acceptsIntervention`, FR-1027) reads
  the level's `overtures.interveneStrength` only in a game marked with it, so a save from before D3 resolves its turns
  as it did (FR-1030). Planning-time knobs need no marker (the computer's Orders are replayed from the log).
  The store also sets `GameState.militiaRegrowth` (J10's FR-1191, switched on by tuning T1, FR-1270): the sim harness
  and the app's-game sims follow (FR-1271); an unmarked older save never regrows militia (FR-1272).
- **New game:** `NEW_GAME_DIFFICULTIES` (`components/HUD/hudView.ts`) lists the offered levels (Easy, Normal, Hard,
  Demo). `newGame` saves the level; Demo changes the human's start (`withDemoStart`, FR-561, FR-679), and with
  `levelStart` (the store passes it; engine baselines do not) each computer nation gets its row's `start` (FR-944) and
  the state is marked `levelStart` when any was given, which `sessionReplay.ts` passes back so a replay rebuilds it.
- **Adding a knob:** add the field to `ComputerSettings` and to `BEFORE_TUNING` with the value that keeps today's play
  (off), read it through `computerSettings(state, nationId)` in the system, and give a level a value only with a
  measurement (the level's pin in `tests/engine/sim/difficultyLevels.test.ts` moves on purpose, with its BACKLOG entry).
  The sim harness takes `difficulty`, `playAs`, `landEdition`, `levelStart`, `researchGates` and `livingMinors` (both
  off by default, as the store), and since tuning 2 (FR-992) plays the
  app's game by default (`CURRENT_LAND_EDITION` with the level's start); the protected sims run there. Only the replay
  pins of old saves (the FR-464 two-islands golden, FR-215's frozen M4 seams, the save and replay tests) build edition 1.

## Testing

```bash
npm test                         # all unit tests (Vitest)
npm run test:engine              # tests/engine only
PORT=3123 npx playwright test    # e2e on a free port; starts this checkout's dev server
```

Playwright reads `PORT` (default 3000) and starts its own dev server unless `PW_REUSE_SERVER=1`,
so a run never tests another worktree's server by accident. Engine tests use the two-nation
fixture (`testing/mockNation.ts`, helpers in `tests/engine/fixtures.ts`); tests that predate M1
use the 5x5 `initWorld` map and one engine order per old helper call
(`tests/engine/orders/singleNationOrders.ts`). `invariantViolations` in `tests/engine/fixtures.ts`
also checks the economy after every headless turn: no negative stock or worker count. The engine
never imports `src/app/testing` (ESLint rule, FR-043, now FR-080). No two modules in one folder may differ only by
letter case (NR-044, `tests/tooling/moduleCasing.test.ts`): Windows resolves "./CityView" to `cityView.ts` before
`CityView.tsx`, so a component's data file takes another name (`cityLayout.ts`, `unitGridView.ts`).

## Not on the engine yet

- Generals, medals and offensive naval campaigns by the computer remain future work. M15 supplies merchant construction. M17 supplies operational warships, rail deployment and sea landings. M18r intercepts merchant deals on province maps: `engine/navy/interception.ts` finds a nation's exposure (a closed home approach), and `settlePartnerTrade` asks the trade phase's `Interceptor`, which draws once per carrier, counterparty and commodity from the "interception" stream. The computer never blockades, so today only a human squadron intercepts.
- The maps are fixed templates, `engine/world/twoIslands.ts` (FR-080) and the continent's minor land in
  `engine/world/continent.ts` (FR-145): the same for every seed, so
  e2e specs and M4 can name tiles. Island 2 is island 1 shifted 12 columns (a shift along a row
  keeps the hex neighbours); `settleIsland(map, nationId, cityId, CAPITAL_SITES[i])` puts a capital
  on island i, raises its farm, orchard and plantation neighbours to level 1 and gives the nation
  the island. A new game settles only island 1. No coast or river tiles are placed (decision Q16).
- Transport logic gaps from `docs/rules/04` (river ports, a depot on a port, town
  development) and the power plant are not modelled.
