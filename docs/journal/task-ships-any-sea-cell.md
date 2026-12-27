# Ships sail by a click on any sea cell (2026-12-27)

Size M. Owner 2026-12-27: "ship should be deplyed by clicking on any cell in the sea not only the one closest to the
shore". FR-1610, FR-1611.

Plan-lite:
- Change: `coastsByTile` (`components/navy/fleetOnMap.ts`) gives every water tile a coast, not only the water beside land:
  breadth first over the water from the shore, inside the clicked cell's sea region first. Water's tooltip names the coast.
- Consumers: `fleetClickOrder` (the click), `fleetCursors` (cursor and tooltip). No engine rule, Order or save changes.
- Tests: `fleetOnMap.test.tsx` FR-1610 (a click, every sea cell from the berth, the continent and the original's world),
  e2e `sea-map.spec.ts`.
- Verify: the checks GitHub runs on the pull request.
- Objection: the ships end off a coast, not on the clicked cell. A squadron waiting in open sea, as in the original's sea
  zones, needs an engine rule (a place without a coast, meetings at sea, saves); not asked for in so many words, so left.

A squadron holding off a coast still sees "not allowed" on the cells that lead to that same coast (FR-1142): it is there.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1610, FR-1611 | `npx vitest run tests/ui/fleetOnMap.test.tsx` | "Tests 18 passed (18)" |
| In the browser: open sea gives the order | `npx playwright test e2e/sea-map.spec.ts e2e/i5-province-layer.spec.ts` | "2 passed" |
| Cheap on the largest map (84 x 52) | one-off timing of `fleetCursors` | about 80 ms the first time a squadron is selected in a turn |
