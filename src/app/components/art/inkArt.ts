// The one table from the game to Nathan's approved art pack (NR-031, NR-032; FR-272, FR-318): public/assets/ink-and-wash/,
// kept as supplied (its manifest lists every file with its checksum). Art ids are not game enums, so every use of the pack
// goes through this file; tests/ui/inkArt.test.ts checks each entry of INK_ART_FILES against the manifest and the files on
// disk, and that INK_ART_FILES and INK_ART_UNUSED together are exactly the manifest's files.
import type { RegimentType } from "@/engine";
import type { MerchantShipType, WarshipType } from "@/definisions/ships";
import { TECHNOLOGIES } from "@/definisions/technologies";
import type { Overture } from "@/types/Diplomacy";
import type { IndustryType, WorkerGrade } from "@/types/Industry";
import { ResourceType, type WarehouseCommodities } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import { WorkerStatus, type WorkerType } from "@/types/Workers";
import type { Minister } from "../news/ministerAdvice";

/** Where the pack is served from (Next serves public/ at the root). */
export const INK_ART_BASE = "/assets/ink-and-wash/";

/** The pack's picture families (the manifest's `family`). */
export type InkFamily =
  | "workers"
  | "goods"
  | "army"
  | "navy"
  | "buildings"
  | "terrain"
  | "infrastructure"
  | "improvements"
  | "city"
  | "map-ui"
  | "worker-icons"
  | "ui"
  | "status"
  | "diplomacy"
  | "market"
  | "council"
  | "technology"
  | "naval-marks";

/**
 * Where a picture's subject stands in its box: full-body figures (workers, army, buildings) on the bottom centre, above
 * an 18 px transparent margin; everything else centred. The manifest's anchor without its note.
 */
export type InkAnchor = "bottom-center" | "center";

/** One pack file the game uses, as the manifest lists it. */
export interface InkArtFile {
  /** The manifest's `file`, relative to INK_ART_BASE ("goods/steel.png"). */
  readonly file: string;
  readonly family: InkFamily;
  /** The file's own size in px (its viewBox for an SVG). */
  readonly width: number;
  readonly height: number;
  readonly anchor: InkAnchor;
}

const listed = new Map<string, InkArtFile>();

/** Names one pack file: records it once for INK_ART_FILES and gives its URL. */
function packArt(file: string, family: InkFamily, width: number, height: number, anchor: InkAnchor = "center"): string {
  if (!listed.has(file)) listed.set(file, { file, family, width, height, anchor });
  return `${INK_ART_BASE}${file}`;
}
/** A full-body figure: 256x256, standing on the bottom centre. */
const figure = (family: "workers" | "army" | "buildings" | "navy", file: string) => packArt(file, family, 256, 256, "bottom-center");
/** A map object (terrain, improvement, depot, port, fort): 256x256, centred. */
const mapObject = (family: "terrain" | "improvements" | "infrastructure", file: string) => packArt(file, family, 256, 256);
/** An economy icon (goods, worker grades): 128x128, centred; reviewed at 22 px. */
const icon = (family: "goods" | "worker-icons" | "ui" | "map-ui" | "status" | "diplomacy" | "market" | "council" | "technology" | "naval-marks", file: string) => packArt(file, family, 128, 128);

/**
 * The era-1 picture of each regiment type. The pack draws three eras per Imp1 line (light infantry: light infantry,
 * sharpshooters, rangers; light artillery: horse artillery, field artillery, mobile artillery; heavy artillery: heavy
 * artillery, siege artillery, railroad gun), so the era-1 Light Artillery is the horse artillery and the era-1
 * Artillery the heavy artillery.
 */
const REGIMENT_ART: Record<RegimentType, string> = {
  minutemen: figure("army", "army/militia.png"),
  skirmishers: figure("army", "army/light-infantry.png"),
  regulars: figure("army", "army/regulars.png"),
  grenadiers: figure("army", "army/grenadiers.png"),
  hussars: figure("army", "army/hussars.png"),
  cuirassiers: figure("army", "army/cuirassiers.png"),
  lightArtillery: figure("army", "army/horse-artillery.png"),
  artillery: figure("army", "army/heavy-artillery.png"),
  sappers: figure("army", "army/sappers.png"),
  // FR-708: era 2. FR-950: the era-2 militia and the Combat Engineers have their own figures (art of 2026-12-04).
  militia: figure("army", "army/militia-era-2.png"),
  sharpshooters: figure("army", "army/sharpshooters.png"),
  rifleInfantry: figure("army", "army/rifle-infantry.png"),
  guards: figure("army", "army/guards.png"),
  scouts: figure("army", "army/scouts.png"),
  carbineers: figure("army", "army/carbine-cavalry.png"),
  fieldArtillery: figure("army", "army/field-artillery.png"),
  siegeArtillery: figure("army", "army/siege-artillery.png"),
  combatEngineers: figure("army", "army/combat-engineers.png"),
  // FR-865: era 3. FR-950: the Conscripts have their own figure; the Saboteurs are the pack's demolitionists.
  conscripts: figure("army", "army/conscripts.png"),
  rangers: figure("army", "army/rangers.png"),
  infantry: figure("army", "army/modern-infantry.png"),
  machineGunners: figure("army", "army/machine-gunners.png"),
  mechInfantry: figure("army", "army/mechanised-cavalry.png"),
  armor: figure("army", "army/armour.png"),
  mechArtillery: figure("army", "army/mobile-artillery.png"),
  railroadGuns: figure("army", "army/railroad-gun.png"),
  saboteurs: figure("army", "army/demolitionists.png"),
};

/** The regiment type's picture. */
export const regimentArt = (type: RegimentType): string => REGIMENT_ART[type];

/** FR-951: a General, the mounted officer of the reward card (FR-716) and the Army screen's Generals (FR-715). */
export const GENERAL_ART = figure("army", "army/general.png");

/**
 * FR-952: the portrait of each minister who speaks in the game: the advice in the Imperial Times (FR-658 to FR-660) and
 * the reward cards (FR-721). No Trade Minister speaks yet (ui/trade-minister.png is in INK_ART_UNUSED).
 */
export const MINISTER_ART: Readonly<Record<Minister, string>> = {
  "Foreign Minister": icon("ui", "ui/foreign-minister.png"),
  "Defense Minister": icon("ui", "ui/defense-minister.png"),
};

/** The fort levels the pack draws (infrastructure/fort-1.png to fort-3.png, centred). */
export const FORT_LEVELS = [1, 2, 3] as const;
const FORT_ART = FORT_LEVELS.map((level) => mapObject("infrastructure", `infrastructure/fort-${level}.png`));

/** The fort's picture; none below level 1, the strongest fort above level 3. */
export const fortArt = (level: number): string | undefined =>
  level >= 1 ? FORT_ART[Math.min(Math.floor(level), FORT_LEVELS.length) - 1] : undefined;

/**
 * The pack's RED attack arrow (120x56): a broad curved arrow whose tail's middle and tip are the points below, in the
 * file's own units. The map scales and turns it so they land on the two army markers (FR-273).
 */
export const ATTACK_ARROW_ART = {
  url: packArt("map-ui/army-attack.svg", "map-ui", 120, 56),
  width: 120,
  height: 56,
  /** The middle of the tail's edge, from (7, 36.3) to (9, 51.7). */
  tail: { x: 8, y: 44 },
  tip: { x: 112, y: 9 },
} as const;

/**
 * FR-771 (owner 2026-12-02): the attack arrow's outline and its two wash strokes, copied from map-ui/army-attack.svg in
 * its 120 x 56 units, so the map draws a march as the same arrow in the movement green (no second file to load).
 */
export const ARROW_SHAPE = {
  body: "M7 36.3C31 38.8 51.6 36.7 72 27.5C82.3 22.9 90 17.3 98 13.1L95.8 8.7L112 9L103.8 22.4L101.5 18.2C93.7 22.2 87.2 27.8 79.4 32.7C57.4 46.6 31.3 53.2 9 51.7Z",
  light: "M9.2 37.7C35 39.8 57 36.1 75.5 27.7C85.2 23.5 93.7 17.1 99.5 14.5L98 11L108.5 10.35C98.4 16.8 88.4 24.2 76.8 30.6C55 42.2 32.5 43.6 9.9 41.2Z",
  shade: "M10 47.7C35.3 49.6 59.7 44 79.7 32.2C62.5 44.7 37.4 51.3 10.1 50.6Z",
} as const;

/** Each capital building's picture (FR-318 (f)): the camelCase id in kebab-case, but the refinery and the armoury. */
const BUILDING_ART: Record<IndustryType, string> = {
  textileMill: figure("buildings", "buildings/textile-mill.png"),
  clothingFactory: figure("buildings", "buildings/clothing-factory.png"),
  lumberMill: figure("buildings", "buildings/lumber-mill.png"),
  furnitureFactory: figure("buildings", "buildings/furniture-factory.png"),
  steelMill: figure("buildings", "buildings/steel-mill.png"),
  metalWorks: figure("buildings", "buildings/metal-works.png"),
  refinery: figure("buildings", "buildings/oil-refinery.png"),
  foodProcessing: figure("buildings", "buildings/food-processing.png"),
  railyard: figure("buildings", "buildings/railyard.png"),
  university: figure("buildings", "buildings/university.png"),
  armoury: figure("buildings", "buildings/armory.png"),
  shipyard: figure("buildings", "buildings/shipyard.png"),
  powerPlant: figure("buildings", "buildings/power-plant.png"),
  warehouse: figure("buildings", "buildings/warehouse.png"),
  capitol: figure("buildings", "buildings/capitol.png"),
  tradeSchool: figure("buildings", "buildings/trade-school.png"),
};

/** The building's picture (FR-333, FR-334). */
export const buildingArt = (building: IndustryType): string => BUILDING_ART[building];

/** The Council screen's header picture (FR-298): the capitol. */
export const CAPITOL_ART = BUILDING_ART.capitol;

const CAPITAL_ART = mapObject("terrain", "terrain/capital.png");
/** Each terrain's map picture (FR-318 (a)); water, river and coast have none (the ground draws them, FR-321). */
const TERRAIN_ART: Record<TerrainType, string | undefined> = {
  dryPlains: mapObject("terrain", "terrain/dry-plains.png"),
  openRange: mapObject("terrain", "terrain/open-range.png"),
  horseRanch: mapObject("terrain", "terrain/horse-ranch.png"),
  plantation: mapObject("terrain", "terrain/plantation.png"),
  farm: mapObject("terrain", "terrain/farm.png"),
  orchard: mapObject("terrain", "terrain/orchard.png"),
  fertileHills: mapObject("terrain", "terrain/fertile-hills.png"),
  barrenHills: mapObject("terrain", "terrain/barren-hills.png"),
  mountains: mapObject("terrain", "terrain/mountains.png"),
  hardwoodForest: mapObject("terrain", "terrain/hardwood-forest.png"),
  scrubForest: mapObject("terrain", "terrain/scrub-forest.png"),
  swamp: mapObject("terrain", "terrain/swamp.png"),
  desert: mapObject("terrain", "terrain/desert.png"),
  tundra: mapObject("terrain", "terrain/tundra.png"),
  water: undefined,
  river: undefined,
  town: mapObject("terrain", "terrain/town.png"),
  capital: CAPITAL_ART,
  coast: undefined,
};
/** Fertile hills that hold wool show the wool pasture (sheep, no fence) instead of the bare hills (Q62). */
const WOOL_PASTURE_ART = mapObject("terrain", "terrain/wool-pasture.png");

/** The terrain's map picture (FR-318 (a)); `resource` only matters on fertile hills (wool pasture). */
export const terrainArt = (terrain: TerrainType, resource?: ResourceType): string | undefined =>
  terrain === TerrainType.FertileHills && resource === ResourceType.Wool ? WOOL_PASTURE_ART : TERRAIN_ART[terrain];

/** The improvement pictures' name per resource (FR-318 (b)); fish and horses have no tiers. */
const IMPROVEMENT_STEM: Record<ResourceType, string | undefined> = {
  grain: "farm",
  livestock: "ranch",
  fruit: "orchard",
  fish: undefined,
  cotton: "plantation",
  wool: "wool",
  // improvements/horse-ranch-1.png is a fenced variant of the horse ranch, not a level (INK_ART_UNUSED)
  horses: undefined,
  timber: "forestry",
  coal: "mine",
  ironOre: "mine",
  oil: "oil-well",
  gold: "mine",
  gems: "mine",
};
const IMPROVEMENT_ART = Object.fromEntries(
  Object.entries(IMPROVEMENT_STEM).map(([type, stem]) => [
    type,
    stem === undefined ? undefined : [1, 2, 3].map((level) => mapObject("improvements", `improvements/${stem}-${level}.png`)),
  ])
) as Record<ResourceType, readonly string[] | undefined>;

/** The improvement's picture at levels 1 to 3 (FR-318 (b)); none at level 0 (the terrain shows) and for fish and horses. */
export const improvementArt = (type: ResourceType, level: number): string | undefined =>
  Number.isInteger(level) && level >= 1 && level <= 3 ? IMPROVEMENT_ART[type]?.[level - 1] : undefined;

/** The pack's spring (a pond in grass). Not drawn since FR-1330 (a river rises as a thin thread); its frame stays so the sheet's other frames keep their places. */
export const RIVER_SPRING_ART = mapObject("terrain", "terrain/river-source.png");

/** The coal and fish marks share a lossless 128 px sheet (scripts/build-map-tiles-atlas.mjs, FR-339). */
export const COAL_FISH_ATLAS = "/assets/map-atlases/coal-fish.webp";

/** FR-733: a town's size (`townSize`): a hamlet, a village once connected, a town once its industry has started. */
export type TownSize = "hamlet" | "village" | "town";
/** FR-733: the picture of each town size (terrain/town.png stays the full town). */
export const TOWN_SIZE_ART: Readonly<Record<TownSize, string>> = {
  // The manifest anchors these two at the bottom centre (an 18 px transparent bottom margin), unlike terrain/town.png
  hamlet: packArt("terrain/town-hamlet.png", "terrain", 256, 256, "bottom-center"),
  village: packArt("terrain/town-village.png", "terrain", 256, 256, "bottom-center"),
  town: TERRAIN_ART[TerrainType.Town]!,
};

/**
 * FR-739 (replaces the capital-farmland and wool-town sheets): every picture a map tile can show (`tileArt`,
 * `seatTileArt`), each terrain's, the wool pasture, each improvement at levels 1 to 3, and the hamlet and village (FR-733),
 * is a 128 px frame of one lossless
 * sheet (scripts/build-map-tiles-atlas.mjs, public/assets/map-atlases/map-tiles.json), so the map costs one request of the
 * FR-339 first-paint budget and a tile that gains a level asks for no new file.
 */
export const MAP_TILES_ATLAS = "/assets/map-atlases/map-tiles.webp";
export const MAP_TILE_FRAMES: readonly string[] = [
  ...new Set([
    ...Object.values(TERRAIN_ART).filter((src): src is string => src !== undefined),
    WOOL_PASTURE_ART,
    ...Object.values(IMPROVEMENT_ART).flatMap((levels) => levels ?? []),
    // FR-733: appended, so the frames before keep their places
    TOWN_SIZE_ART.hamlet,
    TOWN_SIZE_ART.village,
  ]),
];
/** A map tile picture's frame on the map-tiles sheet and the sheet's frame count; undefined when it is not on it. */
export const mapTileFrame = (src: string): { index: number; count: number } | undefined => {
  const index = MAP_TILE_FRAMES.indexOf(src);
  return index >= 0 ? { index, count: MAP_TILE_FRAMES.length } : undefined;
};

/**
 * The one picture a map tile shows (FR-322): a capital or town its terrain's; else a resource at level 1 to 3 with an
 * improvement that level's improvement; else the terrain's (a hidden coal hill and an opened one at level 0 both show
 * barren hills). None on water, river and coast.
 */
export const tileArt = (tile: Pick<Tile, "terrain" | "resource">): string | undefined => {
  if (tile.terrain === TerrainType.Capital || tile.terrain === TerrainType.Town) return terrainArt(tile.terrain);
  const improved = tile.resource ? improvementArt(tile.resource.type, tile.resource.level) : undefined;
  return improved ?? terrainArt(tile.terrain, tile.resource?.type);
};

/** The terrains a mine stands in: barren or fertile hills, and mountains (FR-692). */
const MINE_LAND: readonly TerrainType[] = [TerrainType.BarrenHills, TerrainType.FertileHills, TerrainType.Mountains];

/**
 * FR-692 (owner 2026-12-04: "the original game has hills and mountains, our game only mountains"): a mine at level 1 to 3
 * stands on its land's picture, hills or mountains, so a mine in the hills and one in the mountains differ on the map.
 * The land picture; undefined for every other tile (one picture, FR-322).
 */
export const tileGroundArt = (tile: Pick<Tile, "terrain" | "resource">): string | undefined =>
  tile.resource && IMPROVEMENT_STEM[tile.resource.type] === "mine" && improvementArt(tile.resource.type, tile.resource.level)
    && MINE_LAND.includes(tile.terrain) ? TERRAIN_ART[tile.terrain] : undefined;

/** Each warehouse commodity's picture (FR-318 (c)), by game id; the manifest's labels are not the game's names. */
const GOODS_ART: Record<WarehouseCommodities, string> = {
  grain: icon("goods", "goods/grain.png"),
  livestock: icon("goods", "goods/livestock.png"),
  fruit: icon("goods", "goods/fruit.png"),
  fish: icon("goods", "goods/fish.png"),
  cotton: icon("goods", "goods/cotton.png"),
  wool: icon("goods", "goods/wool.png"),
  horses: icon("goods", "goods/horses.png"),
  timber: icon("goods", "goods/timber.png"),
  coal: icon("goods", "goods/coal.png"),
  ironOre: icon("goods", "goods/iron-ore.png"),
  oil: icon("goods", "goods/oil.png"),
  gold: icon("goods", "goods/gold.png"),
  gems: icon("goods", "goods/gems.png"),
  cannedFood: icon("goods", "goods/canned-food.png"),
  fabric: icon("goods", "goods/fabric.png"),
  paper: icon("goods", "goods/paper.png"),
  lumber: icon("goods", "goods/lumber.png"),
  // The manifest labels it "Cast Iron / Steel": the game's Steel
  steel: icon("goods", "goods/steel.png"),
  fuel: icon("goods", "goods/fuel.png"),
  clothing: icon("goods", "goods/clothing.png"),
  furniture: icon("goods", "goods/furniture.png"),
  hardware: icon("goods", "goods/hardware.png"),
  armaments: icon("goods", "goods/armaments.png"),
};

/** The commodity's picture (FR-331). */
export const goodsArt = (commodity: WarehouseCommodities): string => GOODS_ART[commodity];

/** The minerals and oil whose mine or oil well does not say which one it is: a goods mark says it (FR-323, Q63). */
const MARKED: ReadonlySet<ResourceType> = new Set([ResourceType.Coal, ResourceType.IronOre, ResourceType.Gold, ResourceType.Gems, ResourceType.Oil]);

/** The 16 px mark of a tile's known mineral or oil (FR-323): its goods picture; none while hidden or for any other resource. */
export const resourceMarkArt = (tile: Pick<Tile, "resource">): string | undefined =>
  tile.resource && tile.resource.discovered !== false && MARKED.has(tile.resource.type) ? goodsArt(tile.resource.type) : undefined;

/** Each civilian's full-body figure (FR-318 (d)): workers/<same id>.png. */
const CIVILIAN_ART: Record<WorkerType, string> = {
  prospector: figure("workers", "workers/prospector.png"),
  engineer: figure("workers", "workers/engineer.png"),
  miner: figure("workers", "workers/miner.png"),
  farmer: figure("workers", "workers/farmer.png"),
  rancher: figure("workers", "workers/rancher.png"),
  forester: figure("workers", "workers/forester.png"),
  driller: figure("workers", "workers/driller.png"),
  developer: figure("workers", "workers/developer.png"),
};

/** The civilian's figure (FR-325, FR-332), by its `WorkerType` of `types/Workers.ts`. */
export const civilianArt = (type: WorkerType): string => CIVILIAN_ART[type];

/** The industrial workers' grade icons (FR-318 (e)). */
const GRADE_ART: Record<WorkerGrade, string> = {
  untrained: icon("worker-icons", "worker-icons/untrained.png"),
  trained: icon("worker-icons", "worker-icons/trained.png"),
  expert: icon("worker-icons", "worker-icons/expert.png"),
};

/** The grade's icon (FR-332), by its `WorkerGrade` of `types/Industry.ts`. */
export const gradeArt = (grade: WorkerGrade): string => GRADE_ART[grade];

/** The labour icon (FR-332). */
export const LABOUR_ART = icon("worker-icons", "worker-icons/labour.png");

/** The depot and the port, drawn as small marks on their tile (FR-324). */
export const DEPOT_ART = mapObject("infrastructure", "infrastructure/depot.png");
export const PORT_ART = mapObject("infrastructure", "infrastructure/port.png");

/** The straight rail piece (42x16): the build-rail cursor (FR-379). The map draws its rail itself (FR-570, replaces FR-328). */
export const RAIL_ART = { url: packArt("infrastructure/rail-straight.svg", "infrastructure", 42, 16), width: 42, height: 16 } as const;

/** The selection mark: four corner brackets with a pale halo over the tile's outer 42x42 box (FR-326). */
export const SELECTION_ART = { url: packArt("map-ui/tile-selection.svg", "map-ui", 42, 42), width: 42, height: 42 } as const;

/** The station marks' own size in px (both 12x12). */
export const STATION_ART_PX = 12;
/** A depot's or port's state by shape as well as colour (FR-324): a filled disc when connected, a ring when not. */
export const STATION_ART = {
  connected: packArt("map-ui/station-connected.svg", "map-ui", STATION_ART_PX, STATION_ART_PX),
  disconnected: packArt("map-ui/station-disconnected.svg", "map-ui", STATION_ART_PX, STATION_ART_PX),
} as const;

/** The ground textures' own size in px (all 512x512): they repeat at this size from the map's origin (FR-321). */
export const GROUND_ART_PX = 512;
/** The ground's textures (FR-321): the grass under all land, the deep water, and the desert and tundra patches. */
export const GROUND_ART = {
  grass: packArt("terrain/grass-base.png", "terrain", GROUND_ART_PX, GROUND_ART_PX),
  water: packArt("terrain/open-water.png", "terrain", GROUND_ART_PX, GROUND_ART_PX),
  desert: packArt("terrain/desert-base.png", "terrain", GROUND_ART_PX, GROUND_ART_PX),
  tundra: packArt("terrain/tundra-base.png", "terrain", GROUND_ART_PX, GROUND_ART_PX),
} as const;

/**
 * The pictures the map's cursors are drawn from (FR-330), by the cursor's name in `hooks/useTileVisuals.ts`; a develop
 * action's cursor is the developing civilian's figure, `civilianArt(action.workerType)`.
 */
export const CURSOR_ART = {
  prospect: CIVILIAN_ART.prospector,
  constructFort: FORT_ART[0],
  constructRail: RAIL_ART.url,
  constructModal: CIVILIAN_ART.engineer,
  citySite: CAPITAL_ART,
} as const;

/** The interface icons (FR-664), by use: the top bar's buttons and the dialogs' titles. */
export const UI_ART = {
  market: icon("ui", "ui/market.png"),
  dealBook: icon("ui", "ui/deal-book.png"),
  diplomacy: icon("ui", "ui/diplomacy.png"),
  center: icon("ui", "ui/center.png"),
  advanceTurn: icon("ui", "ui/advance-turn.png"),
  finalScores: icon("ui", "ui/final-scores.png"),
  about: icon("ui", "ui/about.png"),
  newGame: icon("ui", "ui/new-game.png"),
  council: icon("ui", "ui/council.png"),
  stats: icon("ui", "ui/stats.png"),
  dashboard: icon("ui", "ui/dashboard.png"),
  attack: icon("ui", "ui/attack.png"),
  battle: icon("ui", "ui/battle.png"),
} as const;
export type UiArtName = keyof typeof UI_ART;

/**
 * The interface sheet (FR-664, scripts/build-ui-atlas.mjs): the UI icons and the top bar's three buildings, each reduced to
 * a 48 px frame, side by side in one lossless WebP, so the top bar costs one request of the FR-339 budget. The order is the
 * sheet's (public/assets/map-atlases/ui-icons.json, checked by tests/ui/uiAtlas.test.ts).
 */
export const UI_ATLAS = "/assets/map-atlases/ui-icons.webp";
export const UI_ATLAS_FRAMES: readonly string[] = [
  ...Object.values(UI_ART),
  BUILDING_ART.warehouse,
  BUILDING_ART.capitol,
  BUILDING_ART.railyard,
];

/**
 * The map's and Tile Info's small marks (FR-665): the civilians' stack, the three job marks, the empty survey, the Army
 * screen's camp, the town's states and seat, and a civilian's state. One sheet like the interface's, 48 px frames
 * (public/assets/map-atlases/map-marks.json).
 */
export const MARK_ART = {
  // FR-1327: no longer drawn (a stack shows one civilian and its count); its frame stays, so the sheet need not be rebuilt
  civilians: figure("workers", "workers/group.png"),
  prospecting: icon("map-ui", "map-ui/job-prospect.png"),
  development: icon("map-ui", "map-ui/job-develop.png"),
  construction: icon("map-ui", "map-ui/job-construct.png"),
  surveyEmpty: icon("map-ui", "map-ui/survey-empty.png"),
  army: figure("army", "army/camp-1.png"),
  // FR-677: the pane's camp grows with its regiments; the militia mark is not drawn since FR-1620, its frame stays
  camp2: figure("army", "army/camp-2.png"),
  camp3: figure("army", "army/camp-3.png"),
  camp4: figure("army", "army/camp-4.png"),
  militia: icon("map-ui", "map-ui/militia.png"),
} as const;
export type MarkArtName = keyof typeof MARK_ART;

/** FR-677: an army's camp in the right pane by its regiments: 1 the one tent, 2 and 3 their camps, 4 or more the largest. */
export const campArt = (regiments: number): string =>
  regiments >= 4 ? MARK_ART.camp4 : regiments === 3 ? MARK_ART.camp3 : regiments === 2 ? MARK_ART.camp2 : MARK_ART.army;

/**
 * FR-675, FR-733: a province's seat that is not a capital draws its town at its size (`true`: the full town); any other
 * tile its own picture (FR-322).
 */
export const seatTileArt = (tile: Pick<Tile, "terrain" | "resource">, seat: boolean | TownSize): string | undefined =>
  seat && tile.terrain !== TerrainType.Capital ? TOWN_SIZE_ART[seat === true ? "town" : seat] : tileArt(tile);

/** The empty-survey mark (FR-665): a site a prospector searched and found nothing on; none anywhere else. */
export const surveyMarkArt = (tile: Pick<Tile, "prospected" | "resource">): string | undefined =>
  tile.prospected && !tile.resource ? MARK_ART.surveyEmpty : undefined;

/** A town's state (FR-623) and a seat with no state of ours: the pictures of the town marks (FR-665). */
export const TOWN_STATUS_ART = {
  Idle: icon("map-ui", "map-ui/town-idle.png"),
  Developing: icon("map-ui", "map-ui/town-developing.png"),
  Producing: icon("map-ui", "map-ui/town-producing.png"),
  Disconnected: icon("map-ui", "map-ui/town-disconnected.png"),
  seat: icon("map-ui", "map-ui/town-seat.png"),
} as const;

/**
 * FR-773 (owner 2026-12-02: "a different icon on the map: rail, walking, by sea, attack"): the mark beside a move's
 * count on its map arrow.
 */
export const MOVE_KIND_ART = {
  walk: icon("status", "status/worker-moved.png"),
  rail: mapObject("infrastructure", "infrastructure/depot.png"),
  sea: icon("naval-marks", "navy/marks/fleet.png"),
  attack: icon("ui", "ui/attack.png"),
} as const;

/** A civilian's state in Tile Info (FR-665), by `WorkerStatus` value. */
export const WORKER_STATUS_ART: Record<WorkerStatus, string> = {
  [WorkerStatus.Available]: icon("status", "status/worker-available.png"),
  [WorkerStatus.Moved]: icon("status", "status/worker-moved.png"),
  [WorkerStatus.Working]: icon("status", "status/worker-working.png"),
};

/**
 * FR-821, FR-956: a port's or coastal capital's lighthouse: a lit lamp over a green band while the sea route is open, a
 * dark lamp, a red band and a chain while it is blockaded, so the state shows by more than the colour (FR-093).
 */
export const PORT_LIGHT_ART = {
  open: icon("map-ui", "map-ui/port-open.png"),
  blockaded: icon("map-ui", "map-ui/port-blockaded.png"),
} as const;

export const MARKS_ATLAS = "/assets/map-atlases/map-marks.webp";
export const MARKS_ATLAS_FRAMES: readonly string[] = [
  ...Object.values(MARK_ART),
  ...Object.values(TOWN_STATUS_ART),
  ...Object.values(WORKER_STATUS_ART),
  // FR-739: the map's 16 px fort mark at levels 1 to 3, so a fort on the first map costs no request of its own
  ...FORT_ART,
  // The rivers' spring picture (FR-874), not drawn since FR-1330: kept so the frames after it keep their places
  RIVER_SPRING_ART,
  // FR-956: a port's lighthouse, open and blockaded (appended, so the frames before keep their places)
  PORT_LIGHT_ART.open,
  PORT_LIGHT_ART.blockaded,
];

/** Each sheet with its frames, in the order scripts/build-ui-atlas.mjs lays them. */
export const SHEETS: readonly { readonly url: string; readonly frames: readonly string[] }[] = [
  { url: UI_ATLAS, frames: UI_ATLAS_FRAMES },
  { url: MARKS_ATLAS, frames: MARKS_ATLAS_FRAMES },
];

/** The sheet a table URL is a frame of, with its frame and the sheet's frame count; undefined when it is on none. */
export const sheetFrameOf = (src: string): { sheet: string; index: number; count: number } | undefined => {
  for (const { url, frames } of SHEETS) {
    const index = frames.indexOf(src);
    if (index >= 0) return { sheet: url, index, count: frames.length };
  }
  return undefined;
};

/** Where a table URL sits on the interface sheet: its frame and the sheet's frame count; undefined when it is not on it. */
export const uiFrameOf = (src: string): { index: number; count: number } | undefined => {
  const at = sheetFrameOf(src);
  return at?.sheet === UI_ATLAS ? { index: at.index, count: at.count } : undefined;
};

/** The Diplomacy screen's controls (FR-666): each overture, the grant, the subsidy and the boycott. */
export const DIPLOMACY_ART: Record<Overture | "grant" | "subsidy" | "boycott", string> = {
  consulate: icon("diplomacy", "diplomacy/consulate.png"),
  embassy: icon("diplomacy", "diplomacy/embassy.png"),
  pact: icon("diplomacy", "diplomacy/pact.png"),
  alliance: icon("diplomacy", "diplomacy/alliance.png"),
  war: icon("diplomacy", "diplomacy/war.png"),
  peace: icon("diplomacy", "diplomacy/peace.png"),
  // FR-740, FR-953: the Empire's own scroll
  empire: icon("diplomacy", "diplomacy/empire.png"),
  grant: icon("diplomacy", "diplomacy/grant.png"),
  subsidy: icon("diplomacy", "diplomacy/subsidy.png"),
  boycott: icon("diplomacy", "diplomacy/boycott.png"),
};

/** The Board of Trade's two sides (FR-666). */
export const MARKET_ART = {
  buy: icon("market", "market/buy.png"),
  sell: icon("market", "market/sell.png"),
  /** FR-735: the Board's rise and fall marks beside a price that moved. */
  up: icon("market", "market/price-up.png"),
  down: icon("market", "market/price-down.png"),
} as const;

/** The notices (FR-666, FR-738): a toast by its tone, and the HUD's food and upkeep warnings. */
export const NOTICE_ART = {
  info: icon("status", "status/info.png"),
  error: icon("status", "status/error.png"),
  warning: icon("status", "status/warning.png"),
  success: icon("status", "status/success.png"),
  foodShort: icon("status", "status/food-short.png"),
  upkeep: icon("status", "status/upkeep.png"),
} as const;

/** The Council of Governors' steps (FR-666): the nominees, an abstention and the result. */
export const COUNCIL_ART = {
  ballot: icon("council", "council/ballot.png"),
  voteFor: icon("council", "council/vote-for.png"),
  abstain: icon("council", "council/abstain.png"),
} as const;

const TECHNOLOGY_ART: Readonly<Record<string, string>> = Object.fromEntries(
  TECHNOLOGIES.map((t) => [t.id, icon("technology", `technology/${t.id}.png`)])
);
/** An invention's picture (FR-666), by its TECHNOLOGIES id; undefined for an id the table does not know. */
export const technologyArt = (id: string): string | undefined => TECHNOLOGY_ART[id];

/** The ships the Shipyard builds (FR-666), by their SHIPS and WARSHIPS keys. */
export const SHIP_ART: Record<MerchantShipType | WarshipType, string> = {
  trader: figure("navy", "navy/trader.png"),
  indiaman: figure("navy", "navy/indiaman.png"),
  clipper: figure("navy", "navy/clipper.png"),
  frigate: figure("navy", "navy/frigate.png"),
  shipOfTheLine: figure("navy", "navy/ship-of-the-line.png"),
  // FR-1177: the pack's own pictures of the later ships
  paddlewheeler: figure("navy", "navy/paddlewheeler.png"),
  freighter: figure("navy", "navy/freighter.png"),
  raider: figure("navy", "navy/raider.png"),
  ironclad: figure("navy", "navy/ironclad.png"),
  armouredCruiser: figure("navy", "navy/armoured-cruiser.png"),
  advancedIronclad: figure("navy", "navy/advanced-ironclad.png"),
  battleCruiser: figure("navy", "navy/battlecruiser.png"),
  dreadnought: figure("navy", "navy/dreadnought.png"),
};
export const shipArt = (type: MerchantShipType | WarshipType): string => SHIP_ART[type];

/** FR-1622: the top of the mast each warship's picture flies its owner's flag from, as shares of the picture's side. */
export const MASTHEAD: Record<WarshipType, { x: number; y: number }> = {
  frigate: { x: 0.392, y: 0.328 },
  shipOfTheLine: { x: 0.387, y: 0.289 },
  raider: { x: 0.578, y: 0.414 },
  ironclad: { x: 0.633, y: 0.477 },
  armouredCruiser: { x: 0.621, y: 0.43 },
  advancedIronclad: { x: 0.297, y: 0.367 },
  battleCruiser: { x: 0.633, y: 0.555 },
  dreadnought: { x: 0.574, y: 0.441 },
};

/** The Fleet screen's marks (FR-666): a squadron, a landing site and a blockade; FR-737: the Sea Battle report's three. */
export const NAVAL_MARK_ART = {
  fleet: icon("naval-marks", "navy/marks/fleet.png"),
  landing: icon("naval-marks", "navy/marks/landing.png"),
  blockade: icon("naval-marks", "navy/marks/blockade.png"),
  seaBattle: icon("naval-marks", "navy/marks/sea-battle.png"),
  damaged: icon("naval-marks", "navy/marks/damaged.png"),
  sunk: icon("naval-marks", "navy/marks/sunk.png"),
} as const;

/** Every pack file the table names, once each, with its family, size and anchor (FR-318, FR-319). */
export const INK_ART_FILES: readonly InkArtFile[] = [...listed.values()];

/** The manifest's other files, each with why the game does not use it (FR-318). */
export const INK_ART_UNUSED: readonly { readonly file: string; readonly reason: string }[] = [
  { file: "army/fort-guns.png", reason: "a fort gun: forts are drawn as buildings, they field no regiment (FR-865)" },
  ...["straight", "bend", "mouth"].map((piece) => ({
    file: `terrain/river-${piece}.png`,
    reason: "a river piece: wide pictures laid tile by tile overlapped the map; rivers are drawn as thin lines (FR-871)",
  })),
  { file: "improvements/horse-ranch-1.png", reason: "a fenced variant of the horse ranch, not a level: horses have no tiers" },
  { file: "infrastructure/rail-curve.svg", reason: "a two-link curve sample; the map draws its own curves tile by tile (FR-570)" },
  { file: "infrastructure/rail-bridge.svg", reason: "a bridge: the map draws its own trestle on a river tile (FR-570)" },
  { file: "map-ui/army-movement-preview.svg", reason: "the curved movement arrow: a march stays a straight line (FR-273, Q69)" },
  { file: "map-ui/army-movement-arrowhead.svg", reason: "the movement arrow's head: a march draws its own head (FR-273)" },
  { file: "map-ui/army-transport.svg", reason: "the curved transport arrow: a march stays a straight line (FR-273, Q69)" },
  { file: "map-ui/army-movement-committed.svg", reason: "its colours only, copied into the army-move tokens (FR-273)" },
  { file: "map-ui/territory-line.svg", reason: "its halo colour only, the map-halo token: one fixed brown cannot show the owner (FR-327)" },
  { file: "map-ui/nation-flag.svg", reason: "its pole and cloth paths only, drawn by NationFlag in each nation's colour and pattern (FR-564)" },
  // The 2026-11-28 additions (docs/art/missing-art.md) are all wired since FR-732 to FR-738; the 2026-12-04 ones since FR-950
  { file: "ui/trade-minister.png", reason: "no Trade Minister speaks in the game yet: the advice and reward cards are the Foreign and Defense Ministers' (FR-952)" },
  { file: "city/city-ground.png", reason: "the painted capital with its Capitol, mine and houses drawn in: the City draws the development set (FR-958)" },
  // FR-964: the City draws the development set, named in components/city/cityDevelopment.ts
  { file: "city/capital-ground.png", reason: "the empty-lot capital: the City draws the development set (FR-958), its own base and a patch per building size" },
  ...["board-of-trade", "foreign-office"].map((office) => ({
    file: `buildings/${office}.png`,
    reason: "an office drawn alone: the City draws the development set (FR-958), where both offices are the Capitol's (its layer's labels)",
  })),
];

/**
 * FR-1311 (owner 2026-12-12: "when I open the industry the icons loading AFTER the popup ... pre load all art for city"):
 * every picture a City building popup draws: the goods, the buildings, labour, the worker grades, the civilians, the
 * regiments and the ships, each once, in that order. The City preloads them after its own scene (cityArtPreload.ts).
 */
export const cityPopupArt = (): string[] => [
  ...new Set([
    ...Object.values(GOODS_ART),
    ...Object.values(BUILDING_ART),
    LABOUR_ART,
    ...Object.values(GRADE_ART),
    ...Object.values(CIVILIAN_ART),
    ...Object.values(REGIMENT_ART),
    ...Object.values(SHIP_ART),
  ]),
];

/** The manifest file a table URL names ("/assets/ink-and-wash/goods/steel.png" -> "goods/steel.png"), for `data-art`. */
export const artFileOf = (url: string): string => (url.startsWith(INK_ART_BASE) ? url.slice(INK_ART_BASE.length) : url);

/** The INK_ART_FILES entry of a table URL (its family, size and anchor); undefined for any other URL. */
export const artInfoOf = (url: string): InkArtFile | undefined => (url.startsWith(INK_ART_BASE) ? listed.get(artFileOf(url)) : undefined);
