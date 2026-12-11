# Task J4: holds spent by the deals that happen (2026-12-11, branch `wt-j4`)

Resuming-here summary (for the orchestrator):
- **Holds spent by real deals** on `wt-j4` (2026-12-11, roadmap J4, OC-05, card Q-26 built on "Original rule", FR-1228 to FR-1232): each offer may use every hold, the bids together still fit them; at End Turn the deals spend the holds in the Board's order and a deal with none left fails ("no free hold" in the news and the Deal Book); Board "Holds: 1 of 4 for buying; selling up to 4 a row" with the rule as tooltip; rules revision "j4".
- **No game marker needed:** every protected sim passes unchanged (the computer still budgets offers and bids together, BACKLOG T-063); only the marker pins moved ("j10" -> "j4").
- Evidence: `tests/engine/j4Holds.test.ts` (8), `tests/ui/j4Holds.test.ts` (8), re-recorded Board unit and 4 e2e specs, full `npm test` below.

Size: M (roadmap J4; OC-05 in `docs/report/original-comparison-2026-12-11/README.md`; rules 06 sections 2, 3, 7.1).
FR-1228 to FR-1232 (FR-1233, FR-1234 unused). BACKLOG T-063.

## Plan-lite

- Change: `engine/market/holds.ts` (new: `holdsSpentByDeals`, `bidHoldsOf`); the holds check in `orders/tradeOrders.ts`
  (an offer against the holds alone, bids summed); `settlePartnerTrade` option `holdShortfall` (a sale the holds cut short
  reports "no-hold"), passed by `partnersTrade` under "j4"; "j4" last in `RULES_REVISIONS`, `settlementRevision` returns
  it. UI: `boardView` holds figure, tooltip and "+" refusal by side; `BoardOfTrade` tooltip; `TradeBook` remaining holds;
  City HUD holds item (`city/holdsItem.ts`); the `offer-unsold` news line names "no free hold".
- Consumers: the trade-order check (person and computer `propose`), the trade phase, the Board, Trade Book, City HUD, news.
- Tests: FR-1228 8 units offered with 4 holds and 4 bid, a 5th clothing or a 5th bid unit refused, two islands keeps
  FR-063, `tradeCapacityOf` unchanged; FR-1229 clothing (row 1) takes all 4 holds, furniture back with "no-hold", coal's
  money back; a sale cut by holds says "no-hold" though Valdoria then served Arvelia; FR-1231 marker, "j10" replay keeps
  "served-first"; FR-1230 texts.
- Verify: `npx vitest run tests/engine/j4Holds.test.ts tests/ui/j4Holds.test.ts`, the protected sims, then `npm test`.
- Objection: the settlement already spent holds deal by deal (FR-188's "no-hold" branch, unused while the order check
  kept every turn within the holds), so the engine half is mostly the order check; the person gains room the computer
  does not use (T-063), a small edge for the person on every level until tuning.

## Decisions

- **Settlement code kept**: `settlePartnerTrade` already walks BOARD_ORDER and takes one hold per unit (`take` for a
  buyer, step 2 for a seller), with `offer-missed` "no-hold" and money back for a purchase. Only the seller's report
  changed: under "j4" an unsold rest is "no-hold" whenever the holds stopped a sale a minor wanted (before, FR-255 could
  say "served-first" when another Great Power then filled the minor).
- **The computer unchanged** (FR-1232): `tradeCapacityOf` keeps its meaning (holds less offers and bids) and the AI
  budgets with it, so no computer order changes; the looser check accepts every order the old one did. Logged as T-063.
- **Two islands keeps FR-063**: its "world" settlement has no holds at all, so offers must still fit when placed.
- **Wording (FR-563)**: the Board says "for buying" / "selling", never "bid" / "offer" (`buySellWording` caught the first draft).
- **Two islands HUD**: `tests/ui/cityView.test.tsx` FR-1210 runs on two islands, so its sentence is unchanged; the
  province-map sentence is pinned in `tests/ui/j4Holds.test.ts`.
- **No game marker**: the protected sims pass with the rule on (below), so New game gets it.

## Red

`npx vitest run tests/engine/j4Holds.test.ts` with a stub `holds.ts` (`holdsSpentByDeals` false) and no "j4":

```
Tests  5 failed | 3 passed (8)
→ expected { order: … } to deeply equal { order: … }   (the second offer / bid refused: limit-reached, old FR-063 check)
AssertionError: expected 'j10' to be 'j4'
```

`npx vitest run tests/ui/j4Holds.test.ts` with `boardView.ts` and `gameText.ts` stashed:

```
Tests  3 failed | 6 passed (9)
AssertionError: expected 'Holds: 9 of 4 used (1 Indiaman)' to be 'Holds: 1 of 4 bid, each offer up to 4…'
AssertionError: expected 'No free hold this turn' to be undefined
AssertionError: expected '4 Furniture not sold; back in the war…' to be '4 Furniture not sold: no free hold; b…'
```

(The first draft's wording; re-worded for FR-563 afterwards.)

## Pins re-recorded (old -> new)

| Pin | Old | New |
|---|---|---|
| `randomMapReplay` T10 digest (no round) | 421a7fe4...ef259a31 | 96e899b4...bdb31fc (substituting "j10" recovers the old, asserted) |
| `randomMapReplay` T10 digest | e2570523...cdf96328 | b02ed34e...97bc257e |
| `randomMapReplay` T11 digest (no round) | e8ba0bfe...a4d8400 | 34846499...57cb600d (substituting "j10" recovers the old, asserted) |
| `randomMapReplay` T11 digest | 4460021c...19ebb9b0 | ef77e798...19127508 |
| `historicalSaveSize` T11 / T40 | 113715 / 213803 | 113714 / 213802 |
| `historicalSaveSize` Large T39 / after T40 | 262166 / 263020 | 262165 / 263019 |
| marker asserts `'j10'` -> `'j4'` | j8Market, depotOnPort, oilRefinery, fortLevels, merchantInterception, developerSave, townReplay, councilProjection, standingOffers, militiaRegrowth, historicalSaveSize, portBlockade, `e2e/m12-save.spec.ts` | |
| FR-188 order-time test (`partnerMarket`) | timber bid refused beside a lumber offer | accepted; a 2nd timber unit refused (bids at 4) |
| Board holds figure (`boardOfTrade`, `boardOfTradeTabs`, e2e m7, market-and-game-over, m15, m17) | "Holds: N of M used (…)" | "Holds: B of M for buying; selling up to M a row (…)"; a sale takes no hold when placed, the 4-bid row's Sell "+" is open |

No protected sim floor or record moved.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1228, FR-1229, FR-1231, FR-1232 | `npx vitest run tests/engine/j4Holds.test.ts` | `Tests  8 passed (8)`; with the UI file `Test Files  2 passed (2)`, `Tests  16 passed (16)` |
| FR-1229, FR-1230 texts | `npx vitest run tests/ui/j4Holds.test.ts tests/ui/boardOfTrade.test.tsx tests/ui/boardOfTradeTabs.test.tsx tests/ui/buySellWording.test.tsx tests/ui/cityView.test.tsx` | `Test Files  5 passed (5)`, `Tests  141 passed (141)` |
| FR-188 re-recorded | `npx vitest run tests/engine/partnerMarket.test.ts` | `Tests  86 passed (86)` |
| Marker pins | `npx vitest run tests/store/randomMapReplay.test.ts tests/store/historicalSaveSize.test.ts` | `Tests  12` and `19 passed` |
| Protected: difficulty levels, M13, M14 | `npx vitest run tests/engine/sim/difficultyLevels.test.ts tests/engine/sim/m13Acceptance.test.ts tests/engine/sim/m14Acceptance.test.ts` | `Test Files  3 passed (3)`, `Tests  57 passed (57)` |
| Protected: FR-597, FR-125, FR-247 | `npx vitest run tests/engine/sim/randomMaps.test.ts tests/engine/scriptedScore.test.ts tests/engine/scriptedWar.test.ts tests/engine/continentScore.test.ts tests/engine/v2Trade40.test.ts tests/engine/scriptedTrade.test.ts tests/engine/livingMinors.test.ts` | `Test Files  7 passed (7)`, `Tests  267 passed (267)` |
| Board e2e (FR-257 fit at 1280x720 with the longer figure) | `npx playwright test -c pw.local.config.ts e2e/m7-trade.spec.ts e2e/market-and-game-over.spec.ts --trace off --workers=1` (own `next dev` on 3147 with webpack, Chromium via the memory recipe) | `4 passed (58.0s)` |
| Other e2e with holds or the marker | same, `e2e/m15-people-ships.spec.ts e2e/m17-sea-war.spec.ts e2e/m18-readability.spec.ts e2e/m12-save.spec.ts` | `19 passed (1.9m)` |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | no output, no problems |
| Full suite | `npm test` | `Test Files  332 passed (332)`, `Tests  6102 passed (6102)` |

## Follow-ups (out of scope)

- T-063: the computer could use FR-1228's room (tuning phase).
- Q-26 stays open with the owner; "Keep today's rule" would be reverting FR-1228's check and FR-1229's cause behind "j4".
- Rules 06 §3 "a bidder with no free hold cannot accept and the offer passes on" between Great Powers is what step 3
  already does (buyer's holds); unchanged.

## Review fixes

- `holdsSpentByDeals` now also needs `marketModeOf(state) === "partners"`: a province map in the "world" market settles through `worldTrade`, which spends no holds, so it keeps FR-063 (FR-1228). Test `FR-1231 a province map in the "world" market ...` failed before the fix.
- `TradeCapacity` comment (market.ts): under "j4" it is only the computer's budget (FR-1232) and the two-islands check; the Board's room is `bidHoldsOf`.
- New tests in `tests/engine/j4Holds.test.ts`: FR-1229 purchase from another Great Power (buyer's holds, seller has none), FR-1232 (trade budget unchanged), a "j10" save loads as a checkpoint at turn 2. `tests/ui/boardOfTradeTabs.test.tsx`: the Trade Book's "Our remaining holds" ignores an offer.
- `docs/ARCHITECTURE.md`: market/holds.ts, world/originalStartKit.ts and the City HUD holds item (`holdsItem.ts`).

| Claim | Command | Result (quoted) |
|---|---|---|
| Fixes hold | `npx vitest run tests/engine/j4Holds.test.ts tests/ui/tacticalLayer.test.tsx tests/ui/boardOfTradeTabs.test.tsx tests/ui/j4Holds.test.ts tests/ui/boardOfTrade.test.tsx tests/ui/cityView.test.tsx tests/engine/partnerMarket.test.ts tests/ui/camera.test.tsx tests/store/historicalSaveSize.test.ts` | `Test Files  9 passed (9)`, `Tests  296 passed (296)` |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | no output, no problems |
