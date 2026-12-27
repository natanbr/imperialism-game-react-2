# Task: the prospector told apart (2026-12-27, branch `claude/project-thread-djmruu`)

Size: S (FR-1630; FR-1631 to FR-1639 free). Owner: "can we generate icon for prospector current icon is not working for me it's
too confusing with other". Art only.

- Cause: at map size he shared the pickaxe with the miner and the brown hat and build with the rancher.
- Change: `workers/prospector.png` is the pack's own man with the pickaxe taken out and the pack's magnifying glass
  (`map-ui/job-prospect.png`, the "prospecting" mark) in his raised hand. Same file name, so the map, the University, the
  lists and the prospect cursor all follow.
- Objection: it is edited from two pack pictures, not newly painted. A painted one can replace the file at any time.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Red with the old picture | `npx vitest run tests/ui/civilianFigures.test.ts` | "expected 0 to be greater than or equal to 30", "1 failed, 7 passed (8)" |
| Green after | the same, with inkArt, pictureLoading, listArt and tileCursor | the first run failed on four checksums in `ink-and-wash-SHA256SUMS.txt`; once they were updated, inkArt "Tests 32 passed (32)", the other files had passed |
| Drawn in the game | pictures, civilian-size, cursor-icons and look specs | "12 passed", opening map picture re-recorded |
| Types and lint | `npx tsc --noEmit`, `npm run lint` | no output, no warnings |
