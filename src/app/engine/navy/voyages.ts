// FR-780 to FR-782: voyages through the sea regions. A squadron crosses the named sea regions (FR-696) at the speed of
// its slowest ship, in sea zones per turn (rules 08 §6), so a far coast can take more than one turn. Pure functions of
// the map and the fleet; the turn system (interceptionsSystem) moves the squadron.
import type { GameMap } from "@/types/Map";
import type { GameState } from "@/types/GameState";
import type { Approach, Fleet } from "@/types/Navy";
import { getAdjacentTiles } from "../map/mapHelpers";
import { seaRegionsOf } from "../map/seaRegions";
import { approachTiles, homeApproach } from "./approaches";

const graphs = new WeakMap<GameMap, Map<string, string[]>>();

/** Each sea region's neighbours (regions whose water touches), in id order. Cached per map. */
export function seaRegionGraph(map: GameMap): ReadonlyMap<string, string[]> {
  const cached = graphs.get(map);
  if (cached) return cached;
  const { regions, regionOf } = seaRegionsOf(map);
  const sets = new Map(regions.map(r => [r.id, new Set<string>()]));
  for (const tile of map.tiles.flat()) {
    const own = regionOf.get(tile.id);
    if (own === undefined) continue;
    for (const n of getAdjacentTiles(map, tile.x, tile.y)) {
      const other = regionOf.get(n.id);
      if (other !== undefined && other !== own) sets.get(own)!.add(other);
    }
  }
  const graph = new Map([...sets].map(([id, set]) => [id, [...set].sort()]));
  graphs.set(map, graph);
  return graph;
}

/**
 * The region a squadron on `approach` lies in, for voyages: the region of the approach's water nearest the coast's seat
 * (`approachTiles(…)[0]`), where FR-697 draws it unless another squadron took that tile first.
 */
export function approachRegion(state: GameState, approach: Approach): string | undefined {
  const tile = approachTiles(state, approach)[0];
  return tile && seaRegionsOf(state.map).regionOf.get(tile.id);
}

/** Where the squadron is now: on its voyage, off its coast, or at the home berth (by the home approach). */
export function fleetRegion(state: GameState, fleet: Fleet): string | undefined {
  if (fleet.voyage) return fleet.voyage.route[fleet.voyage.reached];
  const approach = fleet.approach ?? homeApproach(state, fleet.ownerNationId);
  return approach && approachRegion(state, approach);
}

/**
 * The shortest chain of regions from `from` to `to`, both included (a single region when they are the same). Breadth
 * first over neighbours in id order, so the same map always gives the same route. Undefined when no water joins them.
 */
export function seaRoute(map: GameMap, from: string, to: string): string[] | undefined {
  const graph = seaRegionGraph(map);
  const previous = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !previous.has(to); i++) {
    for (const next of graph.get(queue[i]) ?? []) {
      if (previous.has(next)) continue;
      previous.set(next, queue[i]);
      queue.push(next);
    }
  }
  if (!previous.has(to)) return undefined;
  const route: string[] = [];
  for (let at: string | null = to; at !== null; at = previous.get(at)!) route.unshift(at);
  return route;
}

/** FR-780: sea zones per turn of the squadron: its slowest ship (rules 08 §6, the "Speed" column). */
export const squadronSpeed = (fleet: Pick<Fleet, "ships">): number =>
  Math.max(1, Math.min(...fleet.ships.map(ship => ship.speed || 1)));

/** The route from where the squadron is to the coast `to` (or, without one, to the home berth). */
export function voyageRoute(state: GameState, fleet: Fleet, to: Approach | undefined): string[] | undefined {
  const target = to ?? homeApproach(state, fleet.ownerNationId);
  const from = fleetRegion(state, fleet);
  const end = target && approachRegion(state, target);
  return from && end ? seaRoute(state.map, from, end) : undefined;
}

/** FR-780: the turns a voyage along `route` takes, counting this one: one region boundary per speed point, at least 1. */
export const voyageTurns = (route: string[] | undefined, speed: number): number =>
  Math.max(1, Math.ceil(((route?.length ?? 1) - 1) / speed));

/** The turns until the squadron on its voyage arrives, counting the coming End Turn; 0 when it is not under way. */
export function turnsToArrival(fleet: Fleet): number {
  if (!fleet.voyage) return 0;
  return voyageTurns(fleet.voyage.route.slice(fleet.voyage.reached), squadronSpeed(fleet));
}
