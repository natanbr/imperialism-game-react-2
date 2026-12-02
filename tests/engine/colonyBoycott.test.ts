// FR-750 (roadmap IS-29, rules 07: "You may order a colony boycott of other powers (one policy for all colonies); a
// boycott removes a rival's developments there"): the colony boycott Order and its settlement, which calls FR-637's
// `endColonyBoycottedHoldings`. Arvelia (continent seed 1) is made Valdoria's colony that still owns its land, as Join
// the Empire leaves it (FR-740).
import { describe, expect, it } from 'vitest';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { diplomacySystem } from '@/engine/systems/diplomacySystem';
import { pairKey } from '@/engine/diplomacy/relations';
import type { GameState } from '@/types/GameState';
import { deepFreeze, N1, N2, overseasViolations, setTreasury, tileAt } from './fixtures';
import { ARVELIA, continent, SUNDMARK } from './armyFixtures';

const COAL = '12-3';
const IRON = '12-4';
const SUNDMARK_COAL = '12-10';

function hold(state: GameState, tileId: string, holderId: string, level: number, minorId = ARVELIA): GameState {
  const tile = tileAt(state, tileId);
  const s: GameState = { ...state, map: { ...state.map, tiles: state.map.tiles.map(row => row.map(t => (t.id === tileId ? { ...t, resource: { ...tile.resource!, level } } : t))) } };
  return { ...s, overseasLand: { ...s.overseasLand, [tileId]: { tileId, holderId, minorId, turn: 1, price: 2000 } } };
}

/** Valdoria (N2) owns Arvelia as a colony with its land; Testland (N1) holds Arvelia's coal and Sundmark's coal; Valdoria Arvelia's iron. */
function world(): GameState {
  let s = continent('partners');
  s = { ...s, minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)) };
  return setTreasury(hold(hold(hold(s, COAL, N1, 1), IRON, N2, 1), SUNDMARK_COAL, N1, 1, SUNDMARK), N1, 50_000);
}

const policy = (nationId: string, targetId: string, colonyBoycott?: boolean): Order =>
  ({ kind: 'setTradePolicy', nationId, targetId, subsidyPercent: 0, boycott: false, ...(colonyBoycott === undefined ? {} : { colonyBoycott }) } as Order);

function ordered(state: GameState, ...orders: Order[]): GameState {
  return orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    if (!result.ok) throw new Error(`${order.kind} refused: ${result.reason}`);
    return next;
  }, state);
}

function settle(state: GameState) {
  const events: GameEvent[] = [];
  const next = diplomacySystem(state, createTurnContext({ turn: state.turn, emit: e => events.push(e) }));
  return { state: next, events };
}

const colonyBoycotts = (state: GameState, a: string, b: string) => state.diplomacy[pairKey(a, b)].colonyBoycotts;

describe('FR-750 the colony boycott Order', () => {
  it('FR-750 is valid toward another Great Power only, and must be true or false', () => {
    const s = world();
    expect(validateOrder(s, policy(N2, N1, true))).toEqual({ ok: true });
    expect(validateOrder(s, policy(N2, N1, false))).toEqual({ ok: true });
    expect(validateOrder(s, policy(N2, SUNDMARK, true))).toMatchObject({ ok: false, reason: 'invalid-target' });
    // Lifting one toward a minor is as meaningless: refused the same way
    expect(validateOrder(s, policy(N2, SUNDMARK, false))).toMatchObject({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, { ...policy(N2, N1), colonyBoycott: 'yes' } as unknown as Order)).toMatchObject({ ok: false, reason: 'invalid-amount' });
    // An order without the field is the trade policy as before
    expect(validateOrder(s, policy(N2, SUNDMARK))).toEqual({ ok: true });
  });

  it('FR-750 at settlement the owner\'s colony boycott stands and ends only the rival\'s holdings in its colonies, with no refund', () => {
    const start = deepFreeze(ordered(world(), policy(N2, N1, true)));
    const { state, events } = settle(start);
    expect(colonyBoycotts(state, N1, N2)).toEqual([N2]);
    expect(Object.keys(state.overseasLand!).sort()).toEqual([IRON, SUNDMARK_COAL].sort());
    expect(state.nations.find(n => n.id === N1)!.treasury).toBe(50_000);
    expect(events.filter(e => e.type === 'overseas-land-lost')).toEqual([
      { type: 'overseas-land-lost', nationId: N1, tileId: COAL, minorId: ARVELIA, cause: 'colony-boycott' },
    ]);
    expect(overseasViolations(state)).toEqual([]);
  });

  it('FR-750 a standing colony boycott also ends a holding found in a colony at a later settlement, with no order that turn', () => {
    // Testland's coal in Arvelia is held again (an edited save): the standing boycott ends it at the next settlement
    let s = ordered(world(), policy(N2, N1, true));
    s = settle(s).state;
    s = { ...hold(s, COAL, N1, 1), turn: s.turn + 1, intents: [] };
    const { state, events } = settle(deepFreeze(s));
    expect(state.overseasLand?.[COAL]).toBeUndefined();
    expect(events.filter(e => e.type === 'overseas-land-lost')).toHaveLength(1);
  });

  it('FR-750 lifting it keeps the holdings; an order without the field keeps the boycott as it stands', () => {
    let s = settle(ordered(world(), policy(N2, N1, true))).state;
    s = { ...s, turn: s.turn + 1, intents: [] };
    const kept = settle(ordered(s, policy(N2, N1))).state;
    expect(colonyBoycotts(kept, N1, N2)).toEqual([N2]);
    const lifted = settle(ordered({ ...hold(s, COAL, N1, 1) }, policy(N2, N1, false)));
    expect(colonyBoycotts(lifted.state, N1, N2)).toBeUndefined();
    expect(lifted.state.overseasLand?.[COAL]).toBeDefined();
    expect(lifted.events.filter(e => e.type === 'overseas-land-lost')).toEqual([]);
  });

  it('FR-750 a second trade policy order the same turn without the field keeps the colony boycott ordered first (review)', () => {
    const twice = ordered(world(), policy(N2, N1, true), { ...policy(N2, N1), subsidyPercent: 0, boycott: true } as Order);
    const { state } = settle(twice);
    expect(colonyBoycotts(state, N1, N2)).toEqual([N2]);
    expect(state.diplomacy[pairKey(N1, N2)].boycotts).toEqual([N2]);
    expect(state.overseasLand?.[COAL]).toBeUndefined();
    // And an ordered lift is kept the same way
    const standing = { ...settle(ordered(world(), policy(N2, N1, true))).state, intents: [] };
    const lifted = settle(ordered({ ...hold(standing, COAL, N1, 1), turn: standing.turn + 1 }, policy(N2, N1, false), policy(N2, N1))).state;
    expect(colonyBoycotts(lifted, N1, N2)).toBeUndefined();
    expect(lifted.overseasLand?.[COAL]).toBeDefined();
  });

  it('FR-750 the rival\'s holdings in a minor that is no colony of the owner stay, and the rival\'s own colony boycott does not touch the owner', () => {
    const { state } = settle(ordered(world(), policy(N1, N2, true)));
    expect(colonyBoycotts(state, N1, N2)).toEqual([N1]);
    // Testland has no colony, so Valdoria's iron in Arvelia (Valdoria's colony) stays
    expect(Object.keys(state.overseasLand!).sort()).toEqual([COAL, IRON, SUNDMARK_COAL].sort());
  });

  it('FR-750 a game with no colony boycott settles as before: no new field on any pair', () => {
    const s = deepFreeze(ordered(world(), policy(N2, N1)));
    const { state } = settle(s);
    expect(Object.values(state.diplomacy).some(p => 'colonyBoycotts' in p)).toBe(false);
    expect(Object.keys(state.overseasLand!)).toHaveLength(3);
  });
});
