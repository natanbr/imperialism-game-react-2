# K1 Never offer a disallowed action (2026-12-11)

Size M. Owner 2026-12-11 (fleet move too far showed the move cursor, then a popup): "switch the cursor showing 'not
allowed' icon and blocking the click ... same for all actions". FR-1140 to FR-1143.

Plan-lite:
- Change: `CursorAction` gains `blocked` (CSS `not-allowed`, a reason). `clickCursors`, `armyCursors` and `fleetCursors`
  mark every tile whose click the engine would refuse; `useTileClickHandler` returns at once on a blocked tile; the tile's
  tooltip is the reason. Diplomacy: refused countries get `cursor: not-allowed`, the action picture hides over them, and
  `applyTo` ignores them.
- Consumers: `Tile.tsx` / `TileBase.tsx` (cursor, title, `data-blocked`), `DiplomacyModal`, `DiplomacyWorldMap`.
- Tests: FR-1140 civilians (`tileCursor`, `mapStatus`, `confirmSpend`), FR-1141 regiments (`marchOnMap`, `mapStatus`),
  FR-1142 squadron (`fleetOnMap`), FR-1143 Diplomacy (`diplomacyArmed`, `diplomacyDialog`, `diplomacyG12`,
  `allianceShortcut`); e2e `m12-map`, `cursor-icons`, `sea-map`, `m6-diplomacy`.
- Verify: `npm test`, lint, tsc, build, Playwright, `npm run test:perf`.
- Objection: a player loses the refusal line after a click; the reason moves to the hover tooltip, which is slower to
  notice. Accepted: it is what the owner asked for.

Judgement calls: another country's land with a civilian selected keeps the plain cursor (its click views it, FR-108), and
a regiment click on its own province or a peaceful neighbour still drops the selection (a real action, not a refusal).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit tests pass, the 21 that expected the old error lines rewritten to FR-1140 to FR-1143 | `npm test` | "Test Files 302 passed (302) / Tests 5826 passed (5826)" |
| Types and lint clean | `npx tsc --noEmit && npm run lint` | no output, no warnings |
| Production build | `npm run build` | exit 0 |
| e2e smoke suite, incl. the not-allowed cursor on the sea (m12-map), off-coast tiles with a squadron (sea-map), cursor-icons | `npx playwright test -c pw.local.config.ts --workers=2` | "257 passed (8.7m)" |
| Wall-clock limits | `npm run test:perf` | "Test Files 4 passed (4)" |
| The civilian cursor table stays cheap with refusal reasons | one-off timing of `clickCursors`, seed 1, 384 tiles | 1.2 to 2.4 ms per civilian |
