// The world a new game starts with (FR-080 to FR-082, FR-098). Test fixtures live in src/app/testing
// and reuse the land and civilian helpers here.
import type { CityId, NationId } from "@/types/Common";
import type { GameMap } from "@/types/Map";
import type { Nation, NationController } from "@/types/Nation";
import { START_TECHNOLOGIES } from "@/definisions/technologies";
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";
import { TerrainType } from "@/types/Tile";
import type { GreatPowerCount, LandEdition } from "@/types/World";
import { WorkerStatus, WorkerType, type Worker } from "@/types/Workers";
import { FARMING_TERRAINS } from "@/definisions/terrainDefinitions";
import { createIndustry, START_WORKERS } from "../industry/industryState";
import { getNeighborCoords } from "../map/mapHelpers";
import { CAPITAL_SITES, twoIslandsMap } from "./twoIslands";

export { CAPITAL_SITES };

export const START_NATION_ID = "nation-1";
export const START_CAPITAL_ID = "capital-1";

/** Rules 01 section 3: $10,000 and about 15 freight cars on Normal. */
export const START_TREASURY = 10000;
export const START_FREIGHT_CARS = 15;

/** [NEEDS CLARIFICATION] gaps.md A6: the start warehouse is not documented ("limited stock"). */
const START_STOCK: Partial<Record<WarehouseCommodities, number>> = {
  [ResourceType.Grain]: 20,
  [ResourceType.Fruit]: 10,
  [ResourceType.Livestock]: 10,
  [ResourceType.Timber]: 10,
  [ResourceType.Cotton]: 10,
  [ResourceType.Wool]: 10,
  [ResourceType.Coal]: 10,
  [ResourceType.IronOre]: 10,
  [MaterialType.Lumber]: 10,
  [MaterialType.Steel]: 10,
  [MaterialType.CannedFood]: 10,
};

/** Every warehouse commodity at 0, then the given amounts. */
export function warehouseWith(stock: Partial<Record<WarehouseCommodities, number>> = {}): Record<WarehouseCommodities, number> {
  const warehouse = {} as Record<WarehouseCommodities, number>;
  for (const key of [...Object.values(ResourceType), ...Object.values(MaterialType), ...Object.values(GoodsType)]) {
    warehouse[key] = stock[key] ?? 0;
  }
  return warehouse;
}

/** Who a new nation is and where it starts; everything else is the shared start kit (FR-098). */
export interface NationFounding {
  id: NationId;
  name: string;
  capitalId: CityId;
  site: { x: number; y: number };
  /** Its place in the founding order, 1 first: the map colour (FR-097). */
  colorSlot: number;
  controller: NationController;
}

/** The Great Powers of a new game, in founding order: the player on island 1, a scripted rival on island 2. */
export const START_FOUNDINGS: readonly NationFounding[] = [
  { id: START_NATION_ID, name: "Testland", capitalId: START_CAPITAL_ID, site: CAPITAL_SITES[0], colorSlot: 1, controller: "human" },
  { id: "nation-2", name: "Valdoria", capitalId: "capital-2", site: CAPITAL_SITES[1], colorSlot: 2, controller: "scripted" },
];

/** A Great Power's founding without a fixed site: the random world places every country itself (FR-588). */
export type PowerFounding = Omit<NationFounding, "site">;

/**
 * FR-800: the third and fourth Great Powers of a game set up with 3 or 4 (the Random map only, FR-801); FR-840: the fifth
 * to seventh with 5 to 7 (the Large Random map only). Computer players, founded after the stock two so those keep their
 * ids, names and colours. The remake's own names, none from the original.
 */
export const EXTRA_FOUNDINGS: readonly PowerFounding[] = [
  { id: "nation-3", name: "Corvenia", capitalId: "capital-3", colorSlot: 3, controller: "scripted" },
  { id: "nation-4", name: "Estmoor", capitalId: "capital-4", colorSlot: 4, controller: "scripted" },
  { id: "nation-5", name: "Rosvenia", capitalId: "capital-5", colorSlot: 5, controller: "scripted" },
  { id: "nation-6", name: "Aldmere", capitalId: "capital-6", colorSlot: 6, controller: "scripted" },
  { id: "nation-7", name: "Kalderon", capitalId: "capital-7", colorSlot: 7, controller: "scripted" },
];

/** FR-800, FR-840: the Great Powers of a game with `count` of them, in founding order. */
export const powerFoundings = (count: GreatPowerCount): readonly PowerFounding[] =>
  [...START_FOUNDINGS, ...EXTRA_FOUNDINGS].slice(0, count);

/** A nation at the start of a game: the founding plus the start kit (rules 01 section 3 and 05 section 4). */
export function startNation({ id, name, capitalId, colorSlot, controller }: PowerFounding): Nation {
  return {
    id,
    name,
    colorSlot,
    controller,
    treasury: START_TREASURY,
    technologies: [...START_TECHNOLOGIES],
    debt: 0,
    creditLimit: 5000,
    cities: [capitalId],
    fleets: [],
    merchantMarine: { ships: { indiaman: 1 }, holds: 4, avgSpeed: 10 },
    transportCapacity: START_FREIGHT_CARS,
    transportCapacityPendingIncrease: 0,
    warehouse: warehouseWith(START_STOCK),
    industry: createIndustry(START_WORKERS),
  };
}

const isLandTile = (terrain: TerrainType) => terrain !== TerrainType.Water && terrain !== TerrainType.River;

/** Gives every land tile to the nation and names its capital tile; returns a new map. */
export function claimLand(map: GameMap, nationId: string, capitalCityId: string): GameMap {
  const tiles = map.tiles.map((row) =>
    row.map((t) => {
      if (!isLandTile(t.terrain)) return t;
      const capital = t.terrain === TerrainType.Capital ? { cityId: capitalCityId } : {};
      return { ...t, ...capital, ownerNationId: nationId };
    })
  );
  return { ...map, tiles };
}

/** One civilian of each field type, the ones a nation starts with. */
export const START_CIVILIANS: readonly WorkerType[] = [
  WorkerType.Prospector,
  WorkerType.Farmer,
  WorkerType.Rancher,
  WorkerType.Forester,
  WorkerType.Miner,
  WorkerType.Driller,
  WorkerType.Engineer,
];

/** Puts the start civilians of every nation on its capital (the tile with its first city id). */
export function placeStartCivilians(map: GameMap, nations: readonly Nation[]): GameMap {
  let tiles = map.tiles;
  for (const nation of nations) {
    const capitalCityId = nation.cities[0];
    if (!capitalCityId) continue;
    const civilians: Worker[] = START_CIVILIANS.map((type, i) => ({
      id: `worker-${nation.id}-${i + 1}`,
      type,
      nationId: nation.id,
      assignedTileId: "",
      efficiency: 100,
      status: WorkerStatus.Available,
      justMoved: false,
    }));
    tiles = tiles.map((row) =>
      row.map((t) =>
        t.cityId === capitalCityId
          ? { ...t, workers: [...t.workers, ...civilians.map((w) => ({ ...w, assignedTileId: t.id }))] }
          : t
      )
    );
  }
  return { ...map, tiles };
}

/** "x,y" of every land tile joined to (x, y) by neighbour steps over land: its island. */
function islandAt(map: GameMap, x: number, y: number): Set<string> {
  const island = new Set([`${x},${y}`]);
  const queue: [number, number][] = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.shift()!;
    for (const [nx, ny] of getNeighborCoords(map, cx, cy)) {
      if (!isLandTile(map.tiles[ny][nx].terrain) || island.has(`${nx},${ny}`)) continue;
      island.add(`${nx},${ny}`);
      queue.push([nx, ny]);
    }
  }
  return island;
}

/**
 * A nation settles an island (FR-081, FR-082): its capital goes on `site`, the farms, orchards and
 * plantations next to it start at level 1 (rules 02: farms and orchards next to the capital start
 * at level 1; the plantation too, as on the 40x40 map), and it owns every land tile of the island.
 * Returns a new map. `foundNation` settles each nation of a new game with this (FR-098).
 */
export function settleIsland(map: GameMap, nationId: string, capitalCityId: string, site: { x: number; y: number }): GameMap {
  const island = islandAt(map, site.x, site.y);
  const nextToCapital = new Set(getNeighborCoords(map, site.x, site.y).map(([x, y]) => `${x},${y}`));
  const tiles = map.tiles.map((row) =>
    row.map((t) => {
      const k = `${t.x},${t.y}`;
      if (!island.has(k)) return t;
      if (t.x === site.x && t.y === site.y) {
        return { ...t, terrain: TerrainType.Capital, resource: undefined, cityId: capitalCityId, ownerNationId: nationId };
      }
      const raise = nextToCapital.has(k) && t.resource && FARMING_TERRAINS.includes(t.terrain);
      const resource = raise ? { ...t.resource!, level: Math.max(t.resource!.level, 1) } : t.resource;
      return { ...t, resource, ownerNationId: nationId };
    })
  );
  return { ...map, tiles };
}

/**
 * Founds one Great Power (FR-098): the nation with the start kit, its island settled from
 * `founding.site` and its seven civilians on the capital. Every nation of a new game is founded
 * with this, so all start alike. Returns a new map and the nation.
 */
export function foundNation(map: GameMap, founding: NationFounding): { map: GameMap; nation: Nation } {
  const nation = startNation(founding);
  const settled = settleIsland(map, founding.id, founding.capitalId, founding.site);
  return { map: placeStartCivilians(settled, [nation]), nation };
}

/** The two-island map with each nation of START_FOUNDINGS founded on its island, in founding order. */
export function startWorld(edition: LandEdition = 1): { map: GameMap; nations: Nation[] } {
  let map = twoIslandsMap(edition);
  const nations: Nation[] = [];
  for (const founding of START_FOUNDINGS) {
    const founded = foundNation(map, founding);
    map = founded.map;
    nations.push(founded.nation);
  }
  return { map, nations };
}
