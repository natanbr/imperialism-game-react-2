# Task J8: sellable stock and the deal price (2026-12-11, branch `wt-j8`)

Resuming-here summary (for the orchestrator):
- **Sellable stock, prices down to 10%** on `wt-j8` (2026-12-11, roadmap J8, OC-10, OC-11, FR-1123 to FR-1127): an offer may not take this turn's industry inputs (Board's Available shows the same; "+" says "This turn's industry uses the rest"); a price falls to 10% of its start (ceiling 250% kept); rules revision "j8".
- **Deals at this turn's clearing price (FR-1125) built, measured and reverted:** it moved the protected Hard row 5 -> 9 diplomat wins (range 3 to 7) and M13 FR-539 18 -> 15 (required 18); BACKLOG T-046 has every number and the variants, for the owner to decide.
- Only the marker pins moved ("ports" -> "j8"). Evidence: `tests/engine/j8Market.test.ts` (9), `tests/ui/boardOfTrade.test.tsx` FR-1124, full `npm test` 5832 + 3 pins re-recorded.

Size: M (roadmap J8; OC-10, OC-11 in `docs/report/original-comparison-2026-12-11/README.md`; rules 06 sections 2, 4,
7.2). FR-1123 to FR-1127 (FR-1128, FR-1129 unused). BACKLOG T-046 (T-047 unused).

## Plan-lite

- Change: `engine/market/sellable.ts` (new: `sellableStock`, `sellsAfterIndustry`), the sell check in
  `orders/tradeOrders.ts`, `boardOfTrade`'s `available` (`market/partners.ts`), the refusal text and the Available tooltip
  (`components/market/boardView.ts`, `BoardOfTrade.tsx`); `PRICE_FLOOR_J8` (`definisions/marketPrices.ts`), a `floor`
  argument to `nextPrices` (`market/market.ts`), used by `partnersTrade` under "j8" (`systems/tradeSystem.ts`); "j8" in
  `RULES_REVISIONS`, `settlementRevision` returns it on province maps (`types/GameState.ts`).
- Consumers: the sell-order validation (human Board, computer `propose`), the Board of Trade, the trade phase's price step.
- Tests: FR-1123 4 of 10 lumber sellable with 3 furniture ordered, the 5th refused, production makes all 3; two islands
  unchanged. FR-1124 Available 4, refusal wording, header tooltip. FR-1126 horses at $30 hold under "j8", lifted to $150
  under "ports"; floor and ceiling per commodity. FR-1127 marker "j8", two islands "m18d", older revision keeps 50%.
- Verify: `npx vitest run tests/engine/j8Market.test.ts tests/ui/boardOfTrade.test.tsx`, then the full `npm test`.
- Objection: the sellable check reads this turn's production plan, so raising a production order after an offer is
  refused by its own stock check (the offer already left the warehouse); whichever order comes first wins, as in the
  original's single warehouse. And FR-1125, the bigger half of OC-11, is not shipped (see below).

## Decisions

- **FR-1125 deferred (protected floor failed).** Built as: the FR-065 step first, on this turn's ordered units (offers =
  supply, bids = demand), every deal at that price, reserves at the board price. 13 new tests passed, but the diplomat
  sims moved: Easy 20 -> 21, Normal 13 -> 14, **Hard 5 -> 9** (range 3 to 7); M13 FR-539 Board row 18 -> 15 (required 18).
  A second reading (step on a dry run of the deals, then deals at it) gave 20 / 15 / 10, worse. The old 50% floor with
  the price-first step gave the same as the 10% one, so the floor is not the cause. Per the brief and the BACKLOG rule
  (build what is safe, revert the rest), the price-first step is reverted; all numbers are in BACKLOG T-046.
- **The floor ships alone:** sellable stock + 10% floor measured 20 / 13 / 5, identical to the pins; no sim row moved.
- **The sellable check is an order rule**, gated on the map (`settlementRevision !== "m18d"`), so two islands (whose saves
  replay from turn 1) is untouched; the new marker makes an old province-map save checkpoint at its saved position on
  load, so its historical orders are never re-validated under FR-1123.
- **Ceiling kept at 250%:** rules 06 section 7.2 names no other clamp.

## Red

`npx vitest run tests/engine/j8Market.test.ts` with a stub `sellableStock` (the whole warehouse) and `PRICE_FLOOR_J8 = 0.5`,
before the implementation (13 tests then, FR-1125's four included):

```
Tests  8 failed | 5 passed (13)
AssertionError: expected 10 to be 4            (FR-1123, FR-1124: the warehouse, not the sellable stock)
AssertionError: expected 150 to be less than or equal to 31   (FR-1126: the 50% floor)
AssertionError: expected 0.5 to be 0.1
AssertionError: expected 'ports' to be 'j8'    (FR-1127)
```

## Pins re-recorded (old -> new; marker only, "ports" is 3 characters longer than "j8")

| Pin | Old | New |
|---|---|---|
| `randomMapReplay` T10 digest | 5a6a3788...537069 | e84d6724...91f5d2 (substituting "ports" recovers the old) |
| `randomMapReplay` T11 digest | 2916fbed...014b20 | 46a5df10...387078 (substituting "ports" recovers the old) |
| `historicalSaveSize` T11 / T40 | 111984 / 207673 | 111981 / 207670 |
| `historicalSaveSize` Large T39 / after T40 | 254453 / 255143 | 254450 / 255140 |
| marker asserts (`'ports'` -> `'j8'`) | 13 lines in merchantInterception, oilRefinery, portBlockade, standingOffers, developerSave, townReplay | |

No sim floor or record moved (difficulty levels, M13, M14, FR-597, FR-247, FR-125 all pass unchanged).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1123, FR-1124, FR-1126, FR-1127 | `npx vitest run tests/engine/j8Market.test.ts` | `Tests  9 passed (9)` |
| FR-1124 on the screen, marker asserts | `npx vitest run tests/engine/j8Market.test.ts tests/ui/boardOfTrade.test.tsx tests/engine/standingOffers.test.ts tests/engine/merchantInterception.test.ts tests/engine/oilRefinery.test.ts tests/engine/portBlockade.test.ts tests/store/developerSave.test.ts tests/store/townReplay.test.ts` | `Test Files  8 passed (8)`, `Tests  125 passed (125)` |
| Market, orders, credit, upkeep unchanged | `npx vitest run` partnerMarket, partnerOrders, market, upkeep, creditSpending, creditSettlement, developer/profit (with the above) | `Tests  344 passed (344)` |
| Full suite (final code) | `npm test` | `Test Files  2 failed \| 301 passed (303)`, `Tests  3 failed \| 5832 passed (5835)`: the 3 marker pins below |
| Marker pins re-recorded | `npx vitest run tests/store/historicalSaveSize.test.ts tests/store/randomMapReplay.test.ts` | `Test Files  2 passed (2)`, `Tests  29 passed (29)` |
| FR-1125 measured (reverted) | probe of `difficultyLevels`' 24 diplomat games per level, variants C, B, D, E | C `easy 21, normal 14, hard 9`; E `easy 20, normal 13, hard 5` (BACKLOG T-046) |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | no output, no problems |
| Board e2e | `npx playwright test e2e/market-and-game-over.spec.ts e2e/m13-trade.spec.ts --trace off --workers=1` (own `next dev` on 3123 with webpack: Turbopack does not find Next through the worktree's symlinked node_modules; Chromium via the memory recipe) | `6 passed (1.1m)` |

## Follow-ups (out of scope)

- FR-1125 / T-046: deals at this turn's clearing price, waiting on the owner (re-tune the levels around it, or wait).
- OC-46: minors without a consulate still bought our goods in the original (pass 3); ours refuses them.
- A subsidy lowered our sale price in the original (pass 3, 10%); check FR-189's sell side against it.
- The overseas profit (FR-636) is valued on the board's prices; with FR-1125 it may want this turn's.
