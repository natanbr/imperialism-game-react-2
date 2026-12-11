// UI actions shared by the HUD and the game-over screen. Plain functions on the store, no React.
import { cameraOnCapital, cameraOnTileId, mapAreaOf, openingView } from "@/components/camera";
import { civilianSelectedText, nextCivilian, NO_CIVILIAN_TEXT } from "@/components/nextCivilian";
import { placeText } from "@/components/gameText";
import { findWorker } from "@/engine/orders/queries";
import { NEW_GAME_WORLD } from "@/store/gameSlice";
import { useGameStore } from "@/store/rootStore";
import type { NewGameOptions } from "@/engine";

/** The capital back in the middle of the map area (FR-083), scrolled even if the store already agrees (FR-092). */
export function centreOnCapital(): void {
  const { game, activeNationId, moveCamera } = useGameStore.getState();
  const camera = cameraOnCapital(game, activeNationId);
  if (camera) moveCamera(camera.x, camera.y);
}

/** First view, Continue and New game use the same opening fit and capital fallback (FR-083, FR-567, FR-598). */
export function openMap(): void {
  const { game, activeNationId, zoomTo } = useGameStore.getState();
  const view = openingView(game, activeNationId, mapAreaOf(window));
  zoomTo(view.zoom, view.camera);
}

export function startGameOnCapital(options: Partial<NewGameOptions>): void {
  useGameStore.getState().startNewGame(options);
  openMap();
}

/** A new game, with the map opened on its land or its capital (FR-109, FR-567); FR-1149: on the original's world. */
export function startNewGameOnCapital(): void {
  startGameOnCapital({ ...NEW_GAME_WORLD, difficulty: "normal" });
}

/**
 * FR-1215 (J12, OC-32): F5 selects the next civilian of ours with no orders this turn, in map order after the selected
 * one: the civilian and its tile (Tile Info shows its jobs and work list), the map centred on it, the map line naming it.
 */
export function selectNextCivilian(): void {
  const { game, activeNationId, selectedWorkerId, selectWorker, selectTile, selectRegiments, moveCamera, showMapStatus } = useGameStore.getState();
  const id = nextCivilian(game, activeNationId, selectedWorkerId);
  const found = id ? findWorker(game, id) : undefined;
  if (!found) {
    showMapStatus(NO_CIVILIAN_TEXT);
    return;
  }
  selectRegiments("", []);
  selectTile(found.tile.id);
  selectWorker(found.worker.id);
  const camera = cameraOnTileId(game, found.tile.id);
  if (camera) moveCamera(camera.x, camera.y);
  showMapStatus(civilianSelectedText(found.worker.type, placeText(game, found.tile.id)));
}
