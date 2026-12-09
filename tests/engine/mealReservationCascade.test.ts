// FR-652 known costs accepted by the owner 2026-11-29 ("Accept and merge"): multi-turn divergence (cash and rail timing).
// D2 (FR-1035, BACKLOG T-002's follow-up fix, 2026-12-09): the computer's trade bids now keep the price of a food rail above the
// upkeep reserve, so the two Steel-bid cases are regressions: the computer plays the control (no Steel bid, the rail built,
// all seven fed). Re-recorded on purpose; the old pins are quoted in each test and reproduced with the knob off. The Gold case
// (finding 2) has no trade bid and stays an accepted known cost.
//
// Codex task 73 (PR 62 at d236473 against base 0751455) found two constructed two-turn cases where the computer's meal
// reservation (FR-652) leaves a worker unfed that the planner of base 0751455 feeds, because the reservation changes the
// cash or the rail of a turn and the loss shows only later. Both are pinned here exactly as measured, end to end, each side
// on its own full plans:
// - the Steel bid: on turn 6 the reservation changes the first freight Order, which changes the Timber the computer can sell
//   and frees a cargo hold for a $298 Steel bid; the bid leaves $3,502 against a $3,500 upkeep reserve, so the $100 rail from
//   3-11 to 4-12, which would bring food this turn, is not ordered (a turn-6 variant, and a delayed variant that starves on 7);
// - the Gold: a reserved Fish displaces one Gold ($200) from the turn-6 freight, so on turn 7 the $100 rail is unaffordable.
// All seven people are existing workers in every case, no migrant joins, and no Order of either side is rejected.
//
// How a side is run. The computer's plan of this revision is made live (`computerOrders`, one call per turn on the state that
// the previous settlement left). The plan of base 0751455 cannot be made here, so each of its turns is PINNED below, in full,
// from a run of base's own `computerOrders` in a detached worktree at 0751455 on the same state (for turn 7, on the state that
// base's own turn 6 left). Base's Orders are settled by this revision's engine: the settlement is the same in both revisions
// (checked on the probe: after each of base's turns, the state that base's engine leaves equals this engine's field for
// field, apart from the `rulesRevision` stamp, and the meals match).
// A test here is not a requirement to keep the death or the cost: if one fails because a later change fixed the cause, update
// the pin and the FR-652 record. The pins of the computer's side and of the controls that use the computer's planner fail on base
// 0751455 by design (its computer plays the base column): run there, `Tests 9 failed | 5 passed (14)`; the 5 that pass are the
// premises and the pins of base's own pinned plans.
// The setup is the turn-six setup of `mealSettle.test.ts` (continent, seed 1, Testland the only computer, five End Turns of its
// own plans) with `market: 'world'`; then on turn 6 a war since turn 1 (Testland the aggressor), seven untrained workers, three cars, and the tiles
// 2-8, 3-8, 3-9, 2-10, 3-10 cleared of resource and river; the depot, its farmland and the civilian jobs stay.
import { describe, expect, it } from 'vitest';
import { GOLD_CASH_PER_UNIT } from '@/definisions/cashValues';
import { computerOrders } from '@/engine/ai/players';
import { scriptedPlayer, upkeepReserve } from '@/engine/ai/scriptedPlayer';
import { COMPUTER_SETTINGS } from '@/engine/ai/computerSettings';
import { marketOf } from '@/engine/market/market';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { logisticsSystem } from '@/engine/systems/logisticsSystem';
import { createTurnContext } from '@/engine/turn/context';
import { TURN_PHASES } from '@/engine/turn/phases';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import type { Nation } from '@/types/Nation';
import { MaterialType, ResourceType } from '@/types/Resource';
import { deepFreeze, emptyWarehouse, N1, N2, nationOf, setPair, setTile, setTreasury } from './fixtures';
import { mealOf, migrantsOf, withComputer, withWorkers, type Meal } from './mealSettle';

// ---- the pinned plans of base 0751455 (full Orders, from runs of its `computerOrders`) -----------------------------------

const freight = (allocations: Record<string, number>): Order => ({ kind: 'setTransportAllocations', nationId: N1, allocations });
/** The $100 rail that joins a Grain tile on 4-12 to the depot (3-11 to 4-12): base's engineer orders it on turn 6 of the Steel cases and turn 7 of the Gold case. */
const RAIL: Order = { kind: 'moveAndStartConstruction', nationId: N1, workerId: 'worker-nation-1-7', toTileId: '4-12', structure: 'rail', fromTileId: '3-11' };
const sell = (amount: number): Order => ({ kind: 'sellCommodity', nationId: N1, commodity: ResourceType.Timber, amount });
const prospect = (workerId: string, toTileId: string): Order => ({ kind: 'moveAndStartProspecting', nationId: N1, workerId, toTileId });
const develop = (workerId: string, toTileId: string): Order => ({ kind: 'moveAndStartDevelopment', nationId: N1, workerId, toTileId });
const fabricOff: Order = { kind: 'setProduction', nationId: N1, building: 'textileMill', output: MaterialType.Fabric, amount: 0 };

/** Base's turn 6 of the Steel case with 3 Grain: sells 2 Timber, builds the rail, no bid. Two equal freight Orders around the civilians'. */
const BASE_STEEL_3_T6: Order[] = [
  freight({ grain: 6, fruit: 3, livestock: 2, timber: 3 }),
  fabricOff,
  { kind: 'setProduction', nationId: N1, building: 'lumberMill', output: MaterialType.Paper, amount: 3 },
  sell(2),
  RAIL,
  prospect('worker-nation-1-1', '6-2'),
  freight({ grain: 6, fruit: 3, livestock: 2, timber: 3 }),
];
/** Base's turn 6 of the delayed variant (7 Grain): the same, with Grain 3 in the freight Orders. */
const BASE_STEEL_7_T6: Order[] = [
  freight({ grain: 3, fruit: 3, livestock: 2, timber: 3 }),
  fabricOff,
  { kind: 'setProduction', nationId: N1, building: 'lumberMill', output: MaterialType.Paper, amount: 3 },
  sell(2),
  RAIL,
  prospect('worker-nation-1-1', '6-2'),
  freight({ grain: 3, fruit: 3, livestock: 2, timber: 3 }),
];
/** Base's turn 7 of the delayed variant, on the state that its own turn 6 left: the rail is in service, it buys one Steel. */
const BASE_STEEL_7_T7: Order[] = [
  freight({ grain: 6, fruit: 3, livestock: 2, timber: 6, cotton: 3 }),
  { kind: 'setProduction', nationId: N1, building: 'lumberMill', output: MaterialType.Paper, amount: 0 },
  { kind: 'setProduction', nationId: N1, building: 'lumberMill', output: MaterialType.Paper, amount: 2 },
  { kind: 'buyCommodity', nationId: N1, commodity: MaterialType.Steel, amount: 1 },
  prospect('worker-nation-1-1', '6-3'),
  develop('worker-nation-1-3', '4-5'),
  develop('worker-nation-1-2', '3-12'),
  freight({ grain: 6, fruit: 3, livestock: 2, timber: 6, cotton: 3 }),
];
/** Base's turn 6 of the Gold case: no Fish, so all three cars go to Gold (nothing else collects); no rail yet. */
const BASE_GOLD_T6: Order[] = [freight({ fruit: 3, livestock: 2 }), fabricOff, freight({ fruit: 3, livestock: 2 })];
/** Base's turn 7 of the Gold case, with $3,500: it builds the rail. */
const BASE_GOLD_T7: Order[] = [freight({ grain: 6, fruit: 3, livestock: 2 }), RAIL, freight({ grain: 6, fruit: 3, livestock: 2 })];
/** Base's turn 7 of the Gold case with $200 less ($3,300): no rail is affordable, so no rail. */
const BASE_GOLD_T7_MINUS_200: Order[] = [freight({ grain: 6, fruit: 3, livestock: 2 }), freight({ grain: 6, fruit: 3, livestock: 2 })];

// ---- the setup ----------------------------------------------------------------------------------------------------------

const once = <T>(make: () => T): (() => T) => {
  let made: { value: T } | undefined;
  return () => (made ??= { value: make() }).value;
};

/** Continent, seed 1, Testland the only computer, at the start of turn 6, after five End Turns of the computer's own plans. */
const turnSix = once((): GameState => {
  const game = newGame({ seed: 1, world: 'continent', market: 'world' });
  let state = withComputer(game, nationOf(game, N1).transportCapacity!);
  for (let turn = 1; turn <= 5; turn++) state = resolveTurn(state, computerOrders(state), state.seed).state;
  return state;
});

/** Turn 6 at war with Valdoria (Testland the aggressor): seven untrained workers, three cars, five tiles cleared, Timber at $250. */
function sevenWorkers(): GameState {
  let state = setPair(turnSix(), N1, N2, { war: { since: 1, aggressors: [N1] } });
  for (const id of ['2-8', '3-8', '3-9', '2-10', '3-10']) state = setTile(state, id, { resource: undefined, hasRiver: false });
  state = withWorkers(withComputer(state, 3), 7);
  const market = marketOf(state);
  return { ...state, market: { ...market, prices: { ...market.prices, [ResourceType.Timber]: 250 } } };
}
/** Testland's merchant marine: `ships` and `holds`, an empty trade history. */
const withMarine = (state: GameState, ships: Nation['merchantMarine']['ships'], holds: number): GameState => ({
  ...state,
  nations: state.nations.map(n => (n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, ships, holds, tradeHistory: [] } } : n)),
});

/**
 * The Steel case: level-3 Timber on 3-9, a river on 3-8, one Trader with two holds, $3,800, and a warehouse of only `grain`
 * Grain, 1 Fruit, 13 Timber and 1 Lumber.
 */
function steelStart(grain: number): GameState {
  let state = setTile(setTile(sevenWorkers(), '3-9', { resource: { type: ResourceType.Timber, level: 3 } }), '3-8', { hasRiver: true });
  state = withMarine(state, { trader: 1 }, 2);
  return setTreasury(emptyWarehouse(state, N1, { grain, fruit: 1, timber: 13, lumber: 1 }), N1, 3800);
}
/** The Gold case: level-3 Gold on 2-8, a river on 3-9, no ships and no holds, $3,000, and a warehouse of only 11 Grain. */
function goldStart(): GameState {
  let state = setTile(setTile(sevenWorkers(), '2-8', { resource: { type: ResourceType.Gold, level: 3 } }), '3-9', { hasRiver: true });
  state = withMarine(state, {}, 0);
  return setTreasury(emptyWarehouse(state, N1, { grain: 11 }), N1, 3000);
}

// ---- running a turn -----------------------------------------------------------------------------------------------------

const isFreight = (order: Order): order is Extract<Order, { kind: 'setTransportAllocations' }> => order.kind === 'setTransportAllocations';
const workersOf = (state: GameState): number => Object.values(nationOf(state, N1).industry.workers).reduce((sum, n) => sum + n, 0);

/** The computer's own plan for the turn on `state`, made live (and on a frozen state: a planner never mutates). */
const plan = (state: GameState): Order[] => computerOrders(deepFreeze(state))[N1];
/** The computer's plan with only the Steel bid refused (Codex's control): the planner and its veto hook, nothing else. */
const planWithoutSteelBid = (state: GameState): Order[] =>
  scriptedPlayer(deepFreeze(state), N1, order => !(order.kind === 'buyCommodity' && order.commodity === MaterialType.Steel));

/** What the logistics phase delivers to Testland once `view` is settled up to it: the warehouse's gain, and the Gold sold ($200 a unit). */
function cargoAtLogistics(view: GameState): Record<string, number> {
  const ctx = createTurnContext({ turn: view.turn, seed: view.seed });
  const before = TURN_PHASES.slice(0, TURN_PHASES.indexOf(logisticsSystem)).reduce((s, system) => system(s, ctx), view);
  const after = logisticsSystem(before, ctx);
  const stock = (s: GameState) => nationOf(s, N1).warehouse as Record<string, number>;
  const cargo = Object.fromEntries(
    Object.keys(stock(after)).map(key => [key, stock(after)[key] - (stock(before)[key] ?? 0)] as const).filter(([, units]) => units !== 0),
  );
  const gold = (nationOf(after, N1).treasury - nationOf(before, N1).treasury) / GOLD_CASH_PER_UNIT;
  return gold ? { ...cargo, gold } : cargo;
}

type Turn = {
  /** Testland's cash when the turn starts, and after its Orders are given (before the settlement). */
  opening: number;
  afterOrders: number;
  /** The upkeep reserve after the Orders: the cash that no Order of the computer may spend (FR-213 a). */
  reserve: number;
  /** The buy and sell Orders, as `sell 2 timber`. */
  trade: string[];
  /** Whether a rail is started this turn. */
  rail: boolean;
  /** The meal floor of the final freight Order (FR-652): none for base 0751455. */
  floor: number | undefined;
  /** What the logistics phase delivers: the warehouse's gain and the Gold sold. */
  cargo: Record<string, number>;
  meal: Meal;
  migrants: number;
};
/** One turn: `orders` (every Order accepted) given on `start` and settled by this engine. Returns the facts, and the state for the next turn. */
function playTurn(start: GameState, orders: readonly Order[]): { turn: Turn; next: GameState } {
  const view = orders.reduce((v, order) => {
    const { state, result } = tryApplyOrder(v, order);
    expect(result).toEqual({ ok: true });
    return state;
  }, start);
  const { state: next, events } = resolveTurn(start, { [N1]: [...orders] }, start.seed);
  expect(events.filter(e => e.type === 'order-rejected')).toEqual([]);
  const trade = orders.flatMap(o => (o.kind === 'sellCommodity' ? [`sell ${o.amount} ${o.commodity}`] : o.kind === 'buyCommodity' ? [`buy ${o.amount} ${o.commodity}`] : []));
  return {
    next,
    turn: {
      opening: nationOf(start, N1).treasury,
      afterOrders: nationOf(view, N1).treasury,
      reserve: upkeepReserve(view, N1),
      trade,
      rail: orders.some(o => o.kind === 'moveAndStartConstruction' && o.structure === 'rail'),
      floor: orders.filter(isFreight).at(-1)?.mealFloor,
      cargo: cargoAtLogistics(view),
      meal: mealOf(events),
      migrants: migrantsOf(events),
    },
  };
}
const meal = (fed: number, sick: number, starved: number): Meal => ({ fed, sick, starved });

// ---- the Steel bid ------------------------------------------------------------------------------------------------------

describe('FR-652 FR-1035 was a known cost (accepted 2026-11-29), now a regression (D2): a Steel bid spent the cash for a rail that would deliver food, turn 6 (Codex task 73, finding 1)', () => {
  const run = once(() => {
    const start = steelStart(3);
    return {
      start,
      base: playTurn(start, BASE_STEEL_3_T6),
      computer: playTurn(start, plan(start)),
      control: { orders: planWithoutSteelBid(start), played: playTurn(start, planWithoutSteelBid(start)) },
    };
  });

  it('premise: seven existing workers, three cars, a rail from 3-11 to 4-12 that costs $100, and the control plan differs from the computer\'s only by the Steel bid', () => {
    const { start, control } = run();
    expect(workersOf(start)).toBe(7);
    expect(nationOf(start, N1).transportCapacity).toBe(3);
    expect(scriptedPlayer(deepFreeze(start), N1)).toEqual(plan(start));
    // D2 (FR-1035): the computer's plan is now the control's (was: the control's plus a bid for 1 Steel)
    expect(plan(start).filter(o => o.kind === 'buyCommodity')).toEqual([]);
    expect(plan(start)).toEqual(control.orders);
    expect(control.orders.some(o => o.kind === 'buyCommodity')).toBe(false);
    expect(control.orders).toContainEqual(RAIL);
    expect(BASE_STEEL_3_T6).toContainEqual(RAIL);
  });

  it('base 0751455 sells 2 Timber and builds the rail: the rail brings 1 Grain and 2 Fruit this turn, 6 fed, 1 sick, 0 starved', () => {
    expect(run().base.turn).toEqual({
      opening: 3800, afterOrders: 3600, reserve: 3500, trade: ['sell 2 timber'], rail: true, floor: undefined,
      cargo: { grain: 1, fruit: 2 }, meal: meal(6, 1, 0), migrants: 0,
    } satisfies Turn);
  });

  // Re-recorded by D2 (FR-1035, T-002): was 'sells 1 Timber and bids for 1 Steel; the bid leaves $3,502 against a $3,500
  // reserve, so no rail: 1 Fish and 2 Timber arrive, 5 fed, 0 sick, TWO starved'
  it('FR-1035 regression: the computer keeps the $100 for the food rail, bids for no Steel, builds the rail and feeds all seven (7 fed, 0 sick, 0 starved)', () => {
    const { computer } = run();
    expect(computer.turn).toEqual({
      opening: 3800, afterOrders: 3600, reserve: 3500, trade: ['sell 1 timber'], rail: true, floor: 3,
      cargo: { grain: 1, fruit: 1, fish: 1 }, meal: meal(7, 0, 0), migrants: 0,
    } satisfies Turn);
  });

  it('FR-1035 with the knob off (the computer before D2) the old cost comes back: the Steel bid leaves $3,502 against $3,500, no rail, TWO starved', () => {
    const { start } = run();
    const row = COMPUTER_SETTINGS.normal as { trade: typeof COMPUTER_SETTINGS.normal.trade };
    const saved = row.trade;
    row.trade = { ...saved, keepFoodRail: false };
    try {
      expect(playTurn(start, plan(start)).turn).toEqual({
        opening: 3800, afterOrders: 3502, reserve: 3500, trade: ['sell 1 timber', 'buy 1 steel'], rail: false, floor: 1,
        cargo: { fish: 1, timber: 2 }, meal: meal(5, 0, 2), migrants: 0,
      } satisfies Turn);
    } finally {
      row.trade = saved;
    }
  });

  it('control: the computer\'s own plan with only the Steel bid vetoed sells 1 Timber, builds the rail and feeds all seven (7 fed, 0 sick, 0 starved)', () => {
    expect(run().control.played.turn).toEqual({
      opening: 3800, afterOrders: 3600, reserve: 3500, trade: ['sell 1 timber'], rail: true, floor: 3,
      cargo: { grain: 1, fruit: 1, fish: 1 }, meal: meal(7, 0, 0), migrants: 0,
    } satisfies Turn);
  });
});

describe('FR-652 FR-1035 was a known cost (accepted 2026-11-29), now a regression (D2): the same bid with 7 Grain in stock starved FOUR workers on turn 7 (Codex task 73, finding 1, delayed variant)', () => {
  const run = once(() => {
    const start = steelStart(7);
    const base6 = playTurn(start, BASE_STEEL_7_T6);
    const computer6 = playTurn(start, plan(start));
    const control6 = playTurn(start, planWithoutSteelBid(start));
    return {
      start, base6, computer6, control6,
      base7: playTurn(base6.next, BASE_STEEL_7_T7),
      computer7: playTurn(computer6.next, plan(computer6.next)),
      control7: playTurn(control6.next, plan(control6.next)),
    };
  });

  // Re-recorded by D2 (FR-1035): the computer was 'afterOrders 3502, trade sell 1 timber + buy 1 steel, rail false, floor 1,
  // cargo fish 1 + timber 2, 6 fed, 1 sick'; it now plays the control's turn
  it('FR-1035 turn 6: base built the rail (and sold 2 Timber); the computer now bids for no Steel and builds it too, as the control (7 fed)', () => {
    const { base6, computer6 } = run();
    expect(base6.turn).toEqual({
      opening: 3800, afterOrders: 3600, reserve: 3500, trade: ['sell 2 timber'], rail: true, floor: undefined,
      cargo: { grain: 1, fruit: 2 }, meal: meal(6, 1, 0), migrants: 0,
    } satisfies Turn);
    expect(computer6.turn).toEqual({
      opening: 3800, afterOrders: 3600, reserve: 3500, trade: ['sell 1 timber'], rail: true, floor: 3,
      cargo: { grain: 1, fruit: 1, fish: 1 }, meal: meal(7, 0, 0), migrants: 0,
    } satisfies Turn);
    expect(computer6.turn).toEqual(run().control6.turn);
  });

  it('premise: all seven workers are alive at the start of turn 7 on both sides and on the control', () => {
    const { base6, computer6, control6 } = run();
    for (const side of [base6, computer6, control6]) expect(workersOf(side.next)).toBe(7);
    for (const side of [base6, computer6, control6]) expect(side.next.turn).toBe(7);
  });

  // Re-recorded by D2 (FR-1035): the computer was 'opening 3652, afterOrders 3452, cargo fish 1 + timber 2, 3 fed, 0 sick, 4
  // STARVED'; with its rail built on turn 6 it plays the control's turn 7
  it('FR-1035 turn 7: base, with its rail in service, brings 1 Grain and 2 Fruit (6 fed, 1 sick); the computer, its rail built on turn 6, feeds all seven (7 fed, 0 sick, 0 starved)', () => {
    const { base7, computer7 } = run();
    expect(base7.turn).toEqual({
      opening: 4000, afterOrders: 3400, reserve: 3400, trade: ['buy 1 steel'], rail: false, floor: undefined,
      cargo: { grain: 1, fruit: 2 }, meal: meal(6, 1, 0), migrants: 0,
    } satisfies Turn);
    expect(computer7.turn).toEqual({
      opening: 3750, afterOrders: 3450, reserve: 3400, trade: [], rail: false, floor: 3,
      cargo: { fruit: 2, fish: 1 }, meal: meal(7, 0, 0), migrants: 0,
    } satisfies Turn);
  });

  it('control: with only the turn-6 Steel bid vetoed the computer builds the rail on turn 6 (7 fed) and, planning turn 7 live without a veto, feeds all seven again (7 fed, 0 sick, 0 starved)', () => {
    const { control6, control7 } = run();
    expect(control6.turn).toEqual({
      opening: 3800, afterOrders: 3600, reserve: 3500, trade: ['sell 1 timber'], rail: true, floor: 3,
      cargo: { grain: 1, fruit: 1, fish: 1 }, meal: meal(7, 0, 0), migrants: 0,
    } satisfies Turn);
    expect(control7.turn).toEqual({
      opening: 3750, afterOrders: 3450, reserve: 3400, trade: [], rail: false, floor: 3,
      cargo: { fruit: 2, fish: 1 }, meal: meal(7, 0, 0), migrants: 0,
    } satisfies Turn);
  });
});

// ---- the Gold -----------------------------------------------------------------------------------------------------------

describe('FR-652 known cost (accepted 2026-11-29): a reserved Fish displaces the Gold that would fund next turn\'s food rail (Codex task 73, finding 2)', () => {
  const run = once(() => {
    const start = goldStart();
    const base6 = playTurn(start, BASE_GOLD_T6);
    const computer6 = playTurn(start, plan(start));
    const restoredStart = setTreasury(computer6.next, N1, nationOf(computer6.next, N1).treasury + GOLD_CASH_PER_UNIT);
    const removedStart = setTreasury(base6.next, N1, nationOf(base6.next, N1).treasury - GOLD_CASH_PER_UNIT);
    return {
      start, base6, computer6,
      base7: playTurn(base6.next, BASE_GOLD_T7),
      computer7: playTurn(computer6.next, plan(computer6.next)),
      restored: { start: restoredStart, played: playTurn(restoredStart, plan(restoredStart)) },
      removed: { start: removedStart, played: playTurn(removedStart, BASE_GOLD_T7_MINUS_200) },
    };
  });

  it('premise: seven existing workers, no ship and no hold (so no trade on turn 6), and no rail ordered on turn 6 by either side', () => {
    const { start, computer6, base6 } = run();
    expect(workersOf(start)).toBe(7);
    expect(nationOf(start, N1).merchantMarine).toMatchObject({ holds: 0, ships: {}, tradeHistory: [] });
    expect(base6.turn.trade).toEqual([]);
    expect(computer6.turn.trade).toEqual([]);
    expect(base6.turn.rail).toBe(false);
    expect(computer6.turn.rail).toBe(false);
  });

  it('turn 6: the reserved Fish takes a car from Gold, so the meal is better (5 fed, 2 sick, 0 starved, against 4, 3, 0) and the cash $200 lower ($3,300, against $3,500)', () => {
    const { base6, computer6 } = run();
    expect(base6.turn).toEqual({
      opening: 3000, afterOrders: 3000, reserve: 3500, trade: [], rail: false, floor: undefined,
      cargo: { gold: 3 }, meal: meal(4, 3, 0), migrants: 0,
    } satisfies Turn);
    expect(computer6.turn).toEqual({
      opening: 3000, afterOrders: 3000, reserve: 3500, trade: [], rail: false, floor: 1,
      cargo: { fish: 1, gold: 2 }, meal: meal(5, 2, 0), migrants: 0,
    } satisfies Turn);
    expect(nationOf(base6.next, N1).treasury).toBe(3500);
    expect(nationOf(computer6.next, N1).treasury).toBe(3300);
  });

  it('premise: all seven workers are alive at the start of turn 7 on both sides', () => {
    const { base6, computer6 } = run();
    expect(workersOf(base6.next)).toBe(7);
    expect(workersOf(computer6.next)).toBe(7);
    expect(base6.next.turn).toBe(7);
    expect(computer6.next.turn).toBe(7);
  });

  it('turn 7: base opens with $3,500 (reserve $3,400) and builds the rail (6 fed, 1 sick, 0 starved); the computer opens with $3,300, cannot afford it and ONE worker starves (5 fed, 1 sick, 1 starved)', () => {
    const { base7, computer7 } = run();
    expect(base7.turn).toEqual({
      opening: 3500, afterOrders: 3400, reserve: 3400, trade: [], rail: true, floor: undefined,
      cargo: { grain: 1, fruit: 2 }, meal: meal(6, 1, 0), migrants: 0,
    } satisfies Turn);
    expect(computer7.turn).toEqual({
      opening: 3300, afterOrders: 3300, reserve: 3400, trade: [], rail: false, floor: 1,
      cargo: { fish: 1, gold: 2 }, meal: meal(5, 1, 1), migrants: 0,
    } satisfies Turn);
  });

  it('control: with the missing $200 restored before it plans turn 7 ($3,500) the computer builds the rail and feeds all seven (7 fed, 0 sick, 0 starved)', () => {
    const { restored } = run();
    expect(nationOf(restored.start, N1).treasury).toBe(3500);
    expect(restored.played.turn).toEqual({
      opening: 3500, afterOrders: 3400, reserve: 3400, trade: [], rail: true, floor: 3,
      cargo: { fruit: 2, fish: 1 }, meal: meal(7, 0, 0), migrants: 0,
    } satisfies Turn);
  });

  it('control: base 0751455 with $200 removed ($3,300) builds no rail either, and THREE workers starve (4 fed, 0 sick, 3 starved): the $200 is what the rail needs', () => {
    const { removed } = run();
    expect(nationOf(removed.start, N1).treasury).toBe(3300);
    expect(removed.played.turn).toEqual({
      opening: 3300, afterOrders: 3300, reserve: 3400, trade: [], rail: false, floor: undefined,
      cargo: { gold: 3 }, meal: meal(4, 0, 3), migrants: 0,
    } satisfies Turn);
  });
});
