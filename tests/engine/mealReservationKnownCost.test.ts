// FR-652 under FR-497: the KNOWN COST of the computer's meal reservation, pinned (Codex task 71, first blocker; owner decision
// 2026-11-29, "Fix migrant, accept rest"). FR-652 no longer asks that the computer never starve a worker that base 0751455
// keeps alive in any case; it asks for far fewer deaths overall, and the rare constructed cases that still cost a worker are
// recorded. These are those cases (the third block, Codex task 72, is an edited save's). Each is a measured outcome of this revision and of base 0751455, asserted exactly, so
// that any change to either (a fix, a regression, or a new rule that shifts the meal) is noticed and judged, not absorbed.
// A test here is not a requirement to keep the death: if one fails because a later change saved the worker, update the pin
// and the FR-652 record. All of them fail on base 0751455 by design (its computer plays the base column).
// The cause (Codex task 71): the reservation sets a food to its forecast shipment, and the loop that restores a base limit
// does so only for a commodity the Order omits. When the supply that arrives differs from the forecast, a car that the base's
// plan would have given to a food goes to a mill's set amount while the raw-food floor is already met. Not fixed: no new Order
// field and no new rule (the owner accepted the cost).
// The third block (Codex task 72): an edited save's due farm job that names a rival's farmer. The computer's final forecast
// counts only the jobs its own workers hold (FR-497, `ownWork`: another nation's work is its own business), so it does not
// see the Grain that job's finishing adds and ships one unit less than it arrives; the planner of base 0751455 read the state
// unfiltered, saw the job finish and shipped all of it. FR-497 is the higher rule and stays. Only an edited save reaches it
// (`ownWork`: a worker that holds a job cannot leave its tile, so a job naming another nation's worker comes from one).
import { describe, expect, it } from 'vitest';
import { computerOrders } from '@/engine/ai/players';
import { homeApproach } from '@/engine/navy/fleets';
import type { Order } from '@/engine/orders/Order';
import { transportConnectivitySystem } from '@/engine/systems/transportConnectivitySystem';
import { createTurnContext } from '@/engine/turn/context';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { blockadedPort, deliveredAtLogistics, SOUTH_EAST } from './blockadeFixture';
import { deepFreeze, emptyWarehouse, N1, setBuilding, setTile } from './fixtures';
import { dueJobSave } from './mealEditedSaveFixture';
import { sailToPort, station } from './mealPortFixture';
import { afterPrivateOrder, deliveredUnder, settle, settleEndToEnd, withComputer, withWorkers } from './mealSettle';
import { beforeUpgrade } from './townFixture';

/** The pinned plan of base 0751455 for a turn: its two freight Orders and nothing else (the plan `computerOrders` made there). */
const freight = (allocations: Record<string, number>): Order[] => {
  const order: Order = { kind: 'setTransportAllocations', nationId: N1, allocations };
  return [order, order];
};

describe('FR-652 FR-497 known cost (owner decision 2026-11-29): a rival Frigate changes which food arrives, and the last car goes to Timber', () => {
  /**
   * Codex task 71: the continent, seed 1, turn 1, at war. Testland has 20 untrained workers, 12 cars, eight Grain in stock and
   * no cash. Its capital reaches Fruit (2-8, 3-8, 3-9: levels 3, 3, 2) and a level-0 Timber (2-10), all on rivers (Fish), and
   * the port 10-7 a level-0 Grain on 9-7 that only an open port collects. Valdoria's Frigate blockades the port from
   * South-East: the sea war moves what arrives, and only this Frigate does.
   */
  function foodMix(): GameState {
    let state = blockadedPort();
    for (const id of ['2-8', '3-8', '2-9', '3-9', '2-10', '3-10', '9-7', '10-7', '10-8']) state = setTile(state, id, { resource: undefined });
    for (const [id, level] of [['2-8', 3], ['3-8', 3], ['3-9', 2]] as const) state = setTile(state, id, { resource: { type: ResourceType.Fruit, level } });
    for (const [id, type] of [['2-10', ResourceType.Timber], ['9-7', ResourceType.Grain]] as const) state = setTile(state, id, { resource: { type, level: 0 } });
    for (const id of ['2-8', '3-8', '3-9', '2-10']) state = setTile(state, id, { hasRiver: true });
    state = withWorkers(withComputer(emptyWarehouse(state, N1, { grain: 8 }), 12), 20);
    return transportConnectivitySystem(state, createTurnContext({ turn: state.turn }));
  }
  /** Base 0751455's plan: `priorityPlan`'s Order, Grain 12, Fruit 11, Livestock 6, Timber 1 (pinned from its `computerOrders`). */
  const BASE_PLAN = freight({ grain: 12, fruit: 11, livestock: 6, timber: 1 });

  const stays = { ...station, provinceId: SOUTH_EAST };
  const sails = (start: GameState): Order => ({ ...sailToPort, provinceId: homeApproach(start, N1)!.provinceId });

  it('the Frigate stays in South-East (Fruit 11, Fish 5, Timber 1 arrive): 18 fed, 1 sick, 1 starved, where base 0751455 had 13 fed, 6 sick, 1 starved', () => {
    const start = foodMix();
    const actual = afterPrivateOrder(start, stays);
    expect(deliveredAtLogistics(withComputer(actual, 100))).toEqual({ fruit: 11, fish: 5, timber: 1 });
    const { computer, base } = settleEndToEnd(start, actual, BASE_PLAN);
    // the preferred meal that the reservation delivers is the improvement; the one death is the same as the base's
    expect(computer).toEqual({ meal: { fed: 18, sick: 1, starved: 1 }, migrants: 0 });
    expect(base).toEqual({ meal: { fed: 13, sick: 6, starved: 1 }, migrants: 0 });
    // no migrant goods in stock, so the freight-only comparison agrees with the full plans
    expect(settle(start, actual)).toEqual({ computer: computer.meal, priority: base.meal });
  });

  // The known cost: 11 units of raw food load when the Timber takes car 12, and a twelfth unit of food would save the worker.
  it('the Frigate sails to the capital\'s approach in South-West (Grain 1, Fruit 11, Fish 4, Timber 1 arrive): ONE worker starves (18 fed, 1 sick, 1 starved), where base 0751455 starved none (14 fed, 6 sick, 0 starved)', () => {
    const start = foodMix();
    const actual = afterPrivateOrder(start, sails(start));
    expect(deliveredAtLogistics(withComputer(actual, 100))).toEqual({ grain: 1, fruit: 11, fish: 4, timber: 1 });
    const { computer, base } = settleEndToEnd(start, actual, BASE_PLAN);
    expect(computer).toEqual({ meal: { fed: 18, sick: 1, starved: 1 }, migrants: 0 });
    expect(base).toEqual({ meal: { fed: 14, sick: 6, starved: 0 }, migrants: 0 });
    expect(settle(start, actual)).toEqual({ computer: computer.meal, priority: base.meal });
  });
});

describe('FR-652 FR-497 known cost (owner decision 2026-11-29): the smallest case, four workers, and a Grain tile that replaces the river the plan counted on', () => {
  /**
   * Codex task 71: `beforeUpgrade(4)`, both town factories at capacity 0 (so no town offers anything), four untrained workers,
   * an empty warehouse, no cash and four cars. The capital reaches a level-2 Fruit (2-1, three units) and a level-0 Timber
   * (1-2); East's seat 1-0 is a river, one Fish. Only freight Orders are involved.
   */
  function fourWorkers(): GameState {
    let state = beforeUpgrade(4, 'scripted');
    state = setBuilding(setBuilding(state, N1, 'furnitureFactory', { capacity: 0 }), N1, 'clothingFactory', { capacity: 0 });
    state = setTile(setTile(state, '2-1', { resource: { type: ResourceType.Fruit, level: 2 } }), '1-2', { resource: { type: ResourceType.Timber, level: 0 } });
    return withWorkers(emptyWarehouse(state, N1, {}), 4);
  }
  /** After planning, East's river gives way to a level-0 Grain: one Grain arrives, and the Fish the plan reserved does not. */
  const grainForRiver = (state: GameState) => setTile(state, '1-0', { hasRiver: false, resource: { type: ResourceType.Grain, level: 0 } });
  /** Base 0751455's plan: Grain 4, Fruit 3, Livestock 2, Timber 1 (pinned from its `computerOrders`): it ships 1 Grain and 3 Fruit. */
  const BASE_PLAN = freight({ grain: 4, fruit: 3, livestock: 2, timber: 1 });

  it('the forecast holds (Fruit 3, Fish 1, Timber 1 arrive): the reservation feeds the preferred meal, 2 fed, 1 sick, 1 starved, where base 0751455 had 1 fed, 2 sick, 1 starved', () => {
    const start = fourWorkers();
    expect(deliveredAtLogistics(withComputer(start, 100))).toEqual({ fruit: 3, fish: 1, timber: 1 });
    const { computer, base } = settleEndToEnd(start, start, BASE_PLAN);
    // the one death is the base's as well: the improvement is the meal, one more fed and one fewer sick
    expect(computer).toEqual({ meal: { fed: 2, sick: 1, starved: 1 }, migrants: 0 });
    expect(base).toEqual({ meal: { fed: 1, sick: 2, starved: 1 }, migrants: 0 });
  });

  it('the river gives way to a Grain tile (Grain 1, Fruit 3, Timber 1 arrive): ONE worker starves (2 fed, 1 sick, 1 starved), where base 0751455 starved none (2 fed, 2 sick, 0 starved)', () => {
    const start = fourWorkers();
    const actual = grainForRiver(start);
    expect(deliveredAtLogistics(withComputer(actual, 100))).toEqual({ grain: 1, fruit: 3, timber: 1 });
    const { computer, base } = settleEndToEnd(start, actual, BASE_PLAN);
    expect(computer).toEqual({ meal: { fed: 2, sick: 1, starved: 1 }, migrants: 0 });
    expect(base).toEqual({ meal: { fed: 2, sick: 2, starved: 0 }, migrants: 0 });
    expect(settle(start, actual)).toEqual({ computer: computer.meal, priority: base.meal });
  });
});

describe('FR-652 FR-497 known cost (owner decision 2026-11-29): an edited save\'s due job names a rival\'s farmer, and the computer does not see the Grain its finishing adds (Codex task 72)', () => {
  /**
   * Base 0751455's plan on `dueJobSave('rival')`, pinned from a run of its `computerOrders`: two freight Orders and nothing
   * else (no cash, an empty warehouse, no migrant goods). The first sees Grain 7, the final one reads the state after the
   * Orders as it is, sees the due job finish (Grain 8) and ships all eight.
   */
  const BASE_PLAN: Order[] = [
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 7, fruit: 3, livestock: 3 } },
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 8, fruit: 3, livestock: 3 } },
  ];
  const freightOrders = (orders: readonly Order[]) => orders.filter(o => o.kind === 'setTransportAllocations');

  it('without the job the settlement brings Grain 7, both revisions ship it all, and both lose one worker (4 fed, 3 sick, 1 starved): this is not the cost', () => {
    const start = dueJobSave('none');
    expect(deliveredAtLogistics(withComputer(start, 100))).toEqual({ grain: 7 });
    const sevenGrain = { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 7, fruit: 3, livestock: 3 } } as const;
    const { computer, base } = settleEndToEnd(start, start, [sevenGrain, sevenGrain]);
    expect(computer).toEqual({ meal: { fed: 4, sick: 3, starved: 1 }, migrants: 0 });
    expect(base).toEqual(computer);
  });

  it('the job of Testland\'s own farmer on the tile counts (Grain 8): the computer ships all eight and feeds as the base does (4 fed, 4 sick, 0 starved)', () => {
    const start = dueJobSave('own');
    expect(deliveredAtLogistics(withComputer(start, 100))).toEqual({ grain: 8 });
    expect(freightOrders(computerOrders(deepFreeze(start))[N1]).at(-1)).toEqual(BASE_PLAN[1]);
    const { computer, base } = settleEndToEnd(start, start, BASE_PLAN);
    expect(base).toEqual({ meal: { fed: 4, sick: 4, starved: 0 }, migrants: 0 });
    expect(computer).toEqual(base);
  });

  // The known cost: the same eight Grain arrive, but the computer ships seven and leaves one of its eight cars empty, and the
  // base's eight Grain feed a worker whom seven cannot. Neither plan carries a meal floor, so nothing else moves a car.
  it('the due job names a rival\'s farmer elsewhere (the settlement still brings Grain 8): ONE worker starves (4 fed, 3 sick, 1 starved), where base 0751455 starved none (4 fed, 4 sick, 0 starved)', () => {
    const start = dueJobSave('rival');
    expect(deliveredAtLogistics(withComputer(start, 100))).toEqual({ grain: 8 });
    const plan = computerOrders(deepFreeze(start))[N1];
    expect(freightOrders(plan)).toEqual([BASE_PLAN[0], { ...BASE_PLAN[1], allocations: { grain: 7, fruit: 3, livestock: 3 } }]);
    for (const order of [...freightOrders(plan), ...BASE_PLAN]) expect(order).not.toHaveProperty('mealFloor');
    expect(deliveredUnder(start, plan)).toEqual({ grain: 7 });
    expect(deliveredUnder(start, BASE_PLAN)).toEqual({ grain: 8 });
    const { computer, base } = settleEndToEnd(start, start, BASE_PLAN);
    expect(computer).toEqual({ meal: { fed: 4, sick: 3, starved: 1 }, migrants: 0 });
    expect(base).toEqual({ meal: { fed: 4, sick: 4, starved: 0 }, migrants: 0 });
  });

  // Codex task 72: the freight-only comparison once read the FR-497-filtered forecast too and reported the PR's death on both
  // sides. It now builds the base's Order from the base's own forecast, so it shows the base's survivor.
  it('the freight-only helper shows the base\'s survivor on the same edited save: its Order ships Grain 8 and its meal is 4 fed, 4 sick, 0 starved', () => {
    const start = dueJobSave('rival');
    expect(settle(start, start)).toEqual({ computer: { fed: 4, sick: 3, starved: 1 }, priority: { fed: 4, sick: 4, starved: 0 } });
  });
});
