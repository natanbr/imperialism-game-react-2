# 2026-12-01 Standing offers between the Great Powers (FR-746 to FR-749)

Size M (diplomacy and trade lane; roadmap item "Trade between the two Great Powers that actually settles", issue IS-02).
Owner via the coordinator, 2026-12-01: build the recommended "standing offers for you"; no computer decision changes
(owner 2026-11-30: all computer tuning waits for the difficulty levels).

Plan-lite:
- Change: the "partners" trade phase records each Great Power's offers that sold to nobody (`market.unsoldOffers`); next
  turn, after step 3, another Great Power's bid buys from that record at the board price, limited to what the seller
  still holds and barred by war or boycott (FR-185). Rules revision `m18t`, so replays of older turns keep their history.
  The Board's rival line says how many are still for sale.
- Why not more: two scripted powers offer and bid for different goods (FR-245 (c), FR-493 (a)), so they still never
  meet; making them would change computer orders. Logged as BACKLOG T-009.
- Tests: `tests/engine/standingOffers.test.ts` (FR-746 to FR-748), `tests/ui/boardOfTrade.test.tsx` (FR-749).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-746 to FR-749 | `npx vitest run tests/engine/standingOffers.test.ts tests/ui/boardOfTrade.test.tsx` | `Tests  60 passed (60)` |
| Re-recorded | rules marker `m18t` in developerSave (4), townReplay (2), oilRefinery (2), merchantInterception (2); randomMapReplay T10/T11 digests (substituting `m18r` gives back the old digests: only the marker changed); scriptedTrade FR-541 log (lumber unsold on turn 2 sells on turn 3); harness trader 14 -> 17 units | each file passes |
| Full suite on latest main | `npm test`; `npx tsc --noEmit` | `Test Files  225 passed (225)`, `Tests  4891 passed (4891)`; tsc exit 0 |

Review (independent reviewer; 300-case conservation fuzz: 0 money or goods mismatches, 0 negative warehouses; purity on a
frozen state; replay gate checked). Fixed:
- Blocker: step 3b sold units this turn's production needed (2 steel bought from under 1 hardware, no event). The
  seller now sells only what `planProduction` leaves; test "the units this turn's production will use stay home".
- A seller that offers the commodity again this turn sold its new offer plus the record (4 instead of 2); the new offer
  now replaces the record; test added.
- A buyer caught at sea could be reported twice (latent with 3+ Great Powers); `offer-missed` could exceed the bid; a bid
  that met only a barred standing seller said "nobody" (now `barred`, test added). The Board says "up to 2 still for sale".

| Claim | Command | Result (quoted) |
|---|---|---|
| Review fixes | `npx vitest run tests/engine/standingOffers.test.ts` | `Tests  9 passed (9)` |
| Full suite | `npm test`; `npx tsc --noEmit`; `npm run lint` | `Test Files  225 passed (225)`, `Tests  4894 passed (4894)`; tsc exit 0; `0 errors` |
| Playwright (2 workers, before the review fixes) | `npx playwright test --workers=2` | `2 failed, 198 passed (7.2m)`: m12-save's autosave marker 'm18r' -> 'm18t' (FR-748, re-recorded); m18e-new-game's capitals after recreating a Random/Large game differed once under load (map generation, not touched here) |
| The two again | `npx playwright test e2e/m12-save.spec.ts e2e/m18e-new-game.spec.ts` | `9 passed (33.9s)` |
| Gate after merging main (era-2 regiments, score sheet) | `npm test`; tsc; lint; build; `npx playwright test --workers=2`; `npm run test:perf` alone | `Test Files  229 passed (229)`, `Tests  4917 passed (4917)`; tsc exit 0; `0 errors`; build exit 0; `202 passed (6.8m)`; perf `Tests  3 passed (3)` |

