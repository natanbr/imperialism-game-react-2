// A minor nation (FR-146): a country on the map that is not a Great Power. It has no treasury,
// warehouse, industry, civilians or controller and gives no orders; its land is one province
// (FR-147) whose tiles have no `ownerNationId`. A colony that joined or was protected keeps that province (FR-740, FR-742).
import type { MinorNationId, NationId, TileId } from "./Common";

export interface MinorNation {
  id: MinorNationId;
  name: string;
  capitalTileId: TileId;
  /** The Great Power whose colony it is: by conquest (M9), by joining or by protection (FR-740, FR-742); absent while independent. */
  colonyOf?: NationId;
  /**
   * D7 (FR-1006): its growth points in a game begun with living minor markets (`GameState.livingMinors`), added by each
   * trade phase; absent is 0 (a new game, and every game begun before D7).
   */
  growth?: number;
}
