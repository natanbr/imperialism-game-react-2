# Task: the original's world as natural land (2026-12-25, branch `claude/project-thread-j0lzum`)

Size: M (phase 1 evaluation, tasks O1 and O2; owner 2026-12-25; FR-1450 to FR-1455).

## Plan-lite

- Change: `engine/world/naturalWorld.ts` draws the Random size "original" from land edition 6; `randomWorld.ts` picks it; `CURRENT_LAND_EDITION` 6.
- Consumers: New game's default world, the mini map, the Diplomacy map, the computer players, session replay (by the saved edition).
- Tests: `tests/engine/naturalWorld.test.ts` for every row; `e2e/original-world.spec.ts` for the size.
- Verify: `npx vitest run tests/engine/naturalWorld.test.ts`, then the full gate.
- Objection: more tiles to draw (4,368 against 3,264) and fewer worked sites a country, so the computer could play worse. Measured below and in BACKLOG T-074.

## Decisions

- **Sizes measured, not guessed**: colour areas on the original's Diplomacy map (5 px a tile): 100 to 115 tiles a Great Power, about 47 a minor, 1,600 of land.
- **84 x 52, not 108 x 60**: the same land with less open sea, as every tile is a React element.
- **Dry plains hold their 1 grain** (rules 02 section 2), so they read as empty land but still count for a depot, as in the original.
- **Equal counts, unequal places**: each Great Power has the same number of each site, so a start is fair (FR-592); where they lie differs.
- **Minor nations stay developed at level 1** as before edition 6 (their offers count tiles, not levels).
- **Only this world**: the Standard and Large random maps keep their blocks and seven resources (FR-589).

## The start menu (roadmap O3, FR-1456)

- A first visit (no saved game, How to play never closed) opens "Imperialism": New game with the top bar's choices, or the tutorial, both on the original's world. The store's own first game stays the continent, so the first paint, the fixtures and the measured games do not move; it lies unseen behind the menu.
- `NewGameForm` came out of `ConfirmNewGame.tsx`, so the menu and the top bar cannot drift apart.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1450 to FR-1455 | `npx vitest run tests/engine/naturalWorld.test.ts` | `Tests  47 passed (47)` |
| Any seed ends, provinces of 8 tiles or more | 405 seeds outside the tests | slowest 831 ms under load, smallest province 8 |
| Unit tests without the simulations | `npx vitest run --exclude "tests/engine/sim/**"` | `Test Files  338 passed (338)`, `Tests  6089 passed (6089)` |
| Long simulations | `npx vitest run tests/engine/sim` | `206 passed` |
| Browser tests | `npx playwright test` (3 workers) | `267 passed (7.1m)` |
| FR-1151 on the bigger map | `npm run test:perf`, alone | `Tests  5 passed (5)`; End Turn mean 311 ms, p95 417 ms, max 452 ms |
| Production build | `npm run build` | exit 0 |
| Types and lint | `npx tsc --noEmit`, `npm run lint` | clean |

# Follow-up: Standard and Large random maps (2026-12-25, FR-1457 to FR-1459, land edition 7)

- `naturalWorldPlan` takes the size; `SMALLER_SIZES` holds the two new ones and the map is sized so a third of it is land. Edition 6's original's world is byte for byte the same (6 seeds compared with `main`, 3 pinned).
- **The first drawing broke FR-597's zero**: on Large two of 12 idle games disbanded regiments unpaid, as no cotton or timber lay near the computer's capital. More of both, and some placed near every Great Power's capital (`nearIndustry`), brought it below the old maps' rate over 100 seeds a size: Standard 10 -> 2, Large 3 -> 1.
- **What that does not prove**: the last few layouts tried for Standard all came out at 2 to 3 in 100, and two of them missed the zero on one of the 12 guarded seeds. The layout kept is one that holds it. The rest is the computer's spending, logged as T-075, not tuned.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1457 to FR-1459 | `npx vitest run tests/engine/naturalWorld.test.ts` | in the unit run below |
| Unit tests without the simulations | `npx vitest run --exclude "tests/engine/sim/**"` | `Test Files  338 passed (338)`, `Tests  6103 passed (6103)` |
| Long simulations | `npx vitest run` on `randomMaps.test.ts`, then the other sims | `73 passed`, `133 passed` |
| Browser tests | `npx playwright test` (3 workers) | `267 passed (8.1m)` |
| Speed | `npm run test:perf`, alone | `Tests  5 passed (5)`; original's world End Turn p95 548 ms, max 610 ms |
| Build, types, lint | `npm run build`, `npx tsc --noEmit`, `npm run lint` | exit 0, clean, clean |
