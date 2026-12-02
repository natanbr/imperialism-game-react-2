# Night shift 2026-12-02 — open issues by priority

Coordinator's brief: work through `docs/report/roadmap.json` issues, P1 then P2, in small pull requests. Skip computer-player tuning (BACKLOG), "You" decision items and pull request 62 / the Council.

## Triage

| Issue | Decision |
|---|---|
| IS-01, IS-02, IS-03, IS-04 | Computer tuning or the end game: deferred (BACKLOG T-009, T-011; PR 62) |
| IS-05 | Art: its own thread |
| IS-06, IS-07, IS-08, IS-09, IS-13, IS-15, IS-18, IS-19 | Owner decisions: left |
| IS-11 | Already fixed by FR-661 (M18q); status updated |
| IS-14 | FR-642's evidence shows no protected result moved; closed |
| IS-17 | FR-388 finished 2026-12-01 (Task 85); status updated |
| IS-27 | Fixed in PR A, pull request 92 (lint warning) |
| IS-10, IS-29 | Built in their own pull requests (below): 94 and 95 |
| IS-12 | Left: on main every undone move puts the civilian last on its tile; restoring the old place changed every save's replay when tried (Codex task 63), and FR-632 left the choice to the owner |
| IS-26 | Already settled by the 2026-12-01 docs cleanup (only Q128 and the new Q148 are real questions) |

## PR A — stale statuses and the lint warning

Size S. `tests/engine/systems/logisticsSystem.test.ts`: the unused `capital` now an assertion that the world has a capital.

| Claim | Command | Result (quoted) |
|---|---|---|
| Lint clean | `npm run lint` | no problems (was `✖ 1 problem (0 errors, 1 warning)`) |
| Test still green | `npx vitest run tests/engine/systems/logisticsSystem.test.ts` | `Tests  17 passed (17)` |
| FR-661 holds | `npx vitest run tests/engine/oilRefinery.test.ts tests/engine/refinerySupply.test.ts` | `Tests  7 passed (7)` |

## PR B — "1 Regular" (FR-725, IS-10)

Size S. `regimentCountText` in `definisions/regiments.ts`: a singular name for a count of 1 where the plural differs; collective names (Artillery, Militia, Guards, Rifle Infantry, Carbine Cavalry) unchanged (inferred). Used by the battle forces, the Scouting Report, the Treasury line and the recruit, refund and upgrade news. The original reads "1 Demolitionist" (M18l open question 5).

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-725 | `npx vitest run tests/ui/regimentCount.test.ts` | `Tests  3 passed (3)` |
| Moved expectations (all "1 Regulars" style) | `npx vitest run` before updating them | `Tests  9 failed \| 4966 passed (4975)`, every one a count of 1 |
| Gate | vitest; tsc; lint; build; Playwright (2 workers); perf alone | `Tests  4975 passed (4975)`; tsc exit 0; lint: only the untracked local Playwright config warned (fixed, not in git); build exit 0; `202 passed (6.3m)`; perf `Tests  3 passed (3)` |

## PR C — the colony boycott Order (FR-750, IS-29)

Size M. Plan-lite: change `SetTradePolicyOrder.colonyBoycott?` (absent keeps), `TradePolicyIntent`, `PairDiplomacy.colonyBoycotts?`, `diplomacyOrders.ts` (validate: Great Power only; apply: a second order without the field keeps this turn's), `diplomacySystem.ts` (resolve, then `enforceColonyBoycotts` after the phase calls FR-637's `endColonyBoycottedHoldings`), Diplomacy screen trade policy (switch, line, ordered text, chips). Tests FR-750 → validation, settlement removes only the rival's holdings in the owner's colonies, later settlement, lift and keep, no field when unused; UI switch only toward the Great Power. Verify `npx vitest run tests/engine/colonyBoycott.test.ts tests/ui/colonyBoycott.test.tsx`. Objection: the original's colony boycott also has a trade effect and map marks; here a colony already trades with its owner alone (FR-740), so only the land effect is built. The computer never orders it.

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the build | engine test file on main | `Tests  5 failed \| 1 passed (6)` |
| FR-750 | the two files | `Tests  11 passed (11)` |
| Review (one reviewer agent) | should-fix: a second Set policy the same turn dropped the ordered colony boycott (the order left the field out, the intent was replaced); fixed in apply, tested both ways. Nit: the lift wording untested; tested and added to FR-750. No blocker: no digest or replay change without a colony boycott, saves load, war and peace keep the field | reviewer ran 5 files, `Tests  137 passed (137)` |
| Gate | vitest; tsc; lint; build; Playwright (2 workers); perf alone | `Tests  5002 passed (5002)`; tsc exit 0; lint clean; build exit 0; `202 passed (6.3m)`; perf `Tests  3 passed (3)` |
