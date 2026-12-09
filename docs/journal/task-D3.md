# Task D3: computer alliances and diplomacy (2026-12-09, branch `wt-d3`)

Size: L (roadmap D3; BACKLOG T-008, T-014, T-017; FR-1024 to FR-1030; BACKLOG T-037 to T-041 new).
Branch `wt-d3` from `40cc3e7` (D4 integrated).

Owner targets: the peaceful diplomat wins about 20 / 12 / 5 of 24 on Easy / Normal / Hard (FR-995 bands 18 to 22,
10 to 14, 3 to 7); every protected floor holds; old saves replay unchanged; anything that cannot hold the floors is
logged in BACKLOG with its numbers.

## Outcome

- **Alliance against a common threat (T-014, FR-1024, FR-1025):** on Normal (from relation level 4, the Great Powers'
  start) and Hard (from level 3) a computer with no ally offers an alliance to a Great Power with no ally when a third
  power, allied with neither, is at war with one of them or borders one of them with a coalition stronger than each
  (`ai/scriptedAlliances.ts`). Between two computers the offer is mutual (each one's first computer partner is the
  other), so both offers meet and agree in one End Turn (FR-166) and the resolution-time answer `acceptsAlliance` is
  untouched (each plans on its own view, so such an offer can still be refused); a person gets a proposal once every
  `offerAgainTurns` turns, each computer on its own turn (review fixes). Normal: 50 alliances in 48 games on 3/4-power
  Random maps (was 0; 51 before the review fixes), Hard 43.
- **Join the Empire (T-008, FR-1026):** Normal and Hard ask a free minor where they hold an embassy at dark green to join.
  Fires on Random maps (Hard: 7 joins in 48 games); never on the continent (no embassy at dark green there, T-039).
- **Intervention (T-008, FR-1027, FR-1028):** in a game begun with D3's answers (`GameState.computerDiplomacy`, set by New
  game) Normal and Hard accept an intervention plea at peace, not allied with the aggressor and at least as strong as it.
  The marker keeps old saves' resolution unchanged (FR-1030). 2 interventions in Hard's 48-game sweep.
- **Ask an ally to join its war (item 4):** not built; the engine has no such request (T-037).
- **Many minors (T-017):** measured, not tuned: minors colonised unchanged with 7 powers and 16 minors (T-017 note).
- **Results (24 diplomat seeds, the app's game):** Easy 20, Normal 13, Hard 5 of 24, unchanged (pinned records,
  including the idle games, did not move); 0 unsound on every level; every protected floor holds (full `npm test`).

## Plan-lite

- Change: `ai/scriptedAlliances.ts` (new: `commonThreat`, `coalitionStrength`, `bordersOn`, `allianceOffer`,
  `joinEmpireOrders`, `planOvertures`), planned by `scriptedPlayer.ts` after the peace offers; `scriptedAnswers.ts`
  `acceptsIntervention` (was `() => false`); `computerSettings.ts` group `overtures` (three knobs); the marker
  `GameState.computerDiplomacy` (newGame option, `readSave`, `replaySession`, the store's two New game calls, the harness).
- Consumers: the scripted player at End Turn; the diplomacy phase's duties (`dutiesOf`) for the intervention.
- Tests: `tests/engine/computerDiplomacy.test.ts` (new, 17: FR-1024 to FR-1030); `computerSettings.test.ts` (the rows).
- Verify: the touched tests, `npm test`, `npm run lint`, `npx tsc --noEmit`; the per-level sims; the Random sweeps below.
- Objection: an alliance obliges defence (FR-743), so on maps with many powers it pulls computers into wars they did not
  choose (T-038, T-040); one alliance each limits it, the rule question goes to the owner.

Red first: `npx vitest run tests/engine/computerDiplomacy.test.ts` before the module existed: `Test Files 1 failed (1)`
(`scriptedAlliances` not found); after: `Tests 16 passed (16)` (17 with the mutual-offer test added in self-review).

## Knobs (FR-1029)

| Knob | BEFORE_TUNING | Easy | Normal | Hard |
|---|---|---|---|---|
| `overtures.threatAllianceLevel` | Infinity (never) | Infinity | 4 | 3 |
| `overtures.joinEmpire` | false | false | true | true |
| `overtures.interveneStrength` | Infinity (never) | Infinity | 1 | 1 |

Easy keeps all three off ("Easy: the computer allies less/never"); on the continent they cannot move its band anyway.

## Per level (the app's game: edition 5, level start, 24 diplomat seeds; `difficultyLevels.test.ts`)

| Run | Easy | Normal | Hard | unsound E / N / H |
|---|---|---|---|---|
| before D3 (pinned) | 20 | 13 | 5 | 0 / 0 / 0 |
| **D3** | **20** | **13** | **5** | 0 / 0 / 0 |
| band (FR-995) / owner | 18 to 22 / 20 | 10 to 14 / 12 | 3 to 7 / 5 | |

Why nothing moved: the continent has two Great Powers (no third to ally with or against), the computer's embassy never
sits in a minor at dark green (T-039), and no person policy attacks a minor the computer has a pact with. The idle
records, mean scores and FR-928's Testland-as-computer games are byte-equal.

## Random maps, 3 or 4 Great Powers (seeds 1 to 4; idle, scripted and diplomat person; 12 games a row)

`runGame({ world: 'random', randomMapSize, greatPowers, human, seed, difficulty })`, before (the `overtures` rows set to
`BEFORE_TUNING`'s and no marker, in-process) -> D3. "unsound" counts every nation's refused orders and no-pay disbands
(most are the frozen scripted person's own).

Normal:

| Powers, size | alliances | broken | offers to the person | GP wars (games with one) | minors colonised | Join / interventions | person wins | unsound |
|---|---|---|---|---|---|---|---|---|
| 3 standard | 0 -> 11 | 0 -> 0 | 0 -> 10 | 11 (11) -> 11 (11) | 25 -> 25 | 0/0 -> 0/0 | 1 -> 1 of 12 | 3 -> 3 |
| 3 large | 0 -> 12 | 0 -> 0 | 0 -> 20 | 12 (12) -> 12 (12) | 25 -> 25 | 0/0 -> 0/0 | 2 -> 2 of 12 | 10 -> 10 |
| 4 standard | 0 -> 12 | 0 -> 3 | 0 -> 30 | 18 (11) -> 23 (11) | 23 -> 23 | 0/0 -> 0/0 | 0 -> 0 of 12 | 7 -> 7 |
| 4 large | 0 -> 16 | 0 -> 6 | 0 -> 31 | 17 (9) -> 22 (9) | 25 -> 27 | 0/0 -> 0/0 | 0 -> 1 of 12 | 9 -> 9 |

Hard:

| Powers, size | alliances | broken | offers to the person | GP wars (games with one) | minors colonised | Join / interventions | person wins | unsound |
|---|---|---|---|---|---|---|---|---|
| 3 standard | 0 -> 8 | 0 -> 0 | 0 -> 3 | 4 (4) -> 4 (4) | 19 -> 19 | 0/0 -> 0/0 | 4 -> 4 of 12 | 1 -> 1 |
| 3 large | 0 -> 6 | 0 -> 1 | 0 -> 12 | 11 (9) -> 10 (8) | 23 -> 30 | 0/0 -> 6/2 | 1 -> 1 of 12 | 3 -> 3 |
| 4 standard | 0 -> 13 | 0 -> 4 | 0 -> 17 | 18 (7) -> 20 (7) | 20 -> 20 | 0/0 -> 0/0 | 0 -> 0 of 12 | 6 -> 6 |
| 4 large | 0 -> 16 | 0 -> 4 | 0 -> 24 | 20 (10) -> 24 (10) | 25 -> 26 | 0/0 -> 1/0 | 2 -> 2 of 12 | 8 -> 8 |

Hard's one extra unsound event of an earlier cut (4 Large, idle seed 2: the attacker disbands 3 regiments on turn 40
after its target's ally joined) is T-040; in the committed cut that row's total is 8 -> 8.

## 7 Great Powers and 16 minors (T-017; Large Random, idle and scripted person, seeds 1 to 3, Normal)

| Powers, size | alliances | broken | offers to the person | GP wars (games with one) | minors colonised | Join / interventions | person wins | unsound |
|---|---|---|---|---|---|---|---|---|
| 7 large | 0 -> 36 | 0 -> 18 | 0 -> 2 | 16 (6) -> 47 (6) | 24 -> 24 | 0/0 -> 0/0 | 0 -> 0 of 6 | 7 -> 7 |

Cuts measured on this map: threat "could march there" (any land route) and several alliances each: alliances 55, wars
between Great Powers 16 -> 73; "on its border", several each: 52, 78 (one turn-30 war became fourteen declarations);
**"on its border", one alliance each, mutual offers between computers (committed): 36, 47**. The rest of the rise is FR-743's chain of owed wars (T-038).
Minors colonised do not move (24): T-017's minors stay open.

## Measured and not kept

- **An embassy bought for Join (Hard, from 70, 75 or 80 points):** Hard's 24 diplomat games byte-equal at every
  threshold: its treasury ($200 to $2,800 on turns 12 to 28) never pays $5,000 plus its $2,000 floor (T-039).

## Pins re-recorded

- `tests/store/randomMapReplay.test.ts` NR-038 `app` start digest `ed5324a2…` -> `85b906bc…`: the app's new game now
  carries `computerDiplomacy: true` (FR-1028). The other starts (engine, original land, editions 2 to 4, Demo) unchanged.
- Store comparisons of New game with `newGame(...)` (`gameStore`, `computerNations`, `persistence`, `randomMapReplay`
  FR-588, `harness` FR-481) now pass `computerDiplomacy: true`, as the store does.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1024 to FR-1030 covered | `npx vitest run tests/engine/computerDiplomacy.test.ts` | `Tests 17 passed (17)` |
| Levels unchanged (20 / 13 / 5, 0 unsound) | `npx vitest run tests/engine/sim/difficultyLevels.test.ts` | `Tests 9 passed (9)` |
| Review fixes: regressions red, then green | `npx vitest run tests/engine/computerDiplomacy.test.ts` | before the fix `Tests 7 failed \| 14 passed (21)`; after `Tests 21 passed (21)` |
| Review fixes: levels unchanged (20 / 13 / 5) | `npx vitest run tests/engine/sim/difficultyLevels.test.ts` | `Tests 9 passed (9)` |
| Review fixes: gate | `npx tsc --noEmit`; `npm run lint`; `timeout 1500 npm test` | exit 0; 0 problems; `Test Files 286 passed (286)`, `Tests 5651 passed (5651)` |

## Review fixes (2026-12-09)

Review findings on `87498a1`, each with a regression test in `tests/engine/computerDiplomacy.test.ts` written first
(against the D3 source: `Tests 7 failed | 14 passed (21)`; the failures were the two-allies run, the second
intervention, the aggressor alone, a fallen threat, and the three tests of the new offer turns).

1. **One alliance each broke** (FR-1024, FR-1025). `partners` treated a computer as free while its own alliance proposal
   to a person was pending; the person accepted next turn while the computer had meanwhile allied another computer.
   And every computer asked the person on the same turns, so a person could accept several in one turn. Now `partners`
   is empty while the nation's own alliance proposal awaits an answer, skips any Great Power with an alliance proposal
   pending by or to it, and each computer asks a person only on its own turn: `(turn + its place among the nations)`
   divisible by `max(offerAgainTurns, number of Great Powers)` (`personTurn`). Regression: 4 powers, the person accepting
   every alliance proposed to it, Valdoria and Carthia warming to each other once the person is asked: under D3 Testland
   ended with two allies on turn 8; now at most one proposal a turn and no nation ever has two allies.
2. **Two interventions in one phase** (FR-1027). `acceptsIntervention` checks "at war with no one" on the view, but a war
   owed earlier in the same `dutiesOf` round is only in `owed`. `dutiesOf` now lets a computer accept only when it owes no
   war in that round (an intervention or an ally's defence). Regression: Testland invades Sundmark and Valdoria Arvelia,
   both Carthia's pact partners, in one turn: Carthia took both under D3, now one.
3. **The aggressor's coalition** (FR-1027): the strength compared is `coalitionStrength(aggressor)` (its ally would be owed
   its defence, FR-743). Regression: Carthia at 40 against Testland 36 allied with Valdoria 36 declines, at 80 accepts.
4. **Fallen Great Powers** (FR-223) are no longer threats in `commonThreat` nor partners in `partners`; a fallen computer
   offers none. Regression: Testland's capital taken: no common threat; a fallen person gets no offer. The test fixtures
   now give Carthia and Ruthia a capital of their own (`capitalIn`), since a copy of Valdoria's cities made them "fallen".
5. **Offers between computers are not always mutual in effect**: the comment of `allianceOffer`, FR-1024 and
   ARCHITECTURE no longer claim that no offer between two computers is refused (each computer plans on its own view).
   No two-pass planner. In the sweeps below no such offer was refused (0 `overture-refused` between computers).
6. **Tests**: FR-1030 now shows D3 acting (three powers: the same plea declined without the marker, accepted with it);
   the planner test applies the orders in sequence and asserts an alliance offer is among them; the FR-1024 "not
   wanted" test sets Valdoria's offer turn and asserts it turns to the person, not to Carthia.

Open: a person's own alliance proposal answered by `acceptsAlliance` in the End Turn its computer pairs with another
(T-041, not seen in the sims).

### Per level after the review fixes

Easy 20, Normal 13, Hard 5 of 24, 0 unsound, the pinned records unchanged (`difficultyLevels.test.ts` `Tests 9 passed (9)`):
the continent has two Great Powers, so none of the changes can act there.

### Random maps after the review fixes (same sweep: seeds 1 to 4, idle, scripted and diplomat person, 12 games a row)

Measured with one script on the D3 commit and on the fixes (the D3 run reproduces the tables above exactly). Only these
cells moved; alliances, wars, minors colonised, joins, interventions, person wins and unsound are otherwise equal.

| Level, powers, size | alliances | broken | offers to the person | GP wars | games with a nation holding two allies |
|---|---|---|---|---|---|
| Normal 3 standard | 11 -> 11 | 0 -> 0 | 10 -> 11 | 11 -> 11 | 0 -> 0 |
| Normal 3 large | 12 -> 12 | 0 -> 0 | 20 -> 19 | 12 -> 12 | 0 -> 0 |
| Normal 4 standard | 12 -> 12 | 3 -> 3 | 30 -> 25 | 23 -> 23 | 0 -> 0 |
| Normal 4 large | 16 -> 15 | 6 -> 5 | 31 -> 28 | 22 -> 21 | 0 -> 0 |
| Hard 3 standard | 8 -> 8 | 0 -> 0 | 3 -> 3 | 4 -> 4 | 0 -> 0 |
| Hard 3 large | 6 -> 6 | 1 -> 1 | 12 -> 8 | 10 -> 10 | 0 -> 0 |
| Hard 4 standard | 13 -> 13 | 4 -> 4 | 17 -> 15 | 20 -> 20 | 0 -> 0 |
| Hard 4 large | 16 -> 16 | 4 -> 4 | 24 -> 23 | 24 -> 24 | 0 -> 0 |

Totals: Normal 51 -> 50 alliances, Hard 43 -> 43; joins 7 and interventions 2 on Hard unchanged; unsound Normal 29,
Hard 18 unchanged. The 7-power row (T-017) was not re-run. No pin re-recorded.


### Integration gate (branch claude/project-thread-2v2yv6 at main a355579 + D3 4ffc793)

| Check | Result |
|---|---|
| `npm test` (wt-d3, after review fixes) | Test Files 286 passed (286), Tests 5651 passed (5651) |
| `npx tsc --noEmit`, `npm run lint` | exit 0, 0 problems |
| `npm run build` | exit 0 |
| Playwright (local browser recipe, 2 workers) | 230 passed (6.5m) |
| `npm run test:perf` | Test Files 4 passed (4), Tests 4 passed (4) |
