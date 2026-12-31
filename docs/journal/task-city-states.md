# Task: Upgrade asks first; mills and workshops at work and idle (2026-12-30, branch `claude/project-thread-lwaq59`)

Size: M (FR-1720 to FR-1724; FR-1725 to FR-1739 free). Owner: "when clicking upgrade I expect (similar to original game) another
popup showing the needed materials for upgrade + accept or deny options" and "the original artwork included different states for
working and non working mills and workshops in the city revisit it". View only: no order, rule or save changed.

- Finding: the states were in the animated city of 2026-12-07 (V3), on the owner's computer only
  (`exports/Imperialism-Animated-City-Demo-2026-12-07-v3.zip`). It is another painting and exists for the largest city alone, so
  it cannot be laid over the set the City draws at four sizes. Its rule and its looks (screened lamplight, stock hidden, smoke)
  are taken over, the pictures made anew from the set's own patches.
- Change: `cityStates.ts` asks `planProduction` what will be made this turn and lays one picture over each patch.
- Differs from V3: raw materials (logs, coal, bales) and tools stay when idle, the empty drying racks go. The largest Clothing
  Factory's goods hang inside its shed and stay; its idle state is dark windows and no smoke.
- Consumers: `CityView`, `cityArtPreload` (60 small files more, 0.3 MB, after the first input), every City popup's Upgrade.
- Objection: a site that is ordered but short of goods shows idle, which may surprise; it is the honest answer to "will it work".

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Old rules red | `npx vitest run` on the City's four files after the wiring | "4 failed \| 95 passed (99)": preload list, art-ready and "no animation", amended |
| States, files on disk, smoke, question | the same files and `cityStates.test.tsx` | "Tests 106 passed (106)" |
| All interface tests | `npx vitest run tests/ui` | "Tests 2183 passed (2183)" |
| In the browser, four sizes, both states | `npx playwright test` g1, g8 and city-states specs | "20 passed" |
| Window pictures | `e2e/pictures.spec.ts` | "1 passed" (City 0.85% off); city and lumber-mill recorded again |
| Seen | every site and size at 2x beside the V3 picture | project files, screens/2026-12-30-city-states/ |
