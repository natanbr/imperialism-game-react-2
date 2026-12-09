import type { GameState } from "@/types/GameState";
import type { NationId } from "@/types/Common";
import { WARSHIPS } from "@/definisions/ships";
import { isWarship } from "@/definisions/ships";
import type { Fleet } from "@/types/Navy";
import { warActive } from "../diplomacy/queries";
import { deployedFleet, fleetApproach, fleetUnderway, fleetFirepower, homeApproach, homeFleet, pendingFleetMission, threatenedPorts } from "../navy/fleets";
import { provinceById } from "../world/provinces";
import type { Order } from "../orders/Order";
import { nationById } from "../orders/queries";
import { stockAfterCommitments } from "./economy";
import { computerSettings } from "./computerSettings";

/** Run after army, industry and trade planning. The port list uses resolved foreign positions only. */
export function coastalDefenceOrder(state: GameState, nationId: NationId): Order | undefined {
  if (state.fleets.length === 0) return;
  const threatened = threatenedPorts(state, nationId);
  // FR-783: a squadron under way finishes its voyage first
  if (!threatened.length || fleetUnderway(state, nationId)) return;

  const fleet = deployedFleet(state, nationId) ?? homeFleet(state, nationId);
  if (fleet) {
    const sea = fleetApproach(state, fleet)?.seaId;
    const port = threatened.find(p => p.seaId === sea);
    if (!port || fleet.approach?.provinceId === port.provinceId) return;
    return { kind: "setFleetMission", nationId, fleetId: fleet.id, mission: "sail", provinceId: port.provinceId };
  }

  const nation = nationById(state, nationId);
  if (!nation || Object.values(nation.pendingWarships ?? {}).some(count => count > 0)) return;
  // FR-920: up to the level's `navy.defensiveFrigates` (Normal 1, Hard 2), as many as the free stock builds; none at 0
  const cost = WARSHIPS.frigate;
  // FR-1016: the war fleet's kept materials go to the relief too
  const remaining = stockAfterCommitments(state, nationId, { keepWarship: false });
  const count = Math.min(computerSettings(state, nationId).navy.defensiveFrigates,
    ...(["lumber", "fabric", "armaments"] as const).map(resource => cost[resource] > 0 ? Math.floor(remaining[resource] / cost[resource]) : Infinity));
  if (count <= 0) return;
  return { kind: "setShipyard", nationId, ship: "frigate", count };
}

const fitToSail = (fleet: Fleet) => fleet.ships.length > 0 && fleet.ships.every(ship => isWarship(ship.type) && !ship.hullDamage);

/**
 * FR-1017 (T-018): on a level whose `navy.repairBelowHull` is above 0, a ship of the squadron has less hull left than
 * that share of its hull: worn by its blockade (FR-828, 2 a turn) or a battle, it comes home to be repaired (FR-552).
 */
export function worn(state: GameState, nationId: NationId, fleet: Fleet): boolean {
  const share = computerSettings(state, nationId).navy.repairBelowHull;
  return share > 0 && fleet.ships.some(ship => ship.hull - (ship.hullDamage ?? 0) < share * ship.hull);
}

/**
 * FR-672, FR-673 (M18s): run after `coastalDefenceOrder` found nothing to relieve. A squadron on another country's
 * approach holds it while that war lasts, or while a squadron of a country at war with it stands there, and comes
 * home otherwise (FR-1017: or once it is worn, on a level that repairs); otherwise an undamaged squadron (at the berth or on
 * an approach of its own) sails to the first enemy Great Power's home approach on its sea, unless a stronger squadron
 * of a country at war with it stands there. The strength rule is inferred. Public resolved positions only.
 */
export function blockadeOrder(state: GameState, nationId: NationId): Order | undefined {
  if (state.fleets.length === 0 || pendingFleetMission(state, nationId) || threatenedPorts(state, nationId).length) return;
  if (fleetUnderway(state, nationId)) return;
  const deployed = deployedFleet(state, nationId);
  if (deployed?.approach) {
    const ownerId = provinceById(state, deployed.approach.provinceId)?.ownerId;
    if (ownerId && ownerId !== nationId) {
      const at = deployed.approach;
      const contest = state.fleets.some(f => f.approach?.provinceId === at.provinceId && f.approach.seaId === at.seaId &&
        warActive(state, nationId, f.ownerNationId));
      const home: Order = { kind: "setFleetMission", nationId, fleetId: deployed.id, mission: "return" };
      // FR-1017: a worn squadron comes home to be repaired, whatever holds it there; repaired, it sails again (FR-672)
      if (worn(state, nationId, deployed)) return home;
      if (!warActive(state, nationId, ownerId) && !contest) return home;
      // FR-1015: on a level that builds a war fleet, an undamaged squadron at the berth joins the one holding the approach
      // (on purpose only with the war-fleet knobs on: Easy and BEFORE_TUNING keep FR-672's one squadron, their pins)
      const { warFrigates, contestFrigates } = computerSettings(state, nationId).navy;
      const reserve = warFrigates + contestFrigates > 0 ? homeFleet(state, nationId) : undefined;
      return reserve && fitToSail(reserve)
        ? { kind: "setFleetMission", nationId, fleetId: reserve.id, mission: "sail", provinceId: at.provinceId }
        : undefined;
    }
  }
  const fleet = deployed ?? homeFleet(state, nationId);
  const from = fleet && fitToSail(fleet) ? fleetApproach(state, fleet) : undefined;
  if (!fleet || !from) return;
  const power = fleetFirepower(fleet);
  const enemies = state.nations.map(n => n.id).filter(id => id !== nationId && warActive(state, nationId, id)).sort();
  for (const enemyId of enemies) {
    const target = homeApproach(state, enemyId);
    if (!target || target.seaId !== from.seaId || fleet.approach?.provinceId === target.provinceId) continue;
    const stronger = state.fleets.some(f => f.approach?.provinceId === target.provinceId && f.approach.seaId === target.seaId &&
      warActive(state, nationId, f.ownerNationId) && fleetFirepower(f) > power);
    if (!stronger) return { kind: "setFleetMission", nationId, fleetId: fleet.id, mission: "sail", provinceId: target.provinceId };
  }
}
