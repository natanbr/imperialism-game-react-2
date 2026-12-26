// FR-1213 (J12, OC-41, FR-1114): the tiles a civilian can work in its country, by resource (or, for the Prospector, by
// terrain), as the original's civilian panel counts them ("Farmer: cotton 1, grain 2, fruit 2"; the Prospector's "Search
// in"). Read-only: every count is the engine's own move-and-start check, so the list never offers a tile a click refuses.
import type { GameState } from "@/types/GameState";
import type { Tile } from "@/types/Tile";
import { WorkerType } from "@/types/Workers";
import { DEVELOPMENT_WORKER_TYPES } from "@/definisions/workerDefinitions";
import { holderOf, minorLandOf } from "../overseas/holdings";
import type { Order } from "./Order";
import { findWorker } from "./queries";
import { validateOrder } from "./validate";

/** One line of the list: a resource type (developers) or a terrain (the Prospector), and its tiles in map order. */
export interface WorkSiteGroup {
  /** The resource type, or for the Prospector the terrain type. */
  key: string;
  by: "resource" | "terrain";
  tileIds: string[];
}

/**
 * FR-1213: the tiles `workerId` could be sent to work this turn, grouped and in map order (row, then column), groups in
 * the order their first tile comes. A tile counts when the engine would accept the move-and-start order (or the start
 * order on the civilian's own tile) or refuse it only for want of money, which changes with the turn's spending.
 * Our land and the tiles we hold abroad (FR-634); for the Prospector also Minor Nations with our embassy (FR-1568). Only the Prospector and the five development civilians work tiles;
 * any other civilian, a busy or moved one, or another nation's gets an empty list.
 */
export function workSites(state: GameState, nationId: string, workerId: string): WorkSiteGroup[] {
  const found = findWorker(state, workerId);
  if (!found || found.worker.nationId !== nationId) return [];
  const { worker, tile: from } = found;
  const prospector = worker.type === WorkerType.Prospector;
  if (!prospector && !DEVELOPMENT_WORKER_TYPES.includes(worker.type)) return [];
  const orderFor = (tile: Tile): Order => {
    if (tile.id === from.id) return { kind: prospector ? "startProspecting" : "startDevelopment", nationId, workerId, tileId: tile.id };
    return { kind: prospector ? "moveAndStartProspecting" : "moveAndStartDevelopment", nationId, workerId, toTileId: tile.id };
  };
  const groups = new Map<string, string[]>();
  for (const row of state.map.tiles) {
    for (const tile of row) {
      if (tile.ownerNationId !== nationId && holderOf(state, tile.id) !== nationId && !(prospector && minorLandOf(state, tile))) continue;
      const result = validateOrder(state, orderFor(tile));
      if (!result.ok && result.reason !== "insufficient-funds") continue;
      const key = prospector ? tile.terrain : tile.resource?.type;
      if (key === undefined) continue;
      groups.set(key, [...(groups.get(key) ?? []), tile.id]);
    }
  }
  return [...groups].map(([key, tileIds]) => ({ key, by: prospector ? "terrain" : "resource", tileIds }));
}

/** FR-1114: the tile after `current` in the group, wrapping to the first; the first when `current` is not in it. */
export function nextWorkSite(tileIds: readonly string[], current: string | undefined): string | undefined {
  if (tileIds.length === 0) return undefined;
  const at = current === undefined ? -1 : tileIds.indexOf(current);
  return tileIds[(at + 1) % tileIds.length];
}
