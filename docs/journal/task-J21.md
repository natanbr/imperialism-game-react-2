# Task J21: minors trade without a consulate; the subsidy's sale price (2026-12-11, branch `wt-j21`)

Resuming-here summary (for the orchestrator):
- **Trade without a consulate, behind a marker** on `wt-j21` (2026-12-11, roadmap J21, OC-46, FR-1263 to FR-1268): in a game marked `tradeWithoutConsulate` a minor trades with a Great Power that holds no consulate there, and only a consulate's trade raises relations; rules revision "j21". New game leaves it off: with it on, FR-247's garrison floor fails (seed 2 Testland 3 no-pay disbands), Hard 5 -> 6 (BACKLOG T-066, variant B measured worse).
- **Subsidy sale price**: already FR-189's rule (floor(P x (1 - s))); FR-1265 pins the live figures (Board $973, 10%, sold at $875).
- Only the marker pins moved ("j4" -> "j21"). Evidence: `tests/engine/j21Consulate.test.ts` (15), protected sims unchanged, full `npm test` below.

Size: M (roadmap J21; OC-46 and pass 3's subsidy row in `docs/report/original-comparison-2026-12-11/README.md`;
J8's follow-ups; rules 06 sections 2, 4, 7.3, 7.4, rules 07 sections 1, 2). FR-1263 to FR-1268 (FR-1269 unused). BACKLOG T-066.

## Plan-lite

- Change: `tradesWithoutConsulate` and `plannedTradeBarrier` (`engine/market/partners.ts`); `settledTradeBarrier` takes the
  turn's revision; `settlePartnerTrade` option `revision` (barrier and FR-1264's consulate-only relation gain); `partnersTrade`
  passes `ctx.rulesRevision`; the computer's `scriptedPartners.ts` plans by `plannedTradeBarrier`; "j21" last in
  `RULES_REVISIONS`; the marker in `GameState`, `newGame`, `sessionReplay`, `persistence`.
- Consumers: the trade phase, the trade-order check (`partnerRefusal`), the Board of Trade and Goods-from-abroad notes (no
  "no consulate" mark with the marker on), the computer's consulate and trade caps.
- Tests: FR-1263 no barrier, a deal both ways without a consulate, war/boycott/colony still bar, "j4" replay keeps it, two
  islands keeps it; FR-1264 no relation gain without a consulate, +2 with one, colony as before; FR-1265 $973 -> $875 and an
  unsubsidised minor at $973; FR-1266 marker and a "j4" save checkpoints; FR-1267 the computer's supply and consulate as
  before; FR-1268 the marker off by default, kept through save and replay.
- Verify: `npx vitest run tests/engine/j21Consulate.test.ts`, the protected sims, then `npm test`.
- Objection: the evidence (sales to Zinlu and Loke, offer sheets from minors without a consulate, "Purchase Not
  Recommended") says the consulate gates no trade at all, not only one direction; a hidden favourite effect of the
  consulate (rules 06 7.3 "still unknown") could still exist and is not modelled.

## Decisions

- **What the consulate gates (evidence).** Rules 06 section 2: "each completed trade ... with a nation where you have a
  consulate or embassy raises relations"; 7.4: the minister's "Purchase Not Recommended" for a minor with no consulate
  (the offer sheet still comes); long-game-log T3-T7: minors without our consulate (Pont, Kathay, Bruhr, Sindel, Dedge)
  offered to sell to us; pass 3: Zinlu and Loke bought our clothing and furniture with no consulate. Rules 07 section 1:
  the consulate gives subsidies and the embassy. So both directions are open; the consulate keeps its relation gain,
  subsidies (FR-173 unchanged) and the embassy. The brief's guess (buying needs one) is contradicted by pass 4's sheets.
- **Subsidy: who pays.** Rules 06 sections 4 and 7.3: with a subsidised minor we sell at floor(P x (1 - s)); the minor pays
  less, the cost is our lost income. Already FR-189 in `settlePartners.ts` step 2; floor(973 x 0.9) = 875 matches pass 3.
  No code change; FR-1265 pins the live numbers (its test passed before any change).
- **Protected row failed -> game marker.** With the rule on in every game (the computer unchanged): Easy and Normal keep
  their winners, Hard 5 -> 6 (in band), M13, M14, FR-125 pass, but FR-247's garrison floor fails (seed 2 Testland 3
  no-pay disbands, capital arms 4 -> 0) and 38 of 72 FR-597 records move. Per the brief the rule went behind
  `tradeWithoutConsulate`, off in New game (like J10's `militiaRegrowth`). Variant B (the computer plans with every open
  minor) measured worse: Easy 14, Normal 9, Hard 3, FR-993 broken. All numbers in BACKLOG T-066.
- **The computer unchanged (FR-1267).** `plannedTradeBarrier` keeps the old consulate barrier for its planning, so its
  orders are the same with or without the marker; `councilTradeInputs` (scriptedInfluence) reads the settled barrier,
  identical with the marker off.
- **Colonies** trade with their owner and gain relations as before (FR-224); only free minors need the consulate for the
  relation gain.

## Red

`npx vitest run tests/engine/j21Consulate.test.ts` before the implementation (12 tests then; the marker tests came with the
marker decision):

```
Tests  7 failed | 5 passed (12)
AssertionError: expected 'no-consulate' to be undefined
AssertionError: expected [ { minorId: 'minor-1', …(3) }, …(25) ] to deeply equal []
TypeError: (0 , tradesWithoutConsulate) is not a function
AssertionError: expected { order: { …(4) }, …(1) } to deeply equal { order: { …(4) }, …(1) }   (bid refused: no-consulate)
AssertionError: expected [ [ 'sold', 'nation-1', …(4) ] ] to deeply equal [ [ 'sold', 'nation-1', …(4) ], …(1) ]
AssertionError: expected 'j4' to be 'j21'
AssertionError: expected undefined to be 2   (a "j4" save is not yet older than the build's rules)
```

The 5 passing: war/boycott/colony bars, the "j4" replay, the colony's relation gain, FR-1265's $875 (FR-189 already), and
FR-1267 (the computer's plan, unchanged by design).

## Pins re-recorded (old -> new; marker only, "j21" is one character longer than "j4")

| Pin | Old | New |
|---|---|---|
| `randomMapReplay` T10 digest (no round) | 96e899b4...bdb31fc | d28b6398...153a5e9 (substituting "j4" recovers the old, asserted) |
| `randomMapReplay` T10 digest | b02ed34e...97bc257e | 95a37a3d...6635acfd |
| `randomMapReplay` T11 digest (no round) | 34846499...57cb600d | a0738643...21792de3 (substituting "j4" recovers the old, asserted) |
| `randomMapReplay` T11 digest | ef77e798...19127508 | a7f66a11...56261adb |
| `historicalSaveSize` T11 / T40 | 113714 / 213802 | 113715 / 213803 |
| `historicalSaveSize` Large T39 / after T40 | 262165 / 263019 | 262166 / 263020 |
| marker asserts `'j4'` -> `'j21'` | j8Market, depotOnPort, militiaRegrowth, councilProjection, oilRefinery, historicalSaveSize, standingOffers, fortLevels, merchantInterception, developerSave, townReplay, portBlockade, j4Holds, `e2e/m12-save.spec.ts` | |

No protected sim floor or record moved (marker off).

## Merged pins (after J18, J20 and J21 met on main; read from `tests/store/randomMapReplay.test.ts`)

The two `randomMapReplay` saves carry J20's `trade-round` holds as well as "j21", so the two "digest" rows above (J21's own
worktree, before J20 merged) were superseded by these. The stripped digests are as above.

| Pin | Value |
|---|---|
| T10 stripped, "j4" | 96e899b4...bdb31fc |
| T10 stripped, "j18" | 63f9c32b...0cadea |
| T10 stripped, "j21" | d28b6398...153a5e9 |
| T10 save (with `trade-round`) | f6b3a2c7fdeb762fc552ff08f91a1c6a5bb562c542c3ba5b866a639997bb98fe |
| T11 stripped, "j4" | 34846499...957cb600d |
| T11 stripped, "j18" | afcfcf7f...8f3 |
| T11 stripped, "j21" | a0738643...21792de3 |
| T11 save (with `trade-round`) | 5115053d000babad0db6de3eb8bc3648bf4aeafd580f5f6c4e36b5d47c0f1bbc |

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1263 to FR-1268 | `npx vitest run tests/engine/j21Consulate.test.ts` | `Tests  15 passed (15)` |
| Marker pins and trade tests | `npx vitest run` j4Holds (ui, engine), militiaRegrowth, oilRefinery, depotOnPort, standingOffers, randomMapReplay, boardOfTrade, j8Market, partnerMarket, councilProjection, portBlockade, fortLevels, merchantInterception, developerSave, historicalSaveSize, townReplay, j21Consulate | `Test Files  18 passed (18)`, `Tests  324 passed (324)` |
| Protected sims unchanged (marker off) | `npx vitest run tests/engine/sim/difficultyLevels.test.ts tests/engine/sim/m13Acceptance.test.ts tests/engine/sim/m14Acceptance.test.ts tests/engine/sim/randomMaps.test.ts tests/engine/scriptedScore.test.ts tests/engine/scriptedWar.test.ts tests/engine/continentScore.test.ts tests/engine/v2Trade40.test.ts tests/engine/scriptedTrade.test.ts tests/engine/livingMinors.test.ts` | `Test Files  10 passed (10)`, `Tests  324 passed (324)` |
| Rule on everywhere (measurement, before the marker) | difficulty, M13, M14 | `Tests  2 failed \| 55 passed (57)`: Normal mean 1106 -> 1101, Hard [3,6,10,11,22] -> [3,6,11,13,18,22] |
| Rule on everywhere (measurement) | FR-597, FR-125, FR-247 set above | `Tests  40 failed \| 227 passed (267)`: FR-247 baseline and FR-213 garrison, 38 FR-597 records |
| Variant B (measurement, not built) | `v2Trade40`, `difficultyLevels` | `Tests  6 failed \| 12 passed (18)` (BACKLOG T-066) |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | no output, no problems |
| Full suite | `npm test` | `Test Files  335 passed (335)`, `Tests  6139 passed (6139)` |
| Save e2e (marker line) | `npx playwright test -c pw.local.config.ts e2e/m12-save.spec.ts --trace off --workers=1` (own webpack `next dev` on 3171, Chromium via the memory recipe, untracked config removed) | `4 passed (24.5s)` |

Playwright: no screen changed (the Board's barrier marks come from the engine; with the marker off they are as before);
only `e2e/m12-save.spec.ts`'s marker line was re-recorded, and that spec ran (above).

## Follow-ups (out of scope)

- T-066: teach the computer that every minor is open, re-tune, then switch New game on.
- The minister's "Purchase Not Recommended" advice (no consulate, no diplomatic purpose) is not on our Board; with the
  marker on, a Board row could say the trade will not improve relations.
- A possible favourite effect of the consulate (rules 06 7.3, "hidden favourite effect still unknown") stays unmodelled.

## Review fixes

- FR-1267 reworded: the computer orders as before with the marker OFF; with it on, `scriptedInfluence` (lines 42, 46) reads `settledTradeBarrier`, so its ranking differs.
- Merged `randomMapReplay` pins recorded above ("Merged pins"), read from the test.
- Pick from a seller without a consulate in a marked game (and its "j18" replay): `tests/engine/buyFrom.test.ts` FR-1244, see the J18 journal. `tests/engine/j21Consulate.test.ts` and `tests/store/randomMapReplay.test.ts` still pass: `Test Files  15 passed (15)`, `Tests  272 passed (272)` (with the related files); `npx tsc --noEmit` and `npm run lint`: no output.
