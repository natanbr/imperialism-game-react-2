# Task: the HUD, screens and popups the original's way (2026-12-25, branch `claude/project-thread-1yrh9s`, PR 181)

Size: L (phase 1 evaluation, ergonomics; owner 2026-12-25; FR-1400 to FR-1413). View only: no rule, order or save field changed.

## What was compared

Our build, played at 1280x720, 1440x900, 1920x950 and 2560x1330, against the original's screens. What fell short:

- Eleven buttons across the top bar; the original has none there. Its pane holds the view buttons, the mini map, the screen buttons and the unit's orders.
- Order buttons moved about with the unit; the original keeps them in place.
- Transport, Board and Diplomacy were floating dialogs, closed to the map before the next could open.
- Pane and popups stayed at one pixel size, so they were small on a large monitor.
- A question before every $1,000 job; level badges ("L1") on every improved tile; New game hung as a narrow panel.
- "n" ended the turn from inside the City.

## Decisions

- **Order of the pane** as the original's; Advance Turn stays at its foot, under the owner's 2026-12-11 layout.
- **What the pointer is on is said in the bar**, not under the pane, so the pane's content does not move.
- **Questions from $5,000, or when the job puts us in debt**: Cancel gives the money back in the same turn (FR-386), so a smaller question protects nothing.
- **Kept: the Capital window**, though it repeats the City; now only an entry of Help.
- **Kept: worded tabs Orders and Reports**, the owner's own ask of 2026-12-11.
- **Not here**: the next waiting unit selected after an order (roadmap task of its own); phones (phase 2).
- **First paint** 20 files and 2.1 MB (was 19 files, 2 MB), for the waiting civilians' pictures (FR-1404).
- No picture of the original is in the game; the lens and gear are own stand-ins (docs/art/missing-art.md section 15).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit tests | `npx vitest run` | on the merged main: 6,098 passed, and the long simulations 206 passed; 0 failed |
| Browser tests | `npx playwright test` (4 workers) | `260 passed (6.2m)`; then, for the City's size on large monitors and New game's two buttons, the City, New game, look and tutorial specs again: 88 of 88; on the merged main all of them again, 260 of 260 |
| Speed limits | `npm run test:perf`, alone | `Tests  5 passed (5)` |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | clean |
| Production build | `npm run build` | exit 0, 125 kB shared |
