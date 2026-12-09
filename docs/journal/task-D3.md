# Task D3: computer alliances and diplomacy (2026-12-09, branch `wt-d3`)

Size: L (roadmap D3; BACKLOG T-008, T-014, T-017; FR-1024 to FR-1030; BACKLOG T-037 to T-040 new).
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
  untouched; a person gets a proposal once every `offerAgainTurns` turns. Normal: 51 alliances in 48 games on 3/4-power
  Random maps (was 0), Hard 43.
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
