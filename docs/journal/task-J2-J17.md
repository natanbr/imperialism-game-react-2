# Task J2 + J17: forts of level 2 and 3; the rail limit and force size in ARMS (2026-12-11, branch `wt-j2`)

Size: M (roadmap J2, OC-04, rules 03 §6, 08 §4; J17, owner 2026-12-11, FR-1121; FR-1130 to FR-1135; BACKLOG T-048).

## For "Resuming here" (3 lines)

- **Forts of level 2 and 3, fort guns; rail limit and force size in ARMS** on `wt-j2` (2026-12-11, roadmap J2 OC-04 and J17, FR-1121, FR-1130 to FR-1135, BACKLOG T-048): the Engineer raises a province's fort to level 2 ($7,500, Bessemer Converter) and 3 ($10,000, Large Artillery), from a town or the capital (Construction Options "Upgrade Fort to level N" with the refusal); each level fields a free fort gun (Artillery stats, never routs, no regiment) in battle under rules revision "j2"; Tile Info, the Attack screen and the technology texts say so.
- The Army screen shows "Rail: up to N (transport capacity C / 5), M used this turn" and "Selected force size: N" in ARMS (militia 0, rules 08 §7.2), and refuses with "Our internal transport network can only handle a force of size N this turn".
- Only save-marker pins moved ("ports" -> "j2"); no sim floor or AI pin moved. Evidence: `fortLevels.test.ts` (13), `fortUpgrade.test.tsx` (8), `railForceSize.test.tsx` (4).

## Plan-lite

- Change (J2): `engine/orders/queries.ts` (fort ladder: `nextFortLevel`, `FORT_LEVEL_TECHNOLOGY`, `isFortSite(state, tile)`),
  `definisions/workPrices.ts` (`FORT_COST`, `constructionCost(kind, terrain, fortLevel)`), `validate.ts`, `apply.ts`,
  `ConstructionJob.fortLevel`, `developmentSystem.ts`, `score.ts`; `engine/army/combat.ts` (`fortGunsOf`, fort guns in
  `fightBattle`, `defenceOf`), `combatSystem.ts` (guns under rules revision "j2"), `types/Battle.ts` (`fortGun`),
  `battleReport.ts`; UI: `ConstructionOptionsModal.tsx`, `tileSiteText.ts`, `EngineerWorker.ts` (capital), Tile Info,
  Attack screen; technology texts. (J17): `engine/army/railDeployment.ts` (`railMoveLimit`), `army/moveChoice.ts`,
  `ArmyModal.tsx`.
- Consumers: the Engineer's Construction Options and Tile Info, combat (every battle where a fort stands), the
  computer's war estimate (`defenceOf`), the Attack screen, the Army screen.
- Tests: FR-1130 ladder (site, tech, cost, job level, refund) and FR-1131 guns (count, never rout, defend alone, report,
  replay, estimate), FR-1132 revision, FR-1134 texts in `tests/engine/fortLevels.test.ts`; FR-1133 in
  `tests/ui/fortUpgrade.test.tsx`; FR-1121 / FR-1135 in `tests/ui/railForceSize.test.tsx`.
- Verify: `npx vitest run tests/engine/fortLevels.test.ts tests/ui/fortUpgrade.test.tsx tests/ui/railForceSize.test.tsx`,
  then the touched files, `npx tsc --noEmit`, `npm run lint`, full `npm test` once.
- Objection (J2): the fort gun is inferred: the sources say "free immobile heavy artillery" but not whether it is a unit
  that can be destroyed for good and regrow; we field it fresh in each battle, so a fort cannot be worn down over turns.
  Objection (J17, Minutemen): the owner saw "Force Size 8" for 4 Minutemen, 2 Regulars, 1 Light Artillery, 1 Artillery;
  ARMS without militia gives 6. Rules 08 §7.2's Garrison Book (LP screenshot, "Force Size: 5" with 4 Minutemen
  Defending, 1 Regulars, 2 Scouts) says militia count 0, and militia never ride the rail (rules 08 §1), so we count them
  0. The 8 might count 2 Minutemen at 1 or 4 at 0.5; unconfirmed (one screenshot, not kept).

## Decisions

- Fort gun (FR-1131, inferred): rules 08 §4 "one free immobile heavy artillery per level" names no unit type; the
  smallest form combat can use is a battle unit of the era-1 Artillery type, fielded fresh in each battle (`fortGunsOf`),
  never routing, not stored in any army (no upkeep, force size, move, capture or heal). A fort with no regiment is held
  by its guns. The Scouting Report and the Military map still count regiments only; the Attack screen and `defenceOf`
  count the guns.
- Ladder (FR-1130): the level belongs to the province (rules 03 §6 "throughout a province"): the next level is the
  province's highest tile level + 1, the job records its level and sets its tile. One fort job a province at a time.
  The capital opens Construction Options for its own Engineer until level 3 (FR-378's click from a neighbour is still
  moveOrders). Edge: a conquered minor capital counts level 1 in `queries.fortLevelOf` (FR-388) but 0 in combat, so its
  first build is level 2 (needs Bessemer); left as is.
- Rules revision "j2" (FR-1132) gates the guns in combat only; the estimate, the Attack screen and construction are
  live-only. An older save loads with its replay boundary at the saved position (persistence's revision check).
- Minutemen (FR-1135): counted 0. Objection (as in the plan): the owner saw Force Size 8 for 4 Minutemen, 2 Regulars,
  1 Light Artillery, 1 Artillery; ARMS without militia gives 6. Rules 08 §7.2 (LP Garrison Book "Force Size: 5" with 4
  Minutemen Defending, 1 Regulars, 2 Scouts) and §1 ("Minutemen cannot be moved or deployed by rail") say 0.

## Red

`npx vitest run tests/engine/fortLevels.test.ts tests/ui/fortUpgrade.test.tsx tests/ui/railForceSize.test.tsx` before
the change: `Tests  22 failed | 3 passed (25)`: `nextFortLevel is not a function`, `FORT_COST` undefined, no
`railMoveLimit`, no "Upgrade Fort to level 2" button, no `tile-fort-next` / `selected-force-size`. The 3 that passed
already held (a level-less job builds level 1; `regimentArms` already counts militia 0; a level-3 capital already offered
nothing).

## Pins re-recorded (old -> new), all from the marker "ports" -> "j2" alone

| Pin | File | Old -> new |
|---|---|---|
| settled revision of a province map | `oilRefinery`, `standingOffers`, `merchantInterception`, `portBlockade`, `developerSave` (4), `townReplay` (2) | 'ports' -> 'j2' |
| T11 / T40 historical save size | `tests/store/historicalSaveSize.test.ts` | 111984 -> 111981, 207673 -> 207670 |
| Large random-map save T40 | same | 254453 -> 254450 |
| v1 save from main, final size | same | 255143 -> 255140 |
| seed 7 T10 digest | `tests/store/randomMapReplay.test.ts` | 5a6a3788... -> a195f8c2... (the "ports" digest kept as a substitution check) |
| seed 7 T11 digest | same | 2916fbed... -> 788feb29... (same) |

Rule rewrites (not pins): FR-030's fort rows (`constructionRules.test.ts`), FR-378 capital and town
(`engineerWorker.test.ts`, `tileClickOrders.test.ts`), FR-381 capital's fort offer and FR-932 fortified town
(`tileOffers.test.tsx`), FR-236 Construction Options' tab cycle on the capital (`dialogs.test.tsx`), FR-226 / FR-278 /
FR-230 fort estimate and defenders (`combat.test.ts`, `attackDialog.test.tsx`), FR-903 scouting vs Attack preview
(`scoutingReport.test.tsx`), FR-488 capital defence 0 -> 22.86 (`scriptedWar.test.ts`), FR-773 rail line and refusal
(`marchOnMap.test.tsx`, `e2e/m17-sea-war.spec.ts`), FR-379 capital cursor (`e2e/cursor-icons.spec.ts`), apply's job
shape (`apply.test.ts`). Capitals emptied for a conquest have their fort razed in the setup (`combat`, `conquest`,
`council`, `scoreAndGameOver`), as an emptied capital now holds with its gun.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1130 to FR-1135, FR-1121 covered | `npx vitest run tests/engine/fortLevels.test.ts tests/ui/fortUpgrade.test.tsx tests/ui/railForceSize.test.tsx` | `fortLevels.test.ts (13 tests)`, `railForceSize.test.tsx (4 tests)`, `fortUpgrade.test.tsx (8 tests)`, `Tests  25 passed (25)` |
| touched test files | `npx vitest run <the 25 test files changed or added>` | `Test Files  25 passed (25)`, `Tests  549 passed (549)` |
| types | `npx tsc --noEmit` | no output, exit 0 |
| lint | `npm run lint` | no problems |
| full suite (once) | `npm test > /tmp/j2-full.txt` | `Tests  6 failed \| 5846 passed (5852)`: council FR-295, era3 FR-865 text, scriptedWar FR-488, dialogs FR-236, scoreAndGameOver FR-223, scoutingReport FR-903; each fixed above and re-run green (`Tests  247 passed (247)` over those 6 files and 2 more) |
| e2e Construction Options, Tile Info, cursors | `npx playwright test e2e/cursor-icons.spec.ts e2e/m12-map.spec.ts --trace off --workers=1` | `28 passed (2.0m)` |
| e2e Army screen rail line, armies, war | `npx playwright test e2e/m17-sea-war.spec.ts e2e/m8-armies.spec.ts e2e/m9-war.spec.ts --trace off --workers=1` | `6 passed (41.6s)` |

e2e note: the config's Turbopack dev server fails in a worktree whose `node_modules` is a symlink ("Next.js package not
found"); the runs used `NEXT_DIST_DIR=.next-e2e npx next dev --port 3127` (webpack) with `PW_REUSE_SERVER=1 PORT=3127`
and the memory recipe's `PLAYWRIGHT_BROWSERS_PATH` link to chromium headless shell 1243.
