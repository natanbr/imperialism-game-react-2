// FR-652 FR-485 under FR-497 (Codex task 71, the migrant blocker; owner decision 2026-11-29, "Fix migrant, accept rest"): a
// migrant must not spend the Canned Food that an existing worker needs. The computer's first freight Order changes the meal
// forecast that `migrantLeavesTheMeal` reads, so the migrant was approved on a projection in which the can was spare; the
// settlement, with a rival Frigate closing the port, then needed the can and one of the four workers starved, while base
// 0751455, which recruited no migrant, fed all four.
// Each test runs an End Turn and compares the two revisions' FULL plans, each planned independently on the turn's start:
// the PR's plan is `computerOrders` of this revision, and the base's is pinned below, the plan that `computerOrders` made at
// base 0751455 on `migrantPort()` (run in a worktree at that commit). `settle` cannot show this case: it keeps the PR's
// migrant Order on both sides. The workers who ate (the `workers-fed` event) are asserted apart from the migrant that arrives
// after the meal (`workers-recruited`), as the arrival hides a death in the headcount.
// The second block (Codex task 72, same owner decision) is the same rule for the OPTIONAL migrant (FR-486), which is weighed
// after the trade plan: the first freight Order changes which consulate the trade plan opens, and with it how much Clothing
// and Furniture the minors take, so goods that the base's trade plan would have sold are spare in the PR's and an optional
// migrant is recruited that the base's plan never recruits. It spends the last can of an existing worker.
import { describe, expect, it } from 'vitest';
import { computerOrders } from '@/engine/ai/players';
import type { Order } from '@/engine/orders/Order';
import { freightAtLogistics, ownWork } from '@/engine/systems/freightForecast';
import { forecastFreight } from '@/engine/systems/logisticsSystem';
import { GoodsType, MaterialType } from '@/types/Resource';
import { deliveredAtLogistics } from './blockadeFixture';
import { deepFreeze, N1, setTreasury } from './fixtures';
import { migrantPort, optionalMigrantPort, sailToPort, station } from './mealPortFixture';
import { afterPrivateOrder, deliveredUnder, endTurn, settleEndToEnd, withComputer } from './mealSettle';

describe('FR-652 FR-485 FR-497 a migrant leaves the can that an existing worker needs, whatever the rival\'s Frigate does (Codex task 71)', () => {
  /**
   * The plan of base 0751455 on `migrantPort()`: two freight Orders and no migrant. Pinned from a run of its `computerOrders`
   * (the PR plans a migrant here, and a first freight Order with a meal floor). Re-pin only from a run at that commit.
   */
  const BASE_PLAN: Order[] = [
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 4, fruit: 2, livestock: 2, timber: 1, lumber: 2 } },
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 4, fruit: 2, livestock: 2, timber: 1, lumber: 1 } },
  ];
  const missions = [
    ['the rival stays home (the port stays inactive: Grain 1, Fish 5, Timber 3, Lumber 2)', station, { grain: 1, fish: 5, timber: 3, lumber: 2 }],
    ['the rival sails to Testland South-East (the port stays closed: Fish 1, Timber 1, Lumber 2)', sailToPort, { fish: 1, timber: 1, lumber: 2 }],
  ] as const;

  // The constructed starting network is what makes the first forecast and the meal projection disagree: it must stay.
  it('the first forecast sees one Fish, one Timber and the towns\' two Lumber, the meal projection the port\'s Grain as well, and the supply that arrives follows the rival\'s mission', () => {
    const start = migrantPort();
    expect(forecastFreight(start, N1).collected).toEqual({ timber: 1, fish: 1, lumber: 2 });
    // what the logistics phase will collect with the port connected, which the meal projection reads
    expect(freightAtLogistics(ownWork(start, N1), N1).collected).toMatchObject({ grain: 1, timber: 3, fish: 5 });
    for (const [, mission, supply] of missions) expect(deliveredAtLogistics(withComputer(afterPrivateOrder(start, mission), 40))).toEqual(supply);
  });

  it.each(missions)('%s: the four existing workers eat as they do under the base\'s full plan, none starves (base 0751455: 4 fed)', (_what, mission) => {
    const start = migrantPort();
    const { computer, base } = settleEndToEnd(start, afterPrivateOrder(start, mission), BASE_PLAN);
    expect(base.meal).toEqual({ fed: 4, sick: 0, starved: 0 });
    expect(computer.meal).toEqual({ fed: 4, sick: 0, starved: 0 });
  });

  // FR-485 under FR-652: the can is needed under the base's own freight projection (base 0751455 keeps it, and recruits no
  // migrant), so it is not spare, and the reservation's projection may not approve what the base's refuses.
  it.each(missions)('%s: no migrant is recruited, as at base 0751455', (_what, mission) => {
    const start = migrantPort();
    const { computer, base } = settleEndToEnd(start, afterPrivateOrder(start, mission), BASE_PLAN);
    expect(base.migrants).toBe(0);
    expect(computerOrders(deepFreeze(start))[N1].filter(o => o.kind === 'recruitWorkers')).toEqual([]);
    expect(computer.migrants).toBe(0);
  });
});

describe('FR-652 FR-485 FR-486 FR-497 an optional migrant does not spend the last can of an existing worker when the first freight Order changes the trade plan (Codex task 72, owner decision 2026-11-29)', () => {
  /**
   * The plan of base 0751455 on `optionalMigrantPort()`, pinned from a run of its `computerOrders` in a worktree at that
   * commit (it is the same plan before and after either rival mission, FR-497). Its first freight Order has no meal floor, it
   * opens a second consulate (minor-2), offers all three Clothing and all three Furniture and recruits no migrant.
   * At 61a7293, before the fix, the PR's plan on the same state keeps the first consulate, offers two of each, bids for two
   * Timber and recruits one optional migrant, whose Canned Food, Clothing and Furniture leave the warehouse. Both plans end in
   * the same freight Order. Re-pin only from a run at that commit.
   */
  const BASE_PLAN: Order[] = [
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 6, fruit: 2, livestock: 2, timber: 4 } },
    { kind: 'setProduction', nationId: N1, building: 'lumberMill', output: MaterialType.Paper, amount: 3 },
    { kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: 'minor-2' },
    { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 3 },
    { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Furniture, amount: 3 },
    { kind: 'moveAndStartConstruction', nationId: N1, workerId: 'worker-nation-1-7', toTileId: '3-11', structure: 'depot' },
    { kind: 'moveAndStartProspecting', nationId: N1, workerId: 'worker-nation-1-1', toTileId: '5-4' },
    { kind: 'moveAndStartDevelopment', nationId: N1, workerId: 'worker-nation-1-2', toTileId: '4-10' },
    { kind: 'moveAndStartDevelopment', nationId: N1, workerId: 'worker-nation-1-3', toTileId: '4-6' },
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 6, fruit: 2, livestock: 2, timber: 4 } },
  ];
  /** Each mission: what both plans' final freight Order delivers (3 cars), and the existing workers' meal under the base's plan. */
  const missions = [
    ['the rival stays home (the port stays inactive)', station, { grain: 1, livestock: 1, timber: 1 }, { fed: 7, sick: 0, starved: 0 }],
    ['the rival sails to Testland South-East (the port stays closed)', sailToPort, { timber: 3 }, { fed: 6, sick: 1, starved: 0 }],
  ] as const;
  const isFreight = (order: Order) => order.kind === 'setTransportAllocations';

  // The premise: what separates the two plans is the migrant, not the cars. Neither plan carries a meal floor on its final Order.
  it('both plans end in the same freight Order and deliver the same cargo, so the freight is not what differs', () => {
    const start = optionalMigrantPort();
    const computer = computerOrders(deepFreeze(start))[N1];
    const final = { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 6, fruit: 2, livestock: 2, timber: 4 } };
    expect(computer.findLast(isFreight)).toEqual(final);
    expect(BASE_PLAN.findLast(isFreight)).toEqual(final);
    for (const [, mission, cargo] of missions) {
      const actual = afterPrivateOrder(start, mission);
      expect(deliveredUnder(actual, computer)).toEqual(cargo);
      expect(deliveredUnder(actual, BASE_PLAN)).toEqual(cargo);
    }
  });

  it.each(missions)('%s: the seven existing workers eat as they do under the base\'s full plan', (_what, mission, _cargo, meal) => {
    const start = optionalMigrantPort();
    const { computer, base } = settleEndToEnd(start, afterPrivateOrder(start, mission), BASE_PLAN);
    expect(base.meal).toEqual(meal);
    expect(computer.meal).toEqual(meal);
  });

  // Asserted apart from the meal: the migrant that joins after it hides the death in the headcount (Codex task 72: 5 fed,
  // 1 sick, 1 starved, and one migrant, is seven workers again).
  it.each(missions)('%s: no migrant arrives, as at base 0751455', (_what, mission) => {
    const start = optionalMigrantPort();
    const { computer, base } = settleEndToEnd(start, afterPrivateOrder(start, mission), BASE_PLAN);
    expect(base.migrants).toBe(0);
    expect(computer.migrants).toBe(0);
    expect(computerOrders(deepFreeze(start))[N1].filter(o => o.kind === 'recruitWorkers')).toEqual([]);
  });

  // The cause, isolated: the same plan without its recruit Order, on the same freight, feeds as the base's plan does.
  it.each(missions)('%s: the computer\'s plan without a recruit Order feeds the workers as the base\'s plan does', (_what, mission, _cargo, meal) => {
    const start = optionalMigrantPort();
    const computer = computerOrders(deepFreeze(start));
    const withoutMigrant = { ...computer, [N1]: computer[N1].filter(o => o.kind !== 'recruitWorkers') };
    const { meal: fed, migrants } = endTurn(afterPrivateOrder(start, mission), withoutMigrant);
    expect(fed).toEqual(meal);
    expect(migrants).toBe(0);
  });
});

describe('FR-652 FR-486 FR-497 no optional migrant on a turn whose first freight Order the reservation changed, whatever the trade plan (Codex task 72, the rule chosen)', () => {
  // The class, not the consulate path: with no cash the trade plan cannot open a consulate or bid, so it is the same under
  // either first freight Order, and the base's plan orders the optional migrant too. The rule still orders none: the
  // reservation fires only when the normal shipment leaves a meal slot unfed, and on such a turn the can stays with the
  // workers. Here that keeps the worker whom base 0751455's own migrant starves when the rival's Frigate closes the port.
  const noCash = () => setTreasury(optionalMigrantPort(), N1, 0);
  /** The plan of base 0751455 on `noCash()`, pinned from a run of its `computerOrders` in a worktree at that commit (the same plan before and after either rival mission). */
  const BASE_PLAN: Order[] = [
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 6, fruit: 2, livestock: 2, timber: 4 } },
    { kind: 'setProduction', nationId: N1, building: 'lumberMill', output: MaterialType.Paper, amount: 3 },
    { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 2 },
    { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Furniture, amount: 2 },
    { kind: 'recruitWorkers', nationId: N1, delta: 1 },
    { kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 6, fruit: 2, livestock: 2, timber: 4 } },
  ];
  const isTrade = (order: Order) => order.kind === 'sellCommodity' || order.kind === 'buyCommodity' || order.kind === 'proposeOverture';
  const missions = [
    ['the rival stays home', station, { fed: 7, sick: 0, starved: 0 }, { fed: 7, sick: 0, starved: 0 }],
    ['the rival sails to Testland South-East', sailToPort, { fed: 6, sick: 1, starved: 0 }, { fed: 5, sick: 1, starved: 1 }],
  ] as const;

  it('the premise: the reservation changed the first freight Order, and the trade Orders are the base\'s', () => {
    const computer = computerOrders(deepFreeze(noCash()))[N1];
    expect(computer[0]).toEqual({
      kind: 'setTransportAllocations', nationId: N1, allocations: { fish: 1, grain: 6, fruit: 2, livestock: 2, timber: 4 }, mealFloor: 1,
    });
    expect(computer.filter(isTrade)).toEqual(BASE_PLAN.filter(isTrade));
  });

  it.each(missions)('%s: no optional migrant, so the seven workers keep the can that the base\'s migrant takes', (_what, mission, meal, baseMeal) => {
    const start = noCash();
    expect(computerOrders(deepFreeze(start))[N1].filter(o => o.kind === 'recruitWorkers')).toEqual([]);
    const { computer, base } = settleEndToEnd(start, afterPrivateOrder(start, mission), BASE_PLAN);
    expect(base).toEqual({ meal: baseMeal, migrants: 1 });
    expect(computer).toEqual({ meal, migrants: 0 });
  });
});
