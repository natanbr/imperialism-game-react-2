# Task G7: the Warehouse like the original; its source notes to the Foreign Office (2026-12-09, branch `wt-g7`)

Size: M (roadmap G7; owner feedback `docs/report/feedback/2026-12-09/README.md`, the original Warehouse `07`;
FR-1064 to FR-1066). Branch `wt-g7`, on top of the G3/G4 integration `0378bde`.

## Outcome

- **One Warehouse on the banner (FR-1064):** `WarehouseModal.tsx` stays the one Warehouse (the City's Warehouse picture,
  the top bar's "Open Warehouse" and the Capital's Warehouse button all set `isWarehouseOpen`) and now draws the City
  popups' frame (`city.buildingDialog`, 820 px) and `city/BuildingBanner.tsx` (warehouse picture at 48 px, "Warehouse",
  "Close Warehouse"; no Level or Upgrade). No cash line, no labour row, no card. The title lost "— <nation>" (the banners
  name only the building; the top bar names the nation).
- **The original's layout (FR-1065):** `warehouseView.ts` (no React) holds six sections by production chain in the
  original's order: Cloth (Cotton, Wool | Fabric | Clothing), Wood (Timber | Lumber, Paper | Furniture), Metal (Iron Ore,
  Coal | Steel | Hardware, Armaments), Food (Grain, Fruit, Fish, Livestock | Canned Food), then Oil (Oil | Fuel) and
  Horses side by side in the last band, as `07` has two boxes there. In a band the resources stand at the left (two
  columns), the materials in the middle, the finished goods at the right. Each good: its `goods/` picture at 48 px, its
  name small and muted at the picture's right, its count at 22 px bold under the name. Bands are divided by a rule, no
  frame. The whole popup fits 1440x900 without scrolling (e2e).
- **Source notes to the Foreign Office (FR-1066):** the "selling / war information" of the old Warehouse was the source
  note under Wool, Fish, Oil, Fuel and Horses (FR-606, FR-644: "No known local source · Open a consulate ($500) to buy
  this", "· We are at war with every seller", "· A boycott bars every seller", "· Another power may sell this", "· World
  market sells this", "· No known supply"). It left the Warehouse and is now `diplomacy/GoodsAbroad.tsx`, a "Goods from
  abroad" line on the Diplomacy screen (the Capitol's Foreign Office half, the top bar's Diplomacy) between the world map
  (relationships) and the country panes (overtures, trade policy): per note the good's picture (24 px), its name, "N
  held" (the stock the Warehouse showed beside it) and the note in the same words. `goodsAbroadNotes` builds it from
  `goodsSourceNotes(state, nation, "diplomacy")` (the screen key was "warehouse"; same rule: a good with a known home
  source has no note). No note, no line, as the Warehouse showed none. The Board of Trade's notes are untouched.
- **Capital:** it has no Warehouse section of its own; its Warehouse button opens the new popup (decided: one Warehouse,
  the new layout everywhere).

## Plan-lite

- Change: `WarehouseModal.tsx` and `.module.css` (rewritten), `warehouseView.ts` (new), `goodsSources.ts`
  (`goodsAbroadNotes`, screen key "diplomacy"), `diplomacy/GoodsAbroad.tsx` (new), `DiplomacyModal.tsx` (one line),
  `diplomacy/Diplomacy.module.css` (the line's rules; the panes keep at least 210 px).
- Consumers: the City, the top bar, the Capital (Warehouse); the Diplomacy screen from the City and the top bar.
- Tests: FR-1064 banner first, 48 px picture, title, close, no level/upgrade/cash/labour, City and Capital open it;
  FR-1065 six regions in order, stage columns, 21 goods once, 48 px decorative pictures, name and count parts, CSS sizes,
  no note; FR-1066 the line between map and panes, FR-606's words and stock, map/technology/nation changes, none → no
  region. Old FR-050/056/331/334/606 Warehouse cases in `warehouseAndHud.test.tsx` re-homed in `warehousePopup.test.tsx`.
- Verify: `npx vitest run tests/ui/warehousePopup.test.tsx tests/ui/goodsSources.test.ts`; `e2e/g7-warehouse.spec.ts`.
- Objection: the Diplomacy frame never scrolls, so any new line takes height from the panes; at 1280x720 the first,
  two-line version left the country list 190 px (FR-751 wants 200). Fixed by one compact line and a 210 px floor on the
  panes (the map, floor 200 px, gives way first).

## Red

`npx vitest run tests/ui/warehousePopup.test.tsx` with an empty `GoodsAbroad` stub: "Tests 7 failed | 1 passed (8)"
(no banner, old regions Resources/Materials/Goods, inline pictures, notes still in the Warehouse, no "Goods from abroad";
the "no note, no region" case passes on the stub, as it should).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1064 to FR-1066 unit and component | `npx vitest run tests/ui/warehousePopup.test.tsx tests/ui/goodsSources.test.ts` | "Tests 18 passed (18)" |
| Full unit suite | `timeout 1500 npm test` | "Test Files 293 passed (293), Tests 5741 passed (5741)" |
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Lint | `npm run lint` | no findings |
| The Warehouse and Diplomacy in the app | `PLAYWRIGHT_BROWSERS_PATH=/home/user/pwb PORT=3133 npx playwright test -c pw.local.config.ts --workers=2 --trace off e2e/g7-warehouse.spec.ts e2e/diplomacy-map.spec.ts e2e/m12-dialogs.spec.ts` | "11 passed (35.6s)" |
| Every spec opening the Warehouse or Diplomacy | same, 27 spec files: g7-warehouse, diplomacy-map, m11-lists, m12-qa, m12-map, m12-dialogs, m17-sea-war, m15-people-ships, m12-money, m14-endgame, m18-colours, m18-capital, m18e-new-game, m18d-terrain, m18f-credit, m6-diplomacy, m7-trade, many-powers, m9-war, m6-dialogs, market-and-game-over, m8-qa, playtest-1128, play-turns, m18h-towns, g1-city-popups, bigger-world | "106 passed (4.5m)" |

First e2e run: `diplomacy-map.spec.ts` FR-751 "Received: 190.65625" (country list under the 200 px floor at 1280x720)
with the two-line "Goods from abroad"; fixed as in the Objection.

## Screenshots (outside the repo, `/home/user/g7shots/`)

`g7-warehouse.png` (the City with the popup, 1440x900), `g7-warehouse-popup.png` (the popup alone), `g7-diplomacy.png`
(Diplomacy from the Foreign Office, 1440x900), `g7-goods-abroad.png` (the line alone), `diplomacy-map.png` (1280x720).

## For the owner

- Sections follow the original's chains, not FR-056's Resources / Materials / Goods groups; that split survives as the
  columns. No visible section headings (the original has none); each band is a named region for screen readers.
- The Warehouse's title is "Warehouse" (was "Warehouse — <nation>").
- "Goods from abroad" is a line on the Diplomacy screen above the country list, not a tab: G12 redoes Diplomacy with
  file-card tabs, and the line can become part of its Trade Policies screen then.
- The 48 px pale goods (wool, paper, canned food, fish) have no backing field, as in the City popups' equations; they
  read on the cream at 48 px.
