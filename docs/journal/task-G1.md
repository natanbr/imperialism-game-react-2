# Task G1 and G2: one popup style for every City building (2026-12-09, branch `wt-g1`)

Size: M (roadmap G1 and G2, owner feedback `docs/report/feedback/2026-12-09/README.md`, sketch `01`, original Railyard
`04`; FR-1038 to FR-1045). Branch `wt-g1` from `d4f019f`.

## Outcome

- **One banner (FR-1038 to FR-1040):** every City building popup (the eight production buildings, Power Plant, Trade
  School, Railyard, University, Shipyard) starts with `city/BuildingBanner.tsx`: the building's picture at 48 px, its
  name in the heading face on the ribbon's dark brown, "Level N" (steps of the capacity ladder reached, `buildingLevel`),
  "+N next turn" while an expansion is ordered, the Upgrade icon ("Upgrade <name>", tooltip "Expand to 8: 4 Lumber, 4
  Steel", the Expand order; "Build Power Plant" before the plant stands), a cancel icon while one is ordered, and the ×.
  Flush at the popup's top, the full width (the e2e measures it: 0 to 1 px). A scoped rule in `globals.css`
  (`[data-popup-banner]`) stops the dialogs' own title ribbon and close frame from drawing inside it.
- **No cards, no labour (FR-1041):** no popup has the labour bar, Labour or Food rows, or a framed card. The Capital
  keeps its labour bar, cards and Expand buttons (`ProductionCard`, `PowerPlantCard`, `LabourBar` unchanged; the City
  popup no longer uses them).
- **Equation and sliders (FR-1042, FR-1043):** `recipeEquations` reads RECIPES and groups outputs that share labour and
  inputs (metal works: 2 labour + 2 steel => hardware / armaments, as the sketch). Pictures 52 px in the equation, 40 px
  in the rows; each input's stock in a badge (✗, faded, when short). One row per product: picture, name, 0, a slider to
  FR-119's max, the top, the amount; a change sends `setProduction` with the amount (the − / + buttons' order).
- **Power Plant:** "1 Fuel => 1 labour" and one "Fuel burned" row (`setPowerPlant`).
- **Railyard, G2 (FR-1044):** "2 labour + 1 lumber + 1 steel => freight car" and one "Freight cars" row (N in service
  beside the name); the slider is the cars ordered this turn, its top what the engine accepts (`railyardView` probes
  `changeTransportCapacity`), a change sends one order of the difference. The "Transportation of Commodities" button
  (the top bar has it) and Town income (the Capital's Transport section keeps it, FR-624) left the popup.
- **Trade School, University, Shipyard (FR-1045):** under the banner with a `bare` prop (no frame, no h3), otherwise as
  they were (G3 to G6 redo them). The Shipyard keeps Fleet operations and its Task Force boxes until G3.
- **Tutorial:** the production step's text says "Drag a product's slider" (was "Use + and − on a card").
- **Art:** the Upgrade badge is a stand-in inline SVG in the theme's tokens; the freight car borrows the railyard
  building. Both asked for in `docs/art/missing-art.md` section 10.

## Plan-lite

- Change: `city/buildingPopup.ts` (pure: `buildingLevel`, `recipeEquations`, `equationText`, `railyardView`, the Power
  Plant and freight-car equations), `city/BuildingBanner.tsx`, `city/BuildingPopupParts.tsx` (`Equation`,
  `AmountRow`), `city/CityBuildingModal.tsx` (rewritten bodies), `city/City.module.css`, `globals.css` (banner scope),
  `capital/LabourPanel.tsx`, `UniversityPanel.tsx`, `ShipyardPanel.tsx` (`bare`), `Capital.module.css` (`.bare`).
- Consumers: the City's popups only; the Capital renders the old cards.
- Tests: FR-1038 banner first, named, one heading, CSS flush; FR-1039 levels table and banner; FR-1040 tooltip, order,
  cancel, Build/Upgrade Power Plant, none where nothing upgrades; FR-1041 no labour or card, Capital keeps both;
  FR-1042 equations from RECIPES, pictures >= 48 px, sentence names; FR-1043 slider bounds, step, order, disabled;
  FR-1044 railyard max and deltas, no transport button or Town income; FR-1045 panels' controls stay.
- Verify: `npx vitest run tests/ui/cityPopups.test.tsx tests/ui/cityView.test.tsx`; `e2e/g1-city-popups.spec.ts`.
- Objection: a slider sends an order per step while dragging (each one validated and absolute, so the last wins; the
  Railyard's are deltas computed from the store's current count, so they stay consistent). A refused step leaves the
  slider where the game is.

## Red

`npx vitest run tests/ui/cityPopups.test.tsx tests/ui/cityView.test.tsx` before the change: "Test Files 2 failed (2),
Tests 2 failed | 26 passed (28)" (cityPopups.test.tsx failed to load: `@/components/city/buildingPopup` missing; the
two re-recorded FR-729 tests failed on the labour bar and "Upgrade Lumber mill").

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1038 to FR-1045 unit and component | `npx vitest run tests/ui/cityPopups.test.tsx tests/ui/cityView.test.tsx` | "Test Files 2 passed (2), Tests 45 passed (45)" |
| Full unit suite | `timeout 1500 npm test` | "Test Files 288 passed (288), Tests 5687 passed (5687)" |
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Lint | `npm run lint` | no findings |
| Build | `npm run build` | "○ (Static) prerendered as static content" |
| The popups in the app at 1440x900 | `PORT=3131 npx playwright test -c pw.local.config.ts e2e/g1-city-popups.spec.ts` | "3 passed (18.1s)" |
| Specs that open City popups or the Capital | same, `e2e/m18-capital.spec.ts e2e/tutorial.spec.ts e2e/m18h-towns.spec.ts e2e/play-turns.spec.ts e2e/m18-readability.spec.ts e2e/m11-lists.spec.ts` | "32 passed (1.2m)" |

First full run found FR-086 (no colour literal outside tokens.css): the stand-in SVG and three translucent CSS colours
now use the tokens (`color-mix` of `--chrome-ribbon-ink`, `--color-border-strong`; the SVG's `style` fills).

## Screenshots (outside the repo, `/home/user/g1shots/`)

`g1-<building>.png` (the page at 1440x900) and `g1-<building>-popup.png` (the popup alone) for metal-works,
textile-mill, lumber-mill, food-processing, power-plant, railyard, trade-school, university, shipyard. They come from
`e2e/g1-city-popups.spec.ts` with `SCREENSHOT_DIR=/home/user/g1shots`.

## For the owner

- Level is the capacity ladder's step (a mill of 2 is Level 1, of 4 Level 2). The capacity itself is the Level's
  tooltip; say if it should be written out.
- The cancel icon (an arrow turning back) shows only while an expansion is ordered this turn.
- Each input shows its warehouse stock in a small badge on its picture; the sketch has none. Say if it should go.
- Railyard: the "Transportation of Commodities" button and Town income left the popup (the top bar and the Capital's
  Transport section keep them). G11 may move transport orders to a Transport Office.
- Not done here (G3 to G6): the Shipyard, University and Trade School layouts; the Shipyard's h4 headings and Task
  Force boxes stay until G3.
