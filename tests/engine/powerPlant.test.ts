// FR-685 to FR-687: the Power Plant turns Fuel into labour (rules 05 sections 1, 3, 6; gaps.md A9: 1 Fuel -> 1 labour,
// an assumption recorded on the roadmap).
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { validateOrder } from '@/engine/orders/validate';
import { applyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { labourOf, planProduction } from '@/engine/industry/productionPlan';
import { labourTotal } from '@/engine/industry/labour';
import type { GameState } from '@/types/GameState';
import { MaterialType } from '@/types/Resource';
import { emptyWarehouse, industryOf, N1, N2, nationOf, setIndustry, setTechnologies, stockOf } from './fixtures';

const withOil = (state: GameState = newGame(1)) => setTechnologies(state, N1, ...nationOf(state, N1).technologies ?? [], 'oilDrilling');
const reason = (state: GameState, order: Order) => {
  const r = validateOrder(state, order);
  return r.ok ? 'ok' : r.reason;
};
const plantOf = (state: GameState) => industryOf(state, N1).powerPlant;
const built = (capacity: number, fuel: number, stock: Record<string, number>) =>
  setIndustry(emptyWarehouse(withOil(), N1, stock), N1, { powerPlant: { capacity, pendingCapacity: 0, fuel } });

describe('FR-685 building and enlarging the Power Plant', () => {
  it('FR-685 a new game has no plant on either nation, and its state carries none', () => {
    const state = newGame(1);
    expect(state.nations.map(n => n.industry.powerPlant)).toEqual([undefined, undefined]);
  });

  it('FR-685 needs Oil Drilling', () => {
    expect(reason(newGame(1), { kind: 'expandPowerPlant', nationId: N1 })).toBe('invalid-target');
    expect(reason(withOil(), { kind: 'expandPowerPlant', nationId: N1 })).toBe('ok');
  });

  it('FR-685 the first step builds 1, paid with 1 Lumber and 1 Steel now; it works from next turn', () => {
    const start = emptyWarehouse(withOil(), N1, { lumber: 5, steel: 5 });
    const ordered = applyOrder(start, { kind: 'expandPowerPlant', nationId: N1 });
    expect(plantOf(ordered)).toEqual({ capacity: 0, pendingCapacity: 1, fuel: 0 });
    expect([stockOf(ordered, N1, MaterialType.Lumber), stockOf(ordered, N1, MaterialType.Steel)]).toEqual([4, 4]);
    const { state: next, events } = resolveTurn(ordered, {});
    expect(plantOf(next)).toEqual({ capacity: 1, pendingCapacity: 0, fuel: 0 });
    expect(events).toContainEqual({ type: 'power-plant-expanded', nationId: N1, capacity: 1 });
  });

  it('FR-685 steps follow the factory ladder 1, 2, 4, 8, 12, 16 and cost a point each', () => {
    let state = emptyWarehouse(withOil(), N1, { lumber: 30, steel: 30 });
    for (let i = 0; i < 6; i++) state = applyOrder(state, { kind: 'expandPowerPlant', nationId: N1 });
    expect(plantOf(state)?.pendingCapacity).toBe(16);
    expect(stockOf(state, N1, MaterialType.Lumber)).toBe(14);
  });

  it('FR-685 refuses steps it cannot pay for, and a cancel refunds this turn\'s last step', () => {
    const poor = emptyWarehouse(withOil(), N1, { lumber: 1, steel: 0 });
    expect(reason(poor, { kind: 'expandPowerPlant', nationId: N1 })).toBe('insufficient-resources');
    let state = emptyWarehouse(withOil(), N1, { lumber: 3, steel: 3 });
    state = applyOrder(state, { kind: 'expandPowerPlant', nationId: N1, delta: 2 });
    expect(plantOf(state)?.pendingCapacity).toBe(2);
    state = applyOrder(state, { kind: 'expandPowerPlant', nationId: N1, delta: -1 });
    expect(plantOf(state)?.pendingCapacity).toBe(1);
    expect(stockOf(state, N1, MaterialType.Lumber)).toBe(2);
    expect(reason(state, { kind: 'expandPowerPlant', nationId: N1, delta: -2 })).toBe('invalid-amount');
    expect(reason(state, { kind: 'expandPowerPlant', nationId: N1, delta: 0 })).toBe('invalid-amount');
  });
});

describe('FR-686 burning Fuel for labour', () => {
  it('FR-686 the order is a whole number up to the capacity in service', () => {
    const state = built(4, 0, { fuel: 10 });
    expect(reason(state, { kind: 'setPowerPlant', nationId: N1, fuel: 4 })).toBe('ok');
    expect(reason(state, { kind: 'setPowerPlant', nationId: N1, fuel: 5 })).toBe('limit-reached');
    expect(reason(state, { kind: 'setPowerPlant', nationId: N1, fuel: -1 })).toBe('invalid-amount');
    expect(reason(state, { kind: 'setPowerPlant', nationId: N1, fuel: 1.5 })).toBe('invalid-amount');
    expect(reason(withOil(), { kind: 'setPowerPlant', nationId: N1, fuel: 1 })).toBe('invalid-target');
    // No plant ordered: nothing to set, not even 0 (the state carries no plant until one is ordered)
    expect(reason(withOil(), { kind: 'setPowerPlant', nationId: N1, fuel: 0 })).toBe('invalid-target');
  });

  it('FR-686 lowering is allowed while the labour is free, refused once the power is committed', () => {
    const state = built(4, 4, { fuel: 10, lumber: 20, steel: 20 });
    expect(reason(state, { kind: 'setPowerPlant', nationId: N1, fuel: 3 })).toBe('ok');
    // Commit every unit of labour to freight cars (2 labour each), then try to take the power away.
    const free = labourOf(nationOf(state, N1), true).free;
    const busy = applyOrder(state, { kind: 'changeTransportCapacity', nationId: N1, delta: Math.floor(free / 2) });
    expect(labourOf(nationOf(busy, N1), true).free).toBeLessThan(2);
    expect(reason(busy, { kind: 'setPowerPlant', nationId: N1, fuel: 0 })).toBe('insufficient-labour');
  });

  it('FR-686 each Fuel burned adds 1 labour the same turn, counted in total and free labour', () => {
    const state = built(4, 3, { fuel: 10 });
    const nation = nationOf(state, N1);
    const workers = labourTotal(nation.industry);
    expect(labourOf(nation, true)).toMatchObject({ total: workers + 3, power: 3, free: workers + 3 });
  });

  it('FR-686 burns no more than the stock holds, and the fuel leaves the warehouse in production', () => {
    const state = built(4, 4, { fuel: 2 });
    expect(planProduction(nationOf(state, N1), { refinesOil: true })).toMatchObject({ fuelBurned: 2, power: 2 });
    const { state: next, events } = resolveTurn(state, {});
    expect(stockOf(next, N1, MaterialType.Fuel)).toBe(0);
    expect(events).toContainEqual({ type: 'power-generated', nationId: N1, fuel: 2, labour: 2 });
    expect(plantOf(next)?.fuel).toBe(4); // a standing order
  });

  it('FR-686 the power lets production run that the workers alone could not staff', () => {
    // 12 labour of workers; three more steel batches need 6 labour more than the steel mill alone leaves.
    const base = setIndustry(emptyWarehouse(withOil(), N1, { coal: 20, ironOre: 20, fuel: 6 }), N1, {
      buildings: { ...industryOf(withOil(), N1).buildings, steelMill: { capacity: 8, pendingCapacity: 0, orders: { steel: 8 } } },
    });
    const without = planProduction(nationOf(base, N1), { refinesOil: true }).made.steel ?? 0;
    const powered = setIndustry(base, N1, { powerPlant: { capacity: 8, pendingCapacity: 0, fuel: 6 } });
    const withPower = planProduction(nationOf(powered, N1), { refinesOil: true }).made.steel ?? 0;
    expect(withPower).toBeGreaterThan(without);
  });

  it('FR-686 in a real turn the power makes goods the workers alone could not', () => {
    const base = setIndustry(emptyWarehouse(withOil(), N1, { coal: 20, ironOre: 20, fuel: 6 }), N1, {
      buildings: { ...industryOf(withOil(), N1).buildings, steelMill: { capacity: 8, pendingCapacity: 0, orders: { steel: 8 } } },
    });
    const powered = setIndustry(base, N1, { powerPlant: { capacity: 8, pendingCapacity: 0, fuel: 6 } });
    const steel = (s: GameState) => stockOf(resolveTurn(s, {}).state, N1, MaterialType.Steel);
    expect(steel(powered)).toBeGreaterThan(steel(base));
  });

  it('FR-686 the plan does not change the warehouse, and Fuel the refinery makes this turn is not burned this turn', () => {
    const state = setIndustry(emptyWarehouse(withOil(), N1, { oil: 4, fuel: 0 }), N1, {
      buildings: { ...industryOf(withOil(), N1).buildings, refinery: { capacity: 2, pendingCapacity: 0, orders: { fuel: 2 } } },
      powerPlant: { capacity: 4, pendingCapacity: 0, fuel: 4 },
    });
    const before = structuredClone(nationOf(state, N1).warehouse);
    const plan = planProduction(nationOf(state, N1), { refinesOil: true });
    expect(nationOf(state, N1).warehouse).toEqual(before);
    expect(plan.fuelBurned).toBe(0);
    expect(plan.made.fuel).toBe(2);
  });

  it('FR-686 the computer and a nation without a plant are untouched', () => {
    const state = newGame(1);
    const plan = planProduction(nationOf(state, N2), { refinesOil: true });
    expect([plan.fuelBurned, plan.power]).toEqual([0, 0]);
    const next = resolveTurn(state, {}).state;
    expect(next.nations.map(n => n.industry.powerPlant)).toEqual([undefined, undefined]);
  });
});
