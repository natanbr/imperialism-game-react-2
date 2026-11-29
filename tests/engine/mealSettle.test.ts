// FR-652 FR-389 under FR-497 (Codex task 71, should-fix): the meal tests' comparison helper (mealSettle.ts) builds the base's
// freight Order the way the computer's planner does, on the state that the turn's other Orders leave, not on the turn's start.
// Codex task 72: and on the base's own forecast, the state as it is, not the FR-497-filtered one that production reads now.
import { describe, expect, it } from 'vitest';
import { priorityPlan, shippingWants } from '@/engine/ai/economy';
import { computerOrders } from '@/engine/ai/players';
import { newGame } from '@/engine/newGame';
import { freightAtLogistics, ownWork } from '@/engine/systems/freightForecast';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { deepFreeze, N1, nationOf } from './fixtures';
import { dueJobSave } from './mealEditedSaveFixture';
import { baseFreightOrder, viewAtFinalFreight, withComputer } from './mealSettle';

describe('FR-652 FR-389 the base\'s freight Order is built from the state after the computer\'s other Orders (Codex task 71)', () => {
  /** Continent, seed 1, Testland (nation-1) the computer and the other nations human, at the start of turn 6. */
  function turnSix() {
    const game = newGame({ seed: 1, world: 'continent' });
    let state = withComputer(game, nationOf(game, N1).transportCapacity!);
    for (let turn = 1; turn <= 5; turn++) state = resolveTurn(state, computerOrders(state), state.seed).state;
    return state;
  }

  // On turn 6 the engineer queues a rail from 3-11 to 4-12 that finishes in this turn's development phase and joins a new hub
  // with Cotton. The helper once forecast from the turn's start and set Cotton to 2; the planner of base 0751455 (the Order
  // below, pinned from a run of its `computerOrders` on the same turn, which plans the same Orders as this revision's) sets 3.
  it('turn 6 of the continent: the rail the engineer starts joins a hub, so the base\'s final Order sets Cotton 3, not the 2 of the turn\'s start', () => {
    const start = turnSix();
    expect(start.turn).toBe(6);
    const orders = computerOrders(deepFreeze(start))[N1];
    expect(orders).toContainEqual(expect.objectContaining({ kind: 'moveAndStartConstruction', structure: 'rail', fromTileId: '3-11', toTileId: '4-12' }));
    // the plan of the start's state, which the helper once used
    const { collected, offers } = freightAtLogistics(ownWork(start, N1), N1);
    expect(priorityPlan(nationOf(start, N1).transportCapacity!, collected, shippingWants(start, N1), offers)).toEqual({ cotton: 2 });
    // the plan the planner makes: base 0751455's final freight Order on this turn
    expect(baseFreightOrder(start, orders)).toEqual({ kind: 'setTransportAllocations', nationId: N1, allocations: { cotton: 3 } });
    // the same on the plan the helper plans itself
    expect(baseFreightOrder(start)).toEqual(baseFreightOrder(start, orders));
  });

  it('the view is the start with the Orders before the final freight Order applied: the Orders after it are not in it', () => {
    const start = turnSix();
    const orders = computerOrders(deepFreeze(start))[N1];
    const final = orders.findLastIndex(o => o.kind === 'setTransportAllocations');
    expect(final).toBeGreaterThan(0);
    const view = viewAtFinalFreight(start, orders);
    expect(view).not.toBe(start);
    // a trailing Order changes nothing the view reads
    expect(viewAtFinalFreight(start, [...orders, { kind: 'changeTransportCapacity', nationId: N1, delta: 1 }])).toEqual(view);
  });

  // Codex task 72: the helper once read `ownWork(view)` as production does and hid the base's survivor on an edited save. The
  // base's planner (`freightAtLogistics(view, nationId)`) saw a due job finish whoever's worker it names; production's does not
  // (FR-497), which is the known cost pinned in mealReservationKnownCost.test.ts.
  it('an edited save\'s due job that names a rival\'s farmer: the base\'s final Order ships Grain 8 (it sees the job finish), the computer\'s ships 7', () => {
    const grain = (units: number) => ({ kind: 'setTransportAllocations', nationId: N1, allocations: { grain: units, fruit: 3, livestock: 3 } });
    const edited = dueJobSave('rival');
    expect(baseFreightOrder(edited)).toEqual(grain(8));
    expect(computerOrders(deepFreeze(edited))[N1].findLast(o => o.kind === 'setTransportAllocations')).toEqual(grain(7));
    // without the job both see seven, and with Testland's own farmer on it both see eight: the filter is the only difference
    expect(baseFreightOrder(dueJobSave('none'))).toEqual(grain(7));
    expect(baseFreightOrder(dueJobSave('own'))).toEqual(grain(8));
  });
});
