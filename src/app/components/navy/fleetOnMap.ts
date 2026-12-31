// FR-890 to FR-892: a squadron of ours moved on the map, as in Imp1 (rules 11 section 5.1: click the fleet, then where it
// goes; the Task Force Report then gives its mission). Words and which tiles answer a click, not rules: the engine's
// `setFleetMission` Order decides what a squadron may do.
import { getAdjacentTiles, isOcean } from "@/engine/map/mapHelpers";
import { seaRegionsOf } from "@/engine/map/seaRegions";
import { countryName } from "@/engine/world/countries";
import { provinceById } from "@/engine/world/provinces";
import { warActive } from "@/engine/diplomacy/queries";
import { approachesOf, fleetArms } from "@/engine/navy/fleets";
import { approachRegion } from "@/engine/navy/voyages";
import { voyageEstimate } from "./fleetBound";
import { harbourAt } from "./harbours";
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

const coastsByMap = new WeakMap<GameState["map"], { provinces: GameState["provinces"]; coasts: ReadonlyMap<string, string> }>();

/**
 * FR-891, FR-1610: the coast (province id) each tile belongs to for a selected squadron; land away from the sea is not in it. A coastal province's own tile: that province. Water beside a coast: the first coastal
 * province among its land neighbours, in the map's neighbour order. Open water (owner 2026-12-27: "by clicking on any
 * cell in the sea not only the one closest to the shore"): the coast nearest over the water of its sea region, of those
 * where a squadron then lies in that region (`approachRegion`); in a region with none, the nearest coast of the sea.
 * Cached per map and provinces, which an order for the squadron leaves as they are.
 */
export function coastsByTile(state: GameState): ReadonlyMap<string, string> {
  const cached = coastsByMap.get(state.map);
  if (cached?.provinces === state.provinces) return cached.coasts;
  const coastal = coastalProvinceIds(state);
  const coasts = new Map<string, string>();
  const shore: Tile[] = [];
  for (const tile of state.map.tiles.flat()) {
    const coast = isOcean(tile)
      ? getAdjacentTiles(state.map, tile.x, tile.y).find((n) => !isOcean(n) && n.provinceId && coastal.has(n.provinceId))?.provinceId
      : tile.provinceId && coastal.has(tile.provinceId) ? tile.provinceId : undefined;
    if (!coast) continue;
    coasts.set(tile.id, coast);
    if (isOcean(tile)) shore.push(tile);
  }
  const { regionOf } = seaRegionsOf(state.map);
  // A province touching two seas has a berth in each
  const berths = new Map([...coastal].map((id) => [id, new Set(approachesOf(state, id).map((a) => approachRegion(state, a)))]));
  // Breadth first from the shore outwards, so open water takes its nearest shore's coast
  const nearest = (from: Tile[], sameRegion: boolean) => {
    const reached = new Map(from.map((t) => [t.id, coasts.get(t.id)!]));
    const queue = [...from];
    for (let i = 0; i < queue.length; i++) {
      for (const n of getAdjacentTiles(state.map, queue[i].x, queue[i].y)) {
        if (!isOcean(n) || reached.has(n.id) || (sameRegion && regionOf.get(n.id) !== regionOf.get(queue[i].id))) continue;
        reached.set(n.id, reached.get(queue[i].id)!);
        queue.push(n);
      }
    }
    return reached;
  };
  const inRegion = nearest(shore.filter((t) => berths.get(coasts.get(t.id)!)!.has(regionOf.get(t.id))), true);
  for (const reached of [inRegion, nearest(shore, false)]) for (const [id, coast] of reached) if (!coasts.has(id)) coasts.set(id, coast);
  coastsByMap.set(state.map, { provinces: state.provinces, coasts });
  return coasts;
}

/** FR-891, FR-1610: the coast a click on `tileId` sends a selected squadron to, or undefined when it reaches none. */
export const coastAt = (state: GameState, tileId: string): string | undefined => coastsByTile(state).get(tileId);

/** "Testland squadron": a squadron's name, as its map mark gives it. */
export function fleetName(state: GameState, fleet: Fleet): string {
  return fleet.name || `${state.nations.find((n) => n.id === fleet.ownerNationId)?.name ?? fleet.ownerNationId} squadron`;
}

/** FR-890, FR-1093: the map's status line while a squadron is selected: what a click does where it is. */
export const fleetSelectedText = (state: GameState, fleet: Fleet): string =>
  fleet.approach && !fleet.voyage
    ? `${fleetName(state, fleet)} selected. Click the sea here to patrol, or elsewhere to sail there; in war click this coast's land to land troops, or an enemy port to blockade it; Escape to drop it.`
    : `${fleetName(state, fleet)} selected. Click anywhere on the sea to send it there, or an enemy port to blockade it; Escape to drop it.`;

type FleetOrder = Extract<Order, { kind: "setFleetMission" }>;

/** FR-1661: whether the squadron holds off `coast`, not under way. */
const isOff = (fleet: Fleet, coast: string): boolean => fleet.approach?.provinceId === coast && !fleet.voyage;

/** FR-1661: the country other than ours that owns `provinceId`, and whether we are at war with it now. */
function foreignOwner(state: GameState, fleet: Fleet, provinceId: string): { id: string; war: boolean } | undefined {
  const id = provinceById(state, provinceId)?.ownerId;
  return id && id !== fleet.ownerNationId ? { id, war: warActive(state, fleet.ownerNationId, id) } : undefined;
}

/**
 * FR-1093, FR-1661 (owner 2026-12-30: over the land "it should be one of the allowed available actions (similar to the
 * original game)"): the one Order a click on `tile` gives the selected squadron, or undefined when it gives none. Ships
 * sail by a click on the sea: "move" to its coast, and off the coast they hold "patrol". The land answers only off that
 * coast and at war with its owner: "station" (a landing site). FR-1668: an enemy's dock (a built port, the capital or its
 * harbour's mark) is "blockade" from anywhere: the squadron sails there first. The engine judges the Order.
 */
export function fleetClickOrder(state: GameState, fleet: Fleet, tile: Tile): FleetOrder | undefined {
  const order = (mission: FleetOrder["mission"], provinceId: string): FleetOrder => ({ kind: "setFleetMission", nationId: fleet.ownerNationId, fleetId: fleet.id, mission, provinceId });
  const dock = enemyDock(state, fleet, tile);
  if (dock) return order("blockade", dock);
  const coast = coastAt(state, tile.id);
  if (!coast) return undefined;
  if (isOcean(tile)) return order(isOff(fleet, coast) ? "patrol" : "move", coast);
  if (!isOff(fleet, coast) || !foreignOwner(state, fleet, coast)?.war) return undefined;
  return order("station", coast);
}

/** FR-1668: a dock of a country at war with us that a click blockades from anywhere: a capital's harbour, or a built port. */
function enemyDock(state: GameState, fleet: Fleet, tile: Tile): string | undefined {
  const harbour = harbourAt(state, fleet.ownerNationId, tile.id);
  if (harbour) return harbour.war ? harbour.provinceId : undefined;
  if (isOcean(tile) || !(tile.port || tile.cityId) || !tile.provinceId) return undefined;
  return coastAt(state, tile.id) && foreignOwner(state, fleet, tile.provinceId)?.war ? tile.provinceId : undefined;
}

/** FR-1661: why a click on this land gives the selected squadron no order (`fleetClickOrder` undefined), as its tooltip. */
export function fleetLandText(state: GameState, fleet: Fleet, tile: Tile): string {
  const coast = coastAt(state, tile.id);
  const owner = coast ? foreignOwner(state, fleet, coast) : undefined;
  if (!coast || !owner) return SHIPS_AT_SEA_TEXT;
  if (!owner.war) return `Ships can land troops or blockade here only in war: we are at peace with ${countryName(state, owner.id) ?? owner.id}.`;
  return `First sail to the sea beside ${provinceById(state, coast)?.name ?? coast}; from there the squadron can land troops or blockade.`;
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
      return `${name} cannot do that now.`;
  }
}

/** FR-1661: our own land, and land away from the sea. */
export const SHIPS_AT_SEA_TEXT = "Ships stay at sea: click the water to sail there.";

/** FR-1611: the tooltip of water whose click sails the squadron: open water may be far from the coast it goes to. */
export const sailHint = (state: GameState, provinceId: string): string => `Sail to ${provinceById(state, provinceId)?.name ?? provinceId}`;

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
  if (name && coast) return `${fleetName(state, fleet)}: ${name}${sailing(state, fleet, provinceId)} at End Turn.${mission === "station" ? ` ${landingNextTurnText(coast, fleet)}` : ""}`;
  const there = !!provinceId && fleet.approach?.provinceId === provinceId && !fleet.voyage;
  const what: Record<string, string> = {
    move: there ? `holds off ${coast}` : `sails to ${coast} and holds there`,
    sail: `sails to ${coast}`,
    return: "returns to the home berth",
  };
  return `${fleetName(state, fleet)} ${what[mission] ?? `sails to ${coast}`} at End Turn.`;
}

/** FR-1668: ", 2 turns away" for a coast a longer voyage reaches; nothing otherwise. */
function sailing(state: GameState, fleet: Fleet, provinceId: string | undefined): string {
  const turns = voyageEstimate(state, fleet, provinceId);
  return turns && turns > 1 ? `, ${turns} turns away,` : "";
}

/** FR-1212: a mission tile's tooltip: its name, and for a landing site when the troops can attack. */
export function missionHint(state: GameState, mission: "patrol" | "blockade" | "station", provinceId: string): string {
  const coast = provinceById(state, provinceId)?.name ?? provinceId;
  const name = missionName(mission, coast)!;
  return mission === "station" ? `${name}: troops can attack from next turn` : name;
}
