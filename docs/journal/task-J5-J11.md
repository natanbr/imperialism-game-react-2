# Task J5 + J11: the Council as the original; relation pace and small screen fixes (2026-12-11, branch `wt-j5`)

Size: M (roadmap J5: OC-06, OC-30, OC-47; J11: OC-20, OC-28, OC-29, OC-31, OC-43, OC-45; FR-1156 to FR-1168; BACKLOG T-053).

## For "Resuming here" (3 lines)

- **The Council as the original, behind a marker; relation fixes** on `wt-j5` (2026-12-11, roadmap J5 and J11, FR-1156 to FR-1168, BACKLOG T-053): engine queries for interior, diplomatic and military strength and the Council Projection (equal shares, weights inferred); a game begun with `originalCouncil` meets on turn 41 (Spring 1825) and every 40 turns and nominates by the projection, but New game leaves it off (measured: 0 Council wins in 40 turns, Normal 9 / Hard 8 in 41; T-053). Rankings gain Council Projection and Interior Strength; the Council screen draws a ballot map with a flag on every voting province.
- J11 under rules revision "j11": a war on a minor moves only the victim's family (the 3 nearest minors; a 4-minor world unchanged); the Empire invitation may be placed at any relation and the minor "remains independent" in the news; Promised grants count standing grants; the peace offer warns it breaks our alliances with their enemies; other Great Powers show an Industry word. OC-20 (slower ladder) not built: the rules' 139-trade ladder is wiki-only `[?]` and unmeasured live.
- No protected row moved (full suite green); pins moved only by the "j11" marker and the two new rank charts. Evidence: `councilProjection.test.ts` (15), `relationFixes.test.ts` (4), `councilBallotMap.test.tsx` (3), `relationScreens.test.tsx` (6).

## Plan-lite

- Change (J5): `engine/council/council.ts` (`interiorStrength`, `diplomaticStrength`, `councilMilitaryStrength`,
  `councilProjection`, `councilSchedule`; `councilStanding` and `finalStandings` read the marker), `definisions/council.ts`
  (`original`, `projection`), `GameState.originalCouncil`, `newGame`/`sessionReplay`/`persistence` (the marker), the
  computer's Council plans (`scriptedInfluence.ts` reads the schedule), How to play, Stats, `store/rankHistory.ts`
  (`projection`, `interior`), `StatsRankings.tsx`, `council/ballotMapView.ts` + `BallotMap.tsx` in `CouncilModal.tsx`,
  `councilView.ts` (nomination line by marker). (J11): `diplomacySystem.ts` + `diplomacy/queries.ts` `minorFamily`
  (rules "j11"), `diplomacyOrders.ts` (Empire at any relation), `gameText.ts` (news), `diplomacyView.ts` (Promised grants,
  peace warning, Industry word in FR-418's fact, Empire help), `subjectView.ts` (Industry fact), `diplomaticMapView.ts`
  (`industryWordOf`).
- Consumers: the Council meeting in `resolveTurn`, the dashboard, Rankings, the vote and game-over screens, the
  computer's influence plans; the diplomacy phase, the Diplomacy screen's bands and Accept Offer.
- Tests: FR-1156, FR-1157, FR-1158, FR-1159, FR-1162 in `tests/engine/councilProjection.test.ts`; FR-1163, FR-1164 in
  `tests/engine/relationFixes.test.ts`; FR-1158 (line), FR-1160, FR-1161 in `tests/ui/councilBallotMap.test.tsx`;
  FR-1160 load in `tests/store/rankHistory.test.ts`; FR-1165, FR-1166, FR-1167 in `tests/ui/relationScreens.test.tsx`.
- Verify: those files, then the touched files, `npx tsc --noEmit`, `npm run lint`, full `npm test` once; e2e
  `m10-council`, `m10-qa`, `g12-diplomacy`, `diplomacy-map`, `m6-diplomacy`, `m14-endgame`, `m12-dialogs`.
- Objection: the projection's weights are all inferred (gaps E1); equal thirds of shares cannot reproduce "Other Great
  Powers gave 40 votes" or "nomination takes the nation's size into account" (provinces do not count), so even the marked
  game's nominees are a guess. And the original calendar is useless in a 40-turn game: it needs a game-length decision.

## Decisions

- **Gating J5 (CRITICAL clause).** Moving the first meeting to turn 41 takes the Council out of the 40-turn game: measured
  0 / 0 / 0 diplomat wins (Easy / Normal / Hard); 41 turns gives 21 / 9 / 8 (Normal below 10, Hard above 7, Hard >
  Normal). So the calendar is a game marker (`originalCouncil`, the D3/D5/D7 pattern) that New game leaves off.
- **The projection standing goes behind the same marker.** Applied to every game it stayed inside every range (21 / 12 / 6)
  but moved the pinned seeds (the final tie-break "by standing" decides 5 to 10 of 24 games a level) and one FR-597 row
  (standard scripted seed 11). Re-recording those protected pins was refused by the session's permission check, so the
  projection waits with the calendar for the owner (BACKLOG T-053). Consequence: no "j5" rules revision; the marker
  alone keeps old games and replays unchanged (no older game has it). Objection: the default game still nominates by
  FR-291's score formula, so OC-06 is fixed only in a marked game; the Rankings' Council Projection then differs from
  the Council standing beside it.
- **Strengths (inferred, FR-1156).** Interior = capacity + labour + freight cars (rules 01 §4a: industry, labour,
  transport charts). Diplomatic = relation levels with every other country, a ruled colony 8 (rules 07 §4 "counts as
  maximum"), a war 0, +4 per alliance. Military = FR-204's land strength + warships' firepower ("men under arms plus naval
  power; size, not quality"). Projection = round(1000 x mean of the three shares among province holders).
- **OC-43 family (FR-1163, inferred).** Our minors never share a land border (every world checked: continent minors
  border only Great Powers or nothing), so "neighbours" = the 3 minors whose capital tiles are nearest (rules 07 §2: four
  families of four; live: Sindel's three neighbours). Size kept at FR-168's -5. A 4-minor world is unchanged, so no sim
  on the continent or the standard Random map moves.
- **OC-45 (FR-1164).** Only the order check is lifted; the diplomacy phase already refused below dark green
  ("relations-too-low"), so the system needs no revision; the news line says "<Minor> remains independent".
- **OC-29 (FR-1166).** The warning shows only when an ally of ours is at war with the offering power (FR-743 breaks
  exactly those alliances), naming them.
- **OC-31 (FR-1167).** Minors have no industry in the model: no word for them. Our view's Industry fact reads
  "Good, capacity 9[, 1st of 2]".
- **OC-20 (FR-1168): not built.** The rules give 139 trades yellow -> dark green only from a wiki page mixed with
  Imperialism II numbers (`[?]`, F11) and J13 did not measure the pace; noted and skipped.

## Red

`npx vitest run tests/engine/councilProjection.test.ts tests/engine/relationFixes.test.ts tests/ui/councilBallotMap.test.tsx tests/ui/relationScreens.test.tsx`
before the change: `Tests  24 failed | 2 passed (26)`: `interiorStrength is not a function`, `councilProjection is not a
function`, `expected [ 10, 40 ] to deeply equal [ undefined, undefined ]`, `expected [ 'j2', 'j9' ] ...`, `minor-3:
expected 25 to be 30`, Empire `{ ok: false }`, no group "Ballot map", Promised grants `+0 to be 1000`, no Warning, no
Industry fact. The 2 that passed already held (a 4-minor world: every other minor is the family; no ally at war: no
warning). FR-1158's tests were rewritten for the marker after the gating decision (they then passed on the marker code).

## Pins re-recorded (old -> new)

| Pin | File | Old -> new | Why |
|---|---|---|---|
| settled revision of a province map | `fortLevels`, `j8Market`, `portBlockade`, `depotOnPort`, `merchantInterception`, `oilRefinery`, `standingOffers`, `developerSave` (4), `townReplay` (2) | 'j9' -> 'j11' | marker |
| seed 7 T10 digest | `tests/store/randomMapReplay.test.ts` | 9859e94b... -> d81d7ab6... ("j9" kept as a substitution check) | marker |
| seed 7 T11 digest | same | eb7df0a0... -> f8a2f13c... (same) | marker |
| T11 / T40 historical save size | `tests/store/historicalSaveSize.test.ts` | 111981 -> 112146, 207670 -> 212591 | rank charts + marker |
| Large random-map save T40 | same | 254450 -> 260847 | rank charts + marker |
| v1 save from main, final size | same | 255140 -> 261701 | rank charts + marker |

Rule rewrites (not pins): FR-290's COUNCIL numbers (`council.test.ts`), FR-740's order check (`alliancesAndEmpire.test.ts`
engine and UI), FR-745 help and news lines, FR-416 Empire help and FR-418 Industry fact (`diplomacyDialog.test.tsx`),
FR-1070 Industry fact (`diplomacyG12.test.tsx`), FR-610 projection (`rankProjection.test.ts`). `tests/engine/sim/harness.ts`
takes `originalCouncil` and `turnLimit` (for T-053's probe). No protected row moved: `difficultyLevels`, `randomMaps`,
`m13Acceptance`, `m14Acceptance`, `scriptedScore` green in the full run.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1156 to FR-1167 covered | `npx vitest run tests/engine/councilProjection.test.ts tests/engine/relationFixes.test.ts tests/ui/councilBallotMap.test.tsx tests/ui/relationScreens.test.tsx tests/store/rankHistory.test.ts` | `councilProjection.test.ts (15 tests)`, `relationFixes.test.ts (4 tests)`, `relationScreens.test.tsx (6 tests)`, `rankHistory.test.ts (9 tests)`, `councilBallotMap.test.tsx (3 tests)`, `Tests  37 passed (37)` |
| T-053 measurements | probe of the 24 diplomat games x 3 levels (deleted after use) | live projection 21 / 12 / 6; original 40 turns 0 / 0 / 0; original 41 turns 21 / 9 / 8 |
| types | `npx tsc --noEmit` | no output, exit 0 |
| lint | `npm run lint` | no problems |
| full suite (once) | `npm test > /tmp/j5-full2.txt` | `Test Files  313 passed (313)`, `Tests  5913 passed (5913)` |
| e2e Council, Diplomacy | `npx playwright test e2e/m10-council.spec.ts e2e/g12-diplomacy.spec.ts e2e/m10-qa.spec.ts --trace off --workers=1` | `4 passed (1.1m)` |
| e2e Diplomacy, endgame, dialogs | `npx playwright test e2e/diplomacy-map.spec.ts e2e/m6-diplomacy.spec.ts e2e/m14-endgame.spec.ts e2e/m12-dialogs.spec.ts --trace off --workers=1` | `14 passed (50.1s)` |

e2e note: the runs used `NEXT_DIST_DIR=.next-e2e npx next dev --port 3135` (webpack) with `PW_REUSE_SERVER=1 PORT=3135`
and `PLAYWRIGHT_BROWSERS_PATH` pointing at a temp folder whose `chromium_headless_shell-1194/chrome-linux/headless_shell`
links to the installed headless shell 1243.

## Review fixes

Review gaps closed (tests plus one guard; no rule changes):

- FR-1159 marker kept by saves and replays: `councilProjection.test.ts` "the marker is kept by saves and replays" (save, readSave
  keeps `true` only, schedule 41 / 40, replay equals the game; removing the line in `sessionReplay.ts` makes it fail).
- FR-1158 / FR-1159 screens: new `tests/ui/originalCouncilUi.test.tsx` (How to play turns 41 and 81 / turn 41; Stats "Every 40 turns"
  and "Council: turn 41 (Spring 1825)"; dashboard Standing is the projection). `scriptedInfluence.test.ts`: planInfluence grants on
  turns 37-40, 77-80, 117-120 only, pact before the second meeting only, trade inputs open at turn 81 for a turn-121 last meeting.
- `relationFixes.test.ts` pins minorFamily ids by hand (Large seed 3, all 8 minors; continent minor-1 and minor-2), and a tie case
  built by giving minor-8 minor-6's capital tile (minor-6 first, list order reversed). No natural tie exists in these worlds.
- `diplomacySystem.ts` family gate now also `settlementRevision(w.state) !== "m18d"`. No test: no shipped world without provinces has
  minors, and a war cannot be placed there (`no-land-route`), so the guard is defensive, as the other gates.
- FR-1152 wording fixed to 23 country tabs (22 others and ours). ARCHITECTURE `council/council.ts` and `diplomacy/queries.ts` entries extended.

| Check | Command | Result |
|---|---|---|
| touched and related files | `npx vitest run` (15 files: councilProjection, relationFixes, scriptedInfluence, originalCouncilUi, originalWorldMap, newGameOptions, councilBallotMap, relationScreens, diplomacy*, computerSettings, statsPage, about, persistence, randomMapReplay) | `Test Files  15 passed (15)`, `Tests  302 passed (302)` |
| types, lint | `npx tsc --noEmit`, `npm run lint` | exit 0, no output |
