import { isWarship } from "@/definisions/ships";
import type { GameState } from "@/types/GameState";
import { warActive } from "../diplomacy/queries";
import { approachesOf, detachShips, fleetApproach, fleetMissionOf, homeApproach, rejoin, standingMission } from "../navy/fleets";
import { sortieOutlet } from "../navy/ports";
import { addIntent, removeIntent } from "../turn/intents";
import { provinceById } from "../world/provinces";
import type { SetFleetAggressionOrder, SetFleetMissionOrder, ValidationResult } from "./Order";
import { FLEET_AGGRESSIONS } from "@/types/Navy";

export function validateFleetMission(state: GameState, order: SetFleetMissionOrder): ValidationResult {
  const { nationId, fleetId, mission, provinceId } = order;
  const fleet = state.fleets.find(f => f.id === fleetId);
  if (!fleet?.ships.length) return { ok: false, reason: "invalid-target" };
  if (fleet.ownerNationId !== nationId) return { ok: false, reason: "not-owner" };
  if (order.shipIds) {
    // FR-1666: at least one ship, each once, all of this squadron
    const ids = new Set(order.shipIds);
    if (mission === "cancel" || !ids.size || ids.size !== order.shipIds.length || order.shipIds.some(id => !fleet.ships.some(s => s.id === id))) {
      return { ok: false, reason: "invalid-target" };
    }
  }
  switch (mission) {
    case "cancel":
      return fleetMissionOf(state, fleetId) ? { ok: true } : { ok: false, reason: "invalid-target" };
    case "sail":
      if (!provinceId || fleet.approach?.provinceId === provinceId) return { ok: false, reason: "invalid-target" };
      // FR-782: already bound for that coast
      if (fleet.voyage?.to?.provinceId === provinceId) return { ok: false, reason: "already-in-place" };
      return validateVoyage(state, fleet, provinceId);
    case "patrol":
    case "blockade":
    case "move": {
      // FR-700: the Task Force Report's missions. At the squadron's own coast they change its standing mission; at
      // another coast it sails there (as "sail") and takes the mission up on arrival. Blockade only an enemy at war.
      if (!provinceId) return { ok: false, reason: "invalid-target" };
      if (mission === "blockade") {
        const owner = provinceById(state, provinceId)?.ownerId;
        if (!owner || owner === nationId || !warActive(state, nationId, owner)) return { ok: false, reason: "not-at-war" };
      }
      if (fleet.approach?.provinceId === provinceId) {
        return standingMission(fleet) === mission ? { ok: false, reason: "already-in-place" } : { ok: true };
      }
      // FR-782: bound for that coast already: a new mission for the arrival, unless it is the same one
      if (fleet.voyage?.to?.provinceId === provinceId && (fleet.voyage.mission ?? "blockade") === mission) {
        return { ok: false, reason: "already-in-place" };
      }
      return validateVoyage(state, fleet, provinceId);
    }
    case "sortie": {
      // FR-829: from the home berth, against a blockaded port of ours (FR-820) on the home berth's own sea (review fix:
      // like validateVoyage, never across to another sea)
      if (fleet.approach || fleet.voyage || !fleet.ships.some(ship => isWarship(ship.type))) return { ok: false, reason: "invalid-target" };
      return provinceId && sortieOutlet(state, nationId, provinceId) ? { ok: true } : { ok: false, reason: "invalid-site" };
    }
    case "return":
      if (fleet.voyage) return fleet.voyage.to ? { ok: true } : { ok: false, reason: "already-in-place" };
      return fleet.approach ? { ok: true } : { ok: false, reason: "invalid-target" };
    case "station": {
      if (!fleet.approach || (provinceId && provinceId !== fleet.approach.provinceId)) return { ok: false, reason: "invalid-site" };
      const province = provinceById(state, fleet.approach.provinceId);
      if (!province) return { ok: false, reason: "invalid-site" };
      if (province.ownerId !== nationId && !warActive(state, nationId, province.ownerId)) return { ok: false, reason: "not-at-war" };
      return fleet.siteSinceTurn === undefined ? { ok: true } : { ok: false, reason: "already-in-place" };
    }
    default:
      return { ok: false, reason: "invalid-target" };
  }
}

/** A voyage to another coast on the same connected sea. FR-1665: however many squadrons of ours are at sea already. */
function validateVoyage(state: GameState, fleet: GameState["fleets"][number], provinceId: string): ValidationResult {
  const from = fleet.voyage ? fleet.voyage.to ?? homeApproach(state, fleet.ownerNationId) : fleetApproach(state, fleet);
  return from && approachesOf(state, provinceId).some(a => a.seaId === from.seaId) ? { ok: true } : { ok: false, reason: "invalid-site" };
}

export function applyFleetMission(state: GameState, order: SetFleetMissionOrder): GameState {
  // FR-1666: part of the squadron: those ships first become one, and the rest keep the order they had
  const { state: split, fleetId } = order.shipIds ? detachShips(state, order.fleetId, order.shipIds) : { state, fleetId: order.fleetId };
  // FR-1665: a new order replaces this squadron's own, never another's
  const old = fleetMissionOf(split, fleetId);
  const next = old ? removeIntent(split, old.id) : split;
  if (order.mission === "cancel") return rejoin(next, fleetId);
  return addIntent(next, { kind: "fleet-mission", nationId: order.nationId, fleetId,
    mission: order.mission, ...(order.provinceId && { provinceId: order.provinceId }) });
}

/** FR-1197: our squadron with ships, one of the three settings, not the one it has. */
export function validateFleetAggression(state: GameState, order: SetFleetAggressionOrder): ValidationResult {
  const fleet = state.fleets.find(f => f.id === order.fleetId);
  if (!fleet?.ships.length) return { ok: false, reason: "invalid-target" };
  if (fleet.ownerNationId !== order.nationId) return { ok: false, reason: "not-owner" };
  if (!FLEET_AGGRESSIONS.includes(order.aggression)) return { ok: false, reason: "invalid-target" };
  return fleet.aggression === order.aggression ? { ok: false, reason: "already-in-place" } : { ok: true };
}

/** FR-1197: the squadron's aggression set at once. */
export const applyFleetAggression = (state: GameState, order: SetFleetAggressionOrder): GameState =>
  ({ ...state, fleets: state.fleets.map(f => (f.id === order.fleetId ? { ...f, aggression: order.aggression } : f)) });
