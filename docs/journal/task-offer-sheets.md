# Offer Sheets between turns (2026-12-25, size L, FR-1520 to FR-1526)

Roadmap P2. In the original the turn stops at each trade offer and the player accepts or rejects it; ours settled every
bid unseen and showed the round afterwards (J15).

- **Change:** End Turn stops at each offer our bids reach. The Offer Sheet fills the window: the offer at the left, the
  round's Trade Book and the Foreign Minister's word at the right. J18 "Buy from" picks decide who asks.
- **How:** the turn is run again from its start with the answers so far (`resolveTurnOrAsk`), so the engine stays pure and
  keeps no half-settled turn. Measured on the original-size world: median 43 ms an answer, at most 107 ms.
- **An answer is an Order** (`answerOffer`), so the order log replays the turn. No rules revision: without answers a turn
  settles as before, and computer players and headless runs are never asked.
- **"Fill the rest from my bids"** settles the turn at once, for a quick turn.
- **Differs from the original:** a sheet comes only while our bid still seeks units, not for every seller of a good
  marked "Bid". On the big world rejecting everything would otherwise bring 32 to 42 sheets a turn.
- **After the last sheet** the Deal Book opens; the Market book (J15) opens only after a trading turn without a sheet.
- **Objection:** a page left in the middle of the sheets loses the answers and returns to just before End Turn. Keeping
  them would need a save-format change; the orders are all kept, so only a few clicks are lost.
- **Inferred:** the wording of the minister's three headlines (FR-1525).
- **Review** (one reviewer, Opus): settlement sound over 150 fuzzed turns and 866 sheets. Six findings, all fixed: a double
  click or a held key answered sheets unseen (now a 0.4 s lock on each new sheet, held keys ignored); a filled bid still
  called its other picks short; holds missed on a rejected offer called unfilled; two wordings.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1520 to FR-1526 covered | `npx vitest run tests/engine/offerSheet.test.ts tests/ui/offerSheet.test.tsx` | `Tests 32 passed (32)` |
| unit suite, with the new HUD and natural land merged | `npx vitest run` | `Tests 6337 passed (6337)` |
| e2e, same version | `npx playwright test` | `263 passed (8.6m)` |
| perf, alone | `npm run test:perf` | `Tests 5 passed (5)` |
| types, lint, build | `npx tsc --noEmit`, `npm run lint`, `npm run build` | no output, no findings, exit 0 |

## 2026-12-26, the advice cut off (size S, FR-1525)

On the original's world 16 nations offer a good, so the Trade Book pushed the minister's advice under the edge at every
window up to 1920 x 1080 and at 2560 x 1440 (found by the roadmap thread's play-through; the first tests used the small
continent with 3 sellers). Now the book takes the height the advice leaves and lists the sellers in columns
(`MarketBook` `fill`). Test: `e2e/offer-sheet.spec.ts`, nine window sizes.

| Claim | Command | Result (quoted) |
|---|---|---|
| unit suite | `npx vitest run` | `Tests 6337 passed (6337)` |
| trade e2e specs | `npx playwright test offer-sheet j15-market m13-trade m18g-books j18-buy` | `16 passed (1.9m)` |
