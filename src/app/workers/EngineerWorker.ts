import { GameMap } from "../types/Map";
import { TerrainType, Tile } from "../types/Tile";
import { Worker, WorkerStatus } from "../types/Workers";
import { PossibleAction } from "../types/actions";
import { fortLevelOf, hasJob, MAX_FORT_LEVEL } from "../engine/orders/queries";

/**
 * The action an engineer offers on a tile (the map cursor and click). Rail is not offered here:
 * it is built by moving the engineer next to its network (see hooks/tileClickOrders.ts).
 */
export function getEngineerActions(
  tile: Tile,
  map: GameMap,
  worker: Worker,
  /** FR-1133: whether its PROVINCE's fort can still rise (`nextFortLevel(state, tile) !== undefined`); the tile's own level without it. */
  fortCanRise: boolean = fortLevelOf(tile) < MAX_FORT_LEVEL
): PossibleAction | null {
  if (worker.status !== WorkerStatus.Available) return null;
  if (tile.ownerNationId !== worker.nationId) return null;
  if (!hasJob(tile)) {
    // Construction Options (FR-334): a depot or a port, and in a town or the capital its fort (FR-378, FR-932). FR-1133: a
    // fort rises to level 3, so a town or the capital opens them until its PROVINCE's fort is at level 3 (the province's level
    // and the invention decide what they offer, and say why not); a capital at level 3 sends its click to the rail
    // orders (moveOrders). FR-932: a town seat opens the dialog like any other land.
    const isLand = tile.terrain !== TerrainType.Water;
    const fortHere = (tile.terrain === TerrainType.Town || tile.terrain === TerrainType.Capital) && fortCanRise;
    if (isLand && ((tile.terrain !== TerrainType.Capital && !tile.depot && !tile.port) || fortHere)) {
      return { type: "open-construct-modal" };
    }
  }
  return null;
}
