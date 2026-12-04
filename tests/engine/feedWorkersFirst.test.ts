// FR-882 (owner 2026-12-04, roadmap Q-13 "Feed workers first"): the human's freight Order may carry the meal floor of
// FR-652, so that the raw food the meal needs ships before a mill's set amount. The mechanism (Order.mealFloor,
// transportShipments, mealFloorOf) exists since FR-652; this file pins what FR-882 adds.
//
// The contract these tests ask of the build (names chosen by the test stage; keep them or tell the reviewer why not):
// - `workersFirstFloor(state, nationId, collected, capacity)`, exported from `@/engine/ai/economy`, where the computer's
//   `planFreight` already holds the computation: the raw food the meal still needs that the collection and the cars can
//   fill, that is min(meal slots the stock and cans leave uncovered, capacity, what `collected` covers of those slots).
//   The computer's `uncoveredMeal` and `fillable` are reused by it; nothing is computed twice.
// - `knownFreightPlan(state, viewerId, capacity, plan, mealFloor)` takes the floor of an unsent draft as a fifth argument:
//   given (even 0), it replaces the floor in force; left out, the floor of the plan in force applies as before (FR-652).
import { describe, expect, it } from 'vitest';
import { workersFirstFloor } from '@/engine/ai/economy';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { deepFreeze, emptyWarehouse, game, N1, setIndustry, setTile, T } from './fixtures';
import { mealOf } from './mealSettle';

/** Testland (a human) with `cars` freight cars, `workers` untrained workers and an empty warehouse (plus `stock`). */
function feeding(workers: number, cars: number, stock: Record<string, number> = {}): GameState {
  const state = setIndustry(emptyWarehouse(game(), N1, stock), N1, { workers: { untrained: workers, trained: 0, expert: 0 } });
  return { ...state, nations: state.nations.map(n => (n.id === N1 ? { ...n, transportCapacity: cars } : n)) };
}
/** The capital collects Fruit 2 (an orchard), Grain 1 (a farm) and Cotton 2 (the mill's input); nothing else. */
function farmOrchardAndCotton(workers: number, cars: number, stock: Record<string, number> = {}): GameState {
  let state = feeding(workers, cars, stock);
  for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
  state = setTile(state, T.farm1, { resource: { type: ResourceType.Grain, level: 0 } });
  state = setTile(state, T.homeOrchard1, { resource: { type: ResourceType.Fruit, level: 1 } });
  return setTile(state, T.dryPlains1, { resource: { type: ResourceType.Cotton, level: 1 } });
}
const apply = (state: GameState, order: Order) => {
  const { state: next, result } = tryApplyOrder(state, order);
  expect(result).toEqual({ ok: true });
  return next;
};
const plan = (allocations: Record<string, number>, mealFloor?: number): Order =>
  ({ kind: 'setTransportAllocations', nationId: N1, allocations, ...(mealFloor !== undefined && { mealFloor }) });

describe('FR-882 workersFirstFloor: the raw food the meal needs that the collection and the cars can fill', () => {
  // Three untrained workers eat Grain, Fruit, Grain (rules 03): the meal wants Grain 2, Fruit 1.
  const collected = { grain: 1, fruit: 2, cotton: 2 };
  it.each([
    ['cars and collection allow only what is collected of the meal slots (Grain 1, Fruit 1)', 5, collected, 2],
    ['the cars limit it', 1, collected, 1],
    ['two cars', 2, collected, 2],
    ['a collection that covers every slot', 5, { grain: 4, fruit: 4, cotton: 2 }, 3],
    ['nothing of the meal collected: Cotton is no food', 5, { cotton: 2 }, 0],
    ['no cars', 0, collected, 0],
  ])('FR-882 %s', (_name, cars, food, floor) => {
    const state = feeding(3, cars);
    expect(workersFirstFloor(deepFreeze(state), N1, food, cars)).toBe(floor);
  });

  it('FR-882 Livestock or Fish fills the meat slot, Grain and Fruit their own: four workers, one of each collected', () => {
    // four untrained workers: Grain 2, Fruit 1, meat 1
    const state = feeding(4, 9);
    expect(workersFirstFloor(state, N1, { grain: 1, fruit: 1, livestock: 1 }, 9)).toBe(3);
    expect(workersFirstFloor(state, N1, { grain: 1, fruit: 1, fish: 1 }, 9)).toBe(3);
    expect(workersFirstFloor(state, N1, { grain: 2, fruit: 1, livestock: 1, fish: 1 }, 9)).toBe(4);
    // Fruit beyond its one slot covers nothing: no worker prefers it twice
    expect(workersFirstFloor(state, N1, { fruit: 4 }, 9)).toBe(1);
  });

  it('FR-882 the warehouse stock and the Canned Food already cover slots: only the rest is floor', () => {
    const food = { grain: 4, fruit: 4, cotton: 2 };
    expect(workersFirstFloor(feeding(3, 9, { grain: 2 }), N1, food, 9)).toBe(1);
    expect(workersFirstFloor(feeding(3, 9, { grain: 2, fruit: 1 }), N1, food, 9)).toBe(0);
    expect(workersFirstFloor(feeding(3, 9, { cannedFood: 3 }), N1, food, 9)).toBe(0);
    expect(workersFirstFloor(feeding(3, 9, { cannedFood: 1 }), N1, food, 9)).toBe(2);
  });
});

describe('FR-882 the forecast under the floor of an unsent draft', () => {
  const draft = { grain: 2, fruit: 0, cotton: 1 };
  // Two cars; Grain 1 and Fruit 2 collected. Grain is one short of its set amount: the floor gives that car to a Fruit.
  const state = () => farmOrchardAndCotton(3, 2);

  it('FR-882 a draft with a floor ships the floor\'s food first, a draft without one ships as FR-389 says', () => {
    expect(knownFreightPlan(state(), N1, 2, draft, 2).shipments).toEqual({ grain: 1, fruit: 1 });
    expect(knownFreightPlan(state(), N1, 2, draft).shipments).toEqual({ grain: 1, cotton: 1 });
    expect(knownFreightPlan(state(), N1, 2, draft, 0).shipments).toEqual({ grain: 1, cotton: 1 });
  });

  it('FR-882 a floor given with the draft replaces the one of the plan in force, 0 clears it', () => {
    const inForce = apply(state(), plan(draft, 2));
    expect(knownFreightPlan(inForce, N1, 2).shipments).toEqual({ grain: 1, fruit: 1 });
    expect(knownFreightPlan(inForce, N1, 2, { ...draft }).shipments).toEqual({ grain: 1, cotton: 1 });
    expect(knownFreightPlan(inForce, N1, 2, { ...draft }, 0).shipments).toEqual({ grain: 1, cotton: 1 });
    expect(knownFreightPlan(inForce, N1, 2, { ...draft }, 2).shipments).toEqual({ grain: 1, fruit: 1 });
  });
});

describe('FR-882 the human\'s Order with the floor feeds a worker that a mill would otherwise take', () => {
  // Three untrained workers (Grain 2, Fruit 1), two cars, nothing in stock. The mill's Cotton is set to 2, so it takes
  // both cars and the meal's Grain and Fruit stay behind. With the floor the two cars carry Grain 1 and Fruit 1.
  const settle = (order: Order) => {
    const start = farmOrchardAndCotton(3, 2);
    const { events } = resolveTurn(start, { [N1]: [order] }, start.seed);
    expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
    return mealOf(events);
  };

  it('FR-882 unticked (no floor) the set Cotton takes both cars and nobody is fed, as FR-389 says', () => {
    expect(settle(plan({ cotton: 2 }))).toEqual({ fed: 0, sick: 0, starved: 3 });
  });

  it('FR-882 ticked, the floor workersFirstFloor gives sends Grain and Fruit before the Cotton: two workers eat', () => {
    const start = farmOrchardAndCotton(3, 2);
    const floor = workersFirstFloor(deepFreeze(start), N1, knownFreightPlan(start, N1, 2).collected, 2);
    expect(floor).toBe(2);
    expect(settle(plan({ cotton: 2 }, floor))).toMatchObject({ fed: 2 });
  });
});
