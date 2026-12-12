# Task T2: deals at this turn's clearing price, tuned (2026-12-12, branch `wt-t2`)

## For "Resuming here" (3 lines)

- **Tuning T2: deals at this turn's clearing price** on `wt-t2` (2026-12-12, owner "Yes, one rule at a time", FR-1125 now tested, FR-1273 to FR-1278, BACKLOG T-046 DONE): Great Power deals settle at this turn's FR-065 price under new rules revision "j25" (older revisions and two islands replay at the board price); knobs: Normal and Hard recruit above $1,500 (was $2,000), Normal's late standing steel bid in every game, Easy courts minors the rival leads by up to 5.
- Bands: diplomat wins Easy 20, Normal 12, Hard 5 of 24 (rule alone: 22, 17, 9); unsound 0; FR-539's Board row 24 of 24 (rule alone 15); M13, M14, FR-125, FR-247 floors, FR-274, FR-597 floors, FR-928 hold.
- Pins re-recorded: all 72 FR-597 rows, difficulty pins, FR-247 v2 baseline, FR-260 digests, harness rows, save sizes, store digests, 23 hand-built price tests, revision pins "j21" -> "j25", two e2e figures ($99 coal). [Entry](journal/task-tune-dealprice.md)

Size: M (tuning phase; one rule plus three knobs; FR-1273 to FR-1278, FR-1279 and FR-1280 unused).

## Plan-lite

- Change: `tradeSystem.ts` `partnersTrade` runs the FR-065 step first on the units ordered this turn (offers = supply,
  bids = demand, D7 pressure, 10% floor) when `DEALS_AT_CLEARING_PRICE` is on, the map is a province map and the turn
  settles under "j25"; `settlePartnerTrade` takes those prices for every deal (`dealPrices`), a bid's reserve stays at the
  board price; the same prices become next turn's board. `RULES_REVISIONS` gains "j25" last; `settlementRevision` returns it.
- Knobs (`computerSettings.ts`): new `trade.lateStanding` (off in `BEFORE_TUNING`), Normal on; Normal and Hard
  `garrison.treasuryFloor` 2000 -> 1500; Easy `influence.rivalLead` 0 -> 5.
- Consumers: every Great Power deal (computer and person), the Deal Book, upkeep, credit, the planners reading prices,
  saves (old saves replay under their own revision).
- Tests: `tests/engine/t2DealPrice.test.ts` (FR-1125, FR-1273, FR-1278), `scriptedTrade` and `computerSettings` (FR-1274
  to FR-1276), the protected sims (FR-1277).
- Objection: the upkeep forecast (FR-392) and the overseas profit (FR-636) still read the board price, so a forecast can
  be off by one price step; the clearing price depends on other powers' private orders (FR-497), so it cannot be known
  when the order is placed. Logged as a follow-up in T-046.

## Mechanism and decisions

- **Re-measured from today's baseline (T1 on):** rule off Easy 20, Normal 13, Hard 5; rule on, no knob Easy 22, Normal
  17, Hard 9, M13 FR-539 Board row 15 of 24 (needs 18).
- **Why the diplomat gains on Hard.** Paying this turn's price trims the computer's sale income (about 2.7% over 40
  turns), so it buys fewer grants and embassies; the diplomat then out-scores the computer in nearly every game and wins
  the tied Councils (FR-291 standing counts military strength). The Normal gain had the same root through its turn-30 war:
  the diplomat kept more regiments (turn 35: 20.8 -> 23.2 on average), and the war took one of its provinces in 3 games
  instead of 8.
- **Knob: the recruit floor (FR-946's `treasuryFloor`).** Lowering it lets the computer turn the cash it still has into
  regiments, which answers both the standing ties (Hard) and the war (Normal) without touching trade itself. $1,500 gave
  Normal 12 and Hard 5. A trade-side knob (selling more) was not chosen: the rule moves prices, so a trade knob chases them.
- **FR-539 (Board row).** The stock-paired steel bid became a coin flip (T-026); FR-1012's late standing bid, already in
  the code for games with living minors, is turned on for Normal in every game (`trade.lateStanding`): 24 of 24.
- **Easy** went to 22 (edge of band); `rivalLead` 5 (Easy courts minors the rival leads by up to 5 points) brought it to 20.
- `BEFORE_TUNING` unchanged except the new key `lateStanding: false` (a new knob, off), so the yardstick plays as before.

## Red

New tests run against the base commit's source (810c5f46, all six source files restored, then put back):
`npx vitest run tests/engine/t2DealPrice.test.ts tests/engine/scriptedTrade.test.ts tests/engine/computerSettings.test.ts -t "FR-1125|FR-1273|FR-1274|FR-1275|FR-1276|FR-1278"`
-> `Test Files  3 failed (3)` / `Tests  13 failed | 4 passed | 76 skipped (93)` (the 4 passing check behaviour that
must stay as before: two islands, old revision replay, yardstick).

## Before / after (24 diplomat games per level, app's game)

| Row | Baseline (T1) | Rule, no knob | Final |
|---|---|---|---|
| Easy wins (18-22) | 20 | 22 | **20** |
| Normal wins (10-14) | 13 | 17 | **12** |
| Hard wins (3-7) | 5 | 9 | **5** |
| Unsound games (FR-929) | 0 | 0 | 0 |
| M13 FR-539 Board (>= 18) | 18 | 15 | **24** (min 10, median 11 bids) |
| M13 FR-546 | 20 | 22 | 22 |

## Pins re-recorded (old -> new)

- `difficultyLevels` PINNED: Normal wins [1,3,5,6,8,9,10,13,16,21,22,23] mean 1068; Easy 20 wins mean 1058; Hard wins
  [3,8,17,18,22] mean 915; idle rows and Testland-as-computer rows (FR-928 means [1198,1121]) in the file.
- `randomMapsBaseline.json`: all 72 rows (listed at the top of `randomMaps.test.ts`); FR-628 offered 548 -> 552,
  delivered 270 -> 202, games 23 -> 22, to the computer 238 -> 169; submitted 38,678 -> 39,380; no-pay (every nation's)
  16 -> 22 (none idle); standard diplomat 3: the person's own no-pay disband on turn 11 (none before).
- `v2Trade40` (FR-247 baseline): s1 treasuries [6434,9683], s2 [9413,7744], s3 [10259,5178], s4 [8513,6598]; floors hold.
- `continentScore` (FR-260, FR-1275): scores [1143,1233,1260,1206] -> [1186,1261,1260,1255], digests seeds 1, 2, 4.
- `harness`: first capture 18 -> 19; idle Arvelia 22 -> 23, wars 21 -> 22 and 31 -> 32; trader minor-1 war 15 -> 14; trader row (`harness.test.ts:376`) wartime bids refused 0 -> 1 (one `buyCommodity` "sellers-barred" on turn 32).
- `scriptedWar` FR-274: captures [23,27,22,21]; FR-460 Normal 3999 none / 4000 trains.
- `scriptedInfluence`: grant example seed 1 -> 12; seed 7 votes; recruit price $2,000.
- `m13Acceptance` votesAt40 recorded games 20 -> 22.
- Saves: `historicalSaveSize` T40 213,899 -> 211,187, Large 262,264 -> 257,936, final 263,118 -> 258,480;
  `townReplay` treasury [5100,4844] -> [5100,4856] and 3 digests; `randomMapReplay` 34 chain digests; `persistence`
  FR-601 receipts.
- Hand-built prices: `partnerMarket` (about 24 tests), `creditSettlement`, `creditSpending`, `partnerOrders`,
  `standingOffers`, `upkeep`, `developer/profit`, `j21Consulate`, `j4Holds`, `j8Market`, `scriptedWorkers`,
  `scriptedTechnology` (keep 2700 -> 2200), `computerNavyArmy`, `dealBook` UI (coal "@ $99", $9,202).
- Revision pins "j21" -> "j25" in 11 files (fortLevels, depotOnPort, councilProjection, oilRefinery, militiaRegrowth,
  merchantInterception, portBlockade, buyFrom, developerSave, townReplay, historicalSaveSize).
- e2e: `m7-trade` ("for $198.", "Cash: $9,202", "@ $99", "From $10,000 to $9,202"), `m18f-credit` (debt = 263 - proceeds).

## Evidence

| Check | Result |
|---|---|
| `npx vitest run tests/engine/sim/difficultyLevels.test.ts` | `Tests  9 passed (9)` |
| `npx vitest run tests/engine/sim/randomMaps.test.ts` | `Tests  73 passed (73)` |
| `npx vitest run tests/engine/sim/m13Acceptance.test.ts tests/engine/sim/m14Acceptance.test.ts` | `Tests  48 passed (48)`; `FR-539 (Board) idle 24 of 24 (required 18) min 10, median 11, max 12` |
| t2DealPrice + 9 revision-pin files | `Test Files  10 passed (10)` / `Tests  123 passed (123)` |
| `npx playwright test e2e/m7-trade.spec.ts e2e/m18f-credit.spec.ts --trace off --workers=1` (own webpack dev server, PW_REUSE_SERVER=1) | `6 passed (30.4s)` |
| `npx tsc --noEmit` | no output (exit 0) |
| `npm run lint` | no problems (exit 0) |
| `npm test` (once, after all edits) | `Test Files  341 passed (341)` / `Tests  6217 passed (6217)` |

## Follow-ups

- The upkeep forecast (FR-392) and the overseas profit (FR-636) read the board price; under "j25" the deal may differ by
  one step. FR-1265's pass-3 example ($973 board -> $875) is the board-price deal; under "j25" it settles at
  dealPrice(clearing, -10) (the test checks both).
- Town deliveries on random maps fell 270 -> 202 (FR-628 has no floor beyond delivery).

## Review fixes

- `BoardDetails.tsx` note now reads "Deals settle at End Turn at this turn's price, which can differ from the board price
  (a purchase reserves the board price; End Turn refunds or charges the difference); bought goods arrive next turn."
  (pin `tests/ui/boardOfTrade.test.tsx` NOTE_START). The Board of Trade only shows in "partners" mode, which is always a
  province map (two islands is "world" mode with its own dialog), so one wording is right. The status bar's "Committed"
  tooltip (`BoardOfTrade.tsx`) now says "Reserved ... at the board price; End Turn settles them at this turn's price and
  pays back any unit not bought". `diplomacyView.ts` "No subsidy: we trade at the Board price." left as is (the subsidy
  is a percentage of the price, the board price being the market price there).
- `t2DealPrice.test.ts`: new case, clearing above board with cash equal to the reserve (steel, 2 offered, 2 bid, board
  300 / clearing 306, treasury 600): one unit bought at 306, one `offer-missed` "no-cash", treasury 294 (>= 0). The
  two-islands case now also asserts the post-trade price equals the old step (`stepped(..., PRICE_FLOOR)`).
- `difficultyLevels.test.ts`: FR-1277 added to the three band titles (sim file not run).
- `requirements.md` FR-1275, FR-1276: knobs also reach the aliased levels (introductory -> Easy, demo -> Normal,
  nighOnImpossible -> Hard). Harness trader row added to the pin list. BACKLOG T-067 added.
