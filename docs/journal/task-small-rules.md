# R1, R2: the original's small rules and credit from the start (2026-12-26)

Size L. Roadmap R1 and R2 (OC-12, 13, 20, 21, 23, 24, 25, 35, 36). FR-1560 to FR-1569, BACKLOG T-076 to T-079.

- Six rules that would change a running game sit in one list, `GameState.originalRules`, so each can be measured and switched
  alone. The other three (Capitol upgrade, prospecting abroad, single cans) only allow more, so they need no switch.
- On: "open-credit", "colony-prices", "minor-mines". Off: "capital-ring" (nobody has seen it in the original yet),
  "slow-relations" (breaks Normal and Hard), "random-events" (a protected floor one game under its bar).
- The backlog had two rules wrong: the Capitol upgrade has no Order and no cost (it comes with a conquered capital), and
  the minors' offers count tiles, not levels, so level 0 mines move nothing.
- Objection: with credit open the frozen diplomat wins 23 of 24 on Easy, one over the band. Kept on, because a person could
  already open the line on turn 1 with one press; the protected sims keep playing a person who pays cash (T-076).
- Inferred, no source: the recipe of a single can, 3 trades a relation point, 1 in 40 for each random event.
- The interest (3% or 6% against "12%" on the original's line) waits for the live check S3.

- Review (one reviewer): 8 findings, all fixed: a map click now sends the Prospector abroad to search, land it may not
  enter is still viewed on a click, the food popup shows the single can, the food forecast keeps a random accident secret,
  a replay position's rules are cleaned too, and the browser tests follow the new rules.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Levels per rule | 24 diplomat and 8 idle games a level, each rule on alone | table in BACKLOG T-076; "unsound 0" in every row |
| Protected games | `npx vitest run tests/engine/sim` files, one by one | m13 "42 passed", m14 "6 passed", randomMaps "73 passed", difficultyLevels "9 passed", naval "50 passed" and "4 passed" |
| Units before the review | `npx vitest run --exclude "tests/engine/sim/**"` | "Test Files 343 passed (343)", "Tests 6170 passed (6170)" |
| Views, saves and the rules after it | `npx vitest run tests/engine/smallOriginalRules.test.ts tests/ui tests/store tests/engine/developer tests/tooling` | "Tests 2437 passed (2437)" |
| Browser tests | `npx playwright test` on the production build | "5 failed, 259 passed"; the 5 jump a save to a later turn, fixed as saves older than the credit line, their three files then "24 passed" |
| Time limits | `npm run test:perf`, alone | "Tests 5 passed (5)" |
| All checks | GitHub, pull request 187 | shown on the pull request, which merges only when green |
