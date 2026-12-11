# Task J1: Paddlewheeler and Freighter, then the later warships (2026-12-11, branch `wt-j1`)

Summary for "Resuming here" (3 lines):
- **J1 later ships** on `wt-j1` (2026-12-11, roadmap J1, OC-03, FR-1171 to FR-1179): the Shipyard (City grid and Capital rows) offers the Paddlewheeler (8 holds) and Raider with Paddlewheels, Ironclad, Advanced Ironclad, Freighter and Armoured Cruiser, Battle Cruiser and Dreadnought with their technologies, manual stats, steel and coal charged; costs but the Paddlewheeler's and Raider's inferred (gaps D2, H7 open); tech texts name them; the pack's own pictures.
- No rules revision (no old game could order them, the computer owns none of the five technologies in 40 turns); no pin moved. Not built: scrapping obsolete ships, the computer's use of the new ships (BACKLOG T-056). [Entry](journal/task-J1.md)

Size: M

## Plan-lite

- Change: `definisions/ships.ts` gains the Paddlewheeler, Freighter and six warships (stats from rules 08 §6, costs from 06 §3 / 08 §6 or inferred), `shipCost` / `shipTechnology`; `setShipyard` validates and charges every material (armaments, lumber, fabric, steel, coal) and every ship's technology; five technology texts; the City grid and Capital rows list each ship once its technology is owned; `SHIP_ART` uses the pack's eight later ship pictures; a captured merchant may be a Paddlewheeler or Freighter after the three sailing ships.
- Consumers: `shipyardOrders.ts` (validate/apply), `shipyardSystem.ts` (commissions every `WARSHIP_TYPES`, unchanged code), `city/unitGrid.ts`, `capital/ShipyardPanel.tsx`, `art/inkArt.ts`, `settlePartners.ts` capture order, `validate.ts` (pre-M16 saves).
- Tests: FR-1171 Paddlewheeler tech, cost, refund, 8 holds next turn, steel short; FR-1172 Freighter; FR-1173/1174 each warship's stats, tech refusal, exact cost, commissioned ship; FR-1175 coal short, Frigate writes no steel/coal key, pre-M16 refusal; FR-1176 texts; FR-1177 grid order per technology, Paddlewheeler/Dreadnought info, Capital rows; FR-1178 a Paddlewheeler captured.
- Verify: `npx vitest run tests/engine/laterShips.test.ts tests/ui/shipyardGrid.test.tsx tests/ui/inkArt.test.ts`, then `npm test`.
- Objection: the inferred costs (Freighter 12 holds, 8 steel + 10 coal; warships' armaments 5 to 12 and steel 4 to 12) are guesses a Shipyard video would settle; they set the landing allowance and score of the later warships. Second: obsolete ships are neither scrapped nor locked (rules 08 §6), so a player may keep building Frigates after Marine Engineering; deferred with T-056 because scrapping would strip the computer's only warship type.

Decisions (defaults, no owner answer needed):
- No rules revision "j1": before J1 every order for these ships was refused (`invalid-target`), the UI never offered them, and no computer builds them, so no saved game's outcome changes. Measured: the computer owns none of the five ship technologies after 40 turns (18 games, BACKLOG T-056).
- Merchant rows in the Capital keep their short refusal wording ("Needs 4 lumber (3)"); warship rows and the City grid name every material short.
- Pictures: every later ship already exists in the pack (`navy/paddlewheeler.png` ... `navy/dreadnought.png`), so no stand-in; `docs/art/missing-art.md` section 5 row marked done.

## Red tests (before the implementation)

`npx vitest run tests/engine/laterShips.test.ts`: `Tests  13 failed | 2 passed (15)`; failures: `expected ... 'missing-technology' ...` (the ship unknown: `invalid-target`), `WARSHIPS[key]` undefined, `expected 'Historical unlocks: Raider and large …' to be 'Unlocks the Paddlewheeler (8 holds) a…'`, `expected 0 to be greater than 0` (no steamer captured). The two passing ones are guards (a Frigate writes no new key; pre-M16 refusal).

`npx vitest run tests/ui/shipyardGrid.test.tsx` (after the definitions, before the UI): `Tests  15 failed | 2 passed (17)` (`SHIP_ART` had no picture for the new keys, the grid did not list them).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1171 to FR-1176, FR-1178 | `npx vitest run tests/engine/laterShips.test.ts` | `Tests  15 passed (15)` |
| FR-1177 and FR-1061/FR-1063 unchanged; art split | `npx vitest run tests/engine/laterShips.test.ts tests/ui/shipyardGrid.test.tsx tests/ui/inkArt.test.ts` | `Test Files  3 passed (3)`, `Tests  64 passed (64)` |
| Shipyard, navy, capital, blockade, score, AI navy tests unchanged | 24 related files (shipyard, navalFleet, validate, capitalDialog, portBlockade, scoreSheet, computerNavyArmy, navalDefence, demoStart, squadronPanel, fleetOnMap, nextUnit, seaMap, seaVoyage, tileOffers, navalBlockade, seaVoyages, scriptedTrade, riverTransport, technology tests) | `Test Files  24 passed (24)`, `Tests  515 passed (515)` |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Lint | `npm run lint` | no problems |
| Full suite, no pin or protected sim moved | `npm test` | `Test Files  316 passed (316)`, `Tests  5967 passed (5967)` |
| E2E on the Shipyard and Capital screens | `npx playwright test -c pw.local.config.ts e2e/g3-shipyard.spec.ts e2e/m16-ship-unlock.spec.ts e2e/m18-capital.spec.ts e2e/m15-people-ships.spec.ts --trace off --workers=1` (webpack `next dev` on port 3471, memory recipe for the browser) | `16 passed (1.2m)` |

Pins re-recorded: one, `tests/ui/inkArt.test.ts` FR-318 unused list length `13 - 5 + 16 - 7 - 8 + 9 + 1` -> `13 - 5 - 8 + 16 - 7 - 8 + 9 + 1` (the eight later ship pictures are used now). No digest, sim floor or save pin moved.

Left undone: scrapping of obsolete ships and locking older types (FR-1179, T-056); the computer's use of the new ships (T-056); Shipyard card numbers for D2 and H7 remain open in the rules files (not edited: rules research only).
