Resuming-here summary (for the orchestrator):
- **One Transport slider for cotton and wool, one for livestock and fish** on `wt-j19` (2026-12-11, roadmap J19, OC-15, FR-1248 to FR-1253): the plan takes pair keys `cotton+wool` and `livestock+fish`, a cap on both members together, the haul split by what is left of each (inferred); the dialog shows one row per pair with both pictures and J14's figures summed.
- No rules revision: a plan without a pair key ships exactly as before, so old saves replay unchanged (no pin moved) and the computer, which still sets each member, plans as before (every protected sim passes; planning by pairs is BACKLOG T-049). [Entry](journal/task-J19.md)

# Task J19: one slider per pair (cotton and wool, livestock and fish)

Size: M (one rule inside the transport allocation, with its dialog rows).

## Plan-lite

- **Change.** `transportShipments` (`engine/systems/logisticsSystem.ts`) accepts pair keys (`engine/systems/transportPairs.ts`): a pair key ships at most its amount of both members at its place in plan order, split by `splitPairHaul`; neither member is then automatic; `livestock+fish` is raw food for the meal floor. `transportNeeds` adds a row per pair (sums). The dialog (`TransportAllocationModal`, `useTransportAllocations`, `transportRowKeys`) shows one row per pair and sends the pair key.
- **Consumers.** The logistics phase and both forecasts (`projectedFreightPlan`, `knownFreightPlan`) through `transportShipments`; the Transport dialog (HUD, City, Capital). The computer's planning calls `transportShipments` with member keys only.
- **Tests.** FR-1248, FR-1249, FR-1250, FR-1252, FR-1253 -> `tests/engine/transportPairs.test.ts` (pair cap, place in plan order, automatics, forecast, split, old plans, the computer's Orders, summed figures, meal floor). FR-1251, FR-1252 -> `tests/ui/transportPairs.test.tsx` (rows, names, pictures, slider max, the Order, legacy member keys, fed first, summed figures).
- **Verify.** `npx vitest run tests/engine/transportPairs.test.ts tests/ui/transportPairs.test.tsx`, the transport UI files, the protected sims, tsc, lint, full `npm test`, the Transport e2e specs.
- **Objection:** the computer keeps per-member caps, finer than the person's one slider; making it plan by pairs could move the protected rows, so it waits (T-049).

## Decisions

- **Split [?] inferred.** Rules 04 §4 says only that wool and cotton share one slider (interchangeable in the textile mill); the live pass showed livestock and fish sharing another (interchangeable in the meal). Both members serve the same need, so "by need" cannot choose between them; the split follows the network: in proportion to what is left to ship of each, largest remainder, a tie to the first member (cotton, livestock). One member collected takes the whole haul.
- **No rules revision (the brief asked for "j19").** A revision gates a rule that changes what an existing Order does. Here every existing Order (human, computer, recorded) holds member keys only, and a plan without a pair key ships exactly as before (FR-1250 test; `mealFloor`, `townFreight`, `freightForecast` and every logistics test unchanged), so old saves replay unchanged without one. With a revision, Two islands (which always settles as "m18d") would have lost the shared slider, and every marker pin would have moved for nothing. Measured: `randomMapReplay` and `historicalSaveSize` pass unchanged.
- **The computer.** Its freight Orders keep member keys (FR-1250 test over 4 turns of the continent: keys seen, none a pair), so its shipments are exactly as before and the protected sims did not move. Planning by pairs is T-049 in `docs/ai-tuning/BACKLOG.md`.
- **A plan saved with member keys** (a person's from before J19) reads as the pair row set at their sum; moving the slider puts the pair key at the first member key's place and drops the other; Auto drops all three.
- **Meal floor.** `livestock+fish` counts as raw food: a set food pair does not bring the top-up forward, and under a floor its members may ship above its amount, as a set raw food may (FR-913's "Ships N: workers fed first" on the pair row).
- **Row look.** The pair's two pictures overlap by half (18 px) and its name wraps ("Cotton and / Wool" in the three-column layout at 1280 px); screenshot `m4-3-transport.png` checked by eye.
- e2e ran against `npx next dev` (webpack) on port 3191 with an untracked `pw.local.config.ts` (excluded) and the memory recipe's Chromium.

## Red tests

- `npx vitest run tests/engine/transportPairs.test.ts` before the engine change: `Tests  6 failed | 7 passed (13)`; e.g. `expected { cotton: 4, wool: 4, timber: 3 } to deeply equal { cotton: 2, wool: 1, timber: 3 }`, `expected undefined to deeply equal { stock: 3, use: 16, haul: 3, …(1) }`, `expected { grain: 1, livestock: 2, cotton: 2 } to deeply equal { livestock: 2, fish: 1, cotton: 2 }`. (The passing 7 lock what stays: the split helper's own rows, old plans, the computer's Orders, automatics.)
- `npx vitest run tests/ui/transportPairs.test.tsx` with the dialog files stashed: `Tests 6 failed (6)`; `expected [ 'grain', 'livestock', 'fruit', …(1) ] to deeply equal [ 'grain', 'livestock+fish', 'fruit' ]`, `Unable to find an accessible element with the role "slider" and name "Cotton and Wool"`.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1248 to FR-1253 | `npx vitest run tests/engine/transportPairs.test.ts tests/ui/transportPairs.test.tsx` | `Tests  13 passed (13)` and `Tests  6 passed (6)` |
| Transport dialog files re-recorded | `npx vitest run tests/ui/transportPopup.test.tsx tests/ui/feedWorkersFirst.test.tsx tests/ui/transportRows.test.tsx` | `Tests  33 passed (33)`, `5 passed (5)`, `6 passed (6)` |
| Engine transport files unchanged | `npx vitest run ... tests/engine/transportNeeds.test.ts tests/engine/mealFloor.test.ts tests/engine/freightForecast.test.ts tests/engine/townFreight.test.ts tests/engine/townFreightPlanning.test.ts tests/engine/systems` | all engine files passed (only the 3 UI files above failed before re-recording) |
| Other dialog users | `npx vitest run tests/ui/capitalSections.test.tsx tests/ui/cityPopups.test.tsx tests/ui/dialogs.test.tsx tests/ui/freeWorkerText.test.tsx tests/ui/listArt.test.tsx tests/ui/topBar.test.tsx tests/ui/townFreight.test.tsx tests/ui/townInspection.test.tsx tests/ui/cityView.test.tsx` | `Test Files  9 passed (9)`, `Tests  187 passed (187)` |
| Protected: difficulty levels, M13, M14; replay pins | `npx vitest run tests/engine/sim/difficultyLevels.test.ts tests/engine/sim/m13Acceptance.test.ts tests/engine/sim/m14Acceptance.test.ts tests/store/randomMapReplay.test.ts tests/store/historicalSaveSize.test.ts` | `Test Files  5 passed (5)`, `Tests  88 passed (88)` |
| Protected: FR-597, FR-125, FR-247 | `npx vitest run tests/engine/sim/randomMaps.test.ts tests/engine/scriptedScore.test.ts tests/engine/scriptedWar.test.ts tests/engine/continentScore.test.ts tests/engine/v2Trade40.test.ts tests/engine/scriptedTrade.test.ts tests/engine/livingMinors.test.ts` | `Test Files  7 passed (7)`, `Tests  267 passed (267)` |
| e2e of the Transport dialog | `npx playwright test -c pw.local.config.ts e2e/m4-3.spec.ts e2e/m18d-terrain.spec.ts e2e/g11-transport-office.spec.ts e2e/m11-lists.spec.ts --trace off --workers=1` | `13 passed (1.0m)` |
| e2e of the other screens opening it | same, `e2e/m4-3.spec.ts e2e/g1-city-popups.spec.ts e2e/g8-city-map.spec.ts e2e/m11-art.spec.ts e2e/m18-capital.spec.ts e2e/m18f-credit.spec.ts e2e/m18h-towns.spec.ts e2e/m5-hud-scroll.spec.ts e2e/m6-dialogs.spec.ts` | `37 passed (3.9m)` (before the name-wrap CSS; after it m4-3 `2 passed (24.6s)` and `e2e/m18f-credit.spec.ts e2e/g1-city-popups.spec.ts e2e/m18d-terrain.spec.ts` (390 px rows included) `11 passed (47.5s)`) |
| Types, lint | `npx tsc --noEmit`, `npm run lint` | no output (exit 0), no problems |
| Full suite | `npm test` | `Test Files  336 passed (336)`, `Tests  6143 passed (6143)` |

## Pins re-recorded (old -> new)

No engine pin, digest, save size or sim floor moved. Re-recorded readings of the dialog (the rows are now per pair):

- `tests/ui/transportPopup.test.tsx`: START_KEYS 8 rows -> 7 (`livestock+fish` at Livestock's place, `cotton+wool` at Cotton's); "Fish Auto: 1" -> "Livestock and Fish Auto: 1" (3); "Cotton Auto: 2" -> "Cotton and Wool Auto: 2" (2); the saved Wool cap reads "Cotton and Wool 2 / 2 Auto", its Auto button "Auto Cotton and Wool"; the Remaining-0 slider sends `{ 'cotton+wool': 2 }`; the row reader names rows by pair and compares the delivery summed by row; FR-133 checks both pictures of a pair; FR-135 lists `transportRowKeys`.
- `tests/ui/feedWorkersFirst.test.tsx`: the Cotton slider -> Cotton and Wool, its Order key `cotton: 1` -> `'cotton+wool': 1`; "Livestock 0 / 0 Auto" -> "Livestock and Fish 0 / 1 Auto Ships 1: workers fed first" (the end fill's Fish, which the old Fish row also shipped).
- `tests/ui/transportRows.test.tsx`: row `cotton` -> `cotton+wool` (no wool, so the same figures).
- `e2e/m4-3.spec.ts`: 11 sliders -> 9 (`transport-livestock+fish`, `transport-cotton+wool`); `e2e/m18d-terrain.spec.ts`: the Fish slider -> "Livestock and Fish", same maximum (the capital collects no Livestock).
