Resuming-here summary (for the orchestrator):
- **Smaller gaps against the original** on `wt-j12` (2026-12-11, roadmap J12, FR-1114, OC-32 to OC-34, OC-41, OC-42; FR-1213 to FR-1221): a selected civilian's Tile Info lists the tiles it can work across our land ("Can work: Grain 3, Cotton 1, Fruit 2"; the Prospector's "Search in"); a click centres the map on the next one, cycling. F5 / F6 / F7 select the next civilian / army / squadron, 4 opens Diplomacy. Coming inventions read "From Spring 1816 (turn 5)". The Army screen sends N of a category with − / +. The City HUD's orders buttons say "(no new orders yet)" or "(orders given this turn)"; a working civilian shows "Time to completion".
- Not built (FR-1221): OC-27 and OC-22's rivals (J15 covers them), OC-22 holds, OC-26, OC-33 "Purchased in", city food "Transporting", the help menu; rules OC-23, OC-25 (T-061) and OC-24, OC-35 (T-062) logged, not built. [Entry](journal/task-J12.md)

# Task J12: smaller gaps found against the original

Size: M (several small view features, one engine query; no rule change, no rules revision, no pin moved).

## Plan-lite

- **Change.** `engine/orders/workSites.ts` (the tiles a civilian can work, by the engine's own move-and-start check) and `CivilianWorkList` in Tile Info; `nextCivilian.ts` + `selectNextCivilian` and `selectNextOfKind` for F5 / F6 / F7, 4 for Diplomacy in `useKeyboardShortcuts`; the technology dialog's Coming date; `categoryCounts` / `stepCategory` and a "Send by category" group on the Army screen; `city/orderStatus.ts` for the City HUD's tooltips; `completionText` in Tile Info.
- **Consumers.** Tile Info (map HUD), page.tsx's keys, the technology dialog, the Army screen, the City HUD. Every new piece reads state or builds the same Orders as before; no system changes.
- **Tests.** FR-1213 -> `tests/engine/workSites.test.ts`; FR-1114, FR-1214 -> `tests/ui/civilianWorkList.test.tsx`; FR-1215, FR-1216 -> `tests/ui/unitKeys.test.tsx`; FR-1217 -> `tests/ui/technologyDialog.test.tsx`; FR-1218 -> `tests/ui/armyCategoryCounts.test.tsx`; FR-1219, FR-1220 -> `tests/ui/orderFeedback.test.tsx`.
- **Verify.** Those files, tsc, lint, full `npm test`, e2e m8-armies, g8-city-map, m16-ship-unlock, m12-map, m12-qa.
- **Objection:** "can work" counts a tile the engine refuses only for want of money (money changes within the turn; the job offer says why), and leaves out a tile whose next level needs an invention we lack. The original's exact rule for its counts is not documented; the screenshot (original/05) matches tiles with work to do.

## Decisions

- **Work list.** Engine query, not view code: each tile is judged by `validateOrder` on the same move-and-start order a map click sends, so the list never offers a tile a click refuses (except for money). Our land plus held tiles abroad (FR-634). The Engineer and the Developer get no list (their work is not "a resource"). The click only moves the camera and names the tile; the civilian stays selected so the next map click sends it, which is how Tile Info already works.
- **Keys.** F5 selects (cycles) civilians rather than opening the original's "Civilian Units" book: the gap row (OC-32) asks for selection and "next civilian"; the book is a separate screen. F5 / F6 / F7 / 4 are ignored with Ctrl, Alt or Meta, so Ctrl+F5 still reloads. No "Next civilian" button: the map's bottom-left already holds Next unit and City, and a third button there moves FR-726's layout.
- **Technology date.** "From Spring 1816 (turn 5)" keeps the turn so FR-526's test and the e2e still find it.
- **Army counts.** One line per category of the tickable (active, available) regiments; the arrows move the same ticks as the boxes (the store's `armySelection`), so March and Attack take them unchanged.
- **Order status.** The store's `ordersThisTurn` (cleared at End Turn) decides; the tooltip changes, the accessible name does not (FR-1050's tests and e2e use the names).

## Skipped (reasons; FR-1221)

| Item | Reason |
|---|---|
| OC-27 Deal Book after trade | J15's Market book opens after a trading turn and its "Deal Book" button leads on (FR-1183); auto-opening was declined there (a second dialog every trading turn). Not duplicated. |
| OC-22 rivals | J15's Market book lists offering and bidding nations (FR-1184). |
| OC-22 holds | The original's "Remaining Merchant Marine" needs each bidder's holds recorded in the `trade-round` event (state after settlement cannot give them) and the turn-log digests re-recorded: more than small. |
| OC-26 Fuel/Oil rows by era | Rules 06 §7.1 marks the Fuel row [?] (icon unclear); FR-186's row list (BOARD_ORDER) is asserted by about 8 Board tests and settles trade in that order; a display-only reorder would split display and settlement order. |
| OC-33 "Purchased in" | Needs the purchase turn in each nation's state: every settled-state pin moves. The year part is built (FR-1217). |
| OC-42 food "Transporting N" | Needs a per-food transport forecast in the City HUD; not small. HUD status and time to completion are built. |
| OC-25, OC-23 | Rule changes: OC-25's one-can recipe needs half a fruit (owner choice), OC-23 is a [?] reading; both move protected pins. Logged T-061, not built, not measured. |
| OC-24, OC-35 | Rule / world changes that move every economy and world pin. Logged T-062, not built, not measured. |
| OC-36, OC-37 | Skipped by the task. |
| One help menu | A new top-bar entry changes FR-466's fixed button list and FR-531's strip layout rows; most entries exist as their own buttons (Deal Book, Stats, How to play under About, the News panel). |

## Red tests

- `npx vitest run tests/engine/workSites.test.ts` with the module moved aside: `Error: Cannot find module '@/engine/orders/workSites'`, `Tests no tests`.
- `npx vitest run tests/ui/civilianWorkList.test.tsx` before the component: 3 failed, `Unable to find an accessible element with the role "list" and name "Farmer can work"`, `... role "button" and name "Grain 3"`, `... name "Prospector can search"`.
- `npx vitest run tests/ui/unitKeys.test.tsx`: `Failed to resolve import "@/components/nextCivilian"`, `Tests no tests`.
- `npx vitest run tests/ui/technologyDialog.test.tsx`: `Tests 1 failed | 4 passed (5)`, `expected 'Spinning JennyNeeds Feed Grasses, Cot…' to contain 'From Spring 1816 (turn 5)'`.
- `npx vitest run tests/ui/armyCategoryCounts.test.tsx`: 2 failed, `(0 , categoryCounts) is not a function`, `Unable to find an accessible element with the role "group" and name "Send by category"`.
- `npx vitest run tests/ui/orderFeedback.test.tsx`: `Failed to resolve import "@/components/city/orderStatus"`, `Tests no tests`.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1213 | `npx vitest run tests/engine/workSites.test.ts` | `Tests 5 passed (5)` |
| FR-1114, FR-1214 | `npx vitest run tests/ui/civilianWorkList.test.tsx` | `Tests 3 passed (3)` |
| FR-1215, FR-1216 (and FR-1092 unchanged) | `npx vitest run tests/ui/unitKeys.test.tsx tests/ui/nextUnit.test.tsx` | `Tests 7 passed (7)` |
| FR-1217 | `npx vitest run tests/ui/technologyDialog.test.tsx` | `Tests 5 passed (5)` |
| FR-1218 (and the Army screen's tests) | `npx vitest run tests/ui/armyCategoryCounts.test.tsx tests/ui/armyDialog.test.tsx` | `Tests 40 passed (40)` |
| FR-1219, FR-1220 | `npx vitest run tests/ui/orderFeedback.test.tsx` | `Tests 3 passed (3)` |
| Tile Info and City HUD tests unchanged | `npx vitest run tests/ui/cityView.test.tsx tests/ui/cityMapG8.test.tsx tests/ui/stacking.test.tsx tests/ui/portLighthouse.test.tsx tests/ui/scoutingReport.test.tsx tests/ui/dialogs.test.tsx tests/ui/listArt.test.tsx` | `Test Files 7 passed (7)`, `Tests 148 passed (148)` |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Lint | `npm run lint` | exit 0 |
| Whole suite (no pin moved) | `npm test` | `Test Files 328 passed (328)`, `Tests 6040 passed (6040)` |
| e2e, changed screens | `npx playwright test e2e/m8-armies.spec.ts e2e/g8-city-map.spec.ts e2e/m16-ship-unlock.spec.ts --trace off --workers=1` (webpack dev server on 3412, untracked local config with chromium at /opt/pw-browsers) | `9 passed (44.9s)` |
| e2e, Tile Info | `npx playwright test e2e/m12-map.spec.ts e2e/m12-qa.spec.ts --trace off --workers=1` (same) | `27 passed (1.8m)` |

Pins re-recorded: none. Rules revision: none added.
