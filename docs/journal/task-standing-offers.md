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
  meet; making them would change computer orders. Logged as BACKLOG T-007.
- Tests: `tests/engine/standingOffers.test.ts` (FR-746 to FR-748), `tests/ui/boardOfTrade.test.tsx` (FR-749).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-746 to FR-749 | `npx vitest run tests/engine/standingOffers.test.ts tests/ui/boardOfTrade.test.tsx` | `Tests  60 passed (60)` |
| Re-recorded | rules marker `m18t` in developerSave (4), townReplay (2), oilRefinery (2), merchantInterception (2); randomMapReplay T10/T11 digests (substituting `m18r` gives back the old digests: only the marker changed); scriptedTrade FR-541 log (lumber unsold on turn 2 sells on turn 3); harness trader 14 -> 17 units | each file passes |
| Full suite on latest main | `npm test`; `npx tsc --noEmit` | `Test Files  225 passed (225)`, `Tests  4891 passed (4891)`; tsc exit 0 |
