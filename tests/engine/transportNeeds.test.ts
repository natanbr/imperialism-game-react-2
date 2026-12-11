// J14 (FR-1137, FR-1138): the Transport rows' figures as an engine query: stock, use per turn, haul per turn, urgency.
import { describe, expect, it } from 'vitest';
import { transportNeeds, transportUrgency } from '@/engine/industry/transportNeeds';
import type { GameState } from '@/types/GameState';
import { applyOrder } from '@/engine';
import { continent } from './armyFixtures';
import { emptyWarehouse, game, N1, setBuilding, setIndustry, setWarehouse } from './fixtures';

const NO_WORKERS = { untrained: 0, trained: 0, expert: 0 };

/** A nation with no workers, nothing in stock and every standing order cleared. */
function quiet(): GameState {
  let s = emptyWarehouse(game(), N1);
  s = setIndustry(s, N1, { workers: { ...NO_WORKERS }, sick: { ...NO_WORKERS }, training: { ...NO_WORKERS }, recruits: 0 });
  const buildings = s.nations.find(n => n.id === N1)!.industry.buildings;
  for (const name of Object.keys(buildings) as (keyof typeof buildings)[]) s = setBuilding(s, N1, name, { orders: {} });
  return s;
}

describe('FR-1137 use per turn', () => {
  it('counts the inputs of the standing orders, capped by the building\'s capacity', () => {
    let s = quiet();
    s = setBuilding(s, N1, 'steelMill', { capacity: 3, orders: { steel: 5 } });
    s = setBuilding(s, N1, 'lumberMill', { capacity: 4, orders: { lumber: 1, paper: 1 } });
    const rows = transportNeeds(s, N1, {});
    expect(rows.coal.use).toBe(3);
    expect(rows.ironOre.use).toBe(3);
    expect(rows.timber.use).toBe(4);
  });

  it('counts the workers\' meal: grain, fruit and livestock-or-fish in groups of four', () => {
    const s = setIndustry(quiet(), N1, { workers: { untrained: 6, trained: 1, expert: 1 } });
    const rows = transportNeeds(s, N1, {});
    expect(rows.grain.use).toBe(4);
    expect(rows.fruit.use).toBe(2);
    expect((rows.livestock?.use ?? 0) + (rows.fish?.use ?? 0)).toBe(2);
  });

  it('splits a mixed input as production takes it: the larger stock plus haul first, a shortfall on the larger', () => {
    let s = setBuilding(quiet(), N1, 'textileMill', { capacity: 4, orders: { fabric: 4 } });
    s = emptyWarehouse(s, N1, { cotton: 1, wool: 2 });
    let rows = transportNeeds(s, N1, { cotton: 4 });
    // 8 cotton-or-wool: cotton has 5 (1 + 4 hauled), wool 2; cotton first, then wool, the last unit short on cotton
    expect([rows.cotton.use, rows.wool.use]).toEqual([6, 2]);
    rows = transportNeeds(emptyWarehouse(s, N1), N1, {});
    expect([rows.cotton.use, rows.wool.use ?? 0]).toEqual([8, 0]);
  });

  it('nets what the capital\'s own mills make: the steel made covers the metal works', () => {
    let s = setBuilding(quiet(), N1, 'steelMill', { capacity: 4, orders: { steel: 2 } });
    s = setBuilding(s, N1, 'metalWorks', { capacity: 4, orders: { hardware: 2 } });
    expect(transportNeeds(s, N1, {}).steel?.use ?? 0).toBe(2);
    s = setBuilding(s, N1, 'steelMill', { capacity: 4, orders: { steel: 4 } });
    expect(transportNeeds(s, N1, {}).steel?.use ?? 0).toBe(0);
  });

  it('does not count the horses the Armoury\'s recruits take: a recruit plan leaves horses at no use', () => {
    const base = setWarehouse(continent(), N1, { armaments: 3, horses: 4 });
    const s = applyOrder(base, { kind: 'setRecruitment', nationId: N1, regiment: 'hussars', count: 1 });
    expect(s.nations.find(n => n.id === N1)!.warehouse.horses).toBe(3); // the order took a horse at once
    expect(transportNeeds(s, N1, {}).horses?.use ?? 0).toBe(0);
  });

  it('reads stock from the warehouse and haul from the shipments given', () => {
    const s = emptyWarehouse(quiet(), N1, { coal: 3 });
    expect(transportNeeds(s, N1, { coal: 2 }).coal).toMatchObject({ stock: 3, use: 0, haul: 2 });
  });
});

describe('FR-1138 urgency', () => {
  it('short when use exceeds haul by more than the stock, drawing when the stock covers the gap, none otherwise', () => {
    expect(transportUrgency(3, 4, 2)).toBe('drawing');
    expect(transportUrgency(2, 4, 2)).toBe('drawing');
    expect(transportUrgency(1, 4, 2)).toBe('short');
    expect(transportUrgency(0, 4, 4)).toBeUndefined();
    expect(transportUrgency(0, 0, 0)).toBeUndefined();
  });

  it('a row carries its urgency', () => {
    let s = setBuilding(quiet(), N1, 'steelMill', { capacity: 4, orders: { steel: 4 } });
    s = emptyWarehouse(s, N1, { coal: 1, ironOre: 3 });
    const rows = transportNeeds(s, N1, { coal: 2, ironOre: 1 });
    expect(rows.coal.urgency).toBe('short');
    expect(rows.ironOre.urgency).toBe('drawing');
  });
});
