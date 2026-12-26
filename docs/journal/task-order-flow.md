# Task: orders flow like the original's (2026-12-26, branch `claude/project-thread-1yrh9s`)

Size: M (follow-up of `task-original-hud.md`; test plan E11; FR-1414 to FR-1419). View only: no rule, order or save field changed.

## Decisions

- **Only civilians are selected by themselves.** The original goes on to armies and ships too, but ours have a garrison in
  every province that "waits" each turn; stepping through them would cost more clicks than it saves. Next unit, F6 and F7 stay.
- **Reports open at Advance Turn: nobody is selected** until the player turns to Orders. The news stays, and no map click
  sends a civilian that the pane does not show.
- **The Offer Sheet's last answer counts as Advance Turn** (FR-1524): the turn settles there.
- **Civilian Report: yes, in the pane, not a window.** The original opens a window over the map with the job, the turns left
  and "rescind". Our pane already is where a unit's orders are, and a window would cover the tile it is about.
- **A cancel asks only when money is lost** (one rule for questions, with FR-1411): this turn's order gives everything back.
- **Names on the Diplomacy map move apart before they shrink**; 23 names on the default world, none touching.
- **Council window and final scores widened** (640 and 940 px; roadmap bugs B-A13, B-A14), and no window title ends in an
  ellipsis any more: it wraps.
- To look at a tile with a civilian selected, press Escape first or click a foreign tile; as in the original, a click is an order.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Selection, report, keys, names, Offer Sheet hand-over | `npx vitest run tests/ui tests/store` | all passed (counts in the pull request) |
| The same in the browser, and the 19 older specs that expected nothing selected | `npx playwright test` | all passed on the pull request's checks |
| E11, and the whole game with nothing cut in the last two windows | `npx playwright test e2e/ergonomics.spec.ts e2e/default-world.spec.ts` | passed; "E11 ordered in turn: prospector, farmer, then Rancher" |
| Reference pictures re-recorded | `UPDATE_PICTURES=1`, then without | looked at: only the pane's content differs; "1 passed" |
| The screens | New game played at 1440x900 and 2560x1330 | found and fixed: "Farmer selected" stayed after another civilian was picked; the working civilian's state stood twice |
