// FR-1171 to FR-1178 (roadmap J1, OC-03; rules 06 §3, 08 §6, 09): the Paddlewheeler and the Freighter, then the later
// warships, each with its technology; steel and coal charged; the technology texts name them; a captured steamer.
// Costs and holds the rules do not give are inferred (gaps D2, H7) and pinned here as the requirement rows state them.
import { describe, expect, it } from 'vitest';
import { SHIPS, WARSHIPS } from '@/definisions/ships';
import { technologyById } from '@/definisions/technologies';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { tradeCapacityOf } from '@/engine/market/market';
import type { GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { blockadedPort, frigate } from './blockadeFixture';
import { N1, N2, nationOf, setPair, setTechnologies, setWarehouse } from './fixtures';

type ShipKey = Extract<Order, { kind: 'setShipyard' }>['ship'];
const build = (ship: ShipKey, count: number): Order => ({ kind: 'setShipyard', nationId: N1, ship, count });
const NONE = { armaments: 0, lumber: 0, fabric: 0, steel: 0, coal: 0 };
const merchantStart = () => setWarehouse(setTechnologies(newGame({ seed: 1 }), N1), N1, NONE);
const warStart = () => setWarehouse(setTechnologies(newGame({ seed: 1, world: 'continent' }), N1), N1, NONE);
const stock = (s: GameState) => {
  const w = nationOf(s, N1).warehouse as Record<string, number>;
  return { armaments: w.armaments, lumber: w.lumber, fabric: w.fabric, steel: w.steel, coal: w.coal };
};

describe('FR-1171 the Paddlewheeler', () => {
  it('needs Paddlewheels, costs 6 lumber + 2 steel + 10 coal, refunds on cancel, and adds 8 holds next turn', () => {
    const cost = { lumber: 6, steel: 2, coal: 10 };
    const without = setWarehouse(merchantStart(), N1, cost);
    expect(validateOrder(without, build('paddlewheeler', 1))).toEqual({ ok: false, reason: 'missing-technology', techId: 'paddlewheels' });
    const s = setTechnologies(without, N1, 'paddlewheels');
    const queued = tryApplyOrder(s, build('paddlewheeler', 1));
    expect(queued.result).toEqual({ ok: true });
    expect(stock(queued.state)).toEqual(NONE);
    expect(stock(tryApplyOrder(queued.state, build('paddlewheeler', 0)).state)).toEqual({ ...NONE, ...cost });
    expect(tradeCapacityOf(queued.state, N1).holds).toBe(4);
    const delivered = resolveTurn(queued.state, {}).state;
    expect(nationOf(delivered, N1).merchantMarine.ships).toMatchObject({ indiaman: 1, paddlewheeler: 1 });
    expect(tradeCapacityOf(delivered, N1).holds).toBe(12);
  });

  it('is refused with a steel short', () => {
    const s = setWarehouse(setTechnologies(merchantStart(), N1, 'paddlewheels'), N1, { lumber: 6, steel: 1, coal: 10 });
    expect(validateOrder(s, build('paddlewheeler', 1))).toEqual({ ok: false, reason: 'insufficient-resources' });
  });
});

describe('FR-1172 the Freighter', () => {
  it('needs Marine Engineering, costs 8 steel + 10 coal (inferred) and adds 12 holds (inferred)', () => {
    expect(SHIPS.freighter).toMatchObject({ name: 'Freighter', holds: 12, lumber: 0, fabric: 0, steel: 8, coal: 10, requiredTechnology: 'marineEngineering' });
    const without = setWarehouse(merchantStart(), N1, { steel: 8, coal: 10 });
    expect(validateOrder(without, build('freighter', 1))).toEqual({ ok: false, reason: 'missing-technology', techId: 'marineEngineering' });
    const queued = tryApplyOrder(setTechnologies(without, N1, 'marineEngineering'), build('freighter', 1));
    expect(queued.result).toEqual({ ok: true });
    expect(stock(queued.state)).toEqual(NONE);
    expect(tradeCapacityOf(resolveTurn(queued.state, {}).state, N1).holds).toBe(16);
  });
});

/** Rules 08 §6: FRP, RNG, ARM, HULL, BATT MV, Speed; the technology; the cost (Raider documented, the rest inferred). */
const LATER = [
  ['raider', 'Raider', 'paddlewheels', [3, 7, 20, 30, 7, 5], { armaments: 3, lumber: 6, coal: 10 }],
  ['ironclad', 'Ironclad', 'advancedIronWorking', [5, 8, 55, 50, 5, 3], { armaments: 5, lumber: 4, steel: 4, coal: 10 }],
  ['armouredCruiser', 'Armoured Cruiser', 'marineEngineering', [6, 9, 50, 40, 8, 6], { armaments: 6, steel: 6, coal: 10 }],
  ['advancedIronclad', 'Advanced Ironclad', 'steelArmourPlate', [10, 10, 60, 70, 6, 4], { armaments: 8, steel: 8, coal: 10 }],
  ['battleCruiser', 'Battle Cruiser', 'improvedRangeFinding', [18, 13, 55, 90, 9, 6], { armaments: 10, steel: 10, coal: 10 }],
  ['dreadnought', 'Dreadnought', 'improvedRangeFinding', [20, 13, 70, 115, 7, 5], { armaments: 12, steel: 12, coal: 10 }],
] as const;

describe('FR-1173, FR-1174 the later warships', () => {
  it.each(LATER)('%s carries the manual\'s stats and costs exactly its materials', (key, name, tech, stats, cost) => {
    const [firepower, range, armour, hull, battleMove, speed] = stats;
    expect(WARSHIPS[key]).toMatchObject({ type: key, name, firepower, range, armour, hull, battleMove, speed, requiredTechnology: tech,
      ...NONE, ...cost });
    const without = setWarehouse(warStart(), N1, cost);
    expect(validateOrder(without, build(key, 1))).toEqual({ ok: false, reason: 'missing-technology', techId: tech });
    const s = setTechnologies(without, N1, tech);
    const queued = tryApplyOrder(s, build(key, 1));
    expect(queued.result).toEqual({ ok: true });
    expect(stock(queued.state)).toEqual(NONE);
    expect(nationOf(queued.state, N1).pendingWarships).toEqual({ [key]: 1 });
    const squadron = resolveTurn(queued.state, {}).state.fleets.find(f => f.ownerNationId === N1 && !f.approach)!;
    expect(squadron.ships).toEqual([expect.objectContaining({ type: key, firepower, range, armour, hull, battleMove, speed, experience: 0 })]);
  });

  it('FR-1173 the Raider is fast and its 3 armaments are its landing allowance', () => {
    expect(WARSHIPS.raider.armaments).toBe(3);
    expect(WARSHIPS.raider.speed).toBeGreaterThan(WARSHIPS.frigate.speed);
  });
});

describe('FR-1175 steel and coal are checked and charged', () => {
  it('a coal short refuses the Raider; a Frigate leaves steel and coal untouched', () => {
    const s = setWarehouse(setTechnologies(warStart(), N1, 'paddlewheels'), N1, { armaments: 9, lumber: 9, fabric: 9, coal: 9, steel: 3 });
    expect(validateOrder(s, build('raider', 1))).toEqual({ ok: false, reason: 'insufficient-resources' });
    const frigateBuilt = tryApplyOrder(s, build('frigate', 1));
    expect(frigateBuilt.result).toEqual({ ok: true });
    expect(stock(frigateBuilt.state)).toEqual({ armaments: 7, lumber: 4, fabric: 7, steel: 3, coal: 9 });
  });

  it('a Frigate on a warehouse without steel or coal keys adds none', () => {
    const base = setWarehouse(warStart(), N1, { armaments: 2, lumber: 5, fabric: 2 });
    const bare: GameState = { ...base, nations: base.nations.map(n => {
      if (n.id !== N1) return n;
      const warehouse = { ...n.warehouse } as Record<string, number>;
      delete warehouse.steel;
      delete warehouse.coal;
      return { ...n, warehouse: warehouse as typeof n.warehouse };
    }) };
    const next = tryApplyOrder(bare, build('frigate', 1));
    expect(next.result).toEqual({ ok: true });
    expect(Object.keys(nationOf(next.state, N1).warehouse).sort()).toEqual(Object.keys(nationOf(bare, N1).warehouse).sort());
  });

  it('a pre-M16 save (shared technologyState) refuses every ship that needs a technology as an unknown target', () => {
    const s = setWarehouse(setTechnologies(warStart(), N1, 'paddlewheels', 'marineEngineering'), N1, { armaments: 99, lumber: 99, steel: 99, coal: 99 });
    const old = { ...s, technologyState: { technologies: [] } } as unknown as GameState;
    for (const ship of ['paddlewheeler', 'freighter', 'raider', 'armouredCruiser'] as const) {
      expect(validateOrder(old, build(ship, 1))).toEqual({ ok: false, reason: 'invalid-target' });
    }
  });
});

describe('FR-1176 the technology texts name their ships', () => {
  it('each of the five reads what it unlocks at the Shipyard', () => {
    expect(technologyById('paddlewheels')!.effect).toBe('Unlocks the Paddlewheeler (8 holds) and the Raider at the Shipyard.');
    expect(technologyById('advancedIronWorking')!.effect).toBe('Unlocks the Ironclad at the Shipyard.');
    expect(technologyById('steelArmourPlate')!.effect).toBe('Unlocks the Advanced Ironclad at the Shipyard.');
    expect(technologyById('marineEngineering')!.effect).toBe('Unlocks the Freighter and the Armoured Cruiser at the Shipyard.');
    expect(technologyById('improvedRangeFinding')!.effect).toBe('Unlocks the Battle Cruiser and the Dreadnought at the Shipyard.');
  });
});

describe('FR-1178 a captured merchant may be a steamer', () => {
  const PELLIS = 'minor-4';
  type Caught = Extract<GameEvent, { type: 'merchants-intercepted' }>;
  const buyCotton: Order = { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Cotton, amount: 2 };
  it('a blockader of a marine of Paddlewheelers only takes a Paddlewheeler', () => {
    const port = setPair(setPair(blockadedPort(), N1, PELLIS, { consulates: [N1] }), N2, PELLIS, { consulates: [N2] });
    const blockaded = withFleets(port, [frigate(N2, homeApproach(port, N1)!)]);
    const state: GameState = { ...blockaded, nations: blockaded.nations.map(n =>
      n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, ships: { paddlewheeler: 1 }, holds: 8 } } : n) };
    const captured = Array.from({ length: 200 }, (_, i) => resolveTurn(state, { [N1]: [buyCotton] }, i + 1).events)
      .flatMap(events => events.filter((e): e is Caught => e.type === 'merchants-intercepted'))
      .map(e => e.captured).filter(Boolean);
    expect(captured.length).toBeGreaterThan(0);
    expect(new Set(captured)).toEqual(new Set(['paddlewheeler']));
  });
});
