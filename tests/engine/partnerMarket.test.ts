// M7 nation-to-nation trade (FR-183 to FR-189, FR-191, and the review fix round's FR-242 to FR-244, FR-246,
// FR-249): on the continent the trade phase settles every deal with a counterparty. Minor nations offer what their
// tiles hold and buy goods; Great Powers bid and offer; each commodity settles in the Board of Trade order, each
// minor's units going first to the Great Power it favours.
// Testland is nation-1, Valdoria nation-2; Arvelia minor-1, Sundmark minor-2, Lorran minor-3, Pellis minor-4.
// Continent start offers: timber 8 (Arvelia 4, Sundmark 1, Lorran 2, Pellis 1), coal 5 (3, 1, 0, 1),
// iron ore 4 (2, 1, 1, 0), cotton 5 (2, 1, 0, 2); every minor bids for 2 clothing, 2 furniture, 2 hardware.
import { describe, it, expect } from 'vitest';
import * as engine from '@/engine';
import { newGame } from '@/engine/newGame';
import { computerOrders } from '@/engine/ai/players';
import { tryApplyOrder } from '@/engine/orders/apply';
import { applyBuyCommodity, applySellCommodity } from '@/engine/orders/tradeOrders';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { createTurnRng } from '@/engine/rng';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { tradeDeliverySystem } from '@/engine/systems/tradeDeliverySystem';
import { marketOf, nextPrices } from '@/engine/market/market';
import {
  boardOfTrade, buyersOf, favouritePartner, lastTradeOrdersOf, marketModeOf, minorDemand, minorOffers, partnerRanking, partnerRefusal,
  settledTradeBarrier, tradeBarrier, tradeOrdersTwoTurnsAgoOf,
} from '@/engine/market/partners';
import { readSave, saveOf, SAVE_KEY, SAVE_VERSION, writeSave } from '@/store/persistence';
import { dealBook } from '@/engine/market/dealBook';
import { dealPrice } from '@/engine/market/settlePartners';
import { pairKey } from '@/engine/diplomacy/relations';
import { START_PRICES, TRADE_COMMODITIES } from '@/definisions/marketPrices';
import { BOARD_ORDER } from '@/definisions/partnersMarket';
import type { GameState } from '@/types/GameState';
import type { TradeAmounts, TradeCommodity } from '@/types/Market';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { deepFreeze, N1, N2, nationOf, setPair, setTile, setTreasury, setWarehouse, stockOf, treasury } from './fixtures';

const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const LORRAN = 'minor-3';
const PELLIS = 'minor-4';
const MINORS = [ARVELIA, SUNDMARK, LORRAN, PELLIS];

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const sell = (nationId: string, commodity: string, amount: number): Order =>
  ({ kind: 'sellCommodity', nationId, commodity: commodity as TradeCommodity, amount });
const buy = (nationId: string, commodity: string, amount: number): Order =>
  ({ kind: 'buyCommodity', nationId, commodity: commodity as TradeCommodity, amount });

/** Applies the orders in sequence and fails the test on the first refused one. */
const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);

/**
 * Places bids and offers with their order-time effects (the reserve paid, the units out of the warehouse) but without the
 * order-time check, which since the QA fix round refuses a bid or an offer nobody the nation may trade with could take
 * (FR-252, FR-253). The trade phase must still settle such orders: a bid stands when its consulate is withdrawn or a war
 * is declared after it, and FR-186's step 3 settles any offer against any bid between Great Powers (the steel examples,
 * which no minor sells, so no player can order them now).
 */
const placed = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, o) => (o.kind === 'sellCommodity' ? applySellCommodity(s, o) : o.kind === 'buyCommodity' ? applyBuyCommodity(s, o) : s), state);

/** Test setup: the nation holds a consulate in each minor given (FR-163). */
const consulates = (state: GameState, nationId: string, ...minors: string[]): GameState =>
  minors.reduce((s, m) => setPair(s, nationId, m, { consulates: [...s.diplomacy[pairKey(nationId, m)].consulates, nationId].sort() }), state);
const setHolds = (state: GameState, nationId: string, holds: number): GameState => ({
  ...state,
  nations: state.nations.map(n => (n.id === nationId ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds } } : n)),
});
/**
 * FR-1678 (owner 2026-12-30): an order nobody could fill now is allowed (was refused with this reason, FR-252, FR-253). The
 * order must pass; the answer is the market's reason, which the Board of Trade says and the computer plans by.
 */
const unfilled = (state: GameState, o: Order): string | undefined => {
  if (o.kind !== 'buyCommodity' && o.kind !== 'sellCommodity') throw new Error(o.kind);
  expect({ o, result: validateOrder(state, o) }).toEqual({ o, result: { ok: true } });
  return partnerRefusal(state, o.nationId, o.kind === 'buyCommodity' ? 'buy' : 'sell', o.commodity);
};
const points = (s: GameState, a: string, b: string) => s.diplomacy[pairKey(a, b)].points;

/** The trade phase alone, with the events it emits. */
function trade(s: GameState): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e) }));
  return { state, events };
}

/** The deals as compact rows: [side, nation, counterparty, commodity, amount, unit price]. */
const deals = (events: GameEvent[]) =>
  events.flatMap(e =>
    e.type === 'goods-sold' ? [['sold', e.nationId, e.counterpartyId, e.commodity, e.amount, e.price]]
      : e.type === 'goods-bought' ? [['bought', e.nationId, e.counterpartyId, e.commodity, e.amount, e.price]]
        : []
  );
const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const deliveries = (s: GameState, nationId: string) => marketOf(s).deliveries[nationId] ?? {};
/**
 * T2 (FR-1125, rules "j25"): the deals settle at this turn's clearing price, which the Board shows once the trade phase
 * is over; the tests below read it from the state after the phase (`tests/engine/t2DealPrice.test.ts` checks the step).
 */
const P = (after: GameState, commodity: string) => marketOf(after).prices[commodity as TradeCommodity]!;

it('FR-497 a private steel bid cannot reveal whether a rival can still fund its standing grant', () => {
  let before = setTreasury(continent(), N1, 1000);
  before = setPair(before, N1, ARVELIA, { consulates: [N1], embassies: [N1], points: 30, lockedGrants: { [N1]: 1000 } });
  before = setPair(before, N2, ARVELIA, { consulates: [N2], points: 31 });
  before = setHolds(setWarehouse(before, N2, { clothing: 8 }), N2, 1);
  const after = ordered(before, buy(N1, MaterialType.Steel, 1));
  expect([treasury(before, N1), treasury(after, N1)]).toEqual([1000, 700]);

  const favouriteOnBoard = (state: GameState, viewer: string) =>
    boardOfTrade(state, viewer).find(row => row.commodity === GoodsType.Clothing)!.buyers.find(buyer => buyer.minorId === ARVELIA)!.favouriteId;
  expect([favouriteOnBoard(before, N1), favouriteOnBoard(after, N1)]).toEqual([N1, N2]);
  expect.soft(favouriteOnBoard(after, N2)).toBe(favouriteOnBoard(before, N2));
  expect(computerOrders(after)[N2]).toEqual(computerOrders(before)[N2]);
  expect(favouriteOnBoard(before, N2)).toBe(N2);
  const grantPaid = (state: GameState) => resolveTurn(state, {}, state.seed).events.some(e => e.type === 'grant-paid' && e.nationId === N1 && e.targetId === ARVELIA);
  expect([grantPaid(before), grantPaid(after)]).toEqual([true, false]);
});

describe('FR-242 the market mode (replaces FR-182)', () => {
  it('FR-242 two-islands builds "world" (the v1 market, no mode key, read through marketModeOf), the continent "partners"', () => {
    const v1 = newGame({ seed: 1, world: 'two-islands' });
    expect(marketModeOf(v1)).toBe('world');
    expect(Object.hasOwn(v1.market!, 'mode')).toBe(false);
    expect(continent().market!.mode).toBe('partners');
    expect(marketModeOf(continent())).toBe('partners');
  });

  it('FR-242 newGame({ market }) overrides the world\'s mode both ways', () => {
    expect(marketModeOf(newGame({ seed: 1, world: 'continent', market: 'world' }))).toBe('world');
    expect(newGame({ seed: 1, world: 'continent', market: 'world' }).market).toEqual(newGame({ seed: 1, world: 'two-islands' }).market);
    expect(marketModeOf(newGame({ seed: 1, world: 'two-islands', market: 'partners' }))).toBe('partners');
  });

  it('FR-242 in "partners" nothing is sold to the world: an offer nobody wants comes back, unsold, and pays nothing', () => {
    const s = placed(continent(), sell(N1, MaterialType.Lumber, 2));
    expect(stockOf(s, N1, MaterialType.Lumber)).toBe(8);

    const { state, events } = trade(s);

    expect(deals(events)).toEqual([]);
    expect(ofType(events, 'offer-unsold')).toEqual([{ type: 'offer-unsold', nationId: N1, commodity: MaterialType.Lumber, amount: 2, cause: { kind: 'nobody' } }]);
    expect(stockOf(state, N1, MaterialType.Lumber)).toBe(10);
    expect(treasury(state, N1)).toBe(10000);
  });

  it('FR-242 in "partners" nothing is bought from the world: a bid nobody fills is refunded and nothing arrives', () => {
    const s = placed(continent(), buy(N1, MaterialType.Steel, 2));
    expect(treasury(s, N1)).toBe(9400);

    const { state, events } = trade(s);

    expect(deals(events)).toEqual([]);
    expect(treasury(state, N1)).toBe(10000);
    expect(deliveries(state, N1)).toEqual({});
  });

  it('FR-242 the continent with market "world" trades with the world as in v1: paid at the world price, no counterparty', () => {
    const s = ordered(newGame({ seed: 1, world: 'continent', market: 'world' }), sell(N1, MaterialType.Lumber, 1));

    const { state, events } = trade(s);

    expect(ofType(events, 'goods-sold')).toEqual([{ type: 'goods-sold', nationId: N1, commodity: MaterialType.Lumber, amount: 1, price: 300, income: 300 }]);
    expect(treasury(state, N1)).toBe(10300);
  });

  it('FR-242 the trade phase keeps the mode and clears the orders', () => {
    const { state } = trade(placed(continent(), sell(N1, MaterialType.Lumber, 1)));
    expect(marketOf(state).mode).toBe('partners');
    expect(marketOf(state).orders).toEqual({});
  });
});

describe('FR-183 what minors offer', () => {
  it('FR-183 continent start: one unit per tile holding a tradeable resource, exactly the FR-183 list', () => {
    expect(MINORS.map(m => minorOffers(continent(), m))).toEqual([
      { timber: 4, coal: 3, ironOre: 2, cotton: 1, horses: 1 }, // FR-517: 2 cotton -> 1 cotton + 1 horse at Arvelia.
      { cotton: 1, timber: 1, coal: 1, ironOre: 1 },
      { timber: 2, ironOre: 1 },
      { cotton: 2, coal: 1, timber: 1 },
    ]);
  });

  it('FR-183 at most 6 units of a commodity: Arvelia with 9 timber tiles offers 6', () => {
    let s = continent();
    for (const id of ['10-4', '12-4', '11-5', '12-5', '10-5']) s = setTile(s, id, { resource: { type: ResourceType.Timber, level: 1, discovered: true } });
    expect(minorOffers(s, ARVELIA)).toEqual({ timber: 6, coal: 1, cotton: 1 });
  });

  it('FR-183 FR-744 (replaces "a colony offers nothing") a colony that kept its land offers what a free minor would; an unknown id offers nothing', () => {
    const s = { ...continent(), minorNations: continent().minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
    expect(minorOffers(s, ARVELIA)).toEqual(minorOffers(continent(), ARVELIA));
    expect(minorOffers(s, 'minor-9')).toEqual({});
  });

  it('FR-183 units not sold vanish and the stock is endless: the same offer every turn, whatever was bought', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 3));
    const after = resolveTurn(s, {}, s.seed).state;
    expect(minorOffers(after, ARVELIA)).toEqual(minorOffers(continent(), ARVELIA));
  });
});

describe('FR-184 what minors buy', () => {
  it('FR-184 every minor bids for 2 clothing, 2 furniture and 2 hardware a turn', () => {
    for (const m of MINORS) expect(minorDemand(continent(), m)).toEqual({ clothing: 2, furniture: 2, hardware: 2 });
    expect(minorDemand(continent(), 'minor-9')).toEqual({});
  });

  // FR-224 (M9) replaces FR-249's colony demand: a colony keeps its demand, which only its owner may fill.
  const colonyOfValdoria = (s: GameState): GameState => ({ ...s, minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)) });

  it('FR-224 (replaces FR-249) a colony keeps its demand, which only its owner may fill: Testland\'s clothing for Valdoria\'s colony comes back unsold', () => {
    expect(minorDemand(colonyOfValdoria(continent()), ARVELIA)).toEqual({ clothing: 2, furniture: 2, hardware: 2 });
    // FR-744: a colony that kept its land offers its raw materials (to its owner only)
    expect(minorOffers(colonyOfValdoria(continent()), ARVELIA)).toEqual(minorOffers(continent(), ARVELIA));
    expect(settledTradeBarrier(colonyOfValdoria(continent()), N1, ARVELIA)).toBe('not-a-partner');
    expect(settledTradeBarrier(colonyOfValdoria(continent()), N2, ARVELIA)).toBeUndefined();

    let s = setWarehouse(consulates(colonyOfValdoria(continent()), N1, ARVELIA), N1, { clothing: 2 });
    s = placed(s, sell(N1, GoodsType.Clothing, 2));
    const { events } = trade(s);
    expect(deals(events)).toEqual([]);
    // FR-255: the colony bars Testland ("not-a-partner"); the other minors that buy clothing are those it has no consulate with
    const barred = [
      { countryId: ARVELIA, barrier: 'not-a-partner' },
      ...[SUNDMARK, LORRAN, PELLIS].map(countryId => ({ countryId, barrier: 'no-consulate' })),
    ];
    expect(ofType(events, 'offer-unsold')).toEqual([{ type: 'offer-unsold', nationId: N1, commodity: GoodsType.Clothing, amount: 2, cause: { kind: 'barred', barred } }]);
  });

  // T2 (FR-1125): this turn's price in place of the board price
  it('FR-224 FR-1125 the owner sells to its colony without a consulate, at max(start price, this turn\'s price) a unit', () => {
    const start = START_PRICES[GoodsType.Clothing];
    const withPrice = (price: number): GameState => {
      const s = colonyOfValdoria(continent());
      return { ...s, market: { ...s.market!, prices: { ...s.market!.prices, [GoodsType.Clothing]: price } } };
    };
    for (const [price, paidAtStart] of [[start - 40, true], [start + 40, false]] as const) {
      const s = placed(setWarehouse(withPrice(price), N2, { clothing: 2 }), sell(N2, GoodsType.Clothing, 2));
      const { state, events } = trade(s);
      expect(P(state, GoodsType.Clothing) < start).toBe(paidAtStart);
      expect(deals(events)).toEqual([['sold', N2, ARVELIA, GoodsType.Clothing, 2, Math.max(start, P(state, GoodsType.Clothing))]]);
    }
  });

  // T2 (FR-1125): was $1,800 at the board's $900; now at this turn's price
  it('FR-184 FR-1125 a minor always pays: a nation with $0 sells it 2 furniture at this turn\'s price', () => {
    let s = setTreasury(setWarehouse(consulates(continent(), N1, ARVELIA), N1, { furniture: 2 }), N1, 0);
    s = ordered(s, sell(N1, GoodsType.Furniture, 2));

    const { state, events } = trade(s);

    expect(deals(events)).toEqual([['sold', N1, ARVELIA, GoodsType.Furniture, 2, P(state, GoodsType.Furniture)]]);
    expect(treasury(state, N1)).toBe(2 * P(state, GoodsType.Furniture));
  });
});

describe('FR-185 who may trade', () => {
  it('FR-185 a Great Power and a minor need a consulate: without one no deal, the bid refunded', () => {
    const s = placed(continent(), buy(N1, ResourceType.Coal, 2));
    const { state, events } = trade(s);
    expect(deals(events)).toEqual([]);
    expect(treasury(state, N1)).toBe(10000);
    expect(tradeBarrier(continent(), N1, ARVELIA)).toBe('no-consulate');
  });

  it('FR-185 FR-163 a consulate ordered this turn counts in this turn\'s trade (the diplomacy phase runs first)', () => {
    const s = ordered(continent(), { kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: ARVELIA }, buy(N1, ResourceType.Coal, 2));
    expect(tradeBarrier(s, N1, ARVELIA)).toBeUndefined();

    const { state, events } = resolveTurn(s, {}, s.seed);

    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Coal, 2, P(state, ResourceType.Coal)]]);
  });

  it('FR-185 FR-167 at war: no deal even with a consulate; a war declared this turn already stops this turn\'s trade', () => {
    const atWar = setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { war: { aggressors: [N1], since: 1 } });
    expect(tradeBarrier(atWar, N1, ARVELIA)).toBe('at-war');
    expect(deals(trade(placed(atWar, buy(N1, ResourceType.Coal, 2))).events)).toEqual([]);

    const declared = ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2), { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA });
    expect(deals(resolveTurn(declared, {}, declared.seed).events)).toEqual([]);
  });

  it('FR-185 FR-171 a boycott by either side stops trade', () => {
    for (const boycotter of [N1, ARVELIA]) {
      const s = setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { boycotts: [boycotter] });
      expect(tradeBarrier(s, N1, ARVELIA)).toBe('boycott');
      expect(deals(trade(placed(s, buy(N1, ResourceType.Coal, 2))).events)).toEqual([]);
    }
  });

  it('FR-185 two Great Powers trade without a consulate, but not at war or under a boycott', () => {
    const open = setPair(continent(), N1, N2, { consulates: [], embassies: [] });
    expect(tradeBarrier(open, N1, N2)).toBeUndefined();
    const steel = (s: GameState) => placed(s, sell(N2, MaterialType.Steel, 1), buy(N1, MaterialType.Steel, 1));
    const traded = trade(steel(open));
    const p = P(traded.state, MaterialType.Steel);
    expect(deals(traded.events)).toEqual([['sold', N2, N1, MaterialType.Steel, 1, p], ['bought', N1, N2, MaterialType.Steel, 1, p]]);

    for (const patch of [{ war: { aggressors: [N2], since: 1 } }, { boycotts: [N2] }]) {
      const s = setPair(open, N1, N2, patch);
      expect(tradeBarrier(s, N1, N2)).toBe('war' in patch ? 'at-war' : 'boycott');
      expect(deals(trade(steel(s)).events)).toEqual([]);
    }
  });

  it('FR-185 minors never trade with each other; nobody trades with itself or an unknown country', () => {
    expect(tradeBarrier(continent(), ARVELIA, SUNDMARK)).toBe('not-a-partner');
    expect(tradeBarrier(continent(), N1, N1)).toBe('not-a-partner');
    expect(tradeBarrier(continent(), N1, 'minor-9')).toBe('not-a-partner');
  });
});

describe('FR-246 tradeBarrier sees this turn\'s diplomacy as the diplomacy phase will resolve it', () => {
  const policy = (boycott: boolean, targetId = ARVELIA): Order => ({ kind: 'setTradePolicy', nationId: N1, targetId, subsidyPercent: 0, boycott });

  it('FR-246 a war declared this turn: "at-war" before End Turn, and at End Turn no deal, the reserve refunded', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2), { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA });
    expect(tradeBarrier(s, N1, ARVELIA)).toBe('at-war');
    expect(boardOfTrade(s, N1).find(r => r.commodity === ResourceType.Coal)!.sellers[0]).toMatchObject({ minorId: ARVELIA, barrier: 'at-war' });

    const { state, events } = resolveTurn(s, {}, s.seed);
    expect(deals(events)).toEqual([]);
    expect(treasury(state, N1)).toBe(10000 - 100); // FR-202: the start army's upkeep, no deal
  });

  it('FR-246 a boycott lifted this turn: no barrier before End Turn, and the deal goes ahead', () => {
    const s = ordered(setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { boycotts: [N1] }), policy(false), buy(N1, ResourceType.Coal, 2));
    expect(tradeBarrier(s, N1, ARVELIA)).toBeUndefined();
    const { state, events } = resolveTurn(s, {}, s.seed);
    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Coal, 2, P(state, ResourceType.Coal)]]);
  });

  it('FR-246 a boycott set this turn: "boycott" before End Turn, and no deal', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2), policy(true));
    expect(tradeBarrier(s, N1, ARVELIA)).toBe('boycott');
    expect(deals(resolveTurn(s, {}, s.seed).events)).toEqual([]);
  });

  it('FR-246 a peace with a minor this turn ends the war before trade: the barrier is the missing consulate, not the war', () => {
    const atWar = setPair(continent(), N1, ARVELIA, { war: { aggressors: [N1], since: 1 } });
    expect(tradeBarrier(atWar, N1, ARVELIA)).toBe('at-war');
    const peace = ordered(atWar, { kind: 'proposeOverture', nationId: N1, overture: 'peace', targetId: ARVELIA });
    expect(tradeBarrier(peace, N1, ARVELIA)).toBe('no-consulate');
  });

  it('FR-246 the forecast changes nothing: the state given is left as it was', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA), policy(true));
    const frozen = deepFreeze(structuredClone(s));
    expect(tradeBarrier(frozen, N1, ARVELIA)).toBe('boycott');
    expect(frozen).toEqual(s);
  });
});

describe('FR-186 matching in the Board of Trade order', () => {
  it('FR-186 BOARD_ORDER: the 15 Imp1 rows, then fuel and oil', () => {
    expect(BOARD_ORDER).toEqual([
      'clothing', 'furniture', 'hardware', 'armaments', 'cannedFood', 'fabric', 'lumber', 'paper', 'steel',
      'cotton', 'wool', 'timber', 'coal', 'ironOre', 'horses', 'fuel', 'oil',
    ]);
    expect([...BOARD_ORDER].sort()).toEqual([...TRADE_COMMODITIES].sort());
  });

  it('FR-186 example: Arvelia offers 3 coal, Testland (favourite) bids 2 and Valdoria 4: Testland 2, Valdoria 1', () => {
    let s = setPair(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N1, ARVELIA, { points: 31 });
    s = ordered(s, buy(N1, ResourceType.Coal, 2), buy(N2, ResourceType.Coal, 4));

    const { state, events } = trade(s);

    const coal = P(state, ResourceType.Coal);
    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Coal, 2, coal], ['bought', N2, ARVELIA, ResourceType.Coal, 1, coal]]);
    expect(ofType(events, 'offer-missed')).toEqual([]);
    expect([deliveries(state, N1), deliveries(state, N2)]).toEqual([{ coal: 2 }, { coal: 1 }]);
    expect([treasury(state, N1), treasury(state, N2)]).toEqual([10000 - 2 * coal, 10000 - coal]);
  });

  it('FR-186 FR-188 example: Valdoria offers 2 steel, Testland bids 3 and no minor sells steel: Testland buys the 2 with its own holds', () => {
    // The seller's holds are not used: Valdoria has none left at settlement
    let s = setHolds(placed(continent(), sell(N2, MaterialType.Steel, 2), buy(N1, MaterialType.Steel, 3)), N2, 0);
    let { state, events } = trade(s);
    let steel = P(state, MaterialType.Steel);
    expect(deals(events)).toEqual([['sold', N2, N1, MaterialType.Steel, 2, steel], ['bought', N1, N2, MaterialType.Steel, 2, steel]]);
    expect([treasury(state, N1), treasury(state, N2)]).toEqual([10000 - 2 * steel, 10000 + 2 * steel]);
    expect(stockOf(state, N2, MaterialType.Steel)).toBe(8);

    // The buyer's holds are: with 1 hold left Testland takes 1 and the other reached it and passed on
    s = setHolds(placed(continent(), sell(N2, MaterialType.Steel, 2), buy(N1, MaterialType.Steel, 3)), N1, 1);
    ({ state, events } = trade(s));
    steel = P(state, MaterialType.Steel);
    expect(deals(events)).toEqual([['sold', N2, N1, MaterialType.Steel, 1, steel], ['bought', N1, N2, MaterialType.Steel, 1, steel]]);
    expect(ofType(events, 'offer-missed')).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: N2, commodity: MaterialType.Steel, amount: 1, reason: 'no-hold' },
    ]);
    expect(ofType(events, 'offer-unsold')).toEqual([{ type: 'offer-unsold', nationId: N2, commodity: MaterialType.Steel, amount: 1 }]);
    expect(stockOf(state, N2, MaterialType.Steel)).toBe(9);
  });

  it('FR-186 the commodities settle top-down: with 1 hold left Testland gets its cotton (row 10) and misses its coal (row 13)', () => {
    const s = setHolds(ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 1), buy(N1, ResourceType.Cotton, 1)), N1, 1);

    const { state, events } = trade(s);

    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Cotton, 1, P(state, ResourceType.Cotton)]]);
    expect(ofType(events, 'offer-missed')).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: ARVELIA, commodity: ResourceType.Coal, amount: 1, reason: 'no-hold' },
    ]);
    expect(treasury(state, N1)).toBe(10000 - P(state, ResourceType.Cotton));
  });

  // M13 review fix round, FR-540: Valdoria's coal offer was ordered through the order-time check, which counted
  // Testland's bid of this turn as a buyer; that read of another nation's order of this turn is gone (FR-497), so the offer
  // is placed without the check (as the other settlement tests do). What the settlement does with it is unchanged.
  it('FR-186 step 1 before step 3: Testland bids 4 coal, takes Arvelia\'s 3, then 1 of Valdoria\'s 2', () => {
    const s = placed(ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 4)), sell(N2, ResourceType.Coal, 2));

    const { state, events } = trade(s);

    const coal = P(state, ResourceType.Coal);
    expect(deals(events)).toEqual([
      ['bought', N1, ARVELIA, ResourceType.Coal, 3, coal],
      ['sold', N2, N1, ResourceType.Coal, 1, coal],
      ['bought', N1, N2, ResourceType.Coal, 1, coal],
    ]);
    // FR-255: Testland, the one buyer, wanted no more
    expect(ofType(events, 'offer-unsold')).toEqual([{ type: 'offer-unsold', nationId: N2, commodity: ResourceType.Coal, amount: 1, cause: { kind: 'used-up' } }]);
    expect(stockOf(state, N2, ResourceType.Coal)).toBe(9);
  });

  it('FR-186 step 2 before step 3: Arvelia\'s demand takes Testland\'s 2 clothing before Valdoria\'s bid', () => {
    let s = setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 2 });
    s = placed(ordered(s, sell(N1, GoodsType.Clothing, 2)), buy(N2, GoodsType.Clothing, 2));

    const { state, events } = trade(s);

    expect(deals(events)).toEqual([['sold', N1, ARVELIA, GoodsType.Clothing, 2, P(state, GoodsType.Clothing)]]);
    expect([treasury(state, N1), treasury(state, N2)]).toEqual([10000 + 2 * P(state, GoodsType.Clothing), 10000]);
  });

  it('FR-186 minors in id order, one event per counterparty: 4 coal from Arvelia (3) and Sundmark (1), not Pellis', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA, SUNDMARK, PELLIS), buy(N1, ResourceType.Coal, 4));

    const { state, events } = trade(s);

    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Coal, 3, 100], ['bought', N1, SUNDMARK, ResourceType.Coal, 1, 100]]);
    expect(deliveries(state, N1)).toEqual({ coal: 4 });
  });

  it('FR-186 FR-188 a minor\'s demand takes a hold of the seller: with 1 hold left Testland sells 1 of 2 clothing, the other comes back', () => {
    let s = setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 2 });
    s = setHolds(ordered(s, sell(N1, GoodsType.Clothing, 2)), N1, 1);

    const { state, events } = trade(s);

    expect(deals(events)).toEqual([['sold', N1, ARVELIA, GoodsType.Clothing, 1, P(state, GoodsType.Clothing)]]);
    // FR-255: Arvelia still wanted one, but Testland had no hold left
    expect(ofType(events, 'offer-unsold')).toEqual([{ type: 'offer-unsold', nationId: N1, commodity: GoodsType.Clothing, amount: 1, cause: { kind: 'no-hold' } }]);
    expect(stockOf(state, N1, GoodsType.Clothing)).toBe(1);
  });

  it('FR-186 a minor\'s demand is filled from several sellers in its order: Arvelia buys 2 furniture, 1 from each when each offers 1', () => {
    let s = setWarehouse(setWarehouse(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N1, { furniture: 1 }), N2, { furniture: 1 });
    s = ordered(s, sell(N1, GoodsType.Furniture, 1), sell(N2, GoodsType.Furniture, 1));

    // M12 FR-401: at equal points seed 1's Arvelia favours Valdoria (until M12 turn 1's intentOrder put Testland first)
    const { state, events } = trade(s);
    const furniture = P(state, GoodsType.Furniture);
    expect(deals(events)).toEqual([['sold', N2, ARVELIA, GoodsType.Furniture, 1, furniture], ['sold', N1, ARVELIA, GoodsType.Furniture, 1, furniture]]);
  });

  it('FR-186 FR-013 the trade phase leaves a deep-frozen input unchanged', () => {
    let s = setWarehouse(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N1, { clothing: 2 });
    s = ordered(s, sell(N1, GoodsType.Clothing, 2), buy(N1, ResourceType.Coal, 2), buy(N2, ResourceType.Coal, 2));
    const snapshot = structuredClone(s);
    const frozen = deepFreeze(structuredClone(s));

    trade(frozen);

    expect(frozen).toEqual(snapshot);
  });

  it('FR-186 FR-173 the order of state.nations changes nothing', () => {
    let s = consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA);
    s = ordered(s, buy(N1, ResourceType.Coal, 2), buy(N2, ResourceType.Coal, 2));
    const swapped = { ...s, nations: [...s.nations].reverse() };

    const a = trade(s);
    const b = trade(swapped);

    expect(b.events).toEqual(a.events);
    expect({ ...b.state, nations: [...b.state.nations].reverse() }).toEqual(a.state);
  });
});

describe('FR-187 the favourite partner', () => {
  it('FR-187 example: Testland at 30 points with a 10% subsidy (35) comes before Valdoria at 33 with none', () => {
    let s = setPair(continent(), N1, ARVELIA, { points: 30, consulates: [N1], subsidies: { [N1]: 10 } });
    s = setPair(s, N2, ARVELIA, { points: 33 });
    expect(partnerRanking(s, ARVELIA)).toEqual([N1, N2]);
    expect(favouritePartner(s, ARVELIA)).toBe(N1);
    expect(favouritePartner(setPair(s, N1, ARVELIA, { subsidies: {} }), ARVELIA)).toBe(N2);
  });

  it('M12 FR-401 (replaces FR-187\'s ties in intentOrder of the turn) at equal points each minor favours one Great Power on all 40 turns', () => {
    const s = continent();
    for (const minor of s.minorNations) {
      const favourites = new Set(Array.from({ length: 40 }, (_, i) => favouritePartner({ ...s, turn: i + 1 }, minor.id)));
      expect({ minor: minor.id, favourites: favourites.size }).toEqual({ minor: minor.id, favourites: 1 });
    }
  });

  it('M12 FR-401 the tie order is fixed per minor from the seed and the minor id: seed 1 Valdoria first with Arvelia, Sundmark and Lorran, Testland with Pellis; seed 4 Testland with Arvelia and Lorran', () => {
    const firsts = (s: GameState) => s.minorNations.map(m => [m.id, partnerRanking(s, m.id)[0]]);
    expect(firsts(continent())).toEqual([['minor-1', N2], ['minor-2', N2], ['minor-3', N2], ['minor-4', N1]]);
    expect(firsts(newGame({ seed: 4, world: 'continent' }))).toEqual([['minor-1', N1], ['minor-2', N2], ['minor-3', N1], ['minor-4', N2]]);
    // no random stream is drawn (FR-019): the same state gives the same order whatever the turn and however often asked
    expect(firsts({ ...continent(), turn: 7 })).toEqual(firsts(continent()));
  });

  it('FR-187 the favourite gets the first units: Valdoria at 33 takes 2 of Arvelia\'s 3 coal, Testland 1', () => {
    let s = setPair(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N2, ARVELIA, { points: 33 });
    s = ordered(s, buy(N1, ResourceType.Coal, 2), buy(N2, ResourceType.Coal, 2));

    expect(deals(trade(s).events)).toEqual([['bought', N2, ARVELIA, ResourceType.Coal, 2, 100], ['bought', N1, ARVELIA, ResourceType.Coal, 1, 100]]);
  });

  it.each([1, 2])('M12 FR-401 with equal points Arvelia serves Valdoria first on turn %i too (seed 1)', turn => {
    let s = { ...consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), turn };
    s = ordered(s, buy(N1, ResourceType.Coal, 2), buy(N2, ResourceType.Coal, 2));

    const { state, events } = trade(s);
    const coal = P(state, ResourceType.Coal);
    expect(deals(events)).toEqual([['bought', N2, ARVELIA, ResourceType.Coal, 2, coal], ['bought', N1, ARVELIA, ResourceType.Coal, 1, coal]]);
  });
});

describe('FR-188 holds', () => {
  // Re-recorded by J4 FR-1228 (rules "j4", OC-05): was "offers and bids together at most 4 holds", the timber bid refused
  // beside the lumber offer; now the offers take no hold when placed and the bids together fit the 4 holds
  it('FR-188 FR-1228 the order-time check: the bids together at most 4 holds, an offer beside them takes none', () => {
    const s = placed(ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 3)), sell(N1, MaterialType.Lumber, 1));
    expect(validateOrder(s, buy(N1, ResourceType.Timber, 1))).toEqual({ ok: true });
    expect(validateOrder(s, buy(N1, ResourceType.Timber, 2))).toEqual({ ok: false, reason: 'limit-reached' });
  });

  it('FR-188 4 holds carry 4 units: bids of 2 coal and 2 timber are all bought in one turn', () => {
    let s = consulates(continent(), N1, ARVELIA);
    s = ordered(s, buy(N1, ResourceType.Coal, 2), buy(N1, ResourceType.Timber, 2));
    const { state, events } = trade(s);
    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Timber, 2, P(state, ResourceType.Timber)], ['bought', N1, ARVELIA, ResourceType.Coal, 2, P(state, ResourceType.Coal)]]);
  });

  it('FR-188 each hold carries one unit a turn: with 3 holds at settlement the fourth unit passes on, the rest of the offer to Valdoria', () => {
    // Testland is Arvelia's favourite by 1 point (M12 FR-401: at equal points seed 1's Arvelia favours Valdoria)
    let s = setPair(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N1, ARVELIA, { points: 31 });
    s = setHolds(ordered(s, buy(N1, ResourceType.Timber, 4), buy(N2, ResourceType.Timber, 1)), N1, 3);

    const { state, events } = trade(s);

    const timber = P(state, ResourceType.Timber);
    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Timber, 3, timber], ['bought', N2, ARVELIA, ResourceType.Timber, 1, timber]]);
    expect(ofType(events, 'offer-missed')).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: ARVELIA, commodity: ResourceType.Timber, amount: 1, reason: 'no-hold' },
    ]);
  });
});

describe('FR-189 prices and cash', () => {
  const subsidised = (percent: 5 | 10 | 25) => setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { subsidies: { [N1]: percent } });

  // T2 (FR-1125) re-recorded the FR-189 examples: the formula's own numbers (P = 100, 900, 105, 1,369) are checked on
  // `dealPrice`; the trades settle at this turn's price P, read from the state after the phase.
  it('FR-189 FR-1125 example: 10% subsidy toward Arvelia, 2 coal cost floor(P x 1.1) each ($110 at P = 100), $200 reserved and the rest paid', () => {
    expect(dealPrice(100, 10)).toBe(110);
    const s = ordered(subsidised(10), buy(N1, ResourceType.Coal, 2));
    expect(treasury(s, N1)).toBe(9800);

    const { state, events } = trade(s);

    const price = dealPrice(P(state, ResourceType.Coal), 10);
    expect(ofType(events, 'goods-bought')).toEqual([
      { type: 'goods-bought', nationId: N1, commodity: ResourceType.Coal, amount: 2, price, cost: 2 * price, counterpartyId: ARVELIA },
    ]);
    expect(treasury(state, N1)).toBe(10000 - 2 * price);
  });

  it('FR-189 FR-1125 example: 1 clothing sells for floor(P x 0.9) with a 10% subsidy ($810 at P = 900)', () => {
    expect(dealPrice(900, -10)).toBe(810);
    const s = ordered(setWarehouse(subsidised(10), N1, { clothing: 1 }), sell(N1, GoodsType.Clothing, 1));

    const { state, events } = trade(s);

    const price = dealPrice(P(state, GoodsType.Clothing), -10);
    expect(ofType(events, 'goods-sold')).toEqual([
      { type: 'goods-sold', nationId: N1, commodity: GoodsType.Clothing, amount: 1, price, income: price, counterpartyId: ARVELIA },
    ]);
    expect(treasury(state, N1)).toBe(10000 + price);
  });

  it('FR-189 FR-1125 the price is rounded down: wool-like P = 105 with 10% is $115, sold with 5% at P = 1,369 is $1,300', () => {
    expect([dealPrice(105, 10), dealPrice(1369, -10), dealPrice(1369, -5)]).toEqual([115, 1232, 1300]);
    let s = subsidised(10);
    s = { ...s, market: { ...marketOf(s), prices: { ...marketOf(s).prices, timber: 105, furniture: 1369 } } };
    s = ordered(setWarehouse(s, N1, { furniture: 1 }), buy(N1, ResourceType.Timber, 1), sell(N1, GoodsType.Furniture, 1));
    const ten = trade(s);
    expect(deals(ten.events)).toEqual([
      ['sold', N1, ARVELIA, GoodsType.Furniture, 1, Math.floor(P(ten.state, GoodsType.Furniture) * 0.9)],
      ['bought', N1, ARVELIA, ResourceType.Timber, 1, Math.floor(P(ten.state, ResourceType.Timber) * 1.1)],
    ]);

    const five = { ...subsidised(5), market: { ...marketOf(continent()), prices: { ...START_PRICES, furniture: 1369 } } };
    const sold = trade(ordered(setWarehouse(five, N1, { furniture: 1 }), sell(N1, GoodsType.Furniture, 1)));
    expect(deals(sold.events)).toEqual([['sold', N1, ARVELIA, GoodsType.Furniture, 1, Math.floor(P(sold.state, GoodsType.Furniture) * 0.95)]]);
  });

  it('FR-189 FR-1125 between Great Powers the buyer pays P less the seller\'s subsidy toward it; the unused reserve comes back', () => {
    let s = setPair(continent(), N1, N2, { subsidies: { [N2]: 10 } });
    s = placed(s, sell(N2, MaterialType.Steel, 2), buy(N1, MaterialType.Steel, 3));

    const { state, events } = trade(s);

    const price = dealPrice(P(state, MaterialType.Steel), -10);
    expect(deals(events)).toEqual([['sold', N2, N1, MaterialType.Steel, 2, price], ['bought', N1, N2, MaterialType.Steel, 2, price]]);
    expect([treasury(state, N1), treasury(state, N2)]).toEqual([10000 - 2 * price, 10000 + 2 * price]);
  });

  it('FR-189 FR-1125 the buyer\'s own subsidy toward the seller changes nothing between Great Powers', () => {
    let s = setPair(continent(), N1, N2, { subsidies: { [N1]: 25 } });
    s = placed(s, sell(N2, MaterialType.Steel, 1), buy(N1, MaterialType.Steel, 1));
    const { state, events } = trade(s);
    const steel = P(state, MaterialType.Steel);
    expect(deals(events)).toEqual([['sold', N2, N1, MaterialType.Steel, 1, steel], ['bought', N1, N2, MaterialType.Steel, 1, steel]]);
  });

  it('FR-189 FR-244 FR-1125 a unit the treasury cannot cover is not bought: offer-missed "no-cash", the rest of the reserve refunded', () => {
    // 25%: floor(P x 1.25) a coal, about $125. After the bid of 2 ($200 reserved) $30 is left: the first coal comes out of
    // the reserve, the second needs more than the rest of it and the $30.
    let s = setTreasury(subsidised(25), N1, 230);
    s = ordered(s, buy(N1, ResourceType.Coal, 2));
    expect(treasury(s, N1)).toBe(30);

    const { state, events } = trade(s);

    const price = dealPrice(P(state, ResourceType.Coal), 25);
    expect(price > 230 - price).toBe(true);
    expect(deals(events)).toEqual([['bought', N1, ARVELIA, ResourceType.Coal, 1, price]]);
    expect(ofType(events, 'offer-missed')).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: ARVELIA, commodity: ResourceType.Coal, amount: 1, reason: 'no-cash' },
    ]);
    expect(treasury(state, N1)).toBe(230 - price);
  });

  it('FR-189 offered units left the warehouse when ordered; unsold ones are back at the end of the phase; bought ones arrive with the deliveries', () => {
    let s = setWarehouse(consulates(continent(), N1, ARVELIA), N1, { furniture: 3 });
    s = ordered(s, sell(N1, GoodsType.Furniture, 3), buy(N1, ResourceType.Coal, 1));
    expect(stockOf(s, N1, GoodsType.Furniture)).toBe(0);

    const { state } = trade(s);
    expect(stockOf(state, N1, GoodsType.Furniture)).toBe(1);
    expect(stockOf(state, N1, ResourceType.Coal)).toBe(10);
    expect(deliveries(state, N1)).toEqual({ coal: 1 });
    expect(stockOf(tradeDeliverySystem(state, createTurnContext({ turn: 1 })), N1, ResourceType.Coal)).toBe(11);
  });
});

describe('FR-243 prices follow the Great Powers\' deals (replaces FR-190)', () => {
  /** This turn's drift of one commodity: its draw of the shared stream, in TRADE_COMMODITIES order (FR-065). */
  const driftOf = (s: GameState, commodity: TradeCommodity): number => {
    const rng = createTurnRng(s.seed, s.turn + 1);
    const draws = TRADE_COMMODITIES.map(() => rng.next());
    return (draws[TRADE_COMMODITIES.indexOf(commodity)] * 2 - 1) * 0.03;
  };

  it('FR-243 the next prices are FR-065 on the units the Great Powers bought minus the units they sold, one ctx.rng draw per commodity', () => {
    let s = setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 2 });
    s = ordered(s, buy(N1, ResourceType.Timber, 2), sell(N1, GoodsType.Clothing, 2));
    const sold: TradeAmounts = { clothing: 2 };
    const bought: TradeAmounts = { timber: 2 };

    const { state } = trade(s);

    expect(marketOf(state).prices).toEqual(nextPrices(START_PRICES, sold, bought, createTurnRng(s.seed, s.turn + 1)));
  });

  it('FR-243 the minors\' offers and demand alone move no price: with every consulate and no order, each price moves by its drift only', () => {
    const s = consulates(consulates(continent(), N1, ...MINORS), N2, ...MINORS);

    const { state } = trade(s);

    expect(marketOf(state).prices).toEqual(nextPrices(START_PRICES, {}, {}, createTurnRng(s.seed, s.turn + 1)));
    // Before the fix the minors' 24 units of goods demand and their unsold raw offers pushed every turn
    expect(marketOf(state).prices.clothing).toBe(Math.round(900 * (1 + driftOf(s, GoodsType.Clothing))));
  });

  it('FR-243 example: Testland buys 4 timber from minors and nobody sells timber: push +2%; with no trade, the drift only', () => {
    const base = consulates(continent(), N1, ARVELIA);
    const drift = driftOf(base, ResourceType.Timber);

    const bought = trade(ordered(base, buy(N1, ResourceType.Timber, 4))).state;
    const idle = trade(base).state;

    expect(marketOf(bought).prices.timber).toBe(Math.round(100 * (1 + drift + 0.02)));
    expect(marketOf(idle).prices.timber).toBe(Math.round(100 * (1 + drift)));
    expect(marketOf(bought).prices.timber - marketOf(idle).prices.timber).toBe(2);
  });

  it('FR-243 example: Testland sells 2 clothing to Arvelia: push -1%', () => {
    const s = ordered(setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 2 }), sell(N1, GoodsType.Clothing, 2));
    expect(marketOf(trade(s).state).prices.clothing).toBe(Math.round(900 * (1 + driftOf(s, GoodsType.Clothing) - 0.01)));
  });

  it('FR-243 a deal between two Great Powers nets out: Valdoria sells Testland 2 steel, the steel price moves by its drift only', () => {
    const s = placed(continent(), sell(N2, MaterialType.Steel, 2), buy(N1, MaterialType.Steel, 2));
    const { state, events } = trade(s);
    const steel = Math.round(300 * (1 + driftOf(s, MaterialType.Steel)));
    expect(marketOf(state).prices.steel).toBe(steel);
    // T2 (FR-1125): the deal settles at that price
    expect(deals(events)).toEqual([['sold', N2, N1, MaterialType.Steel, 2, steel], ['bought', N1, N2, MaterialType.Steel, 2, steel]]);
  });
});

describe('FR-191 FR-172 trade raises relations', () => {
  it('FR-191 example: Testland buys 2 coal and 1 timber from Arvelia and sells it 1 clothing: +3', () => {
    let s = setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 1 });
    s = ordered(s, buy(N1, ResourceType.Coal, 2), buy(N1, ResourceType.Timber, 1), sell(N1, GoodsType.Clothing, 1));

    const { state, events } = trade(s);

    expect(points(state, N1, ARVELIA)).toBe(33);
    expect(ofType(events, 'relation-changed')).toEqual([]);
  });

  it('FR-172 example: 39 points (yellow) and one trade make 40 (beige): relation-changed from 3 to 4 for the Great Power', () => {
    let s = setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { points: 39 });
    s = ordered(s, buy(N1, ResourceType.Coal, 1));

    const { state, events } = trade(s);

    expect(points(state, N1, ARVELIA)).toBe(40);
    expect(ofType(events, 'relation-changed')).toEqual([{ type: 'relation-changed', nationId: N1, otherId: ARVELIA, from: 3, to: 4 }]);
  });

  it('FR-191 each pair gains on its own: coal from Arvelia and Sundmark raises both pairs by 1', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA, SUNDMARK), buy(N1, ResourceType.Coal, 4));
    const { state } = trade(s);
    expect([points(state, N1, ARVELIA), points(state, N1, SUNDMARK), points(state, N1, PELLIS)]).toEqual([31, 31, 30]);
  });

  it('FR-191 a Great Power pair gains while it holds an embassy; at 49 one trade makes level 5 for both', () => {
    const steel = (s: GameState) => placed(s, sell(N2, MaterialType.Steel, 1), buy(N1, MaterialType.Steel, 1));
    expect(points(trade(steel(continent())).state, N1, N2)).toBe(41);
    expect(points(trade(steel(setPair(continent(), N1, N2, { consulates: [], embassies: [] }))).state, N1, N2)).toBe(40);

    const { events } = trade(steel(setPair(continent(), N1, N2, { points: 49 })));
    expect(ofType(events, 'relation-changed')).toEqual([
      { type: 'relation-changed', nationId: N1, otherId: N2, from: 4, to: 5 },
      { type: 'relation-changed', nationId: N2, otherId: N1, from: 4, to: 5 },
    ]);
  });

  it('FR-191 FR-172 no deal, no change; the points stay at most 89', () => {
    expect(points(trade(placed(continent(), buy(N1, ResourceType.Coal, 2))).state, N1, ARVELIA)).toBe(30);
    const top = ordered(setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { points: 89 }), buy(N1, ResourceType.Coal, 1));
    expect(points(trade(top).state, N1, ARVELIA)).toBe(89);
  });
});

// FR-636 (M18j): the Deal Book also lists the turn's Overseas Profits, empty without a holding.
describe('FR-244 deal events and the Deal Book data (replaces FR-192)', () => {
  /** Testland with a 10% subsidy toward Arvelia: sells 1 clothing, buys 2 coal, has no hold left for its iron ore. */
  function ledgerTurn() {
    let s = setPair(setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 1 }), N1, ARVELIA, { subsidies: { [N1]: 10 } });
    s = setHolds(ordered(s, sell(N1, GoodsType.Clothing, 1), buy(N1, ResourceType.Coal, 2), buy(N1, ResourceType.IronOre, 1)), N1, 3);
    return trade(s);
  }

  it('FR-244 in "partners" goods-sold and goods-bought carry the counterparty; in "world" they do not', () => {
    const { events } = ledgerTurn();
    expect(ofType(events, 'goods-sold').map(e => e.counterpartyId)).toEqual([ARVELIA]);
    expect(ofType(events, 'goods-bought').map(e => e.counterpartyId)).toEqual([ARVELIA]);

    const world = trade(ordered(newGame({ seed: 1, world: 'two-islands' }), sell(N1, MaterialType.Lumber, 1), buy(N1, ResourceType.Coal, 1)));
    for (const e of [...ofType(world.events, 'goods-sold'), ...ofType(world.events, 'goods-bought')]) expect(Object.hasOwn(e, 'counterpartyId')).toBe(false);
  });

  it('FR-244 offer-missed names the counterparty and the reason; offer-unsold the units back home', () => {
    const { events } = ledgerTurn();
    expect(ofType(events, 'offer-missed')).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: ARVELIA, commodity: ResourceType.IronOre, amount: 1, reason: 'no-hold' },
    ]);
  });

  it('FR-244 FR-255 dealBook returns data: the sales, the purchases, the missed offer under Not traded, and the bottom line', () => {
    const { state, events } = ledgerTurn();
    // T2 (FR-1125): at this turn's prices, with the 10% subsidy (was $810 and $110 at the board's $900 and $100)
    const clothing = dealPrice(P(state, GoodsType.Clothing), -10);
    const coal = dealPrice(P(state, ResourceType.Coal), 10);

    expect(dealBook(events, N1)).toEqual({
      sold: [{ kind: 'sold', commodity: GoodsType.Clothing, amount: 1, price: clothing, total: clothing, counterpartyId: ARVELIA }],
      bought: [{ kind: 'bought', commodity: ResourceType.Coal, amount: 2, price: coal, total: 2 * coal, counterpartyId: ARVELIA }],
      notTraded: [{ kind: 'missed', commodity: ResourceType.IronOre, amount: 1, counterpartyId: ARVELIA, reason: 'no-hold' }],
      bottomLine: { sold: clothing, bought: 2 * coal, militaryUpkeep: 0, net: clothing - 2 * coal },
      diplomacy: [],
      recruits: [],
      overseasProfits: [],
    });
    expect(dealBook(events, N2)).toEqual({ sold: [], bought: [], notTraded: [], bottomLine: { sold: 0, bought: 0, militaryUpkeep: 0, net: 0 }, diplomacy: [], recruits: [], overseasProfits: [] });
  });

  it('FR-255 dealBook lists the units not sold under Not traded, not under Sold, and reads a "world" turn too', () => {
    const { events } = trade(placed(continent(), sell(N1, MaterialType.Lumber, 2)));
    expect(dealBook(events, N1).sold).toEqual([]);
    expect(dealBook(events, N1).notTraded).toEqual([{ kind: 'unsold', commodity: MaterialType.Lumber, amount: 2, cause: { kind: 'nobody' } }]);

    const world = trade(ordered(newGame({ seed: 1, world: 'two-islands' }), sell(N1, MaterialType.Lumber, 1), buy(N1, ResourceType.Coal, 2)));
    expect(dealBook(world.events, N1)).toEqual({
      sold: [{ kind: 'sold', commodity: MaterialType.Lumber, amount: 1, price: 300, total: 300 }],
      bought: [{ kind: 'bought', commodity: ResourceType.Coal, amount: 2, price: 100, total: 200 }],
      notTraded: [],
      bottomLine: { sold: 300, bought: 200, militaryUpkeep: 0, net: 100 },
      diplomacy: [],
      recruits: [],
      overseasProfits: [],
    });
  });

  it('FR-244 FR-255 a bid nobody fills says so: bid-unfilled with the units and the cause (no consulate with any seller), under Not traded, the reserve back', () => {
    const { state, events } = trade(placed(continent(), buy(N1, ResourceType.Coal, 2)));

    const cause = { kind: 'barred', barred: [ARVELIA, SUNDMARK, PELLIS].map(countryId => ({ countryId, barrier: 'no-consulate' })) };
    expect(ofType(events, 'bid-unfilled')).toEqual([{ type: 'bid-unfilled', nationId: N1, commodity: ResourceType.Coal, amount: 2, cause }]);
    expect(dealBook(events, N1).bought).toEqual([]);
    expect(dealBook(events, N1).notTraded).toEqual([{ kind: 'unfilled', commodity: ResourceType.Coal, amount: 2, cause }]);
    expect(treasury(state, N1)).toBe(10000);
  });

  it('FR-244 FR-255 units the favourite took first are bid-unfilled for the other: Valdoria (favoured) takes Arvelia\'s 3 coal, Testland\'s 2 find none', () => {
    let s = setPair(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N2, ARVELIA, { points: 33 });
    s = ordered(s, buy(N1, ResourceType.Coal, 2), buy(N2, ResourceType.Coal, 3));

    const { events } = trade(s);

    expect(deals(events)).toEqual([['bought', N2, ARVELIA, ResourceType.Coal, 3, 100]]);
    // FR-259: Sundmark's and Pellis's coal, barred to Testland, went to nobody: they are named with their barrier
    const barred = [SUNDMARK, PELLIS].map(countryId => ({ countryId, barrier: 'no-consulate' }));
    expect(ofType(events, 'bid-unfilled')).toEqual([
      { type: 'bid-unfilled', nationId: N1, commodity: ResourceType.Coal, amount: 2, cause: { kind: 'served-first', rivalIds: [N2], barred } },
    ]);
  });

  it('FR-244 units that reached the nation and passed on are offer-missed, not also bid-unfilled; a part filled bid names only the rest', () => {
    // 1 hold at settlement: 1 coal bought, 1 missed (no hold): nothing left unexplained
    const held = trade(setHolds(ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2)), N1, 1)).events;
    expect(ofType(held, 'offer-missed').map(e => e.amount)).toEqual([1]);
    expect(ofType(held, 'bid-unfilled')).toEqual([]);

    // 4 coal from Arvelia's 3: 3 bought, 1 bid-unfilled
    const part = trade(ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 4))).events;
    expect(deals(part)).toEqual([['bought', N1, ARVELIA, ResourceType.Coal, 3, 100]]);
    // FR-255: Arvelia, the one seller open to Testland, had no more; FR-259: Sundmark and Pellis, barred, still had 1 each
    const barred = [SUNDMARK, PELLIS].map(countryId => ({ countryId, barrier: 'no-consulate' }));
    expect(ofType(part, 'bid-unfilled')).toEqual([{ type: 'bid-unfilled', nationId: N1, commodity: ResourceType.Coal, amount: 1, cause: { kind: 'used-up', barred } }]);
  });

  it('FR-244 in "world" every bid is filled: no bid-unfilled', () => {
    const world = trade(ordered(newGame({ seed: 1, world: 'two-islands' }), buy(N1, ResourceType.Coal, 2)));
    expect(ofType(world.events, 'bid-unfilled')).toEqual([]);
  });
});

describe('FR-194 the Board of Trade rows (engine data for the screen)', () => {
  it('FR-194 one row per commodity in BOARD_ORDER with price, stock, bid, offer, the minors that sell and buy it', () => {
    const s = ordered(continent(), { kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: ARVELIA }, buy(N1, ResourceType.Coal, 2));
    const rows = boardOfTrade(setPair(s, N1, PELLIS, { boycotts: [N1] }), N1);

    expect(rows.map(r => r.commodity)).toEqual(BOARD_ORDER);
    const coal = rows.find(r => r.commodity === ResourceType.Coal)!;
    expect(coal).toEqual({
      commodity: ResourceType.Coal,
      price: 100,
      available: 10,
      bid: 2,
      offer: 0,
      // M12 FR-401: seed 1's tie order (until M12 every minor favoured Testland on turn 1)
      sellers: [
        { minorId: ARVELIA, units: 3, favouriteId: N2 },
        { minorId: SUNDMARK, units: 1, favouriteId: N2, barrier: 'no-consulate' },
        { minorId: PELLIS, units: 1, favouriteId: N1, barrier: 'boycott' },
      ],
      buyers: [],
    });
    const clothing = rows.find(r => r.commodity === GoodsType.Clothing)!;
    expect(clothing.sellers).toEqual([]);
    expect(clothing.buyers.map(b => [b.minorId, b.units, b.barrier])).toEqual([
      [ARVELIA, 2, undefined], [SUNDMARK, 2, 'no-consulate'], [LORRAN, 2, 'no-consulate'], [PELLIS, 2, 'boycott'],
    ]);
  });

  it('FR-194 the engine index exports the M7 API the screens use', () => {
    for (const name of ['boardOfTrade', 'dealBook', 'favouritePartner', 'marketModeOf', 'minorDemand', 'minorOffers', 'partnerRanking', 'tradeBarrier', 'BOARD_ORDER']) {
      expect(typeof (engine as Record<string, unknown>)[name]).not.toBe('undefined');
    }
    expect(nationOf(continent(), N1).merchantMarine.holds).toBe(4);
  });
});

// M13 lane C (card Q118 (a)). FR-491: the trade phase keeps each Great Power's bids and offers of the turn, public on the
// next turn as Imp1's Trade Book lists the bidding and offering nations (rules 06 section 7.4). FR-492: a bid is allowed
// while another Great Power may sell (no minor sells the commodity), an offer while another Great Power bid for it last
// turn; the settlement is unchanged.
/** A saved M12 game: the market as M12 wrote it, without `lastOrders`. */
const withoutLastOrders = (s: GameState): GameState => {
  const market = { ...marketOf(s) };
  delete market.lastOrders;
  return { ...s, market };
};
/** Test setup: the Great Powers' public orders of last turn (FR-491), as the trade phase would have left them. */
const lastTurn = (s: GameState, lastOrders: Record<string, { sell: TradeAmounts; buy: TradeAmounts }>): GameState =>
  ({ ...s, market: { ...marketOf(s), lastOrders } }) as GameState;

describe('FR-491 last turn\'s trade orders are public', () => {
  it('FR-491 the trade phase records each Great Power\'s bids and offers of the turn by commodity in market.lastOrders, then clears the orders', () => {
    const s = placed(continent(), buy(N1, ResourceType.Coal, 2), sell(N1, GoodsType.Clothing, 1), buy(N2, MaterialType.Steel, 2));
    const { state } = trade(s);
    expect(marketOf(state).orders).toEqual({});
    expect(marketOf(state).lastOrders).toEqual({
      [N1]: { sell: { clothing: 1 }, buy: { coal: 2 } },
      [N2]: { sell: {}, buy: { steel: 2 } },
    });
    expect(lastTradeOrdersOf(state, N2)).toEqual({ sell: {}, buy: { steel: 2 } });
  });

  it('FR-491 the units as ordered, whatever was dealt: a bid nobody filled and an offer nobody bought are recorded too; a side at 0 is not', () => {
    // Steel: no minor sells it and Valdoria offers none, so Testland's 2 come back; Valdoria's lumber offer finds no buyer
    const s = placed(continent(), buy(N1, MaterialType.Steel, 2), buy(N1, ResourceType.Coal, 0), sell(N2, MaterialType.Lumber, 1));
    const { state, events } = trade(s);
    expect(ofType(events, 'bid-unfilled').map(e => [e.nationId, e.commodity, e.amount])).toEqual([[N1, MaterialType.Steel, 2]]);
    expect(lastTradeOrdersOf(state, N1)).toEqual({ sell: {}, buy: { steel: 2 } });
    expect(lastTradeOrdersOf(state, N2)).toEqual({ sell: { lumber: 1 }, buy: {} });
  });

  it('FR-491 each trade phase replaces the record: a Great Power with no order this turn has none from last turn', () => {
    const first = trade(placed(continent(), buy(N2, MaterialType.Steel, 2))).state;
    expect(lastTradeOrdersOf(first, N2).buy).toEqual({ steel: 2 });
    const second = trade(placed(first, sell(N1, MaterialType.Lumber, 1))).state;
    expect(marketOf(second).lastOrders).toEqual({ [N1]: { sell: { lumber: 1 }, buy: {} } });
    expect(lastTradeOrdersOf(second, N2)).toEqual({ sell: {}, buy: {} });
  });

  it('FR-491 a state or save without the field reads as empty: a new game, an M12 save (SAVE_VERSION stays 1), an unknown nation', () => {
    expect(Object.hasOwn(continent().market!, 'lastOrders')).toBe(false);
    expect(lastTradeOrdersOf(continent(), N1)).toEqual({ sell: {}, buy: {} });
    expect(lastTradeOrdersOf(lastTurn(continent(), { [N2]: { sell: {}, buy: { steel: 2 } } }), 'nation-9')).toEqual({ sell: {}, buy: {} });
    // A continent game saved by M12 after a turn: the JSON has no lastOrders; it loads and plays on
    const played = resolveTurn(continent(), {}, 1).state;
    const m12 = withoutLastOrders(played);
    const slot = new Map<string, string>();
    const storage = { getItem: (k: string) => slot.get(k) ?? null, setItem: (k: string, v: string) => void slot.set(k, v), removeItem: (k: string) => void slot.delete(k) } as unknown as Storage;
    expect(SAVE_VERSION).toBe(1);
    writeSave(saveOf({ game: m12, activeNationId: N1, eventLog: [], orderLog: [], ordersThisTurn: [], turnStartTreasuries: null }), storage);
    expect(slot.get(SAVE_KEY)).not.toContain('lastOrders');
    const read = readSave(storage);
    expect(read.kind).toBe('usable');
    const loaded = (read as Extract<typeof read, { kind: 'usable' }>).save.game;
    expect(lastTradeOrdersOf(loaded, N2)).toEqual({ sell: {}, buy: {} });
    expect(unfilled(loaded, sell(N1, MaterialType.Steel, 1))).toBe('no-buyer');
    const next = resolveTurn(ordered(loaded, buy(N1, MaterialType.Steel, 1)), {}, loaded.seed);
    expect(ofType(next.events, 'order-rejected')).toEqual([]);
    expect(lastTradeOrdersOf(next.state, N1)).toEqual({ sell: {}, buy: { steel: 1 } });
  });

  it('FR-491 FR-498 in "world" nothing is recorded: the v1 market keeps its shape', () => {
    const v1 = ordered(newGame({ seed: 1, world: 'two-islands' }), sell(N1, MaterialType.Lumber, 1));
    const { state } = trade(v1);
    expect(Object.hasOwn(marketOf(state), 'lastOrders')).toBe(false);
    expect(Object.hasOwn(marketOf(state), 'ordersTwoTurnsAgo')).toBe(false);
    expect(lastTradeOrdersOf(state, N1)).toEqual({ sell: {}, buy: {} });
  });

  // M13 final round, FR-541: the computer keeps a bid the person may be answering, which needs the public orders of the trade
  // phase before the last one too (what a person of that nation saw on its Board two turns ago; FR-497).
  it('FR-541 each trade phase moves the last record to market.ordersTwoTurnsAgo: empty after the first phase, then the phase before', () => {
    const first = trade(placed(continent(), buy(N2, MaterialType.Steel, 2))).state;
    expect(marketOf(first).ordersTwoTurnsAgo).toEqual({});
    expect(tradeOrdersTwoTurnsAgoOf(first, N2)).toEqual({ sell: {}, buy: {} });
    const second = trade(placed(first, sell(N1, MaterialType.Lumber, 1))).state;
    expect(marketOf(second).ordersTwoTurnsAgo).toEqual({ [N2]: { sell: {}, buy: { steel: 2 } } });
    expect(tradeOrdersTwoTurnsAgoOf(second, N2)).toEqual({ sell: {}, buy: { steel: 2 } });
    const third = trade(second).state;
    expect(tradeOrdersTwoTurnsAgoOf(third, N1)).toEqual({ sell: { lumber: 1 }, buy: {} });
    expect(tradeOrdersTwoTurnsAgoOf(third, N2)).toEqual({ sell: {}, buy: {} });
  });

  it('FR-541 a state or save without the field reads as empty (a new game, an M12 or M13 save; SAVE_VERSION stays 1)', () => {
    expect(Object.hasOwn(continent().market!, 'ordersTwoTurnsAgo')).toBe(false);
    expect(tradeOrdersTwoTurnsAgoOf(continent(), N1)).toEqual({ sell: {}, buy: {} });
    const m13 = { ...continent(), market: { ...marketOf(continent()), lastOrders: { [N2]: { sell: {}, buy: { steel: 2 } } } } } as GameState;
    expect(tradeOrdersTwoTurnsAgoOf(m13, N2)).toEqual({ sell: {}, buy: {} });
    expect(tradeOrdersTwoTurnsAgoOf(trade(m13).state, N2)).toEqual({ sell: {}, buy: { steel: 2 } });
  });
});

describe('FR-492 trade with the other Great Power is allowed (replaces FR-252\'s "another Great Power\'s offer is not counted" for bids)', () => {
  it('FR-492 a steel bid (no minor sells steel) with Valdoria at peace: accepted; at war or under a boycott: "sellers-barred"', () => {
    expect(partnerRefusal(continent(), N1, 'buy', MaterialType.Steel)).toBeUndefined();
    expect(validateOrder(continent(), buy(N1, MaterialType.Steel, 1))).toEqual({ ok: true });
    for (const patch of [{ war: { aggressors: [N2], since: 1 } }, { boycotts: [N1] }]) {
      expect(unfilled(setPair(continent(), N1, N2, patch), buy(N1, MaterialType.Steel, 1))).toBe('sellers-barred');
    }
    // A war declared this turn already bars Valdoria (FR-246)
    const war = ordered(continent(), { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: N2 });
    expect(unfilled(war, buy(N1, MaterialType.Steel, 1))).toBe('sellers-barred');
  });

  it("FR-497 FR-246 the forecast reads only the asking nation's own intents of this turn: Testland's war on Valdoria bars Testland, not Valdoria's view", () => {
    // M13 T-15: the scripted Valdoria plans after the person's orders are in the state; it must not read them (FR-497)
    const war = ordered(continent(), { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: N2 });
    expect(tradeBarrier(war, N1, N2)).toBe('at-war');
    expect(tradeBarrier(war, N2, N1)).toBeUndefined();
    expect(validateOrder(war, buy(N2, MaterialType.Steel, 1))).toEqual({ ok: true });
    // at End Turn the war is made before the trade phase: Valdoria's bid finds no seller and is refunded (FR-186)
    const both = ordered(war, buy(N2, MaterialType.Steel, 1));
    const { state, events } = resolveTurn(both, {}, both.seed);
    expect(deals(events)).toEqual([]);
    expect(treasury(state, N2)).toBe(treasury(continent(), N2) - 100);
  });

  it('FR-492 FR-252 kept where minors sell: a coal bid with every minor seller barred stays "sellers-barred" (the consulate is what helps)', () => {
    expect(unfilled(continent(), buy(N1, ResourceType.Coal, 1))).toBe('sellers-barred');
  });

  it('FR-492 a steel offer: "no-buyer" until Valdoria bid for steel last turn (market.lastOrders); then accepted; at war "buyers-barred"', () => {
    const s = setWarehouse(continent(), N1, { steel: 5 });
    expect(unfilled(s, sell(N1, MaterialType.Steel, 1))).toBe('no-buyer');
    const bidLastTurn = lastTurn(s, { [N2]: { sell: {}, buy: { steel: 2 } } });
    expect(buyersOf(bidLastTurn, N1, MaterialType.Steel)).toEqual([N2]);
    expect(validateOrder(bidLastTurn, sell(N1, MaterialType.Steel, 1))).toEqual({ ok: true });
    expect(unfilled(setPair(bidLastTurn, N1, N2, { war: { aggressors: [N1], since: 1 } }), sell(N1, MaterialType.Steel, 1))).toBe('buyers-barred');
    // Valdoria offering steel last turn, or bidding for lumber, does not make a steel buyer
    const notSteel = lastTurn(s, { [N2]: { sell: { steel: 2 }, buy: { lumber: 2 } } });
    expect(unfilled(notSteel, sell(N1, MaterialType.Steel, 1))).toBe('no-buyer');
    // Our own bid of last turn is not a buyer of our offer
    expect(unfilled(lastTurn(s, { [N1]: { sell: {}, buy: { steel: 2 } } }), sell(N1, MaterialType.Steel, 1))).toBe('no-buyer');
  });

  it('FR-492 the settlement is unchanged: an allowed steel bid nobody sells is refunded (bid-unfilled), an allowed steel offer nobody bids for comes back', () => {
    const s = ordered(lastTurn(setWarehouse(continent(), N1, { steel: 5 }), { [N2]: { sell: {}, buy: { steel: 2 } } }), sell(N1, MaterialType.Steel, 1));
    const { state, events } = trade(ordered(s, buy(N2, MaterialType.Lumber, 1)));
    expect(deals(events)).toEqual([]);
    expect(ofType(events, 'offer-unsold').map(e => [e.nationId, e.commodity, e.amount])).toEqual([[N1, MaterialType.Steel, 1]]);
    expect(ofType(events, 'bid-unfilled').map(e => [e.nationId, e.commodity, e.amount])).toEqual([[N2, MaterialType.Lumber, 1]]);
    expect(stockOf(state, N1, MaterialType.Steel)).toBe(5);
    expect(treasury(state, N2)).toBe(treasury(continent(), N2));
  });

  it('FR-492 FR-186 step 3: Valdoria bid steel last turn, Testland offers 1 and Valdoria bids 2 this turn: the unit is sold to Valdoria', () => {
    const s = ordered(lastTurn(setWarehouse(continent(), N1, { steel: 5 }), { [N2]: { sell: {}, buy: { steel: 2 } } }), sell(N1, MaterialType.Steel, 1), buy(N2, MaterialType.Steel, 2));
    const { state, events } = trade(s);
    const steel = P(state, MaterialType.Steel);
    expect(deals(events)).toEqual([['sold', N1, N2, MaterialType.Steel, 1, steel], ['bought', N2, N1, MaterialType.Steel, 1, steel]]);
  });
});
