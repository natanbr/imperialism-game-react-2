Resuming-here summary (for the orchestrator):
- **Group J leftovers** on `wt-j20` (2026-12-11, roadmap J20, FR-1221's list; FR-1254 to FR-1262): the `trade-round` event records each Great Power's holds and the Market book lists them as "Remaining Merchant Marine" (OC-22); the City HUD's raw foods add what the transport plan hauls ("4/4 +4", ", 4 transporting"; OC-42); owned technologies say "Purchased in Spring 1816 (turn 5)" from a new `nation.technologyTurns` (OC-33); the Board of Trade shows 15 rows until the oil era, then Fuel between Steel and Cotton and Oil last (OC-26, display only); one "Help" menu in the top bar (Advice, Tips, Newspaper, Deal Book, Battle Report, Status) with full keyboard access.
- No rule change, no rules revision; turn-log digests and save sizes re-recorded (old -> new below). [Entry](journal/task-J20.md)

# Task J20: Group J leftovers (OC-22 holds, OC-42 food, OC-33 "Purchased in", OC-26, the help menu)

Size: M (five display items, one state field, no rule change).

## Plan-lite

- **Change.** (1) `settlePartnerTrade` adds `holds: { nationId, holds, left }[]` to its `trade-round` event; `marketRoundHolds` reads it; the Market book lists it. (2) `cityFood(nation, haul)` takes J14's haul per commodity (`transportNeeds` over `knownFreightPlan`, as the Transport dialog); the City HUD shows it. (3) `technologySystem` records `nation.technologyTurns[techId] = state.turn` when a paid technology becomes the nation's; the technology dialog shows "Purchased in". (4) `boardView` shows the oil-era rows by era and puts Fuel after Steel (display only). (5) `HUD/HelpMenu.tsx`, a menu button after About; store action `showBattles`.
- **Consumers.** Market book (between turns and the Board's Market tab), City HUD, technology dialog, Board of Trade, top bar; saves and turn logs (event and state field).
- **Tests.** FR-1254 `tests/engine/marketRound.test.ts`; FR-1255 `tests/ui/marketRound.test.tsx`; FR-1256 `tests/ui/cityView.test.tsx`; FR-1257 `tests/engine/technology.test.ts`; FR-1258 `tests/ui/technologyDialog.test.tsx`; FR-1259 `tests/ui/boardOfTrade.test.tsx`; FR-1260, FR-1261 `tests/ui/helpMenu.test.tsx`; FR-1262 `tests/ui/topBar.test.tsx`, `e2e/j20-help-menu.spec.ts`.
- **Verify.** The files above, tsc, lint, the store pins, full `npm test`, the e2e specs of the top bar, Board, Market book and City.
- **Objection:** FR-1259 splits display order (Fuel after Steel) from settlement order (BOARD_ORDER, Fuel after Horses), J12's reason to skip it. Settlement order decides who gets scarce holds, so moving it is a rule change for a [?] row reading; the Board's display is what the original shows. Accepted for display only and written into the requirement.

## Decisions

- **OC-22: which holds.** The original's Trade Book shows each bidder's holds left during the round; ours is read after it, so the event records both: the holds when the phase began and those its deals left. The book shows "Testland (us): 2 of 4 holds left" under Bidding Nations on every page (the original: its first sheet; our book opens on our first commodity, not the first sheet). Test id `market-round-holds` (the Board already has `market-holds`). A round logged before J20 shows no list.
- **OC-42: which "Transporting".** The haul is the transport plan the Transport dialog shows (`knownFreightPlan` at the nation's capacity, then `transportNeeds`' haul). Livestock and fish add up as one item; canned food is not hauled and shows none. The shortage mark stays FR-981's (held against needed): the original's "Needed / Transporting" pair does not mark, and moving the mark would change FR-981.
- **OC-33: when to record.** At the technology phase that makes the technology the nation's, with the turn now ending (the turn its order was paid), so a withdrawn order never records and the order code is untouched. Every nation, computer too. Starting technologies and older saves have no turn and show no "Purchased in". No rule reads it; no rules revision (outcomes do not move: the stripped digests of the whole revision chain hold).
- **OC-26: the era.** Rules 06 §7.1: 15 rows to 1855, 17 by 1875 (Fuel [?] between Steel and Cotton, Oil last), the Oil tab from Fall 1860. Oil Drilling's first year is 1856, inside that window, so the era is `technologyTurn(state, "oilDrilling")` (inferred, marked in FR-1259). Before it a Fuel or Oil row still shows when we hold, bid or offer it or a minor trades it, so nothing the player owns or ordered hides. The World market (two islands) is a different screen and keeps its 17 rows.
- **The help menu.** Grouping, not moving: the bar's Stats and Deal Book buttons stay, as FR-469 keeps the names and many e2e specs use them. Advice and Newspaper both open the Imperial Times (our ministers' advice is a section of it, FR-658 to FR-660); Advice is disabled with its reason when there is no advice. Battle Report puts last turn's battles of ours back on the Battle screen (`showBattles`), disabled when there were none. Tips is How to play. Status is the Stats dialog. The button's picture is a CSS "?" glyph in the 20 px icon box (no help icon in the interface sheet; a stand-in).

## Red tests

- `npx vitest run tests/engine/marketRound.test.ts`: `Tests 2 failed | 7 passed (9)`: `marketRoundHolds is not a function`.
- `npx vitest run tests/ui/marketRound.test.tsx`: `Tests 1 failed | 15 passed (16)`: `Unable to find an accessible element with the role "list" and name "Remaining Merchant Marine"`.
- `npx vitest run tests/ui/cityView.test.tsx`: `Tests 2 failed | 32 passed (34)`: `expected '20/4' to be '20/4 +4'`, `expected 'Grain: 20 held, 4 needed this turn' to match /, 0 transporting$/`.
- `npx vitest run tests/engine/technology.test.ts tests/ui/technologyDialog.test.tsx`: `Tests 2 failed | 21 passed (23)`: `expected undefined to deeply equal { … }`, `expected 'Cotton Gin' to contain 'Purchased in Spring 1816 (turn 5)'`.
- `npx vitest run tests/ui/boardOfTrade.test.tsx`: `Tests 3 failed | 55 passed (58)`: `expected [ 'trade-row-clothing', …(16) ] to have a length of 15 but got 17`.
- `npx vitest run tests/ui/helpMenu.test.tsx`: `Tests 6 failed (6)`: `Unable to find an accessible element with the role "button" and name "Help"`.

## Pins re-recorded (display data only; outcomes unchanged)

| Pin | Old | New |
|---|---|---|
| `randomMapReplay` seed 7 T10 save (with `trade-round`) | b02ed34e… | c1c4c84f… (stripped digests of the whole chain unchanged) |
| `randomMapReplay` seed 7 T11 save (with `trade-round`) | ef77e798… | 4b2eee9c… (stripped unchanged) |
| `townReplay` continued event log | 17ce7824… | e4e019e1… (stripped 98c015ea… unchanged) |
| `historicalSaveSize` continent T11 / T40 | 113714 / 213802 | 113810 / 213898 |
| `historicalSaveSize` Large T40 / after T40 | 262165 / 263019 | 262263 / 263117 |

No settled-state pin moved for FR-1257: no pinned campaign buys a technology in its window.

## Tests re-recorded (old -> new)

- Board rows (FR-1259): `boardOfTrade.test.tsx` FR-194 row order (17 from turn 1 -> the oil era's 17 with Fuel after Steel), FR-608, FR-184/FR-254 buyers, FR-252/FR-494 bids, FR-257/FR-574 refusals, FR-494/FR-492 rival bid (opened in the oil era for their Oil and Fuel rows), the view test (17 -> 15 rows on turn 1); `boardOfTradeTabs.test.tsx` two FR-574 tests and `commodityIcons.test.tsx` FR-331 (oil era); `e2e/m7-trade.spec.ts` (last row Oil -> Horses, the no-minor row Oil -> Steel).
- Top bar (FR-1262): `topBar.test.tsx` button lists (+ Help after About); `e2e/m13-hud.spec.ts` strip count 10 -> 11 (twice); `e2e/m12b-qa.spec.ts` strip count 10 -> 11, last strip button About -> Help, Advance Turn the 12th stop (was 11th).
- City HUD (FR-1256): `cityView.test.tsx` FR-981 food values and sentences with the transport haul; the visible-text pattern admits "+".

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1254, FR-1255 | `npx vitest run tests/engine/marketRound.test.ts tests/ui/marketRound.test.tsx` | `Tests 9 passed (9)`; `Tests 16 passed (16)` |
| FR-1256 | `npx vitest run tests/ui/cityView.test.tsx` | `Tests 34 passed (34)` |
| FR-1257, FR-1258 | `npx vitest run tests/engine/technology.test.ts tests/ui/technologyDialog.test.tsx` | `Tests 23 passed (23)` |
| FR-1259 | `npx vitest run tests/ui/boardOfTrade.test.tsx tests/ui/boardOfTradeTabs.test.tsx tests/ui/commodityIcons.test.tsx` | `Tests 58 passed (58)`; `Tests 42 passed (42)` (tabs and icons) |
| FR-1260 to FR-1262 | `npx vitest run tests/ui/topBar.test.tsx tests/ui/helpMenu.test.tsx` | `Tests 35 passed (35)` |
| Pins | `npx vitest run tests/store/randomMapReplay.test.ts tests/store/townReplay.test.ts tests/store/historicalSaveSize.test.ts` | `Tests 12 passed (12)`; `Tests 19 passed (19)` (save sizes) |
| Types | `npx tsc --noEmit` | no output |
| Lint | `npm run lint` | no output |
| Full suite | `npm test` | `Test Files 335 passed (335)`, `Tests 6140 passed (6140)` |
| FR-1262 e2e | `npx playwright test -c pw.local.config.ts e2e/j20-help-menu.spec.ts --trace off --workers=1` | `2 passed (16.0s)` |
| Top bar, Market book, City, trade e2e | batch 1: m13-hud, j15-market, g8-city-map, m16-ship-unlock; batch 2: temporary copies of m12b-qa and m5-hud-scroll (chromium path) with m13-hud's two strip tests; batch 3: m7-trade, m13-trade, m18g-books, m12-money, m18f-credit, tutorial, m6-dialogs; batch 4: a copy of m15-people-ships, g1-city-popups, m12-save | batch 1 `30 passed` (m13-hud's 2 strip counts failed, then re-recorded); batch 2 after re-recording m12b-qa `10 passed (45.3s)` (m5-hud-scroll had passed: `9 passed`); batch 3 `23 passed`, m7-trade's one test re-recorded, then with j15-market `2 passed (22.9s)`; batch 4 `9 passed (1.9m)` |

e2e environment: `npx next dev --port 3420` (webpack, `NEXT_DIST_DIR=.next-e2e`), `PORT=3420` and an untracked `pw.local.config.ts` with chromium at /opt/pw-browsers/chromium; specs that set their own `launchOptions` (m12b-qa, m5-hud-scroll, m15-people-ships) ran from temporary untracked copies with the path added, deleted after.

## Review fixes

- Help menu focus (FR-1261): `choose` unmounted the focused item before `entry.run()`, so the opened Modal took the body as its opener. Help now takes the focus before `run()`. Test first: `tests/ui/helpMenu.test.tsx` "a chosen screen opens with the focus on Help..." failed (`expect(document.activeElement).toBe(help())` got body); now `Tests  7 passed (7)`. `e2e/j20-help-menu.spec.ts` closes the Stats dialog with Escape and expects Help focused: `PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb PORT=3123 npx playwright test -c pw.local.config.ts --trace off --workers=1 e2e/j20-help-menu.spec.ts`: `2 passed (15.4s)`.
- Fuel order (FR-1259): while a Fuel row shows, the holds tooltip ends "(Fuel settles after Horses, not where its row stands.)" (`HOLDS_SPENT_FUEL_NOTE`); the stale `BOARD_ORDER` comment in `definisions/partnersMarket.ts` now says the Board shows Fuel after Steel in the oil era. Test: `tests/ui/j4Holds.test.ts` FR-1259: `Tests  9 passed (9)`; `tests/ui/boardOfTrade.test.tsx`: `Tests  58 passed (58)`.
- `e2e/m11-lists.spec.ts` expected 17 Board rows at turn 1; since FR-1259 the Board shows 15 before Oil Drilling. Counts and comment updated: `5 passed (20.6s)`.
- Checks: `npx tsc --noEmit`: no output; `npm run lint`: no output.
