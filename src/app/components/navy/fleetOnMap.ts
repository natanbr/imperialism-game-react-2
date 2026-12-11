// FR-890 to FR-892: a squadron of ours moved on the map, as in Imp1 (rules 11 section 5.1: click the fleet, then where it
// goes; the Task Force Report then gives its mission). Words and which tiles answer a click, not rules: the engine's
// `setFleetMission` Order decides what a squadron may do.
import { getAdjacentTiles, isOcean } from "@/engine/map/mapHelpers";
import { provinceById } from "@/engine/world/provinces";
import { warActive } from "@/engine/diplomacy/queries";
import { fleetArms } from "@/engine/navy/fleets";
import type { Order, ValidationResult } from "@/engine/orders/Order";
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

/** FR-890, FR-1093: the map's status line while a squadron is selected: what a click does where it is. */
export const fleetSelectedText = (state: GameState, fleet: Fleet): string =>
  fleet.approach && !fleet.voyage
    ? `${fleetName(state, fleet)} selected. Click another coast to sail there; at this coast click the province to land or patrol, or its port to blockade; Escape to drop it.`
    : `${fleetName(state, fleet)} selected. Click a coast or the water beside it to send it there; Escape to drop it.`;

type FleetOrder = Extract<Order, { kind: "setFleetMission" }>;

/**
 * FR-1093 (owner 2026-12-10, roadmap H4: "first it must get to the destination (only move possible); then after it's
 * there the player clicks on the province to select the type of action"): the one Order a click on `tile` gives the
 * selected squadron, or undefined when the click reaches no coast. Away from that coast (or still sailing) it sails
 * there and holds ("move"). Arrived off that coast: at war with the province's owner, a click on its port tile
 * blockades (a built port or the city) and a click on its other land lands (a landing site, "station"); otherwise a click on its land or port patrols.
 * A click on the water there leaves it holding ("move"). The engine judges the Order.
 */
export function fleetClickOrder(state: GameState, fleet: Fleet, tile: Tile, coastal = coastalProvinceIds(state)): FleetOrder | undefined {
  const coast = coastOfTile(state, tile, coastal);
  if (!coast) return undefined;
  const order = (mission: FleetOrder["mission"]): FleetOrder => ({ kind: "setFleetMission", nationId: fleet.ownerNationId, fleetId: fleet.id, mission, provinceId: coast });
  const arrived = fleet.approach?.provinceId === coast && !fleet.voyage;
  if (!arrived || isOcean(tile)) return order("move");
  const owner = provinceById(state, coast)?.ownerId;
  const war = !!owner && owner !== fleet.ownerNationId && warActive(state, fleet.ownerNationId, owner);
  // The dock: a built port, or the city (the capital is a port, as the home berth is)
  if (war) return order(tile.port || tile.cityId ? "blockade" : "station");
  return order("patrol");
}

/** FR-1093: why the engine refused a click's Order, in the map line's words. */
export function fleetRefusalText(state: GameState, fleet: Fleet, order: FleetOrder, result: Extract<ValidationResult, { ok: false }>): string {
  const coast = order.provinceId ? provinceById(state, order.provinceId)?.name ?? order.provinceId : "there";
  const name = fleetName(state, fleet);
  switch (result.reason) {
    case "already-in-place":
      return order.mission === "station" ? `${name} already has a landing site off ${coast}.` : order.mission === "move" ? `${name} is already bound for or holding off ${coast}.` : `${name} already does that off ${coast}.`;
    case "invalid-site":
      return `${coast} is on other waters: ${name} cannot sail there.`;
    case "not-at-war":
      return `We are not at war with ${coast}'s owner.`;
    default:
      return `${name} cannot do that now: another squadron of ours is at sea.`;
  }
}

/** FR-891: a click that reaches no coast. */
export const NO_COAST_TEXT = "Ships sail to a coast: click a coastal province or the water beside it.";

/** FR-1211, FR-1212: a mission's name ("Patrol off X", "Blockade X's port", "Landing site X"); undefined for a move or a return. */
export function missionName(mission: string, coast: string): string | undefined {
  switch (mission) {
    case "patrol":
      return `Patrol off ${coast}`;
    case "blockade":
      return `Blockade ${coast}'s port`;
    case "station":
      return `Landing site ${coast}`;
    default:
      return undefined;
  }
}

/** FR-1120, FR-1211: when troops can land from a landing site set this turn, and how many (the squadron's ARMS, FR-556). */
export const landingNextTurnText = (coast: string, fleet: Fleet): string =>
  `Troops can attack ${coast} from next turn; force size up to ${fleetArms(fleet)}.`;

/**
 * FR-891, FR-1211: the status line once the squadron's order is given. A mission is said by its name ("Testland squadron:
 * Landing site X at End Turn. Troops can attack X from next turn; force size up to 4."); a move or a return as before.
 */
export function fleetOrderedText(state: GameState, fleet: Fleet, mission: string, provinceId?: string): string {
  const coast = provinceId ? provinceById(state, provinceId)?.name ?? provinceId : undefined;
  const name = coast ? missionName(mission, coast) : undefined;
  if (name && coast) return `${fleetName(state, fleet)}: ${name} at End Turn.${mission === "station" ? ` ${landingNextTurnText(coast, fleet)}` : ""}`;
  const there = !!provinceId && fleet.approach?.provinceId === provinceId && !fleet.voyage;
  const what: Record<string, string> = {
    move: there ? `holds off ${coast}` : `sails to ${coast} and holds there`,
    sail: `sails to ${coast}`,
    return: "returns to the home berth",
  };
  return `${fleetName(state, fleet)} ${what[mission] ?? `sails to ${coast}`} at End Turn.`;
}

/** FR-1212: a mission tile's tooltip: its name, and for a landing site when the troops can attack. */
export function missionHint(state: GameState, mission: "patrol" | "blockade" | "station", provinceId: string): string {
  const coast = provinceById(state, provinceId)?.name ?? provinceId;
  const name = missionName(mission, coast)!;
  return mission === "station" ? `${name}: troops can attack from next turn` : name;
}
