# Test plan

Updated 2026-12-26. `docs/verify-and-tune.md` stays the list of defaults to confirm; this file says how "done" is proven.

**Rule: a task on the map, a window or an order is done when its check below passes on New game's default world, with a screenshot beside the original's.** Passing unit tests alone is not enough.

## 1. What runs when

GitHub runs every row but the last on each pull request and on `main` (`.github/workflows/checks.yml`), in about 7 minutes. Merge only when all are green.

| Layer | Command | Where |
|---|---|---|
| Lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | Linux |
| Unit tests | `npx vitest run --exclude "tests/engine/sim/**"` | Linux and Windows |
| Long simulations | `npx vitest run tests/engine/sim` | Linux |
| Browser tests | `npx playwright test --trace off` | Linux, in 4 parts |
| Measurements | `npx playwright test e2e/ergonomics.spec.ts` | with the browser tests |
| Pictures | `npx playwright test e2e/pictures.spec.ts` | with the browser tests |
| Speed limits | `npm run test:perf`, alone | on the developer's machine: a shared one is too uneven |

A change that is meant to look different fails the pictures test. Run it with `UPDATE_PICTURES=1`, look at the new files in `e2e/pictures/`, and commit them with the change. Use the browser Playwright starts by itself (the headless shell); full Chromium wraps some lines elsewhere.

## 2. Phase 1 exit: measured checks

At 1440 x 900, New game's defaults, seed 1815. Targets come from `docs/report/original-reference/README.md`; ranges marked * are my choice. `e2e/ergonomics.spec.ts` measures every row but E5, E6, E7 and E11.

| # | Check | Target | Now |
|---|---|---|---|
| E1 | Tile size in the opening view | about 64 px (60 or more*), our capital in view | 63 px, capital in view (PR 177) |
| E2 | Worker height / tile height | 0.55 to 0.70* at every zoom from the opening view inward | 0.68 at 150% (opening) and 200% (PR 177) |
| E3 | Worker click area in the opening view | 24 x 24 px or more* | 36 x 36 px (PR 177) |
| E4 | River with banks / tile | 0.10 to 0.18* | 0.13 to 0.14, all 30 rivers |
| E5 | Land without a resource | the original's share, to be counted (section 4) | 16% hold none; 38% look empty with the dry plains (PR 178) |
| E6 | Resources each Great Power can reach by land or sea | every one the rules use | all but gems at home; gems in minor nations (PR 178) |
| E7 | Countries whose outline fits a rectangle | none | none on the default world (PR 178) or on Standard and Large (PR 182) |
| E8 | Side panel / window width | 0.15 to 0.20* | 0.17 |
| E9 | Clicks from one main screen to another | 1 | 1, all 12 ways (PR 181) |
| E10 | Keys pressed with a window open that end the turn | none | none; "n" under the open Game or Help menu fixed with the check (FR-1544) |
| E11 | After an order, and after End Turn | the next waiting unit is selected | the next waiting civilian (FR-1414); armies and ships by Next unit |
| E12 | Level marks on the map with nothing selected | none | none (PR 181) |
| E13 | Clicks of the common orders, from the map | no more than now | farmer to work 2, lumber 3, a bid 2, a consulate 4, End Turn 1 |

## 3. Phase 1 exit: play-through on the default world

`e2e/default-world.spec.ts` plays all of it but "next unit selected" (E11); once by hand before phase 2 starts:

1. First visit: start menu, New game, opening view on our capital.
2. Farmer: pick a listed site, order, next unit selected.
3. Engineer: three tiles of track, then a depot; the depot connects.
4. Transport: move a slider, marks change.
5. City: lumber, fabric, furniture; stock and labour change.
6. Trade: one offer, one bid; after End Turn answer an Offer Sheet, then the Deal Book opens.
7. Diplomacy: a consulate ordered from the map and one from the country list.
8. Save, reload, Continue: every order is still there.
9. End Turn to turn 41: the Council meets, final scores open, no page error.

Phase 2 starts when sections 2 and 3 pass, the live checks of section 4 are done, and you have played a game and agree.

## 4. Live checks in the original (Normal level; pick it by hand, Introductory is preselected)

1. Offer Sheet: order of sheets, what happens to holds and cash after Accept and Reject.
2. After End Turn and after an order: is the next civilian selected?
3. Normal's start: cash, holds, civilians, warehouse, militia (OC-09, OC-44).
4. Does the land around the capital rise with technology (OC-13)? The rule is built and waits, off, for this answer (T-077).
5. Screen buttons: can you go from Trade straight to Diplomacy?
6. Count the tiles without a resource in three Great Powers (E5).
7. Interest rate and credit limit on turn 1 (OC-21): the label says 12%; is that a turn or a year, and what is charged? Ours is 3% or 6% a turn.
8. How fast do relations rise per trade (OC-20, T-078)? Needs many turns; note it if the time allows.

## 5. Phase 2 checks

To be written with each phase 2 task: phone at 390 x 844 on a real device (F2), battles (E1, E2), and the computer's targets, 20 / 12 / 5 wins of 24 for the peaceful test player on Easy / Normal / Hard.
