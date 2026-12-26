# Test plan

Updated 2026-12-25. `docs/verify-and-tune.md` stays the list of defaults to confirm; this file says how "done" is proven.

**Rule: a task on the map, a window or an order is done when its check below passes on New game's default world, with a screenshot beside the original's.** Passing unit tests alone is not enough.

## 1. What runs when

| Layer | Command | When | State on 2026-12-25 |
|---|---|---|---|
| Lint and types | `npm run lint`, `npx tsc --noEmit` | each pull request | not run by itself: the repository has no automatic checks (S4) |
| Unit tests | `npx vitest run --exclude "tests/engine/sim/**"` | each pull request | Windows: 5,891 of 6,035; the rest needs S4's rename |
| Long simulations | `npx vitest run tests/engine/sim` | rules and computer changes, nightly | over 9 minutes together with the unit tests |
| Browser tests | `npx playwright test --trace off` | each pull request | 78 files, 3 of them on the Original world (S2) |
| Measurements and pictures | to be built (S1) | each pull request that touches the screen | none exist |

## 2. Phase 1 exit: measured checks

At 1440 x 900, New game's defaults, seed 1815. Targets come from `docs/report/original-reference/README.md`; ranges marked * are my choice.

| # | Check | Target | Now |
|---|---|---|---|
| E1 | Tile size in the opening view | about 64 px (60 or more*), our capital in view | 63 px, capital in view (PR 177) |
| E2 | Worker height / tile height | 0.55 to 0.70* at every zoom from the opening view inward | 0.68 at 150% (opening) and 200% (PR 177) |
| E3 | Worker click area in the opening view | 24 x 24 px or more* | 36 x 36 px (PR 177) |
| E4 | River with banks / tile | 0.10 to 0.18* | about 0.17 |
| E5 | Land without a resource | the original's share, to be counted (section 4) | 16% hold none; 38% look empty with the dry plains (PR 178) |
| E6 | Resources each Great Power can reach by land or sea | every one the rules use | all but gems at home; gems in minor nations (PR 178) |
| E7 | Countries whose outline fits a rectangle | none | none on the default world (PR 178) or on Standard and Large (PR 182) |
| E8 | Side panel / window width | 0.15 to 0.20* | 0.17 |
| E9 | Clicks from one main screen to another | 1 | 1 (PR 181) |
| E10 | Keys pressed with a window open that end the turn | none | none: City, Transport, Trade and Diplomacy tried (PR 181) |
| E11 | After an order, and after End Turn | the next waiting unit is selected | nothing selected; the panel lists who waits |
| E12 | Level marks on the map with nothing selected | none | none (PR 181) |

## 3. Phase 1 exit: play-through on the default world

One browser test (S2), and once by hand before phase 2 starts:

1. First visit: start menu, New game, opening view on our capital.
2. Farmer: pick a listed site, order, next unit selected.
3. Engineer: three tiles of track, then a depot; the depot connects.
4. Transport: move a slider, marks change.
5. City: lumber, fabric, furniture; stock and labour change.
6. Trade: one offer, one bid; after End Turn answer an Offer Sheet, then the Deal Book opens.
7. Diplomacy: a consulate ordered from the map and one from the country list.
8. Save, reload, Continue: every order is still there.
9. End Turn to turn 41: the Council meets, final scores open, no page error.

Phase 2 starts when sections 2 and 3 pass, D5.4, D7.2 and D8.3 are settled, and you have played a game and agree.

## 4. Live checks in the original (Normal level; pick it by hand, Introductory is preselected)

1. Offer Sheet: order of sheets, what happens to holds and cash after Accept and Reject.
2. After End Turn and after an order: is the next civilian selected?
3. Normal's start: cash, holds, civilians, warehouse, militia (OC-09, OC-44).
4. Does the capital's ring rise with technology (OC-13)?
5. Screen buttons: can you go from Trade straight to Diplomacy?
6. Count the tiles without a resource in three Great Powers (E5).
7. Interest rate and credit limit on turn 1 (OC-21).

## 5. Phase 2 checks

To be written with each phase 2 task: phone at 390 x 844 on a real device (F2), battles (E1, E2), and the computer's targets, 20 / 12 / 5 wins of 24 for the peaceful test player on Easy / Normal / Hard.
