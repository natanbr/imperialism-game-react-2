// J19 (FR-1248 to FR-1250, FR-1252, FR-1253; OC-15): one transport cap for cotton and wool, one for livestock and fish.
// Rules 04 §4: wool and cotton share one slider [M p51]; the live pass showed fish and livestock sharing another.
import { describe, expect, it } from 'vitest';
import { transportNeeds } from '@/engine/industry/transportNeeds';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
import { transportShipments } from '@/engine/systems/logisticsSystem';
import { pairOf, splitPairHaul, TRANSPORT_PAIRS } from '@/engine/systems/transportPairs';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { emptyWarehouse, game, N1, setBuilding, setIndustry } from './fixtures';
import { runGame } from './sim/harness';

describe('FR-1248 a pair cap in the plan', () => {
  it('the two pairs, first member first', () => {
    expect(TRANSPORT_PAIRS).toEqual({ 'cotton+wool': ['cotton', 'wool'], 'livestock+fish': ['livestock', 'fish'] });
    expect([pairOf('wool'), pairOf('fish'), pairOf('grain')]).toEqual(['cotton+wool', 'livestock+fish', undefined]);
  });

  it('ships at most the pair\'s amount of both members together; neither member ships automatically', () => {
    const collected = { cotton: 4, wool: 4, timber: 3 };
    expect(transportShipments(15, collected, { 'cotton+wool': 3 })).toEqual({ cotton: 2, wool: 1, timber: 3 });
    expect(transportShipments(15, collected, { 'cotton+wool': 0 })).toEqual({ timber: 3 });
  });

  it('at the key\'s place in plan order: before the automatics, after the set amounts ahead of it', () => {
    const collected = { cotton: 4, wool: 2, timber: 3, coal: 3 };
    expect(transportShipments(5, collected, { timber: 3, 'cotton+wool': 6 })).toEqual({ timber: 3, cotton: 1, wool: 1 });
    expect(transportShipments(5, collected, { 'cotton+wool': 3, timber: 3 })).toEqual({ cotton: 2, wool: 1, timber: 2 });
  });

  it('without the key both members stay automatic, in collection order (FR-389 unchanged)', () => {
    expect(transportShipments(3, { cotton: 2, wool: 2 }, {})).toEqual({ cotton: 2, wool: 1 });
  });

  it('the dialog\'s forecast ships the pair as the logistics phase does', () => {
    const s: GameState = { ...newGame({ seed: 1 }), transportAllocationsByNation: { [N1]: { 'livestock+fish': 0 } } };
    const free = knownFreightPlan({ ...s, transportAllocationsByNation: {} }, N1, 15);
    expect((free.collected.livestock ?? 0) + (free.collected.fish ?? 0)).toBeGreaterThan(0);
    const { shipments } = knownFreightPlan(s, N1, 15);
    expect((shipments.livestock ?? 0) + (shipments.fish ?? 0)).toBe(0);
  });
});

describe('FR-1249 the shared haul splits by what is left to ship of each [inferred]', () => {
  it('in proportion, largest remainder, a tie to the first member', () => {
    expect(splitPairHaul(3, [4, 4])).toEqual([2, 1]);
    expect(splitPairHaul(4, [6, 2])).toEqual([3, 1]);
    expect(splitPairHaul(5, [1, 9])).toEqual([1, 4]);
    expect(splitPairHaul(1, [1, 1])).toEqual([1, 0]);
  });

  it('one member collected takes it all; never more of a member than is left; never more than both together', () => {
    expect(splitPairHaul(3, [0, 5])).toEqual([0, 3]);
    expect(splitPairHaul(9, [2, 3])).toEqual([2, 3]);
    expect(splitPairHaul(2, [0, 0])).toEqual([0, 0]);
    expect(transportShipments(15, { fish: 2 }, { 'livestock+fish': 5 })).toEqual({ fish: 2 });
  });
});

describe('FR-1250 old Orders keep their meaning; the computer plans as before', () => {
  it('a plan with member keys still caps each member on its own', () => {
    expect(transportShipments(15, { cotton: 4, wool: 4 }, { cotton: 1, wool: 3 })).toEqual({ cotton: 1, wool: 3 });
    expect(transportShipments(15, { livestock: 2, fish: 2 }, { fish: 0 })).toEqual({ livestock: 2 });
  });

  it('the computer\'s freight Orders hold no pair key', () => {
    const keys = new Set<string>();
    runGame({ seed: 1, human: 'idle', turns: 4, checkInvariants: false, observe: (registered) => {
      for (const nation of registered.nations) {
        if (nation.id === N1) continue;
        for (const key of Object.keys(registered.transportAllocationsByNation?.[nation.id] ?? {})) keys.add(key);
      }
    } });
    expect(keys.size).toBeGreaterThan(0);
    for (const key of keys) expect(Object.keys(TRANSPORT_PAIRS)).not.toContain(key);
  });
});

describe('FR-1252 the pair\'s figures summed', () => {
  const NO_WORKERS = { untrained: 0, trained: 0, expert: 0 };
  it('stock, use and haul are the members\' sums; the urgency comes from the sums', () => {
    let s = emptyWarehouse(game(), N1, { cotton: 1, wool: 2 });
    s = setIndustry(s, N1, { workers: { ...NO_WORKERS }, sick: { ...NO_WORKERS }, training: { ...NO_WORKERS }, recruits: 0 });
    const buildings = s.nations.find(n => n.id === N1)!.industry.buildings;
    for (const name of Object.keys(buildings) as (keyof typeof buildings)[]) s = setBuilding(s, N1, name, { orders: {} });
    s = setBuilding(s, N1, 'textileMill', { capacity: 8, orders: { fabric: 8 } });
    const rows = transportNeeds(s, N1, { cotton: 2, wool: 1 });
    expect(rows['cotton+wool']).toEqual({ stock: 3, use: 16, haul: 3, urgency: 'short' });
    const covered = transportNeeds(emptyWarehouse(s, N1, { cotton: 10, wool: 2 }), N1, { cotton: 2, wool: 1 });
    expect(covered['cotton+wool']).toEqual({ stock: 12, use: 16, haul: 3, urgency: 'short' });
    const drawing = transportNeeds(emptyWarehouse(s, N1, { cotton: 10, wool: 5 }), N1, { cotton: 2, wool: 1 });
    expect(drawing['cotton+wool']).toEqual({ stock: 15, use: 16, haul: 3, urgency: 'drawing' });
  });

  it('a pair nothing touches reads 0 / 0 / 0', () => {
    expect(transportNeeds(emptyWarehouse(game(), N1), N1, {})['livestock+fish']).toMatchObject({ stock: 0, haul: 0 });
  });
});

describe('FR-1253 the meal floor and the food pair', () => {
  it('a set food pair does not bring the top-up forward; the floor fills from the food left before a mill', () => {
    const collected = { grain: 1, livestock: 2, fish: 2, cotton: 4 };
    // The pair is raw food: the top-up waits for the first set amount that is not raw food (cotton), as for a set food
    expect(transportShipments(5, collected, { 'livestock+fish': 1, cotton: 4 }, undefined, 3)).toEqual({ livestock: 2, fish: 1, cotton: 2 });
    expect(transportShipments(5, collected, { 'livestock+fish': 1, cotton: 4 })).toEqual({ livestock: 1, cotton: 4 });
  });

  it('under a floor the pair\'s members may ship above its amount, as a set raw food may (FR-913)', () => {
    expect(transportShipments(6, { livestock: 2, fish: 2 }, { 'livestock+fish': 0 }, undefined, 3)).toEqual({ livestock: 2, fish: 2 });
  });
});
