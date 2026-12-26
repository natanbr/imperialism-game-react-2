// The map's own keys (FR-368): "+" and "-" zoom. Not React apart from the hook; the zoom step itself is a plain function
// on the store, shared with the map's Zoom in and Zoom out buttons.
import { useEffect } from "react";
import { ZOOM_STEPS, cameraAfterZoom, clampZoom, mapAreaOf, minZoom, type MapArea, type MapSize } from "@/components/camera";
import { selectShowsProvinces } from "@/store/capitalSiteView";
import { useGameStore } from "@/store/rootStore";

/** A form field or editable text: its keys are typing. */
export function isField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable === true ||
    target.closest('[contenteditable]:not([contenteditable="false"])') !== null
  );
}

/** Any dialog on the page: its keys (and Ctrl and the wheel, FR-567) are its own. */
export const isDialogOpen = (): boolean => document.querySelector('[role="dialog"]') !== null;

/**
 * The next zoom step in (1) or out (-1) from the map's zoom (FR-368), or undefined past either end. The zoom may lie between
 * steps (the opening fit, the wheel, a pinch: FR-567), so it is the first step strictly past it.
 */
export function nextZoom(zoom: number, by: 1 | -1, area: MapArea, map: MapSize): number | undefined {
  const past = by === 1 ? ZOOM_STEPS.filter((z) => z > zoom + 1e-9) : ZOOM_STEPS.filter((z) => z < zoom - 1e-9).reverse();
  if (past.length || by === 1) return past[0];
  const minimum = minZoom(area, map);
  return minimum < zoom - 1e-9 ? minimum : undefined;
}

/**
 * Draws the map at `zoom` within its allowed range, keeping the map point under `focus` (a point of the map
 * area, its middle by default, FR-368) in place.
 */
export function zoomMapTo(zoom: number, focus?: { x: number; y: number }): void {
  const { zoom: from, cameraX, cameraY, game, zoomTo } = useGameStore.getState();
  const area = mapAreaOf(window);
  const to = clampZoom(zoom, area, game.map.config);
  if (to === from) return;
  zoomTo(to, cameraAfterZoom({ x: cameraX, y: cameraY }, area, game.map.config, from, to, focus));
}

/** Zooms the map one step in (1) or out (-1), keeping the point at the map area's middle in place (FR-368). */
export function zoomBy(by: 1 | -1): void {
  const { zoom, game } = useGameStore.getState();
  const next = nextZoom(zoom, by, mapAreaOf(window), game.map.config);
  if (next !== undefined) zoomMapTo(next);
}

/**
 * Escape drops a selected squadron (FR-890) or the army selection first (FR-719), then the civilian selection, then the
 * tile selection (FR-370).
 */
export function deselectOneStep(): void {
  const { armySelection, clearArmySelection, clearMapStatus, selectedWorkerId, selectedTileId, selectWorker, selectTile, fleetSelection, selectFleet, hudArmyProvinceId, showArmyInHud } = useGameStore.getState();
  if (fleetSelection) {
    selectFleet(null);
    clearMapStatus();
  } else if (armySelection) {
    clearArmySelection();
    clearMapStatus();
  } else if (hudArmyProvinceId) {
    // FR-1305: an army shown in the pane with no regiments picked (all defending, or militia only)
    showArmyInHud(null);
  } else if (selectedWorkerId !== undefined) selectWorker(undefined);
  else if (selectedTileId !== undefined) selectTile(undefined);
}

/**
 * The map's keys, except in a form field or while a dialog is open: "+" zooms in and "-" out (FR-368); Escape drops the
 * army selection (FR-719), then the civilian selection, then the tile selection (FR-370). A part that takes Escape itself (the civilians' tray)
 * stops it before it gets here.
 */
export function useMapKeyboard(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // FR-726: under the City the map is hidden, so its keys (Escape, the zoom) are not its own
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isField(e.target) || isDialogOpen() || useGameStore.getState().isCityOpen) return;
      if (e.key === "Escape") {
        deselectOneStep();
      } else if (selectShowsProvinces(useGameStore.getState())) {
        // FR-1225: the zoom works on the terrain only
        return;
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomBy(1);
      } else if (e.key === "-") {
        e.preventDefault();
        zoomBy(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
