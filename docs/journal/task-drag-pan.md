# Task: move the map with Space and drag (2026-12-27, branch `claude/project-thread-9dpxu8`)

Size: M (owner 2026-12-27: "navigate the map while holding space and dragging the mouse around"; FR-1600 to FR-1604). View only.

- **Read as in drawing programs**: Space held and the left button drags. Moving the mouse with Space alone does not move the map.
- **Space was already a key**: it pressed the focused tile at once and the focused button at its release. After a click on
  Advance Turn a drag would have ended the turn, and after a click on a tile Space would have repeated that click as an order.
  So a tile now takes Space at its release too, and a release after a drag, or after the pointer moved over the map, presses
  nothing. The keyboard alone works as before.
- **Zoomed so far out that the whole map shows**, there is nothing to move.
- Objection: the original has no such key. It takes nothing away from the wheel, the edges or the mini map.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Red without the change to `MapView.tsx` | `npx playwright test e2e/drag-pan.spec.ts` | "4 failed" |
| Green after | the same | "4 passed (23.4s)" |
| The map by keyboard, How to play | `npx vitest run tests/ui/about.test.tsx tests/ui/mapKeyboard.test.tsx` | "Tests 22 passed (22)" |
| Every check | GitHub's checks on the pull request | see the pull request |
