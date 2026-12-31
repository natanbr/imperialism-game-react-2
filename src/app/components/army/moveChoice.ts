// FR-773 (owner 2026-12-02: "rail deployment should be baked into the regular deployment, just a different icon on the
// map: rail, walking, by sea, attack"): one way to send ticked regiments somewhere. The destination decides how they go:
// on foot into a bordering province of ours, by rail into any other of ours on the same land, by sea to the coast our
// squadron holds when no rail reaches it. An attack on a bordering foreign province still opens the Attack screen (FR-230). No React, no store;
// validateOrder stays the judge.
import { attackTargets, isGameOver, marchTargets, provinceById, reinforceable, validateOrder, type Order } from "@/engine";
import { warActive } from "@/engine/diplomacy/queries";
import { bookedArms, regimentArms } from "@/engine/army/deployment";
import { FREIGHT_CARS_PER_REGIMENT_ARMS, railMoveLimit, sameLandmass } from "@/engine/army/railDeployment";
import { deployedFleets, fleetArms, firstLandingTurn } from "@/engine/navy/fleets";
import { turnsToArrival } from "@/engine/navy/voyages";
import type { GameState } from "@/types/GameState";
import type { Province } from "@/types/Province";
import { ARMY_REASON, noneToTick, refusalSentence, type ArmyControl } from "./armyView";

/** How regiments go to a province: on foot, by rail, by sea; or an attack (the Attack screen's). */
export type MoveKind = "walk" | "rail" | "sea" | "attack";

export interface MoveChoice {
  kind: MoveKind;
  /** The order to send (an attack's opens the Attack screen instead), or the sentence that refuses it. */
  control: ArmyControl;
}

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const nameOf = (state: GameState, provinceId: string) => provinceById(state, provinceId)?.name ?? provinceId;

/** FR-1665: the coasts our squadrons hold (FR-551), where regiments may go by sea. */
export const seaCoastsOf = (state: GameState, nationId: string): string[] =>
  [...new Set(deployedFleets(state, nationId).map((f) => f.approach!.provinceId))];

/** FR-1135: the ticked regiments' force size in ARMS (Artillery 2, Regulars 1; militia 0, they never leave their province). */
export const selectedForceText = (state: GameState, regimentIds: readonly string[]): string =>
  `Selected force size: ${regimentArms(state, regimentIds)} (counted in ARMS; militia stay home)`;

/**
 * FR-1627 (owner 2026-12-27: "only when im in war show the icon"): the bordering provinces an attack can be ordered on
 * now: their country is at war with us. The engine's `attackTargets` lists every bordering country's.
 */
export const warTargets = (state: GameState, nationId: string, fromProvinceId: string): Province[] =>
  attackTargets(state, nationId, fromProvinceId).filter((p) => warActive(state, nationId, p.ownerId));

/** The kind of move to `toProvinceId`, or undefined when the regiments cannot go there in any way. */
export function moveKindTo(state: GameState, nationId: string, fromProvinceId: string, toProvinceId: string): MoveKind | undefined {
  if (toProvinceId === fromProvinceId) return undefined;
  // FR-1627: a bordering country's province is attacked or, at peace, left alone
  if (attackTargets(state, nationId, fromProvinceId).some((p) => p.id === toProvinceId)) {
    return warTargets(state, nationId, fromProvinceId).some((p) => p.id === toProvinceId) ? "attack" : undefined;
  }
  if (marchTargets(state, nationId, fromProvinceId).some((p) => p.id === toProvinceId)) return "walk";
  // FR-1192: our colonies' provinces as our own
  if (reinforceable(state, nationId, toProvinceId) && sameLandmass(state, fromProvinceId, toProvinceId)) return "rail";
  return seaCoastsOf(state, nationId).includes(toProvinceId) ? "sea" : undefined;
}

/** The refusal of a move order in the player's words (the old deployment panels' sentences, FR-705's rail limit). */
function refusal(state: GameState, order: Order & { kind: "moveArmy" }, kind: MoveKind, reason: Parameters<typeof refusalSentence>[0]): string {
  if (reason === "game-over") return refusalSentence(reason);
  const none = noneToTick(state, order.nationId, order.fromProvinceId);
  if (none) return none;
  if (order.regimentIds.length === 0) return kind === "walk" ? ARMY_REASON.tickToMarch : "Tick the regiments to deploy first.";
  if (kind === "rail" && reason === "limit-reached") {
    // FR-1135: the original's words (rules 08 §7.2), with the size of what is left this turn
    const { left } = railMoveLimit(state, order.nationId, order.regimentIds);
    return `Our internal transport network can only handle a force of size ${left} this turn (the selected troops are size ${regimentArms(state, order.regimentIds)}).`;
  }
  return refusalSentence(reason);
}

/**
 * How the selected regiments go from `fromProvinceId` to `toProvinceId`, with the order to send or why not; undefined
 * when they cannot go there at all. An attack's control is the Attack screen's (no order sent from here).
 */
export function moveChoice(state: GameState, nationId: string, fromProvinceId: string, regimentIds: readonly string[], toProvinceId: string): MoveChoice | undefined {
  const kind = moveKindTo(state, nationId, fromProvinceId, toProvinceId);
  if (!kind) return undefined;
  const via: "rail" | "sea" | undefined = kind === "rail" ? "rail" : kind === "sea" ? "sea" : undefined;
  const order: Order & { kind: "moveArmy" } = { kind: "moveArmy", nationId, fromProvinceId, regimentIds: [...regimentIds], toProvinceId, ...(via && { via }) };
  if (kind === "attack") {
    if (isGameOver(state)) return { kind, control: { order, refusal: refusalSentence("game-over") } };
    return { kind, control: regimentIds.length === 0 ? { order, refusal: ARMY_REASON.tickToAttack } : { order } };
  }
  const result = validateOrder(state, order);
  return { kind, control: result.ok ? { order } : { order, refusal: refusal(state, order, kind, result.reason) } };
}

/** "March", "Deploy by rail", "Reinforce by sea" or "Land troops", "Attack…": the Army screen's button for the kind. */
export function moveButtonText(state: GameState, nationId: string, kind: MoveKind, toProvinceId: string): string {
  if (kind === "rail") return "Deploy by rail";
  if (kind === "sea") return provinceById(state, toProvinceId)?.ownerId === nationId ? "Reinforce by sea" : "Land troops";
  return kind === "attack" ? "Attack…" : "March";
}

/** The map's line after a move ordered by a click: "2 regiments march to Testland North-East at End Turn." */
export function movedText(state: GameState, kind: MoveKind, order: Order): string {
  if (order.kind !== "moveArmy") return "";
  const n = order.regimentIds.length;
  const to = nameOf(state, order.toProvinceId);
  const verb =
    kind === "rail" ? (n === 1 ? "goes by rail" : "go by rail") :
    kind === "sea" ? (provinceById(state, order.toProvinceId)?.ownerId === order.nationId ? (n === 1 ? "sails" : "sail") : (n === 1 ? "lands" : "land")) :
    n === 1 ? "marches" : "march";
  return `${count(n, "regiment")} ${verb} ${kind === "sea" && provinceById(state, order.toProvinceId)?.ownerId !== order.nationId ? "at" : "to"} ${to} at End Turn.`;
}

/** Every destination of "March to" besides the bordering ones (FR-773): ours (and our colonies', FR-1192) by rail, then the squadrons' coasts by sea. */
export function farTargets(state: GameState, nationId: string, fromProvinceId: string): { id: string; name: string; kind: "rail" | "sea" }[] {
  const bordering = new Set(marchTargets(state, nationId, fromProvinceId).map((p) => p.id));
  // FR-1192: our provinces and our colonies', in state order
  const rail = state.provinces
    .filter((p) => reinforceable(state, nationId, p.id) && p.id !== fromProvinceId && !bordering.has(p.id) && sameLandmass(state, fromProvinceId, p.id))
    .map((p) => ({ id: p.id, name: p.name, kind: "rail" as const }));
  const sea = seaCoastsOf(state, nationId).filter((coast) => moveKindTo(state, nationId, fromProvinceId, coast) === "sea")
    .map((coast) => ({ id: coast, name: nameOf(state, coast), kind: "sea" as const }));
  return [...rail, ...sea];
}

/**
 * FR-773: the one line on transport under "March to": the rail limit (FR-1121) and what is used of it, and the squadron's
 * ARMS and landing site.
 */
export function transportText(state: GameState, nationId: string): string {
  // FR-1121: the limit and where it comes from (transport capacity / 5), then this turn's rail moves
  const { capacity, limit, booked } = railMoveLimit(state, nationId);
  const rail = `Rail: up to ${limit} (transport capacity ${capacity} / ${FREIGHT_CARS_PER_REGIMENT_ARMS}), ${booked} used this turn.`;
  const deployed = deployedFleets(state, nationId);
  const underway = state.fleets.find((f) => f.ownerNationId === nationId && f.voyage && f.ships.length > 0);
  if (underway && deployed.length === 0) {
    // FR-785: the squadron is at sea; it can carry troops once it holds a coast and a landing site
    const n = turnsToArrival(underway);
    const bound = underway.voyage?.to ? nameOf(state, underway.voyage.to.provinceId) : "the home berth";
    return `${rail} Sea: the squadron is at sea, bound for ${bound}, arriving in ${n} ${n === 1 ? "turn" : "turns"}.`;
  }
  if (deployed.length === 0) return `${rail} Sea: select a squadron on the map and click the sea beside a coast.`;
  // FR-1665: each coast a squadron of ours holds
  const coasts = deployed.map((fleet) => {
    const coast = nameOf(state, fleet.approach!.provinceId);
    const site = fleet.siteSinceTurn === undefined ? "set a landing site from the squadron on the map first" : fleet.contested
      ? "the landing site is contested" : `usable from turn ${firstLandingTurn(fleet.siteSinceTurn)}`;
    return `${bookedArms(state, nationId, "sea", [], fleet.approach!.provinceId)} of ${fleetArms(fleet)} ARMS to ${coast}, ${site}`;
  });
  return `${rail} Sea: ${coasts.join("; ")}.`;
}
