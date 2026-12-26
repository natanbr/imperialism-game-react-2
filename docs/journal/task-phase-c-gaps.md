# 2026-12-10 Phase C gaps from PR 126 ported to main (FR-1500 to FR-1503, NR-044)

Merged to main on 2026-12-26 with roadmap S4. Superseded since: the Offer Sheet is built (PR 179), so its design file, task C9 and card Q-40
were not brought over; the roadmap record changes below were passed to the roadmap's owner thread.

Branch `claude/phase-c-gaps` from `origin/main` `76676ba2`, worktree `.claude/worktrees/imperialism-game-revival-fee36d`.
PR 126 (`claude/phase-c-answers`, head `1d64e47`) built phase C on 2026-12-04 from the owner's own answers; main built
its own phase C on 2026-12-07 (PR 130, FR-900 to FR-917) from the cards' suggestions. Main's design and numbers stay;
PR 126's FR-880 to FR-884 code is not brought back. Gap by gap:

- **Windows file names (NR-044).** `components/city` held `CityView.tsx` beside `cityView.ts` and, since G3 to G6,
  `UnitGrid.tsx` beside `unitGrid.ts`; on Windows "./CityView" resolves `cityView.ts` first, so `npx tsc --noEmit`
  failed (TS1149, TS2305; the 2026-12-08 entry saw the first). Re-applied e920bd3 (`cityLayout.ts`) and renamed the
  unit grid's data `unitGridView.ts`; a tooling test now fails on any such pair.
- **Demo scouting (FR-1500).** The owner's Q-04 answer: "Estimates, for real game, keep for debug mode". On Demo the
  estimate is 100 percent; "Exact count on the Demo level." when the helpers alone would not make it exact. NR-041,
  FR-900 and FR-902 amended; the m18l e2e reads Normal rough and Demo exact (updated, not run here).
- **Auto-subsidy and trade barriers (FR-1501).** Main had PR 126's bug: `favouriteSubsidyStep` ranked a rival the
  trade phase skips (no consulate, at war, a boycott). At the start no Great Power holds a consulate in a minor, so
  Valdoria at 30 points in Arvelia made the button answer 75% though we already deal first at none. Fixed as
  `settlePartnerTrade` and `scriptedInfluence` already do; only the human's button reads it, so no computer behaviour
  moves. `favouritePartner` stays the ranking's first, barred or not: the computer's consulate plan reads it and has the
  same blind spot, logged as BACKLOG T-090 with how often it arises, not fixed (it would move protected results).
- **The Diplomacy band agrees with the button (FR-1503, review).** The Information band said "Most favoured trading
  nation: Valdoria" while the button said "Favoured partner: None". The band now names `firstOpenPartner`, the first
  in the ranking that may trade with the minor; with none open (no consulate anywhere, as at the start) the ranking's
  first, as before. UI only.
- **A General in scouting: not ported.** PR 126's fix (65cd9e6, 4b4803c) corrected where its General bonus counted.
  Main counts no General at all, on purpose ("A General nearby does not help yet", `task-C2.md`, gaps.md D9), so it
  cannot have that bug. Rules 08 §8 says a General nearby improves accuracy, so this stays a gap for the owner.
- **Records.** Q-04, Q-05, Q-06, Q-09, Q-13 and Q-14 on the roadmap now quote the owner's answers of 2026-12-04 (main
  had them as suggestions taken on 2026-12-07 after four days open; Q-05, Q-06, Q-09 and Q-13 are the options main built). Q-14 was "Both follow the original game for now", so the
  Offer Sheet is back: `docs/specs/c9-offer-sheet.md` (from PR 126, fitted to main's rows and files; the trade phase it
  changes is unchanged since then), row FR-1502, task C9 (todo, 10 h), card Q-40 (A2 the original's pause, suggested,
  or B answers in advance). The requirements' C2 and C8 intros say the same.
- **Q-07 open again, for the owner.** PR 126 also records Q-07 as "Keep the short line as built; Details stays the
  Board's second tab" (2026-12-04; PR 126's C3: "no change needed"); main built the suggestion instead (new wording,
  Details under the Board, no tab: FR-905 to FR-907). The card now quotes his answer, says what main built and asks
  which stays (suggestion: his answer); FR-905, FR-906 and task C3 point to it. Code unchanged.
- **Review fixes.** Main's PR 149 (the Military tab, merged the same day) took FR-1104 to FR-1106, so this port's rows
  are FR-1500 to FR-1502 (no branch uses FR-1500 or above). FR-1055 names `unitGridView.ts`; the Q-04 answer reads
  "fogged on every level but Demo"; the scouting rules and the C2 and C8 test headers quote the owner's answers, not
  the suggestions. Old journal entries that say "taken with its suggestion" stay as written: they are history, and
  this entry corrects them. To merge: `git merge-tree` with `origin/main` `0310b7da` conflicts only in
  `docs/requirements.md` (both add rows at the end); `worldMapView.ts` merges cleanly.

| Claim | Command | Result (quoted) |
|---|---|---|
| NR-044 red on main | `npx vitest run tests/tooling/moduleCasing.test.ts` with `cityView.ts` restored | "src\app\components\city: CityView, cityView", "UnitGrid, unitGrid"; 1 failed |
| FR-1500 red | `npx vitest run tests/engine/scoutingEstimate.test.ts tests/ui/scoutingEstimate.test.tsx` before the change | "Tests 7 failed \| 24 passed (31)" |
| FR-1501 red | `npx vitest run tests/engine/autoSubsidy.test.ts tests/ui/autoSubsidy.test.tsx` before the fix | "Tests 6 failed \| 23 passed (29)" |
| types | `npx tsc --noEmit` | exit 0 (was TS1149, TS2305 on Windows) |
| lint | `npm run lint` | exit 0 |
| touched files | `npx vitest run` on the 12 touched test files | "Test Files 12 passed (12)", "Tests 186 passed (186)" |
| tests/ui | `npx vitest run tests/ui` | "Test Files 131 passed (131)", "Tests 1923 passed (1923)" |
| tests/engine, tests/tooling | `npx vitest run tests/engine tests/tooling` | "Test Files 152 passed (152)", "Tests 3720 passed (3720)" |
| FR-1503 red (review) | `npx vitest run tests/ui/autoSubsidy.test.tsx` before the fix | "Tests 3 failed \| 15 passed (18)" |
| FR-1503 green | `npx vitest run tests/ui/autoSubsidy.test.tsx tests/ui/diplomacyG12.test.tsx tests/engine/autoSubsidy.test.ts` | "Test Files 3 passed (3)", "Tests 67 passed (67)" |
| T-090 and FR-1503 counts | scratch probe: `runGame` with `observe`, 4 continent games with the diplomat, then 16 more (idle, Random 3 and 4 Great Powers), not committed | the counts in BACKLOG T-090 and row FR-1503 |
| types after review | `npx tsc --noEmit` | exit 0 |
| lint after review | `npm run lint` | exit 0 |
| full unit suite after review | `npm test` on `9dd0f350` plus the review's comment-only edits (code final) | "Test Files 301 passed (301)", "Tests 5835 passed (5835)" |
