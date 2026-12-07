# Roadmap group C, integration and gate (2026-12-07)

Size L (four tasks in parallel worktrees: C2, C3+C6, C7, C8; C4 and C5 closed with no work). The owner's cards
Q-04, Q-05, Q-06, Q-07, Q-09, Q-13 and Q-14 had been open since 2026-12-03; each was taken with its suggestion
(FLOW "Running alone") and recorded as such on the progress page. Objection: the owner may prefer another option;
every change is a view or an opt-in control, so each can be reverted alone.

Review (Sonnet xhigh, one round): no blocker. Fixed: duplicate FR-650/FR-651 rows, FR-912 wording plus a test for the
end fill of a set raw food under a floor, an FR-904 guard (no computer file reads the estimate). Left as nits: stale
"Details tab" comments in tests, ARCHITECTURE notes for the new helpers.

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit suite | `npm test` | `Test Files  275 passed (275)`, `Tests  5440 passed (5440)` |
| Review fixes | `npx vitest run tests/engine/feedWorkersFirst.test.ts` / `scoutingEstimate.test.ts` | `Tests  10 passed (10)` / `Tests  16 passed (16)` |
| Types, lint | `npx tsc --noEmit`, `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Build | `npm run build` | exit 0 |
| e2e | `npx playwright test -c pw.local.config.ts --workers=2` | `215 passed (6.1m)` |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |
