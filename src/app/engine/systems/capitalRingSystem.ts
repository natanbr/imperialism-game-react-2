// FR-1564 ("capital-ring", OC-13; rules 02 section 1, manual p23, p24): the land around a capital is worked at the highest
// level the nation's inventions allow, with no civilian and no cost.
import { rulesDevelopmentTechnology } from "@/definisions/developmentTechnology";
import { MINERAL_RESOURCES } from "@/definisions/resourceDefinitions";
import { playsRule, type GameState } from "@/types/GameState";
import { ResourceType } from "@/types/Resource";
import type { Tile } from "@/types/Tile";
import { getAdjacentTiles } from "../map/mapHelpers";
import { owns } from "../orders/queries";
import type { TurnSystem } from "../turn/context";

const TOP_LEVEL = 3;

/** The highest level whose inventions, and those of every level below it, the nation owns; 0 where none is named. */
function allowedLevel(state: GameState, nationId: string, tile: Tile): number {
  let level = 0;
  while (level < TOP_LEVEL) {
    const techId = rulesDevelopmentTechnology(tile, level + 1);
    if (techId === null || !owns(state, nationId, techId)) break;
    level++;
  }
  return level;
}

/** Mines and wells are opened by a Miner or a Driller (rules 02 section 4), so the ring raises only what grows on the land. */
const isWorkedByTheCapital = (tile: Tile): boolean =>
  tile.resource !== undefined && tile.resource.discovered !== false && tile.resource.type !== ResourceType.Oil && !MINERAL_RESOURCES.includes(tile.resource.type);

/** Raises each own tile next to a Great Power's capital to its allowed level; never lowers one. */
export const capitalRingSystem: TurnSystem = (state, ctx) => {
  if (!playsRule(state, "capital-ring")) return state;
  const raised = new Map<string, number>();
  for (const nation of state.nations) {
    const capital = state.map.tiles.flat().find((t) => t.cityId === nation.cities[0] && t.ownerNationId === nation.id);
    if (!capital) continue;
    for (const tile of getAdjacentTiles(state.map, capital.x, capital.y)) {
      if (tile.ownerNationId !== nation.id || !isWorkedByTheCapital(tile)) continue;
      const level = allowedLevel(state, nation.id, tile);
      if (level <= tile.resource!.level) continue;
      raised.set(tile.id, level);
      ctx.emit({ type: "development-completed", tileId: tile.id, nationId: nation.id, level });
    }
  }
  if (raised.size === 0) return state;
  const tiles = state.map.tiles.map((row) => row.map((tile) => raised.has(tile.id) ? { ...tile, resource: { ...tile.resource!, level: raised.get(tile.id)! } } : tile));
  return { ...state, map: { ...state.map, tiles } };
};
