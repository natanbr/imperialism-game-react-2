# Task G4, G5 and G6: one unit grid for the Armoury, University and Trade School (2026-12-09, branch `wt-g4`)

Size: M (roadmap G4, G5, G6; owner feedback `docs/report/feedback/2026-12-09/README.md`, the original Armory `05`;
FR-1055 to FR-1060). Branch `wt-g4`, on top of G8's `6e7d671`.

## Outcome

- **One layout (FR-1055):** `city/unitGrid.ts` (no React) builds the items, `city/UnitGrid.tsx` draws them: an info panel
  for the selected item at the left (above the tiles at 720 px and less, the two scrolling as one) and the tiles on the
  theme's frame material at the right: each tile a select button (`aria-pressed`) with the item's 80 px picture and its
  name, then the original's arrows: "−", the count ordered this turn, "+". A tile, "−" or "+" selects the item. Each arrow
  sends the Order the old control sent; a refused one is disabled with its reason as tooltip and description ("−" at 0:
  "None ordered this turn").
- **The info panel (FR-1056):** name (h3), category or grade, the stats beside a 112 px portrait (the original's stat
  block), what it does (civilians, workers), then "Cost": one 48 px picture per input over "N (M)", then the price and
  "Training: N" beside it, then the refusal ("Cannot recruit one more: Not enough armaments"). No cash anywhere, no labour
  row, no bordered card.
- **Armoury (G4, FR-1057):** the City popups' frame and banner (armory picture, "Armoury", ×; no Level or Upgrade), under
  it the note and the army upkeep (and its warning); 7 regiment tiles (`recruitableFor`); Firepower, Move, Range (muted,
  "Move and Range are not used in battle yet."), Entrench Yes/No; worker, armaments, horses, Fuel; a horse regiment adds
  "Horses: +N a turn". `armouryView` now gives `inputs` (need, left), `price`, `priceShort`, `horseSupply` in place of the
  Cost and At hand texts and the treasury.
- **University (G5, FR-1058):** a tile per civilian (FR-683's Driller rule), "Civilian", Works on / Appears, a sentence
  from rules 03, 2 paper and 1 expert worker, the fee. The refusal words moved to `universityRefusal`, shared with the
  Capital's section.
- **Trade School (G6, FR-1059):** Trained worker, Expert worker, Migrant: grade pictures, "From an untrained worker",
  Labour per turn, the worker trained and paper (or the migrant's canned food, clothing, furniture), the price, "Training"
  or "Arriving: N", the migrant cap as a stat. FR-047's button names kept. New: "+" is disabled with the engine's reason
  (it used to stay enabled and the refusal came as a toast).
- **Capital (FR-1060):** its Trade School and University sections keep their rows (the `bare` props are gone, as nothing
  else used them); its Armoury button opens the new Armoury.

## The count format (owner: "merge them together 1 (2) -> 1 (1) + a new label showing 'training: 2' next to the price")

Each cost input reads "N (M)": N what one more takes, M what is left after this turn's orders (free workers of the grade,
the warehouse after the reservations). Ordering one turns "1 (2)" into "1 (1)"; the price stands beside "Training: K",
the count ordered. So the original's separate Cost and Available rows are one row, and nothing is shown twice except K,
which also sits on the tile's counter (the original's counter; the owner asked for the label beside the price too).
M < N is marked ✗, faded and red, with ", short" in its words. The cash is not shown beside the price (the HUD shows it);
a price above the buying power is marked short the same way.

## Plan-lite

- Change: `city/unitGrid.ts`, `city/UnitGrid.tsx`, `city/UnitGrid.module.css` (new); `ArmouryModal.tsx` (rewritten),
  `army/armouryView.ts` (inputs), `army/Army.module.css` (the cards' rules out, the strip in), `city/CityBuildingModal.tsx`
  (two bodies, a flush body), `city/City.module.css`, `capital/UniversityPanel.tsx`, `capital/LabourPanel.tsx` (no `bare`).
- Consumers: the City (Armoury, University, Trade School) and the Capital's Armoury button.
- Tests: FR-1055 tiles, selection, arrows, disabled reasons, keyboard order; FR-1056 "N (M)", short marks, price,
  "Training"; FR-1057 banner, no cash, stats, horse supply, refusals; FR-1058, FR-1059 orders and words; FR-1060 Capital.
- Verify: `npx vitest run tests/ui/armouryDialog.test.tsx tests/ui/unitGridSchools.test.tsx tests/ui/era3Armoury.test.tsx`;
  `e2e/g4-unit-grid.spec.ts`.
- Objection: the Trade School's "+" now disables where it used to toast; the words are the engine's reasons, so no order
  the engine accepts is blocked (each "+" is `validateOrder` of exactly the order it sends).

## Red

`npx vitest run tests/ui/armouryDialog.test.tsx` before the component: "Tests 26 failed | 2 passed (28)" (the new
`armouryView` shape left `ArmouryModal.tsx` uncompilable); `npx vitest run tests/ui/unitGridSchools.test.tsx`: "10 failed
| 1 passed (11)" (no `unit-grid`, no "Civilians"/"Workers" lists; the FR-1060 Capital test passed, as it should).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1055 to FR-1060 unit and component | `npx vitest run tests/ui/armouryDialog.test.tsx tests/ui/unitGridSchools.test.tsx tests/ui/era3Armoury.test.tsx tests/ui/cityPopups.test.tsx` | "Tests 65 passed (65)" |
| Full unit suite | `timeout 1500 npm test` | "Test Files 290 passed (290), Tests 5716 passed (5716)" |
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Lint | `npm run lint` | no findings |
| The three screens at 1440x900 and 700 px | `PLAYWRIGHT_BROWSERS_PATH=/home/user/pwb PORT=3127 npx playwright test -c pw.local.config.ts --workers=2 --trace off e2e/g4-unit-grid.spec.ts` | "2 passed (19.2s)" |
| Specs that open these screens or the Capital | same, `e2e/g4-unit-grid.spec.ts e2e/m8-armies.spec.ts e2e/b3-era3.spec.ts e2e/m11-lists.spec.ts e2e/m15-people-ships.spec.ts e2e/g1-city-popups.spec.ts e2e/g8-city-map.spec.ts e2e/m18-capital.spec.ts` | "31 passed (1.5m)" |

## Screenshots (outside the repo, `/home/user/g4shots/`)

`g4-armoury.png`, `g4-university.png`, `g4-tradeSchool.png` (the page at 1440x900, deviceScaleFactor 1, over the City),
`g4-<screen>-popup.png` (the popup alone), `g4-armoury-700.png` (700 px wide: the info panel above the tiles). From
`e2e/g4-unit-grid.spec.ts` with `SCREENSHOT_DIR=/home/user/g4shots`. Iterations: the portrait first stood beside the
name (an empty band under it), then beside the stats as the original; the University's long stat values wrapped beside
the portrait, so "Works on" is two words and "Appears" reads "Next turn"; at 700 px the info panel was cut, so the grid
scrolls as one there.

## For the owner

- The count format above: "N (M)" per input, the price, "Training: K" beside it; K also on the tile's counter.
- Tiles show the item's name under its picture (the original shows only pictures); say if they should go.
- The Trade School's "+" now greys out with the reason instead of answering with a toast.
- The Capital's Trade School and University sections keep their old rows; only the City's popups use the grid.
- Regiments have no description sentence: the original's ("These men move rapidly across all terrain ...") describe
  battle rules our battle model does not have (FR-219), so none was invented.

## Review fixes

1. **Armoury "−" checked by the engine (FR-1057).** `validateRecruitment` refuses even lowering while another country
   holds the capital province, the type is no longer recruitable or the world has no provinces, but "−" was enabled
   whenever the count was above 0. `armouryView` now also validates `setRecruitment` with `count - 1` when `count > 0` and
   puts the reason in `lessRefusal` (same words as "+", `moreRefusalText`); `armouryGrid` disables "−" with it as
   tooltip and description. Red first: "−" was enabled (`expected false to be true`); green after. The reason reads
   "Not possible on that tile" (REFUSAL_TEXT for `invalid-target`), the same words "+" already shows in that case.
2. **Migrant refusal names only the short goods (FR-1059).** It listed all three goods; now only those with stock below
   the need. Red first: `Received "Needs 1 canned food, 1 clothing, 1 furniture"`, expected "Needs 1 clothing, 1 furniture".
3. **Test names and exact text.** The Armoury test named for Tab/Enter only focuses "+" and clicks it: renamed to what it
   checks ("the tile's buttons in order are native buttons (select, "−", "+"); a focused "+" clicked orders one"). The
   University's Rancher refusal is now pinned exactly: "Needs Feed Grasses" (was `/^Needs /`).

Gate after the fixes: `npx tsc --noEmit` exit 0; `npm run lint` no findings; `npx vitest run tests/ui` "Test Files 121
passed (121), Tests 1823 passed (1823)"; `timeout 1500 npm test` "Test Files 290 passed (290), Tests 5718 passed (5718)".

### Integration gate (branch claude/project-thread-2v2yv6: main after PR 140 + G4-G6 88284b8)

| Check | Result |
|---|---|
| `npm test` (wt-g4 after the review fixes, same tree) | Test Files 290 passed (290), Tests 5718 passed (5718) |
| `npx tsc --noEmit`, `npm run lint` | clean |
| `npm run build` | exit 0 |
| Playwright, full suite (2 workers) | 241 passed (8.9m) |
| `npm run test:perf` | Test Files 4 passed (4), Tests 4 passed (4) |
