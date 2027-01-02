# Diplomacy as the owner picked it (2027-01-02)

The owner disliked the pictures drawn in code ("doesn't fit the main game") and found the Information screen and the tabs confusing.
On 2027-01-01 four looks and four options per tab were offered; the picks of 2027-01-02 are quoted in `docs/requirements.md` over
FR-1760. Size L, view only: no Order, rule or save changes.

## What changed

- Out: the drawn picture set, the band under the map, "pick a treaty, then a country", `OurOrders`, `MilitaryBand`.
- In: a map with one page beside it. `CountryPage.tsx` (Information, Treaties, our own page), `GrantsPage`, `TradePage`,
  `WhoTrades` (by good), `MilitaryPage`, `PageHeader`; what they read is in `countryPageView.ts` (no React).
- `armedAction.ts` now knows grants only: everything else is a button on the country's page.
- The engine's only change is the nine words for relations (`RELATION_WORDS`).

## Choices made without asking

- "By good" is a switch at the head of the Trade page; the Board of Trade's button opens it directly.
- A grant no longer asks each time, since it now goes to one country after another; it asks only when the army's upkeep would
  fall short. The same country clicked again takes the grant back.
- The war card stays at the foot of the Treaties page however long the steps are.
- The list of countries is a popup, because the map shows every country.
- A conquered colony has no name of its own on the map (its land is drawn as ours, as before); the list has its page.

## Look 3 and two wishes for Military (2027-01-02, second pull request)

- The look's number was missing at first, so look 1 was built; the owner then said "I like look 3": the minister's desk (FR-1769).
  Its colours are `--color-desk-*` and `--color-roll-*`; `.dialog` in `DiplomacyScreen.module.css` points the shared tokens at them.
- `TreatyRoll` (`DiplomacyIcons.tsx`) draws only the roll; the painting on its seal is the pack's, as in the look picked.
- "the selected province military power" (FR-1691) is read as firepower x health, militia counted, without cover or forts: the
  attack screen's own estimate adds those. `provincePower` tells no more than the map's columns do.
- "the ocean lines of division" (FR-1692) are the main map's sea regions; `seaChart.ts` smooths them. No rule reads them.

## For the next one

- e2e helpers in `e2e/seededGame.ts`: `showDiplomacyTab`, `showCountry`, `clickCountry`, `openCountryList`, `orderTreaty`;
  unit helpers in `tests/ui/diplomacyPick.ts`.
