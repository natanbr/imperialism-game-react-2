# Task C2: Scouting Report estimates (2026-12-07, branch `wt-c2`)

Size: M (one system: the Scouting Report's read, its view and its dialog).

## Plan-lite

- Change: owner decision Q-04 taken with its suggestion ("Fog it like the original, and keep 'a squadron must lie off
  the province' for ships"). A pure engine read `scoutingEstimate(state, viewerId, provinceId)` beside FR-650's
  `scoutingReport`: each foreign regiment's type is made out at a percent chance (40 base, +20 consulate or +30 embassy
  in the owner, +30 our squadron lying off the province, cap 100), the rest a range of units of unknown type (2 wide
  rough, 1 good, 0 exact); drawn from `createTurnRng` keyed by `fnv1a32("scouting|viewer|province")`, so it is the same
  per seed, turn, viewer and province and takes nothing from the game's streams. Numbers in
  `src/app/definisions/scoutingRules.ts`.
- Consumers: `scoutingView` (Tile Info's Scouting Report dialog: forces lines, unknown range, accuracy line). The
  Attack preview, `scoutingReport` and the computer players are untouched (they keep exact defenders, card Q32).
- Test rows: FR-900 percent per combination, start embassies of two Great Powers, ship alone, share made out near the
  chance over 200 turns, never above the truth, exact equals `scoutingReport`; FR-901 range width per grade, truth
  inside, empty province "up to 2", no estimate without an observer; FR-902 same estimate for same seed/turn (and in
  Demo), no `Math.random`, redraw on new seed or turn, sharper is a superset, queued rival Orders change nothing;
  FR-903 unknown-units wording, rough/good/exact lines, accessible description, "No army forces seen." only when exact;
  FR-904 deep-frozen state unchanged, the next turn equal, the exact report still equals the defenders.
- Verify: `npx vitest run tests/engine/scoutingEstimate.test.ts tests/ui/scoutingEstimate.test.tsx
  tests/ui/scoutingReport.test.tsx`, then `npm test`, eslint, `tsc`.
- Objection: the Attack preview still lists the defenders exactly (card Q32), so a player who opens Attack learns what
  the fogged report hides. Q-04 asked only to fog the Scouting Report; fogging the preview would move FR-230's tests
  and the computer's FR-497 reads and is a separate owner decision.

## Decisions (inferred, for the owner; gaps.md D9)

- 40% per regiment from a bordering garrison or army; +20 a consulate, +30 an embassy (the embassy holds the consulate,
  not added to it); +30 a squadron of ours lying off the province (also when the squadron is the estimator); cap 100.
  So a minor from a garrison is rough (40), two Great Powers with their start embassies are good (70), a squadron alone
  is good (70), an embassy and a squadron are exact.
- Below 60 "Rough estimate", from 60 "Good estimate", at 100 "Exact count". Unknown range 2 / 1 / 0 wide; its low end
  is the hidden number less a drawn 0 to the width, never below 0.
- A General nearby (rules 08 §8) does not help yet.
- FR-650's engine `scoutingReport` keeps exact counts (availability and estimator rest on it); only the dialog shows the
  estimate. The FR-650 UI tests that asserted exact lines are sharpened to an exact estimate (embassy and squadron), and
  the default case now pins seed 1, turn 1: "1 Minuteman", "1 to 3 units of unknown type".

## Red (tests first)

`npx vitest run tests/engine/scoutingEstimate.test.ts` with a stub returning undefined: `Tests 10 failed | 5 passed (15)`
(the 5 green ones assert what must not change or the cases without an estimate: no report far away, same read twice,
queued orders, frozen state, next turn).
`npx vitest run tests/ui/scoutingEstimate.test.tsx` before the view: `Tests 6 failed (6)`
(`unknownUnitsText is not a function`, no `scouting-accuracy` line, no accuracy in the view).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-900 to FR-902, FR-904 covered | `npx vitest run tests/engine/scoutingEstimate.test.ts` | `Tests 15 passed (15)` |
| FR-903, FR-650 dialog, Attack dialog, Tile Info | `npx vitest run tests/engine/scoutingEstimate.test.ts tests/ui/scoutingEstimate.test.tsx tests/ui/scoutingReport.test.tsx tests/engine/scoutingReport.test.ts tests/ui/attackDialog.test.tsx tests/ui/minorTiles.test.tsx` | `Test Files 6 passed (6)`, `Tests 91 passed (91)` |
| Unit suite, no pin moved | `npm test` | `Test Files 271 passed (271)`, `Tests 5402 passed (5402)` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | no output (exit 0) |
| Types | `npx tsc --noEmit` | no output (exit 0) |
| e2e | `e2e/m18l-screens.spec.ts` updated to the seed 1 rough estimate and the accuracy line | not run here (no Playwright browser in this worktree's machine) |

No protected result moved: no sim pin, save digest or FR-597 record changed (the estimate is a read with its own keyed
generator, and no system or computer player calls it).
