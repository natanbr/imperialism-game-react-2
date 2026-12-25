# Rivers like the original's (2026-12-25, size M, FR-1330 to FR-1333)

Owner 2026-12-25: "rivier design is still doesn't feel organic and looks non natural (I would very much like it to be more
similar to the original game)". Look A of 2026-12-13 (FR-1313) is replaced.

- **Compared** with `docs/report/original-comparison-2026-12-11/original/easy/e02-easy-map-10000.jpg` (right edge): the
  original's river is the sea's blue, 0.07 of a tile wide (0.12 with banks), crooked at uneven distances, between ragged
  brown banks, darker on the upper left, and it opens straight into the sea. Ours read as a road: pale even banks, an ink
  outline, white strokes in the middle, an even wave, a pond cap at the head and a fan at the mouth.
- **Change:** `map/riverCourse.ts` (course, uneven width, earth, shadow, mouth), `map/RiverLayer.tsx` (`RiverLayer` on the
  ground, `RiverMouths` over the coast's border lines), the `--color-river*` tokens. View only.
- **Slightly wider than the original** (0.17 of a tile with banks against 0.12), so it still reads on a zoomed-out map.
- **Not changed:** where rivers run (`traceRivers`, land edition 4). On the original-size world each Great Power has one or
  two rivers and each minor nation one, long enough to cross the country.
- **Objection:** the pack's river art is not used, against the owner's 2026-12-05 "artwork for rivers"; the newer ask wins.

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1330 to FR-1333 covered | `npx vitest run tests/ui/river tests/ui/map tests/ui/Map` | `Tests 92 passed (92)` |
| unit suite | `npx vitest run` | `Tests 6246 passed (6246)` |
| e2e | `npx playwright test` | `264 passed (8.3m)` |
| perf, alone | `npm run test:perf` | `Tests 5 passed (5)` |

**Follow-up, FR-1334 (size S):** at the closest zoom the mouth showed as a pale patch over the deep water, most by a coast
corner. It now takes the open sea's colour, fades past the pale rim and leaves square to the shore.
