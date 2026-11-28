import { describe, expect, it } from 'vitest';
import { GEMS_CASH_PER_UNIT, GOLD_CASH_PER_UNIT } from '@/definisions/cashValues';
import { planFinalTransport, priorityPlan, shippingWants } from '@/engine/ai/economy';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { freightAtLogistics } from '@/engine/systems/freightForecast';
import { projectedFreightPlan, projectedFreightSupply, rawFreightSupply } from '@/engine/systems/logisticsSystem';
import { resolveTurn, type TurnResult } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import type { NationController } from '@/types/Nation';
import { MaterialType, ResourceType } from '@/types/Resource';
import { deepFreeze, emptyWarehouse, game, N1, N2, nationOf, setBuilding, setIndustry, setTile, setTreasury, setWarehouse, stockOf, T } from './fixtures';

const towns = [
  { id: 'west', name: 'West', seatTileId: '2-1', timber: ['0-3', '1-3', '2-3', '3-3'], cotton: ['3-0', '3-1'] },
  { id: 'east', name: 'East', seatTileId: '1-0', timber: ['0-4', '1-4', '2-4', '3-4'], cotton: [] },
];

/** Two seats touch the capital. Their forests and cotton fields are outside its collection radius. */
function beforeUpgrade(cars: number, controller: NationController = 'human'): GameState {
  let state = game();
  for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
  for (const town of towns) {
    for (const id of town.timber) state = setTile(state, id, { provinceId: town.id, resource: { type: ResourceType.Timber, level: 0 } });
    for (const id of town.cotton) state = setTile(state, id, { provinceId: town.id, resource: { type: ResourceType.Cotton, level: 0 } });
    state = setTile(state, town.seatTileId, { provinceId: town.id });
  }
  state = setTile(state, towns[0].seatTileId, { resource: { type: ResourceType.Grain, level: 0 } });
  state = setTile(state, towns[1].seatTileId, { hasRiver: true });
  state = setBuilding(setBuilding(state, N1, 'furnitureFactory', { capacity: 8 }), N1, 'clothingFactory', { capacity: 4 });
  const owner = nationOf(state, N1);
  const warehouse = { ...owner.warehouse };
  Reflect.deleteProperty(warehouse, 'furniture');
  const provinces = towns.map(t => ({
    id: t.id, name: t.name, ownerId: N1, seatTileId: t.seatTileId, tileIds: [t.seatTileId, ...t.timber, ...t.cotton],
  }));
  return {
    ...state, turn: 8, provinces,
    nations: state.nations.map(n => n.id === N1 ? {
      ...n, controller, warehouse, transportCapacity: cars,
      industry: { ...n.industry, workers: { untrained: 0, trained: 0, expert: 0 } },
    } : n),
    townProgress: Object.fromEntries(towns.map(t => [t.id, {
      ownerId: N1, connectedSettlements: 7,
      matured: { textile: t.cotton.length ? 1 : 0, wood: 1, metal: 0 },
      upgradeSettlements: { textile: 0, wood: 1, metal: 0 },
    }])),
  };
}

function resolve(state: GameState, plan?: Record<string, number>) {
  const result = resolveTurn(deepFreeze(state), plan ? { [N1]: [{ kind: 'setTransportAllocations', nationId: N1, allocations: plan }] } : {});
  expect(result.events.filter(e => e.type === 'order-rejected')).toEqual([]);
  return result;
}

const receipts = (result: TurnResult) => result.events.filter(e => e.type === 'town-receipt');
const line = (commodity: string, offered: number, delivered: number) => ({ commodity, offered, delivered });
const expectedReceipts = (fabric: number, westLumber: number, eastLumber: number, westFurniture: number, eastFurniture: number, turn = 8) => [
  { type: 'town-receipt', nationId: N1, turn, provinceId: 'west', seatTileId: '2-1',
    lines: [line('fabric', 1, fabric), line('lumber', 2, westLumber), line('furniture', 1, westFurniture)] },
  { type: 'town-receipt', nationId: N1, turn, provinceId: 'east', seatTileId: '1-0',
    lines: [line('lumber', 2, eastLumber), line('furniture', 1, eastFurniture)] },
];

const tracked = ['grain', 'fish', 'fabric', 'lumber', 'furniture'];
const stockDeltas = (before: GameState, after: GameState) =>
  Object.fromEntries(tracked.map(k => [k, stockOf(after, N1, k) - stockOf(before, N1, k)]));

describe('FR-621/622 shared town freight through the real turn phases', () => {
  it.each(['human', 'scripted'] as const)('ships all raw, fish and both newly upgraded town bundles once for a %s owner', controller => {
    const state = beforeUpgrade(12, controller);
    expect(nationOf(state, N1).warehouse).not.toHaveProperty('furniture');
    const result = resolve(state);
    expect(stockDeltas(state, result.state)).toEqual({ grain: 1, fish: 1, fabric: 1, lumber: 4, furniture: 2 });
    expect(receipts(result)).toEqual(expectedReceipts(1, 2, 2, 1, 1));
    expect(stockOf(result.state, N2, 'furniture')).toBe(stockOf(state, N2, 'furniture'));
    expect(resolve(state)).toEqual(result);
  });

  it('FR-628 loads both towns’ bundles in province and chain order before automatic raw and Fish freight', () => {
    // Grain and Fish alone would fill both cars. The towns take them, the first province’s material first.
    const scarce = beforeUpgrade(2);
    const first = resolve(scarce);
    const towns = { grain: 0, fish: 0, fabric: 1, lumber: 1, furniture: 0 };
    expect(stockDeltas(scarce, first.state)).toEqual(towns);
    expect(receipts(first)).toEqual(expectedReceipts(1, 1, 0, 0, 0));
    expect(projectedFreightPlan(scarce, N1, 2).shipments).toEqual({ fabric: 1, lumber: 1 });
    // With eight cars every town unit ships and the one car short falls on Fish, last in collection order.
    const short = beforeUpgrade(8);
    const second = resolve(short);
    expect(stockDeltas(short, second.state)).toEqual({ grain: 1, fish: 0, fabric: 1, lumber: 4, furniture: 2 });
    expect(receipts(second)).toEqual(expectedReceipts(1, 2, 2, 1, 1));
    expect(projectedFreightPlan(short, N1, 8).shipments).toEqual({ fabric: 1, lumber: 4, furniture: 2, grain: 1 });
  });

  it('uses a set lumber target across both towns first, then fills automatic town and raw freight in that order', () => {
    const state = beforeUpgrade(6);
    const plan = { lumber: 3, fabric: 0 };
    const result = resolve(state, plan);
    // FR-627/FR-628, Grain/Fish/Fabric/Lumber/Furniture: [1,1,0,3,1] → [1,0,0,3,2].
    // East's Furniture now takes Fish's car after the explicit Lumber target.
    expect(stockDeltas(state, result.state)).toEqual({ grain: 1, fish: 0, fabric: 0, lumber: 3, furniture: 2 });
    expect(receipts(result)).toEqual(expectedReceipts(0, 2, 1, 1, 1));
    expect(projectedFreightPlan(state, N1, 6, plan).shipments).toEqual({ lumber: 3, furniture: 2, grain: 1 });
  });

  it('FR-621 FR-628 sends the six automatic cars to West then East', () => {
    const state = beforeUpgrade(6);
    const result = resolve(state);
    // FR-627/FR-628, Grain/Fish/Fabric/Lumber/Furniture: [1,1,1,2,1] → [0,0,1,4,1].
    // East's two Lumber now take the cars that previously shipped Grain and Fish.
    expect(stockDeltas(state, result.state)).toEqual({ grain: 0, fish: 0, fabric: 1, lumber: 4, furniture: 1 });
    expect(receipts(result)).toEqual(expectedReceipts(1, 2, 2, 1, 0));
  });

  // FR-652: owner decision 2026-11-27 ("Yes, lower to 14") shipped the protein reservation, so both tests run.
  // It costs FR-545 one win (15/24 -> 14/24, seed 24); see FR-545 and FR-652.
  it('FR-628 reserves the last car for missing protein and feeds all four computer workers', () => {
    let state = beforeUpgrade(1, 'scripted');
    state = setTile(state, towns[0].seatTileId, { resource: undefined });
    state = emptyWarehouse(state, N1, { grain: 2, fruit: 1 });
    state = setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained: 4, trained: 0, expert: 0 } });
    expect(rawFreightSupply(state, N1)).toEqual({ fish: 1 });
    const orders = scriptedPlayer(deepFreeze(state), N1);
    const result = resolveTurn(state, { [N1]: orders });
    expect(result.events.filter(e => e.type === 'order-rejected')).toEqual([]);
    expect(result.events).toContainEqual({ type: 'workers-fed', nationId: N1, fed: 4, sick: 0, starved: 0 });
    expect(receipts(result)).toEqual(expectedReceipts(0, 0, 0, 0, 0));
  });

  it('FR-628 uses one Livestock and one Fish before filling a Grain buffer with the two cars', () => {
    let state = beforeUpgrade(2, 'scripted');
    state = setTile(state, T.mountains1, { resource: { type: ResourceType.Livestock, level: 0 } });
    state = emptyWarehouse(state, N1, { grain: 4, fruit: 2 });
    state = setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained: 8, trained: 0, expert: 0 } });
    expect(rawFreightSupply(state, N1)).toEqual({ livestock: 1, grain: 1, fish: 1 });
    const orders = scriptedPlayer(deepFreeze(state), N1);
    const result = resolveTurn(state, { [N1]: orders });
    expect(result.events).toContainEqual({ type: 'workers-fed', nationId: N1, fed: 8, sick: 0, starved: 0 });
  });

  it('FR-628 keeps the town car when Canned Food already covers the protein slot', () => {
    let state = beforeUpgrade(1, 'scripted');
    state = setTile(state, towns[0].seatTileId, { resource: undefined });
    state = emptyWarehouse(state, N1, { grain: 2, fruit: 1, cannedFood: 1 });
    state = setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained: 4, trained: 0, expert: 0 } });
    const orders = scriptedPlayer(deepFreeze(state), N1);
    const result = resolveTurn(state, { [N1]: orders });
    expect(result.events).toContainEqual({ type: 'workers-fed', nationId: N1, fed: 4, sick: 0, starved: 0 });
    expect(receipts(result)).toEqual(expectedReceipts(1, 0, 0, 0, 0));
  });

  // FR-652 "its confirmed food production": the final plan reads the warehouse that this turn's Canned Food run leaves and
  // counts the cans it makes. The scripted run cans only above a meal, so these views give the run themselves.
  const cannedRun = { kind: 'setProduction', nationId: N1, building: 'foodProcessing', output: MaterialType.CannedFood, amount: 2 } as const;
  function finalPlanWithCanning(state: GameState) {
    const accepted = tryApplyOrder(deepFreeze(state), cannedRun);
    expect(accepted.result).toEqual({ ok: true });
    const orders: Order[] = [cannedRun];
    planFinalTransport(state, accepted.state, N1, order => (orders.push(order), true));
    const plans = orders.flatMap(o => o.kind === 'setTransportAllocations' ? [o.allocations] : []);
    expect(plans).toHaveLength(1);
    return { orders, allocations: plans[0] };
  }

  it('FR-652 counts the cans of a confirmed Canned Food run, so the town keeps its car', () => {
    // 8 workers eat 4 grain, 2 fruit and 2 meat. The run takes 2 grain, 1 fruit and the only Livestock and makes 2 cans,
    // which feed both meat slots. Read from the warehouse alone, one meat slot looks unfed and Fish takes the car.
    let state = beforeUpgrade(1, 'scripted');
    state = setTile(state, towns[0].seatTileId, { resource: undefined });
    state = emptyWarehouse(state, N1, { grain: 6, fruit: 3, livestock: 1 });
    state = setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained: 8, trained: 0, expert: 0 } });
    expect(rawFreightSupply(state, N1)).toEqual({ fish: 1 });
    const { orders, allocations } = finalPlanWithCanning(state);
    expect(allocations).not.toHaveProperty('fish');
    expect(allocations).toMatchObject({ fabric: 1 });
    const result = resolveTurn(deepFreeze(state), { [N1]: orders });
    expect(result.events.filter(e => e.type === 'order-rejected')).toEqual([]);
    expect(result.events).toContainEqual({ type: 'workers-fed', nationId: N1, fed: 8, sick: 0, starved: 0 });
    expect(receipts(result)).toEqual(expectedReceipts(1, 0, 0, 0, 0));
  });

  it('FR-652 reserves the cars when a confirmed Canned Food run takes the meal’s own food', () => {
    // 4 workers eat 2 grain, 1 fruit and 1 meat, exactly the warehouse. The run takes all four and makes 2 cans, so two
    // slots need this turn's Grain and Fish. Read from the warehouse alone, the meal looks covered and a town takes a car.
    let state = beforeUpgrade(2, 'scripted');
    state = emptyWarehouse(state, N1, { grain: 2, fruit: 1, livestock: 1 });
    state = setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained: 4, trained: 0, expert: 0 } });
    expect(rawFreightSupply(state, N1)).toEqual({ grain: 1, fish: 1 });
    const { orders, allocations } = finalPlanWithCanning(state);
    expect(Object.entries(allocations).slice(0, 2)).toEqual([['grain', 1], ['fish', 1]]);
    expect(allocations).not.toHaveProperty('fabric');
    const result = resolveTurn(deepFreeze(state), { [N1]: orders });
    expect(result.events.filter(e => e.type === 'order-rejected')).toEqual([]);
    expect(result.events).toContainEqual({ type: 'workers-fed', nationId: N1, fed: 4, sick: 0, starved: 0 });
    expect(receipts(result)).toEqual(expectedReceipts(0, 0, 0, 0, 0));
  });

  it('FR-652 keeps priorityPlan’s Order when the normal shipment already carries the missing Grain', () => {
    // One grain slot is open and the collected Grain can fill it. The Grain want ships it in priorityPlan's plan, so the
    // reservation must not replace that plan (Task 60 trap: reserving anyway displaced the mills' freight).
    let state = beforeUpgrade(2, 'scripted');
    state = emptyWarehouse(state, N1, { grain: 1, fruit: 1, livestock: 1 });
    state = setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained: 4, trained: 0, expert: 0 } });
    expect(rawFreightSupply(state, N1)).toEqual({ grain: 1, fish: 1 });
    const { collected, offers } = freightAtLogistics(state, N1);
    const orders: Order[] = [];
    planFinalTransport(state, state, N1, order => (orders.push(order), true));
    const normal = priorityPlan(2, collected, shippingWants(state, N1), offers);
    expect(normal).toMatchObject({ grain: 4, fabric: 1 });
    expect(orders).toEqual([{ kind: 'setTransportAllocations', nationId: N1, allocations: normal }]);
    const result = resolveTurn(deepFreeze(state), { [N1]: orders });
    expect(result.events).toContainEqual({ type: 'workers-fed', nationId: N1, fed: 4, sick: 0, starved: 0 });
    expect(receipts(result)).toEqual(expectedReceipts(1, 0, 0, 0, 0));
  });

  // FR-627/FR-628 (Task 60): explicit targets fabric 1 -> 1, lumber 4 -> 2, furniture 2 -> 1; the old planner asked for both towns' whole output.
  it('FR-628 gives West its Furniture before reserving a fourth car for East’s Lumber', () => {
    const state = deepFreeze(beforeUpgrade(4, 'scripted'));
    const orders = scriptedPlayer(state, N1).filter(o => o.kind === 'setTransportAllocations');
    expect(orders).toHaveLength(2);
    for (const order of orders) {
      const result = resolve(state, order.allocations);
      expect(receipts(result)).toEqual(expectedReceipts(1, 2, 0, 1, 0));
      expect(order.allocations).toMatchObject({ fabric: 1, lumber: 2, furniture: 1 });
    }
  });

  it('FR-628 forecasts a confirmed Furniture Factory expansion in the final freight plan', () => {
    let state = beforeUpgrade(2, 'scripted');
    state = setBuilding(setBuilding(state, N1, 'clothingFactory', { capacity: 0 }), N1, 'furnitureFactory', { capacity: 2 });
    state = setBuilding(state, N1, 'lumberMill', { capacity: 1 });
    state = setTile(state, T.mountains1, { resource: { type: ResourceType.Timber, level: 1 } });
    state = setWarehouse(state, N1, { timber: 3, lumber: 2, steel: 2 });
    const expansion = { kind: 'expandBuilding', nationId: N1, building: 'furnitureFactory' } as const;
    const accepted = tryApplyOrder(deepFreeze(state), expansion);
    expect(accepted.result).toEqual({ ok: true });
    const orders: Order[] = [expansion];
    planFinalTransport(state, accepted.state, N1, order => (orders.push(order), true));
    const result = resolveTurn(state, { [N1]: orders });
    expect(result.events.filter(e => e.type === 'order-rejected')).toEqual([]);
    expect(result.events).toContainEqual({ type: 'building-expanded', nationId: N1, building: 'furnitureFactory', capacity: 4 });
    expect(receipts(result).map(e => [e.provinceId, e.lines])).toEqual([
      ['west', [line('lumber', 1, 1)]], ['east', [line('lumber', 1, 0)]],
    ]);
    expect(stockOf(result.state, N1, 'timber') - stockOf(state, N1, 'timber')).toBe(1);
  });

  it('FR-628 an explicit raw allocation still ships before every town', () => {
    const state = beforeUpgrade(2);
    const plan = { fish: 1, grain: 1 };
    const result = resolve(state, plan);
    expect(stockDeltas(state, result.state)).toEqual({ grain: 1, fish: 1, fabric: 0, lumber: 0, furniture: 0 });
    expect(receipts(result)).toEqual(expectedReceipts(0, 0, 0, 0, 0));
    expect(projectedFreightPlan(state, N1, 2, plan).shipments).toEqual({ fish: 1, grain: 1 });
  });

  it('FR-628 a zero target still blocks a town commodity or a raw one when the towns go first', () => {
    const scarce = beforeUpgrade(2);
    const blocked = resolve(scarce, { fabric: 0 });
    expect(stockDeltas(scarce, blocked.state)).toEqual({ grain: 0, fish: 0, fabric: 0, lumber: 2, furniture: 0 });
    expect(receipts(blocked)).toEqual(expectedReceipts(0, 2, 0, 0, 0));
    const ample = beforeUpgrade(12);
    const plan = { grain: 0, lumber: 0 };
    const result = resolve(ample, plan);
    expect(stockDeltas(ample, result.state)).toEqual({ grain: 0, fish: 1, fabric: 1, lumber: 0, furniture: 2 });
    expect(receipts(result)).toEqual(expectedReceipts(1, 0, 0, 1, 1));
    expect(projectedFreightPlan(ample, N1, 12, plan).shipments).toEqual({ fabric: 1, furniture: 2, fish: 1 });
  });

  it('FR-628 a computer owner with scarce cars plans its own towns after its mill’s need and before ordinary freight', () => {
    // Two timber next to the capital, first in collection order. The lumber mill needs one. Before FR-628 the plan's
    // fill of the spare car set timber to 2, and that explicit amount took both cars ahead of the towns.
    let state = beforeUpgrade(2, 'scripted');
    state = setTile(state, T.mountains1, { resource: { type: ResourceType.Timber, level: 1 } });
    state = setWarehouse(setBuilding(state, N1, 'lumberMill', { capacity: 1 }), N1, { timber: 3 });
    expect(rawFreightSupply(state, N1)).toEqual({ timber: 2, grain: 1, fish: 1 });
    // Only the freight plan, so its trade and production Orders cannot move the warehouse figures.
    const orders = scriptedPlayer(deepFreeze(state), N1).filter(o => o.kind === 'setTransportAllocations');
    expect(orders.length).toBeGreaterThan(0);
    const result = resolveTurn(deepFreeze(state), { [N1]: orders });
    expect(result.events.filter(e => e.type === 'order-rejected')).toEqual([]);
    expect(receipts(result)).toEqual(expectedReceipts(1, 0, 0, 0, 0));
    expect(stockDeltas(state, result.state)).toEqual({ grain: 0, fish: 0, fabric: 1, lumber: 0, furniture: 0 });
    expect(stockOf(result.state, N1, 'timber') - stockOf(state, N1, 'timber')).toBe(1);
  });

  it('reserves cars for furniture and skips explicitly zero lumber even with cars to spare', () => {
    const scarce = beforeUpgrade(1);
    const result = resolve(scarce, { furniture: 1, lumber: 0 });
    expect(stockDeltas(scarce, result.state)).toEqual({ grain: 0, fish: 0, fabric: 0, lumber: 0, furniture: 1 });
    expect(receipts(result)).toEqual(expectedReceipts(0, 0, 0, 1, 0));
    const ample = beforeUpgrade(12);
    const capped = resolve(ample, { lumber: 0, furniture: 1 });
    expect(stockDeltas(ample, capped.state)).toEqual({ grain: 1, fish: 1, fabric: 1, lumber: 0, furniture: 1 });
  });

  it('records zero deliveries and discards that turn’s output when capacity returns', () => {
    const state = beforeUpgrade(0);
    const stopped = resolve(state);
    expect(stockDeltas(state, stopped.state)).toEqual({ grain: 0, fish: 0, fabric: 0, lumber: 0, furniture: 0 });
    expect(receipts(stopped)).toEqual(expectedReceipts(0, 0, 0, 0, 0));
    const reopened = { ...stopped.state, nations: stopped.state.nations.map(n => n.id === N1 ? { ...n, transportCapacity: 12 } : n) };
    const next = resolve(reopened);
    expect(stockDeltas(reopened, next.state)).toEqual({ grain: 1, fish: 1, fabric: 1, lumber: 4, furniture: 2 });
    expect(receipts(next)).toEqual(expectedReceipts(1, 2, 2, 1, 1, 9));
  });

  it('ships gold and gems straight to cash using the same cars as town goods', () => {
    let state = beforeUpgrade(3);
    state = setTile(state, '0-1', { resource: { type: ResourceType.Gold, level: 1, discovered: true } });
    state = setTile(state, '1-2', { resource: { type: ResourceType.Gems, level: 1, discovered: true } });
    const result = resolve(state, { gold: 1, gems: 1, furniture: 1 });
    expect(nationOf(result.state, N1).treasury - nationOf(state, N1).treasury).toBe(GOLD_CASH_PER_UNIT + GEMS_CASH_PER_UNIT);
    for (const key of ['gold', 'gems']) expect(stockOf(result.state, N1, key)).toBe(stockOf(state, N1, key));
    expect(receipts(result)).toEqual(expectedReceipts(0, 0, 0, 1, 0));
  });

  it('FR-625 forecasts the owner’s next settlement repeatedly without advancing or crediting it', () => {
    const state = deepFreeze(beforeUpgrade(12));
    const expected = { grain: 1, fish: 1, fabric: 1, lumber: 4, furniture: 2 };
    expect(projectedFreightSupply(state, N1)).toEqual(expected);
    expect(projectedFreightSupply(state, N1)).toEqual(expected);
    expect(projectedFreightSupply(state, N2)).toEqual({});
    expect(state.townProgress!.west.connectedSettlements).toBe(7);
    expect(stockDeltas(state, resolve(state).state)).toEqual(expected);
  });
});
