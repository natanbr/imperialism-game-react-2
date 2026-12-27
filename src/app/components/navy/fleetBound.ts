// Where a squadron is going and when it arrives, from this turn's order or its voyage. Words and places for the map and
// the Fleet panels; the engine's interceptionsSystem moves the squadron.
import { approachesOf, fleetApproach, homeApproach, pendingFleetMission } from "@/engine/navy/fleets";
import { sortieOutlet } from "@/engine/navy/ports";
import { squadronSpeed, turnsToArrival, voyageRoute, voyageTurns } from "@/engine/navy/voyages";
import type { GameState } from "@/types/GameState";
import type { Approach, Fleet } from "@/types/Navy";

/** The coast of `provinceId` a squadron sails to: on the waters it is on, or its voyage goes to. */
function coastFor(game: GameState, fleet: Fleet, provinceId: string): Approach | undefined {
  const sea = (fleet.voyage ? fleet.voyage.to ?? homeApproach(game, fleet.ownerNationId) : fleetApproach(game, fleet))?.seaId;
  return approachesOf(game, provinceId).find(a => a.seaId === sea);
}

/** The turns to `to` (undefined: the home berth), counting the coming End Turn; undefined when no water joins them. */
function turnsTo(game: GameState, fleet: Fleet, to: Approach | undefined): number | undefined {
  const route = voyageRoute(game, fleet, to);
  return route ? voyageTurns(route, squadronSpeed(fleet)) : undefined;
}

/**
 * FR-785: how many turns a voyage to `provinceId` would take from where the squadron is, counting the coming End Turn;
 * undefined when it is already there or no water of its sea joins them.
 */
export function voyageEstimate(game: GameState, fleet: Fleet, provinceId: string | undefined): number | undefined {
  if (!provinceId || fleet.approach?.provinceId === provinceId) return undefined;
  const to = coastFor(game, fleet, provinceId);
  return to && turnsTo(game, fleet, to);
}

/** FR-785: the turns the voyage home takes from where the squadron is. */
export function returnEstimate(game: GameState, fleet: Fleet): number | undefined {
  return fleet.approach || fleet.voyage?.to ? turnsTo(game, fleet, undefined) : undefined;
}

export interface FleetBound {
  /** The coast it goes to; the home approach for a return. */
  to: Approach;
  home: boolean;
  /** Turns until it is there, counting the coming End Turn. */
  turns: number;
}

/**
 * FR-1624: where a squadron is on its way to: this turn's order when it leaves its place, else its voyage; undefined
 * for one that stays (holding, a mission off its own coast, in port).
 */
export function fleetBound(game: GameState, fleet: Fleet): FleetBound | undefined {
  const home = homeApproach(game, fleet.ownerNationId);
  const pending = pendingFleetMission(game, fleet.ownerNationId);
  const order = pending?.fleetId === fleet.id ? pending : undefined;
  if (order?.mission === "return") return home && { to: home, home: true, turns: returnEstimate(game, fleet) ?? 1 };
  if (order?.mission === "sortie" && order.provinceId) {
    // FR-829: a relief sortie is there the same turn
    const to = sortieOutlet(game, fleet.ownerNationId, order.provinceId);
    return to && { to, home: false, turns: 1 };
  }
  if (order?.provinceId && order.provinceId !== fleet.approach?.provinceId) {
    const to = coastFor(game, fleet, order.provinceId);
    return to && { to, home: false, turns: turnsTo(game, fleet, to) ?? 1 };
  }
  if (!fleet.voyage) return undefined;
  const to = fleet.voyage.to ?? home;
  return to && { to, home: !fleet.voyage.to, turns: turnsToArrival(fleet) };
}
