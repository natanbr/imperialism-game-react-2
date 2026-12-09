# Task D5: research gates and computer technology (2026-12-08, branch `wt-d5`)

Size: L (roadmap D5; decision Q-08 "Use a value rule, tuned per difficulty level"; FR-997 to FR-1004; BACKLOG T-005,
T-019 built behind the marker, T-029 and T-030 new). D5.1 (measuring the original's pace) is dropped with Q-08.

Owner, 2026-12-07: the peaceful diplomat wins about 20 / 12 / 5 of 24 on Easy / Normal / Hard (FR-995 bands 18 to 22,
10 to 14, 3 to 7); Demo starts with every resource at 100 and stays ungated or free to develop (FR-681's switch); old
saves replay unchanged. Gates are rules for everyone; only the computer's buyer knobs vary per level.

## Outcome

The rules, the buyer and its knobs are built and tested behind a game marker; **the app does not set the marker yet**.
With it on, two floors miss: FR-528 (FR-125's 1.5 margin with the gates on both players; lowest 1.23) and FR-597's idle
no-pay row on Large Random maps (review round 1: a purchase no longer takes the army's pay, which cleared seeds 2 and
5; seed 1 now loses 1 regiment, with no purchase before turn 27). FR-528's own rule says the gates park for Nathan's decision when it fails, so
FR-1003 (the switch in the store and the harness) is held: BACKLOG T-029 (FR-528, with options) and T-030 (every
number with the marker on, the miss on Random, the pins that move when it flips). Unmarked games play as before: no
pin moved in this task.

## Plan-lite

- Change: `GameState.researchGates` (set at New game, like FR-944's `levelStart`); `neededDevelopmentTechnology` (the
  gate query: every level of rules 02 section 3 with the marker, FR-523's parked checks without); `newGame` drops the
  hill and mountain rail inventions for everyone on edition 3+ (FR-998) and turns on Demo's free development (FR-999)
  with the marker; `engine/ai/scriptedTechnology.ts` (FR-1000) planned before the economy; `technology` and
  `researchStart` in every row of `COMPUTER_SETTINGS` (FR-1001, FR-1004); `sessionReplay` and `readSave` carry the
  marker (FR-1002).
- Consumers: the validator, the scripted developer, Tile Info (FR-682), the economy's training and bids
  (`researchSaving`, 0 for the computer's rows), `withLevelStart`.
- Tests: `tests/engine/researchGates.test.ts` (new), `tests/engine/scriptedTechnology.test.ts` (new),
  `tests/engine/computerSettings.test.ts`, `tests/ui/debugTools.test.tsx`.
- Verify: the touched tests, `npm test`, `npx eslint . --ignore-pattern '.claude/**'`, `npx tsc --noEmit`,
  `npm run build`.
- Objection: a marker on the game, not a rules revision: `validateOrder` has no turn context, so `ctx.rulesRevision`
  cannot gate an order; the marker is the FR-944 pattern and keeps every old save and engine baseline as it was.

## The buyer (FR-1000, FR-1001)

- Value: an invention's worth is the units a turn it adds, at $100 a unit (FR-132's convention): (a) the next level it
  unlocks on the nation's gathered tiles (on or next to the capital, a depot or a port; known resource, no job, level 1
  or 2 per FR-131, a civilian that works the terrain); (b) for Compound Steam Engine, Dynamite and Iron Railroad Bridge,
  the units of the rail plan's best depot site when that site needs it. Payback = price / ($100 x units).
- Wanted: of those on offer that repay within `technology.paybackTurns` and two turns before the end, the cheapest
  (its cash reaches it first), then the quickest. One a turn, planned before the economy, none while one is pending.
- Kept after the price: max(`technology.cashKept`, reserve), the reserve being the upkeep reserve with an army (not the
  recruit floor) or `cashReserve`, plus the first embassy's $5,000 while saved for (FR-542) and, on Normal, the
  campaign's next recruit (FR-988). And never into the economy's crunch test (review round 1, FR-497): the treasury
  after the price keeps the army's upkeep for every turn left, this one included (`cashCrunch`'s test, whatever the
  level's `crunchSales`).
- Knobs: Normal and Hard `{ paybackTurns: 10, cashKept: 1000, saving: false, councilFirst: false }`; Easy 8 turns,
  $0; `BEFORE_TUNING` (the sims' frozen humans, FR-943) 10 turns, $1,000, saving and Council first. Hard's
  `researchStart` 8 relation points (12 under `start`).
- What it buys (24 diplomat games, the computer; median turn; measured before the embassy and campaign keeps): Cotton Gin turn 2, Square-Set Timbering, Feed Grasses,
  Spinning Jenny, Steel and Iron Plows (turn 7 on Easy and Hard, turn 19 on Normal); Compound Steam Engine in 1 to 3
  games of 24 (its $7,000 rarely fits).

## Per level with the marker on (the app's game: edition 5, level start, 24 diplomat seeds)

| Level | diplomat wins without the marker | with it (first commit) | with it, purchases keep the army's pay (review round 1) | owner | band (FR-995) | computer unsound |
|---|---|---|---|---|---|---|
| Easy | 20 | 19 | 21 (seeds 1-5, 7-11, 13-17, 19-24) | about 20 | 18 to 22 | 0 |
| Normal | 13 | 13 | 11 (seeds 3, 4, 7-11, 16, 17, 19, 24) | about 12 | 10 to 14 | 0 |
| Hard | 6 | 6 | 3 (seeds 5, 7, 12; at the band's floor) | about 5 | 3 to 7 | 0 |

Review round 1, the rest of D1's records with the marker on: Easy > Normal > Hard holds; the computer's mean score
against the diplomat Easy 975, Normal 940, Hard 827 (without the marker 1,069, 1,106, 916); FR-993 Normal against the
idle human, 8 games: a war on it and the Council won on turn 40 in every game, 0 unsound; FR-928 Testland as a computer
against an idle Valdoria: every Council won by Testland on turn 40, 0 unsound, mean 1,060 to Valdoria's 1,038 in its
seat (1,212 to 1,175 without the marker); FR-994 (`m14Acceptance`) passes.

How the knobs were chosen (each row 24 diplomat games per level; the steps of the buyer as it was built):

| Variant | Easy | Normal | Hard |
|---|---|---|---|
| first buyer, every row saving for the invention | 14 | 13 | 0 |
| the yardstick keeps the Council's money (`councilFirst`), the computer's rows not | 22 | 16 | 0 |
| every row keeps the Council's money and saves | 22 | 24 | 0 |
| the computer's rows save nothing (`saving` off) | 22 | 13 | 1 |
| + Hard `researchStart` 8 / 10 / 12 points | | | 7 / 3 / 1 |
| + the first embassy kept from a purchase on every row (M13's FR-542) | 22 | 12 | 6 |
| + Normal keeps the campaign's recruit (M13's FR-487, FR-488) | | 13 | |
| + Easy 8 turns, $0 kept (committed) | 19 | 13 | 6 |

## The protected floors with the marker on (Normal; 24 idle, 12 aggressor, 24 trader, 24 follower seeds)

| Row (bar) | without the marker (tuning 2) | buyer keeping no Council or campaign money | + embassy kept | + campaign recruit kept (committed) |
|---|---|---|---|---|
| FR-484 (i) / (ii) / (iii) (12 / 6 / 6 of 12) | 12 / 12 / 12 | 12 / 12 / 12 | 12 / 12 / 12 | 12 / 12 / 12 |
| FR-485 workers (20) | 22 | 24 | 23 | 24 |
| FR-486 labour (16) | 17 | **7** | **15** | 16 |
| FR-487 war / capital (22) | 22 / 23 | 23 / 24 | **16** / 22 | 24 / 24 |
| FR-488 (18) | 19 | 19 | **7** | 21 |
| FR-489 capital / loses / peace (24) | 24 / 24 / 24 | 24 / 24 / 24 | 24 / 24 / **23** | 24 / 24 / 24 |
| FR-493 (18) | 24 | 24 | 24 | 24 |
| FR-497 refused / violations / no-pay (0) | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| FR-538 war / loss (24) | 24 / 24 | 24 / 24 | 24 / 24 | 24 / 24 |
| FR-539 Board / sold (18) | 18 / 24 | 24 / 24 | 18 / 24 | 19 / 24 |
| FR-541 (18) | 24 | 24 | 24 | 24 |
| FR-542 (i) (18) | 22 | **1** | 21 | 22 |
| FR-546 (13; pinned 20) | 20 | **4** | 19 | 19 |
| FR-545 / FR-994 (Normal 10 to 14) | 13 | 13 | 12 | 13 |
| FR-928 Testland: Councils, unsound | 8 of 8, 0 | | | 8 of 8, 0 (mean 1,075; 1,212 without) |
| FR-929 unsound Easy / Normal / Hard (0) | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| FR-597 Random refused / violations / idle no-pay (0) | 0 / 0 / 0 | | | 0 / 0 / **5** (Large seeds 2, 5) |
| FR-125 / FR-528 lowest ratio (1.5) | 1.55 | **1.23** | **1.23** | **1.23** (seed 2, turn 25) |

Review round 1 (a purchase keeps the army's pay for the turns left; the same games, harness default flipped for the
run): FR-484 12 / 12 / 12; FR-485 24; FR-486 20; FR-487 war 24, capital 24; FR-488 20; FR-489 24 / 24 / 24; FR-493 24;
FR-497 0 / 0 / 0; FR-538 24 / 24; FR-539 Board 18 (at the bar), sold 24; FR-541 24; FR-542 (i) 22; FR-546 23 (pinned 20
without the marker); FR-125 / FR-528 unchanged, lowest **1.23** (two-islands has no armies, so the new check never
applies); FR-597 refused 0, violations 0, idle no-pay **1** (below).

FR-274's own acceptance (`scriptedWar.test.ts`) builds its games with `newGame` directly and was not run with the
marker; the soundness test (`scriptedTechnology.test.ts`, FR-1000 FR-497) checks its treasury floor in four idle games
with the marker (lowest at or above $0) and the inventions bought: 3, 2, 1, 3 on seeds 1 to 4 since a purchase keeps the
army's pay (4, 4, 3, 4 before; seeds 5 to 8: 1, 4, 3, 3), so its bar is now at least 1 a game and 8 in all (was 3 a game).

## FR-528 (FR-125 with the gates on both players)

Scripted / frozen M4 at turns 15, 25 and 40 (two-islands, edition 5, the committed buyer on Normal):

| Seed | turn 15 | turn 25 | turn 40 |
|---|---|---|---|
| 1 | 647/468 (1.38) | 820/626 (1.31) | 1263/794 (1.59) |
| 2 | 643/466 (1.38) | 772/626 (1.23) | 1239/795 (1.56) |
| 3 | 648/472 (1.37) | 823/638 (1.29) | 1233/801 (1.54) |
| 4 | 647/458 (1.41) | 784/611 (1.28) | 1174/776 (1.51) |

Buyer variants on the same games (lowest ratio): buys nothing 1.27 (turn 15 1.36 to 1.40), 6 turns 1.23, 20 turns 1.27,
saving for the invention 1.19. The cause is on both sides: the gates hold back levels the score counts, a price is
cash that adds no point (FR-067), and the frozen M4 player, which never buys, banks the cash it can no longer spend on
levels (turn 15 446 -> 468; it ends with about $28,000 instead of $800). No knob of the buyer reaches 1.5 at turn 15;
the options for Nathan are in BACKLOG T-029.

## FR-597 with the marker on (Large Random, idle)

First commit: seeds 2 and 5 lost 2 and 3 of Valdoria's regiments for want of pay (turns 13, 19 to 21). Seed 2 bought
Square-Set Timbering on turn 5 ($4,477 -> $2,977) and its economy spent down to $39 by turn 12 (without the marker $241,
and it survives); seed 5 bought Cotton Gin on turn 2 and Square-Set Timbering on turn 5 and reached $14 on turn 20.

Cause (corrected in review round 1; the first write-up blamed the purchase keeping too little): Normal's `cashKept`
$1,000 did apply (seed 2 held $2,977 after its purchase). The economy then spends down to its own floor (the upkeep
reserve, two turns' pay: `spendsTheUpkeep`) while the gated nation's income is near zero, and Normal sells nothing in a
crunch before its last 16 turns (`cashCrunch`, FR-987); the price only gets it there sooner. Fix: `planTechnology` never
buys into the crunch test (`after < upkeep x (turns left + 1)`), whatever the level's `crunchSales`.

Measured with the fix (FR-597's 72 games, exact `randomMaps.test.ts` setup, harness default flipped for the run):
refused 0 and violations 0 in every group; idle no-pay Standard 0, **Large 1** (seed 1, 1 regiment on turn 19; seeds 2
and 5 now 0). Seed 1 buys nothing before turn 27 now: the check refuses Square-Set Timbering on turn 5 ($4,269 - $1,500
< $3,600), and its economy alone runs the treasury down (turn 9 training and a construction, $3,721 -> $371; $70 on turn
19 with $100 a turn of upkeep). Before the fix it bought Square-Set Timbering on turn 5 and its mines' income carried it
(lowest $211, no disband). So the last miss is the economy spending to its floor on a gated, low-income start, not the
buyer: no purchase rule clears both seed 1 (needs the early mine invention) and seed 2 (lost pay after the same
purchase). Logged in T-030. The other groups (no floor, T-027): Standard scripted 0, Standard diplomat 0, Large scripted
9 (seed 1: 4, the human's on turns 19 to 21; seed 2: 5, the human's on turn 30), Large diplomat 0.

## Pins moved (old -> new)

None: no game the tests play sets the marker except the new tests'. The pins that move when FR-1003's switch flips are
listed in BACKLOG T-030 (the D1 level records, FR-546's recorded 20 -> 23, the Random map records, FR-125's scores,
the store-built save pins). FR-464's golden and FR-215's seams stay unmarked for good.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-997, FR-998, FR-999, FR-1002, FR-1004 | `npx vitest run tests/engine/researchGates.test.ts` | `Tests  9 passed (9)` |
| FR-1000, FR-1001, FR-1003's soundness test | `npx vitest run tests/engine/scriptedTechnology.test.ts` | `Tests  8 passed (8)` |
| FR-1001 rows, FR-682 "needed", FR-691 unchanged | `npx vitest run tests/ui/debugTools.test.tsx tests/engine/computerSettings.test.ts tests/engine/hillsAndMountains.test.ts` | `Tests  53 passed (53)` |
| M13 with the marker on (harness default flipped for the run, then restored) | `npx vitest run tests/engine/sim/m13Acceptance.test.ts` | every asserted row `meets` except FR-546's exact pin (19, recorded 20); `FR-497 rejected orders of Valdoria 0 (required 0), invariant breaks 0 (required 0), no-pay disbands in idle games 0 (required 0)` |
| FR-528 with the marker on | probe of FR-125's games (not committed) | `FR125 default gates=true low 1.23` |
| FR-597 with the marker on | `npx vitest run tests/engine/sim/randomMaps.test.ts` (harness flipped) | `"size":"large","policy":"idle",...,"noPay":5` |
| Unmarked games unchanged | `npm test` | `Test Files  283 passed (283)`, `Tests  5585 passed (5585)` |
| Docs read by tests, touched tests | `npx vitest run` m13Acceptance, difficultyLevels, harness, nationFlag, palette, researchGates, scriptedTechnology, computerSettings, debugTools | `Test Files  9 passed (9)`, `Tests  172 passed (172)` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Build (turbopack root set for the run, reverted) | `npm run build` | `✓ Compiled successfully in 7.1s`, `✓ Generating static pages (5/5)` |

Review round 1 (2026-12-09: a purchase keeps the army's pay; the soundness test's bar; FR-679 under the marker):

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1000 FR-497 the pay check, FR-999 FR-679 | `npx vitest run tests/engine/scriptedTechnology.test.ts tests/engine/researchGates.test.ts` | `Tests  18 passed (18)` |
| With the marker on (harness default and FR-125's start flipped for the run, then reverted) | `npx vitest run` difficultyLevels, m13Acceptance, m14Acceptance, randomMaps, scriptedScore | `D5LEVEL easy {"wins":21,...,"unsound":0`, `normal {"wins":11`, `hard {"wins":3`; M13 every asserted row `meets` but FR-546's exact pin (`expected 23 to be 20`); `"size":"large","policy":"idle",...,"noPay":1`; `D5FR528 ... low 1.233`; `m14Acceptance.test.ts (6 tests)` passed |
| Wall-clock limits with the marker (harness default flipped, reverted) | `npm run test:perf` | `Test Files  4 passed (4)`; `FR-497 computerOrders p95 19.4 ms and max 35.2 ms over 3180 turns of 84 games` |
| Unmarked games unchanged | `npm test` | `Test Files  283 passed (283)`, `Tests  5586 passed (5586)` (223.8 s) |
| Docs read by tests, touched tests | `npx vitest run` m13Acceptance, difficultyLevels, harness, nationFlag, palette, researchGates, scriptedTechnology, computerSettings, debugTools | `Test Files  9 passed (9)`, `Tests  173 passed (173)` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Build (turbopack root set for the run, reverted) | `npm run build` | `✓ Compiled successfully in 5.8s`, `✓ Generating static pages (5/5)` |

## Integration gate (2026-12-09, orchestrator, after review round 1)

| Claim | Command | Result (quoted) |
|---|---|---|
| Build | `npm run build` | exit 0 |
| e2e | `npx playwright test -c pw.local.config.ts --workers=2` | `230 passed (6.8m)` |
| Perf | `npm run test:perf` | `Tests  4 passed (4)` |
