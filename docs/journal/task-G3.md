# Task G3: the Shipyard like the original, fleets on the map (2026-12-09, branch `wt-g3`)

Size: M (roadmap G3; owner feedback `docs/report/feedback/2026-12-09/README.md`, the original Shipyard `03`;
FR-1061 to FR-1063). Branch `wt-g3`, on top of G4's unit grid (`c6ef92c`).

## Outcome

- **Shipyard on the unit grid (FR-1061):** `shipyardGrid` in `city/unitGrid.ts` feeds G4's `UnitGrid`: tiles "Ships"
  (Trader, Indiaman, the Clipper with Streamlined Hulls or one ordered; Frigate and Ship-of-the-Line where the world has
  provinces, as before), the info panel with the ship's 112 px picture, "Merchant ship" / "Warship, fast|battle", stats
  from `SHIPS` / `WARSHIPS` (merchant: Cargo, Firepower 0, Ready; warship: Firepower, Range, Armour, Hull, Speed, Sea
  speed, Landing force), a sentence, the cost as 48 px pictures with "N (M)" (armaments, lumber, fabric; M is the
  warehouse, since an order takes its materials at once) and "Building: K". No price (ships cost no cash), no stock or
  cash line. "+" and "−" send `setShipyard` ±1 under the old names ("Build one more Trader"), each `validateOrder`ed
  and disabled with its reason ("Needs 2 armaments (0 on hand), 5 lumber (3 on hand)", "Needs Streamlined Hulls",
  "No home berth: the capital has no coast", "None ordered this turn").
- **Fleet operations on the map (FR-1062):** `capital/FleetPanel.tsx` moved (git mv) to `navy/SquadronPanel.tsx`.
  `SquadronPanel` takes the selected fleet; `MapSquadronPanel` (in `MapView`) shows it while `fleetSelection` is ours:
  a region "Fleet operations" at the map's top right beside the HUD, headed by the squadron's name with a Close (drops the
  selection). It keeps everything the Shipyard's panel had: where it is, ships/ARMS/firepower, the ships at the home
  berth that join it, the landing site, the pending order, Destination coast and voyage length, the Task Force Report
  with its four missions and OK, Sail, Set landing site, Return to berth, Cancel fleet order, Relief sortie, closed ports,
  sighted squadrons. Same `setFleetMission` Orders and refusal words. The coast click's orders dialog (FR-891) is
  unchanged and shares `TaskForceReport` / `FleetButton`. Styles moved to `navy/Squadron.module.css`.
- **Out of the Shipyard (FR-1063):** the Capital's Shipyard section keeps its stepper rows and ends with "Squadrons are
  commanded on the map: click yours there to give it orders." The store's `openShipyard` / `capitalOnShipyard` (FR-698's
  route, dead since FR-890) are gone; `ShipyardPanel`'s `bare` prop and `.bare` CSS are gone (nothing else used them).
  The army transport line points to the map ("Sea: select a squadron on the map and click a coast.").

## Plan-lite

- Change: `city/unitGrid.ts` (shipyardGrid), `city/CityBuildingModal.tsx`, `navy/SquadronPanel.tsx` (from
  `capital/FleetPanel.tsx`), `navy/Squadron.module.css`, `navy/FleetOrdersDialog.tsx` (import), `MapView.tsx`,
  `capital/ShipyardPanel.tsx`, `capital/Capital.module.css`, `CapitalModal.tsx`, `store/controls/overlaySlice.ts`,
  `store/gameSlice.ts`, `army/moveChoice.ts`.
- Consumers: the City's Shipyard popup, the map, the Capital's Shipyard section, the Army dialog's transport line.
- Tests: FR-1061 tiles, stats, "N (M)", orders, refusals both ways; FR-1062 panel appears on selection, report, Sail and
  Cancel, Close/Escape/second click, home-berth note; FR-1063 Capital section and the store.
- Verify: `npx vitest run tests/ui/shipyardGrid.test.tsx tests/ui/squadronPanel.test.tsx`; `e2e/g3-shipyard.spec.ts`.
- Objection: a floating panel covers part of the map; at the top right it can cover an eastern squadron or a rival's
  mark. The original shows unit info in its side pane; our HUD pane (250 px) has no room for the Task Force Report yet.

## Red

`npx vitest run tests/ui/shipyardGrid.test.tsx tests/ui/squadronPanel.test.tsx` before the change: "Failed Tests 14"
(14 of 14: no `unit-grid` in the Shipyard popup, `shipyardGrid is not a function`, no "Fleet operations" region on the
map, `openShipyard` still in the store).

## Tests moved or re-recorded

- `tests/ui/taskForceAndDefender.test.tsx` (FR-706), `tests/ui/portLighthouse.test.tsx` (FR-829): render `SquadronPanel`
  with our fleet in place of `FleetPanel`.
- `tests/ui/seaVoyage.test.tsx` (FR-785), `tests/ui/seaMap.test.tsx` (FR-699): open the Fleet operations by selecting the
  squadron (was `openShipyard`).
- `tests/ui/cityPopups.test.tsx` FR-1045 -> FR-1061, `tests/ui/cityView.test.tsx` FR-729 (Shipyard part is the grid),
  `tests/ui/marchOnMap.test.tsx` (transport line).
- e2e: `m17-sea-war.spec.ts` sails, sets the landing site and relieves Sundmark from the map's panel (it still commissions
  in the Capital's rows); `g1-city-popups.spec.ts` drops its Fleet operations exemption; new `g3-shipyard.spec.ts`.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1061 to FR-1063 and the moved tests | `npx vitest run tests/ui/shipyardGrid.test.tsx tests/ui/squadronPanel.test.tsx tests/ui/seaVoyage.test.tsx tests/ui/seaMap.test.tsx tests/ui/taskForceAndDefender.test.tsx tests/ui/portLighthouse.test.tsx tests/ui/cityPopups.test.tsx tests/ui/marchOnMap.test.tsx tests/ui/fleetOnMap.test.tsx tests/ui/capitalDialog.test.tsx tests/ui/capitalSections.test.tsx tests/ui/screenArt.test.tsx` | "Tests 130 passed (130)" (after the text-format fix in the new test) |
| Full unit suite | `timeout 1500 npm test` | "Test Files 292 passed (292)", "Tests 5732 passed (5732)" |
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Lint | `npm run lint` | no findings |
| The Shipyard popup and the map panel at 1440x900 | `PLAYWRIGHT_BROWSERS_PATH=/home/user/pwb PORT=3129 npx playwright test -c pw.local.config.ts --workers=2 --trace off e2e/g3-shipyard.spec.ts` | "2 passed (16.7s)" |
| Specs that open the Shipyard, fleets or popups | same, `e2e/m17-sea-war.spec.ts e2e/sea-map.spec.ts e2e/g1-city-popups.spec.ts e2e/m15-people-ships.spec.ts e2e/m16-ship-unlock.spec.ts e2e/b1-port-blockade.spec.ts` | "12 passed (45.8s)" |
| Capital, lists, unit grid, dialogs, diplomacy, interception, City map | same, `e2e/m18-capital.spec.ts e2e/m11-lists.spec.ts e2e/g4-unit-grid.spec.ts e2e/m12-dialogs.spec.ts e2e/m6-diplomacy.spec.ts e2e/m18r-interception.spec.ts e2e/g8-city-map.spec.ts` | "35 passed (1.3m)" |

## Screenshots (outside the repo, `/home/user/g3shots/`)

`g3-shipyard.png` (page, 1440x900, deviceScaleFactor 1), `g3-shipyard-popup.png`, `g3-shipyard-warship.png` (Frigate
selected, one ordered: "2 (3)" armaments, "Building: 1", the Ship-of-the-Line's "+" greyed), `g3-squadron.png`,
`g3-squadron-panel.png`, `sea-orders.png` (the coast dialog with the moved styles). Iteration: the panel first stood at
the map's top left and covered our own squadron on Testland's west coast, and its title was dark ink on the dark ribbon;
it moved to the top right with the ribbon's ink, and the e2e now checks it leaves the selected squadron's mark in sight.

## For the owner

- The panel stands at the map's top right beside the HUD; the original puts unit info in its side pane, which needs a
  HUD redesign (say if you want that).
- Merchant ships show Cargo, Firepower 0 and Ready only: our ship data has no hull or armour for merchants (the original's
  Indiaman card shows hull 40, armour 5; not modelled), so none was invented.
- Ship sentences are ours, from rules 06 and 08 (the original's flavour text is not recorded).
- The Capital's Shipyard section keeps its rows (like G4's Trade School and University); only Fleet operations left it.
- Commissioning a warship is in the Shipyard; everything else a squadron does is on the map.

## Review fixes

Size S each; one round on the review of 3788f11.

1. Regression: the closed-ports notice and "Sighted squadrons" had moved inside the selected squadron's panel, so a
   nation without warships lost them. `seaWatch(game, nationId)` and the read-only `SeaWatch` block are exported from
   `navy/SquadronPanel.tsx`; the panel, the Capital's Shipyard (under the fleet-on-map line) and the City's Shipyard
   popup (a strip under the unit grid) use it, shown only when there is something to show (FR-1063 wording).
2. The home squadron's panel now says "Orders pending for <name>: select it to change them." when the nation's pending
   fleet order is another squadron's, and its Sail is refused "Only one squadron can be at sea: <name> is off <coast>.
   Return it to berth first." (`FleetButton`'s `oneAtSea`) instead of "Choose a different coast." (FR-1062 wording).
3. Escape inside the panel (its Destination coast select too) closes it (`onKeyDown` on the section, stopped there);
   Close and Escape put focus back on the squadron's map mark.
4. `tests/ui/shipyardGrid.test.tsx`: explicit fixtures with `provinces: []` and with provinces, no `if`.
5. Same file: a pending Clipper without Streamlined Hulls keeps its tile, "+" refused "Needs Streamlined Hulls".
6. `e2e/m17-sea-war.spec.ts` `fleetOnMap`: requires one mark on first open, then clicks the mark by its `data-fleet-id`.

Red first: `npx vitest run tests/ui/shipyardGrid.test.tsx` "Tests 1 failed | 12 passed (13)" (Unable to find
`closed-ports`); `npx vitest run tests/ui/squadronPanel.test.tsx` "Tests 2 failed | 4 passed (6)" (no `other-pending`;
the panel still open after Escape in the select). Items 4 and 5 change tests only and passed at once.

| Claim | Command | Result (quoted) |
|---|---|---|
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Lint | `npm run lint` | no findings |
| UI tests | `npx vitest run tests/ui` | "Test Files 123 passed (123)", "Tests 1842 passed (1842)" |
| Full unit suite | `timeout 1500 npm test` | "Test Files 292 passed (292)", "Tests 5737 passed (5737)" |
| e2e | `PLAYWRIGHT_BROWSERS_PATH=/home/user/pwb PORT=3129 npx playwright test -c pw.local.config.ts --workers=2 --trace off e2e/g3-shipyard.spec.ts e2e/m17-sea-war.spec.ts e2e/sea-map.spec.ts e2e/b1-port-blockade.spec.ts e2e/m18-capital.spec.ts` | "19 passed (53.3s)" |
