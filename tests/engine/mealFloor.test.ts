// FR-652 (adversarial verify of Codex task 69): the meal floor of the computer's freight Order. A plan holds each
// commodity once and logistics serves it in plan order (FR-389), so a plan alone cannot give the car of a food that does
// not arrive to another food left over. The Order's `mealFloor` does: before the first set amount that is not raw food
// (or after the last set amount) the raw food shipped is topped up to the floor from any raw food left, and a car still
// free at the end carries raw food left. An Order without a floor, every human and every recorded one, ships as before.
import { describe, expect, it } from 'vitest';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
import { projectedFreightPlan, transportShipments } from '@/engine/systems/logisticsSystem';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { emptyWarehouse, game, N1, N2, setTile, T } from './fixtures';

describe('FR-652 transportShipments with a meal floor', () => {
  it('without a floor a set amount is exact and the automatics follow in collection order (FR-389, unchanged)', () => {
    expect(transportShipments(4, { grain: 1, fruit: 3, cotton: 4 }, { grain: 2, fruit: 1, cotton: 4 })).toEqual({ grain: 1, fruit: 1, cotton: 2 });
    expect(transportShipments(2, { fruit: 3, wool: 4 }, { grain: 1, fruit: 1 })).toEqual({ fruit: 1, wool: 1 });
  });

  it('a food short of its set amount: the raw food is topped up to the floor from the plan\'s food left, before the mill\'s set amount', () => {
    expect(transportShipments(4, { grain: 1, fruit: 3, cotton: 4 }, { grain: 2, fruit: 1, cotton: 4 }, undefined, 3)).toEqual({ grain: 1, fruit: 2, cotton: 1 });
  });

  it('the floor met: the floor ships nothing more, the same as without it', () => {
    const plan = { grain: 2, fruit: 1, cotton: 4 };
    const collected = { grain: 2, fruit: 3, cotton: 4 };
    expect(transportShipments(4, collected, plan, undefined, 3)).toEqual(transportShipments(4, collected, plan));
    expect(transportShipments(4, collected, plan, undefined, 3)).toEqual({ grain: 2, fruit: 1, cotton: 1 });
  });

  it('the plan\'s foods first, then an automatic food in collection order', () => {
    expect(transportShipments(4, { fish: 2, cotton: 4 }, { grain: 2, cotton: 4 })).toEqual({ cotton: 4 });
    expect(transportShipments(4, { fish: 2, cotton: 4 }, { grain: 2, cotton: 4 }, undefined, 2)).toEqual({ fish: 2, cotton: 2 });
  });

  it('a plan of food only: the top-up comes after the last set amount, before the automatics', () => {
    expect(transportShipments(2, { fruit: 3, wool: 4 }, { grain: 1, fruit: 1 }, undefined, 2)).toEqual({ fruit: 2 });
  });

  it('a car the mill no longer needs carries food left at the end', () => {
    expect(transportShipments(8, { fruit: 7 }, { fruit: 5, cotton: 2 })).toEqual({ fruit: 5 });
    expect(transportShipments(8, { fruit: 7 }, { fruit: 5, cotton: 2 }, undefined, 5)).toEqual({ fruit: 7 });
  });

  it('never more than the cars or the collection', () => {
    expect(transportShipments(2, { grain: 0, fruit: 1, fish: 0 }, { grain: 3, cotton: 1 }, undefined, 3)).toEqual({ fruit: 1 });
    expect(transportShipments(1, { grain: 0, fruit: 3, cotton: 2 }, { grain: 2, cotton: 2 }, undefined, 2)).toEqual({ fruit: 1 });
  });

  // Codex task 70, the whole class: while what arrives leaves the floor unmet, no use of a car other than raw food comes
  // first, whatever the kind. Two cars, a floor of 2, one of the two set Fish arrives and a Grain is left over. The towns
  // load before tile freight (FR-628), so their units lead the collection order.
  type Kind = [string, Record<string, number>, Record<string, number>, [string, number][] | undefined, Record<string, number>];
  it.each<Kind>([
    ['a mill\'s set amount', { fish: 2, timber: 2 }, { fish: 1, grain: 1, timber: 2 }, undefined, { fish: 1, timber: 1 }],
    ['an automatic raw commodity', { fish: 2 }, { horses: 2, fish: 1, grain: 1 }, undefined, { fish: 1, horses: 1 }],
    ['a town good\'s set amount', { fish: 2, lumber: 2 }, { lumber: 2, fish: 1, grain: 1 }, [['lumber', 2], ['fish', 1], ['grain', 1]], { fish: 1, lumber: 1 }],
    ['an automatic town good', { fish: 2 }, { lumber: 2, fish: 1, grain: 1 }, [['lumber', 1], ['lumber', 1], ['fish', 1], ['grain', 1]], { fish: 1, lumber: 1 }],
  ])('the floor unmet by what arrives comes before %s', (_, plan, collected, order, withoutFloor) => {
    expect(transportShipments(2, collected, plan, order)).toEqual(withoutFloor);
    expect(transportShipments(2, collected, plan, order, 2)).toEqual({ fish: 1, grain: 1 });
  });
});

describe('FR-652 the setTransportAllocations Order\'s meal floor', () => {
  const plan = (mealFloor?: number): Order => ({ kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 2, cotton: 1 }, ...(mealFloor !== undefined && { mealFloor }) });
  const apply = (state: GameState, order: Order) => {
    const { state: next, result } = tryApplyOrder(state, order);
    expect(result).toEqual({ ok: true });
    return next;
  };

  it('an Order without a floor leaves no trace, so a recorded Order from before FR-652 replays to the same state', () => {
    const state = apply(game(), plan());
    expect(state).not.toHaveProperty('transportMealFloorByNation');
    expect(state.transportAllocationsByNation?.[N1]).toEqual({ grain: 2, cotton: 1 });
  });

  it('the floor is the nation\'s until its next Order, and an Order without one (a human\'s) clears it', () => {
    const floored = apply(game(), plan(3));
    expect(floored.transportMealFloorByNation).toEqual({ [N1]: 3 });
    const other = apply(floored, { kind: 'setTransportAllocations', nationId: N2, allocations: {} });
    expect(other.transportMealFloorByNation).toEqual({ [N1]: 3 });
    expect(apply(other, plan()).transportMealFloorByNation).toEqual({});
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('a floor of %s is refused', floor => {
    expect(tryApplyOrder(game(), plan(floor)).result).toEqual({ ok: false, reason: 'invalid-amount' });
  });

  /** Testland's capital collects Fruit 2 (an orchard) and Grain 1 (a farm); two cars. */
  function farmAndOrchard(): GameState {
    let state = game();
    for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
    state = setTile(state, T.farm1, { resource: { type: ResourceType.Grain, level: 0 } });
    return emptyWarehouse(setTile(state, T.homeOrchard1, { resource: { type: ResourceType.Fruit, level: 1 } }), N1);
  }

  it('the forecasts ship under the floor of the plan in force, and a draft plan has none', () => {
    const order: Order = { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 2, fruit: 0, cotton: 1 }, mealFloor: 2 };
    const state = apply(farmAndOrchard(), order);
    expect(projectedFreightPlan(state, N1, 2).collected).toMatchObject({ grain: 1, fruit: 2 });
    // the Grain is one short of its set amount: the floor gives its car to a Fruit
    expect(projectedFreightPlan(state, N1, 2).shipments).toEqual({ grain: 1, fruit: 1 });
    expect(knownFreightPlan(state, N1, 2).shipments).toEqual({ grain: 1, fruit: 1 });
    expect(projectedFreightPlan(state, N1, 2, { ...order.allocations }).shipments).toEqual({ grain: 1 });
    expect(knownFreightPlan(state, N1, 2, { ...order.allocations }).shipments).toEqual({ grain: 1 });
  });
});
