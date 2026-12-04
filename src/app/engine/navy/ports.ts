// FR-820 to FR-829 (roadmap B1): port activity and blockade effects. A port is open or blockaded by public fleet
// positions (FR-554's closing rule); overseas trade sails from an open port joined to the capital by rail; blockaders
// loot cargo, capture merchant ships and wear down. Rules 04 section 3, 08 section 6. The numbers are inferred.
import { isWarship } from "@/definisions/ships";
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { Approach, Fleet } from "@/types/Navy";
import type { Tile } from "@/types/Tile";
import { warActive } from "../diplomacy/queries";
import { homeApproach, portApproach, portMouths } from "./approaches";
import { closesPorts, isPortClosed } from "./fleets";

/** FR-825: the share of a caught sale's units the blockader takes as prize. Inferred (rules 08 §6: "captured with cargo"). */
export const LOOT_SHARE = 1 / 2;
/** FR-826: the chance a deal a Blockade catches also captures one of the carrier's merchant ships. Inferred. */
export const CAPTURE_CHANCE = 1 / 4;
/** FR-828: hull points each blockading ship loses a turn on station. Inferred (rules 08 §6: ships heal only in port). */
export const BLOCKADE_WEAR = 2;

export interface PortState {
  tileId: string;
  nationId: NationId;
  status: "open" | "blockaded";
  /** The outlet named: the blockaded one (the first closed), or the first outlet of an open port. */
  approach: Approach;
  /** Blockaded only: the strongest squadron closing the outlet and its ships. */
  blockaderId?: NationId;
  ships?: number;
}

const sameApproach = (a: Approach | undefined, b: Approach) => a?.provinceId === b.provinceId && a.seaId === b.seaId;

/**
 * FR-820: the strongest squadron (most ships, then fleet id) closing the approach to the nation: uncontested, Blockade
 * or Landing, with a warship, of a country at active war with it. Undefined while the approach is open (FR-554).
 */
export function blockaderOf(state: GameState, nationId: NationId, approach: Approach): Fleet | undefined {
  if (!isPortClosed(state, nationId, approach.provinceId, approach.seaId)) return undefined;
  return state.fleets
    .filter(f => sameApproach(f.approach, approach) && !f.contested && closesPorts(f) && f.ships.some(ship => isWarship(ship.type)) &&
      warActive(state, nationId, f.ownerNationId))
    .sort((a, b) => b.ships.length - a.ships.length || a.id.localeCompare(b.id))[0];
}

const isCapitalOf = (state: GameState, tile: Tile, nationId: NationId) =>
  tile.cityId !== undefined && state.nations.find(n => n.id === nationId)?.cities[0] === tile.cityId;

/** The outlets the tile reaches the sea by: a capital's home approach, a port's mouths. */
function outletsOf(state: GameState, tile: Tile, nationId: NationId): Approach[] {
  if (isCapitalOf(state, tile, nationId)) {
    const home = homeApproach(state, nationId);
    return home ? [home] : [];
  }
  if (!tile.port) return [];
  const outlets: Approach[] = [];
  for (const mouth of portMouths(state.map, nationId, tile)) {
    const approach = portApproach(state, mouth);
    if (approach && !outlets.some(o => sameApproach(o, approach))) outlets.push(approach);
  }
  return outlets;
}

/** FR-820: whether a Great Power's port or coastal capital is open or blockaded. Undefined for any other tile. */
export function portStateAt(state: GameState, tile: Tile): PortState | undefined {
  const nationId = tile.ownerNationId;
  if (!nationId || !state.nations.some(n => n.id === nationId)) return undefined;
  const outlets = outletsOf(state, tile, nationId);
  if (!outlets.length) return undefined;
  const closed = outlets.find(o => isPortClosed(state, nationId, o.provinceId, o.seaId));
  if (!closed || outlets.some(o => !isPortClosed(state, nationId, o.provinceId, o.seaId))) {
    return { tileId: tile.id, nationId, status: "open", approach: outlets.find(o => !isPortClosed(state, nationId, o.provinceId, o.seaId))! };
  }
  const blockader = blockaderOf(state, nationId, closed);
  return { tileId: tile.id, nationId, status: "blockaded", approach: closed,
    ...(blockader && { blockaderId: blockader.ownerNationId, ships: blockader.ships.length }) };
}

/** FR-821: every Great Power port and coastal capital with its state, in map order. */
export function portStates(state: GameState): PortState[] {
  const states: PortState[] = [];
  for (const tile of state.map.tiles.flat()) {
    if (!tile.port && tile.cityId === undefined) continue;
    const port = portStateAt(state, tile);
    if (port) states.push(port);
  }
  return states;
}

/**
 * FR-829 (review fix): where a relief sortie from the home berth may go: an outlet of a blockaded port of ours (FR-820,
 * so a port with one open outlet of two offers none) on the home berth's own sea (a squadron cannot cross to another
 * sea). By coast province, first such port in map order. Empty while nothing of ours is blockaded.
 */
export function sortieTargets(state: GameState, nationId: NationId): Approach[] {
  const home = homeApproach(state, nationId);
  if (!home) return [];
  const targets: Approach[] = [];
  for (const tile of state.map.tiles.flat()) {
    if (tile.ownerNationId !== nationId || (!tile.port && tile.cityId === undefined)) continue;
    if (portStateAt(state, tile)?.status !== "blockaded") continue;
    for (const outlet of outletsOf(state, tile, nationId)) {
      if (outlet.seaId === home.seaId && !targets.some(t => t.provinceId === outlet.provinceId)) targets.push(outlet);
    }
  }
  return targets;
}

/** FR-829: the outlet a relief sortie to the coast province goes to, if that coast has one (`sortieTargets`). */
export const sortieOutlet = (state: GameState, nationId: NationId, provinceId: string): Approach | undefined =>
  sortieTargets(state, nationId).find(t => t.provinceId === provinceId);

/** The tiles joined to the capital by rail (its node and every node the rail graph reaches from it). */
function railFromCapital(state: GameState, nationId: NationId): Set<string> {
  const network = state.transportNetwork.railroadNetworks?.[nationId];
  const reached = new Set<string>();
  if (!network?.capital) return reached;
  const queue = [`${network.capital.x},${network.capital.y}`];
  reached.add(queue[0]);
  for (let i = 0; i < queue.length; i++) {
    for (const next of network.graph[queue[i]] ?? []) {
      const key = `${next.x},${next.y}`;
      if (!reached.has(key)) {
        reached.add(key);
        queue.push(key);
      }
    }
  }
  return reached;
}

/**
 * FR-823: where the nation's overseas deals sail from: the capital while its home approach is open, otherwise the first
 * of its ports in map order that is open and joined to the capital by rail. Undefined when there is none: the merchants
 * must run the blockade (FR-667).
 */
export function tradePort(state: GameState, nationId: NationId): { tileId: string; approach: Approach } | undefined {
  const home = homeApproach(state, nationId);
  if (!home) return undefined;
  const cityId = state.nations.find(n => n.id === nationId)?.cities[0];
  const capital = state.map.tiles.flat().find(t => t.cityId === cityId && t.ownerNationId === nationId);
  if (capital && !isPortClosed(state, nationId, home.provinceId, home.seaId)) return { tileId: capital.id, approach: home };
  let rail: Set<string> | undefined;
  for (const tile of state.map.tiles.flat()) {
    if (!tile.port || tile.ownerNationId !== nationId) continue;
    const port = portStateAt(state, tile);
    if (port?.status !== "open") continue;
    rail ??= railFromCapital(state, nationId);
    if (rail.has(`${tile.x},${tile.y}`)) return { tileId: tile.id, approach: port.approach };
  }
  return undefined;
}

/**
 * FR-828: one turn of wear on a squadron holding a Blockade (standing mission Blockade, no landing site, uncontested)
 * off a coast of a country at war with its owner: BLOCKADE_WEAR hull a ship, never below 1 hull left.
 */
export function wornOnBlockade(state: GameState, fleet: Fleet): Fleet {
  const at = fleet.approach;
  if (!at || fleet.contested || fleet.siteSinceTurn !== undefined || (fleet.mission && fleet.mission !== "blockade")) return fleet;
  const owner = state.provinces?.find(p => p.id === at.provinceId)?.ownerId;
  if (!owner || owner === fleet.ownerNationId || !warActive(state, fleet.ownerNationId, owner)) return fleet;
  return { ...fleet, ships: fleet.ships.map(ship => {
    const damage = Math.min(ship.hull - 1, (ship.hullDamage ?? 0) + BLOCKADE_WEAR);
    return damage > (ship.hullDamage ?? 0) ? { ...ship, hullDamage: damage } : ship;
  }) };
}
