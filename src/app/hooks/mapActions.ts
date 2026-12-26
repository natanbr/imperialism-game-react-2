// UI actions shared by the HUD and the game-over screen. Plain functions on the store, no React.
import { cameraOnCapital, cameraOnTileId, isTileInView, mapAreaOf, openingView } from "@/components/camera";
import { asideOf, civilianSelectedText, idleCivilians, nextCivilian, NO_CIVILIAN_TEXT } from "@/components/nextCivilian";
import { placeText } from "@/components/gameText";
import { findWorker } from "@/engine/orders/queries";
import { NEW_GAME_WORLD } from "@/store/gameSlice";
import { useGameStore } from "@/store/rootStore";
import { isChoosingCapital, isGameOver } from "@/engine";
import { selectSuggestedSite } from "@/store/capitalSiteView";
import type { NewGameOptions, OfferSheet } from "@/engine";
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

/** FR-1570: on Normal and above the player then chooses the capital's site, before anything else. */
export function startGameOnCapital(options: Partial<NewGameOptions>): void {
  useGameStore.getState().startNewGame({ chooseCapital: true, ...options });
  openMap();
  selectWaitingCivilian();
}

/** A new game, with the map opened on its land or its capital (FR-109, FR-567); FR-1149: on the original's world. */
export function startNewGameOnCapital(): void {
  startGameOnCapital({ ...NEW_GAME_WORLD, difficulty: "normal" });
}

/** FR-1576: the capital built on the tile; the map goes to it and the first turn opens with a civilian waiting (FR-1414). */
export function buildCapitalAt(tileId: string): void {
  const { activeNationId, submitOrder, askCapitalSite, selectTile } = useGameStore.getState();
  askCapitalSite(null);
  if (!submitOrder({ kind: "chooseCapitalSite", nationId: activeNationId, tileId }).ok) return;
  selectTile(undefined);
  // The capital was placed on the terrain, so the first turn opens on it
  useGameStore.getState().setMapLayer("terrain");
  centreOnCapital();
  selectWaitingCivilian();
}

/** FR-1578: the tutorial plays a founded capital: one started before the choice takes the suggested site. */
export function beginTutorial(): void {
  const suggested = selectSuggestedSite(useGameStore.getState());
  if (suggested) buildCapitalAt(suggested.id);
  useGameStore.getState().startTutorial();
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
  showMapStatus(civilianSelectedText(found.worker.type, placeText(game, found.tile.id)), found.worker.id);
}

/**
 * FR-1414 (owner 2026-12-25, the original's "way of doing things"): the next civilian waiting for orders, selected without
 * a key or a click: after an order to a civilian, after Advance Turn and as a new game opens (the original's first turn
 * opens with its Prospector selected, and an ordered Engineer hands over to the next; original/04 and 13). The map moves
 * only when the civilian is out of sight, so the tile just worked on stays where it was. Civilians only: every garrison
 * "waits" each turn, so armies and squadrons stay with Next unit, F6 and F7. Not while the tutorial says what to click.
 * Returns whether one was selected.
 */
export function selectWaitingCivilian(): boolean {
  const state = useGameStore.getState();
  const { game, activeNationId, selectedWorkerId, zoom, cameraX, cameraY, tutorialStep } = state;
  if (tutorialStep !== null || isGameOver(game) || isChoosingCapital(game, activeNationId)) return false;
  const aside = asideOf(state);
  // One still selected and still waiting keeps its turn
  const id = idleCivilians(game, activeNationId, aside).some((w) => w.id === selectedWorkerId) ? selectedWorkerId : nextCivilian(game, activeNationId, undefined, aside);
  const found = id ? findWorker(game, id) : undefined;
  if (!found) return false;
  state.selectRegiments("", []);
  state.selectTile(found.tile.id);
  state.selectWorker(found.worker.id);
  if (!isTileInView(found.tile, { x: cameraX, y: cameraY }, mapAreaOf(window), game.map.config, zoom)) {
    const to = cameraOnTileId(game, found.tile.id);
    if (to) state.moveCamera(to.x, to.y);
  }
  return true;
}

/**
 * FR-1414: after an accepted order to a civilian: the next waiting one, named in the map's line; `said`, what the click
 * itself had to say (a job refused and only the move made), stays instead. With none left the ordered one's tile stays
 * selected (`tileId`) and the line says all have their orders.
 */
export function goOnAfterCivilianOrder(tileId: string | undefined, said?: string): void {
  const { selectWorker, selectTile, showMapStatus, tutorialStep } = useGameStore.getState();
  selectWorker(undefined);
  if (tileId !== undefined) selectTile(tileId);
  const selected = selectWaitingCivilian();
  if (said || tutorialStep !== null) return;
  const { game, selectedWorkerId } = useGameStore.getState();
  const next = selected && selectedWorkerId ? findWorker(game, selectedWorkerId) : undefined;
  if (next) showMapStatus(civilianSelectedText(next.worker.type, placeText(game, next.tile.id)), next.worker.id);
  else showMapStatus(NO_CIVILIAN_TEXT);
}

/**
 * A step that may settle the turn: the new turn opens with its first waiting civilian selected (FR-1414). With Reports
 * open the news stays, and the civilian is selected when the player turns to Orders (HUD.tsx).
 */
function selectWhenSettled(step: () => void): void {
  const before = useGameStore.getState().game.turn;
  step();
  const { game, isReportsOpen, selectedWorkerId, selectTile } = useGameStore.getState();
  if (game.turn === before) return;
  if (!isReportsOpen) selectWaitingCivilian();
  // A tile left selected from the last turn would keep Orders from opening on the next civilian
  else if (!selectedWorkerId) selectTile(undefined);
}

/** Advance Turn (the button and "n"). */
export function endTurnAndGoOn(): void {
  selectWhenSettled(() => useGameStore.getState().endTurn());
}

/** An Offer Sheet's answer (FR-1524): the last one settles the turn that Advance Turn began. */
export function answerOfferAndGoOn(sheet: OfferSheet, units: number, noMore: boolean): void {
  selectWhenSettled(() => useGameStore.getState().answerOfferSheet(sheet, units, noMore));
}

/** "Fill the rest from my bids" (FR-1524) settles it too. */
export function answerRestAndGoOn(): void {
  selectWhenSettled(() => useGameStore.getState().answerRestByBids());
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
