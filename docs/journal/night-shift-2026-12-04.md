# Night shift 2026-12-04: roadmap phase B

Owner: "can we do B phase tonight?" Three worktrees in parallel, integrated on `claude/project-thread-3xifsu` (PR 120).

- B1 ports and blockades: [task-B1](task-B1.md), FR-820 to FR-830; review found two medium items (a sortie across unreachable seas, a worn computer squadron), fixed and logged (BACKLOG T-018).
- B2 bigger world: [task-B2](task-B2.md), FR-840 to FR-849; review found nothing blocking. Card Q-03 taken with its suggested option.
- B3 era-3 regiments: [task-B3](task-B3.md), FR-860 to FR-865; self-reviewed (size M).

## Combined gate (all three merged)

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit | `npx vitest run` | `Tests  5343 passed (5343)` |
| Types, lint | `npx tsc --noEmit`; `npx eslint . --ignore-pattern '.claude/**'` | exit 0; exit 0 |
| Build | `npm run build` | `✓ Compiled successfully` |
| e2e | `npx playwright test -c pw.local.config.ts --workers=2 --trace off` (before the B1 fix round) | `214 passed (8.1m)` |
| e2e after the B1 fix round | B1, look, save, fleet and sea specs | `12 passed (49.0s)` |
| Perf, alone | `npm run test:perf` | `Tests  4 passed (4)` |

Owner questions (inferred numbers): see each task file; B1's are in `docs/rules/gaps.md` D8.
