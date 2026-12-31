# Diplomacy in pictures (2026-12-30)

Owner: "I would like you to revisit the diplomacy screens and also improve it / reduce the amount of text and increase the
amount of icons used, follow the idea of the original game". Size L, view only: no Order, rule or save changes.

## What the original does

Read from `docs/report/original-comparison-2026-12-11/original/easy/` (e06, e07, e09, e10, e12, e25, e28): the map takes
most of the window, one panel lies under it, the screens are picture tabs on the panel's edge, the actions are scrolls,
papers and round ship tokens with one or two words, facts are a picture and a figure, all flags are visible at once.

## What changed (FR-1681 to FR-1687)

- `DiplomacyIcons.tsx` (drawings) and `iconNames.ts` (which picture for what, no React): 30 pictures in the theme's tokens.
- `ScreenTabs`, `DiplomacyScreen.module.css`: the picture cards, the map over the panel at every size from 600 px.
- `armedAction.ts` `blockedActions`: which actions no country can take now, and why.
- `worldMapView.ts` `orderedBadges`: this turn's orders on the map; the map key is gone.
- Owner's follow-up the same evening ("the 'this turn' actions is confusing, I would prefer to see it directly on the map"):
  the list is gone; an order's badge on the map shows it, and a click there takes it back.
- `CountryDetails`, `SubjectBand`, `OurOrders`, `MilitaryBand`, `CountryList`: pictures and figures, words as tooltips and for
  screen readers.

## Who trades it (FR-1688 to FR-1690, second pull request)

- Owner, 2026-12-30: "the who trades this should probably be part of "diplomacy > trade" screen with "quick access way to open that popup"".
- `whoTradesView.ts` (no React): sellers, buyers and what bars them, from the engine's `boardOfTrade` and the last round's orders;
  `WhoTrades.tsx`: the goods in the title row and the panel's part. The store's `diplomacyTarget` opens it from elsewhere.
- The Board's own column goes, and gets its button, in the trade screen's pull request (205).
- Barred traders are counted by reason in the panel: sixteen names did not fit at 1280x720, and the map shows which they are.

## Choices made without asking

- The map key went: the flags in the list carry the colours. The cash line went: the top bar shows it above the dialog.
- The screens' names are tooltips only, as in the original.
- Unscouted land is pale instead of a "?" per province (the map view's Military layer keeps its "?").
- The War and grant questions keep their full sentences: they cannot be taken back or cost money.
- The pack's diplomacy pictures (`DIPLOMACY_ART`) stay in the pack but are not drawn: at 64 px beside the new ones they
  looked like another set.

## Evidence

| Check | Result |
|---|---|
| `npx vitest run tests/ui` in three parts | 2,176 of 2,181 passed at first; the 5 (two moved flag and picture checks, a colour name, a test's own setup, one 20 s limit under load) fixed or re-run alone: all pass |
| `npx vitest run tests/ui/diplomacy*.tsx` and the map, flag, art and palette tests | all pass, `diplomacyIcons.test.tsx` new |
| `npx eslint src tests e2e`, `npx tsc --noEmit` | clean |
| Browser tests that open Diplomacy, on this machine | the moved checks updated, all pass |
| Screenshots at 1280x720, 1440x900, 1920x1080, 390x844 | nine states each, read at full size |
| Whole suite, build, long simulations | GitHub's checks on the pull request |
