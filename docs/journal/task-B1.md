Size: M (night shift 2026-12-04, roadmap B1 "Port activity and blockade effects", branch `night-b1`)

# B1 — Port activity and blockade effects (FR-820 to FR-830)

Owner, review round 2 (2026-11-30): a port shows open or blockaded; a blockaded port stops overseas trade and goods through
it, rail reroutes to an open port; blockaders loot cargo and capture merchant ships; blockades wear ships down and a relief
sortie can break one. Rules 04 §3, 08 §6. Rows in `docs/requirements.md` "Port activity and blockade effects".

## Plan-lite

- Change: `engine/navy/ports.ts` (port state, trade port, wear, the three inferred numbers); `exposureOf` reroutes
  through the trade port; `settlePartners` loots a caught sale and captures a ship (own "prize" stream); the naval phase
  wears blockaders; `setFleetMission` mission `sortie`; rules revision "ports". UI: inline lighthouse on each port and
  coastal capital, Tile Info sea route, News prize text, Fleet panel "Relief sortie to X".
- Consumers: trade phase, naval phase, map tiles, Tile Info, News/Interceptions dialog, Fleet panel.
- Tests: FR-820/823/824/825/826/828/829/830 in `tests/engine/portBlockade.test.ts`; FR-821/822/827/829 in
  `tests/ui/portLighthouse.test.tsx`; FR-821/822 e2e `e2e/b1-port-blockade.spec.ts`.
- Verify: `npx vitest run tests/engine/portBlockade.test.ts tests/ui/portLighthouse.test.tsx`, then the full gate.
- Objection: FR-824 adds no new rule (FR-554 already reroutes land goods by rail and cuts fish); "stops overseas trade"
  is read as "merchants sail from another open port, else run the blockade at FR-668 odds", not a total stop, so
  computer games with blockades move little. The owner may want a hard stop.

Decisions (inferred, `docs/rules/gaps.md` D8): loot 1/2 of a caught sale (purchases are caught outbound, empty);
capture 1/4 per Blockade catch, at most one ship a carrier a turn, largest-hold type; wear 2 hull a turn, never below 1;
a sortie reaches a blockade of our own port the same turn and stays on Patrol. Patrol catches loot and capture nothing.

## Red

`npx vitest run tests/engine/portBlockade.test.ts` before `engine/navy/ports.ts` existed:
`Error: Failed to resolve import "@/engine/navy/ports"` — `Test Files 1 failed (1)`, `Tests no tests`.
The UI tests were written with the UI (not red first); each asserts text or attributes that did not exist before.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-820, 823 to 826, 828 to 830 | `npx vitest run tests/engine/portBlockade.test.ts` | `Tests 16 passed (16)` |
| FR-821, 822, 827, 829 (UI) | `npx vitest run tests/ui/portLighthouse.test.tsx` | `Tests 6 passed (6)` |
| FR-821, 822 e2e; FR-670 e2e unchanged | `PORT=3201 npx playwright test -c pw.local.config.ts e2e/b1-port-blockade.spec.ts e2e/m18r-interception.spec.ts` | `2 passed (28.1s)` |
| Gate: unit | `npm test` | `Test Files 260 passed (260)`, `Tests 5290 passed (5290)` (baseline 5268) |
| Gate: lint, types, build | `npm run lint`, `npx tsc --noEmit`, `npm run build` | all exit 0 |
| Gate: e2e | `PORT=3201 npx playwright test -c pw.local.config.ts --workers=2` | `212 passed (7.9m)` |
| Gate: perf | `npm run test:perf` | `Tests 3 passed (3)` |
| No protected result moved | sim pins (harness, continentScore, v2Trade40, navalCampaign, m13/m14 acceptance) unchanged; save sizes move by exactly -3 characters ("conquest" -> "ports"); replay digests re-pinned with the "conquest" step kept | `historicalSaveSize` T11 111693 -> 111690, T40 204558 -> 204555, Large 250525 -> 250522 |

First full e2e run failed 3: `look.spec` FR-346 counted the capital's lighthouse (0.326 > 0.3) and its station selector
matched the lighthouse's "Port: …" name; `m12-save` pinned "conquest". Fix: the lighthouse is named "Sea route open /
blockaded by X", the capital's is 6 × 9 off the drawing (2-9 now 30%), FR-346 counts it, the marker pin is "ports".

## Review fix round (2026-12-04)

1. A sortie now uses `sortieTargets` (`engine/navy/ports.ts`): outlets of our ports that are blockaded per FR-820, on the home berth's sea only; validation, the naval phase and the Fleet panel share it.
2. New tests: refused while another squadron is deployed or under way, from off a coast, with no warship; a lake port on another sea (5-2 next to a 4-2 lake) refused `invalid-site`; a river port (8-7, outlets 9-6 and 9-7) with one outlet open is green and offers no sortie (engine and Fleet panel); a weaker sortie (one Frigate on a Ship-of-the-Line) is beaten back and the blockade holds.
3. Red on the old code: the lake, river-port and Fleet-panel tests failed (`Tests 3 failed | 24 passed (27)`); fixed: `Tests 27 passed (27)`.
4. BACKLOG T-018: a computer blockade wears to 1 hull by T18 and stays on station (measured, seed 1).
5. FR-825 says that each caught sale, also a re-offer to the next Minor Nation, is looted.
