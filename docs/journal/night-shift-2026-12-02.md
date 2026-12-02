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
| IS-27 | Fixed in PR A (lint warning) |
| IS-10, IS-12, IS-29 | Built in their own pull requests (below) |

## PR A — stale statuses and the lint warning

Size S. `tests/engine/systems/logisticsSystem.test.ts`: the unused `capital` now an assertion that the world has a capital.

| Claim | Command | Result (quoted) |
|---|---|---|
| Lint clean | `npm run lint` | no problems (was `✖ 1 problem (0 errors, 1 warning)`) |
| Test still green | `npx vitest run tests/engine/systems/logisticsSystem.test.ts` | `Tests  17 passed (17)` |
| FR-661 holds | `npx vitest run tests/engine/oilRefinery.test.ts tests/engine/refinerySupply.test.ts` | `Tests  7 passed (7)` |
