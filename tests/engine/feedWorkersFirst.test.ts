// FR-882 (owner 2026-12-04, roadmap Q-13 "Feed workers first"; contract changed by the orchestrator the same day): the
// human's freight Order carries a FLAG, not a number. The logistics phase computes the meal floor of FR-652 every turn
// from that turn's state, with the function the computer's reservation uses (`workersFirstFloor`), so the floor never
// goes stale. The computer keeps its numeric `mealFloor` (FR-652 is unchanged; its tests are not touched).
//
// The contract these tests ask of the build (names chosen by the test stage; keep them or tell the reviewer why not):
// - `SetTransportAllocationsOrder.feedWorkersFirst?: true`. The flag is the nation's until its next freight Order, which
//   replaces it: an Order without the flag clears it (unticked, FR-389), an Order with it sets it. It is stored per nation
//   in `GameState.transportFeedWorkersFirstByNation?: Record<string, true>`, like `transportMealFloorByNation`, and a state
//   that holds no flag for the nation is returned as it is (old saves and recorded Orders replay unchanged).
// - The flag sets no numeric floor: `transportMealFloorByNation` is not written for it.
// - The logistics phase and the forecasts (`knownFreightPlan`, `projectedFreightPlan`) of a nation with the flag ship
//   under `workersFirstFloor(state, nationId, collected, capacity)` of that turn: the raw food the meal still needs that
//   the collection and the cars can fill. No flag: FR-389, or the numeric floor of the plan in force (FR-652).
// - `workersFirstFloor(state, nationId, collected, capacity)` is exported from `@/engine/industry/mealSlots`, the module the
//   computer's reservation and the logistics phase share (review of C7: no longer re-exported from `@/engine/ai/economy`).
// `knownFreightPlan`'s optional fifth argument (the numeric floor of an unsent draft, commit 48973c4) is not part of this
// contract: the popup sends the Order at once and reads the forecast from the state. Whether it stays is the build's call.
import { describe, expect, it } from 'vitest';
import { workersFirstFloor } from '@/engine/industry/mealSlots';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
import { projectedFreightPlan } from '@/engine/systems/logisticsSystem';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { deepFreeze, emptyWarehouse, game, N1, N2, setIndustry, setTile, T } from './fixtures';
import { deliveredAtLogistics } from './blockadeFixture';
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
/** The human's freight Order: ticked it carries the flag (FR-882), unticked it carries nothing else (FR-389). */
const plan = (allocations: Record<string, number>, feedWorkersFirst = false): Order =>
  ({ kind: 'setTransportAllocations', nationId: N1, allocations, ...(feedWorkersFirst && { feedWorkersFirst: true as const }) });
const withWorkers = (state: GameState, untrained: number): GameState =>
  setIndustry(state, N1, { workers: { untrained, trained: 0, expert: 0 } });
const flagOf = (state: GameState) => state.transportFeedWorkersFirstByNation?.[N1];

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


describe('FR-882 the flag of the human\'s freight Order', () => {
  it('FR-882 an Order with the flag stores it for the nation, and sets no numeric floor', () => {
    const state = apply(game(), plan({ cotton: 1 }, true));
    expect(state.transportFeedWorkersFirstByNation).toEqual({ [N1]: true });
    expect(state.transportAllocationsByNation?.[N1]).toEqual({ cotton: 1 });
    expect(state.transportMealFloorByNation?.[N1]).toBeUndefined();
  });

  it('FR-882 the flag is the nation\'s until its next freight Order: another nation\'s Order leaves it, an Order without it clears it', () => {
    const flagged = apply(game(), plan({ cotton: 1 }, true));
    const other = apply(flagged, { kind: 'setTransportAllocations', nationId: N2, allocations: {} });
    expect(other.transportFeedWorkersFirstByNation).toEqual({ [N1]: true });
    expect(flagOf(apply(other, plan({ cotton: 1 }, true)))).toBe(true);
    expect(flagOf(apply(other, plan({ cotton: 1 })))).toBeUndefined();
  });

  // Added by the build stage: the Order's validation of the new field (the flag is `true` or absent, never with a number).
  it.each([
    ['false', { feedWorkersFirst: false }],
    ['a number', { feedWorkersFirst: 1 }],
    ['the flag and a numeric floor together', { feedWorkersFirst: true, mealFloor: 2 }],
  ])('FR-882 an Order whose flag is %s is rejected and changes nothing', (_name, extra) => {
    const state = deepFreeze(game());
    const { state: next, result } = tryApplyOrder(state, { ...plan({ cotton: 1 }), ...extra } as unknown as Order);
    expect(result).toEqual({ ok: false, reason: 'invalid-amount' });
    expect(next).toBe(state);
  });

  it('FR-882 an Order without the flag leaves no trace, so a recorded Order from before the tick box replays to the same state', () => {
    const state = apply(game(), plan({ grain: 2, cotton: 1 }));
    expect(state).not.toHaveProperty('transportFeedWorkersFirstByNation');
    expect(state).not.toHaveProperty('transportMealFloorByNation');
    // a human Order recorded under 48973c4 with a numeric floor still replays as FR-652 says: it sets the floor, no flag
    const numeric = apply(game(), { kind: 'setTransportAllocations', nationId: N1, allocations: { cotton: 1 }, mealFloor: 2 });
    expect(numeric.transportMealFloorByNation).toEqual({ [N1]: 2 });
    expect(numeric).not.toHaveProperty('transportFeedWorkersFirstByNation');
  });
});

describe('FR-882 the floor is computed every turn from that turn\'s state', () => {
  // The capital collects Grain 1, Fruit 2 and Cotton 2; two cars; the plan sets Grain 1 and the mill's Cotton 2.
  // One worker eats Grain 1: the floor is 1 and the Grain meets it. Three workers eat Grain 2, Fruit 1: the floor is 2,
  // and the Grain meets only 1 of it, so a Fruit takes the car that the Cotton would take.
  const set = { grain: 1, cotton: 2 };

  it('FR-882 the workforce grows after the tick: the next turn\'s forecast follows the floor of three workers, not of one', () => {
    const ticked = apply(farmOrchardAndCotton(1, 2), plan(set, true));
    expect(workersFirstFloor(ticked, N1, knownFreightPlan(ticked, N1, 2).collected, 2)).toBe(1);
    expect(knownFreightPlan(ticked, N1, 2).shipments).toEqual({ grain: 1, cotton: 1 });
    const grown = withWorkers(ticked, 3);
    expect(flagOf(grown)).toBe(true);
    expect(workersFirstFloor(grown, N1, knownFreightPlan(grown, N1, 2).collected, 2)).toBe(2);
    expect(knownFreightPlan(grown, N1, 2).shipments).toEqual({ grain: 1, fruit: 1 });
    expect(projectedFreightPlan(grown, N1, 2).shipments).toEqual({ grain: 1, fruit: 1 });
  });

  it('FR-882 the workforce grows after the tick: the logistics phase delivers the Fruit and two workers eat, with no new Order', () => {
    const grown = withWorkers(apply(farmOrchardAndCotton(1, 2), plan(set, true)), 3);
    expect(deliveredAtLogistics(grown)).toEqual({ grain: 1, fruit: 1 });
    const { events } = resolveTurn(grown, {}, grown.seed);
    expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
    expect(mealOf(events)).toMatchObject({ fed: 2 });
  });

  it('FR-882 the flag Order and the turn\'s own floor agree on the turn it is sent: the floor is the one the computer would reserve', () => {
    const start = farmOrchardAndCotton(3, 2);
    const ticked = apply(start, plan({ cotton: 2 }, true));
    expect(deliveredAtLogistics(ticked)).toEqual({ grain: 1, fruit: 1 });
    const { events } = resolveTurn(start, { [N1]: [plan({ cotton: 2 }, true)] }, start.seed);
    expect(mealOf(events)).toMatchObject({ fed: 2 });
  });

  it('FR-882 the stock covers the meal this turn: no raw food ships ahead of the mill, and the same flag feeds again once it does not', () => {
    const empty = apply(farmOrchardAndCotton(3, 2), plan({ cotton: 2 }, true));
    // the flag works while the stock is empty: the cars carry the meal's food and the Cotton waits
    expect(knownFreightPlan(empty, N1, 2).shipments.cotton).toBeUndefined();
    expect(Object.values(knownFreightPlan(empty, N1, 2).shipments).reduce((sum, n) => sum + n, 0)).toBe(2);
    // the warehouse now covers Grain 2 and Fruit 1 for the three workers: the same flag asks for no floor
    const covered = apply(farmOrchardAndCotton(3, 2, { grain: 2, fruit: 1 }), plan({ cotton: 2 }, true));
    expect(workersFirstFloor(covered, N1, knownFreightPlan(covered, N1, 2).collected, 2)).toBe(0);
    expect(knownFreightPlan(covered, N1, 2).shipments).toEqual({ cotton: 2 });
    expect(projectedFreightPlan(covered, N1, 2).shipments).toEqual({ cotton: 2 });
    expect(deliveredAtLogistics(covered)).toEqual({ cotton: 2 });
  });

  it('FR-882 the stock covers the meal after the tick (a floor of 2 when ticked, 0 now): the Cotton ships, as without the flag', () => {
    const ticked = apply(farmOrchardAndCotton(3, 2), plan({ cotton: 2 }, true));
    expect(knownFreightPlan(ticked, N1, 2).shipments.cotton).toBeUndefined();
    const stocked = { ...ticked, nations: ticked.nations.map(n => (n.id === N1 ? { ...n, warehouse: { ...n.warehouse, grain: 2, fruit: 1 } } : n)) };
    expect(flagOf(stocked)).toBe(true);
    expect(deliveredAtLogistics(stocked)).toEqual({ cotton: 2 });
    expect(knownFreightPlan(stocked, N1, 2).shipments).toEqual({ cotton: 2 });
  });
});

describe('FR-882 the floor ships the food of the slots it counts, not any raw food', () => {
  // Review of C7: the floor counts the slots of each food (Grain its own, Fruit its own, Livestock or Fish the meat), but
  // the top-up filled that total with any raw food in collection order. Three workers want Grain 2, Fruit 1; the stock
  // holds Fruit 1, so only Grain is uncovered and the floor is the one Grain collected. With the Fruit tile collected
  // first, a Fruit took the car, the meal had no use for it, and the Grain stayed behind.
  /** As `farmOrchardAndCotton`, with the Grain and Fruit on each other's tiles when `fruitFirst`. */
  function grainAndFruit(fruitFirst: boolean, stock: Record<string, number>): GameState {
    let state = feeding(3, 2, stock);
    for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
    const [grainTile, fruitTile] = fruitFirst ? [T.homeOrchard1, T.farm1] : [T.farm1, T.homeOrchard1];
    state = setTile(state, grainTile, { resource: { type: ResourceType.Grain, level: 0 } });
    state = setTile(state, fruitTile, { resource: { type: ResourceType.Fruit, level: 1 } });
    return setTile(state, T.dryPlains1, { resource: { type: ResourceType.Cotton, level: 1 } });
  }

  it.each([['Grain', false], ['Fruit', true]])('FR-882 %s collected first: the Grain the meal needs ships, not the Fruit it has', (_first, fruitFirst) => {
    const start = grainAndFruit(fruitFirst, { fruit: 1 });
    const order = plan({ cotton: 2 }, true);
    const ticked = apply(start, order);
    expect(Object.keys(knownFreightPlan(ticked, N1, 2).collected).indexOf('fruit') === 0).toBe(fruitFirst);
    expect(workersFirstFloor(ticked, N1, knownFreightPlan(ticked, N1, 2).collected, 2)).toBe(1);
    expect(knownFreightPlan(ticked, N1, 2).shipments).toEqual({ grain: 1, cotton: 1 });
    expect(projectedFreightPlan(ticked, N1, 2).shipments).toEqual({ grain: 1, cotton: 1 });
    expect(deliveredAtLogistics(ticked)).toEqual({ grain: 1, cotton: 1 });
    const { events } = resolveTurn(start, { [N1]: [order] }, start.seed);
    expect(mealOf(events)).toEqual({ fed: 2, sick: 0, starved: 1 });
  });

  it('FR-882 a raw food the human sets beyond its slots fills none: the Fruit set ships, and the Grain the meal needs still comes before the Cotton', () => {
    const ticked = apply(grainAndFruit(false, { fruit: 1 }), plan({ fruit: 1, cotton: 2 }, true));
    expect(knownFreightPlan(ticked, N1, 2).shipments).toEqual({ fruit: 1, grain: 1 });
    expect(deliveredAtLogistics(ticked)).toEqual({ fruit: 1, grain: 1 });
    // unticked, the plan ships as FR-389 says
    expect(deliveredAtLogistics(apply(ticked, plan({ fruit: 1, cotton: 2 })))).toEqual({ fruit: 1, cotton: 1 });
  });
});

describe('FR-882 unticked: an Order without the flag ships as FR-389 says', () => {
  const set = { grain: 1, cotton: 2 };

  it('FR-882 untick after the tick: the next Order clears the flag and the Cotton takes the car again, in the forecast and in the logistics phase', () => {
    const ticked = withWorkers(apply(farmOrchardAndCotton(1, 2), plan(set, true)), 3);
    expect(knownFreightPlan(ticked, N1, 2).shipments).toEqual({ grain: 1, fruit: 1 });
    const unticked = apply(ticked, plan(set));
    expect(flagOf(unticked)).toBeUndefined();
    expect(knownFreightPlan(unticked, N1, 2).shipments).toEqual({ grain: 1, cotton: 1 });
    expect(projectedFreightPlan(unticked, N1, 2).shipments).toEqual({ grain: 1, cotton: 1 });
    expect(deliveredAtLogistics(unticked)).toEqual({ grain: 1, cotton: 1 });
  });

  it('FR-882 unticked (no flag) the set Cotton takes both cars and nobody is fed, as FR-389 says; ticked, two workers eat', () => {
    const start = farmOrchardAndCotton(3, 2);
    const settle = (order: Order) => {
      const { events } = resolveTurn(start, { [N1]: [order] }, start.seed);
      expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
      return mealOf(events);
    };
    expect(settle(plan({ cotton: 2 }))).toEqual({ fed: 0, sick: 0, starved: 3 });
    expect(settle(plan({ cotton: 2 }, true))).toMatchObject({ fed: 2 });
  });
});
