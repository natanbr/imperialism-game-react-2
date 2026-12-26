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
| E3 | Worker click area in the opening view | 24 x 24 px or more* | 43 x 53 px (measured 2026-12-26) |
| E4 | River with banks / tile | 0.10 to 0.18* | 0.13 to 0.14, all 30 rivers |
| E5 | Land without a resource | about a third (one view counted by eye, section 4) | 16% hold none; 38% look empty with the dry plains (PR 178) |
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

**State on 2026-12-26 (after PR 189):** the 12 browser tests of E1 to E4, E8 to E13 and this play-through pass on a local run; E5 to E7 are unchanged since PR 178 and 182. By hand on this version: the capital's site, three turns of debt and the sale. The farmer and next-unit steps by hand for PR 188; the rest of the play-through only by the browser test. Section 4 is done but for two questions, now a long game in phase 2 (S6). Left: your own game. City animations (G10) wait for animated art.

## 4. Live checks in the original (Normal, five turns, 2026-12-26)

Screenshots: `docs/report/original-comparison-2026-12-11/original/normal-2026-12-26/`. "File" is the number at the start of the name.

| # | Question | Answer | File |
|---|---|---|---|
| 1 | Offer Sheet: what Accept and Reject do | One sheet per seller. Accept takes the cash and the holds at once ($2,250 to $2,034, 4 holds to 2); the next sheet proposes no more than the free holds. Reject changes neither, and the ledger still lists the offer. The order of several goods was not seen: only timber was offered | 08-10 |
| 2 | Next civilian after an order and after End Turn | Yes, both, and the map moves to it. After the last civilian the army panel opens | 01-03, 07 |
| 3 | Normal's start (OC-09, OC-44) | $10,000; 4 holds; Prospector and Engineer; clothing 5, furniture 5, canned food 20, fabric 10, lumber 24, paper 8, steel 19, no raw materials on the Board; 3 Minutemen, 2 Regulars, 1 Artillery in the capital | 01, 03, 04 |
| 4 | Land around the capital rises with technology (OC-13) | **Half answered.** Grain and orchard next to the capitals stand at level 1 at the start, with Seed Drill already owned. A rise after a later invention was not seen: Steel Plows comes in 1831, about 60 turns in. The rule stays off (T-077; roadmap S6) | 01, 19 |
| 5 | Trade straight to Diplomacy | Yes: four icons in the top bar of every full screen | 04, 05 |
| 6 | Land without a resource (E5) | About a third, counted by eye on one view of Haxaco (about 14 of 44 land tiles, dry plains included, swamp not); the view of Devron looks alike, the north of my own country is emptier. An estimate, not three whole countries | 19, 20 |
| 7 | Interest and credit (OC-21) | Limit $200 on turn 1. The label is a yearly-looking rate and **half of it is charged each turn**, on the debt after upkeep, rounded up: 13% on $698 = $46, 14% on $844 = $60. The label rose one point each turn in debt (13, 14, 15). Ours since PR 189: the same; from a debt of $598 both games go to $744, $904 and then the sale | 06, 13, 15, 18 |
| 8 | Relations per trade (OC-20) | Every country starts on the 4th of 9 colours; two trades with Bruhr did not change its colour. The pace needs a long game (roadmap S6) | - |

Found on the way, not in the 46 gaps:

- On Normal **you choose your capital's site**; a window shows how many people the local food feeds (roadmap R4). In our game since PR 189.
- **The bank gives two warnings before it sells your goods.** A purchase may pass the credit limit; the first warning comes at once, the second a turn later, and on the third turn the bank sells: 5 furniture for $1,261, about $252 each, near 28% of the $916 seen the turn before. Ours since PR 189: the same warnings and share (roadmap R3). Files 12, 14, 16-18.
- Credit also pays for hiring (cash went from $1,334 to -$166). File 11.
- Bids stay on the Board from turn to turn.

## 5. Phase 2 checks

To be written with each phase 2 task: phone at 390 x 844 on a real device (F2), battles (E1, E2), and the computer's targets, 20 / 12 / 5 wins of 24 for the peaceful test player on Easy / Normal / Hard.
