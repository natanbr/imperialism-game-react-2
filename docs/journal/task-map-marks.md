# Army flags and ships on the map (2026-12-27)

Size M. Owner 2026-12-27: "the square icon on the map takes too much space, I would prefer to see something more similar to
original game (number of flags)"; "ship ... a ship icon and not a square". FR-1620 to FR-1623.

- Measured on the original (`docs/report/original-comparison-2026-12-11/original/`): 3 units one tent, 6 units two, under one
  small flag at the town's upper left, no number (`easy/e02`, `normal-2026-12-26/03`); a ship about 0.9 of a tile wide, its
  flag at the masthead, the blockade mark at its upper right, no number (`together/t02`).
- Choice: a flag on every tent, because the owner asked for a number of flags; the original flies one over all the tents.
  Steps of 4 units fit both sizes measured; three and four tents are inferred.
- The numbers left the map; the title on hover and the right pane keep them. The ship count stays from two ships.
- The 24 px army target and the 30 x 26 px ship target kept their size and place, so the arrows and clicks are unchanged.
- Objection: force size and militia no longer read apart at a glance. The original accepts the same.
- `e2e/m11-map.spec.ts`'s militia mark contrast test (FR-350) went with the mark; the FR-1620 test stands in its place.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Old look's tests red with the new marks | `npx vitest run` on the 11 map, army and sea files | "3 failed, 183 passed (186)": the three that read the chip's numbers, camp and border |
| New tests green | `npx vitest run tests/ui/{armyMarkers,cityCampArt,seaMap}.test.tsx` | "Tests 32 passed (32)" |
| Drawn in the browser; arrows still on the marks; capitals 22 to 26% covered (limit 30) | `npx playwright test m8-armies sea-map m11-map look` | "10 passed" |
| Types, lint | `npx tsc --noEmit`, `npx eslint src e2e` | no output |
| The whole suite | GitHub's checks on the pull request | see the pull request |
