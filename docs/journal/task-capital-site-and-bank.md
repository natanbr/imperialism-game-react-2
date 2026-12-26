# R4, R3: the capital's site is yours, the bank warns twice (2026-12-26)

Size L. Roadmap R4 and R3, from the live check of the original on Normal (`docs/test-plan.md` section 4, PR 183). FR-1570 to
FR-1578, FR-1580 to FR-1585, BACKLOG T-080. Owner 2026-12-25: "try to follow more closely the original game \"way of doing things\"".

## Decisions

- The world is built with a capital on the suggested site and the choice moves it (`engine/world/capitalSite.ts`), so every
  rule holds from the first moment and a headless game needs no choice.
- Not the original's: the framed tiles and the star (the owner's rule: never offer what the game refuses), "Use the suggested
  site", and that a river site needs a province on the sea, since our ships sail from the capital's province.
- The hand-made worlds keep their capitals: they are drawn round them.
- The bank is one rule in the list of PR 187, "bank-warnings", so older games settle as they did.
- The original's figures that the tests repeat: $46 at 13% on $698, $60 at 14% on $844, $38 at 12% on $625; 5 furniture for
  $1,261 against a last seen price of $916.
- Inferred, no source: the rate is at most 20%, falls a point a turn below half the limit and holds between; the auction takes
  the dearest goods first and comes after upkeep. In the original's three turns the rate also rose each turn, but the debt was over
  the limit each time, so "a point a turn over the limit" is a reading too.
- The Interior Minister has no portrait: `docs/art/missing-art.md` section 16.

- Review (one reviewer): 7 findings, all fixed: a bid past the limit is filled when its price rises, and goes equally far
  unit by unit; the forecast uses the limit End Turn will set; a headless turn may carry the choice; zoom and our garrison's
  marker no longer stop the choice; texts and rows match the code.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit tests | `npx vitest run` | "3 failed, 6436 passed (6439)"; the 3 were recorded values this change moves on purpose; after the update each file passes |
| An app game before the bank's rule is the same bytes | `npx vitest run tests/store/randomMapReplay.test.ts` | `appBeforeBank` keeps the old hash daea6657 |
| Browser tests that start a Random game or use credit | 14 spec files, `npx playwright test` | "33 passed", "4 failed"; the 4 (credit, seed replay) updated, then all passed |
| Levels | 24 diplomat games a level, before and with the rule | Easy 23, Normal 12, Hard 7 both times (T-076) |
| All checks | GitHub, the pull request | shown on the pull request, which merges only when green |
