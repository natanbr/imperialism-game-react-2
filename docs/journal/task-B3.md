# Task B3: era-3 regiments (2026-12-04, night shift, branch `night-b3`)

Size: M (one system: the regiment table, its two orders and two views).

## Plan-lite

- Change: the nine era-3 types (rules 08 section 1, in-game names of section 7) with their technology links, Fuel as
  the era-3 third input (4 each, inferred), heavy cavalry that never entrenches, Fuel in the Armoury and the Army
  screen's upgrade label, the pack's era-3 figures and the four technology texts.
- Consumers: `setRecruitment` and `setUpgrade` (validation and payment), `upgradeSystem` (free Conscripts), the
  Armoury view, the Army screen, `inkArt`, the Technology screen's texts.
- Test rows: FR-860 table rows, 27 types, defence change, Saboteurs not recruitable; FR-861 Fuel taken, given back,
  refused, untouched for older types, paid on upgrade and refunded; FR-862 best type, upgrades, Conscripts, start
  technologies and the computer's lists unchanged; FR-863 Armor does not entrench; FR-864 Armoury cost and At hand
  lines, "Not enough fuel", the upgrade label (unit and e2e); FR-865 pictures and technology texts.
- Verify: `npx vitest run tests/engine/era3Regiments.test.ts tests/ui/era3Armoury.test.tsx tests/ui/inkArt.test.ts`,
  then the full gate.
- Objection: a replay of an old save's turn in which the human already owned Machine Guns now turns its militia into
  Conscripts (no new rules revision: adding one would move every save digest pin). Machine Guns costs $100,000 and the
  computer buys no technology, so no pinned save has it.

## Decisions (inferred, for the owner)

- Cash: Rangers and Infantry $3,000, Machine Gunners and Mech. Infantry $5,000, Railroad Guns $7,000 (guide-derived,
  rules 08 section 7.1); Armor $9,000 and Mech. Artillery $5,000 are screen values. All trained, no horse.
- Saboteurs: $9,000 and an expert worker, no source (the engineers' line $5,000, $7,000). Not recruitable (Q31).
- Fuel 4 for every non-militia era-3 type (the rules' hypothesis; two screens show 4).
- Armor (heavy cavalry) never entrenches although the manual prints 20 (25); Mech. Infantry 10 (12) does entrench.
- Dynamite is a start technology (NR-015), so the Saboteurs are "unlocked" from turn 1; nobody can recruit them.

## Red (tests first)

`npx vitest run tests/engine/era3Regiments.test.ts tests/ui/era3Armoury.test.tsx` before the change:
`Tests 15 failed | 4 passed (19)` (the 4 green ones assert what must not change: era-1 warehouse untouched, the start
technologies and the computer's lists, Saboteurs and Conscripts refused in the Armoury, era-1 cards without Fuel).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-860 to FR-865 covered (unit) | `npx vitest run tests/engine/era3Regiments.test.ts tests/ui/era3Armoury.test.tsx` | `Tests 19 passed (19)` |
| FR-865 pictures | `npx vitest run tests/ui/inkArt.test.ts` | `Tests 31 passed (31)` |
| Unit suite, no pin moved | `flock /tmp/imp-gate.lock npm test` | `Test Files 260 passed (260)`, `Tests 5287 passed (5287)` |
| Lint | `npm run lint` | no output (clean) |
| Types | `npx tsc --noEmit` | no output (clean) |
| Build | `flock /tmp/imp-gate.lock npm run build` | `✓ Compiled successfully` |
| FR-864 e2e | `PORT=3203 npx playwright test -c pw.local.config.ts e2e/b3-era3.spec.ts e2e/m8-armies.spec.ts` | `2 passed (36.2s)` |
| Playwright suite | `PORT=3203 flock /tmp/imp-gate.lock npx playwright test -c pw.local.config.ts --workers=2 --trace off` | `212 passed (7.7m)` |
| Perf | `flock /tmp/imp-gate.lock npm run test:perf` | `Tests 3 passed (3)` |

## Computer player

Its recruit code walks two fixed era-1 lists (`SCRIPTED_WAR`), not "best type per category", so it never picks an
era-3 type and stays as it was. Logged under BACKLOG T-007 (no new T-id); recruiting era 3 is roadmap D4.
