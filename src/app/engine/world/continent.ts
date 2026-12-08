// The v2 world, "continent" (FR-145 to FR-147; plan "The v2 world"; decision Q22 option b, taken
// 2026-11-13): the two-island start with four minor nations added in the channel. Arvelia joins the
// two islands as the one land bridge; Sundmark, Lorran and Pellis are islands, reachable only by sea.
// Found the Great Powers before adding Arvelia: settling floods an island over land.
import type { MinorNationId, TileId } from "@/types/Common";
import type { GameMap } from "@/types/Map";
import type { MinorNation } from "@/types/MinorNation";
import type { Nation } from "@/types/Nation";
import type { Province } from "@/types/Province";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import type { LandEdition } from "@/types/World";
import { createTileId, parseTileIdToArray } from "@/utils/tileIdUtils";
import { withTownSeats } from "./provinces";
import { startWorld } from "./startWorld";
import { HALF_WIDTH } from "./twoIslands";

/** The minor land's letters, as in twoIslands.ts; "cap" is the minor's capital (the Capital terrain). */
type MinorLetter = "T" | "c" | "i" | "P" | "H" | "cap" | "M" | "W" | "G";

const MINOR_LEGEND: Record<MinorLetter, { terrain: TerrainType; resource?: ResourceType }> = {
  T: { terrain: TerrainType.HardwoodForest, resource: ResourceType.Timber },
  c: { terrain: TerrainType.BarrenHills, resource: ResourceType.Coal },
  i: { terrain: TerrainType.BarrenHills, resource: ResourceType.IronOre },
  P: { terrain: TerrainType.Plantation, resource: ResourceType.Cotton },
  H: { terrain: TerrainType.HorseRanch, resource: ResourceType.Horses },
  cap: { terrain: TerrainType.Capital },
  // FR-585 (land edition 2): the M18d terrains. Mountains keep the tile's own coal, so the minor's offers are unchanged;
  // the wool pasture replaces one of Pellis's two forests. No scrub: Lorran then sold less timber (scrub is not offered
  // abroad, rules 02) and its picture took the first paint past FR-339's 20 files.
  M: { terrain: TerrainType.Mountains, resource: ResourceType.Coal },
  W: { terrain: TerrainType.FertileHills, resource: ResourceType.Wool },
  // FR-931 (land edition 5)
  G: { terrain: TerrainType.Mountains, resource: ResourceType.Gems },
};

/**
 * FR-585 (land edition 2): the minor tiles redrawn, and Arvelia's river, from beside its capital to the southern sea.
 * Every placement here was measured against the protected results (journal Task 83); oil land and Great Power
 * terrain moved them and wait in docs/ai-tuning/BACKLOG.md T-011.
 */
export const EDITION_2_MINOR_LAND: Readonly<Record<TileId, MinorLetter>> = {
  "12-3": "M", // Arvelia: coal in mountains
  "12-10": "M", // Sundmark: coal in mountains
  "11-14": "M", // Pellis: coal in mountains
  "12-14": "W", // Pellis: wool pasture
};
export const EDITION_2_MINOR_RIVER: readonly TileId[] = ["12-4", "12-5"];

/**
 * FR-931 (land edition 5, BACKLOG T-011): gems in Arvelia's mountains, where its coal hill beside the capital stood (rules
 * 02: gems are found only in Minor Nations). Minor land, so it is found and at level 1 like the rest (FR-145); gems are no
 * trade good, so Arvelia offers one coal fewer, and a Developer may buy the tile at the gems' price (FR-634).
 */
export const EDITION_5_MINOR_LAND: Readonly<Record<TileId, MinorLetter>> = {
  "10-4": "G",
};

interface MinorFounding {
  id: MinorNationId;
  /** The remake's own names, none from the original game (FR-146). */
  name: string;
  capitalTileId: TileId;
  /** Its land, every tile one province (FR-147, Q23). */
  land: Readonly<Record<TileId, MinorLetter>>;
}

/** FR-145, FR-146: the four minor nations in id order and their land. */
export const MINOR_FOUNDINGS: readonly MinorFounding[] = [
  {
    id: "minor-1",
    name: "Arvelia",
    capitalTileId: "11-4",
    land: {
      "10-3": "T", "11-3": "T", "12-3": "c", "13-3": "T",
      "10-4": "c", "11-4": "cap", "12-4": "i", "13-4": "T",
      "10-5": "H", "11-5": "i", "12-5": "c", "13-5": "P",
    },
  },
  { id: "minor-2", name: "Sundmark", capitalTileId: "12-9", land: { "12-7": "T", "12-8": "P", "12-9": "cap", "12-10": "c", "12-11": "i" } },
  { id: "minor-3", name: "Lorran", capitalTileId: "11-1", land: { "10-1": "T", "11-1": "cap", "12-1": "T", "13-1": "i" } },
  { id: "minor-4", name: "Pellis", capitalTileId: "12-13", land: { "11-13": "P", "12-13": "cap", "13-13": "P", "11-14": "c", "12-14": "T" } },
];

/** A Great Power island's four provinces (remake split, FR-147): north is y <= 6, west is lx <= 5. */
const LAST_NORTH_ROW = 6;
const LAST_WEST_COLUMN = 5;
const QUARTERS = [
  { suffix: "nw", name: "North-West", north: true, west: true },
  { suffix: "ne", name: "North-East", north: true, west: false },
  { suffix: "sw", name: "South-West", north: false, west: true },
  { suffix: "se", name: "South-East", north: false, west: false },
] as const;
type Quarter = (typeof QUARTERS)[number]["suffix"];

/** Province seats in island columns (lx, y); the South-West province is seated on the capital. */
const SEATS: Readonly<Record<Exclude<Quarter, "sw">, [number, number]>> = { nw: [4, 4], ne: [7, 3], se: [7, 10] };

const quarterOf = (tile: Pick<Tile, "x" | "y">): Quarter => {
  const north = tile.y <= LAST_NORTH_ROW;
  const west = tile.x % HALF_WIDTH <= LAST_WEST_COLUMN;
  return QUARTERS.find((q) => q.north === north && q.west === west)!.suffix;
};

/** The four provinces of a Great Power: its own tiles split by quarter, in map order (FR-147). */
function greatPowerProvinces(map: GameMap, nation: Nation): Province[] {
  const own = map.tiles.flat().filter((t) => t.ownerNationId === nation.id);
  const capital = own.find((t) => t.cityId === nation.cities[0])!;
  const islandStart = capital.x - (capital.x % HALF_WIDTH);
  return QUARTERS.map(({ suffix, name }) => {
    const seat = suffix === "sw" ? capital.id : createTileId(islandStart + SEATS[suffix][0], SEATS[suffix][1]);
    return {
      id: `province-${nation.id}-${suffix}`,
      name: `${nation.name} ${name}`,
      ownerId: nation.id,
      startOwnerId: nation.id,
      seatTileId: seat,
      tileIds: own.filter((t) => quarterOf(t) === suffix).map((t) => t.id),
    };
  });
}

/** A minor nation is one province, named after it and seated on its capital (FR-147, Q23). */
const minorProvince = ({ id, name, capitalTileId, land }: MinorFounding): Province => ({
  id: `province-${id}`,
  name,
  ownerId: id,
  startOwnerId: id,
  seatTileId: capitalTileId,
  tileIds: Object.keys(land),
});

/** Minor land has no Great Power owner. Horses produce at level 0; the other resources start at 1. */
function minorTile(tileId: TileId, letter: MinorLetter): Tile {
  const [x, y] = parseTileIdToArray(tileId);
  const { terrain, resource } = MINOR_LEGEND[letter];
  return {
    id: createTileId(x, y),
    x,
    y,
    terrain,
    resource: resource ? { type: resource, level: resource === ResourceType.Horses ? 0 : 1, discovered: true } : undefined,
    workers: [],
    explored: true,
    visible: true,
  };
}

function capitalFarmland(tile: Tile): Tile {
  const column = tile.x % HALF_WIDTH;
  if (column === 2 && tile.y === 10) {
    return { ...tile, terrain: TerrainType.HorseRanch, resource: { type: ResourceType.Horses, level: 0 } };
  }
  // Both capital rings lack open range. Keep the two original levels of orchard development
  // on the remaining fruit tile so the ranch does not cause starting workers to go sick.
  if (column === 3 && tile.y === 8) return { ...tile, resource: { type: ResourceType.Fruit, level: 2 } };
  return tile;
}

/** The continent: the map, the 2 Great Powers, the 4 minor nations and the 12 provinces. Edition 5 makes the seats towns (FR-932). */
export function continentWorld(edition: LandEdition = 1): { map: GameMap; nations: Nation[]; minorNations: MinorNation[]; provinces: Province[] } {
  const { map: settled, nations } = startWorld(edition);
  const minorNations: MinorNation[] = MINOR_FOUNDINGS.map(({ id, name, capitalTileId }) => ({ id, name, capitalTileId }));
  const provinces = [...nations.flatMap((n) => greatPowerProvinces(settled, n)), ...MINOR_FOUNDINGS.map(minorProvince)];

  const minorLand = new Map(MINOR_FOUNDINGS.flatMap((m) => Object.entries(m.land)));
  const provinceOfTile = new Map(provinces.flatMap((p) => p.tileIds.map((tileId) => [tileId, p.id] as const)));
  const tiles = settled.tiles.map((row) =>
    row.map((t) => {
      const letter = (edition >= 5 && EDITION_5_MINOR_LAND[t.id]) || (edition >= 2 && EDITION_2_MINOR_LAND[t.id]) || minorLand.get(t.id);
      const drawn = letter ? minorTile(t.id, letter) : capitalFarmland(t);
      const site = edition >= 2 && EDITION_2_MINOR_RIVER.includes(t.id) ? { ...drawn, hasRiver: true } : drawn;
      const provinceId = provinceOfTile.get(t.id);
      return provinceId ? { ...site, provinceId } : site;
    })
  );
  const map = { ...settled, tiles };
  return { map: edition >= 5 ? withTownSeats(map, provinces) : map, nations, minorNations, provinces };
}
