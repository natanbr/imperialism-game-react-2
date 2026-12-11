// The Council of Governors (M10, FR-290 to FR-294; NR-011): when it meets, who is nominated, how each province's
// governor votes and who wins. Pure queries on a state: no random stream, no edit. `resolveTurn` holds the meeting
// (`councilMeeting`) on the state after the clock and ends the game when it has a winner (FR-295).
import { COUNCIL } from "@/definisions/council";
import type { CountryId, NationId, ProvinceId } from "@/types/Common";
import type { CouncilBallot, CouncilNominee, CouncilRelation, CouncilRow, CouncilVote } from "@/types/Council";
import type { GameState } from "@/types/GameState";
import type { Province } from "@/types/Province";
import type { GameOver, Score } from "@/types/Score";
import type { GameEvent } from "../turn/context";
import { militaryStrength, warBetween } from "../diplomacy/queries";
import { levelOfPoints, relationOf } from "../diplomacy/relations";
import { labourTotal } from "../industry/labour";
import { scoreOf } from "../score/score";
import { isGameOver, turnLimitOf } from "../turn/gameOver";
import { intentOrder } from "../turn/intents";
import { provinceOf, provincesOf, startOwnerOf } from "../world/provinces";

/** FR-296: the event of a meeting: the vote, the meeting turn and its year. */
export type CouncilMetEvent = Extract<GameEvent, { type: "council-met" }>;

/** The rows of the vote screen, in its order (rules 11 section 8.1). */
export const COUNCIL_ROWS: readonly CouncilRow[] = ["controlled", "colonies", "otherGreatPowers", "otherMinorNations"];

/** FR-290, FR-1159: the game's calendar: the original's (turn 41, every 40) in a game begun with `originalCouncil`, else turn 10, every 10. */
export const councilSchedule = (state: Pick<GameState, "originalCouncil">): { firstTurn: number; interval: number } =>
  state.originalCouncil === true ? COUNCIL.original : { firstTurn: COUNCIL.firstTurn, interval: COUNCIL.interval };

/** FR-290: the Council meets when turn `firstTurn + k x interval` resolves, up to the turn limit, on a world with provinces. */
export function isCouncilTurn(state: GameState, turn: number): boolean {
  const { firstTurn, interval } = councilSchedule(state);
  if (state.provinces.length === 0 || turn < firstTurn || turn > turnLimitOf(state)) return false;
  return (turn - firstTurn) % interval === 0;
}

/** FR-290: the next meeting turn at or after `state.turn`; undefined without provinces, after the last meeting and after game over. */
export function nextCouncilTurn(state: GameState): number | undefined {
  if (state.provinces.length === 0 || isGameOver(state)) return undefined;
  const { firstTurn, interval } = councilSchedule(state);
  const k = Math.max(0, Math.ceil((state.turn - firstTurn) / interval));
  const turn = firstTurn + k * interval;
  return turn <= turnLimitOf(state) ? turn : undefined;
}

/** FR-501: the final scheduled meeting may be earlier than the turn limit. */
export function lastCouncilTurn(state: GameState): number | undefined {
  const limit = turnLimitOf(state);
  const { firstTurn, interval } = councilSchedule(state);
  if (state.provinces.length === 0 || limit < firstTurn) return undefined;
  return firstTurn + Math.floor((limit - firstTurn) / interval) * interval;
}

export const isLastMeeting = (state: GameState, turn: number): boolean => lastCouncilTurn(state) === turn;

/** FR-294/503: a strict majority with two powers; more than two thirds with three or more. */
export function votesNeeded(totalVotes: number, greatPowerCount: number): number {
  const share = greatPowerCount < 3 ? COUNCIL.twoPowerVoteShare : COUNCIL.standardVoteShare;
  return Math.floor(totalVotes * share.numerator / share.denominator) + 1;
}

function standingWith(state: GameState, score: Score) {
  const provinces = provincesOf(state, score.nationId).length;
  const military = militaryStrength(state, score.nationId);
  // Strength is a sum of hundredths: without the margin 10 x 36.7 could floor to 366.
  const militaryPoints = Math.floor(COUNCIL.militaryWeight * military + 1e-9);
  return { score, provinces, military, standing: score.total + COUNCIL.provinceWeight * provinces + militaryPoints };
}

/** FR-1156: interior strength: installed industry capacity + labour + freight cars (rules 01 §4a; weights inferred [?]). */
export function interiorStrength(state: GameState, nationId: NationId): number {
  const nation = state.nations.find((n) => n.id === nationId);
  if (!nation) return 0;
  return scoreOf(state, nationId).capacity + labourTotal(nation.industry) + nation.transportCapacity;
}

/**
 * FR-1156: diplomatic strength: the relation level (0 to 8) with every other country it has relations with, a colony it
 * rules at the top level and a country at war with it at 0, plus `allianceLevels` for each alliance (inferred [?]).
 */
export function diplomaticStrength(state: GameState, nationId: NationId): number {
  const { allianceLevels, colonyLevel } = COUNCIL.projection;
  const others: CountryId[] = [...state.nations.map((n) => n.id), ...state.minorNations.map((m) => m.id)];
  let sum = 0;
  for (const other of others) {
    const pair = relationOf(state, nationId, other);
    if (!pair) continue;
    if (state.minorNations.some((m) => m.id === other && m.colonyOf === nationId)) sum += colonyLevel;
    else if (!pair.war) sum += levelOfPoints(pair.points);
    if (pair.alliance) sum += allianceLevels;
  }
  return sum;
}

/** FR-1156: the Council's military strength: FR-204's land strength + the firepower of its warships (size, not quality; [?]). */
export function councilMilitaryStrength(state: GameState, nationId: NationId): number {
  const navy = (state.fleets ?? []).filter((f) => f.ownerNationId === nationId).reduce((sum, f) => sum + f.ships.reduce((n, ship) => n + ship.firepower, 0), 0);
  return militaryStrength(state, nationId) + navy;
}

/**
 * FR-1157: the Council Projection of a Great Power holding a province: round(1000 x the mean of its interior, diplomatic
 * and military shares among the Great Powers holding a province); 0 for one holding none. Equal weights inferred [?].
 */
export function councilProjection(state: GameState, nationId: NationId): number {
  const holders = state.nations.map((n) => n.id).filter((id) => provincesOf(state, id).length > 0);
  if (!holders.includes(nationId)) return 0;
  const share = (strength: (s: GameState, id: NationId) => number): number => {
    const total = holders.reduce((sum, id) => sum + strength(state, id), 0);
    return total > 0 ? strength(state, nationId) / total : 0;
  };
  const mean = (share(interiorStrength) + share(diplomaticStrength) + share(councilMilitaryStrength)) / 3;
  return Math.round(COUNCIL.projection.scale * mean);
}

/**
 * FR-1158: the Council standing: in a game begun with the original Council (`originalCouncil`, FR-1159) the Council
 * Projection; in every other game FR-291 (Q54): score (FR-067) + 100 x the provinces held + floor(10 x military strength
 * (FR-174)).
 */
export function councilStanding(state: GameState, nationId: NationId): number {
  if (state.originalCouncil === true) return councilProjection(state, nationId);
  return standingWith(state, scoreOf(state, nationId)).standing;
}

/** FR-504: use the scores recorded at game end, including those from an older save; FR-1158: the projection in an original-Council game. */
export function finalStandings(state: GameState, over: GameOver) {
  const rows = over.scores.map(score => {
    const row = standingWith(state, score);
    return state.originalCouncil === true ? { ...row, standing: councilProjection(state, score.nationId) } : row;
  });
  // A points finish, including in a version-1 save, already records its ranking in scores.
  if (over.winnerId === undefined) return rows;
  return rows.sort((a, b) =>
    Number(b.score.nationId === over.winnerId) - Number(a.score.nationId === over.winnerId) || b.standing - a.standing
  );
}

/**
 * FR-291, FR-309: the Great Powers holding a province, by standing, highest first, at most two. Ties go in
 * `intentOrder(state, state.turn)` (FR-152), so the nominees never depend on the order of `state.nations`.
 */
export function councilNominees(state: GameState): NationId[] {
  return intentOrder(state, state.turn)
    .filter((id) => provincesOf(state, id).length > 0)
    .map((id) => ({ id, standing: councilStanding(state, id) }))
    .sort((a, b) => b.standing - a.standing)
    .slice(0, 2)
    .map((n) => n.id);
}

/**
 * The capital provinces of the colonised minors: they vote as Colonies for the nominee holding them (FR-292). FR-1148:
 * and every other province that began as a colonised minor's and is held by the Great Power it is a colony of (a minor of
 * the original's world has 4); on the older worlds a minor's one province is its capital's, so nothing else is added.
 */
function colonyProvinceIds(state: GameState): Set<ProvinceId> {
  const ids = new Set<ProvinceId>();
  const colonists = new Map<CountryId, NationId>();
  for (const minor of state.minorNations) {
    if (minor.colonyOf === undefined) continue;
    colonists.set(minor.id, minor.colonyOf);
    const province = provinceOf(state, minor.capitalTileId);
    if (province) ids.add(province.id);
  }
  if (colonists.size > 0) for (const p of state.provinces) if (colonists.get(startOwnerOf(p)) === p.ownerId) ids.add(p.id);
  return ids;
}

/** FR-293, FR-310: each nominee's relation points with the minor and whether they are at war (a recorded war, begun or not). */
const minorRelations = (state: GameState, minorId: CountryId, nominees: readonly NationId[]): CouncilRelation[] =>
  nominees.map((nationId) => ({
    nationId,
    points: relationOf(state, nationId, minorId)?.points ?? 0,
    atWar: warBetween(state, nationId, minorId) !== undefined,
  }));

/**
 * Nominee order already resolves exact ties by standing and intent order (FR-309).
 */
function minorChoice(relations: readonly CouncilRelation[], final: boolean): NationId | undefined {
  const eligible = relations.filter((r) => !r.atWar && (final || r.points >= COUNCIL.minRelationPoints));
  if (eligible.length === 0) return undefined;
  const best = Math.max(...eligible.map((r) => r.points));
  const top = eligible.filter((r) => r.points === best);
  return final || top.length === 1 ? top[0].nationId : undefined;
}

/** FR-292: the province's one vote, and the row it counts in; an abstention says why (FR-310). */
function ballotOf(state: GameState, province: Province, nominees: readonly NationId[], colonies: ReadonlySet<ProvinceId>, final: boolean): CouncilBallot {
  const provinceId = province.id;
  const ownerId = province.ownerId;
  if (nominees.includes(ownerId)) return { provinceId, forId: ownerId, row: colonies.has(provinceId) ? "colonies" : "controlled" };
  if (state.nations.some((n) => n.id === ownerId)) {
    // Imp1 Let's Play [01:W20]: the provinces of the other Great Powers went to the militarily strongest nominee
    const [first, second] = nominees.map((id) => militaryStrength(state, id));
    if (first === second) return { provinceId, abstention: { reason: "equal-strength", ownerId } };
    return { provinceId, forId: first > second ? nominees[0] : nominees[1], row: "otherGreatPowers" };
  }
  const minor = state.minorNations.find((m) => m.id === ownerId);
  if (!minor) return { provinceId };
  // A colony that kept its land (FR-740, FR-742: it joined or was protected) votes for its owner as Colonies (Imp1 manual
  // p35), and abstains when its owner is not a nominee; a conquered one owns no province once its capital fell (FR-224)
  if (minor.colonyOf !== undefined) {
    return nominees.includes(minor.colonyOf)
      ? { provinceId, forId: minor.colonyOf, row: "colonies" }
      : { provinceId, abstention: { reason: "colony", ownerId } };
  }
  const relations = minorRelations(state, ownerId, nominees);
  const forId = minorChoice(relations, final);
  return forId ? { provinceId, forId, row: "otherMinorNations" } : { provinceId, abstention: { reason: "relations", nominees: relations } };
}

/**
 * FR-292 to FR-294: the vote the Council would give on this state: one ballot per province in state order, the two
 * nominees' columns, the votes needed and the winner if any; undefined when fewer than two Great Powers hold a province
 * (no meeting is held). Pure: it changes nothing and draws nothing, so the screens may ask it at any time (FR-301).
 */
export function councilVote(state: GameState, meetingTurn = state.gameOver?.turn ?? nextCouncilTurn(state)): CouncilVote | undefined {
  const ids = councilNominees(state);
  if (ids.length < 2) return undefined;
  const colonies = colonyProvinceIds(state);
  const final = meetingTurn !== undefined && isLastMeeting(state, meetingTurn);
  const ballots = state.provinces.map((p) => ballotOf(state, p, ids, colonies, final));
  const totalVotes = ballots.length;
  const needed = votesNeeded(totalVotes, state.nations.length);
  const column = (nationId: NationId): CouncilNominee => {
    const count = (row: CouncilRow) => ballots.filter((b) => b.forId === nationId && b.row === row).length;
    const [controlled, colonial, otherGreatPowers, otherMinorNations] = COUNCIL_ROWS.map(count);
    return {
      nationId,
      standing: councilStanding(state, nationId),
      controlled,
      colonies: colonial,
      otherGreatPowers,
      otherMinorNations,
      total: controlled + colonial + otherGreatPowers + otherMinorNations,
    };
  };
  const nominees: [CouncilNominee, CouncilNominee] = [column(ids[0]), column(ids[1])];
  const vote = { totalVotes, needed, nominees, ballots };
  const winner = nominees.find((n) => n.total >= needed);
  if (winner) return { ...vote, winnerId: winner.nationId, decidedBy: "threshold" };
  if (!final) return vote;
  const [first, second] = nominees;
  if (first.total === second.total) return { ...vote, winnerId: first.nationId, decidedBy: "standing" };
  return { ...vote, winnerId: first.total > second.total ? first.nationId : second.nationId, decidedBy: "more-votes" };
}

/** FR-290: the vote of the meeting held when turn `turn` resolves, counted on `state` (the state after its clock); undefined when none is held. */
export const councilMeeting = (state: GameState, turn: number): CouncilVote | undefined =>
  isCouncilTurn(state, turn) ? councilVote(state, turn) : undefined;

/** FR-298: the provinces behind one number of the vote screen (a nominee's row), in state order. */
export const councilCell = (vote: Pick<CouncilVote, "ballots">, nationId: NationId, row: CouncilRow): ProvinceId[] =>
  vote.ballots.filter((b) => b.forId === nationId && b.row === row).map((b) => b.provinceId);

/** FR-298: the provinces whose governor abstained, in state order. */
export const abstainedProvinces = (vote: Pick<CouncilVote, "ballots">): ProvinceId[] =>
  vote.ballots.filter((b) => b.forId === undefined).map((b) => b.provinceId);
