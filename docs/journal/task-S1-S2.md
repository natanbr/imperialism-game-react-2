# S1 and S2: ergonomics measured, the default world played (2026-12-26)

Size M. Roadmap S1 and S2; owner 2026-12-25: "game ergonomics is still far behind", "re-evaluate test plan". NR-046, NR-047, FR-1544.

- `e2e/ergonomics.spec.ts`: the checks E1 to E4, E8 to E10, E12 of the test plan, measured on what the browser draws, and the clicks of
  five common orders (E13). `e2e/pictures.spec.ts`: 13 pictures. `e2e/default-world.spec.ts`: the play-through and a whole game.
- Pictures are compared at 240 x 150, a point off by more than 24 of 255 counting, 1% allowed: full-size comparison fails on letters
  drawn a little differently by another browser build. Small sizes are the measured checks' work. First recorded with full Chromium, two windows
  differed on GitHub (Shipyard 9.38%, Board 5.48%); the headless shell here gave the same figures, so they were recorded again with it.
- Found by E10: "n" ended the turn while the Game or Help menu was open. Fixed (FR-1544).
- Not measured: E5 (its target waits for the count in the original), E11 (comes with the change that builds it).
- Seen on the way, not changed: at 1440 x 900 the Council's title is cut ("Council of Gover...") and the final scores' last column is
  cut off at the right.
- Objection: the pictures make every deliberate change of look update files. That is the point: the change is then seen in the review.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| S4: every check on GitHub | the checks of PR 184 | 10 of 10 "success", Windows both parts among them |
| "n" under a menu, before the fix | `npx playwright test e2e/ergonomics.spec.ts` | E10: 'Expected substring: "Turn: 1 of 41"', 'Received string: "Turn: 2 of 41Summer 1815"' |
| Old faults put back (worker 22 px, panel 330 px, wide rivers, level marks drawn) | the same with `e2e/pictures.spec.ts` | E1/E8 "0.229 of the window", E2 "0.44 of a tile", E4 "0.211 to 0.234", E12 and the pictures ("opening-map: 12.98% differs"): "5 failed" |
| Whole game | `npx playwright test e2e/default-world.spec.ts` | "End Turn to turn 41, the Council, the final scores (48.6s)" passed |
