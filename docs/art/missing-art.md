# Missing art: the generation list

Status 2026-11-28. This list replaces the art request in `docs/specs/m18-playtest-comfort.md` section 3 and the
river and empty-survey request in `docs/specs/m18d-terrain.md`. It was checked against the code on `main` (`0751455`).

**How it was checked.** Every picture the game names goes through `src/app/components/art/inkArt.ts`, and
`tests/ui/inkArt.test.ts` proves each named file exists in `public/assets/ink-and-wash/`. No referenced file is
missing. What is missing is art for things the game draws today with a stand-in: a text glyph (`⌂ ○ ◐ ● ×`), a
generic Game Icon from `react-icons/gi` (`src/app/components/icons.ts`), or a plain text label.

**Counts.** 21 map pictures (priority 1), 38 interface icons (priority 2) and 34 later icons (priority 3), plus
optional flags. Section 5 lists pack files that already exist and only need wiring, so do not generate those.

## Status 2026-12-04: all 93 delivered, all in use

All 93 pictures arrived in the 2026-11-28 batch and are in the pack (FR-663). The game uses all of them: the top bar and
dialog titles (FR-664), the map's small marks (FR-665), the screens' pictures (FR-666, with the Shipyard's five
ships from the first pack) and, since the 2026-11-30 play-test, the army chip's camps and militia (FR-677), the toasts' warning and success (FR-738), the Sea Battle report's three marks (FR-737), the Board's price marks (FR-735), the four river pieces (FR-732) and the hamlet and village (FR-733).

## Status 2026-12-08: the 2026-12-04 batch delivered and wired

The handoff of 2026-12-07 delivered 13 pictures for the requests below (the militia and engineers, the General, the
ministers, sections 6 and 7); since 2026-12-08 (FR-950 to FR-957) all are wired but `ui/trade-minister.png` (no Trade
Minister speaks in the game yet; it waits in `INK_ART_UNUSED`). The lighthouses came as 128×128 icons, not the 64×96 asked
for; they are drawn at 14 px on a port and 10 px on a coastal capital. Section 8 (hill and mountain mines) is still wanted.
Since FR-958 the City draws the handoff's development set instead of the lots, so `city/capital-ground.png` and the two
office buildings are set aside in `INK_ART_UNUSED` (the Capitol block of the set holds both offices).

The batch-4 request (roadmap A7, 2026-12-04, prompt in the project file `art/codex-art-prompt.md`) and what became of it:

| # | File asked for | Delivered as | Where it shows now |
|---|---|---|---|
| A1 | `army/general.png` | same | Army screen's Generals, General reward card (FR-951) |
| A2 | `army/national-guard.png` | `army/militia-era-2.png` | era-2 Militia (FR-950) |
| A3 | `army/conscripts.png` | same | era-3 Conscripts (FR-950) |
| A4 | `army/combat-engineers.png` | same | Combat Engineers (FR-950) |
| A5 | `buildings/board-of-trade.png` | same | wired in FR-954, set aside by FR-958 (unused) |
| A6 | `buildings/foreign-office.png` | same | wired in FR-954, set aside by FR-958 (unused) |
| B1 | `diplomacy/empire.png` | same | Diplomacy, the Empire overture (FR-953) |
| B2 | `map-ui/port-open.png` | same (128×128) | map lighthouse, open port (FR-956) |
| B3 | `map-ui/port-blockaded.png` | same (128×128) | map lighthouse, blockaded port (FR-956) |
| B4 | `ui/foreign-minister.png` | same | Imperial Times advice, reward cards (FR-952) |
| B5 | `ui/defense-minister.png` | same | Imperial Times advice, reward cards (FR-952) |
| B6 | `ui/trade-minister.png` | same | unused: no Trade Minister speaks yet |
| C | `city/capital-ground.png` | same | wired in FR-955, set aside by FR-958 (unused) |

Still not generated: the small upgrade icon on an upgradable regiment (roadmap A7, FR-712) and the hill and mountain
mines (section 8).

## Delivered 2026-12-07, wired 2026-12-08: era-2 and era-3 militia, era-2 and era-3 engineers (optional)

**Delivered and wired (FR-950):** `army/militia-era-2.png` (the era-2 Militia), `army/conscripts.png` and
`army/combat-engineers.png`. The request as it was:

Since FR-865 (roadmap B3) every era-3 regiment draws its own pack figure: Rangers `army/rangers.png`, Infantry
`army/modern-infantry.png`, Machine Gunners `army/machine-gunners.png`, Mech. Infantry `army/mechanised-cavalry.png`,
Armor `army/armour.png`, Mech. Artillery `army/mobile-artillery.png`, Railroad Guns `army/railroad-gun.png` and
Saboteurs `army/demolitionists.png`. Two stand-ins remain, both low priority:

| Picture | Canvas | Prompt subject | Today |
|---|---|---|---|
| `army/conscripts.png` | 256×256 PNG, transparent, bottom centre | A late-century conscript in a plain field uniform and peaked cap, a bolt-action rifle at the shoulder; the militia line's third era | Conscripts and Militia reuse `army/militia.png` (the minuteman) |
| `army/combat-engineers.png` | 256×256 PNG, transparent, bottom centre | A mid-century engineer with a pick and a fascine, kepi and short coat | Combat Engineers reuse `army/sappers.png`; neither is recruitable yet (Q31) |

## Delivered 2026-12-07, wired 2026-12-08: a General

**Delivered and wired (FR-951):** `army/general.png` on the reward card and in the Army screen's Generals rows. The
request as it was:

The General's reward card (FR-716) and the Army screen's Generals (FR-715) have no picture of their own: the card shows
the Cuirassiers' rider (`army/cuirassiers.png`). Wanted: `army/general.png`, a mounted officer in the pack's
ink-and-wash style, the same size as the regiment figures (the original's General card shows a rider).

Since the 2026-11-30 play-test (FR-675, FR-676) every town seat draws `terrain/town.png` and its mark above the tile is the pack's town mark of its state at 14 px, no longer a glyph.

## Shared rules (same as the approved pack)

These follow `docs/art/ink-and-wash-HANDOFF.md`. New files must match them so they sit next to the approved art.

| Kind | Canvas | Anchor | Reviewed at |
|---|---|---|---|
| Map sprite (town, camp, group of figures) | 256×256 PNG, transparent | bottom centre, 18 px clear margin below | 42 px tile |
| Map overlay (river piece) | 256×256 PNG, transparent | centre; the water must reach the edge middles exactly | 42 px tile |
| Small icon (map mark, button, status, technology) | 128×128 PNG, transparent | centre | 16 to 22 px (48 px for technology and diplomacy) |

Palette: charcoal outlines, muted sage, slate blue, ivory, brick and ochre, little texture. RED means attack and
GREEN means transport, as in the approved arrows. No letters, numbers, frames or ground plates in any picture.

**Style preamble for sprites** (paste before each atlas prompt, as in the original generation):

> Use case: stylized-concept. Create a single production sprite atlas for an original 19th-century industrial
> strategy game, 3 columns by 2 rows. Art style is the restrained ink-and-wash style of reference 1, with drawn
> charcoal contours, quiet soft flat washes, muted sage, slate-blue, ivory, brick and ochre and only subtle texture.
> Slight high three-quarter view, matching the existing town and capital map pictures. Use equal cells, each subject
> centered in its own cell, row-major. All subjects fit within the central 75% width and 77% height of their cell.
> Ample fully transparent gutters. No painted mat, ground plate, vignette, caption, letters, borders, numbers,
> watermark or faux checkerboard. True transparency.

**Style preamble for icons**: the same, but "Bold compact icons. Very simple clear shapes legible at 22 px and
still distinct at 16 px."

Reference 1 is `public/assets/samples/industrial-era/ink-and-wash.png` (on Nathan's machine). For towns also give
`terrain/town.png` and `terrain/capital.png`; for icons give two or three `goods/*.png` files.

## 1. Priority 1: the map (seen every turn)

| # | Name | Target file | Replaces today | Used in | Prompt (one cell) |
|---|---|---|---|---|---|
| 1 | Hamlet | `terrain/town-hamlet.png` | every town uses `terrain/town.png` | map tile of a province seat (`tileArt`, `Tile.tsx`) | Two or three small timber cottages with brick chimneys and a tiny garden fence, smaller and plainer than the existing town picture. |
| 2 | Village | `terrain/town-village.png` | same | same | A cluster of six to eight cottages around a small chapel with a slate spire and a short lane, between the hamlet and the existing town in size. |
| 3 | Town status: idle | `map-ui/town-idle.png` | glyph `○` (`towns/townView.ts`) | small mark on an owned town (FR-623) | A small closed wooden shop shutter, ivory with charcoal outline. |
| 4 | Town status: developing | `map-ui/town-developing.png` | glyph `◐` | same | A small timber scaffold with a rope hoist, ochre. |
| 5 | Town status: producing | `map-ui/town-producing.png` | glyph `●` | same | A small brick chimney with a soft grey smoke curl, sage base. |
| 6 | Town status: disconnected | `map-ui/town-disconnected.png` | glyph `×` | same | A short length of broken rail with a brick-red gap. |
| 7 | Town seat, no status | `map-ui/town-seat.png` | glyph `⌂` | seat mark on other provinces | A plain ivory house outline with a slate roof, very simple. |
| 8 | Army camp, 1 regiment | `army/camp-1.png` | Game Icon tent `GiCampingTent` (`army/armyView.ts`, `Tile.tsx`) | army marker on a province seat (FR-210) | One canvas bell tent with a blank pale flag on a short pole (the game paints the nation colour over the flag). |
| 9 | Army camp, 2 to 3 | `army/camp-2.png` | same | same | Two tents side by side, one blank pale flag. |
| 10 | Army camp, 4 to 6 | `army/camp-3.png` | same | same | Three tents in a shallow arc with a stacked-musket tripod, one blank pale flag. |
| 11 | Army camp, 7 or more | `army/camp-4.png` | same | same | Four or five tents with a small supply wagon, one taller blank pale flag. |
| 12 | Militia mark | `map-ui/militia.png` | Game Icon `GiPitchfork` | militia count in an army marker | A crossed pitchfork and old musket, ochre and charcoal. |
| 13 | Civilians group | `workers/group.png` | Game Icon `GiMeepleGroup` | the stack button when several civilians share a tile (FR-110) | Three small civilian figures standing close together (hats and work coats in the pack's worker colours), one in front. Full-body sprite, bottom-centre anchor. |
| 14 | Job: prospecting | `map-ui/job-prospect.png` | Game Icon `GiMagnifyingGlass` | 10 px job mark on a tile | A brass hand lens over a small rock. |
| 15 | Job: developing | `map-ui/job-develop.png` | Game Icon `GiHourglass` | same | A small sand hourglass with an ochre frame. |
| 16 | Job: construction | `map-ui/job-construct.png` | Game Icon `GiHammerNails` | same | A claw hammer crossed with a surveyor's stake. |
| 17 | River, straight | `terrain/river-straight.png` | Game Icon `GiRiver` (`Tile/TileBase.tsx`) | river tile overlay (FR-586) | A slate-blue river running edge middle to opposite edge middle, soft pale banks, transparent elsewhere. |
| 18 | River, bend | `terrain/river-bend.png` | same | same | The same river turning 90 degrees between two adjacent edge middles. |
| 19 | River, source | `terrain/river-source.png` | same | same | A spring with reeds in the centre, the river leaving through one edge middle. |
| 20 | River, mouth | `terrain/river-mouth.png` | same | same | The river widening into a small sandy delta at one edge, for where it meets the sea. |
| 21 | Survey: nothing found | `map-ui/survey-empty.png` | no mark (text only in Tile Info) | prospected tile with no deposit (FR-586) | A small empty ore pan or a tipped-over survey flag, ivory and grey. |

Notes: the game draws one town picture for every town today and has no town sizes yet, so items 1 and 2 need a small
code change to choose by size (hamlet, village, town in rules 02). The river pieces are rotated by the code; new
games have no river tiles yet (FR-570 note), so they show only on test maps until rivers are generated.

## 2. Priority 2: buttons and screens

All 128×128 icons, centre anchor.

| # | Name | Target file | Replaces today | Used in | Prompt (one cell) |
|---|---|---|---|---|---|
| 22 | Market | `ui/market.png` | `GiScales` | top bar, Market dialog | A brass merchant's balance scale. |
| 23 | Deal Book | `ui/deal-book.png` | `GiOpenBook` | top bar, Deal Book | An open ledger with ruled columns (no readable text) and a quill. |
| 24 | Diplomacy | `ui/diplomacy.png` | `GiScrollUnfurled` | top bar, Diplomacy | A rolled parchment with a red wax seal and ribbon. |
| 25 | Centre map | `ui/center.png` | `GiCrosshair` | top bar | A small brass compass rose. |
| 26 | Advance turn | `ui/advance-turn.png` | `GiPlayButton` | the Advance Turn button | A pocket watch with its hand moving forward, or a quill finishing a page. |
| 27 | Final scores | `ui/final-scores.png` | `GiCheckeredFlag` | game over | A laurel wreath around a small medal. |
| 28 | About | `ui/about.png` | `GiInfo` | top bar | A small closed book with a brass clasp. |
| 29 | New game | `ui/new-game.png` | `GiAnticlockwiseRotation` | top bar | A blank globe on a stand. |
| 30 | Council | `ui/council.png` | `GiVote` (also used for Stats) | Council button and Council heads | A wooden ballot box with a paper slip going in. |
| 31 | Stats | `ui/stats.png` | borrows the Council icon | Stats page | Three bars of different heights in ink, like a printed ledger chart. |
| 32 | Dashboard | `ui/dashboard.png` | `GiMagnifyingGlass` | Demo dashboard button | A brass spyglass. |
| 33 | Attack | `ui/attack.png` | `GiCrossedSwords` | Attack screen | Two crossed sabres, brick-red tassels. |
| 34 | Battle | `ui/battle.png` | `GiSwordClash` | Battle screen | A cannon puff of white smoke over crossed bayonets. |
| 35 | Consulate | `diplomacy/consulate.png` | text only | Diplomacy buttons, political map offices (FR-615) | A small two-storey office with a flagpole and a blank flag. |
| 36 | Embassy | `diplomacy/embassy.png` | text only | same | A columned stone embassy front with a blank flag. |
| 37 | Pact | `diplomacy/pact.png` | text only | Diplomacy | Two hands shaking over a sealed document. |
| 38 | Alliance | `diplomacy/alliance.png` | text only | Diplomacy | Two crossed blank flags tied with a ribbon. |
| 39 | Declare war | `diplomacy/war.png` | text only | Diplomacy | A drawn sabre over a torn treaty, brick red. |
| 40 | Offer peace | `diplomacy/peace.png` | text only | Diplomacy | A white flag on a staff with an olive sprig. |
| 41 | Grant (aid) | `diplomacy/grant.png` | text only | Diplomacy | A small leather purse with gold coins. |
| 42 | Trade subsidy | `diplomacy/subsidy.png` | ring marker drawn in SVG | Trade policies | A coin stack with an upward green ribbon arrow. |
| 43 | Boycott | `diplomacy/boycott.png` | cross drawn in SVG | Trade policies | A crate with a red diagonal bar across it. |
| 44 | Buy | `market/buy.png` | text label | Board of Trade | A crate being lowered into a ship hold, green arrow down. |
| 45 | Sell | `market/sell.png` | text label | Board of Trade | A crate lifted out on a hook, ochre arrow up. |
| 46 | Price up | `market/price-up.png` | text | Market, Trade Book | A small green upward arrow over a coin. |
| 47 | Price down | `market/price-down.png` | text | same | A small brick-red downward arrow over a coin. |
| 48 | Notice: info | `status/info.png` | none | toasts, alerts | A folded letter. |
| 49 | Notice: warning | `status/warning.png` | none | same | A brass hand bell. |
| 50 | Notice: error | `status/error.png` | none | same | A broken red wax seal. |
| 51 | Notice: success | `status/success.png` | none | same | An ink check mark on a stamped receipt. |
| 52 | Food shortage | `status/food-short.png` | text (FoodWarning) | HUD warning | An empty bowl with a spoon. |
| 53 | Upkeep due | `status/upkeep.png` | text (UpkeepWarning) | HUD warning | A pay envelope with a few coins. |
| 54 | Ballot | `council/ballot.png` | text | Council screen | A folded paper ballot with a seal. |
| 55 | Vote for | `council/vote-for.png` | text | Council screen | A raised hand holding a ballot. |
| 56 | Abstain | `council/abstain.png` | text | Council screen | A closed ballot box with the slot covered. |
| 57 | Civilian available | `status/worker-available.png` | `●` green (TileInfoPanel) | Tile Info civilian rows | A small green pennant. |
| 58 | Civilian moved | `status/worker-moved.png` | `●` amber | same | A pair of boots, ochre. |
| 59 | Civilian working | `status/worker-working.png` | `●` red | same | A small pick and shovel crossed, brick red. |

## 3. Priority 3: later

### Technology (28 icons, 48 px, `technology/<id>.png`)

One per entry in `src/app/definisions/technologies.ts`. The Technology dialog shows only the University picture today.

| # | Id (file name) | Prompt |
|---|---|---|
| 60 | `highPressureSteamEngine` | A compact steam engine cylinder with a flywheel. |
| 61 | `seedDrill` | A horse-drawn seed drill with a row of tubes. |
| 62 | `cottonGin` | A wooden cotton gin box with a hand crank and cotton tufts. |
| 63 | `streamlinedHulls` | A sleek clipper hull in profile, no sails. |
| 64 | `squareSetTimbering` | A cube of mine timbers in a square frame. |
| 65 | `ironRailroadBridge` | A short iron truss bridge span. |
| 66 | `feedGrasses` | A bound sheaf of green feed grass. |
| 67 | `spinningJenny` | A spinning jenny frame with several spindles. |
| 68 | `paddlewheels` | A paddle wheel with its housing. |
| 69 | `steelAndIronPlows` | A steel moldboard plough. |
| 70 | `bessemerConverter` | A tilted Bessemer converter pouring sparks. |
| 71 | `compoundSteamEngine` | Two linked steam cylinders, larger than item 60. |
| 72 | `rifledArtillery` | A rifled cannon barrel showing spiral grooves. |
| 73 | `breechLoadingRifles` | A rifle with its breech open. |
| 74 | `advancedIronWorking` | An anvil with a glowing iron plate. |
| 75 | `powerLoom` | A belt-driven power loom with cloth. |
| 76 | `mechanicalReaper` | A horse-drawn reaper with its reel. |
| 77 | `commercialFertiliser` | A sack of fertiliser beside a sprouting seedling. |
| 78 | `oilDrilling` | A wooden oil derrick. |
| 79 | `barbedWire` | A coil of barbed wire on a fence post. |
| 80 | `steelArmourPlate` | A thick riveted steel plate. |
| 81 | `largeArtillery` | A heavy siege gun on a big carriage. |
| 82 | `dynamite` | A bundle of red dynamite sticks with a fuse. |
| 83 | `marineEngineering` | A ship's propeller and shaft. |
| 84 | `machineGuns` | A tripod machine gun. |
| 85 | `chemistry` | Two glass flasks and a retort. |
| 86 | `improvedRangeFinding` | A brass rangefinder on a stand. |
| 87 | `internalCombustion` | A small petrol engine block with a spark plug. |

### Sea war (6 map marks, `navy/marks/*.png`, 128×128)

| # | Name | Target file | Used in | Prompt |
|---|---|---|---|---|
| 88 | Fleet at sea | `navy/marks/fleet.png` | sea approach layer, Fleet panel | A small sailing warship on a wave, blank pennant. |
| 89 | Landing site | `navy/marks/landing.png` | landing province (M17) | A ship's boat at a beach with a small blank flag. |
| 90 | Blockade | `navy/marks/blockade.png` | closed port | Two small warships with a chain between them. |
| 91 | Sea battle | `navy/marks/sea-battle.png` | news, battle report | Two hulls exchanging cannon smoke. |
| 92 | Ship damaged | `navy/marks/damaged.png` | Fleet panel, battle report | A hull with a splintered mast. |
| 93 | Ship sunk | `navy/marks/sunk.png` | same | A bow sinking under the waves. |

### Nation flags (optional)

Nathan said on 2026-11-24 that the drawn flags "look great, will do for now". The game paints each nation's flag from
`map-ui/nation-flag.svg` with its colour and pattern (FR-564). Generate real flags only if wanted later: one per Great
Power and one per minor, 64×48 PNG, plain cloth on a short pole, no emblems with text.

## 4. Possible later screens (not listed above)

The original game has screens this remake has not built, such as the Offer Sheet (see `docs/REVIVAL_PLAN.md`). List
their art once a screen is specified, not before.

**Delivered 2026-12-07, wired 2026-12-08 (FR-952):** the Foreign and Defense Ministers' portraits beside the advice and on
the reward cards; `ui/trade-minister.png` waits in `INK_ART_UNUSED` until a Trade Minister speaks. The request as it was:
the reward pop-up (FR-721) and the ministers' advice (FR-658 to FR-660) name a minister
but show no portrait. Wanted, 128x128 icons in `ui/`, centre anchor: `ui/foreign-minister.png` (a bust of a statesman in
a frock coat with a sash), `ui/defense-minister.png` (a bust in a military coat with epaulettes), `ui/trade-minister.png`
(a bust with a ledger under the arm). The score sheet (FR-724) uses `ui/final-scores.png`.

## 5. Already in the pack: wire, do not generate

| Art | Files | What is needed |
|---|---|---|
| Merchant ships and warships | `navy/trader.png`, `indiaman.png`, `clipper.png`, `frigate.png`, `ship-of-the-line.png`, and the later `paddlewheeler.png`, `freighter.png`, `raider.png`, `ironclad.png`, `armoured-cruiser.png`, `advanced-ironclad.png`, `battlecruiser.png`, `dreadnought.png` | Done: the first five since FR-666, the eight later ships since FR-1177 (J1, 2026-12-11); no ship picture is missing or unused. |
| Forts 1 to 3 | `infrastructure/fort-1.png` to `fort-3.png` | Already drawn on the map (`fortArt`). The old request for map versions is covered. |
| Rail, bridges, stations | drawn in code (FR-570) | Done. |
| Era 2 and era 3 regiments | `army/rifle-infantry.png` and 15 more | Done: era 2 since FR-708, era 3 since FR-865; only `army/fort-guns.png` is unused. |

## Adding new files

1. Put each PNG at its target path under `public/assets/ink-and-wash/` and run `node scripts/sync-ink-assets.cjs`
   from the repository root to update `manifest.json` and the checksums.
2. Name each file in `src/app/components/art/inkArt.ts` (or list it in `INK_ART_UNUSED` with a reason), since
   `tests/ui/inkArt.test.ts` fails on any file that is in neither.
3. Map pictures count against the FR-339 first-paint budget: 12 requests (FR-739 lowered it from 20) and 2,050,000 bytes
   at 1280×720 (the opening continent uses 7 and 1,483,585, measured 2026-12-08 by `e2e/m11-map.spec.ts`). A new map tile picture goes on the map-tiles sheet
   (`MAP_TILE_FRAMES`, `scripts/build-map-tiles-atlas.mjs`); a small mark on the map-marks sheet (`scripts/build-ui-atlas.mjs`).

## 6. City view (2026-12-02, FR-726 to FR-728): delivered 2026-12-07, wired 2026-12-08

**Delivered and wired (FR-954, FR-955):** the City stands on `city/capital-ground.png`, every building (the Capitol too)
in one of its empty lots, the two offices drawn as `buildings/board-of-trade.png` and `buildings/foreign-office.png`;
the grass patch is gone and `city/city-ground.png` waits in `INK_ART_UNUSED`. The request as it was:

Since FR-731 (2026-12-02, the owner's pick) the City view draws `city/city-ground.png` itself, with the game's buildings
in its lots, its baked Capitol as the Capitol, and a patch of its grass over the baked mine. The pictures below would
still help: the two offices draw interface icons, and an empty ground would drop the patch:

| Picture | Canvas | Prompt subject |
|---|---|---|
| `buildings/board-of-trade.png` | 256×256 PNG, transparent, bottom centre | A stone exchange hall with a portico and a clock, the trade office. Today the City draws the `ui/market.png` icon in a round plate. |
| `buildings/foreign-office.png` | 256×256 PNG, transparent, bottom centre | A small embassy or ministry building with flagpoles, the diplomacy office. Today the City draws `ui/diplomacy.png`. |
| `city/capital-ground.png` | 1536×1024 PNG, opaque | The same ground as `city/city-ground.png` (grass, cobbled square, streets, river and bridge) with every building plot empty: no capitol, no mine, no houses. 18 rectangular lots in a 6 by 4 layout, the Capitol's lot two wide in the top row, the bottom row a railway on the left and a quay on water on the right. **Lower priority since FR-731 (2026-12-02):** the City now uses `city-ground.png` itself, with the mine covered by a patch; a clean version would only drop the patch. |

Use the sprite style preamble above for the two buildings; the ground follows the city-ground study's style.

## 7. Port lighthouse (2026-12-04, FR-821): delivered 2026-12-07, wired 2026-12-08

**Delivered and wired (FR-956):** both lighthouses, as 128×128 icons (not the 64×96 asked for), indices 22 and 23 (the 23rd and 24th frames) of the
map-marks sheet, drawn at 14 px on a port and 12 px on a coastal capital in place of the inline tower. The request as it was:

The map marks each port and coastal capital as open or blockaded with a small lighthouse drawn inline in
`components/Tile/TileLighthouse.tsx` (8×12 px: a red or green tower, a lit or dark lamp), because the pack has no
lighthouse or port-state mark. A pack picture would replace it:

| Picture | Canvas | Prompt subject |
|---|---|---|
| `map-ui/port-open.png` | 64×96 PNG, transparent, bottom centre | A small ink-and-wash lighthouse on a rock, its lamp lit with a warm yellow glow and a green-washed tower band: an open port. Must read at 8×12 px. |
| `map-ui/port-blockaded.png` | 64×96 PNG, transparent, bottom centre | The same lighthouse, lamp dark, the tower band washed red, a small chain or boom across its foot: a blockaded port. Must read at 8×12 px. |

Both would go on the map-marks sheet (`scripts/build-ui-atlas.mjs`), not as separate first-paint files (FR-339).

## 8. Mines in hills and in mountains (2026-12-04, FR-690 to FR-692): still wanted

Owner 2026-12-04: "original game has hills and mountains, our game only mountains". The pack has one mine per level
(`improvements/mine-1..3.png`, a rocky mound with an adit), so a mine in barren hills and one in mountains looked the same.
Since FR-692 the map draws the land's own picture (`terrain/barren-hills.png` or `terrain/mountains.png`) with the mine at
26 px at its foot (`tileGroundArt`, `Tile/TileIcon.tsx`). Two drawn sets would replace that stand-in:

| Picture | Canvas | Prompt subject |
|---|---|---|
| `improvements/mine-hills-1.png` | 256×256 sprite, transparent, bottom centre | Low rounded ochre-brown hills (the shape of `terrain/barren-hills.png`) with a small timbered adit in the nearer slope and a spoil heap. |
| `improvements/mine-hills-2.png` | same | The same hills, the adit with a short rail track and an ore cart, a small shed. |
| `improvements/mine-hills-3.png` | same | The same hills with a wooden headframe and wheel, a brick engine house with a chimney and a thin plume. |
| `improvements/mine-mountains-1.png` | same | Steep grey snow-tipped peaks (the shape of `terrain/mountains.png`) with a small timbered adit at their foot. |
| `improvements/mine-mountains-2.png` | same | The same peaks, the adit with a rail track, an ore cart and a shed. |
| `improvements/mine-mountains-3.png` | same | The same peaks with a headframe, an engine house with a chimney and an ore chute down the slope. |

Wire them in `IMPROVEMENT_ART` by terrain (and drop `tileGroundArt`), appended to the end of the map-tiles sheet
(`MAP_TILE_FRAMES`, `scripts/build-map-tiles-atlas.mjs`) so first paint stays one sheet (FR-339).

## 9. City development set (handoff 2026-12-07, FR-958 to FR-964): delivered and wired 2026-12-08

**Delivered and wired:** the centered development set (`public/assets/city-development/`: `base.png` and 48 patches)
is the City view since FR-960; it replaces `city/capital-ground.png` and the two office pictures (now in
`INK_ART_UNUSED`, FR-964). Still missing, for a later handoff:

- **The V3 restyle of the earlier sizes.** The handoff's `city-v3/` restyles only the largest city; every level below
  the top (32 patches) is still the earlier style. A restyled set of all 44 variable states would make a growing city match the
  finished one.
- **Animation for the earlier sizes.** V3's working animation (window masks, chimney smoke, stock piles) fits only the
  largest buildings; each smaller building needs its own clean plate, cut-outs and foreground occlusion first (the
  handoff's guide, "Centered city development").
- **Sizes for the warehouse, the railyard (station) and the shipyard.** The game gives them no size, so they always draw
  their largest picture (4, 2 and 2 levels; FR-959's open question). Art exists for every level; a rule is what is missing.

## 10. City building popups (2026-12-09, roadmap G1 and G2, FR-1040, FR-1042): still wanted

Owner 2026-12-09: "The Upgrade button moves into the banner as an icon (art: Nathan generates it, like `02`)"
(`docs/report/feedback/2026-12-09/02-upgrade-icon-example.png`). Every City building popup's banner has it today as a
stand-in inline SVG (`UpgradeIcon` in `src/app/components/city/BuildingBanner.tsx`: a sage up arrow over a hammer on a
round parchment badge). The Railyard's equation borrows the railyard building for its freight car.

| Picture | Canvas | Shown at | Prompt subject |
|---|---|---|---|
| `ui/upgrade.png` | 128×128 icon, transparent, centre | 36 px on the dark brown banner (`--chrome-ribbon`), its tooltip "Expand to N: ..." | A small round badge: a bold sage-green up arrow rising over a crossed hammer and trowel, charcoal contours, ivory and ochre wash; reads at 22 px on dark brown, as the price-up mark does on paper. |
| `goods/freight-car.png` | 128×128 icon, transparent, centre | 52 px in the Railyard's equation and 40 px in its row | One open four-wheeled railway freight wagon in three-quarter view, brick-red sides, charcoal wheels and frame, a little coal heaped in it. |

Wire `ui/upgrade.png` in `BuildingBanner.tsx` (an `InkPicture` in place of `UpgradeIcon`, `UI_ART` in `inkArt.ts`) and
`goods/freight-car.png` in `CityBuildingModal.tsx`'s `RailyardBody` (in place of `buildingArt("railyard")`).

## 11. City animation (2026-12-09, roadmap G10, B-U15, FR-1054): still wanted

Owner 2026-12-09: "The development art supports animations, but none play in this version." What the repo has:

- `public/assets/city-development/` (the City since FR-960): `base.png`, `manifest.json` and 48 single still patches
  (`overlays/<site>-l<level>.png`). The manifest's `animation` field says "Static tier review only; animation assets and
  runtime integration are not included."; no layer has a frame, strip, sprite or animation key, and the train's note
  says "Do not translate this patch to animate it."
- The animated demo is not in the repo. `docs/art/handoff-2026-12-07/city-v3-CLAUDE-HANDOFF.md` describes it
  (`city/animated-demo-2026-12-07-v3/`: `scene-config.js`, `animation.js`, `art/` with cow, soldier, bird and fish strips,
  122 window masks, smoke, steam, sawdust, crane, stock layers). It is drawn for the **V3 restyled maximum city only**, a
  different painting from the development set's base and patches, and its own guide says: "Maximum-level registration
  only ... Do not apply this maximum city's coordinates to lower levels." So none of it can be laid over the set the City
  draws without new art.

What would make the City move, per site of the development set (1536 x 1024 canvas, the manifest's boxes), all to play as
CSS steps (`steps(n)` on a horizontal strip, `background-position`) or opacity loops under
`@media (prefers-reduced-motion: no-preference)`, paused while the City is closed:

| Picture | Canvas | Placed at | Prompt subject |
|---|---|---|---|
| `city-development/anim/smoke-strip.png` | 8 frames of 64 x 128, transparent, one row | each working chimney's top, per site and level (a `chimneys` list in the manifest: x, y in canvas px, per level) | A thin grey-white wisp of coal smoke rising and thinning, ink-and-wash, looping (frame 8 runs into frame 1). |
| `city-development/anim/<site>-l<level>-windows.png` | the patch's own box, transparent | over the patch, same box and z-index + 1 | Only the patch's lit window panes in warm amber, everything else transparent; faded in and out as the building works. One per production site and level (32). |
| `city-development/anim/train-strip.png` or `train-steam-strip.png` | 6 frames of 96 x 96 | the incoming train's chimney (447, 578) | Engine steam puffs for the standing train (it must not move: the patch is registered). |
| `city-development/anim/soldiers-strip.png` | 4 frames of 96 x 128 | the army parade ground (the army patch's ranks, positions in the manifest) | The V3 soldier idle strip redrawn to the development set's scale, and the army patch with its painted ranks removed (a clean plate). |
| `city-development/anim/cows-strip.png` | 4 frames of 128 x 128 | the farm's pen, per farm level | The V3 grazing cow strip at the set's scale, and farm patches with their painted cows removed. |

The manifest would carry the anchors (`animation.layers[]`: site, level, file, frame size, count, period, anchor); FR-1054's
test fails as soon as the `animation` field changes, to ask for the wiring.

## 12. Diplomacy screen marks (2026-12-09, roadmap G12, FR-1067, FR-1072, FR-1073): still wanted

The original's Diplomacy screen (owner feedback `08` to `10`) draws an "i" medallion on its Information card, a padlock
on the "each turn" grants and a ringed crate on the total boycott. The pack has none of them; G12 draws three stand-in
inline SVGs, each marked `data-art`:

| Picture | Canvas | Shown at | Stand-in today | Prompt subject |
|---|---|---|---|---|
| `diplomacy/info.png` | 128×128 icon, transparent, centre | 30 px on the Information file card (`ScreenTabs.tsx`) | `InfoMedallion`: a parchment disc with a blue ring and a blue "i" | A round enamel medallion with a bold lower-case "i" in deep blue on ivory, a thin brass rim; reads at 24 px. |
| `diplomacy/padlock.png` | 64×64 icon, transparent, centre | 22 px at the corner of each "Give $N each turn" button (`CountryDetails.tsx`, `Padlock`) | a brass padlock, ink outline | A small brass padlock, closed, charcoal contour, ochre wash; reads at 16 px on parchment. |
| `diplomacy/total-boycott.png` | 128×128 icon, transparent, centre | 48 px in the Trade policies "Total boycott" toggle (`CountryDetails.tsx`, `BoycottMark kind="total"`) | the boycott crate inside a red ring | The boycott crate struck through, inside a heavy red ring with a chain across it; reads at 32 px. |

Wire them as `InkPicture`s through `DIPLOMACY_ART` in `inkArt.ts` in place of the three components; the colony boycott
already borrows `diplomacy/empire.png` beside the boycott crate.

## 13. Sick worker and Next unit (2026-12-10, roadmap H3 and H5, FR-1091): still wanted

Owner 2026-12-10: "when there is not enough food workers become sick, new icon needed". The City HUD shows the sick
count with a stand-in inline SVG (`SickIcon` in `src/app/components/city/SickIcon.tsx`: a worker's bust with a bandage
and a red cross badge).

| Picture | Canvas | Shown at | Prompt subject |
|---|---|---|---|
| `worker-icons/sick.png` | 128×128 icon, transparent, centre | 28 px in the City HUD beside the worker grades, with the count and the labour lost | The pack's worker bust (as `worker-icons/untrained.png`) pale and hunched, a bandage round the head and a small red cross badge at the top right; charcoal contours, ivory wash; reads at 24 px. |

Wire `worker-icons/sick.png` in `CityHud.tsx` (an `InkPicture` in place of `SickIcon`, a `GRADE_ART`-like entry in `inkArt.ts`).

## 14. The Admiral (2026-12-11, roadmap J10, FR-1194): still wanted

Five Ships-of-the-Line earn an Admiral and a flagship (rules 08 §3, §6). His reward card (FR-721) shows the squadron
mark (`NAVAL_MARK_ART.fleet`) as a stand-in, in `RewardModal.tsx`; the General's card shows `army/general.png`.

| Picture | Canvas | Shown at | Prompt subject |
|---|---|---|---|
| `army/admiral.png` | 256×256, transparent, centre | 112 px on the reward card | An admiral of about 1820 in a bicorne and a dark coat with epaulettes, a telescope under his arm, a Ship-of-the-Line under sail behind him; the pack's charcoal contours and ivory wash, as `army/general.png`. |

Wire `army/admiral.png` in `RewardModal.tsx` (an `ADMIRAL_ART` beside `GENERAL_ART` in `inkArt.ts`).

## 15. HUD unit buttons (2026-12-12, roadmap L, FR-1301, FR-1312): five from the pack, six painted stand-ins

Owner 2026-12-12: "can you generate those icons/resources yourself?", then "the icons not matching the theme". So the
unit buttons (`HudIcon` in `src/app/components/HUD/orders/HudIcons.tsx`, 36 px) now wear the pack's painted objects:

| Button | Picture | Source |
|---|---|---|
| Map (choose on the map) | the brass compass, `ui/center.png` | pack |
| Details | the open ledger and quill, `ui/deal-book.png` | pack |
| No orders this turn | the hourglass, `map-ui/job-develop.png` | pack |
| Wake | the hand bell, `status/warning.png` | pack |
| Disband | the broken wax seal, `status/error.png` | pack |
| Next | a wooden signpost arrow | stand-in SVG, `data-art="hud-next-standin"` |
| Sleep | a pale crescent moon, star and "z" | stand-in SVG |
| Defend | an iron heater shield, brass rim, red band | stand-in SVG |
| Cancel | a red arrow curling back over a paper slip | stand-in SVG |
| Home | a cottage, cream walls, red roof | stand-in SVG |
| Anchor | an iron anchor with a rope ring | stand-in SVG |
| Tactical map (`lens`, FR-1401) | a magnifying glass, brass rim | stand-in SVG |
| Technology (`gear`, FR-1401) | an iron cogwheel | stand-in SVG |

The stand-ins copy the pack's manner (brown ink outline, flat paint, one light and one shade) on a 64×64 grid.
Optional painted replacements: `hud/next.png`, `hud/sleep.png`, `hud/defend.png`, `hud/cancel.png`, `hud/home.png`,
`hud/anchor.png`, `hud/lens.png`, `hud/gear.png`, 128×128 transparent, the subjects in the table above in the pack's style preamble. Wire each by adding
it to `PACK` in `HudIcons.tsx`.

## 16. The Interior Minister and the bank (2026-12-26, roadmap R4, R3, FR-1576, FR-1585): wanted

The Interior Minister asks for the capital's site and passes on the bank's letters. He has no portrait: the request card
shows our flag, the bank's cards show the Deal Book's picture (`UI_ART.dealBook`).

| File | Size | Shown at | Subject |
|---|---|---|---|
| `ui/interior-minister.png` | as `ui/foreign-minister.png` | 40 px beside his name | A stout official of about 1820 with side whiskers, a dark tailcoat and a rolled town plan under his arm; the pack's charcoal contours and ivory wash. |
| `ui/bank.png` | 256×256, transparent, centre | 112 px on the bank's cards | A strongbox with a wax-sealed letter and a gavel on it. |

Wire them in `MINISTER_ART` and `UI_ART` (`inkArt.ts`), `CapitalSiteCards.tsx` and `RewardModal.tsx`.
