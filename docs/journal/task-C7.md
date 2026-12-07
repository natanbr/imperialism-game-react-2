# Task C7: 'Feed workers first' in the Transport dialog (2026-12-07, branch `wt-c7`)

Size: M (one system: the human's freight Order, its dialog and the floor it sends).

Owner decision Q-13, taken with its suggested option "Add 'Feed workers first'". Requirements FR-910 to FR-913
(`docs/requirements.md`, section "'Feed workers first' in the Transport dialog"); FR-389 records the exception.

## Plan-lite

- Change: a "Feed workers first" tick box in the Transport dialog. Ticking sends the plan in force with `mealFloor` =
  `workersMealFloor` (new engine query in `engine/ai/economy.ts`, exported from `@/engine`: the meal slots that the
  warehouse and the cans leave to this turn's freight, measured by the computer's own `uncoveredMeal`); while ticked,
  every slider and Auto Order carries the floor measured then; unticking sends the plan without it. The engine keeps a
  floor of 0 (`withMealFloor`), so the tick stays on while the stock covers the meal. A set row that ships above its
  set amount says "Ships 4: workers fed first"; a note under the tick gives the floor or the meal's need, and says when a
  floor from an earlier turn is out of date.
- Consumers: `useTransportAllocations` and `TransportAllocationModal` (the UI builds Orders only); the engine path is
  FR-652's (`withMealFloor`, `mealFloorOf`, `transportShipments`), unchanged apart from keeping 0.
- Test rows: FR-910 → the floor's value (4 for four workers and an empty warehouse, 1 with a Grain and two cans, 0 with
  a full warehouse) and the Order the tick sends; FR-911 → 0 kept, an Order without a floor clears it, the tick follows
  the floor held, a slider and Auto keep it, unticking drops it, an out-of-date floor is named; FR-912 → fed and
  starved workers with and without the tick through `resolveTurn` with a human Order (three and seven cars, a Cotton
  mill's set amount, food set to 0, cars enough, stock enough); FR-913 → `knownFreightPlan` equals what the logistics
  phase ships, and the rows read "Ships n: workers fed first".
- Verify: `npx vitest run tests/engine/feedWorkersFirst.test.ts tests/ui/feedWorkersFirst.test.tsx`, then the gate.
- Objection: the floor is a number measured when the Order is sent and held until the next freight Order, so on a later
  turn it can be out of date (more workers, a fuller warehouse). The computer re-sends its Order every turn; the human
  does not. The dialog names the difference ("The meal now needs 7: untick and tick again to update.") and any change
  in the dialog re-sends the fresh floor, but an unopened dialog keeps the old one. A floor the engine measures at the
  logistics phase would remove that, but it is a new engine rule (and a new rules revision), not this task's.

## Decisions

- The task said to apply the floor to "the dialog's unsent draft forecast". The dialog has no unsent draft: every
  slider, Auto and now the tick is an Order at once (FR-389, FR-390), and the forecast (`knownFreightPlan`) already
  applies the floor of the plan in force (`mealFloorOf`). So the forecast shows the floor as soon as the tick is sent;
  no draft parameter was added (it would have no caller). Tested: the forecast equals what the logistics phase ships
  under each ticked Order (FR-913).
- The human's floor is the meal's need, not the computer's "what the plan's food ships on the forecast": the computer's
  value only guards against a supply change, while a human who capped food (or set a mill first) needs the floor to
  change the forecast's shipment, as the Q-13 card says ("a set raw food may ship above its set amount").
- A floor of 0 is kept by the engine so the tick shows on in a turn where the stock covers the meal (a new game). No
  recorded Order carries 0 (`freightOrder` drops a 0 floor), so no replay changes.

## Red tests (before the implementation)

| Command | Result (quoted) |
|---|---|
| `npx vitest run tests/engine/feedWorkersFirst.test.ts` | `Tests 7 failed \| 2 passed (9)`: `TypeError: (0 , workersMealFloor) is not a function` (six), `expected undefined to deeply equal { 'nation-1': +0 }` (the 0 floor not kept). The two passing are the unticked cases (FR-389 as before) |
| `npx vitest run tests/ui/feedWorkersFirst.test.tsx` | `Tests 5 failed (5)`: `Unable to find an accessible element with the role "checkbox" and name "Feed workers first"`, `workersMealFloor is not a function`, `Unable to find an element by: [data-testid="feed-workers-first"]` |

One expectation was corrected after the first green run: in the dialog test, ticked Fruit ships 4, not 3, because
FR-652's end fill gives the car still free to the last Fruit (engine behaviour, unchanged).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-910 to FR-913 covered | `npx vitest run tests/ui/feedWorkersFirst.test.tsx tests/engine/feedWorkersFirst.test.ts` | `Tests 14 passed (14)` (9 engine, 5 dialog) |
| Neighbouring tests unchanged | `npx vitest run tests/ui/transportPopup.test.tsx tests/ui/townFreight.test.tsx tests/ui/uiWritesOnlyOrders.test.ts tests/engine/mealFloor.test.ts tests/engine/apply.test.ts tests/engine/validate.test.ts tests/ui/armouryDialog.test.tsx` | `Test Files 7 passed (7)`, `Tests 334 passed (334)` |
| Functional suite, no protected result moved | `npm test` | `Test Files 271 passed (271)`, `Tests 5395 passed (5395)`, exit 0 (FR-545 `m14Acceptance.test.ts (6 tests)` passed; no pin re-recorded) |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0 |

Not run in this task (orchestrator's checkpoint): `npm run build`, the Playwright suite, `npm run test:perf`.

Logs: `.gate/c7/` (untracked): `red-engine.log`, `red-ui.log`, `green-1.log`, `green-2.log`, `related.log`,
`npm-test.log`, `tsc.log`, `lint.log`.
