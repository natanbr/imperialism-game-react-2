# Ships on the way, camps by size, attack only in war (2026-12-27)

Size M. Owner 2026-12-27, playing the round before (`task-map-marks.md`): "after sending the ship to sail to another sea I
expect to see the ship appears there with some 'navigation' icon ... be clear that it's not active"; "the camp flags take way
too much space ... dedicated artwork for each camp"; "only when im in war show the icon"; the pane's army image "is very low
resolution". FR-1624 to FR-1627.

- **Ship.** View only: `fleetBound` reads this turn's order or the voyage, `squadronMarks` draws our own there. The engine,
  the Task Force Report and the other nations keep the real place, and the tooltip says it. Squadrons on their way take their
  water last, so an order never moves one that is there.
- **Camps.** The pack's four camps are 256 px paintings whose tents run together at 20 px, so the map has four drawings made
  for that size, in the pack's ink and canvas colours. One flag each, as the original flies. The largest is as wide as the
  target (23 px), the commonest 13 to 17 px.
- **Attack.** `warTargets` filters the engine's `attackTargets`; the engine still refuses by itself. The Attack screen's
  "not at war" line is gone, as nothing opens the screen without a war.
- **Pane picture.** It was the map sheet's 48 px frame at 72 px; now the pack's file, loaded when an army is first selected.
- Objection: a rival's squadron at sea looks as before (a wake, no compass), as its destination is not ours to draw.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Every unit test of the map, armies, fleets, attack | `npx vitest run` on the 79 `tests/ui` files that name them | "2 failed, 1304 passed (1306)": the two that offered an attack at peace; changed, then "45 passed (45)" for those two files |
| In the browser: the ship at its goal, camps inside 24 px, first paint 19 files, war and tactical map | `npx playwright test sea-map m11-map g3-shipyard m8-armies look`, then `m9-war m11-art tactical pictures` | "13 passed", "5 passed" |
| Types, lint | `npx tsc --noEmit`, `npx eslint src e2e tests/ui` | no output |
| The whole suite | GitHub's checks on the pull request | see the pull request |
