// FR-800 to FR-805: a game set up with 3 or 4 Great Powers (the Random map only). The stock game keeps 2, so every
// protected result is unchanged; the extra powers are computer players founded after the stock two.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { computerOrders } from '@/engine/ai/players';
import { pairKey } from '@/engine/diplomacy/relations';
import { councilVote, votesNeeded } from '@/engine/council/council';
import { armiesOf } from '@/engine/army/armies';
import { militaryStrength } from '@/engine/diplomacy/queries';
import { scoreTable } from '@/engine/score/score';
import { normalizeGreatPowers } from '@/types/World';
import type { GameState } from '@/types/GameState';
import { runGame } from './sim/harness';
import { N1, N2, setPair } from './fixtures';

const N3 = 'nation-3';
const N4 = 'nation-4';
const random = (greatPowers: 2 | 3 | 4, seed = 2813929771) => newGame({ seed, world: 'random', greatPowers });
const pair = (s: GameState, a: string, b: string) => s.diplomacy[pairKey(a, b)];

describe('FR-800 the number of Great Powers is a new-game option', () => {
  it('FR-800 2 by default; 3 and 4 add Corvenia and Estmoor, computer players, after the stock two', () => {
    expect(newGame({ seed: 5, world: 'random' }).nations.map(n => n.id)).toEqual([N1, N2]);
    for (const count of [3, 4] as const) {
      const g = random(count);
      expect(g.nations.map(n => [n.id, n.name, n.controller, n.colorSlot])).toEqual([
        [N1, 'Testland', 'human', 1], [N2, 'Valdoria', 'scripted', 2], [N3, 'Corvenia', 'scripted', 3], [N4, 'Estmoor', 'scripted', 4],
      ].slice(0, count));
      // the same start kit for every power
      const [first, ...rest] = g.nations.map(({ treasury, warehouse, industry, transportCapacity, technologies }) =>
        ({ treasury, warehouse, industry, transportCapacity, technologies }));
      for (const other of rest) expect(other).toEqual(first);
    }
  });

  it('FR-800 FR-840 anything but 2 to 7 is the stock 2 (old saves, stray values)', () => {
    expect([2, 3, 4, 8, 1, '3', undefined, null].map(normalizeGreatPowers)).toEqual([2, 3, 4, 2, 2, 2, 2, 2]);
    expect(newGame({ seed: 9, world: 'random', greatPowers: 2 })).toEqual(newGame({ seed: 9, world: 'random' }));
  });

  it('FR-800 FR-151 every Great Power pair starts at 40 with consulates and embassies; every power and minor pair at 30', () => {
    const g = random(4);
    const ids = g.nations.map(n => n.id);
    const powerPairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => pair(g, a, b)));
    expect(powerPairs).toHaveLength(6);
    for (const p of powerPairs) expect(p).toMatchObject({ points: 40 });
    for (const [i, a] of ids.entries()) for (const b of ids.slice(i + 1)) {
      expect([...pair(g, a, b).consulates].sort()).toEqual([a, b].sort());
      expect([...pair(g, a, b).embassies].sort()).toEqual([a, b].sort());
    }
    for (const id of ids) for (const m of g.minorNations) expect(pair(g, id, m.id)).toMatchObject({ points: 30, consulates: [], embassies: [] });
    expect(Object.keys(g.diplomacy)).toHaveLength(6 + 4 * 4);
  });

  it('FR-800 the Demo kit stays the human\'s alone', () => {
    const g = newGame({ seed: 3, world: 'random', greatPowers: 3, difficulty: 'demo' });
    const plain = random(3, 3);
    expect(g.nations.find(n => n.id === N1)!.treasury).toBeGreaterThan(plain.nations.find(n => n.id === N1)!.treasury);
    for (const id of [N2, N3]) expect(g.nations.find(n => n.id === id)!.treasury).toBe(plain.nations.find(n => n.id === id)!.treasury);
  });
});

describe('FR-801 only the Random map holds more than two', () => {
  it.each(['continent', 'two-islands'] as const)('FR-801 3 or 4 Great Powers on %s is an error naming the Random map', world => {
    for (const greatPowers of [3, 4] as const) expect(() => newGame({ seed: 1, world, greatPowers })).toThrow(/random map; "/);
    expect(newGame({ seed: 1, world, greatPowers: 2 })).toEqual(newGame({ seed: 1, world }));
  });
});

describe('FR-803 a game with 3 or 4 Great Powers plays', () => {
  it.each([
    [3, 'standard', 'scripted', 1], [3, 'large', 'diplomat', 2], [4, 'standard', 'diplomat', 1], [4, 'large', 'scripted', 1],
    [3, 'standard', 'idle', 2], [4, 'large', 'idle', 1],
  ] as const)('FR-803 %i powers, %s, the %s human, seed %i: every turn keeps the invariants and no computer Order is refused', (greatPowers, randomMapSize, human, seed) => {
    const g = runGame({ seed, world: 'random', randomMapSize, greatPowers, human });
    // to its end: the turn limit or a Council election
    expect(g.final.gameOver).toBeDefined();
    expect(g.turns.flatMap(t => t.invariantViolations.map(v => `turn ${t.turn}: ${v}`))).toEqual([]);
    expect(g.turns.flatMap(t => t.ordersRejected)).toEqual([]);
    expect(g.final.nations).toHaveLength(greatPowers);
    // every computer power works its land: each scores above the stock start
    const scores = g.turns.at(-1)!.score;
    for (const id of g.final.nations.map(n => n.id).slice(1)) expect(scores[id], id).toBeGreaterThan(g.turns[0].score[id]);
  }, 120_000);

  it('FR-803 every computer power gives Orders, and the same seed gives the same game', () => {
    const g = random(4, 7);
    const plan = computerOrders(g);
    expect(Object.keys(plan).sort()).toEqual([N2, N3, N4]);
    for (const id of [N2, N3, N4]) expect(plan[id]!.length, id).toBeGreaterThan(0);
    const a = runGame({ seed: 7, world: 'random', greatPowers: 4, human: 'idle', turns: 12, checkInvariants: false }).final;
    const b = runGame({ seed: 7, world: 'random', greatPowers: 4, human: 'idle', turns: 12, checkInvariants: false }).final;
    expect(a).toEqual(b);
  }, 60_000);

  it('FR-803 FR-156 the score table lists every Great Power; the Council nominates the two strongest of them', () => {
    const g = random(4);
    expect(scoreTable(g).map(r => r.nationId).sort()).toEqual([N1, N2, N3, N4]);
    const vote = councilVote(g);
    expect(vote?.nominees).toHaveLength(2);
    // FR-503: more than two thirds with 3 or more powers (20 provinces: 14)
    expect(vote!.totalVotes).toBe(20);
    expect(vote!.needed).toBe(votesNeeded(20, 4));
    expect(vote!.needed).toBe(14);
    // the 8 provinces of the two other powers go to the stronger nominee, or abstain while both are equal (the start)
    const nominees = vote!.nominees.map(n => n.nationId);
    const others = g.provinces.filter(p => g.nations.some(n => n.id === p.ownerId) && !nominees.includes(p.ownerId)).map(p => p.id);
    expect(others).toHaveLength(8);
    for (const b of vote!.ballots.filter(b => others.includes(b.provinceId))) {
      expect(b.row === 'otherGreatPowers' || b.abstention?.reason === 'equal-strength', b.provinceId).toBe(true);
    }
    // unequal strength: the other powers' provinces vote for the stronger nominee
    const unequal: GameState = { ...g, armies: armiesOf(g, nominees[0]) };
    const after = councilVote(unequal)!;
    const [x, y] = after.nominees.map(n => n.nationId);
    const strongest = militaryStrength(unequal, x) > militaryStrength(unequal, y) ? x : y;
    expect(strongest).toBe(nominees[0]);
    expect(militaryStrength(unequal, x)).not.toBe(militaryStrength(unequal, y));
    const rest = unequal.provinces.filter(p => unequal.nations.some(n => n.id === p.ownerId) && ![x, y].includes(p.ownerId)).map(p => p.id);
    expect(rest).toHaveLength(8);
    expect(after.ballots.filter(b => rest.includes(b.provinceId)).map(b => [b.forId, b.row])).toEqual(rest.map(() => [strongest, 'otherGreatPowers']));
  });
});

/** The first Great Power pair (aggressor, target) whose declaration of war is valid on this state, and a third power. */
function warPlan(s: GameState): { aggressor: string; target: string; ally: string } {
  const ids = s.nations.map(n => n.id);
  for (const aggressor of ids) for (const target of ids) {
    if (aggressor === target) continue;
    const order: Order = { kind: 'proposeOverture', nationId: aggressor, overture: 'war', targetId: target };
    if (validateOrder(s, order).ok) return { aggressor, target, ally: ids.find(id => id !== aggressor && id !== target)! };
  }
  throw new Error('no valid war');
}

describe('FR-804 FR-805 allied defence and separate peace happen in a real game', () => {
  it('FR-804 a computer ally of the victim declares war on the aggressor in the same End Turn', () => {
    const start = random(3);
    const { aggressor, target, ally } = warPlan(start);
    const allied = setPair(start, target, ally, { alliance: true });
    const declared = tryApplyOrder(allied, { kind: 'proposeOverture', nationId: aggressor, overture: 'war', targetId: target });
    expect(declared.result).toEqual({ ok: true });
    const { state, events } = resolveTurn(declared.state, {}, declared.state.seed);
    expect(pair(state, aggressor, target).war?.aggressors).toEqual([aggressor]);
    expect(pair(state, aggressor, ally).war?.aggressors).toEqual([ally]);
    expect(pair(state, target, ally).alliance).toBe(true);
    expect(events).toContainEqual(expect.objectContaining({ type: 'war-declared', nationId: ally, targetId: aggressor }));
  });

  it('FR-805 making a separate peace with the common enemy ends the alliance', () => {
    const start = random(3);
    const { aggressor, target, ally } = warPlan(start);
    let s = setPair(start, target, ally, { alliance: true });
    s = setPair(s, aggressor, target, { war: { aggressors: [aggressor], since: 1 } });
    s = setPair(s, aggressor, ally, { war: { aggressors: [ally], since: 1 } });
    for (const [from, to] of [[ally, aggressor], [aggressor, ally]]) {
      const tried = tryApplyOrder(s, { kind: 'proposeOverture', nationId: from, overture: 'peace', targetId: to });
      expect(tried.result, `${from} peace`).toEqual({ ok: true });
      s = tried.state;
    }
    const { state, events } = resolveTurn(s, {}, s.seed);
    expect(pair(state, aggressor, ally).war).toBeUndefined();
    expect(pair(state, aggressor, target).war).toBeDefined();
    expect(pair(state, target, ally).alliance).toBe(false);
    expect(events).toContainEqual(expect.objectContaining({ type: 'alliance-broken', reason: 'separate-peace' }));
  });
});
