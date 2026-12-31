# The Transport screen as the original's book (2026-12-30)

Size: M. Owner: "transportation screen is very confusing. stay closer to original game they already figured it out. the
'auto' part is not clear, and also it not clear how many available to transport and how many it's being currently
transported out of total".

- **Change:** `TransportAllocationModal.tsx`, `Transport.module.css`, `useTransportAllocations.ts`, `commodityKinds.ts`.
  Two pages in the original's order (screen `original/16`), "carried / available" on every row, the cars in use at the foot.
- **Why no "Auto":** the engine's plan still has set and automatic commodities (FR-389), but the screen writes it so that
  nobody needs to know. A row at its full amount is left out of the plan and so grows with its farms; a row below it is
  set at what it reads. A change therefore never moves another row. Before, raising one row quietly lowered automatic ones.
- **Consequence:** once a player has moved a slider while cars were short, new cars stay free until used, as in the
  original; the foot says how many are free and offers "Fill the cars".
- **Kept from earlier owner requests:** stock and use per turn (now words), the green, yellow and red need line, "Feed
  workers first" (Q-13).
- **Differences from the original:** names beside the pictures; no Fuel row (ours is never shipped); no "Transport" and
  "Ledger" page titles.
- `Objection:` seventeen fixed rows show more than a new game needs; the original does the same, and a good keeps its place.

| Claim | Command | Result (quoted) |
|---|---|---|
| Screen, plan, forecast | `npx vitest run tests/ui` | 2 failed of 2161 (colour tokens, `money`), both fixed and re-run: `Tests 79 passed (79)` |
| In the browser | `npx playwright test` on the 10 specs that open the screen | `34 passed (3.2m)` |
| Look | `e2e/pictures/transport.png` updated on purpose | `1 passed` |
