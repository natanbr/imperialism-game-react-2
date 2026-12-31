# The land as one map (2026-12-28)

Size L, view only. Owner 2026-12-27: "each tile is seperated and there is no feeling of one continues map (in particular with
mountains)"; mountains and plains as single ranges; "I prefer to always have the original map at the bottom and only additional
layers added on top"; a river must not make the tile next to it smaller. Four rounds of pictures; on 2026-12-28 he picked look 1,
"From today's map", with new farms and orchards. FR-1650 to FR-1654.

- **One drawing.** `map/landDrawing.ts` (pure) places every tree, peak and animal of the whole map; `LandLayer` draws them back
  to front between the rivers and the tiles. Its input is `landSignature`: terrain, wool pasture, town seats. What is built is
  not in it, so the land cannot change under a building.
- **Ranges.** A second picture stands on the seam between two like neighbours. No new art: the pack's own pictures.
- **Rivers.** Beside one the tile's picture is taken apart (single trees, cows, bushes) and each part steps to dry land at its
  full size. A mountain is not taken apart: a river stops at its foot (FR-873).
- **Buildings.** The pack's improvement pictures hold their own field or hill; the sheet's builder cuts the buildings out.
- **Lines.** The grid line is gone. Borders are joined into lines and turn round their corners, as the shore already did.
- **Sheets.** `map-land.webp` (182 KB) is new; `map-tiles.webp` falls from 592 KB to 43 KB with the four town pictures left.
- Objection: farm beds and orchards are regular; over a whole province of farms the three patterns can be seen to repeat.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| All UI tests before the old look's tests were rewritten | `npx vitest run tests/ui` | "24 failed, 2132 passed (2156)": 23 on the replaced look, 1 pack file named in a comment (fixed) |
| The rewritten and new map tests, and those that touch the map | `npx vitest run` on 17 `tests/ui` files | "215 passed (215)" |
| Browser: map, look, world, war, art, sizes and clicks | `npx playwright test m11-map look m5-world m9-war pictures m11-art ergonomics` | "17 passed, 5 failed" on old expectations; changed, those 5 pass. Seven kept pictures were recorded again and looked at |
| First paint | `e2e/m11-map.spec.ts` | "17 pack files, 1594413 bytes" (limits 20 and 2,100,000) |
| Scrolling the Original world, opening zoom, software drawing | 120 frames, main against this branch | median 57.7 and 56.1 ms on main, 61.7 and 54.1 ms here |
| Types, lint, build, speed limits | `npx tsc --noEmit`, `npx eslint src scripts tests e2e`, `npm run build`, `npm run test:perf` | no output, no output, built, "5 passed (5)" |
| The whole suite | GitHub's checks on the pull request | see the pull request |

## 2026-12-29: the owner's notes after playing it (FR-1655 to FR-1657)

- The shutter over an idle town is off the map; Tile Info keeps it.
- The "weird railroad icon" was FR-570's timber trestle, drawn along 60% of every river tile's track wherever the water ran.
  Now `railDrawing` takes the rivers' middle lines and lays a plank deck only where the track is within 3 px of one.
- A civilian on a job is grey and rocks (CSS `rotate` only, off under reduced motion).
- "What is that coal and fish in the middle of the map?" (same day): on river land the fishing mark had a width and no height, so
  the shared 2:1 sheet showed its coal too, wherever the capital or a port fishes a river tile. It has a square box now.
- Busy men lost their grey the next message ("why they are greyed out?"): the original's stills (`original/13`,
  `normal-2026-12-26/03`) show a working engineer and prospector in full colour. They keep the rocking.
- The army: three camps, then three soldiers after Europa Universalis 5, Glory of Generals 3 and Total War; the owner picked the
  mounted commander (FR-1658). One picture for all countries: `scripts/build-commander-sheet.mjs` splits the uniform's cloth
  into shade and shape, and the map fills the shape with the country's colour.
- 2026-12-30, "what is this structure, cow and fish in one place, too busy": the barn stood in front of a cow and the fish mark on
  both. The fish is on water alone now, and cattle and sheep are always drawn one by one round the barn's place (FR-1659), so
  the whole pictures of open range and wool pasture left the sheet.
- 2026-12-30, "let's stop this annoying animation you added. can we create sprite animations?": the rocking is gone; frames drawn
  as sprites come next. The yellow square round a tile whose job had just finished is gone too; the news names the job.
- Same day: "the general will be only for non defending army": militia, and our regiments on guard, are the banner and the bars alone (FR-1660).
- Same day, the ship cursor over land: until now a click on any tile of a coastal province sailed there, so the ship showed over
  all land. Now only the sea sails and patrols; land takes a blockade or a landing in war, off that coast (FR-1661).
- Same day: "disband should happen at the same turn" (FR-1662). The order has a flag, `atOnce`, sent by every Disband button, so an
  older game's log, which has none, replays its disbands at End Turn as it was played. "Canned food is doubled": the single
  can of FR-1569 had a second recipe row; the rule stays, the row is gone (FR-1663).
- The sprites (FR-1664): cut-out frames made from the pack's standing men by `scripts/worker-sprites/men.py`. The first set was
  refused ("their hands look as they are broken"): the elbows were solved on the wrong side and the fists were circles. Now the
  elbow always hangs below shoulder and hand, and the fist is the farmer's own. The prospector's glass was "way too large": 0.58
  of it, in his standing picture too.
