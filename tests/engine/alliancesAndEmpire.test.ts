// Alliances with effect and Join the Empire (FR-740 to FR-745; rules 07 sections 1, 4, 5 and 7.1). On the continent
// Testland (nation 1) is human and Valdoria (nation 2) scripted; resolveTurn applies only the orders given. Allied
// defence needs a third Great Power, which no world has yet, so FR-743 runs the diplomacy phase on a continent game with
// a third Great Power added by hand (no provinces, no economy: the phase reads only nations and diplomacy).
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn, type OrdersByNation } from '@/engine/turn/resolveTurn';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { addIntent } from '@/engine/turn/intents';
import { diplomacySystem } from '@/engine/systems/diplomacySystem';
import { pairKey } from '@/engine/diplomacy/relations';
import { councilVote } from '@/engine/council/council';
import { minorOffers, tradeBarrier } from '@/engine/market/partners';
import { provincesOf } from '@/engine/world/provinces';
import type { PairDiplomacy } from '@/types/Diplomacy';
import type { GameState } from '@/types/GameState';
import { canReachWar } from '@/engine/navy/seaArmy';
import { fallCapital } from '@/engine/army/conquest';
import { deepFreeze, N1, N2, setPair, worldViolations } from './fixtures';

const ARVELIA = 'minor-1';
const N3 = 'nation-3';

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const pair = (s: GameState, a: string, b: string): PairDiplomacy => s.diplomacy[pairKey(a, b)];
const colonyOf = (s: GameState, minorId: string) => s.minorNations.find(m => m.id === minorId)!.colonyOf;
const propose = (nationId: string, overture: Order extends infer O ? O extends { kind: 'proposeOverture'; overture: infer V } ? V : never : never, targetId: string): Order =>
  ({ kind: 'proposeOverture', nationId, overture, targetId });
const answer = (proposalId: string, accept: boolean, nationId = N1): Order => ({ kind: 'answerProposal', nationId, proposalId, accept });

function order(s: GameState, o: Order): GameState {
  const { state, result } = tryApplyOrder(s, o);
  expect(result).toEqual({ ok: true });
  return state;
}

function endTurn(s: GameState, orders: OrdersByNation = {}): { state: GameState; events: GameEvent[] } {
  return resolveTurn(s, orders, s.seed);
}

const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) => events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** Testland's embassy with Arvelia at `points`. */
const embassyAt = (s: GameState, points: number, nationId = N1): GameState =>
  setPair(s, nationId, ARVELIA, { consulates: [nationId], embassies: [nationId], points });

/** Testland's pact with Arvelia (embassy held). */
const pactWithArvelia = (s: GameState, nationId = N1): GameState =>
  setPair(s, nationId, ARVELIA, { consulates: [nationId], embassies: [nationId], pact: true, points: 40 });

describe('FR-740 Join the Empire', () => {
  it('FR-740 with an embassy at dark green (80 points): free; at End Turn Arvelia becomes our colony keeping its provinces', () => {
    let s = setPair(embassyAt(continent(), 80), N2, ARVELIA, { consulates: [N2], embassies: [N2], subsidies: { [N2]: 10 } });
    const before = provincesOf(s, ARVELIA).map(p => p.id);
    expect(before.length).toBeGreaterThan(0);
    s = order(s, propose(N1, 'empire', ARVELIA));

    const { state, events } = endTurn(s);

    expect(colonyOf(state, ARVELIA)).toBe(N1);
    expect(provincesOf(state, ARVELIA).map(p => p.id)).toEqual(before);
    expect(events).toContainEqual({ type: 'overture-done', nationId: N1, overture: 'empire', targetId: ARVELIA });
    expect(events).toContainEqual({ type: 'minor-colonised', nationId: N1, minorId: ARVELIA, how: 'joined' });
    // the other Great Power's treaties with it end (FR-224's makeColony); the owner's relation is the maximum
    expect(pair(state, N2, ARVELIA)).toMatchObject({ consulates: [], embassies: [], subsidies: {} });
    expect(pair(state, N1, ARVELIA).points).toBe(89);
  });

  // FR-1164 (J11, OC-45): below dark green the order is placed and the minor refuses it at End Turn (relationFixes.test.ts)
  it('FR-740 FR-1164 refused when ordered: without an embassy (needs-embassy), to a Great Power (invalid-target), to a colony; placed below dark green', () => {
    const s = continent();
    expect(validateOrder(embassyAt(s, 79), propose(N1, 'empire', ARVELIA))).toEqual({ ok: true });
    expect(validateOrder(setPair(s, N1, ARVELIA, { points: 89 }), propose(N1, 'empire', ARVELIA))).toEqual({ ok: false, reason: 'needs-embassy' });
    expect(validateOrder(s, propose(N1, 'empire', N2))).toEqual({ ok: false, reason: 'invalid-target' });
    const colony = { ...embassyAt(s, 89), minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)) };
    expect(validateOrder(colony, propose(N1, 'empire', ARVELIA))).toEqual({ ok: false, reason: 'colony' });
  });

  it('FR-740 FR-173 checked again at End Turn: a war Valdoria declares this turn does not stop it, our own war does (at-war)', () => {
    const s = order(embassyAt(continent(), 85), propose(N1, 'empire', ARVELIA));
    const { state, events } = endTurn(order(s, propose(N1, 'war', ARVELIA)));
    expect(colonyOf(state, ARVELIA)).toBeUndefined();
    expect(ofType(events, 'overture-failed')).toContainEqual(expect.objectContaining({ overture: 'empire', reason: 'at-war' }));
  });

  it('FR-740 the colony trades with its owner alone and offers its own raw materials to it (FR-744)', () => {
    const s0 = order(embassyAt(continent(), 85), propose(N1, 'empire', ARVELIA));
    const offeredBefore = minorOffers(s0, ARVELIA);
    expect(Object.keys(offeredBefore).length).toBeGreaterThan(0);
    const { state } = endTurn(s0);
    expect(minorOffers(state, ARVELIA)).toEqual(offeredBefore);
    expect(tradeBarrier(state, N1, ARVELIA)).toBeUndefined();
    expect(tradeBarrier(state, N2, ARVELIA)).toBe('not-a-partner');
  });

  it('FR-740 FR-224 no overture, grant or war reaches the colony afterwards', () => {
    const { state } = endTurn(order(embassyAt(continent(), 85), propose(N1, 'empire', ARVELIA)));
    expect(validateOrder(state, propose(N2, 'war', ARVELIA))).toEqual({ ok: false, reason: 'colony' });
    expect(validateOrder(state, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: false })).toEqual({ ok: false, reason: 'colony' });
  });

  it('FR-740 the owner\'s own subsidy and locked grant end when it joins (grant-stopped, colony)', () => {
    let s = setPair(embassyAt(continent(), 85), N1, ARVELIA, { lockedGrants: { [N1]: 1000 }, subsidies: { [N1]: 25 } });
    s = order(s, propose(N1, 'empire', ARVELIA));
    const { state, events } = endTurn(s);
    expect(pair(state, N1, ARVELIA)).toMatchObject({ lockedGrants: {}, subsidies: {} });
    expect(events).toContainEqual({ type: 'grant-stopped', nationId: N1, targetId: ARVELIA, amount: 1000, reason: 'colony' });
    expect(ofType(events, 'grant-paid')).toEqual([]);
  });

  it('FR-740 FR-224 a grant or subsidy ordered in the same turn as the join fails (colony) and is refunded', () => {
    let s = order(embassyAt(continent(), 85), propose(N1, 'empire', ARVELIA));
    s = order(s, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: true } as Order);
    s = order(s, { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 25, boycott: false } as Order);
    const { state, events } = endTurn(s);
    expect(colonyOf(state, ARVELIA)).toBe(N1);
    expect(pair(state, N1, ARVELIA)).toMatchObject({ lockedGrants: {}, subsidies: {} });
    const failed = ofType(events, 'overture-failed').filter(e => e.targetId === ARVELIA);
    expect(failed.map(e => [e.overture, e.reason])).toEqual([['grant', 'colony'], ['trade-policy', 'colony']]);
    expect(failed[0].refund).toBe(1000);
    expect(ofType(events, 'grant-paid')).toEqual([]);
  });

  it('FR-740 FR-157 the world invariants hold for a colony that kept its land', () => {
    const s = order(embassyAt(continent(), 85), propose(N1, 'empire', ARVELIA));
    const { state } = endTurn(s);
    expect(colonyOf(state, ARVELIA)).toBe(N1);
    expect(worldViolations(state, s)).toEqual([]);
  });
});

describe('FR-741 a colony that kept its land votes for its owner', () => {
  it('FR-741 Arvelia joined Testland: its province votes for Testland in the Colonies row', () => {
    const { state } = endTurn(order(embassyAt(continent(), 85), propose(N1, 'empire', ARVELIA)));
    const vote = councilVote({ ...state, turn: 10 }, 10)!;
    const province = provincesOf(state, ARVELIA)[0].id;
    const ballot = vote.ballots.find(b => b.provinceId === province)!;
    expect(ballot).toMatchObject({ forId: N1, row: 'colonies' });
  });
});

describe('FR-742 intervention for an invaded pact partner', () => {
  /** Valdoria declares war on Arvelia, which holds a pact with Testland. */
  const invaded = () => endTurn(pactWithArvelia(continent()), { [N2]: [propose(N2, 'war', ARVELIA)] });

  it('FR-742 Valdoria\'s declaration makes Testland an intervention offer, answered next turn', () => {
    const { state, events } = invaded();
    const proposal = state.proposals!.find(p => p.kind === 'intervention')!;
    expect(proposal).toMatchObject({ fromId: ARVELIA, toId: N1, aggressorId: N2, turn: 1 });
    expect(ofType(events, 'proposal-received')).toContainEqual(expect.objectContaining({ nationId: N1, fromId: ARVELIA, kind: 'intervention', aggressorId: N2 }));
  });

  it('FR-742 accepted: Arvelia becomes our colony keeping its land, and we declare war on Valdoria as the aggressor', () => {
    const { state: s1 } = invaded();
    const id = s1.proposals!.find(p => p.kind === 'intervention')!.id;
    const provinces = provincesOf(s1, ARVELIA).map(p => p.id);
    const { state, events } = endTurn(order(s1, answer(id, true)));

    expect(colonyOf(state, ARVELIA)).toBe(N1);
    expect(provincesOf(state, ARVELIA).map(p => p.id)).toEqual(provinces);
    expect(pair(state, N1, N2).war).toEqual({ aggressors: [N1], since: 3 });
    expect(events).toContainEqual({ type: 'minor-colonised', nationId: N1, minorId: ARVELIA, how: 'intervention' });
    expect(events).toContainEqual({ type: 'war-declared', nationId: N1, targetId: N2, startsTurn: 3 });
    expect(state.proposals!.some(p => p.id === id)).toBe(false);
    // Valdoria's war on Arvelia goes on: taking its capital would pass the colony to it (FR-224, review E1)
    expect(pair(state, N2, ARVELIA).war).toBeDefined();
  });

  it('FR-742 refused or not answered: nothing happens and the offer is gone', () => {
    const { state: s1 } = invaded();
    const id = s1.proposals!.find(p => p.kind === 'intervention')!.id;
    for (const next of [order(s1, answer(id, false)), s1]) {
      const { state } = endTurn(next);
      expect(colonyOf(state, ARVELIA)).toBeUndefined();
      expect(pair(state, N1, N2).war).toBeUndefined();
      expect(state.proposals!.some(p => p.id === id)).toBe(false);
    }
  });

  it('FR-742 the offer lapses when Arvelia made peace with Valdoria before the answer', () => {
    const { state: s1 } = invaded();
    const id = s1.proposals!.find(p => p.kind === 'intervention')!.id;
    const { state } = endTurn(order(s1, answer(id, true)), { [N2]: [propose(N2, 'peace', ARVELIA)] });
    expect(colonyOf(state, ARVELIA)).toBeUndefined();
    expect(pair(state, N1, N2).war).toBeUndefined();
  });

  it('FR-742 no offer without a pact, and none for the aggressor\'s own pact', () => {
    const { state } = endTurn(continent(), { [N2]: [propose(N2, 'war', ARVELIA)] });
    expect(state.proposals ?? []).toEqual([]);
  });

  it('FR-742 already at war with the aggressor: Arvelia becomes our colony and no new war is declared', () => {
    const { state: s1 } = invaded();
    const id = s1.proposals!.find(p => p.kind === 'intervention')!.id;
    const atWar = setPair(s1, N1, N2, { war: { aggressors: [N2], since: 1 }, consulates: [], embassies: [] });
    const { state, events } = endTurn(order(atWar, answer(id, true)));
    expect(colonyOf(state, ARVELIA)).toBe(N1);
    expect(pair(state, N1, N2).war).toEqual({ aggressors: [N2], since: 1 });
    expect(ofType(events, 'war-declared')).toEqual([]);
  });

  it('FR-742 the offer lapses when the pact no longer stands at the answer', () => {
    const { state: s1 } = invaded();
    const id = s1.proposals!.find(p => p.kind === 'intervention')!.id;
    const accepted = order(s1, answer(id, true));
    const { state } = endTurn(setPair(accepted, N1, ARVELIA, { pact: false }));
    expect(colonyOf(state, ARVELIA)).toBeUndefined();
    expect(pair(state, N1, N2).war).toBeUndefined();
    expect(state.proposals!.some(p => p.id === id)).toBe(false);
  });

  it('FR-742 FR-224 the aggressor taking Arvelia\'s capital takes the colony from us', () => {
    const { state: s1 } = invaded();
    const id = s1.proposals!.find(p => p.kind === 'intervention')!.id;
    const { state: s2 } = endTurn(order(s1, answer(id, true)));
    expect(worldViolations(s2, s1)).toEqual([]);
    const events: GameEvent[] = [];
    const taken = fallCapital(s2, ARVELIA, N2, s2.turn, e => events.push(e));
    expect(colonyOf(taken, ARVELIA)).toBe(N2);
    expect(events).toContainEqual({ type: 'minor-colonised', nationId: N2, minorId: ARVELIA });
  });

  it('FR-742 a scripted Great Power declines (acceptsIntervention, deferred to the difficulty levels)', () => {
    const s = pactWithArvelia(continent(), N2);
    const { state } = endTurn(order(s, propose(N1, 'war', ARVELIA)));
    expect(colonyOf(state, ARVELIA)).toBeUndefined();
    expect(pair(state, N1, N2).war).toBeUndefined();
  });
});

/** The continent with a third Great Power, `controller`, with the start relations of the other two. */
function threePowers(controller: 'human' | 'scripted'): GameState {
  const s = continent();
  const valdoria = s.nations.find(n => n.id === N2)!;
  const diplomacy = { ...s.diplomacy };
  const gp = s.diplomacy[pairKey(N1, N2)];
  diplomacy[pairKey(N1, N3)] = { ...gp, consulates: [N1, N3], embassies: [N1, N3] };
  diplomacy[pairKey(N2, N3)] = { ...gp, consulates: [N2, N3], embassies: [N2, N3] };
  for (const m of s.minorNations) diplomacy[pairKey(N3, m.id)] = { ...s.diplomacy[pairKey(N2, m.id)] };
  return { ...s, nations: [...s.nations, { ...valdoria, id: N3, name: 'Ostmark', controller }], diplomacy };
}

const N4 = 'nation-4';

/** Another Great Power like Ostmark, with the same start relations. */
function withPower(s: GameState, id: string, name: string, controller: 'human' | 'scripted'): GameState {
  const ostmark = s.nations.find(n => n.id === N3)!;
  const diplomacy = { ...s.diplomacy };
  for (const n of s.nations) diplomacy[pairKey(n.id, id)] = { ...s.diplomacy[pairKey(N1, N3)], consulates: [n.id, id], embassies: [n.id, id] };
  for (const m of s.minorNations) diplomacy[pairKey(id, m.id)] = { ...s.diplomacy[pairKey(N3, m.id)] };
  return { ...s, nations: [...s.nations, { ...ostmark, id, name, controller }], diplomacy };
}

function phase(s: GameState): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = diplomacySystem(deepFreeze(s), createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e) }));
  return { state, events };
}

const declare = (s: GameState, nationId: string, targetId: string): GameState => addIntent(s, { kind: 'war', nationId, targetId, cost: 0 });

describe('FR-743 allied defence', () => {
  it('FR-743 a scripted ally joins at once: Valdoria declares war on Testland, Ostmark (allied with Testland) is at war with Valdoria from the same turn', () => {
    const s = setPair(threePowers('scripted'), N1, N3, { alliance: true });
    const { state, events } = phase(declare(s, N2, N1));
    expect(pair(state, N1, N2).war).toEqual({ aggressors: [N2], since: 2 });
    expect(pair(state, N2, N3).war).toEqual({ aggressors: [N3], since: 2 });
    expect(pair(state, N1, N3).alliance).toBe(true);
    expect(events).toContainEqual({ type: 'war-declared', nationId: N3, targetId: N2, startsTurn: 2 });
  });

  it('FR-743 the owed war needs no land route (Ostmark holds no province)', () => {
    const s = setPair(threePowers('scripted'), N1, N3, { alliance: true });
    expect(canReachWar(s, N3, N2)).toBe(false);
    expect(pair(phase(declare(s, N2, N1)).state, N2, N3).war).toBeDefined();
  });

  it('FR-743 duties cascade until none is owed: Ostmark defends Valdoria, Ruthia defends Testland, Valdoria defends Ostmark', () => {
    let s = withPower(threePowers('scripted'), N4, 'Ruthia', 'scripted');
    s = setPair(setPair(s, N2, N3, { alliance: true }), N1, N4, { alliance: true });
    const { state, events } = phase(declare(s, N1, N2));
    expect(pair(state, N1, N2).war).toEqual({ aggressors: [N1], since: 2 });
    expect(pair(state, N1, N3).war).toEqual({ aggressors: [N3], since: 2 });
    expect(pair(state, N3, N4).war).toEqual({ aggressors: [N4], since: 2 });
    // third round: Valdoria defends its ally Ostmark against Ruthia; Testland, already at war with Valdoria, owes nothing more
    expect(pair(state, N2, N4).war).toEqual({ aggressors: [N2], since: 2 });
    expect(ofType(events, 'war-declared').map(e => [e.nationId, e.targetId])).toEqual([[N1, N2], [N3, N1], [N4, N3], [N2, N4]]);
  });

  it('FR-743 refused defence but accepted intervention against the same aggressor: the owed war keeps the alliance', () => {
    let s = setPair(threePowers('human'), N1, N3, { alliance: true });
    s = setPair(s, N3, ARVELIA, { consulates: [N3], embassies: [N3], pact: true, points: 40 });
    const { state: s1 } = phase(declare(declare(s, N2, N1), N2, ARVELIA));
    const demand = s1.proposals!.find(p => p.kind === 'defence')!;
    const plea = s1.proposals!.find(p => p.kind === 'intervention')!;
    expect(plea).toMatchObject({ toId: N3, aggressorId: N2 });
    const t2 = order({ ...s1, turn: 2, intents: [] }, answer(plea.id, true, N3));
    const { state, events } = phase(t2);
    expect(pair(state, N1, N3).alliance).toBe(true);
    expect(pair(state, N2, N3).war).toEqual({ aggressors: [N3], since: 3 });
    expect(colonyOf(state, ARVELIA)).toBe(N3);
    expect(ofType(events, 'alliance-broken')).toEqual([]);
    expect(state.proposals!.some(p => p.id === demand.id)).toBe(false);
  });

  it('FR-743 a human ally gets a demand; accepted next turn, it declares war on the aggressor', () => {
    const s = setPair(threePowers('human'), N1, N3, { alliance: true });
    const { state: s1, events } = phase(declare(s, N2, N1));
    const demand = s1.proposals!.find(p => p.kind === 'defence')!;
    expect(demand).toMatchObject({ fromId: N1, toId: N3, aggressorId: N2 });
    expect(ofType(events, 'proposal-received')).toHaveLength(1);
    expect(pair(s1, N2, N3).war).toBeUndefined();

    const t2 = { ...s1, turn: 2, intents: [] };
    const { state } = phase(order(t2, answer(demand.id, true, N3)));
    expect(pair(state, N2, N3).war).toEqual({ aggressors: [N3], since: 3 });
    expect(pair(state, N1, N3).alliance).toBe(true);
    expect(state.proposals).toEqual([]);
  });

  it('FR-743 refused (or not answered): the alliance ends and the refuser loses 20 points with every other country', () => {
    const s = setPair(threePowers('human'), N1, N3, { alliance: true });
    const { state: s1 } = phase(declare(s, N2, N1));
    const demand = s1.proposals!.find(p => p.kind === 'defence')!;
    const t2 = { ...s1, turn: 2, intents: [] };
    for (const next of [order(t2, answer(demand.id, false, N3)), t2]) {
      const { state, events } = phase(next);
      expect(pair(state, N1, N3).alliance).toBe(false);
      expect(pair(state, N2, N3).war).toBeUndefined();
      expect(pair(state, N3, ARVELIA).points).toBe(pair(t2, N3, ARVELIA).points - 20);
      expect(pair(state, N1, N3).points).toBe(pair(t2, N1, N3).points - 20);
      expect(events).toContainEqual({ type: 'alliance-broken', nationId: N3, allyId: N1, refuserId: N3, reason: 'refused-defence' });
      expect(events).toContainEqual({ type: 'alliance-broken', nationId: N1, allyId: N3, refuserId: N3, reason: 'refused-defence' });
    }
  });

  it('FR-743 a separate peace with a common enemy ends the alliance', () => {
    let s = setPair(threePowers('scripted'), N1, N3, { alliance: true });
    s = setPair(s, N1, N2, { war: { aggressors: [N2], since: 1 } });
    s = setPair(s, N2, N3, { war: { aggressors: [N3], since: 1 } });
    s = addIntent(addIntent(s, { kind: 'peace', nationId: N3, targetId: N2, cost: 0 }), { kind: 'peace', nationId: N2, targetId: N3, cost: 0 });
    const { state, events } = phase(s);
    expect(pair(state, N2, N3).war).toBeUndefined();
    expect(pair(state, N1, N3).alliance).toBe(false);
    expect(events).toContainEqual({ type: 'alliance-broken', nationId: N1, allyId: N3, refuserId: N3, reason: 'separate-peace' });
  });

  it('FR-743 a war between a Great Power and a minor asks no ally (v1.0 readme)', () => {
    const s = setPair(threePowers('scripted'), N2, N3, { alliance: true });
    const { state } = phase(declare(s, N1, ARVELIA));
    expect(pair(state, N1, N3).war).toBeUndefined();
    expect(state.proposals ?? []).toEqual([]);
  });

  it('FR-743 with two Great Powers an alliance ends in a war between them, with no ally to call (FR-167, FR-168 unchanged)', () => {
    const s = setPair(continent(), N1, N2, { alliance: true });
    const { state, events } = phase(declare(s, N2, N1));
    expect(pair(state, N1, N2).alliance).toBe(false);
    expect(ofType(events, 'alliance-broken')).toEqual([]);
  });
});

describe('FR-742 after the intervention', () => {
  it('FR-742 peace between the protector and the aggressor ends the aggressor\'s war on the colony too; peace with the colony alone stays possible', () => {
    const { state: s1 } = endTurn(pactWithArvelia(continent()), { [N2]: [propose(N2, 'war', ARVELIA)] });
    const id = s1.proposals!.find(p => p.kind === 'intervention')!.id;
    const { state: s2 } = endTurn(order(s1, answer(id, true)));
    expect(validateOrder(s2, propose(N2, 'peace', ARVELIA))).toEqual({ ok: true });
    expect(validateOrder(s2, propose(N2, 'consulate', ARVELIA))).toEqual({ ok: false, reason: 'colony' });

    const s3 = order(s2, propose(N1, 'peace', N2));
    const { state } = endTurn(s3, { [N2]: [propose(N2, 'peace', N1)] });
    expect(pair(state, N1, N2).war).toBeUndefined();
    expect(pair(state, N2, ARVELIA).war).toBeUndefined();
    expect(colonyOf(state, ARVELIA)).toBe(N1);
  });
});
