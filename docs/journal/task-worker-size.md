# Civilians at the original's scale (2026-12-25)

Size S. Owner 2026-12-25: "I was repeating multiple times that worker to map ratio is wrong". FR-1325 to FR-1328.

- Measured: the original draws a 35 to 45 px man on a 64 px tile (0.6 to 0.7), near the tile's middle, on its city too, with a
  white outline along his shape when selected (`docs/report/original-comparison-2026-12-11/original/12-engineer-panel.jpg`).
  Ours drew him 0.44 of a tile at every zoom.
- Cause: Tailwind's preflight `img { max-width: 100% }` held the picture at its 24 px button. FR-680 (36 px), FR-775 (32 px)
  and FR-1310 (up to 1.8 times) changed only the box's height, and `object-fit: contain` drew the man at the width. Their
  tests read the style sheet and passed; FR-775 was "checked by eye". The new e2e spec measures the drawn size.
- Change: `max-width: none`, one size on every tile (`--civ-size`), at most one tile tall zoomed out (1.3 tiles was tried:
  neighbours ran into each other and the capital was hidden); a click on the body picks the man; the selected man is outlined;
  a stack shows one man and its count.
- Opening zoom (FR-1328): the original's 68 x 48 world opened fitted whole, 21 px tiles, the men 10 px tall. It opens on the
  capital at 63 px tiles now; the mini map shows the world. A Large map does the same where it would not fit above 100%.
- Objection: a man covers more of the tile's picture, and at the farthest zoom most of a town. The original accepts the same.
- FR-346's 30% cover counts the civilians' button, not the figure above it.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before the change | `npx playwright test e2e/civilian-size.spec.ts` with `src/` of a8913f6 | "zoom 1: 0.44, 0.44, 0.44 of a tile", "2 failed" |
| Green after | the same | "0.68, 0.68, 0.68 of a tile" at 100, 150 and 200% on open ground, depot and capital |
| Unit tests, with main's rivers merged | `npx vitest run` | "Test Files 345 passed (345) / Tests 6246 passed (6246)" |
| Map e2e again after the merge and the trim from 0.72 to 0.68 (docs/test-plan.md E2) | the map specs, 12 files | "50 passed", "0.68, 0.68, 0.68 of a tile" |
| Types, lint, build | `npx tsc --noEmit`, `npm run lint`, `npm run build` | no output, no warnings, built |
| e2e | `npx playwright test` in two parts (266 specs) | first part cut by a 10 minute limit after 213 passed, 0 failed; the rest, and every spec the opening zoom touches, "84 passed" |
| Speed | `npm run test:perf` | "Tests 5 passed (5)" |

## Follow-up: the capital under its marks (FR-1336, 2026-12-25)

The comparison with the original saw the worker, count and army marks cover most of the capital. Measured (share of the city's
drawn pixels hidden, turn 1): fort plate 0.18, worker 0.34, army chip 0.09, all 0.62; after: 0.38 (worker 0.30). The original
(`original/easy/e14-capital-army-panel.jpg`): the city fills its tile, a small flag and tents at its left edge, no fort mark,
one man on the city, no count. Kept from ours: the numbers on the chip and the count, which the player acts on.

Checked again on top of the natural-land world and the start menu (PR 178): `npx vitest run` "Tests 6295 passed (6295)"; the
16 map specs and the specs that PR changed "73 passed"; types and lint clean; the capital looked at in a new game on that world.
