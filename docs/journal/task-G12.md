# Task G12: Diplomacy like the original (2026-12-09, branch `wt-g12`)

Size: L (roadmap G12; owner feedback `docs/report/feedback/2026-12-09/README.md`, the originals `08`, `09`, `10`;
FR-1067 to FR-1074). Branch `wt-g12`, on top of G7's review fixes `8dcc814`. Presentation only: no engine change, every
control sends the Order it sent before and keeps its `validateOrder` refusal.

## Outcome

- **Frame (FR-1074):** the Diplomacy screen draws the City popups' banner (`city/BuildingBanner.tsx`, new optional
  `extra` and `closeLabel`): the diplomacy picture, "Diplomacy — <nation>", the cash at the right, "Close diplomacy".
  Under it the chrome body: file cards, then the case. At 1440x900 and 1280x720 it fits the window without scrolling;
  under 600 px the cash takes its own row, the card names hide (the cards keep their `aria-label`), the list stacks over
  the map and the band scrolls.
- **File-card tabs (FR-1067):** `diplomacy/ScreenTabs.tsx`, a tablist "Diplomacy screens": Information (default, an "i"
  medallion), Diplomatic overtures, Foreign grants, Trade policies, each a card with its picture; arrows (wrapping),
  Home and End move focus and choice; one Tab stop. The case is the tabpanel. The map-mode dropdown is gone. The chosen
  screen outlives a close.
- **Map (FR-1068, FR-1069):** `diplomacy/DiplomacyWorldMap.tsx` over the same geometry (`tradePolicyMapView`). Each
  Great Power in its flag colour (`--color-flag-map-1..7`, by `nationMark` slot), free minors in parchment
  (`--color-map-minor-land`), a colony its ruler's colour mixed 50 % into parchment, a paper grain filter. Every country
  named on the map, white lettering with a dark halo; the selected one outlined in brass. Badges per screen
  (`diplomacy/worldMapView.ts`, no React): Overtures our embassy (else consulate), war/alliance/pact, colony; Foreign
  grants the relation colours instead of flags, our embassy and a standing grant; Trade policies our subsidy (with its
  percent), boycott, colony boycott. Each land's accessible name carries the same words.
- **Information band (FR-1070):** provinces, the Military word (FR-908), army, industry; status (relation, treaty
  chips, council vote); "<country>: Trade policies" with a minor's major exports (its four largest land offers as
  pictures) and the trade effects with pictures (our subsidy, boycotts both ways, our grant, most favoured trading
  nation); the map key; "Goods from abroad" (G7's FR-1066 notes, same words) at its foot.
- **Overtures (FR-1071):** each overture a picture tile named as before; one help line follows the pointer and the
  focus; Declare war still asks first.
- **Foreign grants (FR-1072):** relation, promised grants and standing on top with the nine-swatch Bad-to-Good key;
  eight large Give buttons (four amounts, once and each turn, a padlock on each turn) with the amount under the purse;
  Stop grant for a standing grant; grant help and the big-grant question as before.
- **Trade policies (FR-1073):** the subsidy steps (No subsidy, 5 % to 100 %) and Boycott as toggles, and toward the
  other Great Power Colony boycott and Total boycott (both together, free). Each toggle sends `setTradePolicy` at once,
  keeping the other parts (a step leaves `colonyBoycott` out, so the engine keeps it, FR-750). FR-395/FR-416 help lines.
- **This turn:** offers to us and this turn's orders with Withdraw stand in an aside at the band's right on every screen.
- **The slim list:** swatch, large flag, name, marks; the kind, relation and treaties are its description only.

## Plan-lite

- Change: `DiplomacyModal.tsx` (rewritten), `diplomacy/CountryDetails.tsx` (bands per screen), `CountryList.tsx` (slim),
  `diplomacyView.ts` (`grantButtons`, `promisedGrants`, `policyButtons`; `reasonLines` names a shared name once),
  new `worldMapView.ts`, `DiplomacyWorldMap.tsx`, `ScreenTabs.tsx`, `DiplomacyScreen.module.css`; tokens
  (`--color-flag-map-*`, `--color-map-minor-land`, `--color-map-land-edge`, lettering, ink, grain) in `tokens.css` and
  `theme.ts`; dead rules pruned from `Diplomacy.module.css` (map toolbar, panes, details, fields; 242 lines).
- Consumers: the HUD, the top bar and the Capitol's Foreign Office half open the same dialog; AcceptOfferModal and
  DefenderPrompt share `Diplomacy.module.css` (their rules untouched).
- Requirements: FR-1067 to FR-1074 new; FR-751 replaced in part by FR-1067, FR-1066 in part by FR-1070; FR-576's
  status names the toggles.

## Red

`npx vitest run tests/ui/diplomacyG12.test.tsx` against HEAD's Diplomacy screen (the tracked `src/` changes stashed,
re-run for this entry): "Tests 25 failed | 1 passed (26)". The one that passes is FR-1074's "the country list is slim
... the kind and treaties are its description": the old list already described each tab by its kind and treaties.

The first e2e run over the 25 spec files that open Diplomacy, before their selectors were moved to the new screens:
"27 failed, 89 passed (11.0m)" (old map-mode dropdown, "Set policy", grant select, panes, tab counts; the fixes are in
the spec list below).

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1067 to FR-1074 | `npx vitest run tests/ui/diplomacyG12.test.tsx` | 26 tests, all passed (in the full suite) |
| Moved tests (FR-751/752 map, FR-750 colony boycott, FR-1066 notes, FR-666 pictures, FR-576 form) | `npx vitest run tests/ui/diplomacyMap.test.tsx tests/ui/colonyBoycott.test.tsx tests/ui/warehousePopup.test.tsx tests/ui/screenArt.test.tsx tests/ui/boardOfTradeTabs.test.tsx` | "Tests 12 passed (12)" (first two), "Tests 51 passed (51)" (other three) |
| Diplomacy dialog (FR-236 to FR-427 re-homed onto the screens) | `npx vitest run tests/ui/diplomacy* tests/ui/colonyBoycott.test.tsx tests/ui/palette.test.ts tests/ui/warehousePopup.test.tsx` | "Test Files 7 passed (7), Tests 159 passed (159)" |
| Full unit suite | `timeout 1500 npm test` | "Test Files 294 passed (294), Tests 5766 passed (5766)" |
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Lint | `npm run lint` | no findings, exit 0 |
| Every e2e spec that opens Diplomacy (36 files: b1-port-blockade, bigger-world, diplomacy-map, g12-diplomacy (new), g7-warehouse, g8-city-map, m11-lists, m12-dialogs, m12-map, m12-money, m12-qa, m12-save, m12-scrollbars, m12b-qa, m14-endgame, m15-people-ships, m17-sea-war, m18-capital, m18-colours, m18-demo, m18-policy-map, m18d-terrain, m18e-new-game, m18f-credit, m18g-books, m18j-developer, m18r-interception, m6-dialogs, m6-diplomacy, m7-trade, m8-qa, m9-war, many-powers, market-and-game-over, playtest-1128, tutorial) | `PLAYWRIGHT_BROWSERS_PATH=/home/user/pwb PORT=3135 npx playwright test -c pw.local.config.ts --workers=2 --trace off --reporter=line <the 36>` | "142 passed (5.7m)" |

Specs changed for the new screens: diplomacy-map, g7-warehouse, m12-dialogs, m12-money, m14-endgame, m15-people-ships,
m17-sea-war, m18e-new-game, m18f-credit, m6-dialogs, m6-diplomacy, m7-trade, m8-qa, m9-war, market-and-game-over,
playtest-1128 (most: choose the Diplomatic overtures or Foreign grants card before the old button; the new Give and
Subsidy names; Countries-scoped tab queries).

Fixed on the way: m12-qa FR-451 at 390x844 ("Expected: < 54.09375, Received: 74": the × wrapped under the long banner
title); a global `[role="dialog"][aria-modal="true"].game-dialog [data-popup-banner] h2[id]` rule kept the title at
`flex: 0 1 auto`, so the phone rule uses a doubled class and hides the banner's spacer.

## Screenshots (outside the repo, `/home/user/g12shots/`)

`g12-info.png`, `g12-overtures.png`, `g12-grants.png`, `g12-policies.png` (1440x900, Arvelia selected, written by
`e2e/g12-diplomacy.spec.ts` with `SCREENSHOT_DIR`), `g12-phone-390.png` (390x844, Information). Compared with `08` to
`10`: flag-coloured powers, parchment minors, names on the map, the file cards and icon-first bands match; the map is
our 6-country continent, so it is emptier than the original's Europe.

## Judgement calls (for the owner)

- Information is the default screen (the original opens on it).
- The old Political status / Relationships / Information map modes became the four screens: status and offices are
  badges on Overtures, relations colour the Foreign grants map, the Military words are in the Information band.
- The slim country list stays beside the map (keyboard and screen readers keep one list of countries; the original
  selects on the map only).
- The cash stays in the banner, at its right.
- Trade policy toggles act at once; "Set policy" is gone (every toggle is one `setTradePolicy`, withdrawable).
- "Total boycott" is the boycott and the colony boycott together (our engine has no third kind).
- Three stand-in drawings (info medallion, padlock, total-boycott ring) until the pack has them (missing-art section 12).
- This turn's orders sit after the screen's controls in the DOM, so Tab reaches them after the tiles (e2e m6-dialogs
  updated: Tab from Declare war's answer reaches Withdraw, Shift+Tab the consulate).
- At 390 px the banner title shrinks to 22 px (with an ellipsis past its room) to keep the × in its row (FR-451); a
  doubled-class selector outranks the dialogs' global banner rule.

## Review fixes

Low-severity review findings, each with a test red first where behaviour changed (`tests/ui/diplomacyG12.test.tsx`,
new `tests/ui/diplomacyG12GrantNoAsk.test.tsx`):

1. FR-651's industry placing was lost (the `history` prop reached InfoBand unused): a Great Power's Industry fact adds
   the settled placing, "capacity 9, 2nd of 2" (`settledIndustryPlacing`, new in `market/diplomaticMapView.ts`), and is
   the capacity alone before the first ranking; a minor has none (FR-1070 wording). A separate "Industry placing" row
   was tried first: it wrapped to two lines and pushed "Goods from abroad" 3 px past the band (e2e g7-warehouse
   FR-1066: "Expected: <= 845, Received: 848"), so the placing shares the Industry line.
2. Trade policy toggles no longer queue no-ops: the pressed subsidy step sends nothing; a toggle that brings back the
   standing policy while a trade-policy intent exists sends `withdrawOverture {overture: "trade-policy"}`
   (`policyButtons`), so lifting a Total boycott ordered this turn withdraws it (FR-1073 wording; the FR-1073 Total
   boycott test now expects the withdraw).
3. GrantsBand: a grant whose `grantAsk` is undefined (below GRANT_ASK_FROM) is ordered on the click, as the old Grant
   form did; tested with `grantAsk` stubbed by `vi.mock`, since every FR-170 amount asks today.
4. DiplomacyWorldMap: the non-selectable annotation group passed the missing `styles.annotation`; now no class.
5. The test's `if (region)` and `if (marketModeOf(s) === 'partners')` became assertions.
6. A colony on the Diplomatic overtures map shows our embassy (else consulate) badge beside its empire badge, and its
   name adds "our offices there: ..." (FR-1069 wording).
7. ScreenTabs ignores Arrow/Home/End with Alt, Ctrl, Meta or Shift (no choice, no preventDefault).

### Integration gate (main after PR 140 + G4-G6 9b6d2a3 + G3 9313114 + G7 8dcc814 + G12 5f4cdc9)

| Check | Result |
|---|---|
| `npm test` (wt-g12 after review fixes, same tree) | Test Files 295 passed (295), Tests 5773 passed (5773) |
| `npx tsc --noEmit`, `npm run lint` | clean |
| `npm run build` | exit 0 |
| Playwright, full suite (2 workers) | 251 passed (8.9m) |
| `npm run test:perf` | Test Files 4 passed (4), Tests 4 passed (4) |
