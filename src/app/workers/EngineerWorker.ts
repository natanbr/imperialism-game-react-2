import { GameMap } from "../types/Map";
import { TerrainType, Tile } from "../types/Tile";
import { Worker, WorkerStatus } from "../types/Workers";
import { PossibleAction } from "../types/actions";
import { hasJob, isFortSite } from "../engine/orders/queries";

/**
 * The action an engineer offers on a tile (the map cursor and click). Rail is not offered here:
 * it is built by moving the engineer next to its network (see hooks/tileClickOrders.ts).
 */
export function getEngineerActions(tile: Tile, map: GameMap, worker: Worker): PossibleAction | null {
  if (worker.status !== WorkerStatus.Available) return null;
  if (tile.ownerNationId !== worker.nationId) return null;
  if (!hasJob(tile)) {
    // Construction Options (FR-334): a depot or a port, and in a town its fort (FR-378), only where a fort can be built. A
    // capital holds its level-1 fort (fortLevelOf) and only level 1 can be built, so a click on the capital reaches the
    // rail orders (moveOrders). FR-932: a town seat opens the dialog like any other land, with the fort among its choices.
    const isLand = tile.terrain !== TerrainType.Water;
    const townFort = tile.terrain === TerrainType.Town && isFortSite(tile);
    if (isLand && tile.terrain !== TerrainType.Capital && ((!tile.depot && !tile.port) || townFort)) {
      return { type: "open-construct-modal" };
    }
  }
  return null;
}
