// FR-652 under FR-497 (Codex task 69): the computer reserves freight cars for an uncovered meal on the supply its own
// forecast sees (`planFinalTransport` -> `planFreight`). It may not foresee another nation's private orders (FR-497), so
// a rival's fleet order can open or close a port at settlement and change what the hubs deliver. Whatever arrives, no
// worker may starve that the base 0751455 (no reservation) fed. Every case runs the way the store's End Turn does: the
// rival's (human) order through `tryApplyOrder`, then `computerOrders` on that state, then `resolveTurn`.
// The second block: the computer's final forecast counts only the jobs its own workers hold, as the human forecast does
// (`ownWork`, tests/engine/freightForecast.test.ts), so a due job naming a rival's farmer in an edited save changes nothing.
import { describe, expect, it } from 'vitest';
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
import { deepFreeze, emptyWarehouse, game, N1, N2, put, setIndustry, setPair, setTile, setTreasury, T } from './fixtures';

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
