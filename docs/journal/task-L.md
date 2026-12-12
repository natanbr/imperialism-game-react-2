# L Original-style action HUD and one Card for every popup (2026-12-12)

Size L. Owner 2026-12-11 play-test (screens in project files `feedback/2026-12-11-hud/`): "I would like the hud to be
closer to the original game ... replace it with actions similar to the original game replacing the popup window. we only
need actions. the other information should be in a help section", the minimap on top, the selected unit's actions
(civilian: picture, next unit, sleep, no orders this turn, disband, the clickable list of tiles to work; fleet: actions and
which squadron; army: actions and which regiments), advance turn at the bottom, larger civilians when zoomed out (asked
twice), one generic card for every popup, "army in .." in the HUD with its popup from a Details action; plus the fleet's
"not possible on that tile" errors. Owner 2026-12-12: make the missing button icons yourself. FR-1300 to FR-1310.

Plan-lite:
- Change: `components/card/Card.tsx` (Card over Modal, `CardBanner`); every popup moved to it (L1). `HUD.tsx`: mini map,
  Orders / Help tabs, `EndTurnButton` at the foot. `HUD/orders/`: `HudOrders` picks the selection (civilian > fleet >
  army > tile > none), `CivilianOrders`, `ArmyOrders`, `FleetOrders`, `HudAction`, `QuestionCard`, `HudIcons` (ink SVG
  stand-ins). `store/controls/unitOrdersSlice.ts`: skipped and sleeping units, the army shown in the pane (view state, no
  Order, not saved). Fleet operations: refusals are tooltips (`fleetOrderRefusal`), the panel opens from Details in a Card;
  `MapSquadronPanel` no longer floats over the map. Tile CSS: `--civ-scale` from `--map-zoom`.
- Consumers: Tile Info lost its civilian rows (offers, work list, disband) to `CivilianOrders`; the army marker shows the
  army in the pane; the top bar lost Advance Turn; the floating Next army button moved into the pane.
- Objection: the news and alerts are one click further away (Help tab). Mitigation: a badge on Help counts the alerts.
- Judgement calls: on a town the civilian figure keeps 32 px (scaling it hid the town's picture, FR-346); Sleep and No
  orders this turn are view state (the original keeps them per session too); the mission line shows in the pane.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| The fleet bug seen before the change: the panel printed "we are not at war with them" and "Choose a different coast." under its buttons | scratch e2e on main b28b301 (not committed) | the two lines in the panel's text; now `tests/ui/hudUnitActions.test.tsx` FR-1306 checks every mission to every coast |
| Unit tests pass (the 111 that expected the old pane rewritten; 12 new review-round tests) | `npm test` | "Test Files 343 passed (343) / Tests 6218 passed (6218)" |
| Types and lint clean | `npx tsc --noEmit && npm run lint` | no output, no warnings |
| Production build | `npm run build` | exit 0, "○ (Static) prerendered as static content" |
| e2e smoke suite (about 50 specs moved to the Orders/Help pane, Details opens the Army and Fleet cards) | `npx playwright test -c pw.local.config.ts --workers=2` | "264 passed (9.5m)" |
| Wall-clock limits | `npm run test:perf` | "Test Files 5 passed (5)" |

Review (Sonnet, one pass): 4 selection bugs (a news line under a selected squadron or army; Escape with an army shown
but none picked; a civilian picked kept the army selection; End Turn threw Help back to Orders), 1 leftover debug log,
gaps (FR-1303 untested, F6/F7 ignored Sleep, sleeping keys never cleared, rows not marked changed), dead code
(`MapSquadronPanel`, old CSS) and duplication (`squadronSituation`). All fixed in one round; the badge leaving out the
idle-civilians line is kept on purpose (it shows at every turn start) and written into FR-1309. Left as nits: Fleet
operations' buttons keep native `disabled` (reason in the tooltip), the tab list has no Home/End keys.
