# Task G11: the Transport Office and the Railyard apart (2026-12-10, branch `wt-g11`)

Size: M (roadmap G11, owner feedback `docs/report/feedback/2026-12-09/README.md`, "Idea to explore (G11)"; FR-1075 to
FR-1077). Branch `wt-g11`, on top of `8a2164e`.

## Outcome

- **Transport Office (FR-1075):** the station's picture and label are the plot "Transport Office" (note "Transport
  orders", target `{ kind: "transport" }`); the label and the picture's click area open Transport Orders
  ("Transportation of Commodities"), as the City HUD's first button and the top bar do (`openCityTarget` sets
  `isTransportAllocationOpen`). Tab order: after the Clothing factory.
- **Railyard is the train (FR-1076):** the train is a label-less area button like the Capitol's halves (`cityAreas()` =
  `capitolHalves()` + `trainArea()`): named "Railyard", tooltip "Open Railyard", clipped to `TRAIN_OUTLINE`, an outline
  traced on `overlays/incoming-train-l1.png` (engine, tender, three wagons); its box is the outline's bounds, so a
  keyboard focus outlines the train and not the patch's 580 x 141 strip of rails. It opens the G2 Railyard popup. The
  `incoming-train` layer now carries `plots: ["railyard"]`, the `station` layer `["transportOffice"]` (the manifest's
  runtimeIds differ; FR-958's test names the difference).
- **Labels over areas (FR-1076):** at 1280x720 the train's outline reaches the Transport Office's label; the area came
  later in the DOM and took the label's click (m18 e2e). `.plot` now has `z-index: 1`, so every label paints over the
  picture areas.
- **Popup and cards (FR-1077):** the Railyard popup is unchanged (banner "Railyard" with the railyard picture; the
  freight-car stand-in keeps that picture). On a phone both are cards: "Transport Office / Transport orders" and
  "Railyard / Freight cars", side by side before the Shipyard.

## Plan-lite

- Change: `city/cityView.ts` (plot, target), `city/cityDevelopment.ts` (layers' plots, `TRAIN_OUTLINE`, `trainArea`,
  `cityAreas`, `labelledPlot`), `city/CityView.tsx` (areas from `cityAreas`), `City.module.css` (label z-index),
  `store/controls/overlaySlice.ts` (transport target).
- Consumers: the City only; the Railyard popup, Transport Orders and the HUD are unchanged.
- Tests: FR-1075 plot, label, picture, dialog flag; FR-1076 outline geometry and points, button name, tooltip, Tab order,
  clip, opens the freight cars, label z-index; FR-1077 banner name and picture, card texts, narrow CSS.
- Verify: `npx vitest run tests/ui/cityMapG8.test.tsx tests/ui/cityView.test.tsx tests/ui/cityDevelopment.test.ts`;
  `e2e/g11-transport-office.spec.ts`, `e2e/g1-city-popups.spec.ts`, `e2e/g8-city-map.spec.ts`, `e2e/m18-capital.spec.ts`.
- Objection: the train is decoration that a player may not think to click; the Railyard has no label on the scene. The
  tooltip, the Tab order and the phone card name it; a small label could be added if the owner wants one.

## Red

`npx vitest run tests/ui/cityMapG8.test.tsx tests/ui/cityView.test.tsx tests/ui/cityDevelopment.test.ts` before the
change: "Test Files 3 failed (3), Tests 9 failed | 56 passed (65)" (no `transportOffice` plot, no `trainArea` or
`cityAreas` export, the station still the Railyard). The FR-1077 popup-banner guard passed from the start (the popup does
not change). After the implementation two older rows failed as expected and were re-recorded with a note: FR-961's
"only a layer's lone plot has a label" (the train has none) and FR-962's click-area list (the train is its own button).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1075 to FR-1077 and re-recorded rows | `npx vitest run tests/ui/cityMapG8.test.tsx tests/ui/cityView.test.tsx tests/ui/cityDevelopment.test.ts` | "Test Files 3 passed (3), Tests 65 passed (65)" |
| UI suite | `npx vitest run tests/ui/` | "Test Files 126 passed (126), Tests 1883 passed (1883)" |
| Full unit suite | `timeout 1500 npm test` | "Test Files 295 passed (295), Tests 5778 passed (5778)", exit 0 |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | no findings |
| In the app at 1440x900 and 390x844; G1 popups, G8 map, M18 City | `PLAYWRIGHT_BROWSERS_PATH=/home/user/pwb PORT=3137 npx playwright test -c pw.local.config.ts --workers=2 --trace off e2e/g11-transport-office.spec.ts e2e/g1-city-popups.spec.ts e2e/g8-city-map.spec.ts e2e/m18-capital.spec.ts` | "22 passed (1.2m)" |

First e2e run: 9 m18 failures, all this change's: the overlap check compared every button's box (the train area's box
overlapped the Transport Office and Lumber mill labels) and the train's area took the Transport Office label's click at
1280x720. Fixed by the label z-index; `labelOverlaps` re-recorded (labels against labels, and each label's centre must
reach the label itself, so a label under an area is still caught).

## Screenshots (outside the repo, `/home/user/g11shots/`, 1440x900 at device scale 1 unless named)

- `g11-city-train-focus-1440.png`: keyboard focus on the train (the Railyard), its outline round the train.
- `g11-transport-office-1440.png`: the station clicked, Transport Orders open over the City.
- `g11-railyard-1440.png`: the train clicked, the Railyard popup (freight cars).
- `g11-city-390.png`: 390x844, the Transport Office and Railyard cards.
- Also from the specs run with `SCREENSHOT_DIR`: the G1, G8 and M18 City shots.

## Judgement calls

- **Own outline, not the manifest's:** the manifest's `incoming-train` hitPolygon takes in the rails' ground up to the
  lumber mill's yard and the station's platform; the traced `TRAIN_OUTLINE` covers only the train, so the lumber mill's
  yard stays the lumber mill's (e2e checks a point there).
- **No label for the Railyard:** like the Capitol's halves, the picture is the control (accessible name, tooltip, focus
  outline, card on a phone). The Transport Office keeps the station's label.
- **The HUD's "Transport orders" button stays**, so Transport Orders now has three ways in from the City view (HUD, station, top bar).
- **Popup art unchanged:** the Railyard banner and the freight car both keep the railyard building picture (G1's
  stand-in, missing-art section 10).

### Integration gate (on PR 141's head 8a2164e + G11 ba3864f)

| Check | Result |
|---|---|
| `npm test` | Test Files 295 passed (295), Tests 5778 passed (5778) |
| `npx tsc --noEmit`, `npm run lint` | clean |
| `npm run build` | exit 0 |
| Playwright, full suite in two shards (2 workers) | 127 passed (5.0m) + 126 passed (5.8m) = 253 |
