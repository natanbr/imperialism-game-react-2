// D3 (FR-1024 to FR-1026; BACKLOG T-008, T-014): the scripted Great Power's own overtures beyond peace. It offers an
// alliance when it feels threatened (rules 07 section 7.2, rules 10 section 1: "AI proposes alliances when threatened;
// it wants alliances with the militarily balanced"), and asks a minor at dark green where it holds an embassy to join
// its empire (FR-740; rules 10 section 5: embassy, then pact, then join). Pure reads of the state; every overture is an
// Order the scripted player proposes (scriptedPlayer.ts), validated like a person's. The knobs are the level's
// `overtures` row (computerSettings.ts); the computer before tuning has them off.
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { Order } from "../orders/Order";
import { EMPIRE_MIN_POINTS } from "@/definisions/diplomacyRules";
import { militaryStrength, proposalsOf, warBetween } from "../diplomacy/queries";
import { isFallen } from "../army/conquest";
import { adjacentProvinces, provincesOf } from "../world/provinces";
import { relationLevel, relationOf } from "../diplomacy/relations";
import { computerSettings } from "./computerSettings";

const compareIds = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The Great Powers allied with the nation, in id order. */
const alliesOf = (state: GameState, nationId: NationId): NationId[] =>
  state.nations.map((n) => n.id).filter((id) => id !== nationId && relationOf(state, nationId, id)?.alliance === true).sort(compareIds);

/** FR-1024: one of the country's provinces lies next to one of the nation's (rules 07 section 7.2: a rival on its border). */
export const bordersOn = (state: GameState, countryId: NationId, nationId: NationId): boolean =>
  provincesOf(state, countryId).some((p) => adjacentProvinces(state, p.id).some((q) => q.ownerId === nationId));

/** FR-1024: the nation's strength (FR-204) with its allies'. */
export const coalitionStrength = (state: GameState, nationId: NationId): number =>
  [nationId, ...alliesOf(state, nationId)].reduce((sum, id) => sum + militaryStrength(state, id), 0);

/**
 * FR-1024: the Great Power (lowest id first) that threatens both `a` and `b`: neither of them, not fallen (FR-223), allied
 * with neither, and at war with one of them, or on the border of one of them (`bordersOn`: a province of its next to one of theirs) with a
 * coalition stronger than each of theirs. Symmetric in `a` and `b`, so two computers that read it plan the same offer to each other.
 */
export function commonThreat(state: GameState, a: NationId, b: NationId): NationId | undefined {
  if (state.provinces.length === 0) return undefined;
  for (const r of state.nations.map((n) => n.id).sort(compareIds)) {
    if (r === a || r === b || isFallen(state, r)) continue;
    if (relationOf(state, r, a)?.alliance || relationOf(state, r, b)?.alliance) continue;
    if (warBetween(state, r, a) || warBetween(state, r, b)) return r;
    if (!bordersOn(state, r, a) && !bordersOn(state, r, b)) continue;
    const strength = coalitionStrength(state, r);
    if (strength > coalitionStrength(state, a) && strength > coalitionStrength(state, b)) return r;
  }
  return undefined;
}

/** The war declarations the nation has ordered this turn (an alliance with that country would fail, FR-166). */
const declaringOn = (state: GameState, nationId: NationId, targetId: NationId): boolean =>
  state.intents.some((i) => i.kind === "war" && i.nationId === nationId && i.targetId === targetId);

/** An alliance proposed by or to the Great Power still awaits its answer (FR-166: a person answers next turn). */
const allianceAsked = (state: GameState, nationId: NationId): boolean =>
  proposalsOf(state).some((p) => p.kind === "alliance" && (p.fromId === nationId || p.toId === nationId));

/**
 * FR-1024: the Great Powers, in id order, the nation could ally with against a common threat: not itself, not fallen
 * (FR-223), with no ally and no alliance proposal awaiting an answer, not at war with it, not one it declares war on this
 * turn, at its level's `overtures.threatAllianceLevel` (`personAllianceLevel` for a person's, FR-1094) or higher with it, sharing a `commonThreat` with it; a scripted one
 * only when its own row would offer at that level too. Empty while the nation has an ally or its own alliance proposal
 * awaits a person's answer (one alliance each: the person may still accept it), when it has fallen, or on a level without
 * the knob.
 */
function partners(state: GameState, nationId: NationId, toPerson = false): GameState["nations"] {
  const row = computerSettings(state, nationId).overtures;
  // FR-1094: a person is asked at the level's `personAllianceLevel`, a computer at its `threatAllianceLevel`
  const level = toPerson ? row.personAllianceLevel : row.threatAllianceLevel;
  if (!Number.isFinite(level) || alliesOf(state, nationId).length > 0 || isFallen(state, nationId)) return [];
  if (proposalsOf(state).some((p) => p.kind === "alliance" && p.fromId === nationId)) return [];
  return [...state.nations].sort((x, y) => compareIds(x.id, y.id)).filter((other) => {
    if (other.id === nationId || isFallen(state, other.id) || allianceAsked(state, other.id)) return false;
    if ((other.controller !== "scripted") !== toPerson) return false;
    const pair = relationOf(state, nationId, other.id);
    if (!pair || pair.war || declaringOn(state, nationId, other.id) || alliesOf(state, other.id).length > 0) return false;
    const levelWith = relationLevel(state, nationId, other.id) ?? 0;
    if (levelWith < level || commonThreat(state, nationId, other.id) === undefined) return false;
    return toPerson || computerSettings(state, other.id).overtures.threatAllianceLevel <= levelWith;
  });
}

/** The first scripted Great Power of the nation's `partners`. */
const firstScripted = (state: GameState, nationId: NationId): NationId | undefined =>
  partners(state, nationId)[0]?.id;

/**
 * FR-1025: whether this turn is the nation's turn to ask a person. Every `diplomacy.offerAgainTurns` turns (at least one
 * turn for each Great Power), each computer on its own turn by its place among the nations, so a person is not asked
 * every turn and gets at most one alliance proposal a turn from the computers of one level.
 */
function personTurn(state: GameState, nationId: NationId): boolean {
  const period = Math.max(computerSettings(state, nationId).diplomacy.offerAgainTurns, state.nations.length);
  const place = state.nations.findIndex((n) => n.id === nationId);
  return (state.turn + place) % period === 0;
}

/**
 * FR-1024, FR-1025: this turn's alliance offer, if any. To its first scripted partner (`partners`) when that power's first
 * scripted partner is the nation too: both offers meet and agree in one End Turn (FR-166). Each computer plans on its
 * own view, so an offer between two computers can still be refused (one of them is pulled into a war or loses a partner
 * during the turn); the answer is `acceptsAlliance`'s at resolution. Else to the first partner a person plays, as a
 * proposal (FR-166), only on the nation's `personTurn`. One alliance each: measured with 7 powers, alliances with several
 * partners turned one war into a war of all (docs/journal/task-D3.md).
 */
export function allianceOffer(state: GameState, nationId: NationId): Order | undefined {
  const offer = (targetId: NationId): Order => ({ kind: "proposeOverture", nationId, overture: "alliance", targetId });
  const scripted = firstScripted(state, nationId);
  if (scripted !== undefined && firstScripted(state, scripted) === nationId) return offer(scripted);
  if (!personTurn(state, nationId)) return undefined;
  const person = partners(state, nationId, true)[0];
  return person ? offer(person.id) : undefined;
}

/**
 * FR-1026: on a level with `overtures.joinEmpire`, Join the Empire (FR-740) asked of every free minor, in id order,
 * where the nation holds an embassy at dark green (80 points or more) and is not at war with it.
 */
export function joinEmpireOrders(state: GameState, nationId: NationId): Order[] {
  if (!computerSettings(state, nationId).overtures.joinEmpire) return [];
  return state.minorNations
    .filter((m) => m.colonyOf === undefined)
    .filter((m) => {
      const pair = relationOf(state, nationId, m.id);
      return pair !== undefined && !pair.war && pair.embassies.includes(nationId) && pair.points >= EMPIRE_MIN_POINTS;
    })
    .map((m) => m.id)
    .sort(compareIds)
    .map((targetId): Order => ({ kind: "proposeOverture", nationId, overture: "empire", targetId }));
}

/** FR-1024 to FR-1026: the scripted player's overtures, each kept only if valid in sequence (`propose`). */
export function planOvertures(view: () => GameState, nationId: NationId, propose: (order: Order) => boolean): void {
  for (const order of joinEmpireOrders(view(), nationId)) propose(order);
  const offer = allianceOffer(view(), nationId);
  if (offer) propose(offer);
}
