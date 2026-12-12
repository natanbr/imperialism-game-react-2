import { StateCreator } from "zustand";
import { TileId } from "../../types/Common";
import type { GameStore } from "../rootStore";
import { isPlayersWorker } from "./playersWorker";

export interface TileSelectionSlice {
  selectedTileId?: TileId;
  hoveredTileId?: TileId;
  selectedWorkerId?: string;
  selectTile: (tileId: TileId | undefined) => void;
  hoverTile: (tileId: TileId | undefined) => void;
  /** Selects one of the player's civilians, or none; another nation's worker is ignored (FR-108). */
  selectWorker: (workerId: string | undefined) => void;
}

export const createTileSelectionSlice: StateCreator<GameStore, [], [], TileSelectionSlice> = (set) => ({
  selectedTileId: undefined,
  hoveredTileId: undefined,
  selectedWorkerId: undefined,
  // FR-1305: a tile selected shows its Tile Info in the HUD in place of an army's actions
  selectTile: (tileId) => set(tileId ? { selectedTileId: tileId, hudArmyProvinceId: null } : { selectedTileId: tileId }),
  hoverTile: (tileId) => set({ hoveredTileId: tileId }),
  selectWorker: (workerId) =>
    // FR-890: a civilian selected drops a selected squadron
    set((s) => (workerId === undefined ? { selectedWorkerId: undefined } : isPlayersWorker(s, workerId) ? { selectedWorkerId: workerId, fleetSelection: null, hudArmyProvinceId: null, armySelection: null } : {})),
});
