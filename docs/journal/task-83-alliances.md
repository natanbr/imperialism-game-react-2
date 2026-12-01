# 2026-12-01 Task 83 — Alliances with effect and Join the Empire (FR-740 to FR-745)

Size L (diplomacy lane; coordinator's track after the owner's "see what can be done in parallel", 2026-12-01). Rules 07
sections 1, 4, 5 and 7.1. Requirement block FR-740 to FR-759.

Plan-lite:
- Change: overture `empire` (validation, diplomacy phase after the pacts); proposals `intervention` and `defence` with
  `aggressorId`, raised when a declaration takes effect and answered the next turn; wars owed by an alliance or an
  intervention resolved in rounds after the declared ones (no land-route check); separate peace ends an alliance; a
  colony that keeps its land votes for its owner (Council) and offers its raw materials to it (partners market).
- Consumers: Diplomacy screen (overture row, offers panel), Accept Offer, news, Council, Board of Trade.
- Tests: FR-740 to FR-744 → `tests/engine/alliancesAndEmpire.test.ts`; FR-745 → `tests/ui/alliancesAndEmpire.test.ts`;
  re-recorded FR-183/FR-224/FR-635 colony offers, FR-310/FR-311 colony ballot, FR-178/FR-237/FR-416 overture rows.
- Verify: `npx vitest run tests/engine/alliancesAndEmpire.test.ts tests/ui/alliancesAndEmpire.test.ts`, then the gate.
- Objection: with two Great Powers allied defence (FR-743) cannot fire in any game, so it is code with no effect until
  more Great Powers exist; built because the rules engine should not need reopening then, and tested on a hand-built
  third power. The computer uses none of the new overtures (BACKLOG T-008), so only the human can join or intervene.

Inferred numbers (recorded for the owner): Join the Empire from 80 points (the rules say "dark green", level 9 of 9);
refusing a defence costs 20 points with every country (same size as breaking a treaty, FR-168).

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the build | `npx vitest run tests/engine/alliancesAndEmpire.test.ts` with src stashed | `Tests  14 failed \| 4 passed (18)` (the 4: offers that must not appear) |
| FR-740 to FR-744 | `npx vitest run tests/engine/alliancesAndEmpire.test.ts` | `Tests  18 passed (18)` |
| FR-745 | `npx vitest run tests/ui/alliancesAndEmpire.test.ts` | `Tests  14 passed (14)` |
| First full run | `npm test` | `Tests  8 failed \| 4820 passed (4828)`: the 8 expectations above (colony offers 3, colony ballot 2, overture rows 3); no protected pin moved |
| Re-recorded | `npx vitest run tests/ui/diplomacyDialog.test.tsx tests/ui/councilDialog.test.tsx tests/engine/council.test.ts tests/engine/partnerMarket.test.ts tests/engine/developer/profit.test.ts` | `Tests  285 passed (285)` |
| tsc, lint, build | `npx tsc --noEmit`; `npm run lint`; `npm run build` | exit 0; `0 errors` (the existing warning and the untracked local Playwright config); build exit 0 |
| Peace reaches a protected colony | `npx vitest run tests/engine/alliancesAndEmpire.test.ts tests/engine/diplomacy.test.ts tests/engine/validate.test.ts` | `Tests  306 passed (306)` |
| Playwright (2 workers) | `npx playwright test --workers=2` | `1 failed \| 199 passed (7.0m)`: m12-dialogs counted 5 overture lines on Sundmark, now 6 (FR-740), re-recorded; then `1 passed` |
| Full gate | `npm test`; `npm run test:perf` alone | `Test Files  220 passed (220)`, `Tests  4843 passed (4843)`; perf `3 passed` |
| Review fixes (should-fix 1 to 4, one nit) | `npx vitest run tests/engine/alliancesAndEmpire.test.ts tests/ui/alliancesAndEmpire.test.ts tests/ui/goodsSources.test.ts` | `Tests  52 passed (52)` |
| Full suite after the review | `npm test`; `npx tsc --noEmit`; `npm run lint` | `Test Files  220 passed (220)`, `Tests  4852 passed (4852)`; tsc exit 0; `0 errors` |

Review (independent reviewer, 16 Join and 8 intervention probe games of 40 turns; 0 rejected orders, 0 invariant
violations; purity checked on a frozen state):
- Fixed: a grant or trade policy ordered toward the minor in the same turn as its join or protection now fails `colony`
  (it was re-added after `colonyNow` cleared it, and the locked $1,000 paid every turn); `worldViolations` accepts a
  colony that holds its own capital; a defence demand is met by a war an accepted intervention owes on the same
  aggressor; tests added for the owner's grant ending, already at war, no land route, a lapsed pact, capital capture and
  the duty cascade (four Great Powers).
- Not "intervention works": against the computer, its armies take the capital in the same End Turn's battles (4 of 4
  probe seeds), so the colony passes to it. The offer's text now warns; the rule fix (a turn's delay) is a design and
  computer-behaviour change, logged in BACKLOG T-008 with the other computer findings (no war on a joined border minor,
  horse bids, no exit from a joined minor's war). Kept: `bidSellersOf` still lists a rival's colony (FR-644 intends it).
- Open: rival land holdings stay in a joined colony until the colony boycott Order exists (roadmap IS-29).

After merging main (military PR 82): `npm test` `Test Files  223 passed (223)`, `Tests  4879 passed (4879)`; tsc exit 0;
lint `0 errors`; build exit 0; Playwright (2 workers) `200 passed (8.2m)`; `npm run test:perf` alone `Tests  3 passed (3)`.
