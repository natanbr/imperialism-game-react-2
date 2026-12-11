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
