# Task: the menu's own artwork (2026-12-27, branch `claude/project-thread-8bnrkb`)

Size: M (FR-1640, FR-1641; FR-1642 to FR-1649 free). Owner: "I don't like the menu artwork, I don't think it's matching the
theme". View only.

- Finding: the right pane's buttons mixed three kinds of pictures (48 px frames of painted pack objects, thick coloured
  drawings, a typed "?") on cream tiles, inside a dark frame. The original carves every button from the panel's own material,
  in one colour (`docs/report/original-reference/side-panel-farmer-x3.png`).
- Change: one set of 20 emblems in cast brass (`HUD/orders/HudIcons.tsx`, vector) on plates of the theme's own material
  (`.pane-plate`, globals.css). Used by the views, the mini map's three buttons, the four screens, the unit orders and the
  screens' title bars; Advance Turn keeps its accent colour and gets the original's arrow.
- Changed pictures: City is a mill under its chimneys (the original's Industry), Transport a locomotive, Disband a struck flag.
- Consumers: every `HudIcon`, `HudAction`, `PaneButton`, `ScreenSwitch`. Names, tooltips, keys and sizes are unchanged.
- Not here: the blurry army picture of the same message (map markers thread).
- Objection: one metal gives up colour as a cue. The shapes differ, the places are fixed and the hint line names each button.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Red before | `npx vitest run tests/ui` with the old tests | "3 failed \| 2148 passed (2151)": the pack pictures and stand-ins FR-1312 asked for |
| Emblems, plates, contrast | `npx vitest run tests/ui/hudIcons.test.tsx tests/ui/listArt.test.tsx` and six neighbours | "104 passed", the one left (the City title bar's `img`) updated: "Tests 24 passed (24)" |
| In the browser | m11-lists, look, g8-city, ergonomics specs | "21 passed", the one left (pictures loaded) updated; with the pictures spec "2 passed", 12 pictures re-recorded and looked at |
| Seen in all four themes | screenshots at 1440 x 900 | project files, screens/2026-12-27-menu-art/ |
| Found by GitHub's run, fixed | the 5 failing checks run here again | the mini map's short-window rules were outweighed by a new selector (4 HUD specs), the gradient's address sat in a style (FR-870); the interface sheet left the first paint (16 files, 1,962,227 bytes) and loads at the first input. "11 passed" |
