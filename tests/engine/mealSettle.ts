// FR-652 under FR-497 (Codex tasks 69 to 72): the comparisons the meal reservation tests share. The computer plans its
// turn on `start` and may not foresee what changes the supply before the settlement (another nation's private orders, a
// tile's resource), so a turn is settled on `actual`. Two modes:
// - `settle`, freight only: the computer's Orders against the same Orders with only the final freight Order replaced by
//   `priorityPlan`'s, the rule of base 0751455 (no reservation). It isolates how the cars load. Both sides keep every other
//   Order of the PR's plan, a migrant included, so it cannot show a death that the base's own plan avoids.
//   The base's Order is built on the base's own forecast: the state after the turn's Orders as it is, WITHOUT the FR-497
//   filter (`ownWork`) that production's final plan applies (Codex task 72). Filtered, the helper saw what the PR sees and
//   hid a base survivor on an edited save: a due job that names a rival's worker still finishes in the settlement, the
//   base's planner saw it finish and shipped the Grain it adds, the PR's does not. That cost is accepted (owner decision
//   2026-11-29; FR-497 is the higher rule) and is pinned, not hidden, in mealReservationKnownCost.test.ts.
// - `settleEndToEnd`: the computer's full plan against the full plan that base 0751455 itself made for the same turn (Codex
//   task 71). The plan of another revision cannot be computed here, so the caller pins the verified Orders of the base.
// Not a test file.
import { expect } from 'vitest';
import { priorityPlan, shippingWants } from '@/engine/ai/economy';
import { computerOrders } from '@/engine/ai/players';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { freightAtLogistics } from '@/engine/systems/freightForecast';
import type { GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { deliveredAtLogistics } from './blockadeFixture';
import { deepFreeze, N1, nationOf, setIndustry, setTreasury } from './fixtures';

/** Testland (nation-1) is the computer, every other nation a human, and Testland has `cars` freight cars. */
export const withComputer = (state: GameState, cars: number): GameState => ({
  ...state,
  nations: state.nations.map(n => ({
    ...n,
    controller: n.id === N1 ? 'scripted' as const : 'human' as const,
    ...(n.id === N1 && { transportCapacity: cars }),
  })),
});
/** Testland with `untrained` untrained workers and no cash (so it buys no freight car and no land). */
export const withWorkers = (state: GameState, untrained: number): GameState =>
  setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained, trained: 0, expert: 0 } });

export type Meal = { fed: number; sick: number; starved: number };
export function mealOf(events: readonly GameEvent[]): Meal {
  const meal = events.find(e => e.type === 'workers-fed' && e.nationId === N1);
  if (meal?.type !== 'workers-fed') throw new Error('nation-1 ate no meal');
  return { fed: meal.fed, sick: meal.sick, starved: meal.starved };
}
/** The migrants that join Testland after the meal (`workers-recruited`): apart from `mealOf`, which counts the workers who ate. */
export const migrantsOf = (events: readonly GameEvent[]): number =>
  events.reduce((sum, e) => sum + (e.type === 'workers-recruited' && e.nationId === N1 ? e.count : 0), 0);

const isFreight = (order: Order) => order.kind === 'setTransportAllocations';

/**
 * The state that the computer's final freight plan reads: `start` with every Order of the plan before that plan applied in
 * turn (`scriptedPlayer`: `planFinalTransport(state, view, ...)`, FR-389). The Orders after it (a march, a peace offer) come
 * later and are not in it. Codex task 71: the helper once forecast from the turn's start, so a rail started this turn did
 * not show in its collection (Cotton 2, the planner's 3).
 */
export function viewAtFinalFreight(start: GameState, orders: readonly Order[]): GameState {
  const final = orders.findLastIndex(isFreight);
  expect(final).toBeGreaterThanOrEqual(0);
  return orders.slice(0, final).reduce((view, order) => {
    const { state, result } = tryApplyOrder(view, order);
    expect(result).toEqual({ ok: true });
    return state;
  }, start);
}

/**
 * `priorityPlan`'s freight Order for the turn the computer plans on `start`, as base 0751455 would give it at the final
 * plan: its wants at the turn's start, the cars, the collection and the towns' offers as the logistics phase will see them
 * once this turn's Orders are given (`viewAtFinalFreight`, FR-389), the offers in province order (FR-628). Codex task 70:
 * the comparison once left the offers out, so it never saw a town take a car. `orders` is the computer's plan, when the
 * caller has it already.
 * Codex task 72: the forecast is the base's own, on the state as it is (`planFinalTransport` at 0751455 read
 * `freightAtLogistics(view, nationId)`), not the FR-497-filtered one that production reads now (`ownWork`).
 */
export function baseFreightOrder(start: GameState, orders: readonly Order[] = computerOrders(deepFreeze(start))[N1]): Order {
  const view = viewAtFinalFreight(start, orders);
  const { collected, offers } = freightAtLogistics(view, N1);
  const allocations = priorityPlan(nationOf(view, N1).transportCapacity!, collected, shippingWants(start, N1), offers);
  return { kind: 'setTransportAllocations', nationId: N1, allocations };
}

/** The turn settled on `actual` under `given`: what Testland's workers eat and the migrants that join after; no Order of it is rejected. */
export function endTurn(actual: GameState, given: Record<string, Order[]>): { meal: Meal; migrants: number } {
  const { events } = resolveTurn(actual, given, actual.seed);
  expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
  return { meal: mealOf(events), migrants: migrantsOf(events) };
}

/**
 * Freight only: the turn planned on `start` and settled on `actual`: what Testland's workers eat under the computer's
 * Orders, and under `priorityPlan`'s freight Order (base 0751455) in place of the final freight Order. Neither run rejects
 * an order. It keeps the rest of the computer's plan, so both sides recruit the same migrants.
 */
export function settle(start: GameState, actual: GameState): { computer: Meal; priority: Meal } {
  const orders = computerOrders(deepFreeze(start));
  const final = orders[N1].findLast(isFreight);
  expect(final).toBeDefined();
  const priority = baseFreightOrder(start, orders[N1]);
  return {
    computer: endTurn(actual, orders).meal,
    priority: endTurn(actual, { ...orders, [N1]: orders[N1].map(o => (o === final ? priority : o)) }).meal,
  };
}

/**
 * End to end: the turn planned on `start` and settled on `actual`, under the computer's full plan and under `baseOrders`,
 * the full plan that base 0751455 made for the same turn (Codex task 71). Each side's meal (the workers who ate, from the
 * `workers-fed` event) is kept apart from the migrants that join after it. A test pins `baseOrders` from a run of
 * `computerOrders` on base 0751455, as the verified plan of the base: it plans the same turn independently, which neither
 * `settle` nor a freight Order swapped into the PR's plan can.
 */
export function settleEndToEnd(start: GameState, actual: GameState, baseOrders: readonly Order[]) {
  const orders = computerOrders(deepFreeze(start));
  return { computer: endTurn(actual, orders), base: endTurn(actual, { ...orders, [N1]: [...baseOrders] }) };
}

/** What the logistics phase delivers to Testland from `actual` once the Orders of `orders` (a plan, in order) are given. */
export function deliveredUnder(actual: GameState, orders: readonly Order[]): Record<string, number> {
  return deliveredAtLogistics(orders.reduce((view, order) => {
    const { state, result } = tryApplyOrder(view, order);
    expect(result).toEqual({ ok: true });
    return state;
  }, actual));
}

/**
 * Another nation's order (a fleet's mission, say) accepted at the turn's start. It is private (FR-497), so the computer's
 * plan on the state it leaves equals its plan on `start`: the End Turn plans on `start` and settles on the result.
 */
export function afterPrivateOrder(start: GameState, order: Order): GameState {
  const { state, result } = tryApplyOrder(start, order);
  expect(result).toEqual({ ok: true });
  expect(computerOrders(deepFreeze(state))).toEqual(computerOrders(deepFreeze(start)));
  return state;
}
