// FR-652 under FR-497 (Codex task 69 and its adversarial verify): the computer reserves freight cars for an uncovered meal
// on the supply its own forecast sees (`planFinalTransport` -> `planFreight`). It may not foresee another nation's
// private orders (FR-497), so a rival's fleet order can open or close a port at settlement and change what the hubs
// deliver. The requirement these tests check case by case: whatever arrives, the computer's freight keeps alive every
// worker that `priorityPlan`'s Order (the base 0751455 rule, no reservation) keeps alive (FR-652 records the measured
// rates of a randomized check). The first block runs the way the store's End Turn does: the rival's (human)
// order through `tryApplyOrder`, then `computerOrders` on that state, then `resolveTurn`. The second block changes the
// supply behind the computer's back (a tile's resource) and settles the turn under its Order and under priorityPlan's.
// The third block: the computer's final forecast counts only the jobs its own workers hold, as the human forecast does
// (`ownWork`, tests/engine/freightForecast.test.ts), so a due job naming a rival's farmer in an edited save changes nothing.
import { describe, expect, it } from 'vitest';
import { collectedAtLogistics, priorityPlan, shippingWants } from '@/engine/ai/economy';
import { computerOrders } from '@/engine/ai/players';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
import type { GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { TerrainType } from '@/types/Tile';
import { WorkerType } from '@/types/Workers';
import { blockadedPort, deliveredAtLogistics, fleetOf, frigate, SOUTH_EAST } from './blockadeFixture';
import { deepFreeze, emptyWarehouse, game, N1, N2, nationOf, put, setBuilding, setIndustry, setPair, setTile, setTreasury, T } from './fixtures';

/** Testland (nation-1) is the computer here, Valdoria (nation-2) the human whose Frigate holds or leaves the blockade. */
const withComputer = (state: GameState, cars: number): GameState => ({
  ...state,
  nations: state.nations.map(n => ({
    ...n,
    controller: n.id === N1 ? 'scripted' as const : 'human' as const,
    ...(n.id === N1 && { transportCapacity: cars }),
  })),
});
const withWorkers = (state: GameState, untrained: number): GameState =>
  setIndustry(setTreasury(state, N1, 0), N1, { workers: { untrained, trained: 0, expert: 0 } });

/**
 * Turn 1 of `blockadedPort` with 12 untrained workers and six cars: a level-2 Grain farm on 9-7 (the port 10-7's hub reaches
 * it: Grain 4 -> 7 once the port reopens), no orchards, and a warehouse of three Fruit, two Fish and one can. The meal's
 * Grain slots are uncovered, and Valdoria's Frigate closes the port.
 */
function closedPort(): GameState {
  let state = setTile(blockadedPort(), '9-7', { terrain: TerrainType.Farm, resource: { type: ResourceType.Grain, level: 2 } });
  for (const tile of state.map.tiles.flat()) {
    if (tile.ownerNationId === N1 && tile.resource?.type === ResourceType.Fruit) state = setTile(state, tile.id, { terrain: TerrainType.Tundra, resource: undefined });
  }
  return withWorkers(withComputer(emptyWarehouse(state, N1, { fruit: 3, fish: 2, cannedFood: 1 }), 6), 12);
}

/**
 * Turn 1 of the unmodified continent, seed 1, at war, with a Valdorian Frigate on its own home approach: four untrained
 * workers, three cars and one Grain in stock. The capital collects Grain 4, Fruit 3 and one Fish while it is open.
 */
function openCapital(): GameState {
  let state = setPair(newGame({ seed: 1, world: 'continent' }), N1, N2, { war: { since: 1, aggressors: [N2] } });
  state = withFleets(state, [frigate(N2, homeApproach(state, N2)!)]);
  return withWorkers(withComputer(emptyWarehouse(state, N1, { grain: 1 }), 3), 4);
}

/**
 * Turn 1 of `blockadedPort` with the port open (Valdoria's Frigate on its own home approach) and a level-2 Grain farm on
 * 9-7: the hubs collect Grain 7, Fruit 3, Fish 5, Cotton 2, Horses 1 and Timber 2. 14 untrained workers, seven cars, a
 * textile mill 2 and a lumber mill 3; the warehouse leaves 5 Grain and 3 Fruit slots open. The reservation ships Grain 5
 * and Fruit 2, and both have some left over (adversarial verify of Codex task 69, Finding 1).
 */
function openPort(): GameState {
  let state = setTile(blockadedPort(), '9-7', { terrain: TerrainType.Farm, resource: { type: ResourceType.Grain, level: 2 } });
  state = withFleets(state, [frigate(N2, homeApproach(state, N2)!)]);
  state = setBuilding(setBuilding(state, N1, 'textileMill', { capacity: 2 }), N1, 'lumberMill', { capacity: 3 });
  const warehouse = { grain: 2, fruit: 1, livestock: 2, fish: 1, cannedFood: 1, cotton: 3, timber: 1 };
  return withWorkers(withComputer(emptyWarehouse(state, N1, warehouse), 7), 14);
}

const returnHome: Order = { kind: 'setFleetMission', nationId: N2, fleetId: fleetOf(N2), mission: 'return' };
const stationed: Order = { kind: 'setFleetMission', nationId: N2, fleetId: fleetOf(N2), mission: 'station' };
const holdsPort: Order = { ...stationed, provinceId: SOUTH_EAST };
const sailTo = (provinceId: string): Order => ({ kind: 'setFleetMission', nationId: N2, fleetId: fleetOf(N2), mission: 'sail', provinceId });

const afterRivalOrder = (start: GameState, order: Order): GameState => {
  const { state, result } = tryApplyOrder(start, order);
  expect(result).toEqual({ ok: true });
  return state;
};
/** What the hubs deliver to Testland in this turn's logistics phase with cars to spare, the rival's order given. */
const delivered = (state: GameState) => deliveredAtLogistics(withComputer(state, 40));

/** The computer's End Turn: its orders on the state the rival's order leaves, resolved with the turn. Nothing is rejected. */
function endTurn(start: GameState, rival: Order) {
  const current = afterRivalOrder(start, rival);
  const orders = computerOrders(deepFreeze(current));
  // FR-497: the rival's mission is private, so the computer plans exactly as it would without it
  expect(orders).toEqual(computerOrders(start));
  const { events } = resolveTurn(current, orders, current.seed);
  expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
  return mealOf(events);
}
function mealOf(events: readonly GameEvent[]) {
  const meal = events.find(e => e.type === 'workers-fed' && e.nationId === N1);
  if (meal?.type !== 'workers-fed') throw new Error('nation-1 ate no meal');
  return { fed: meal.fed, sick: meal.sick, starved: meal.starved };
}

describe('FR-652 FR-497 the computer\'s meal reservation when a rival\'s private fleet order changes the supply (Codex task 69)', () => {
  // The reserved Grain is set to what the forecast collects. Grain that the lifted blockade adds would not ship, and the car
  // it needs goes to the mill's Cotton. Base 0751455 ships six Grain: 12 fed. M18m 2e6b187: four Grain, one Fish, one Cotton.
  it('the rival\'s Frigate returning home reopens the port (Grain 4 -> 7): the cars still carry the Grain that arrives, all 12 eat and none starves (base 0751455: 12 fed)', () => {
    const start = closedPort();
    expect(delivered(start).grain).toBe(4);
    expect(delivered(afterRivalOrder(start, returnHome)).grain).toBe(7);
    const meal = endTurn(start, returnHome);
    expect(meal.starved).toBe(0);
    expect(meal.fed).toBeGreaterThanOrEqual(12);
  });

  // The forecast Fish is reserved and does not arrive; its car goes to the mill's Cotton. Base: three Grain, 2 fed, 2 sick,
  // nobody starved. M18m: one Grain, one Fruit, one Cotton: 3 fed, 1 starved.
  it('the rival\'s Frigate sailing to the capital closes it (the forecast Fish is lost): no worker starves and at least the 2 the base feeds eat well (base 0751455: 2 fed, 2 sick)', () => {
    const start = openCapital();
    expect(delivered(start).fish).toBe(1);
    const arriving = sailTo(homeApproach(start, N1)!.provinceId);
    expect(delivered(afterRivalOrder(start, arriving)).fish).toBeUndefined();
    const meal = endTurn(start, arriving);
    expect(meal.starved).toBe(0);
    expect(meal.fed).toBeGreaterThanOrEqual(2);
  });

  it('the blockade holds (the rival stays on the approach, Grain 4 as forecast): the reservation still feeds 11 of 12 where the base feeds 10 (FR-628, base 0751455: 10 fed, 2 starved)', () => {
    const start = closedPort();
    expect(delivered(afterRivalOrder(start, holdsPort)).grain).toBe(4);
    const meal = endTurn(start, holdsPort);
    expect(meal.starved).toBeLessThanOrEqual(1);
    expect(meal.fed).toBeGreaterThanOrEqual(11);
  });

  it('no blockade comes (the rival stays home, the forecast Fish ships): the reserved Fish car feeds all 4 workers where the base feeds 2 (FR-628, base 0751455: 2 fed, 2 sick)', () => {
    const start = openCapital();
    expect(delivered(afterRivalOrder(start, stationed)).fish).toBe(1);
    expect(endTurn(start, stationed)).toEqual({ fed: 4, sick: 0, starved: 0 });
  });

  // Adversarial verify of Codex task 69, Finding 1: the reserved Grain and Fruit both have collection left over, and the
  // port's Grain is lost. With every food but one held to its forecast shipment, the third Fruit could not take the car
  // Grain freed, and the mill's Cotton took it. Base 0751455 ships Grain 9, Fruit 5, Livestock 4 and Cotton 2: 14 fed.
  // 4ae6e6a ships Fruit 2, Grain 4 and Cotton 1: 13 fed, 1 starved.
  it('the rival\'s Frigate sailing to Testland South-East closes the open port (Grain 7 -> 4, Fish 5 -> 1): the car the Grain frees carries the Fruit left over, and all 14 eat (base 0751455: 14 fed)', () => {
    const start = openPort();
    expect(delivered(afterRivalOrder(start, stationed))).toMatchObject({ grain: 7, fruit: 3, fish: 5 });
    const closing = sailTo(SOUTH_EAST);
    expect(delivered(afterRivalOrder(start, closing))).toMatchObject({ grain: 4, fruit: 3, fish: 1 });
    expect(endTurn(start, closing)).toEqual({ fed: 14, sick: 0, starved: 0 });
  });

  it('the port stays open (the rival stays home): the reservation feeds all 14 as forecast', () => {
    expect(endTurn(openPort(), stationed)).toEqual({ fed: 14, sick: 0, starved: 0 });
  });
});

describe('FR-652 FR-497 a supply the computer did not foresee: its freight keeps alive every worker that priorityPlan\'s Order keeps alive (adversarial verify of Codex task 69)', () => {
  const level = (type: ResourceType, units: number) =>
    ({ resource: units > 0 ? { type, level: (units - 1) as 0 | 1 | 2 | 3 } : undefined });
  /** The two-nation map with no resources but the three food tiles next to Testland's capital (one unit per level, plus one). */
  function supplied(grain: number, fruit: number, third: [ResourceType, number]): GameState {
    let state = game();
    for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
    state = setTile(state, T.dryPlains1, level(ResourceType.Grain, grain));
    state = setTile(state, T.homeOrchard1, level(ResourceType.Fruit, fruit));
    return setTile(state, T.range1, level(...third));
  }
  /**
   * The verify's smallest case: 10 workers, two cars, a warehouse of Grain 4, Livestock 1, Fish 1 and two cans; the hubs
   * collect Grain 2, Fruit 2 and Wool 4. The reservation ships one Grain and one Fruit, and both have one left over.
   */
  const twoCars = (grain = 2, fruit = 2) => withWorkers(withComputer(emptyWarehouse(supplied(grain, fruit, [ResourceType.Wool, 4]), N1,
    { grain: 4, livestock: 1, fish: 1, cannedFood: 2 }), 2), 10);
  /**
   * The verify's Finding 3: 8 workers, five cars, a warehouse of Grain 4 and Livestock 1; the hubs collect Grain 2, Fruit 3
   * and Livestock 3. The reservation ships Fruit 2 and Livestock 1 before the Grain want takes the last two cars.
   */
  const fiveCars = (grain = 2, fruit = 3, livestock = 3) => withWorkers(withComputer(emptyWarehouse(
    supplied(grain, fruit, [ResourceType.Livestock, livestock]), N1, { grain: 4, livestock: 1 }), 5), 8);

  /** The turn settled on `actual` under the computer's Orders, planned on `start`, and with priorityPlan's freight Order instead. */
  function settle(start: GameState, actual: GameState) {
    const orders = computerOrders(deepFreeze(start));
    const final = orders[N1].filter(o => o.kind === 'setTransportAllocations').at(-1);
    expect(final).toBeDefined();
    const allocations = priorityPlan(nationOf(start, N1).transportCapacity!, collectedAtLogistics(start, N1), shippingWants(start, N1));
    const priority: Order = { kind: 'setTransportAllocations', nationId: N1, allocations };
    const run = (given: Record<string, Order[]>) => {
      const { events } = resolveTurn(actual, given, actual.seed);
      expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
      return mealOf(events);
    };
    return { computer: run(orders), priority: run({ ...orders, [N1]: orders[N1].map(o => (o === final ? priority : o)) }) };
  }

  it('two cars, the Grain lost (2 -> 0): the car Grain frees carries the Fruit left over, and all 10 eat (priorityPlan: 10 fed; 4ae6e6a: 9 fed, 1 starved)', () => {
    const { computer, priority } = settle(twoCars(), twoCars(0, 2));
    expect(priority).toEqual({ fed: 10, sick: 0, starved: 0 });
    expect(computer).toEqual({ fed: 10, sick: 0, starved: 0 });
  });

  it('five cars, one Grain more (2 -> 3): the Grain want keeps its place after the reserved Livestock, and all 8 eat (2e6b187: 8 fed; 4ae6e6a: 7 fed, 1 sick)', () => {
    expect(settle(fiveCars(), fiveCars()).computer).toEqual({ fed: 8, sick: 0, starved: 0 });
    expect(settle(fiveCars(), fiveCars(3)).computer).toEqual({ fed: 8, sick: 0, starved: 0 });
  });

  const changes: [string, () => GameState, () => GameState][] = [
    ...[0, 1, 3, 4].map(n => [`two cars, Grain 2 -> ${n}`, () => twoCars(), () => twoCars(n, 2)] as [string, () => GameState, () => GameState]),
    ...[0, 1, 3, 4].map(n => [`two cars, Fruit 2 -> ${n}`, () => twoCars(), () => twoCars(2, n)] as [string, () => GameState, () => GameState]),
    ['two cars, Grain 2 -> 0 and Fruit 2 -> 1', () => twoCars(), () => twoCars(0, 1)],
    ...[0, 1, 3, 4].map(n => [`five cars, Grain 2 -> ${n}`, () => fiveCars(), () => fiveCars(n)] as [string, () => GameState, () => GameState]),
    ...[0, 1, 2, 4].map(n => [`five cars, Fruit 3 -> ${n}`, () => fiveCars(), () => fiveCars(2, n)] as [string, () => GameState, () => GameState]),
    ...[0, 1, 2, 4].map(n => [`five cars, Livestock 3 -> ${n}`, () => fiveCars(), () => fiveCars(2, 3, n)] as [string, () => GameState, () => GameState]),
    ['five cars, Grain 2 -> 0 and Livestock 3 -> 1', () => fiveCars(), () => fiveCars(0, 3, 1)],
  ];
  it.each(changes)('%s: no worker starves whom priorityPlan\'s Order keeps alive', (_what, start, actual) => {
    const { computer, priority } = settle(start(), actual());
    expect(computer.starved).toBeLessThanOrEqual(priority.starved);
  });
});

describe('FR-497 FR-652 an edited save\'s due farm job that names a rival\'s farmer does not change the computer\'s freight (Codex task 69)', () => {
  /** Four untrained workers, two cars, one Grain and one Fruit in stock, one level-0 farm and one Fish (a river hex) in reach. */
  function farm(): GameState {
    let state = game();
    for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
    state = setTile(setTile(state, T.farm1, { resource: { type: ResourceType.Grain, level: 0 } }), T.range1, { hasRiver: true });
    return withWorkers(withComputer(emptyWarehouse(state, N1, { grain: 1, fruit: 1 }), 2), 4);
  }
  const workerOf = (state: GameState, nationId: string) =>
    state.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === nationId && w.type === WorkerType.Farmer)!.id;
  /** The farm's improvement to level 2 (Grain 1 -> 3), due in this turn's development phase. */
  const due = (state: GameState, workerId: string) =>
    setTile(state, T.farm1, { developmentJob: { workerId, workerType: WorkerType.Farmer, targetLevel: 2 as const, startedOnTurn: state.turn, durationTurns: 1 } });
  const freightOrders = (state: GameState) => computerOrders(deepFreeze(state))[N1].filter(o => o.kind === 'setTransportAllocations');

  const plain = farm();
  const edited = [
    ['a rival farmer elsewhere', due(plain, workerOf(plain, N2))],
    ['a rival farmer on the tile', put(due(plain, workerOf(plain, N2)), workerOf(plain, N2), T.farm1)],
  ] as const;

  it.each(edited)('the computer\'s two freight Orders equal the unedited save\'s: %s', (_what, save) => {
    expect(freightOrders(plain)).toHaveLength(2);
    expect(freightOrders(save)).toEqual(freightOrders(plain));
  });

  it.each(edited)('the human forecast equals the unedited save\'s too, one Grain and one Fish: %s', (_what, save) => {
    expect(knownFreightPlan(plain, N1, 2).shipments).toEqual({ grain: 1, fish: 1 });
    expect(knownFreightPlan(save, N1, 2)).toEqual(knownFreightPlan(plain, N1, 2));
  });

  it('the job of the computer\'s own farmer on the tile still counts (it finishes before logistics, Grain 1 -> 3): its final freight Order differs from the unedited save\'s', () => {
    const own = put(due(plain, workerOf(plain, N1)), workerOf(plain, N1), T.farm1);
    const [first, final] = freightOrders(own);
    const [firstPlain, finalPlain] = freightOrders(plain);
    expect(first).toEqual(firstPlain);
    expect(final).not.toEqual(finalPlain);
  });
});
