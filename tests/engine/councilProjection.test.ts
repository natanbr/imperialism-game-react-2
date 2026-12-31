// J5 (FR-1156 to FR-1159, FR-1162; OC-06, OC-30, OC-47): the Council as the original: the three strengths, the Council
// Projection, and the original calendar and nominees behind the `originalCouncil` marker. Hand-built
// continent states on the world market (no trade moves a relation).
import { describe, expect, it } from 'vitest';
import { COUNCIL } from '@/definisions/council';
import { SCORE_WEIGHTS } from '@/definisions/scoreWeights';
import {
  councilMilitaryStrength,
  councilNominees,
  councilProjection,
  councilSchedule,
  councilStanding,
  councilVote,
  diplomaticStrength,
  finalStandings,
  interiorStrength,
  isCouncilTurn,
  lastCouncilTurn,
  nextCouncilTurn,
} from '@/engine/council/council';
import { militaryStrength } from '@/engine/diplomacy/queries';
import { labourTotal } from '@/engine/industry/labour';
import { newGame } from '@/engine/newGame';
import { scoreOf } from '@/engine/score/score';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { turnLimitOf } from '@/engine/turn/gameOver';
import { transferProvince } from '@/engine/world/provinces';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { RULES_REVISIONS, settlementRevision, type GameState } from '@/types/GameState';
import { ShipType, type Fleet } from '@/types/Navy';
import { deepFreeze, N1, N2, nationOf, setPair, setTreasury } from './fixtures';
import { ARVELIA, continent, N3, NE2 } from './armyFixtures';

const SUNDMARK = 'minor-2';

/** A third Great Power ("nation-3", a copy of Valdoria without an army or relations) holding Valdoria North-East. */
function threePowers(s: GameState = continent('world')): GameState {
  const valdoria = s.nations.find(n => n.id === N2)!;
  return transferProvince({ ...s, nations: [...s.nations, { ...valdoria, id: N3, name: 'Carthia', colorSlot: 3 }] }, NE2, N3);
}

const frigate = (id: string) => ({ id, type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 });
const fleetOf = (ownerNationId: string, ships: number): Fleet => ({
  id: `fleet-${ownerNationId}`, name: 'Squadron', ownerNationId, location: 'berth', aggression: 'normal',
  ships: Array.from({ length: ships }, (_, i) => frigate(`ship-${ownerNationId}-${i}`)),
});
const withNation = (s: GameState, id: string, patch: Partial<GameState['nations'][number]>): GameState =>
  ({ ...s, nations: s.nations.map(n => (n.id === id ? { ...n, ...patch } : n)) });

describe('FR-1156 the three strengths', () => {
  it('FR-1156 interior strength = industry capacity + labour + freight cars', () => {
    const s = continent('world');
    const n = nationOf(s, N1);
    expect(interiorStrength(s, N1)).toBe(scoreOf(s, N1).capacity + labourTotal(n.industry) + n.transportCapacity);
    const more = withNation(s, N1, { transportCapacity: n.transportCapacity + 5 });
    expect(interiorStrength(more, N1)).toBe(interiorStrength(s, N1) + 5);
  });

  it('FR-1156 diplomatic strength = the relation levels with every other country (a ruled colony 8, a war 0) + 4 an alliance', () => {
    const s = continent('world');
    // Valdoria at 40 (level 4) and four minors at 30 (level 3)
    expect(diplomaticStrength(s, N1)).toBe(4 + 4 * 3);
    expect(diplomaticStrength(setPair(s, N1, N2, { alliance: true }), N1)).toBe(16 + 4);
    expect(diplomaticStrength(setPair(s, N1, ARVELIA, { war: { aggressors: [N1], since: 1 } }), N1)).toBe(16 - 3);
    const colony = { ...s, minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
    expect(diplomaticStrength(colony, N1)).toBe(16 - 3 + 8);
    expect(diplomaticStrength(setPair(s, N1, SUNDMARK, { points: 85 }), N1)).toBe(16 - 3 + 8);
  });

  it('FR-1156 the Council\'s military strength = the land strength + its warships\' firepower', () => {
    const s = continent('world');
    expect(councilMilitaryStrength(s, N1)).toBe(militaryStrength(s, N1));
    const navy = { ...s, fleets: [fleetOf(N1, 2)] };
    expect(councilMilitaryStrength(navy, N1)).toBeCloseTo(militaryStrength(s, N1) + 6, 10);
    expect(councilMilitaryStrength(navy, N2)).toBe(militaryStrength(s, N2));
  });
});

describe('FR-1157 the Council Projection', () => {
  it('FR-1157 a new continent game: two equal Great Powers at 500 each', () => {
    const s = continent('world');
    expect([councilProjection(s, N1), councilProjection(s, N2)]).toEqual([500, 500]);
  });

  it('FR-1157 round(1000 x the mean of the three shares among the Great Powers holding a province); none held is 0', () => {
    const s = withNation({ ...continent('world'), fleets: [fleetOf(N1, 4)] }, N1, { transportCapacity: nationOf(continent('world'), N1).transportCapacity + 20 });
    const share = (f: (t: GameState, id: string) => number) => f(s, N1) / (f(s, N1) + f(s, N2));
    const expected = Math.round(1000 * (share(interiorStrength) + share(diplomaticStrength) + share(councilMilitaryStrength)) / 3);
    expect(councilProjection(s, N1)).toBe(expected);
    expect(councilProjection(s, N1) + councilProjection(s, N2)).toBeGreaterThanOrEqual(999);
    expect(councilProjection(s, N1)).toBeGreaterThan(500);
    // Carthia holds Valdoria North-East; take it away and it has no projection
    const t = threePowers();
    expect(councilProjection(t, N3)).toBeGreaterThan(0);
    expect(councilProjection(transferProvince(t, NE2, N2), N3)).toBe(0);
  });

  it('FR-1157 a strength nobody has gives every share 0, and the query is pure', () => {
    const s = deepFreeze({ ...continent('world'), armies: [] });
    expect(councilMilitaryStrength(s, N1)).toBe(0);
    // Interior and diplomatic equal, military none: (1/2 + 1/2 + 0) / 3
    expect(councilProjection(s, N1)).toBe(333);
    expect(councilProjection(s, N1)).toBe(councilProjection(s, N2));
  });
});

describe('FR-1158 the nominees by the projection in an original-Council game', () => {
  const original = (s: GameState): GameState => ({ ...s, originalCouncil: true });

  it('FR-1158 with the marker the standing is the projection; without it FR-291\'s score + 100 x provinces + 10 x strength', () => {
    const s = continent('world');
    expect(councilStanding(s, N1)).toBe(1000);
    expect(councilStanding(original(s), N1)).toBe(500);
    expect(councilStanding(original(s), N1)).toBe(councilProjection(s, N1));
  });

  it('FR-1158 cash no longer nominates: a rich Carthia is a nominee in a game without the marker, not in one with it', () => {
    const rich = setTreasury(threePowers(), N3, 200_000);
    expect(councilNominees(rich)[0]).toBe(N3);
    expect(councilNominees(original(rich))).not.toContain(N3);
    expect(councilVote(original(rich))!.nominees.map(n => [n.nationId, n.standing]))
      .toEqual(councilNominees(original(rich)).map(id => [id, councilProjection(rich, id)]));
  });

  it('FR-1158 a meeting of a marked game nominates by the projection (turn 41)', () => {
    const rich = { ...setTreasury(threePowers(), N3, 200_000 + SCORE_WEIGHTS.dollarsPerPoint), originalCouncil: true as const, turnLimit: 80, turn: 41, year: 1825 };
    const met = resolveTurn(rich, {}, rich.seed).events.find(e => e.type === 'council-met') as { nominees: { nationId: string }[] } | undefined;
    expect(met!.nominees.map(n => n.nationId)).not.toContain(N3);
  });

  it('FR-1158 the final standings use the projection only with the marker', () => {
    const s = { ...continent('world'), turn: 41 };
    const over = { turn: 40, year: 1824, scores: [N1, N2].map(id => scoreOf(s, id)) };
    expect(finalStandings(s, over).map(r => r.standing)).toEqual([1000, 1000]);
    expect(finalStandings(original(s), over).map(r => r.standing)).toEqual([500, 500]);
  });
});

describe('FR-1159 the original Council calendar, a game marker', () => {
  it('FR-1159 COUNCIL holds both calendars; a game without the marker keeps turn 10 and every 10', () => {
    expect(COUNCIL.original).toEqual({ firstTurn: 41, interval: 40 });
    const s = continent('world');
    expect(s.originalCouncil).toBeUndefined();
    expect(councilSchedule(s)).toEqual({ firstTurn: 10, interval: 10 });
  });

  it('FR-1159 New game with originalCouncil marks the game; its meetings are turn 41 (Spring 1825), then every 40 turns', () => {
    const s = newGame({ seed: 1, world: 'continent', originalCouncil: true, turnLimit: 130 });
    expect(s.originalCouncil).toBe(true);
    expect(councilSchedule(s)).toEqual({ firstTurn: 41, interval: 40 });
    const meetings = Array.from({ length: 130 }, (_, i) => i + 1).filter(t => isCouncilTurn(s, t));
    expect(meetings).toEqual([41, 81, 121]);
    expect(nextCouncilTurn(s)).toBe(41);
    expect(nextCouncilTurn({ ...s, turn: 42 })).toBe(81);
    expect(lastCouncilTurn(s)).toBe(121);
  });

  // T5 (FR-1291): a marked game lasts 41 turns unless told otherwise, so the 40-turn game is asked for
  it('FR-1159 FR-1291 a 40-turn game under the marker holds no meeting; the marker alone gives 41 turns, its meeting the last', () => {
    expect(turnLimitOf(newGame({ seed: 1, world: 'continent', originalCouncil: true }))).toBe(41);
    expect(lastCouncilTurn(newGame({ seed: 1, world: 'continent', originalCouncil: true }))).toBe(41);
    const s = newGame({ seed: 1, world: 'continent', originalCouncil: true, turnLimit: 40 });
    expect([nextCouncilTurn(s), lastCouncilTurn(s)]).toEqual([undefined, undefined]);
    expect(Array.from({ length: 40 }, (_, i) => i + 1).some(t => isCouncilTurn(s, t))).toBe(false);
  });

  it('FR-1159 resolving turn 41 of a marked game holds the meeting; turn 10 holds none', () => {
    const s = newGame({ seed: 1, world: 'continent', market: 'world', originalCouncil: true, turnLimit: 80 });
    const met = (turn: number) => resolveTurn({ ...s, turn, year: 1815 + Math.floor((turn - 1) / 4) }, {}, s.seed).events.some(e => e.type === 'council-met');
    expect(met(10)).toBe(false);
    expect(met(41)).toBe(true);
  });
});

describe('FR-1159 the marker is kept by saves and replays', () => {
  const marked = () => createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5, originalCouncil: true, turnLimit: 130 }) });
  const readBack = (marker: unknown) => {
    const save = saveOf(marked().getState());
    const slot = readSave({ getItem: () => serializeSave({ ...save, game: { ...save.game, originalCouncil: marker } as typeof save.game }) });
    if (slot.kind !== 'usable') throw new Error('the save must load');
    return slot.save.game;
  };

  it('FR-1159 a marked game saved and read back keeps the marker and its schedule; only true is kept', () => {
    const store = marked();
    store.getState().advanceTurn();
    const loaded = readSave({ getItem: () => serializeSave(saveOf(store.getState())) });
    if (loaded.kind !== 'usable') throw new Error('the save must load');
    expect(loaded.save.game.originalCouncil).toBe(true);
    expect(councilSchedule(loaded.save.game)).toEqual({ firstTurn: 41, interval: 40 });
    expect(nextCouncilTurn(loaded.save.game)).toBe(41);
    for (const odd of [false, 'yes', 1]) expect(readBack(odd).originalCouncil, String(odd)).toBeUndefined();
    expect(councilSchedule(readBack(false))).toEqual({ firstTurn: 10, interval: 10 });
  });

  it('FR-1159 a marked game replays marked, and an unmarked one replays unmarked', () => {
    const store = marked();
    store.getState().advanceTurn();
    store.getState().advanceTurn();
    const replayed = replaySession(store.getState());
    expect(replayed.originalCouncil).toBe(true);
    expect(replayed).toEqual(store.getState().game);
    expect(councilSchedule(replayed)).toEqual({ firstTurn: 41, interval: 40 });
    const plain = createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5 }) });
    plain.getState().advanceTurn();
    expect(replaySession(plain.getState()).originalCouncil).toBeUndefined();
  });
});

describe('FR-1162 the rules revision "j11"', () => {
  it('FR-1162 "j11" is appended last; a province map settles under it', () => {
    expect(RULES_REVISIONS.slice(-8)).toEqual(['j9', 'j11', 'j10', 'j4', 'j18', 'j21', 'j25', 'sqn']); // FR-1198: "j10" after it; FR-1231: "j4" after that; FR-1245: "j18"; FR-1266: "j21"; FR-1273: "j25" last
    const s = continent('world');
    expect(settlementRevision(s)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(resolveTurn(s, {}, s.seed).state.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
  });
});
