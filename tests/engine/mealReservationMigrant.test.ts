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
import { describe, expect, it } from 'vitest';
import { computerOrders } from '@/engine/ai/players';
import type { Order } from '@/engine/orders/Order';
import { freightAtLogistics, ownWork } from '@/engine/systems/freightForecast';
import { forecastFreight } from '@/engine/systems/logisticsSystem';
import { deliveredAtLogistics } from './blockadeFixture';
import { deepFreeze, N1 } from './fixtures';
import { migrantPort, sailToPort, station } from './mealPortFixture';
import { afterPrivateOrder, settleEndToEnd, withComputer } from './mealSettle';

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
