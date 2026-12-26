// UI actions shared by the HUD and the game-over screen. Plain functions on the store, no React.
import { cameraOnCapital, cameraOnTileId, mapAreaOf, openingView } from "@/components/camera";
import { asideOf, civilianSelectedText, nextCivilian, NO_CIVILIAN_TEXT } from "@/components/nextCivilian";
import { placeText } from "@/components/gameText";
import { findWorker } from "@/engine/orders/queries";
import { NEW_GAME_WORLD } from "@/store/gameSlice";
import { useGameStore } from "@/store/rootStore";
import type { NewGameOptions } from "@/engine";
import type { MapLayer } from "@/store/controls/cameraSlice";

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
  const state = useGameStore.getState();
  const { game, activeNationId, selectedWorkerId, showMapStatus } = state;
  // FR-1302, FR-1303: a civilian put to sleep or given "No orders this turn" is passed over
  const id = nextCivilian(game, activeNationId, selectedWorkerId, asideOf(state));
  const found = id ? findWorker(game, id) : undefined;
  if (!found) {
    showMapStatus(NO_CIVILIAN_TEXT);
    return;
  }
  selectCivilian(found.worker.id);
}

/** Selects one civilian of ours with the map centred on it (F5 and Next, FR-1215; the pane's waiting civilians, FR-1404). */
export function selectCivilian(id: string): void {
  const { game, selectWorker, selectTile, selectRegiments, moveCamera, showMapStatus } = useGameStore.getState();
  const found = findWorker(game, id);
  if (!found) return;
  selectRegiments("", []);
  selectTile(found.tile.id);
  selectWorker(id);
  const camera = cameraOnTileId(game, found.tile.id);
  if (camera) moveCamera(camera.x, camera.y);
  showMapStatus(civilianSelectedText(found.worker.type, placeText(game, found.tile.id)));
}

/** FR-1226: where the browser tab keeps the map's layer for its session (a reload keeps it; a new tab starts on the terrain). */
export const MAP_LAYER_KEY = "imperialism-remake.map-layer";

/** The tab's sessionStorage, or undefined where there is none or the browser blocks it (reading it can throw). */
function tabStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.sessionStorage;
  } catch {
    return undefined;
  }
}

/** FR-1222, FR-1226: the "Tactical map" switch: the province layer in place of the terrain, or back; remembered for the tab. */
export function toggleMapLayer(): void {
  const { mapLayer, setMapLayer } = useGameStore.getState();
  const next: MapLayer = mapLayer === "provinces" ? "terrain" : "provinces";
  setMapLayer(next);
  try {
    tabStorage()?.setItem(MAP_LAYER_KEY, next);
  } catch {
    // FR-1226: blocked storage: the switch still works, unremembered
  }
}

/** FR-1226: the layer this tab chose before a reload, read when the map mounts; anything else leaves the store's layer. */
export function restoreMapLayer(): void {
  let saved: string | null = null;
  try {
    saved = tabStorage()?.getItem(MAP_LAYER_KEY) ?? null;
  } catch {
    return;
  }
  if (saved === "provinces" || saved === "terrain") useGameStore.getState().setMapLayer(saved);
}
