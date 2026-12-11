Resuming-here summary (for the orchestrator):
- **The market between turns** on `wt-j15` (2026-12-11, roadmap J15, FR-1113, OC-22, card Q-28 "Between turns and a Trade tab"; FR-1181 to FR-1185): the "partners" trade phase emits one public `trade-round` event (per commodity the sellers with units, each minor's preferred bidders, the bidders with units; display data, no outcome moves, kept on the latest turn-log report only). After End Turn, when we offered or bid, the Market book opens (after Battle, Council and reward screens, before Accept Offer): one commodity a page, Previous / Next, a commodity tab strip, Left / Right and Page Up / Down; its "Deal Book" button goes on to the Deal Book. The Board of Trade has a "Market" tab with the latest round.
- Not done: FR-1115 (choose a seller and units between turns; needs a pick Order and a settlement step behind a rules revision; follow-up below). Six e2e specs close the book or use its Deal Book button after End Turn. [Entry](journal/task-J15.md)

# Task J15: the market between turns (who offers, who bids)

Size: M (a read-only record of the trade round, its selectors, one book component used in two places).

## Plan-lite

- **Change.** `settlePartnerTrade` emits one public `trade-round` event per phase (offers with units and each minor's preferred bidders, bids with units); `engine/market/marketRound.ts` reads it (`marketRound`, `marketRoundOf`); `components/market/MarketBook.tsx` pages through commodities; `MarketRoundModal` opens after End Turn when we traded (after Battle, Council and reward screens, before Accept Offer), with a "Deal Book" button; the Board of Trade gains a "Market" tab for the latest round.
- **Consumers.** The between-turn flow (store `advanceTurn`, `isDialogOpen`), the Board of Trade, the News (must ignore the new event), the turn log and saves (the event rides in `eventLog`).
- **Tests.** FR-1181, FR-1182 -> `tests/engine/marketRound.test.ts` (round contents, no outcome change, world emits none, selectors). FR-1183 to FR-1185 -> `tests/ui/marketRound.test.tsx` (opens after End Turn only when we traded, waits for battle/council/reward, Deal Book button, paging by buttons, tabs and keys, Market tab). FR-1113 -> `e2e/j15-market.spec.ts`.
- **Verify.** `npx vitest run tests/engine/marketRound.test.ts tests/ui/marketRound.test.tsx`, then tsc, lint, full `npm test`, the e2e specs that place trade orders and End Turn.
- **Objection:** an event rather than state means the Market tab only knows the rounds still in the session's turn log (`EVENT_LOG_TURNS`); a save from before J15 shows "No market round recorded yet" until its next End Turn. State would carry it forever but changes every settled-state pin; the turn log is where the Deal Book already reads its turn.

## Decisions

- **An event, not state.** The Great Powers' orders were already kept (`market.lastOrders`, FR-491) but the minors' offers, their order of preference and their demand were not, and they change with living minors, prices and relations, so they cannot be rebuilt after the phase. One `trade-round` event per "partners" phase (`settlePartners.ts`, after the commodity loop, before the relation events) carries them. No game state changes, so no settled-state pin moves; only session digests that include the turn log. No rules revision: nothing settles differently.
- **Proof of no outcome change.** `tests/store/randomMapReplay.test.ts` now digests the saves with the `trade-round` events stripped (`withoutRound`) for its whole revision chain (m18d to j11, turns 10 and 11): every older digest holds exactly, so the 10-turn continent campaign settles byte for byte as before; the current digest is re-recorded beside it. `townReplay.test.ts` the same for its event log.
- **The turn log keeps the latest round only.** With a round on every one of the 20 logged turns the Large T40 save grew 260,847 -> 289,763 characters (+11%); keeping it on the newest report only (older reports drop it when a turn is added, `gameSlice.ts withoutTradeRound`) costs one round: 260,847 -> 262,166. The Market tab only needs the latest round.
- **What a page lists.** Offering Nations: the minors that offered (units, and a flag row of the Great Powers that bid for it and may trade with it, in its `partnerRanking` order: the original's "row of flags in the order it prefers bidders"), then the Great Powers' offers as ordered, then a Great Power's standing unsold offer (FR-748) with the units still for sale, "left from last turn". Bidding Nations: the Great Powers' bids as ordered, then the minors' demand (they are the buyers of goods). Great Powers in id order, minors in id order (the order of `state.nations` changes nothing, FR-173's test). Every commodity of the round has a page, not only those we bid on (rules 06 §2 says the original shows only the commodities you bid on; the owner asked "who offers, who bids").
- **When it opens.** Only when we offered or bid for anything in the round (as the original's book is about your bids), so End Turn in a game without trade orders opens nothing and most e2e specs are untouched; never over the game-over screen. It waits for the Battle, Council and reward screens, and Accept Offer and the defender prompt wait for it (`isDialogOpen`). No setting exists that suppresses between-turn popups (searched the store and persistence flags), so none is honoured.
- **Deal Book.** Our Deal Book never opened by itself after End Turn (only the HUD button), so "before the Deal Book" is the book's "Deal Book" button, which closes it and opens the Deal Book (one dialog at a time; the focus goes back to Advance Turn after both). Objection: the original opens the Deal Book itself after the trade book; opening it automatically on close would add a second dialog to every trading turn and break more specs.
- **e2e specs updated (the minimal click).** After Advance Turn with a trade order the book is open: `m12-money`, `m18f-credit` (2 sizes), `m18g-books` (3 sizes) and `m7-trade` close it with "Close Market" (m7 keeps its check that the focus returns to the HUD's Deal Book button); `m13-trade` and `m15-people-ships` go on with the book's "Deal Book" button.
- **e2e environment.** Turbopack cannot resolve Next through the worktree's node_modules symlink: specs ran against `npx next dev --port 3315` (webpack, `NEXT_DIST_DIR=.next-e2e`) with `PW_REUSE_SERVER=1` and an untracked `pw.local.config.ts` (chromium at /opt/pw-browsers/chromium). `m15-people-ships` sets its own `launchOptions`, which drop the executable path, so it ran from a temporary untracked copy with the path added (deleted after).

## FR-1115 follow-up (not built)

FR-1115 asks to mark, between turns, which offering nation to buy from and how many units, the round then filling those picks first. It does not fit this task cleanly:
- The book shows the round already settled; picks are for the next round, whose offers are the current turn's (`minorOffers` on the current state, which the Trade Book's "Current turn" page already lists with each seller's preference).
- It needs a new Order (`pickSeller {nationId, commodity, sellerId, units}` validated against the bid, the holds left and the barrier), its place in `market.orders`, a settlement step before step (1) of `settlePartnerTrade` that serves picks first (changing who gets scarce units: a rules revision "j15" and re-recorded sim pins), the computer's view of it, and UI on the Trade Book's current page (a units stepper per seller).
- Suggested as its own task: Order + validation + settlement step behind "j15" + Trade Book "Buy from" steppers + e2e "marks 2 units from one seller and the Deal Book shows that deal".

## Red tests

- `npx vitest run tests/engine/marketRound.test.ts` (module and event type present, nothing emitted): `Tests 5 failed | 2 passed (7)`; `expected [] to have a length of 1 but got +0`, `Cannot read properties of undefined (reading 'find')`, `expected 6 to be 5`, `expected [] to deeply equal [ 'clothing', 'timber' ]`. (The "world" and empty-selector cases passed before, as they lock what stays.)
- `npx vitest run tests/ui/marketRound.test.tsx` with the store and Board of Trade changes stashed: `Tests 10 failed (10)`; `expected undefined to be true`, `Unable to find an accessible element with the role "dialog" and name "Market — Testland"`, `store(...).closeMarketRound is not a function`, `Unable to find role="tab" and name "Market"`, `expected [ 1, 1 ] to deeply equal [ +0, 1 ]`.
- e2e before the spec updates: `10 failed`, `20 passed (6.1m)`: strict mode violation on `getByRole('button', { name: 'Deal Book', exact: true })` (2 elements) and clicks timing out under the book (8), and the `m15` launch path (2, environment).

## Pins re-recorded (display data only)

| Pin | Old | New |
|---|---|---|
| `randomMapReplay` seed 7 T10 save | d81d7ab6… | b89cb871… (stripped of `trade-round`: d81d7ab6…, and every older revision's digest) |
| `randomMapReplay` seed 7 T11 save | f8a2f13c… | 2a2bb8c7… (stripped: f8a2f13c…, and the chain) |
| `townReplay` continued event log | 98c015ea… | 17ce7824… (stripped: 98c015ea…) |
| `historicalSaveSize` continent T11 / T40 | 112146 / 212591 | 113715 / 213803 |
| `historicalSaveSize` Large T40 / after T40 | 260847 / 261701 | 262166 / 263020 |

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1181, FR-1182 | `npx vitest run tests/engine/marketRound.test.ts` | `Tests 7 passed (7)` |
| FR-1183 to FR-1185, the tabs test, the pins | `npx vitest run tests/engine/marketRound.test.ts tests/ui/marketRound.test.tsx tests/ui/boardOfTradeTabs.test.tsx tests/store/randomMapReplay.test.ts tests/store/townReplay.test.ts tests/store/historicalSaveSize.test.ts` | `Test Files 6 passed (6)`, `Tests 92 passed (92)` |
| Types | `npx tsc --noEmit` | no output |
| Lint | `npm run lint` | no output |
| Full suite | `npm test` | `Test Files 317 passed (317)`, `Tests 5965 passed (5965)` |
| FR-1113 e2e and the specs that trade then End Turn | `npx playwright test -c pw.local.config.ts e2e/zz-tmp-m15.spec.ts e2e/j15-market.spec.ts e2e/m12-money.spec.ts e2e/m13-trade.spec.ts e2e/m18f-credit.spec.ts e2e/m18g-books.spec.ts e2e/m7-trade.spec.ts --trace off --workers=1` (m15 failed once more on the book's Deal Book, then fixed) | `19 passed (1.8m)`; m15 alone after the fix: `2 passed (16.6s)` |
| The other trading specs unchanged | same command with `e2e/m18-readability.spec.ts e2e/market-and-game-over.spec.ts` (first run) | passed (of `20 passed (6.1m)`; none of the 10 failures was in them) |

## Review fixes

- **Focus on open (FR-1184).** The Market book's dialog focused its header × first, and the paging keys are handled on the book, so Left / Right did nothing until a click. `Modal` now focuses a control marked `data-initial-focus` before the first one; the book marks its selected tab (`focusTab`, used by `MarketRoundModal` only; the Board of Trade tab is unchanged). Unit test presses Right straight after open; the e2e presses ArrowRight / ArrowLeft with `page.keyboard` right after the book opens (it had used `locator.press`, which focuses the tab itself).
- **Standing offers do not open the book (FR-1183).** `marketRoundOf` counted our FR-748 standing offer, so a turn with no order of ours opened the book. It now skips `standing` offers (also the commodity it opens on). Tests: engine `marketRoundOf ignores a standing offer`; UI turn with only a standing offer opens nothing.
- **FR-1183 text** now says it never opens over the Game over screen, ignores the standing offer and opens on the selected tab; UI tests added for `councilShown`, `rewardQueue` and the game-over guard (`turnLimit: 1`).
- **FR-1181's Verify** points at the stripped digests of `randomMapReplay` and `townReplay` (the proof that nothing else moved); the vacuous "changes no outcome" test (it resolved the same input twice) is removed.
- **FR-1115** Status: "open, follow-up in task-J15". **settlePartners.ts**: the stale "largest-hold type it has" comment is gone (the capture order is fixed).
- Red before the fix: `Tests 3 failed | 18 passed (21)` (`expected [ 'steel', 'clothing' ] to deeply equal [ 'clothing' ]`, `expected true to be false`, focus on `Timber` tab not active).

| Claim | Command | Result (quoted) |
|---|---|---|
| Fixes and tests | `npx vitest run tests/engine/marketRound.test.ts tests/ui/marketRound.test.tsx tests/ui/boardOfTradeTabs.test.tsx tests/store/randomMapReplay.test.ts tests/store/townReplay.test.ts` | `Test Files 5 passed`, no failures |
| Types, lint | `npx tsc --noEmit`; `npm run lint` | `tsc=0`; `lint=0`, no output |
| e2e | `PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb PORT=3123 npx playwright test -c pw.local.config.ts --trace off e2e/j15-market.spec.ts` | `1 passed (14.1s)` |
