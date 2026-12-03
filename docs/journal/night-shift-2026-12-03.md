# Night shift 2026-12-03

Coordinator's brief: keep the roadmap moving; play-test, fix what play shows, build what needs no owner decision.

## Play-test (production build, 1366x768)

A Random map with 4 Great Powers (seed "Night") ended 20 turns, two Councils included, with no page error or console
error. A 3-power game (seed "Owl") declared war on Arvelia, sent the army with "Next army" and a click on the map, and
took the capital. Found:

- every Great Power town on a Random map read "Province 1" to "Province 4" (FR-809);
- the City button's capitol drew as a 28 x 2 px strip (FR-810).

## PR 1: place names and the City button (FR-809, FR-810)

Size S. Names come from a fixed list per power and draw nothing from the RNG; they apply on land edition 2 only, so engine
baselines and Random saves made before keep "Province n" and replay unchanged. A Random game now records
`landEdition: 2` (FR-684 said Random maps ignore it). Moved pins: the FR-357 historical save size (+4 characters, two
places) and the store's Random start now compares with edition 2.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-809 | `npx vitest run tests/engine/provinceNames.test.ts tests/engine/landEdition.test.ts` | `Tests  15 passed (15)` |
| FR-810 red before the fix | `npx playwright test e2e/night-1203.spec.ts -g FR-810` on main's CSS | `Expected: 28 Received: 1.75`, `1 failed` |
| FR-809, FR-810 in the page | `npx playwright test e2e/night-1203.spec.ts` | `2 passed (14.3s)` |
| Gate | vitest; tsc; lint; build; Playwright (2 workers); perf alone | `Tests  5230 passed (5230)`; tsc exit 0 and lint clean after `549555b`; build exit 0; `210 passed (7.8m)`; perf `Tests  3 passed (3)` |
| Review | self-review of the diff (size S): no RNG draw added; edition 1 untouched; the CSS rule is scoped to the City button | no finding |
