# Task C3 and C6: Board wording and Details place, Military words on the Information map (2026-12-07, branch `wt-c3c6`)

Size: M (two small changes, each inside one screen: the Board of Trade's view and the Diplomacy Information map).
FR-905 to FR-909. Owner decisions taken with their suggested options (nobody answers during a run): Q-07 "Let me choose",
Q-05 "Use the Stats strength". Both stay open on the progress page for the owner to change.

## Plan-lite

- Change: C3, the rival's last-turn line is rewritten in a plain ledger voice and Details leave their tab for a "Details"
  section under the Board's table. C6, the Information map's Military word reads `militaryStrength` (the Stats strength,
  FR-204) through one function, `militaryWordOf`, with the same five words and steps.
- Consumers: `boardView.ts` (`rivalLastTurnText`), `BoardOfTrade.tsx` (tabs, panel), `BoardDetails.tsx`, `Market.module.css`;
  `diplomaticMapView.ts` (map, detail and List all read `informationCountries`), the mode note in `TradePolicies.tsx`.
  Game core untouched: `militaryStrength` is the engine's existing query; the word is view text.
- Test rows: FR-905 the three sentences ("Valdoria sought 2 last turn.", "Valdoria had 1 for sale last turn.", "Valdoria
  had 3 for sale last turn; up to 2 unsold."); FR-906 no Details tab, a region "Details" after the table holds every text
  FR-575 listed, none in the rows or the bar; FR-907 three tabs, keys and wrap; FR-908 a tie in Stats reads the same
  although one side has more militia, every word equals `militaryWord(militaryStrength ...)`; FR-909 the steps, exact-step
  cases, a billionth under a step, the note, militia-only minors Poor.
- Verify: `npx vitest run tests/ui/boardOfTrade.test.tsx tests/ui/boardOfTradeTabs.test.tsx tests/ui/buySellWording.test.tsx
  tests/ui/informationMap.test.tsx tests/ui/dialogs.test.tsx`, then the full gate.
- Objection: C3, the wording is mine, not the owner's, and "sought" may read stiff; the section under a 17-row table makes
  the pane scroll on a new game (the rows still all fit, the dialog and page do not scroll). C6, every minor with only
  militia now reads Poor on the map although a battle against it is not free (the card's own stated con).

## Decisions (inferred, for the owner)

- The rival's line: "sought" for a bid, "had N for sale" for an offer, a full stop each, `; up to N unsold` for a sale taken
  back unsold (FR-748: still buyable this turn). Not "bid" or "offer" (FR-563).
- Details sit in the Board tab's panel below the table, under a "Details" heading with a rule above it. The Trade Book and
  Trade policies tabs are unchanged; "Repeat last turn's trades" still shows on Board and Trade policies.
- Steps kept at 0.5 / 0.8 / 1.25 / 2 of our strength; the "at a step reads the higher word" rule kept with the float rounding
  alone forgiven (16 x `Number.EPSILON`, relative to the step), because `strength` divides by 100 once.
- Colonies still read "Colony, counted under [ruler]"; the ruler's strength is its regiments everywhere, colony included.

## Red summary (tests first, before the code)

- C3 (the change's four src files stashed): `npx vitest run tests/ui/boardOfTrade.test.tsx tests/ui/boardOfTradeTabs.test.tsx
  tests/ui/buySellWording.test.tsx` -> `Test Files  3 failed (3)`, `Tests  29 failed | 69 passed (98)`; causes: `Unable to find
  an element by: [data-testid="detail-row-clothing"]` (and coal, timber, steel) since the Details were still on their own tab,
  the tab list still held Details, the line still read "wanted to buy".
- C6: `npx vitest run tests/ui/informationMap.test.tsx` -> `Tests  8 failed | 8 passed (16)`; causes: `Unable to find ... "Arvelia,
  Military Poor, 1 province"` (militia read Excellent by the FR-226 defence), `Valdoria, Military Good` missing once 16
  Minutemen were added, `militaryWordOf is not a function`, and the note still named the Attack preview.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-905, FR-906, FR-907 | `npx vitest run tests/ui/boardOfTrade.test.tsx tests/ui/boardOfTradeTabs.test.tsx tests/ui/buySellWording.test.tsx` | `Test Files  3 passed (3)`, `Tests  98 passed (98)` |
| FR-908, FR-909 | `npx vitest run tests/ui/informationMap.test.tsx` | `Test Files  1 passed (1)`, `Tests  16 passed (16)` |
| Board column test follows the table | `npx vitest run tests/ui/dialogs.test.tsx` | `Tests  52 passed (52)` |
| Whole suite | `npm test` | `Test Files  269 passed (269)`, `Tests  5382 passed (5382)` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| e2e selectors | `e2e/m7-trade`, `m12-money`, `m13-trade`, `m15-people-ships`, `m18-readability`, `market-and-game-over` specs | edited (no Details tab click; the new wording; m7's "table fits the pane" check); Playwright not run in this task |

Not run: Playwright and `npm run test:perf` (told to skip); `npm run build` (no change to routes or config). The m7 e2e
edit replaces "the board pane does not scroll" by "the table ends inside the pane" because the Details now follow the table.
