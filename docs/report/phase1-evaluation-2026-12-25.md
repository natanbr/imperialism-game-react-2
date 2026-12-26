# Is phase 1 done? Evaluation of 2026-12-25

Phase 1 is everything except phone and small screens, army and battles, and computer players (those are phase 2).

## Result

Phase 1 is not 90% done. The 90% on the roadmap counted hours spent. It also counted rules that are built but switched off in new games.

| Measure | Result | What it tells you |
|---|---|---|
| Original rules and screens (the gaps found on 2026-12-11) | **34 of 46** closed in the game you play on 2026-12-26 (29 on 2026-12-25) | the rest is off, partial, missing or unchecked |
| The original's way of doing things (section 2) | **20 of 20** checks match on 2026-12-26 (7 on 2026-12-25) | mostly captures and the rules; three of them seen again in the live game (section 5) |
| Hours built against hours left, phase 1 only | about 87% on 2026-12-25 | an estimate; the weakest of the three |

The three largest causes:
1. **The world** (fixed the same day by PR 178). New game's default world was made of notched rectangles with shuffled tiles, and lacked wool, horses, oil, gold and gems.
2. **The flow of a turn** (fixed by PRs 179, 181 and 188). Windows had to be closed one by one and there were no Offer Sheets between turns. No unit was selected for you after End Turn.
3. **Tests did not look at what you look at.** Nothing measured worker size, river width or opening zoom, so tasks were marked done while you still saw the problem.

What is strong: the City and its building windows, the Transport screen, and the side panel's order. A whole game ran to its Council on turn 41 without a page error.

Correction: before PR 177 the worker was drawn at 0.44 of a tile. The 0.76 first written here measured the box around the picture, not the man. The two pictures below are from before PRs 177 and 178.

![Closest zoom](phase1-2026-12-25/closest-zoom.jpg)
![The whole world at the end of a game](phase1-2026-12-25/world-shape.jpg)

## 1. How this was checked

- Played on a 1440 x 900 screen: New game's defaults (Original world, Normal), seed 1815. Orders given: Farmer, Engineer track, transport, lumber, fabric and furniture, sale, consulates, End Turn. Agents were not used; one player did it all.
- One whole game with End Turn only, 41 turns. This checks for crashes, not balance.
- The original: screenshots of 2026-12-11 and `docs/rules/`. **It was not run on 2026-12-25**, so section 5 lists what is still open.
- Unit tests on Windows, without the long simulations: 5,891 of 6,035 passed. All 144 failures come from two pairs of file names that differ only in case; after a trial rename those files pass (roadmap S4). The simulations did not finish in the time given, and lint, types and browser tests were not run, because this change holds no game code.

## 2. The original's way of doing things: 20 checks

Source: C = a capture of the original, R = `docs/rules`, sizes from `original-reference/README.md`.

| # | Check | Original | Ours | Match | Task |
|---|---|---|---|---|---|
| 1 | Opening view | 64 px tiles, about 8 across (C) | 63 px tiles, on our capital, since PR 177 (was 21 px) | yes | O3 |
| 2 | Worker against tile | 0.6 tile high, always readable (C) | 0.68 tile high, 36 px button, since PR 177 | yes | N2 |
| 3 | Rivers | thin, irregular, earth banks (C) | the same since PR 174, slightly wider | yes | N1 |
| 4 | Country shapes | irregular, joined landmasses (C) | irregular, joined, since PR 178 (was notched rectangles) | yes | O1 |
| 5 | Terrain | ranges, forests, empty land between (C) | ranges, woods and open plains since PR 178 (was shuffled) | yes | O2 |
| 6 | Resources | all of them (R) | all of them since PR 178; gems in minor nations only | yes | O2 |
| 7 | Marks on developed land | the picture shows it (C) | the picture shows it, since PR 181 (was a white "L1") | yes | P1 |
| 8 | Side panel width | 19% (C) | 17% | yes | |
| 9 | Panel order | mini map on top, End Turn at the bottom (C) | the same | yes | |
| 10 | Transport, Industry, Trade, Diplomacy buttons in the panel | always there (C) | always there, since PR 181 | yes | N3 |
| 11 | Windows | full screens, back arrow (C) | full screens that switch directly, since PR 181 | yes | N3 |
| 12 | Top bar | date, cash, hint (C) | one row: nation, turn, cash, hint, since PR 181 (was 11 buttons) | yes | N3 |
| 13 | Laying track | click the next tile (C) | the same, one click | yes | |
| 14 | A civilian's work sites | counted per resource (C) | counted, undeveloped ones first, since PR 188 | yes | P1 |
| 15 | Confirming an order | Civilian Report, Rescind or Confirm (C) | asks only from $5,000; the Civilian Report and its cancel are in the panel, not a window, since PR 188 | yes | P1 |
| 16 | Transport | paired sliders with need marks (C) | the same | yes | |
| 17 | Factory orders | building, then its slider (C) | the same, inputs update as you drag | yes | |
| 18 | Trade between turns | Offer Sheet per seller (C) | Offer Sheet per seller while our bid needs units, since PR 179 | yes | P2 |
| 19 | Deal Book | opens after trade (C) | the same, after the Market page | yes | |
| 20 | Overture | pick it, click the country (R) | works on the map and in the list, since PR 181 | yes | P3 |

Found while playing, not a comparison: the "n" key ends the turn while the City is open (P4), a first visit starts the old 12-province continent (O3), and country names overlap their neighbours (P3).

## 3. The 46 gaps: what is on in New game

Updated 2026-12-26 for PR 187. How known: P = played on 2026-12-25 or 26, K = read in the code, N = roadmap or journal note only. N rows were not re-tested.

| State | Rows |
|---|---|
| On (34) | P: OC-01, 15, 22, 25, 27, 41, 42, 47. K: OC-06, 16, 17, 19, 23, 32, 35. N: OC-02, 03, 04, 05, 10, 11, 12, 14, 18, 24, 26, 28, 29, 30, 31, 33, 34, 43, 45 |
| Built, switched off (7) | OC-08 technology gates, OC-09 start kit, OC-13 capital land rising with inventions, OC-20 slower relations, OC-36 random events, OC-44 start militia (part of the kit), OC-46 trade without a consulate (all K) |
| Partial (1) | OC-21: credit is open from turn 1 (P), but its interest is 3% or 6% a turn; the original charges half its label, 6.5% and 7% seen (R3) |
| Not built (1) | OC-37 minister extras (N) |
| Unchecked in the original (2) | OC-38 favourite tie-break, OC-39 Power Plant numbers |
| Left out on purpose (1) | OC-40 map wrap |

OC-07 was a wrong reading of mine and never a gap. OC-03 and OC-04 are on for you only: the computer builds neither the later ships nor forts (phase 2, T2). Living minor markets are also built and off; they are roadmap D7, not one of the 46.

## 4. Agreed deviations: keep or change

| Deviation | Verdict | Reason |
|---|---|---|
| 41-turn games | keep | your choice of 2026-12-12; the 400-turn calendar stays parked (Q-12) |
| Market page and "Buy from" picks | keep | you asked for both; the picks can fill in the Offer Sheets |
| "Not allowed" cursor instead of error windows | keep | fewer clicks, same information |
| No east-west map wrap | keep | nothing in the game needs it |
| No Offer Sheets | **change** | this was my default after four days without an answer, not your decision; you asked on 2026-12-11 to choose between turns; built in PR 179 |
| Seven resources on random maps (FR-589) | **change** | it was set for small maps; since the Original world became the default, cavalry, the Refinery and the Driller have no source on it |
| Whole map in the opening view (FR-598) | **change** | right for 32 columns, but at 68 the workers become unreadable; changed by PR 177 |
| Battles settled automatically | phase 2 | E1 and E2 |

## 5. Not verified in the running original

Checked 2026-12-26 on Normal, five turns; answers and screenshots in `docs/test-plan.md` section 4. Six of eight questions are answered. The capital's land rising with inventions and the pace of relations need a game of 60 turns or more (roadmap S6). The check found two new gaps, not counted in the 46: you choose your capital's site on Normal and harder (R4), and the bank warns twice before it sells your goods (R3).
