// FR-890 to FR-892: a squadron of ours moved on the map, as in Imp1 (rules 11 section 5.1: click the fleet, then where it
// goes; the Task Force Report then gives its mission). Words and which tiles answer a click, not rules: the engine's
// `setFleetMission` Order decides what a squadron may do.
import { getAdjacentTiles, isOcean } from "@/engine/map/mapHelpers";
import { provinceById } from "@/engine/world/provinces";
import type { GameState } from "@/types/GameState";
import type { Fleet } from "@/types/Navy";
import type { Tile } from "@/types/Tile";

/** The provinces with a coast: a land tile of theirs touches the sea (as `approachesOf` finds them), in one pass. */
export function coastalProvinceIds(state: GameState): Set<string> {
  const coastal = new Set<string>();
  for (const tile of state.map.tiles.flat()) {
    if (!tile.provinceId || isOcean(tile) || coastal.has(tile.provinceId)) continue;
    if (getAdjacentTiles(state.map, tile.x, tile.y).some(isOcean)) coastal.add(tile.provinceId);
  }
  return coastal;
}

/**
 * FR-891: the coast a click on `tileId` sends a selected squadron to: a coastal province's own tile, or water beside a
 * coast (the first coastal province among its land neighbours, in the map's neighbour order); else undefined.
 */
export function coastAt(state: GameState, tileId: string, coastal = coastalProvinceIds(state)): string | undefined {
  const tile = state.map.tiles.flat().find((t) => t.id === tileId);
  return tile && coastOfTile(state, tile, coastal);
}

function coastOfTile(state: GameState, tile: Tile, coastal: Set<string>): string | undefined {
  if (!isOcean(tile)) return tile.provinceId && coastal.has(tile.provinceId) ? tile.provinceId : undefined;
  return getAdjacentTiles(state.map, tile.x, tile.y).find((n) => !isOcean(n) && n.provinceId && coastal.has(n.provinceId))?.provinceId;
}

/** FR-892: every tile whose click sends the selected squadron somewhere (they show the sea way's cursor). */
export function fleetTargetTiles(state: GameState): Set<string> {
  const coastal = coastalProvinceIds(state);
  const tiles = new Set<string>();
  for (const tile of state.map.tiles.flat()) if (coastOfTile(state, tile, coastal)) tiles.add(tile.id);
  return tiles;
}

/** "Testland squadron": a squadron's name, as its map mark gives it. */
export function fleetName(state: GameState, fleet: Fleet): string {
  return fleet.name || `${state.nations.find((n) => n.id === fleet.ownerNationId)?.name ?? fleet.ownerNationId} squadron`;
}

/** FR-890: the map's status line while a squadron is selected. */
export const fleetSelectedText = (state: GameState, fleet: Fleet): string =>
  `${fleetName(state, fleet)} selected. Click a coast or the water beside it to send it there; Escape to drop it.`;

/** FR-891: a click that reaches no coast. */
export const NO_COAST_TEXT = "Ships sail to a coast: click a coastal province or the water beside it.";

/** FR-891: the status line once the Task Force orders are given. */
export function fleetOrderedText(state: GameState, fleet: Fleet, mission: string, provinceId?: string): string {
  const coast = provinceId ? provinceById(state, provinceId)?.name ?? provinceId : undefined;
  const there = !!provinceId && fleet.approach?.provinceId === provinceId && !fleet.voyage;
  const what: Record<string, string> = {
    patrol: `patrols off ${coast}`,
    blockade: `blockades ${coast}`,
    move: there ? `holds off ${coast}` : `sails to ${coast} and holds there`,
    sail: `sails to ${coast}`,
    station: `sets a landing site off ${coast}`,
    return: "returns to the home berth",
  };
  return `${fleetName(state, fleet)} ${what[mission] ?? `sails to ${coast}`} at End Turn.`;
}
