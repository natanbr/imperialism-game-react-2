// C7, owner decision Q-13 ("Add 'Feed workers first'"): the human's freight Order may carry the same meal floor as the
// computer's (FR-652). FR-910: the floor the tick sends is the meal the warehouse and the cans leave to this turn's
// freight, measured as the computer measures it (`workersMealFloor`). FR-912: a human Order with the floor feeds the
// workers before a mill's set amount takes their cars; one without it ships as FR-389 says. FR-911: a floor of 0 is
// kept, so the tick stays on while the stock covers the meal; an Order without a floor clears it, as before.
// FR-913: the forecast the Transport dialog reads ships under the floor, and equals what the logistics phase ships.
import { describe, expect, it } from 'vitest';
import { workersMealFloor } from '@/engine';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { deliveredAtLogistics } from './blockadeFixture';
import { deepFreeze, emptyWarehouse, game, N1, setIndustry, setTile, setWarehouse, T } from './fixtures';
import { mealOf } from './mealSettle';

/**
 * Testland, a human player, with four untrained workers, an empty warehouse and `cars` freight cars. Its capital collects
 * Livestock 1, Grain 1, Fruit 2 and Cotton 3, in that order. The four meal slots prefer grain, fruit, grain, meat.
 */
function humanTown(cars: number): GameState {
  let state = game();
  for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
  state = setTile(state, T.farm1, { resource: { type: ResourceType.Grain, level: 0 } });
  state = setTile(state, T.homeOrchard1, { resource: { type: ResourceType.Fruit, level: 1 } });
  state = setTile(state, T.range1, { resource: { type: ResourceType.Livestock, level: 0 } });
  state = setTile(state, T.dryPlains1, { resource: { type: ResourceType.Cotton, level: 2 } });
  state = setIndustry(emptyWarehouse(state, N1), N1, { workers: { untrained: 4, trained: 0, expert: 0 } });
  return deepFreeze({
    ...state,
    nations: state.nations.map(n => n.id === N1 ? { ...n, controller: 'human' as const, transportCapacity: cars } : n),
  });
}

const freight = (allocations: Record<string, number>, mealFloor?: number): Order =>
  ({ kind: 'setTransportAllocations', nationId: N1, allocations, ...(mealFloor !== undefined && { mealFloor }) });

function ordered(state: GameState, order: Order): GameState {
  const { state: next, result } = tryApplyOrder(state, order);
  expect(result).toEqual({ ok: true });
  return next;
}

/** The turn settled with the human's one freight Order: what the logistics phase ships and the meal. */
function settle(state: GameState, order: Order) {
  const after = ordered(state, order);
  const { events } = resolveTurn(state, { [N1]: [order] }, state.seed);
  return { forecast: knownFreightPlan(after, N1, nationCars(after)).shipments, shipped: deliveredAtLogistics(after), meal: mealOf(events) };
}
const nationCars = (state: GameState) => state.nations.find(n => n.id === N1)!.transportCapacity ?? 0;

describe('FR-910 the floor the tick sends', () => {
  it('the meal slots the warehouse leaves: four workers and nothing in stock need 4', () => {
    const state = humanTown(3);
    expect(state.nations.find(n => n.id === N1)!.controller).toBe('human');
    expect(knownFreightPlan(state, N1, 10).collected).toEqual({ livestock: 1, grain: 1, fruit: 2, cotton: 3 });
    expect(workersMealFloor(state, N1)).toBe(4);
  });

  it('the stock and the cans count: a Grain in stock and two cans leave 1; a full warehouse leaves 0', () => {
    expect(workersMealFloor(setWarehouse(humanTown(3), N1, { grain: 1, cannedFood: 2 }), N1)).toBe(1);
    expect(workersMealFloor(setWarehouse(humanTown(3), N1, { grain: 2, fruit: 1, fish: 1 }), N1)).toBe(0);
  });
});

describe('FR-912 a human Order with the floor feeds the workers before a mill', () => {
  it('three cars, Cotton set to 3: without the tick the Cotton takes every car and the four workers starve', () => {
    const { forecast, shipped, meal } = settle(humanTown(3), freight({ cotton: 3 }));
    expect(shipped).toEqual({ cotton: 3 });
    expect(forecast).toEqual(shipped);
    expect(meal).toEqual({ fed: 0, sick: 0, starved: 4 });
  });

  it('three cars, Cotton set to 3, with the tick (floor 4): the food takes the cars first, 3 fed and 1 starved', () => {
    const state = humanTown(3);
    const { forecast, shipped, meal } = settle(state, freight({ cotton: 3 }, workersMealFloor(state, N1)));
    expect(shipped).toEqual({ livestock: 1, grain: 1, fruit: 1 });
    expect(forecast).toEqual(shipped);
    expect(meal).toEqual({ fed: 3, sick: 0, starved: 1 });
  });

  it('seven cars, Grain and Fruit set to 0: without the tick only the automatic Livestock ships, 1 fed and 3 starved', () => {
    const { shipped, meal } = settle(humanTown(7), freight({ grain: 0, fruit: 0, cotton: 3 }));
    expect(shipped).toEqual({ livestock: 1, cotton: 3 });
    expect(meal).toEqual({ fed: 1, sick: 0, starved: 3 });
  });

  it('seven cars, Grain and Fruit set to 0, with the tick: a set raw food ships above its set amount (the FR-389 exception), 3 fed and 1 sick', () => {
    const state = humanTown(7);
    const { forecast, shipped, meal } = settle(state, freight({ grain: 0, fruit: 0, cotton: 3 }, workersMealFloor(state, N1)));
    expect(shipped).toEqual({ grain: 1, fruit: 2, livestock: 1, cotton: 3 });
    expect(forecast).toEqual(shipped);
    expect(meal).toEqual({ fed: 3, sick: 1, starved: 0 });
  });

  it('cars enough for the food and the mill: the tick changes nothing, 3 fed and 1 sick either way', () => {
    const state = humanTown(7);
    const without = settle(state, freight({ cotton: 3 }));
    const withTick = settle(state, freight({ cotton: 3 }, workersMealFloor(state, N1)));
    expect(without.shipped).toEqual({ livestock: 1, grain: 1, fruit: 2, cotton: 3 });
    expect(withTick.shipped).toEqual(without.shipped);
    expect(withTick.meal).toEqual(without.meal);
    expect(without.meal).toEqual({ fed: 3, sick: 1, starved: 0 });
  });

  it('FR-912 spare cars and a set raw food: with the tick the end fill carries the rest of that food above its set amount', () => {
    const state = humanTown(12);
    const without = settle(state, freight({ grain: 0, cotton: 3 }));
    const withTick = settle(state, freight({ grain: 0, cotton: 3 }, workersMealFloor(state, N1)));
    expect(without.shipped.grain ?? 0).toBe(0);
    expect(withTick.shipped.grain).toBe(1);
    expect(withTick.forecast).toEqual(withTick.shipped);
  });

  it('the stock covers the meal: the tick sends a floor of 0 and ships as without it', () => {
    const fed = setWarehouse(humanTown(3), N1, { grain: 2, fruit: 1, fish: 1 });
    expect(workersMealFloor(fed, N1)).toBe(0);
    const without = settle(fed, freight({ cotton: 3 }));
    const withTick = settle(fed, freight({ cotton: 3 }, 0));
    expect(withTick.shipped).toEqual({ cotton: 3 });
    expect(withTick.shipped).toEqual(without.shipped);
    expect(withTick.meal).toEqual({ fed: 4, sick: 0, starved: 0 });
  });
});

describe('FR-911 the tick is the floor the nation holds', () => {
  it('a floor of 0 is kept, so the tick stays on; an Order without a floor clears it; a recorded Order leaves no trace', () => {
    const state = humanTown(3);
    expect(ordered(state, freight({ cotton: 3 }))).not.toHaveProperty('transportMealFloorByNation');
    const ticked = ordered(state, freight({ cotton: 3 }, 0));
    expect(ticked.transportMealFloorByNation).toEqual({ [N1]: 0 });
    expect(ordered(ticked, freight({ cotton: 2 }, 4)).transportMealFloorByNation).toEqual({ [N1]: 4 });
    expect(ordered(ticked, freight({ cotton: 3 })).transportMealFloorByNation).toEqual({});
  });
});
