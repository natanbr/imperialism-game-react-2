import { isMilitia, REGIMENTS } from "@/definisions/regiments";
import type { CountryId, NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import { armiesOf, holds, pendingArmyIntent, waitingTroops } from "../army/armies";
import { bookedArms, regimentArms } from "../army/deployment";
import { hasLandRoute, warActive } from "../diplomacy/queries";
import type { MoveArmyOrder, RejectReason, ValidationResult } from "../orders/Order";
import type { TurnContext } from "../turn/context";
import { provinceById, provincesOf } from "../world/provinces";
import { approachesOf, approachIsOpen, deployedFleets, firstLandingTurn, fleetApproach, fleetArms, fleetMissionOf, openPortApproaches, portApproaches } from "./fleets";

/** The missing requirement for a sea declaration. Only the declarer's commitments and resolved foreign positions count. */
export function seaWarRequirement(state: GameState, nationId: NationId, targetId: CountryId): string | undefined {
  const fleets = state.fleets.filter(f => f.ownerNationId === nationId && fleetArms(f) > 0);
  if (!fleets.length) return "Commission a warship at the Shipyard.";
  const waters = new Set(provincesOf(state, targetId).flatMap(p => approachesOf(state, p.id).map(a => a.seaId)));
  const capacity = new Map<string, number>();
  for (const fleet of fleets) {
    const seaId = fleetApproach(state, fleet)?.seaId;
    if (seaId && waters.has(seaId)) capacity.set(seaId, Math.max(capacity.get(seaId) ?? 0, fleetArms(fleet)));
  }
  if (!capacity.size) return "A commissioned squadron must share an ocean with the target coast.";
  for (const army of armiesOf(state, nationId)) {
    const origins = openPortApproaches(state, nationId, army.provinceId);
    const support = Math.max(0, ...origins.map(a => capacity.get(a.seaId) ?? 0));
    if (army.regiments.some(r => !isMilitia(r.type) && !pendingArmyIntent(state, r.id) && REGIMENTS[r.type].stats.armamentsCost <= support)) return;
  }
  return "Place an available mobile regiment in an open port on that ocean, within the squadron’s ARMS allowance.";
}

export const canReachWar = (state: GameState, nationId: NationId, targetId: CountryId): boolean =>
  hasLandRoute(state, nationId, targetId) || !seaWarRequirement(state, nationId, targetId);

export function reportFailedLanding(ctx: TurnContext, order: Pick<MoveArmyOrder, "nationId" | "fromProvinceId" | "toProvinceId" | "regimentIds">, reason: RejectReason) {
  const { nationId, fromProvinceId, toProvinceId, regimentIds } = order;
  const event = { type: "sea-deployment-failed" as const, nationId, fromProvinceId, toProvinceId, reason };
  ctx.emit(event, end => ({ ...event, troops: waitingTroops(end, fromProvinceId, regimentIds) }));
}

/** Used both for the booking and again with resolved fleet positions before the troops leave. */
export function validateSeaDeployment(state: GameState, order: MoveArmyOrder, phase: "planning" | "dispatch" = "planning"): ValidationResult {
  const { nationId, fromProvinceId, toProvinceId } = order;
  const target = provinceById(state, toProvinceId);
  if (!target || fromProvinceId === toProvinceId || !holds(state, nationId, fromProvinceId)) return { ok: false, reason: "invalid-target" };
  if (target.ownerId !== nationId && !warActive(state, nationId, target.ownerId)) return { ok: false, reason: "not-at-war" };
  // FR-1665: every squadron of ours that holds the landing site there supports the force (rules 08 §5: their total ARMS)
  const holding = deployedFleets(state, nationId).filter(fleet => {
    const mission = phase === "planning" ? fleetMissionOf(state, fleet.id)?.mission : undefined;
    return fleet.approach!.provinceId === toProvinceId && !fleet.contested && fleet.siteSinceTurn !== undefined &&
      state.turn >= firstLandingTurn(fleet.siteSinceTurn) && (mission === undefined || mission === "station");
  });
  if (!holding.length) return { ok: false, reason: "no-landing-site" };
  const results = [...new Set(holding.map(f => f.approach!.seaId))].map(seaId =>
    supportedFrom(state, order, seaId, holding.filter(f => f.approach!.seaId === seaId).reduce((sum, f) => sum + fleetArms(f), 0)));
  return results.find(r => r.ok) ?? results[0];
}

/** The force embarks from an open port of its province on that sea, within the ships' ARMS. */
function supportedFrom(state: GameState, { nationId, fromProvinceId, toProvinceId, regimentIds }: MoveArmyOrder, seaId: string, support: number): ValidationResult {
  const outlets = portApproaches(state, nationId, fromProvinceId).filter(a => a.seaId === seaId);
  if (!outlets.length) return { ok: false, reason: "no-port-route" };
  if (!outlets.some(a => approachIsOpen(state, nationId, a))) {
    return { ok: false, reason: "port-closed" };
  }
  const booked = bookedArms(state, nationId, "sea", regimentIds, toProvinceId);
  return booked + regimentArms(state, regimentIds) <= support
    ? { ok: true } : { ok: false, reason: "insufficient-naval-support" };
}
