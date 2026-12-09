// How a scripted Great Power answers alliance and peace, and when it is losing a war (FR-174; no Imp1 rule is
// visible, rules 07 section 7.2, gaps E2; remake rule Q29). Pure reads of the state. M13 (FR-489, card Q115 (a);
// rules 10 sections 1 and 4: the AI makes peace once it got what it wanted): its own war on a Great Power is for one
// province.
import type { CountryId, NationId, ProvinceId } from "@/types/Common";
import type { War } from "@/types/Diplomacy";
import type { GameState } from "@/types/GameState";
import { computerSettings } from "../ai/computerSettings";
import { coalitionStrength } from "../ai/scriptedAlliances";
import { pairKey, relationLevel, relationOf } from "./relations";
import { militaryStrength, warBetween } from "./queries";
import { provinceById } from "../world/provinces";

/** `byId` took at least one of `ofId`'s provinces in this war. */
const tookProvince = (war: War, byId: CountryId, ofId: CountryId): boolean =>
  (war.captures ?? []).some((c) => c.toId === byId && c.fromId === ofId);

/** FR-488, FR-489: the nation declared its war with this Great Power (a war of limited aims, card Q115 (a)). */
export function warOfChoice(state: GameState, nationId: CountryId, enemyId: CountryId): boolean {
  const war = warBetween(state, nationId, enemyId);
  return war !== undefined && war.aggressors.includes(nationId) && state.nations.some((n) => n.id === enemyId);
}

/**
 * FR-489: in its war of choice on a Great Power the nation holds a province it took from that country in this war: it
 * got what it wanted, so it attacks no further province of that country, offers peace and accepts it.
 */
export const warAimHeld = (state: GameState, nationId: CountryId, enemyId: CountryId): boolean => warAimHeldSince(state, nationId, enemyId) !== undefined;

/** FR-489: the first enemy province taken in this war, excluding the recovery of land the nation held before the war. */
export function warAimProvince(war: War, nationId: CountryId): ProvinceId | undefined {
  const lost = new Set<ProvinceId>();
  for (const capture of war.captures ?? []) {
    if (capture.fromId === nationId) lost.add(capture.provinceId);
    else if (capture.toId === nationId && !lost.has(capture.provinceId)) return capture.provinceId;
  }
  return undefined;
}

/** FR-489: the turn the nation most recently took its war aim, if it still holds it. */
export function warAimHeldSince(state: GameState, nationId: CountryId, enemyId: CountryId): number | undefined {
  if (!warOfChoice(state, nationId, enemyId)) return undefined;
  const war = warBetween(state, nationId, enemyId)!;
  const aim = warAimProvince(war, nationId);
  if (aim === undefined || provinceById(state, aim)?.ownerId !== nationId) return undefined;
  return war.captures?.findLast((c) => c.provinceId === aim && c.toId === nationId)?.turn;
}

/**
 * The nation is losing its war with the enemy (FR-174 (a) or (b)): the enemy took at least one of its
 * provinces in this war, or its strength (`militaryStrength`, FR-204) is below the enemy's. False at peace. With the
 * equal start armies (FR-203) and no conquest (M9) it holds only once one side has recruited more.
 */
export function losingWar(state: GameState, nationId: CountryId, enemyId: CountryId): boolean {
  const war = warBetween(state, nationId, enemyId);
  if (!war) return false;
  return tookProvince(war, enemyId, nationId) || militaryStrength(state, nationId) < militaryStrength(state, enemyId);
}

/**
 * FR-408 (card Q92): the enemy took one of the nation's provinces or won a battle against it in this war (`War.battles`).
 * What makes the scripted Great Power propose peace; its answers still read `losingWar` (FR-174). False at peace.
 */
export function beatenInWar(state: GameState, nationId: CountryId, enemyId: CountryId): boolean {
  const war = warBetween(state, nationId, enemyId);
  if (!war) return false;
  return tookProvince(war, enemyId, nationId) || (war.battles ?? []).some((b) => b.winnerId === enemyId && b.loserId === nationId);
}

/**
 * It accepts an alliance at the level's `diplomacy.allianceLevel` (Normal 6, grey; FR-920) or higher with the proposer,
 * and never while at war with it.
 */
export function acceptsAlliance(state: GameState, answererId: NationId, proposerId: NationId): boolean {
  if (warBetween(state, answererId, proposerId)) return false;
  return (relationLevel(state, answererId, proposerId) ?? 0) >= computerSettings(state, answererId).diplomacy.allianceLevel;
}

/**
 * It accepts peace, resolved on `turn`, when (a) the proposer took one of its provinces in this war, or
 * (b) its strength is below the proposer's, or (c) the war began 6 or more turns ago and no province
 * changed hands between the two in the last 3 turns (a capture recorded on turn t holds (c) back in the
 * diplomacy phases of turns t + 1 to t + 3). Example: war since turn 5, refused on turn 10, accepted on 11.
 * FR-489: also when it holds what it went to war for (`warAimHeld`). The 6 and the 3 are Normal's; each level has its
 * own (`diplomacy.peaceAfterTurns`, `diplomacy.quietTurns`, FR-920).
 */
export function acceptsPeace(state: GameState, answererId: NationId, proposerId: CountryId, turn: number): boolean {
  const war = warBetween(state, answererId, proposerId);
  if (!war) return false;
  if (losingWar(state, answererId, proposerId) || warAimHeld(state, answererId, proposerId)) return true;
  const between = (war.captures ?? []).filter((c) => pairKey(c.fromId, c.toId) === pairKey(answererId, proposerId));
  const { quietTurns, peaceAfterTurns } = computerSettings(state, answererId).diplomacy;
  const recent = between.some((c) => c.turn >= turn - quietTurns);
  return turn - war.since >= peaceAfterTurns && !recent;
}

/**
 * FR-742: whether a scripted Great Power takes an invaded pact partner under its protection (declaring war on the aggressor).
 * No Imp1 rule is visible (rules 10 has no observation of AI intervention). Before D3 it always declined (BACKLOG T-008).
 * FR-1027 (D3): in a game begun with D3's answers (`computerDiplomacy`, FR-1028; read while the turn resolves, so an older
 * save resolves its turns as before, FR-1030) it accepts on a level whose `overtures.interveneStrength` is finite, at war
 * with no country, not allied with the aggressor, and with its strength (FR-204) at least that many times the
 * aggressor's coalition's (`coalitionStrength`: its allies would be owed its defence, FR-743; Normal and Hard 1: as
 * strong). The diplomacy phase lets it accept no second intervention, nor one while it owes a war, in one phase.
 */
export function acceptsIntervention(state: GameState, nationId: NationId, _minorId: CountryId, aggressorId: NationId): boolean {
  if (state.computerDiplomacy !== true) return false;
  const { interveneStrength } = computerSettings(state, nationId).overtures;
  if (!Number.isFinite(interveneStrength)) return false;
  if (relationOf(state, nationId, aggressorId)?.alliance) return false;
  const countries = [...state.nations.map((n) => n.id), ...state.minorNations.map((m) => m.id)];
  if (countries.some((id) => id !== nationId && warBetween(state, nationId, id) !== undefined)) return false;
  return militaryStrength(state, nationId) >= interveneStrength * coalitionStrength(state, aggressorId);
}
