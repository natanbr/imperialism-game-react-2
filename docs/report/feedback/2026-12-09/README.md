# Owner feedback 2026-12-09: City popups, City view and Diplomacy

Nathan's play-test notes on the preview built from main 58c01e5, recorded as roadmap group G (tasks G1 to G12).
Screenshots in this folder: `01` his sketch of the simplified popup (Metal works), `02` the kind of upgrade icon he
wants (he generates the art), `03`-`05` and `07` the original game's Shipyard, Railyard, Armory and Warehouse,
`06` a City building, `08`-`10` the original game's Diplomacy maps (Info, Foreign Grants, Trade Policies).

## Popups, all of them (G1)
- Title at the very top: icon, title, level, upgrade and close form one banner, with no redundant margin above it.
  The banner style is the same in every popup.
- No inner cards. Top row: the recipe "equation" (inputs + ... => outputs, large icons). Bottom rows: a draggable
  amount per product.
- The Upgrade button moves into the banner as an icon (art: Nathan generates it, like `02`).
- No Labour / Food card or row in any industry popup (the HUD shows labour).
- All icons large. Every production popup shows how it is made at the top.

## Railyard (G2)
- No labour row. Only the equation at the top and the draggable amount of transport (original: `04`).

## Shipyard (G3)
- Closer to the original (`03`): a ship's info panel with its stats, cost and available, and a grid of ship pictures
  with counters.
- Fleet operations leave this popup; fleets are controlled on the map.

## Armory (G4)
- Same banner. No current cash (the top HUD shows it).
- Closer to the original (`05`): click a unit to see its info panel; + and - buttons add and remove.
- Difference from the original: cost and available are not shown twice. Show `1 (2)`-style counts once, and a new
  label "training: 2" next to the price.

## University (G5) and Trade School (G6)
- Same idea as the Armory: larger icons, info panel, counts, prices, + / - buttons.
- The Trade School follows the Armory/University style, unlike the original game.

## Warehouse (G7)
- Each good: large primary icon, small name next to it, count (original: `07`).
- The selling / war information leaves the Warehouse and moves to the Foreign Office.

## City view (G8, G9, G10)
- The same brick border style between the HUD and the City map.
- Remove the Board of Trade, Trade School and Foreign Office labels from the map.
- Left building: Armory only.
- The Capitol's centre building is split in two: left half "Trade School" (opens its popup), right half Foreign Office
  (opens Diplomacy).
- University and Armory buildings are clickable.
- City HUD top: icon buttons for Transport Orders, Board of Trade orders, Diplomacy orders.
- The development art supports animations, but none play in this version.
- Bug: the hover effect on a selectable area changes its colour and looks wrong: remove the effect.
- Bug: the City loads as patchy images. Preload all City art before the first click and keep it in memory (it is
  opened constantly). Nathan can provide other resources if needed.

## Idea to explore (G11)
- Split Railyard and Transport Office: today's railyard building becomes the Transport Office (opens Transport Orders);
  the Railyard opens by clicking the train.

## Diplomacy (G12)
- Follow the original's styles and layouts more closely (`08`-`10`).
- The original's map looks much nicer: countries colour-coded with clear flag colours.
- Map types as tabs that look like file cards / a case (the original has them at the bottom; top is fine).
- Each screen: icon buttons first; information mainly on the map.
- Info: map with names; small nations show their exports and other effects; the country's diplomatic status,
  relationships, trade policies.
- Diplomatic overtures, Foreign grants, Trade policies screens.
