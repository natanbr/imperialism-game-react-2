# S4: tests that pass on Windows and run by themselves (2026-12-26)

Size M. Roadmap S4; owner 2026-12-25: "re-evaluate test plan". NR-044 (from PR 150), NR-045.

- PR 150 is merged in here. Still needed from it: the two renames (`cityView.ts` to `cityLayout.ts`, `unitGrid.ts` to
  `unitGridView.ts`) and the test that fails on any such pair; exact scouting on the Demo level (owner's Q-04 answer,
  FR-1500); no barred rival in the subsidy advice and the Diplomacy band (FR-1501, FR-1503); the owner's own answers in the
  requirements. Dropped: the Offer Sheet design (built in PR 179) and its `roadmap.json` changes (that file has one owner now).
- `.github/workflows/checks.yml` runs lint, types and build, the unit tests on Linux and Windows, the long simulations and the
  browser tests on each pull request and on `main`.
- Objection: a pull request now waits for the slowest job. The jobs run side by side, so that is one browser part.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit tests | `npx vitest run --exclude "tests/engine/sim/**"` | "Test Files 342 passed (342)", "Tests 6152 passed (6152)" |
| Windows and Linux on GitHub | the checks of PR 184 | 10 of 10 "success" |
