// FR-652 under FR-497 (Codex tasks 69 and 70): the comparison the meal reservation tests share. The computer plans its
// turn on `start` and may not foresee what changes the supply before the settlement (another nation's private orders, a
// tile's resource), so a turn is settled on `actual` under the computer's Orders and under the same Orders with only the
// final freight Order replaced by `priorityPlan`'s, the rule of base 0751455 (no reservation). Not a test file.
import { expect } from 'vitest';
import { priorityPlan, shippingWants } from '@/engine/ai/economy';
import { computerOrders } from '@/engine/ai/players';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { freightAtLogistics, ownWork } from '@/engine/systems/freightForecast';
import type { GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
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

/**
 * `priorityPlan`'s freight Order for the turn the computer plans on `start`: its wants at the turn's start, the cars, the
 * collection and the towns' offers as the logistics phase will see them, the offers in province order (FR-628). Codex task
 * 70: the comparison once left the offers out, so it never saw a town take a car.
 */
export function baseFreightOrder(start: GameState): Order {
  const { collected, offers } = freightAtLogistics(ownWork(start, N1), N1);
  const allocations = priorityPlan(nationOf(start, N1).transportCapacity!, collected, shippingWants(start, N1), offers);
  return { kind: 'setTransportAllocations', nationId: N1, allocations };
}

/**
 * The turn planned on `start` and settled on `actual`: what Testland's workers eat under the computer's Orders, and under
 * `priorityPlan`'s freight Order (base 0751455) in their place. Neither run rejects an order.
 */
export function settle(start: GameState, actual: GameState): { computer: Meal; priority: Meal } {
  const orders = computerOrders(deepFreeze(start));
  const final = orders[N1].filter(o => o.kind === 'setTransportAllocations').at(-1);
  expect(final).toBeDefined();
  const priority = baseFreightOrder(start);
  const run = (given: Record<string, Order[]>) => {
    const { events } = resolveTurn(actual, given, actual.seed);
    expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
    return mealOf(events);
  };
  return { computer: run(orders), priority: run({ ...orders, [N1]: orders[N1].map(o => (o === final ? priority : o)) }) };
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
