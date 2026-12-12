Resuming-here summary (for the orchestrator):
- **Choose what to buy and from whom** on `wt-j18` (2026-12-11, roadmap J18, FR-1115, FR-1241 to FR-1247): a `buyFrom` Order picks units of a bid from one seller (Trade Book "Buy from" steppers per minor seller); at End Turn the picks are kept for the chosen seller (it still serves its preferred bidders first), the rest by the automatic rule; a seller short of the pick falls back with a "pick-short" note in the news and the Deal Book. Rules revision "j18".
- The computer places no pick (BACKLOG T-065); protected sims measured unchanged; only the marker pins moved ("j4" -> "j18"). [Entry](journal/task-J18.md)

# Task J18: choose what to buy and from whom (2026-12-11, branch `wt-j18`)

Size: M (one new Order, one settlement step inside `settlePartnerTrade`, one Trade Book control, a rules revision).
FR-1115 (owner), FR-1241 to FR-1247. BACKLOG T-065. Rules 06 §2, §3; 11 §1.1, §1.2. Follow-up of `task-J15.md` "FR-1115 follow-up".

## Plan-lite

- **Change.** `buyFrom {nationId, commodity, sellerId, amount}` (`orders/tradeOrders.ts` validate + apply), stored in our
  `TradeOrders.from` (private, cleared with the orders); lowering a bid trims the picks. `settlePartnerTrade` option
  `honourPicks` (tradeSystem under "j18"): a buyer's wanted units from a seller are its pick there plus its unpicked units;
  after the commodity's steps, picks the sellers could not fill are released, a `pick-short` event says so, and a fallback
  sweep offers them the minors' leftovers, the Great Powers' offers and the standing offers left. Deal Book / news text.
  Trade Book current page: a "Buy from" stepper per minor seller and a "Chosen" line. "j18" last in `RULES_REVISIONS`.
- **Consumers.** Order validation (UI, replay), the trade phase, the upkeep forecast (`bidExtraOf` settles with the picks),
  the Deal Book and news, the Trade Book; the City HUD's order status counts `buyFrom` as a trade order.
- **Tests.** FR-1241/1242 validation, apply, trimming (`tests/engine/buyFrom.test.ts`); FR-1243 Sundmark picked over
  Arvelia, a preferred rival still served first; FR-1244 a short seller falls back with the event; FR-1245 replay under
  "j4" ignores picks, marker; FR-1246 Trade Book stepper and line, FR-1244 texts (`tests/ui/buyFrom.test.tsx`); FR-1247 e2e.
- **Verify.** `npx vitest run tests/engine/buyFrom.test.ts tests/ui/buyFrom.test.tsx`, the protected sims, tsc, lint, `npm test`, e2e.
- **Objection:** the original asks between turns, offer sheet by offer sheet, after it knows who sells; ours asks before
  End Turn from this turn's known offers (a minor's offer can still change with this turn's diplomacy). An interactive
  settlement would split End Turn in two for every trading turn; the fallback and its note cover a changed offer.

## Decisions

- **The picks are units of the bid, not a second order.** `buyFrom` neither pays nor takes holds: the bid already did
  (FR-062, J4's FR-1228: the bids together fit the holds), so "purchases together within the holds" holds unchanged and
  the J8 sellable stock (offers only) is untouched. The picks are capped by the bid and by a minor's current offer.
- **Who serves whom.** A seller still walks its own order (FR-187); a pick only narrows what other sellers may fill from
  the buyer's bid (`Want`: pick there + unpicked units). So a pick never jumps a Great Power the seller prefers, and the
  computer (no picks) is served exactly as before.
- **Short or not.** A pick is "served" once the seller offered the units, even if our holds, cash or an interception
  then lost them (those pass on as `offer-missed` / `merchants-intercepted`, as before); it is short only when the seller
  had fewer for us (offered fewer, a preferred rival took them, barred at End Turn). The short units go through one
  fallback pass of the same steps (minors' leftovers in id order, Great Power offers, standing offers).
- **Where it is chosen.** Before End Turn on the Trade Book's current page (FR-612 already lists the sellers with their
  preference), not between turns: our settlement is one End Turn (Objection above). A Great Power can be picked in the
  engine when it offered last turn or has an unsold offer; the Trade Book shows steppers for minors only (the page lists
  minor sellers).
- **Private.** Picks live in our `TradeOrders.from`; `publicOrders` (FR-491) copies only sell/buy, and
  `diplomacyAfterThisTurn` keeps only the viewer's orders, so a rival never sees them. The upkeep forecast settles with
  them (`sellerPicksAllowed`), so a subsidised seller's price shows in the forecast.
- **Rules revision "j18"** (FR-1245): `honourPicks` only when the turn settles under "j18" or live; an older save has no
  pick, and a "j4" replay of a state with picks settles as without them (test). No AI change (BACKLOG T-065).

## Red tests

- `npx vitest run tests/engine/buyFrom.test.ts` before the engine change: `Tests 15 failed | 2 passed (17)`;
  `expected { ok: false, reason: 'invalid-target' } to deeply equal { ok: false, reason: 'limit-reached' }` (no `buyFrom`
  kind), `expected 'j4' to be 'j18'`. The two passing lock what stays (two islands refuses; no pick = "j4" round).
- `npx vitest run tests/ui/buyFrom.test.tsx` before the Trade Book change: `Tests 2 failed | 3 passed (5)`;
  `Unable to find an element by: [data-testid="pick-line"]`, `Unable to find an accessible element with the role "button"
  and name "Buy one more Coal from Pellis"`. The 3 passing (news line, Deal Book line, order status) were written after
  their implementation in the engine step, so they were not seen red.
- e2e `j18-buy-from` was written after the UI; it fails without J18 by construction (no "Buy one more Cotton from Pellis"
  button) and the unit test FR-1243 shows the same bid buys from Arvelia and Sundmark without the pick.

## Pins re-recorded (marker only: "j4" -> "j18")

| Pin | Old | New |
|---|---|---|
| settled revision asserts (oilRefinery, portBlockade, councilProjection, fortLevels, merchantInterception, developerSave x4, townReplay x2, j8Market, depotOnPort, j4Holds, militiaRegrowth, standingOffers, historicalSaveSize reload, `e2e/m12-save`) | `'j4'` | `'j18'` |
| `RULES_REVISIONS` tails (militiaRegrowth, councilProjection, j4Holds) | `[..., 'j4']` | `[..., 'j4', 'j18']` |
| `randomMapReplay` T10 stripped | 96e899b4… | 63f9c32b… (substituting "j4" recovers 96e899b4…) |
| `randomMapReplay` T10 save | b02ed34e… | 9878baed… |
| `randomMapReplay` T11 stripped | 34846499… | afcfcf7f… (substituting "j4" recovers 34846499…) |
| `randomMapReplay` T11 save | ef77e798… | 133cb26e… |
| `historicalSaveSize` continent T11 / T40 | 113714 / 213802 | 113715 / 213803 |
| `historicalSaveSize` Large T40 / after T40 | 262165 / 263019 | 262166 / 263020 |

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1241 to FR-1245 | `npx vitest run tests/engine/buyFrom.test.ts` | `Tests 17 passed (17)` |
| FR-1244, FR-1246 | `npx vitest run tests/ui/buyFrom.test.tsx` | `Tests 5 passed (5)` |
| Trade and Board unit tests unchanged, FR-003 example | `npx vitest run tests/ui/boardOfTradeTabs.test.tsx tests/ui/boardOfTrade.test.tsx tests/ui/marketRound.test.tsx tests/ui/j4Holds.test.ts tests/ui/orderFeedback.test.tsx tests/engine/validate.test.ts` | `Test Files 6 passed (6)`, `Tests 333 passed (333)` |
| Marker pins | `npx vitest run tests/store/randomMapReplay.test.ts tests/store/historicalSaveSize.test.ts` | `Tests 31 passed (31)` |
| Protected sims (difficulty levels, M13, M14) | `npx vitest run tests/engine/sim/difficultyLevels.test.ts tests/engine/sim/m13Acceptance.test.ts tests/engine/sim/m14Acceptance.test.ts` | `Test Files 3 passed (3)`, `Tests 57 passed (57)` |
| Protected sims (FR-597, FR-125, FR-247 and the trade sims) | `npx vitest run tests/engine/sim/randomMaps.test.ts tests/engine/scriptedScore.test.ts tests/engine/scriptedWar.test.ts tests/engine/continentScore.test.ts tests/engine/v2Trade40.test.ts tests/engine/scriptedTrade.test.ts tests/engine/livingMinors.test.ts` | `Test Files 7 passed (7)`, `Tests 267 passed (267)` |
| Types | `npx tsc --noEmit` | no output |
| Lint | `npm run lint` | no output |
| Full suite | `npm test` | `Test Files 336 passed (336)`, `Tests 6147 passed (6147)` |
| FR-1247 e2e, the Market book and the save marker | `PORT=3318 PW_REUSE_SERVER=1 npx playwright test -c pw.local.config.ts e2e/j18-buy-from.spec.ts e2e/j15-market.spec.ts e2e/m12-save.spec.ts --trace off --workers=1` | `6 passed (1.1m)` |
| The Trade Book and trade e2e unchanged | same with `e2e/m18g-books.spec.ts e2e/m7-trade.spec.ts` | `8 passed (1.1m)` |

e2e environment: `npx next dev --port 3318` (webpack, `NEXT_DIST_DIR=.next-e2e`) and an untracked `pw.local.config.ts`
(chromium at `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`), not committed.

## Review fixes

- Bug: the pick-short fallback re-ran `serveMinor` / `serveGreatPowerOffers`, so a seller that had already intercepted a buyer reported `merchants-intercepted` twice. All three serve loops now skip a (buyer, seller) pair already in `intercepted` (`caughtBy`, as `serveStanding` did).
- Test first: `tests/engine/buyFrom.test.ts` "Arvelia catches our merchants; the pick of Sundmark is short..." failed with two `merchants-intercepted` events (`expected [ ...(2) ] to deeply equal [ [ 'nation-1', 'minor-1', ...(2) ] ]`); with the fix it passes.
- Gap: a pick from a seller without our consulate in a `tradeWithoutConsulate` game, and its "j18" replay (barrier holds, `pick-short`): three new cases in `buyFrom.test.ts` (FR-1244).
- Doc: `settlementRevision` comment names "j18" (picked sellers, FR-1243).
- Evidence: `npx vitest run tests/engine/buyFrom.test.ts ... (15 files)`: `Test Files  15 passed (15)`, `Tests  272 passed (272)`; `npx tsc --noEmit`: no output; `npm run lint`: no output.
