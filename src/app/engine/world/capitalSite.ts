// FR-1570 to FR-1574 (roadmap R4; manual p10, rules 02 section 5): on Normal and above the player chooses where the capital stands
// before the first turn. The world is built with a capital on the site the map suggests, as on Easy, so every rule holds
// from the first moment; the choice moves it, with all that belongs to it.
import { MINERAL_RESOURCES } from "@/definisions/resourceDefinitions";
import { START_FORCES } from "@/definisions/regiments";
import { FIXED_OUTPUT_TERRAINS } from "@/definisions/terrainDefinitions";
import type { NationId, TileId } from "@/types/Common";
import type { Difficulty, GameState } from "@/types/GameState";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import type { ChooseCapitalSiteOrder } from "../orders/Order";
import { armyAt, placeRegiments, removeRegiments } from "../army/armies";
import { getAdjacentTiles, isAdjacentToOcean } from "../map/mapHelpers";
import { mealNeeds } from "../systems/foodSystem";
import { rawFreightSupply } from "../systems/logisticsSystem";
import { initializeRailroadNetworks } from "../systems/railroadSystem";
import { provinceById } from "./provinces";

/** FR-1570: the levels on which the player places the capital; on the easier ones, and on Demo, the game does. */
const CHOOSING_LEVELS: readonly Difficulty[] = ["normal", "hard", "nighOnImpossible"];

/** FR-1570: the start marked as waiting for the human's choice. Only a Random map: the hand-made worlds are drawn round their capitals. */
export const withCapitalChoice = (state: GameState): GameState =>
  state.worldId === "random" && state.nations.some((n) => n.controller === "human") && CHOOSING_LEVELS.includes(state.difficulty ?? "normal")
    ? { ...state, capitalSite: "choosing" }
    : state;

/** Whether the nation still has to choose its site: no other order of its is taken before (FR-1571). */
export const isChoosingCapital = (state: GameState, nationId: NationId): boolean =>
  state.capitalSite === "choosing" && state.nations.some((n) => n.id === nationId && n.controller === "human");

/** FR-1571: a turn resolved without a choice (a headless game) keeps the suggested site. */
export const settleCapitalChoice = (state: GameState): GameState =>
  state.capitalSite === "choosing" ? { ...state, capitalSite: "chosen" } : state;

export const capitalTileOf = (state: GameState, nationId: NationId): Tile | undefined => {
  const cityId = state.nations.find((n) => n.id === nationId)?.cities[0];
  return cityId === undefined ? undefined : state.map.tiles.flat().find((t) => t.cityId === cityId && t.ownerNationId === nationId);
};

/** Manual p10: "flat terrain". Hills, mountains, forests and swamps are not; the suggested site and the towns stand on flat land. */
const FLAT_TERRAINS: readonly TerrainType[] = [
  TerrainType.Farm, TerrainType.Orchard, TerrainType.Plantation, TerrainType.OpenRange, TerrainType.HorseRanch, TerrainType.DryPlains,
  TerrainType.Desert, TerrainType.Tundra, TerrainType.Town, TerrainType.Capital,
];

export type CapitalSiteRefusal = "not-owner" | "site-not-flat" | "site-no-water" | "site-no-coast";

/**
 * FR-1572: why the nation's capital may not stand on the tile, or undefined where it may: its own flat land on the coast
 * or a river. The site's province must touch the sea as well: trade, transports and the home fleet sail from there (ours:
 * the remake has no ocean ships on rivers).
 */
export function capitalSiteRefusal(state: GameState, nationId: NationId, tile: Tile): CapitalSiteRefusal | undefined {
  if (tile.ownerNationId !== nationId) return "not-owner";
  if (!FLAT_TERRAINS.includes(tile.terrain)) return "site-not-flat";
  if (isAdjacentToOcean(state.map, tile.x, tile.y)) return undefined;
  if (!tile.hasRiver) return "site-no-water";
  const coastal = state.map.tiles.some((row) => row.some((t) => t.provinceId === tile.provinceId && isAdjacentToOcean(state.map, t.x, t.y)));
  return coastal ? undefined : "site-no-coast";
}

/** What grows on the land; mines and wells are opened by a Miner or a Driller, and some land never improves. */
const isTilled = (tile: Tile): boolean =>
  tile.resource !== undefined && tile.resource.type !== ResourceType.Oil && !MINERAL_RESOURCES.includes(tile.resource.type) && !FIXED_OUTPUT_TERRAINS.includes(tile.terrain);

/**
 * FR-1573: the nation's capital moved to `tileId` before the first turn, as if the world had been built with it there: the
 * city, its fort and its civilians on the new tile, the land round it worked at level 1 and the land round the old one
 * back to level 0, the field army in the new capital province, the rails laid from it. The old site becomes its province's
 * town, or a farm when the capital stays in the province; the town of the capital's new province gives way to it.
 */
export function moveCapital(state: GameState, nationId: NationId, tileId: TileId): GameState {
  const from = capitalTileOf(state, nationId);
  const to = state.map.tiles.flat().find((t) => t.id === tileId);
  if (!from || !to || from.id === to.id) return state;
  const sameProvince = from.provinceId === to.provinceId;
  const oldSeat = provinceById(state, to.provinceId!)?.seatTileId;
  const ring = (site: Tile) => new Set(getAdjacentTiles(state.map, site.x, site.y).filter((t) => t.ownerNationId === nationId).map((t) => t.id));
  const oldRing = ring(from);
  const newRing = ring(to);

  const rebuilt = (tile: Tile): Tile => {
    if (tile.id === to.id) {
      const { resource, ...land } = tile;
      void resource;
      return { ...land, terrain: TerrainType.Capital, cityId: from.cityId, ...(from.fortLevel !== undefined && { fortLevel: from.fortLevel }),
        workers: from.workers.map((w) => ({ ...w, assignedTileId: tile.id })) };
    }
    if (tile.id === from.id) {
      const { cityId, fortLevel, ...land } = tile;
      void cityId;
      void fortLevel;
      // A farm beside the new capital is worked like the rest of its land
      return { ...land, workers: [], ...(sameProvince ? { terrain: TerrainType.Farm, resource: { type: ResourceType.Grain, level: newRing.has(tile.id) ? 1 : 0, discovered: true } }
        : { terrain: TerrainType.Town }) };
    }
    if (!sameProvince && tile.id === oldSeat) return { ...tile, terrain: TerrainType.DryPlains, resource: { type: ResourceType.Grain, level: 0, discovered: true } };
    if (!isTilled(tile) || !(oldRing.has(tile.id) || newRing.has(tile.id))) return tile;
    return { ...tile, resource: { ...tile.resource!, level: newRing.has(tile.id) ? 1 : 0 } };
  };
  const map = { ...state.map, tiles: state.map.tiles.map((row) => row.map(rebuilt)) };
  const provinces = state.provinces.map((p) => (p.id === to.provinceId ? { ...p, seatTileId: to.id } : p));
  const railroadNetworks = initializeRailroadNetworks(map, state.nations);
  return withFieldArmy({ ...state, map, provinces, transportNetwork: { ...state.transportNetwork, railroadNetworks } }, nationId, from.provinceId!, to.provinceId!);
}

/** The start's field army (FR-203) goes with the capital; each province keeps its militia. */
function withFieldArmy(state: GameState, nationId: NationId, from: string, to: string): GameState {
  if (from === to) return state;
  const field = START_FORCES.field.map(([type]) => type as string);
  const marching = armyAt(state, nationId, from)?.regiments.filter((r) => field.includes(r.type)) ?? [];
  return placeRegiments(removeRegiments(state, new Set(marching.map((r) => r.id))), nationId, to, marching);
}

/** FR-1574: the food a capital on the tile collects each turn, by kind, and whom it feeds with the food each prefers. */
export interface SiteFood {
  food: { type: ResourceType; amount: number }[];
  /** The nation's workers, and how many of them eat well. */
  workers: number;
  fed: number;
  /** The most people who would all eat well. */
  feeds: number;
}

const FOODS = [ResourceType.Grain, ResourceType.Fruit, ResourceType.Livestock, ResourceType.Fish] as const;

export function siteFood(state: GameState, nationId: NationId, tileId: TileId): SiteFood {
  const supply = rawFreightSupply(moveCapital(state, nationId, tileId), nationId);
  const of = (type: ResourceType) => supply[type] ?? 0;
  const wellFed = (people: number) => {
    const { grain, fruit, meat } = mealNeeds(people);
    return Math.min(grain, of(ResourceType.Grain)) + Math.min(fruit, of(ResourceType.Fruit)) + Math.min(meat, of(ResourceType.Livestock) + of(ResourceType.Fish));
  };
  const { untrained, trained, expert } = state.nations.find((n) => n.id === nationId)!.industry.workers;
  const workers = untrained + trained + expert;
  let feeds = 0;
  while (wellFed(feeds + 1) === feeds + 1) feeds++;
  return { food: FOODS.filter((type) => of(type) > 0).map((type) => ({ type, amount: of(type) })), workers, fed: wellFed(workers), feeds };
}

export function validateChooseCapitalSite(state: GameState, order: ChooseCapitalSiteOrder): CapitalSiteRefusal | "capital-chosen" | "invalid-target" | undefined {
  if (!isChoosingCapital(state, order.nationId)) return "capital-chosen";
  const tile = state.map.tiles.flat().find((t) => t.id === order.tileId);
  return tile ? capitalSiteRefusal(state, order.nationId, tile) : "invalid-target";
}

export const applyChooseCapitalSite = (state: GameState, order: ChooseCapitalSiteOrder): GameState =>
  settleCapitalChoice(moveCapital(state, order.nationId, order.tileId));
