import type { Approach, Fleet } from "@/types/Navy";
import type { GameState } from "@/types/GameState";
import { warActive } from "../diplomacy/queries";
import { engages, repairAtBerth, seaBattle } from "../navy/battle";
import { fleetApproach, fleetFirepower, fleetMissionOf, homeApproach, joined, joinsAtSea, withFleets } from "../navy/fleets";
import { squadronSpeed, voyageRoute } from "../navy/voyages";
import { validateFleetMission } from "../orders/fleetOrders";
import { sortieOutlet, wornOnBlockade } from "../navy/ports";
import { settlesUnder } from "@/types/GameState";
import type { RejectReason, SetFleetMissionOrder } from "../orders/Order";
import type { TurnContext, TurnSystem } from "../turn/context";

function atBerth(fleet: Fleet): Fleet {
  const home = { ...fleet, location: "berth" };
  delete home.approach;
  delete home.siteSinceTurn;
  delete home.contested;
  delete home.contestedWith;
  delete home.mission;
  delete home.voyage;
  return home;
}

/** FR-781: the squadron arrives: off the coast it was bound for, with the mission it sailed for, or at the berth. */
function arrive(fleet: Fleet, to: Approach | undefined, mission: Fleet["mission"]): Fleet {
  const berth = atBerth(fleet);
  if (!to) return berth;
  const placed: Fleet = { ...berth, location: to.seaId, approach: to };
  if (mission) placed.mission = mission;
  return placed;
}

/** FR-780, FR-781: one turn of a voyage: the squadron crosses as many region boundaries as its speed, or arrives. */
function sailOn(fleet: Fleet): Fleet {
  const voyage = fleet.voyage!;
  const reached = voyage.reached + squadronSpeed(fleet);
  if (reached >= voyage.route.length - 1) return arrive(fleet, voyage.to, voyage.mission);
  return { ...fleet, voyage: { ...voyage, reached } };
}

/** FR-780: a squadron sets out from where it is (its coast, the berth or its voyage) for `to` (or home). */
function setOut(state: GameState, fleet: Fleet, to: Approach | undefined, mission?: "patrol" | "move"): Fleet {
  const route = voyageRoute(state, fleet, to) ?? [];
  const leaving: Fleet = { ...atBerth(fleet), location: (to ?? fleetApproach(state, fleet))?.seaId ?? "berth",
    voyage: { ...(to && { to }), ...(mission && { mission }), route, reached: 0 } };
  return sailOn(leaving);
}

/**
 * Where its owner's mission of this turn puts the squadron before any contact; a mission no longer valid leaves it in
 * place, with the order and the reason. Pure: the FR-646 freight forecast reads it for the viewer's own squadron.
 */
export function sailedPosition(state: GameState, fleet: Fleet): { fleet: Fleet; rejected?: { order: SetFleetMissionOrder; reason: RejectReason } } {
  const intent = fleetMissionOf(state, fleet.id);
  // FR-781: a squadron under way sails on unless a new order turns it
  const onward = fleet.voyage ? sailOn(fleet) : fleet;
  if (!intent) return { fleet: onward };
  const order: SetFleetMissionOrder = {kind:"setFleetMission",nationId:intent.nationId,fleetId:intent.fleetId,mission:intent.mission,
    ...(intent.provinceId && {provinceId:intent.provinceId})};
  const result = validateFleetMission(state, order);
  if (!result.ok) return { fleet: onward, rejected: { order, reason: result.reason } };
  if (intent.mission === "return") return { fleet: setOut(state, fleet, undefined) };
  // FR-829: a relief sortie reaches the blockaded outlet the same turn, on Patrol
  if (intent.mission === "sortie") return { fleet: arrive(fleet, sortieOutlet(state, fleet.ownerNationId, intent.provinceId!), "patrol") };
  if (intent.mission === "station") {
    const landing = { ...fleet, siteSinceTurn: state.turn };
    delete landing.mission;
    return { fleet: landing };
  }
  const mission = intent.mission === "patrol" || intent.mission === "move" ? intent.mission : undefined;
  if (fleet.approach?.provinceId !== intent.provinceId) {
    const seaId = (fleet.voyage ? fleet.voyage.to ?? homeApproach(state, fleet.ownerNationId) : fleetApproach(state, fleet))!.seaId;
    return { fleet: setOut(state, fleet, { provinceId: intent.provinceId!, seaId }, mission) };
  }
  // FR-700: a new standing mission ends a landing site; Blockade is the default, so it is stored as no mission.
  const placed: Fleet = { ...fleet };
  delete placed.siteSinceTurn;
  if (mission) placed.mission = mission;
  else delete placed.mission;
  return { fleet: placed };
}

function missionPosition(state: GameState, fleet: Fleet, ctx: TurnContext): Fleet {
  const { fleet: moved, rejected } = sailedPosition(state, fleet);
  if (rejected) ctx.emit({type:"order-rejected", nationId:rejected.order.nationId, order:rejected.order, reason:rejected.reason});
  return moved;
}

function consolidateBerths(fleets: Fleet[]): Fleet[] {
  const result: Fleet[] = [];
  for (const fleet of fleets) {
    const berth = !fleet.approach && !fleet.voyage && result.find(f => f.ownerNationId === fleet.ownerNationId && !f.approach && !f.voyage);
    if (berth) {
      const i = result.indexOf(berth);
      // FR-1194: the Admiral stays with his ships when the squadrons at the berth join
      result[i] = joined(berth, fleet);
    } else result.push(fleet);
  }
  return result;
}

/** FR-1665: squadrons of one nation that meet off one coast on one mission go on as one, before any contact. */
function consolidateAtSea(fleets: Fleet[]): Fleet[] {
  const result: Fleet[] = [];
  for (const fleet of fleets) {
    const i = result.findIndex(f => joinsAtSea(f, fleet));
    if (i >= 0) result[i] = joined(result[i], fleet);
    else result.push(fleet);
  }
  return result;
}

/**
 * FR-1196 (rules "j10"): whether two squadrons at war that met fight. Each commander engages by his aggression
 * (`engages`); neither engaging, both stay without a battle. Against one that engages, a "low" squadron slips away to its
 * berth when it is faster, else it is cornered; a "normal" one fights back (it never flees), so squadrons that are all
 * "normal", as the computer's are, fight every contact as before. "fight", "stand-off" or the squadron that withdraws.
 */
function contactOutcome(a: Fleet, b: Fleet): "fight" | "stand-off" | Fleet {
  const aEngages = engages(a, b);
  const bEngages = engages(b, a);
  if (aEngages && bEngages) return "fight";
  if (!aEngages && !bEngages) return "stand-off";
  const [refuser, engager] = aEngages ? [b, a] : [a, b];
  return refuser.aggression === "low" && squadronSpeed(refuser) > squadronSpeed(engager) ? refuser : "fight";
}

/** All squadrons sail first. The strongest resolve contact first; ties use public nation and fleet ids. */
export const interceptionsSystem: TurnSystem = (state, ctx) => {
  if (!state.fleets.length) return state;
  const sailed = state.fleets.map(f => {
    const moved = missionPosition(state, f, ctx);
    return !f.approach && !f.voyage && !moved.approach && !moved.voyage ? repairAtBerth(moved) : moved;
  });
  const positioned = settlesUnder(ctx.rulesRevision, "sqn") ? consolidateAtSea(sailed) : sailed;
  const current = new Map(positioned.map(f => [f.id, f]));
  const contacts = positioned.filter(f => f.approach).map(f => ({fleet:f, power:fleetFirepower(f)}));
  contacts.sort((a,b) => b.power - a.power || a.fleet.ownerNationId.localeCompare(b.fleet.ownerNationId) || a.fleet.id.localeCompare(b.fleet.id));
  const reports: ReturnType<typeof seaBattle>[] = [];
  // FR-1196, FR-1198: a turn replayed under an older revision fought every contact
  const aggressionRules = settlesUnder(ctx.rulesRevision, "j10");
  for (let i = 0; i < contacts.length; i++) {
    for (let j = i + 1; j < contacts.length; j++) {
      const a = current.get(contacts[i].fleet.id);
      if (!a?.approach) break;
      const b = current.get(contacts[j].fleet.id);
      if (!b?.approach || a.approach.provinceId !== b.approach.provinceId || a.approach.seaId !== b.approach.seaId ||
          !warActive(state, a.ownerNationId, b.ownerNationId)) continue;
      const outcome = aggressionRules ? contactOutcome(a, b) : "fight";
      if (outcome !== "fight") {
        const nationIds = [a.ownerNationId, b.ownerNationId].sort() as [string, string];
        if (outcome !== "stand-off") current.set(outcome.id, atBerth(outcome));
        ctx.emit({ type: "naval-battle-avoided", ...a.approach, nationIds, ...(outcome !== "stand-off" && { withdrawnId: outcome.ownerNationId }) });
        continue;
      }
      const result = seaBattle(a, b, ctx.rngFor("naval"));
      ctx.onNavalEngagement?.({ ...a.approach, nationIds: [a.ownerNationId, b.ownerNationId], rounds: result.rounds });
      reports.push(result);
      for (const fleet of [result.afterLeft, result.afterRight]) {
        if (!fleet.ships.length) current.delete(fleet.id);
        else current.set(fleet.id, result.winner && result.winner.id !== fleet.id ? atBerth(fleet) : fleet);
      }
    }
  }
  // A later engagement may sink or repel an opponent from an earlier tie.
  const ties = new Map<string, string[]>();
  for (const { afterLeft: a, afterRight: b, winner } of reports) {
    if (!winner && current.get(a.id)?.approach && current.get(b.id)?.approach) {
      ties.set(a.id, [...(ties.get(a.id) ?? []), b.id]);
      ties.set(b.id, [...(ties.get(b.id) ?? []), a.id]);
    }
  }
  for (const { afterLeft: a, afterRight: b, winner, rounds, sides } of reports) {
    const winnerContested = winner && ties.has(winner.id);
    const winnerDisplaced = winner && !current.get(winner.id)?.approach;
    const laterHolder = !winner && [a, b].find(f => current.get(f.id)?.approach && !ties.has(f.id));
    const site = a.siteSinceTurn !== undefined || b.siteSinceTurn !== undefined;
    const siteHeld = [a, b].some(f => current.get(f.id)?.siteSinceTurn !== undefined && !ties.has(f.id));
    const landing = !site ? "none" : siteHeld ? "held" : "blocked";
    if (!winner && ties.get(a.id)?.includes(b.id) && a.contestedWith?.includes(b.id) && b.contestedWith?.includes(a.id)) {
      const previouslyHadSite = state.fleets.some(f => (f.id === a.id || f.id === b.id) && f.siteSinceTurn !== undefined);
      if (previouslyHadSite === site && sides.every(side => side.ships?.every(ship => ship.hullBefore === ship.hullAfter))) continue;
    }
    ctx.emit({ type: "naval-engagement", ...a.approach!, rounds, sides,
      ...(winner && { winnerId: winner.ownerNationId }), ...(winnerContested && { winnerContested: true }),
      ...(winnerDisplaced && { winnerDisplaced: true }), ...(laterHolder && { laterHolderId: laterHolder.ownerNationId }), landing });
  }
  // FR-828 (rules "ports"): a squadron holding a Blockade wears down
  const wear = settlesUnder(ctx.rulesRevision, "ports");
  const fleets = consolidateBerths(Array.from(current.values(), f => {
    const opponents = ties.get(f.id);
    if (opponents) return { ...f, contested: true, contestedWith: opponents };
    if (!f.contested && !f.contestedWith) return wear ? wornOnBlockade(state, f) : f;
    const clear = { ...f };
    delete clear.contested;
    delete clear.contestedWith;
    return wear ? wornOnBlockade(state, clear) : clear;
  }));
  if (fleets.length === state.fleets.length && fleets.every((f,i) => f === state.fleets[i])) return state;
  return withFleets(state, fleets);
};
