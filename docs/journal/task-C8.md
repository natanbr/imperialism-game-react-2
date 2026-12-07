# Task C8: Foreign Minister auto-subsidy (2026-12-07, branch `wt-c8`)

Size: M (one system: the Trade policies tab of the Board of Trade, with one pure read in the partners market).

Owner decision Q-14 was taken with its suggested option "Auto-subsidy only": no Offer Sheet (rules 11 section 1.1 stays
out, archived Q118), no new engine rule, no turn-loop change.

## Plan-lite

- Change: `favouriteSubsidyStep(state, nationId, minorId)` in `engine/market/partners.ts` (FR-914) tries the subsidy
  steps None, 5% ... 100% with our own subsidy set to each, on the existing `partnerRanking` (points + subsidy / 2, ties
  in the FR-401 order), and returns the first that puts us first, else 100; `autoSubsidyStep` reads it on
  `diplomacyAfterThisTurn` (FR-915). `tradePolicyRows` gives each Minor Nation row in the partners market a `minister`
  step (one of the row's existing steps, so its order and refusal are the existing `setTradePolicy` and FR-162 text);
  `TradePolicies` draws a "Favoured partner: N%" button under the steps (FR-916); a Ctrl-click or Cmd-click on a
  Minor Nation on the map, on its label, or on its List row's name sends the same order (FR-917).
- Consumers: the Board of Trade's Trade policies tab (Map bar and List). The Diplomacy screen's map reuses
  `TradePolicyMap` without the new optional prop, so it is unchanged.
- Test rows: FR-914 tie lost (Arvelia, 25%) and tie won (Pellis, 10%), already favoured (None, also with 50% in force),
  lowering (50% in force, 10% needed), none suffices and no entry (100%), a sweep of 121 point gaps at both minors (the
  step makes us favoured and the step below does not), frozen input, index exports; FR-915 a grant queued this turn
  counts, a rival's subsidy queued this turn does not; FR-916 the button's text, description and order, nothing for the
  step in force, the boycott kept, disabled with the consulate refusal, absent for a Great Power and in the world
  market; FR-917 Ctrl-click and Cmd-click on the map and label send it, a plain click only selects, a Great Power and a
  refused step send nothing, Ctrl-click on the List row name.
- Verify: `npx vitest run tests/engine/autoSubsidy.test.ts tests/ui/autoSubsidy.test.tsx`, the touched suites, then
  `npm test`, `npx eslint . --ignore-pattern '.claude/**'`, `npx tsc --noEmit`.
- Objection: the favoured-partner formula is the remake's (gaps A3), so the step is exact for this game but may be one
  step off the original's; and the computer sets its subsidies after ours (rules 06 section 7.3), so the step can be
  outbid next turn. Both are what Q-14's card said; the button reads only what we may know (FR-497).

## Decisions

- None counts as a step: when we are already favoured without a subsidy the Minister sets None (and so lowers a larger
  subsidy in force). The rules say "the smallest subsidy that makes you favourite"; spending nothing is the smallest.
  Objection: the original may never lower a subsidy on Ctrl-click; unknown, and lowering is the cheaper reading.
- The original picks a step first and then Ctrl-clicks; here there is no "chosen step" (each row has its steps), so the
  Ctrl-click needs no step chosen and the button names the step it will set.
- Cmd-click counts as Ctrl-click (a Mac's Ctrl-click opens the context menu).

## Red (tests first)

- `npx vitest run tests/engine/autoSubsidy.test.ts` before the engine change: `11 failed | 1 passed (12)`, each
  `TypeError: (0 , favouriteSubsidyStep) is not a function` (the one green test pins the seed-1 tie orders the others
  rely on). After the first implementation one test failed on its own fixture (a grant needs an embassy:
  `reason: "needs-embassy"`); the fixture now gives the embassy.
- `npx vitest run tests/ui/autoSubsidy.test.tsx` before the UI change: `Tests 8 failed | 2 passed (10)` (the two green
  ones assert that nothing is sent: a Ctrl-click on a Great Power, and without a consulate). The world-market case was
  later moved from a render to the view model, since the world market opens a different screen with no tabs.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-914, FR-915 covered | `npx vitest run tests/engine/autoSubsidy.test.ts` | `Tests 12 passed (12)` |
| FR-916, FR-917 covered, touched suites unchanged | `npx vitest run tests/ui/autoSubsidy.test.tsx tests/engine/autoSubsidy.test.ts tests/ui/boardOfTradeTabs.test.tsx tests/ui/tradePolicyMapModes.test.tsx tests/ui/tradePolicyMapView.test.ts tests/ui/boardOfTrade.test.tsx tests/engine/partnerMarket.test.ts` | `Test Files 7 passed (7)` / `Tests 211 passed (211)` |
| Full suite | `npm test` | `Test Files 271 passed (271)` / `Tests 5404 passed (5404)` |
| Lint | `npx eslint . --ignore-pattern '.claude/**'` | exit 0, no output |
| Types | `npx tsc --noEmit` | exit 0, no output |
| No protected result moved | `npm test` (every pin, digest and sim test unchanged and green) | no test file outside the two new ones changed |

Not run in this task (orchestrator's gate): `npm run build`, Playwright, `npm run test:perf`, the app screenshot.
