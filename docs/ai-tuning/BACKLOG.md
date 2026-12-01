# Computer-player tuning backlog

Owner, 2026-11-30: "let's keep ALL computer tuning to the end when we introduce difficulty levels. For now make sure you
record all those items as you keep encountering them with all the relevant and needed context."

Rule for every thread: when a change would move the computer's strength or a protected measurement, do not tune the
computer in that task. Build what is safe, revert the rest, and add an entry here: what was tried, the patch or branch,
the commands, and every number that moved. Newest first.

## Protected measurements (what any tuning must hold or consciously move with the owner)

| Row | Bar | Test |
|---|---|---|
| FR-125 (NR-023) | Scripted nation scores at least 1.5x the frozen M4 player at turns 15, 25 and 40, seeds 1 to 4, two-islands | `tests/engine/scriptedScore.test.ts` |
| FR-545 | at least 14 of 24 (`m14Acceptance`); **no margin** since M18m (measured 14) | requirements row FR-545 |
| FR-546 | at least 13 of 24 (`m13Acceptance`) earned minor votes | requirements row FR-546 |
| FR-488, FR-489 | 18 of 24 player-province captures and its pair | requirements rows |
| FR-464 goldens, FR-597 random-map records, FR-215 seams, FR-260 Order digests | byte-exact pins | requirements rows |

## Open items

### T-006 Oil land, Gold/Gems mountains and new terrain on the Great Power islands (2026-12-01, FR-585)
- **Built instead (FR-585, FR-684, land edition 2):** rivers on both Great Power islands (island columns 9-10, row 8) and
  on Arvelia (12-4, 12-5); mountains keeping their coal on Arvelia 12-3, Sundmark 12-10, Pellis 11-14; a wool pasture
  at Pellis 12-14. Scrub at Lorran 10-1 held the floors but cut Lorran's timber offers (scrub is not sold abroad),
  which broke a browser purchase; dropped. All protected floors hold on edition 2; the exact FR-247 trade baseline and
  the FR-481 seed-1 trader record move (they only run edition 1).
- **Tried and reverted, one at a time on top of the rivers** (`tests/engine/scriptedScore.test.ts`,
  `scriptedRail.test.ts`, `sim/m13Acceptance.test.ts`, `sim/m14Acceptance.test.ts`):
  - Great Power island tile (island col,row) -> result: swamp with hidden Oil at (3,2): 2 failed; mountains with the
    hidden coal at (5,3): FR-545 13/24 (bar 14), FR-489 peace, FR-546 pin; mountains with the iron at (8,3): 1 failed;
    wool pasture at (7,4): FR-546 pin + 1; scrub at (3,1): 4 failed; dry plains at (3,12): FR-545 12/24, FR-487, FR-546.
  - All six together: FR-125 seed 3 below 1.5, FR-124 dead end at turn 15, FR-487 20/24 (bar 22), FR-489 23/24 (bar 24).
  - Minor land: swamp (no deposit) replacing Lorran's iron 13-1, Pellis's cotton 13-13 or 11-13, or Arvelia's forest
    10-3 / 13-4: FR-497 no-pay disbands (1 to 2) or FR-488/FR-489 red. Wool replacing Sundmark's cotton 12-8: FR-487,
    FR-539. Scrub on both Lorran forests: the FR-247 trade baseline moved more (Lorran sells no timber; rules 02).
- **Why it moves:** any tile the computer can develop or whose minor sells it changes the seeded plans; the sims are
  chaotic, so most changes move a floor on some seed.
- **For the tuning phase:** give the Great Power islands wool, oil and a mountain, then retune; or per-difficulty maps.

### T-005 Research gates on every development level (2026-11-30, review round 2)
- **Owner's ask:** farmers and the other developers may not raise level 2 or 3 until the invention is owned (rules 02 §3).
  Today `requiredDevelopmentTechnology` (`src/app/definisions/developmentTechnology.ts`) gates only mountains, wool and
  oil; the full table is `rulesDevelopmentTechnology` in the same file. Tile Info already shows each level's invention
  as "not yet required" (FR-682).
- **Tried:** gate every level, plus a scripted buyer `planTechnology` that buys the cheapest offered invention unlocking
  level 1 or 2 on a tile its civilians can work, keeping cash of at least max(cash reserve, upkeep reserve) after the
  invention and the level price. Patch: [`research-gates-2026-11-30.patch`](research-gates-2026-11-30.patch) (apply on
  `main` after PR 78; adds `src/app/engine/ai/scriptedTechnology.ts`, wired after `planEconomy` in `scriptedPlayer.ts`).
- **Measured (full `npm test`):** 8 protected results red.
  - FR-125 turn 15 ratios by seed: 1.43, 1.44, 1.40, 1.47 (bar 1.5). Turn 25 about 1.53 to 1.57, turn 40 at least 1.73.
  - FR-545 13/24 (bar 14). FR-488 12/24 (bar 18). FR-486, FR-487, FR-489, FR-546, FR-539 also red.
  - Two-islands seed 1 purchases: Cotton Gin t1, Feed Grasses t3, Square-Set Timbering t33, Steel and Iron Plows t35,
    Spinning Jenny t36. Grain level 2 blocked until turn 35 is the likely main loss.
- **Earlier:** the parked M16b branches. On `claude/m16b-technology` (`95634c6`), gates plus a buyer gave FR-125 a
  minimum of 1.286x. On `claude/m16b-buyer` (`49406e9`), the buyer alone bought Streamlined Hulls on turn 3 and a Clipper
  on turn 6, leaving FR-546 at 10/24 and FR-489 at 15/24. See `docs/verify-and-tune.md` Q133, Q143 (FR-547).
- **Ideas for the tuning phase:** buy the Steel and Iron Plows earlier (grain first); per-difficulty gates (Demo and easy
  levels ungated); lower the floors with the owner only per difficulty level.

### T-004 The computer buys warships only for coastal defence (2026-11-30, M18s)
- `blockadeOrder` (`src/app/engine/ai/navalDefence.ts`, FR-672 to FR-674) blockades only with a squadron it already has.
  It buys a warship only when threatened (FR-557), so it blockades only after answering a human squadron.
- A computer that builds a navy to blockade would change its spending, which weakened it in M16b. FR-545 has no margin.

### T-003 Interception odds are inferred (2026-11-29, M18r)
- Merchants intercepted at sea: 1/2, or 1/4 when escorted (FR-667 to FR-671). No source; the owner may revise.

### T-002 The computer's freight meal reservation, known costs (2026-11-28/29, M18m, PR 62)
- FR-652: the computer reserves freight cars for a worker meal. Accepted known costs (pinned): the Frigate food-mix death
  (1 starved, base 0), an edited save's due job naming a rival's farmer, two constructed two-turn cases (a Steel bid and a
  $200 Gold shortfall). Details in `docs/journal/task-m18m.md`. FR-545 floor lowered 15 to 14 by the owner.

### T-001 Town seats keep a resource (2026-11-30, review round 2)
- Owner: "a city tile shouldn't have any resource". Not computer tuning on its own, but it moves the computer's score.
- Measured: making non-capital seats Town terrain with no resource failed 180 tests in 12 files (world digests, FR-215
  seams, random-map sims, m13 acceptance). Refusing development and prospecting on a seat failed 87 in 6 files (FR-260
  Order digests, seed-1 computer score 1207 to 1181, FR-215 seams, an M18i save's replay). Both reverted. Needs its own
  task with a rules marker (`RULES_REVISIONS`) and re-recorded pins; can go ahead before the tuning phase if the owner
  accepts the score move.
