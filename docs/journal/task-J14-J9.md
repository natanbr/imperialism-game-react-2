Resuming-here summary (for the orchestrator):
- **Transport rows: stock / use / haul, urgency colours, need line; depot on the port tile** on `wt-j14` (2026-12-11, roadmap J14, J9; FR-1110 to FR-1112, FR-1137 to FR-1139, FR-1201 to FR-1204; OC-14, OC-15 marks): each Transport row shows "stock / use / haul" from the engine query `engine/industry/transportNeeds.ts` (recipe inputs at the standing orders capped by capacity, the workers' meal, less what the capital's mills make), red when the stock will not cover use above haul, yellow when it does, and a thin need line under the slider. Under rules revision "j9" an open port starts the rail search only with a depot on its tile (province maps; Two islands and old saves unchanged).
- Not done: shared cotton+wool and fish+livestock sliders (OC-15, would need a pair cap in the allocation model; T-049), capital ring rising with technology (OC-13, not confirmed live). [Entry](journal/task-J14-J9.md)

# Task J14 + J9: Transport rows, depot on the port tile

Size: M (two features inside the transport system: a read-only query with its UI, and one connectivity rule behind a rules revision).

## Plan-lite

- **Change.** (J14) A pure engine query `transportNeeds(state, nationId, shipments)` gives per commodity stock, use per turn, haul per turn and an urgency (`short` red, `drawing` yellow); `TransportAllocationModal` shows "stock / use / haul", colours the row and draws a need line under the slider. (J9) `transportConnectivitySystem`: an open port starts the search only with a depot on its tile, under rules revision "j9" on province maps; Tile Info's depot remedy says so.
- **Consumers.** The Transport dialog (one component, opened from the HUD, the City and the Capital); the connectivity phase, the freight forecast and the computer's planning (`economy.ts`) through the same system; Tile Info (`tileSiteText.ts`).
- **Tests.** FR-1137, FR-1138 → `tests/engine/transportNeeds.test.ts` (recipe use, meal, mixed split, in-house mills, the three urgencies at their edges). FR-1110 to FR-1112, FR-1139 → `tests/ui/transportRows.test.tsx` ("3 / 4 / 2", red, yellow, none, line width and colour). FR-1201, FR-1202, FR-1204 → `tests/engine/depotOnPort.test.ts`. FR-1203 → `tests/ui/tileOffers.test.tsx`.
- **Verify.** `npx vitest run tests/engine/transportNeeds.test.ts tests/ui/transportRows.test.tsx tests/engine/depotOnPort.test.ts`, then tsc, lint, full `npm test`.
- **Objection:** "use" counts orders capped by capacity, not by labour or stock, so a factory ordered beyond its labour shows a demand it will not take; the original does the same ("relative to maximum capacity"), and FR-1110 asks for use at the current orders.

## Decisions

- OC-15 shared sliders (cotton+wool, fish+livestock): not done. The allocation model (`transportShipments`, the `setTransportAllocations` Order, set/auto per key, the meal floor, the computer's `priorityPlan`) caps each commodity on its own; a shared slider needs a cap on a pair in the engine (or a UI split of one value into two caps that changes what a saved plan means). Left for a later task; not an AI-balance item, so no BACKLOG row (T-049 unused). The demand marks of OC-15 are covered by J14's need line.
- "Use" counts the recipe inputs and the meal, not the Armoury's horses or freight cars' lumber and steel (paid when ordered).
- A port with an open route stays connected without a depot (it collects around itself, "normally always connected", rules 04 §1); only its role as a start of the rail search needs the depot. An open port off the rail graph (an edited state, `townInspection.test.tsx` FR-623) stays unconnected as before.
- The computer builds no port (`scriptedPlayer.ts`) and no start world has one, so FR-1201 changes no computer network and no sim floor; the full suite's sim and difficulty rows passed unchanged.
- The narrow-screen row (FR-607, 390 px): the figures take a second line under the slider; the row grid moved from an inline style to `City.module.css`.
- e2e: Turbopack cannot find Next.js through the worktree's `node_modules` symlink, so specs ran against `npx next dev` (webpack) with `PW_REUSE_SERVER=1` and the memory recipe's browser paths (untracked `pw.local.config.ts`, excluded).
- OC-13 capital ring rising with technology: skipped (not confirmed live, as asked).
- Two islands keeps the old port rule: its turns record the "m18d" marker, so a live turn under the new rule would replay under the old one. Same precedent as `refinesOil` and the medals rule.

## Red tests

- `npx vitest run tests/engine/depotOnPort.test.ts tests/engine/transportNeeds.test.ts`: `Tests 3 failed | 5 passed (8)`; FR-1201 `expected { depot: true, port: true, …(1) } to deeply equal { depot: false, port: true, …(1) }`, FR-1202 `expected 'ports' to be 'j9'` and `expected true to be false`; `Cannot find module '@/engine/industry/transportNeeds'`. (The FR-1204 start-world counts and the Two islands case passed before the change, as they lock what stays.)
- `npx vitest run tests/ui/transportRows.test.tsx`: `Tests 6 failed (6)`: `Unable to find an element by: [data-testid="transport-flow"]`, `expected null to be 'drawing'`, `expected null to be 'short'`, `Unable to find an element by: [data-testid="need-line"]`.
- FR-1203 with `tileSiteText.ts` stashed: `Tests 1 failed | 45 skipped (46)`, `expected [ Array(1) ] to deeply equal [ Array(1) ]`.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1137, FR-1138, FR-1110 to FR-1112, FR-1139, FR-1201, FR-1202, FR-1204 | `npx vitest run tests/engine/transportNeeds.test.ts tests/ui/transportRows.test.tsx tests/engine/depotOnPort.test.ts` | `Test Files 3 passed (3)`, `Tests 21 passed (21)` |
| FR-1203 and the transport and connectivity files touched | `npx vitest run tests/ui/tileOffers.test.tsx tests/ui/transportPopup.test.tsx tests/ui/feedWorkersFirst.test.tsx tests/ui/townInspection.test.tsx tests/engine/systems/transportConnectivitySystem.test.ts tests/engine/riverTransport.test.ts tests/engine/portBlockade.test.ts` | `Test Files 7 passed (7)`, `Tests 136 passed (136)` |
| Pins re-recorded (marker only) | `npx vitest run tests/store/randomMapReplay.test.ts tests/store/historicalSaveSize.test.ts tests/store/developerSave.test.ts tests/store/townReplay.test.ts tests/engine/standingOffers.test.ts tests/engine/oilRefinery.test.ts tests/engine/merchantInterception.test.ts` | `Test Files 7 passed (7)`, `Tests 69 passed (69)` |
| Types | `npx tsc --noEmit` | no output (exit 0) |
| Lint | `npm run lint` | no problems |
| Full suite | `npm test` | `Test Files 1 failed \| 304 passed (305)`, `Tests 1 failed \| 5846 passed (5847)`: `cityView.test.tsx` FR-960 reads the first `@media (max-width: 480px)` of `City.module.css`, which was the new Transport rule; moved to the file's end |
| The fix | `npx vitest run tests/ui/cityView.test.tsx` | `Tests 30 passed (30)` |
| e2e of the screens changed | `npx playwright test -c pw.local.config.ts e2e/m4-3.spec.ts e2e/g11-transport-office.spec.ts e2e/m11-lists.spec.ts e2e/g1-city-popups.spec.ts e2e/g8-city-map.spec.ts e2e/m6-dialogs.spec.ts e2e/m5-hud-scroll.spec.ts e2e/m18h-towns.spec.ts e2e/m11-art.spec.ts e2e/m18-capital.spec.ts e2e/m18d-terrain.spec.ts e2e/m18f-credit.spec.ts --trace off --workers=1` | `48 passed (3.0m)` (first run: m18f-credit 390x844 overflowed `City_transportBody`; fixed by the phone row) |

## Pins re-recorded (old -> new)

- `tests/store/randomMapReplay.test.ts` NR-038 seed 7 T10: `5a6a3788…37069` -> `9859e94b…cc6d59a`; T11: `2916fbed…14b20` -> `eb7df0a0…798768c`. Substituting "ports" recovers each old digest exactly (asserted), so only the marker changed.
- `tests/store/historicalSaveSize.test.ts`: T11 111984 -> 111981, T40 207673 -> 207670, Large T40 254453 -> 254450, after T40 255143 -> 255140 (the "j9" marker is 3 characters shorter than "ports").
- Settlement marker `'ports'` -> `'j9'`: `developerSave.test.ts` (4), `townReplay.test.ts` (2), `standingOffers.test.ts`, `oilRefinery.test.ts` (2), `merchantInterception.test.ts` (2), `portBlockade.test.ts` FR-830.
- Transport row readings in `transportPopup.test.tsx` and `feedWorkersFirst.test.tsx` read the row without the new figures column (a local `text` that drops `transport-flow`); the figures are asserted in `transportRows.test.tsx`.
