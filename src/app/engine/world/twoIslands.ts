// The map every new game starts on (FR-080, NR-007): two islands in a sea. Island 2 is island 1
// shifted HALF_WIDTH columns east, so a second nation settled there (M4) starts as the player does.
// A shift along a row keeps the hex neighbours (odd rows are offset), a shift across rows would not.
import { MapStyle, type GameMap } from "@/types/Map";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Resource, type Tile } from "@/types/Tile";
import type { LandEdition } from "@/types/World";
import { createTileId } from "@/utils/tileIdUtils";

/**
 * One island's half of the map, one character per tile; odd rows are drawn half a tile right.
 *   ~ sea              F farm (grain)          O orchard (fruit)       R open range (livestock)
 *   P plantation       T hardwood forest       c barren hills, coal    i barren hills, iron ore
 *   @ the capital site: a farm until a nation settles it (startWorld.ts `settleIsland`)
 * No coast tiles (decision Q16): the shore is the land next to the sea, and ports go there.
 */
const HALF: readonly string[] = [
  "~~~~~~~~~~~~",
  "~~~TTTTT~~~~",
  "~~~RTciTT~~~",
  "~~RRTicTiT~~",
  "~~RRRciRcT~~",
  "~~FRRRcRRT~~",
  "~~FFRRRRRT~~",
  "~~FOFRRORRT~",
  "~~FOFFOFRRT~",
  "~~@FOFFORRT~",
  "~~OPFOFFPPT~",
  "~~FOPFOFPPP~",
  "~~~FOPFPPT~~",
  "~~~~TTTTT~~~",
  "~~~~~~~~~~~~",
  "~~~~~~~~~~~~",
];

/** Columns of one island's half; island 2 starts at this column (the continent's provinces use it, FR-147). */
export const HALF_WIDTH = HALF[0].length;
const COLS = 2 * HALF_WIDTH;
const ROWS = HALF.length;

const hidden = (type: ResourceType): Resource => ({ type, level: 0, discovered: false });
const visible = (type: ResourceType): Resource => ({ type, level: 0 });

const LEGEND: Record<string, { terrain: TerrainType; resource?: () => Resource }> = {
  "~": { terrain: TerrainType.Water },
  F: { terrain: TerrainType.Farm, resource: () => visible(ResourceType.Grain) },
  "@": { terrain: TerrainType.Farm, resource: () => visible(ResourceType.Grain) },
  O: { terrain: TerrainType.Orchard, resource: () => visible(ResourceType.Fruit) },
  R: { terrain: TerrainType.OpenRange, resource: () => visible(ResourceType.Livestock) },
  P: { terrain: TerrainType.Plantation, resource: () => visible(ResourceType.Cotton) },
  T: { terrain: TerrainType.HardwoodForest, resource: () => visible(ResourceType.Timber) },
  c: { terrain: TerrainType.BarrenHills, resource: () => hidden(ResourceType.Coal) },
  i: { terrain: TerrainType.BarrenHills, resource: () => hidden(ResourceType.IronOre) },
};

const charAt = (x: number, y: number): string => HALF[y][x % HALF_WIDTH];

/** Where the capitals go, one per island: [0] the player's, [1] the second nation's (M4). */
export const CAPITAL_SITES: readonly { x: number; y: number }[] = (() => {
  const y = HALF.findIndex((row) => row.includes("@"));
  const x = HALF[y].indexOf("@");
  return [{ x, y }, { x: x + HALF_WIDTH, y }];
})();

/**
 * FR-585 (land edition 2): a short river on each island's east shore, through open range into the forest, its mouth
 * at the sea east of island column 10, row 8. Island-relative, so the twin islands stay symmetric. New land on the
 * Great Power islands themselves moved the protected measurements (docs/ai-tuning/BACKLOG.md T-011), so the river is
 * the only change here.
 */
export const ISLAND_RIVER: readonly (readonly [number, number])[] = [[9, 8], [10, 8]];

/**
 * FR-875 (land edition 4; owner 2026-12-05: "not enough rivers and they are too short"): the east river rises at the foot
 * of the hills, at (7,5), and runs (8,6), (8,7) into its old course to the sea; a second river rises below the bare hill at
 * (4,4) and runs west by (4,6), (3,7) to the sea past (2,7). Both keep off the hills, the mountains, the capital and its
 * ring. Island-relative, so the twins stay symmetric.
 */
export const EDITION_4_ISLAND_RIVERS: readonly (readonly [number, number])[] = [
  [7, 5], [8, 6], [8, 7],
  [4, 5], [4, 6], [3, 7], [2, 7],
];

/**
 * FR-690 (land edition 3): hills and mountains apart, as in the original's hill country. On each island (island column,
 * row) a short range of three mountains in the middle of the hills, two keeping the tile's own hidden mineral and one bare
 * where a forest stood, and two bare barren hills beside them where open range stood. "Bare" holds no known deposit: a
 * prospector's survey there may find a mineral or nothing (developmentSystem `surveyDeposit`; rules 02: hills and
 * mountains "may yield nothing"). Island-relative, so the twins stay symmetric.
 */
export const EDITION_3_ISLAND_LAND: Readonly<Record<string, { terrain: TerrainType; keepsResource: boolean }>> = {
  "6,2": { terrain: TerrainType.Mountains, keepsResource: true }, // the iron
  "6,3": { terrain: TerrainType.Mountains, keepsResource: true }, // the coal
  "7,2": { terrain: TerrainType.Mountains, keepsResource: false }, // was hardwood forest
  "4,4": { terrain: TerrainType.BarrenHills, keepsResource: false }, // was open range
  "7,4": { terrain: TerrainType.BarrenHills, keepsResource: false }, // was open range
};

/**
 * FR-930 (land edition 5; roadmap D6, BACKLOG T-011, bug B-A07): the full terrain on each Great Power island (island
 * column, row), so both hand-made worlds have land to drill and every terrain of the original's homelands. Two swamps
 * hold hidden oil (a prospector finds it after Oil Drilling, rules 02 section 4), edition 3's bare mountain holds hidden
 * gold, and a wool pasture, a scrub forest and dry plains join the farms. Gems stay on minor land (rules 02: "gems only in
 * Minor Nations"; the continent's Arvelia, FR-931). Each keeps off the capital and its ring, the province seats and the
 * rivers. Island-relative, so the twins stay symmetric.
 */
export const EDITION_5_ISLAND_LAND: Readonly<Record<string, { terrain: TerrainType; resource: () => Resource }>> = {
  "3,2": { terrain: TerrainType.Swamp, resource: () => hidden(ResourceType.Oil) }, // was open range
  "10,11": { terrain: TerrainType.Swamp, resource: () => hidden(ResourceType.Oil) }, // was plantation
  "7,2": { terrain: TerrainType.Mountains, resource: () => hidden(ResourceType.Gold) }, // edition 3's bare mountain
  "2,4": { terrain: TerrainType.FertileHills, resource: () => visible(ResourceType.Wool) }, // was open range
  "8,13": { terrain: TerrainType.ScrubForest, resource: () => visible(ResourceType.Timber) }, // was hardwood forest
  "3,12": { terrain: TerrainType.DryPlains, resource: () => visible(ResourceType.Grain) }, // was farm
};

function tileAt(x: number, y: number, edition: LandEdition): Tile {
  const key = `${x % HALF_WIDTH},${y}`;
  const fifth = edition >= 5 ? EDITION_5_ISLAND_LAND[key] : undefined;
  const drawn = fifth ?? LEGEND[charAt(x, y)];
  const hill = edition >= 3 && !fifth ? EDITION_3_ISLAND_LAND[key] : undefined;
  const terrain = hill?.terrain ?? drawn.terrain;
  const resource = hill && !hill.keepsResource ? undefined : drawn.resource;
  const here = ([rx, ry]: readonly [number, number]) => rx === x % HALF_WIDTH && ry === y;
  const river = (edition >= 2 && ISLAND_RIVER.some(here)) || (edition >= 4 && EDITION_4_ISLAND_RIVERS.some(here));
  return {
    id: createTileId(x, y),
    x,
    y,
    terrain,
    ...(river && { hasRiver: true }),
    resource: resource?.(),
    workers: [],
    explored: true,
    visible: true,
  };
}

/**
 * The 24x16 two-island map with nobody on it: no owner, city or worker anywhere. Edition 2 adds the river (FR-585), 3 the
 * hills and mountains (FR-690), 4 the longer rivers (FR-875), 5 the full terrain (FR-930).
 */
export function twoIslandsMap(edition: LandEdition = 1): GameMap {
  return {
    config: { cols: COLS, rows: ROWS, style: MapStyle.SquareGrid },
    tiles: Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => tileAt(x, y, edition))),
  };
}
