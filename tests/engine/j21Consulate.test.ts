// J21 (OC-46; rules 06 sections 2 and 7.4, 07 sections 1 and 2): a Great Power trades with a minor without a consulate,
// buying and selling (the original's live pass 3 sold to Zinlu and Loke with no consulate; pass 4's offer sheets came from
// minors with none, "Purchase Not Recommended"). The consulate gives the trade its diplomatic worth: only a trade with a
// minor where we hold a consulate raises relations; it still unlocks subsidies and the embassy. A subsidy lowers our sale
// price to that minor (pass 3: Board $973, sold at $875 with 10%; FR-189 already). Rules revision "j21": a turn replayed
// under an older one keeps the consulate barrier. The rule moves protected rows (FR-247's garrison), so it is behind the
// game marker `tradeWithoutConsulate`, which New game leaves off (FR-1268, BACKLOG T-066).
// Continent (seed 1): Testland nation-1, Valdoria nation-2; Arvelia minor-1 sells 3 coal; every minor wants 2 clothing.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { marketOf } from '@/engine/market/market';
import { dealPrice } from '@/engine/market/settlePartners';
import { applyBuyCommodity, applySellCommodity } from '@/engine/orders/tradeOrders';
import { boardOfTrade, settledTradeBarrier, tradeBarrier, tradesWithoutConsulate } from '@/engine/market/partners';
import { partnerSupply, planConsulate } from '@/engine/ai/scriptedPartners';
import { pairKey } from '@/engine/diplomacy/relations';
import { RULES_REVISIONS, settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { GoodsType, ResourceType } from '@/types/Resource';
import { readSave, saveOf } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { NEW_GAME_WORLD } from '@/store/gameSlice';
import { replaySession } from '@/store/sessionReplay';
import { game, N1, N2, setPair, setWarehouse, treasury } from './fixtures';

const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
/** The continent with the J21 marker (FR-1268). */
const continent = (): GameState => newGame({ seed: 1, world: 'continent', tradeWithoutConsulate: true });
const unmarked = (): GameState => newGame({ seed: 1, world: 'continent' });
const sell = (nationId: string, commodity: string, amount: number): Order =>
  ({ kind: 'sellCommodity', nationId, commodity: commodity as TradeCommodity, amount });
const buy = (nationId: string, commodity: string, amount: number): Order =>
  ({ kind: 'buyCommodity', nationId, commodity: commodity as TradeCommodity, amount });
const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);
/** Places orders with their order-time effects but without the order-time check (an old revision's settlement). */
const placed = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, o) => (o.kind === 'sellCommodity' ? applySellCommodity(s, o) : o.kind === 'buyCommodity' ? applyBuyCommodity(s, o) : s), state);
const consulates = (state: GameState, nationId: string, ...minors: string[]): GameState =>
  minors.reduce((s, m) => setPair(s, nationId, m, { consulates: [...s.diplomacy[pairKey(nationId, m)].consulates, nationId].sort() }), state);
const points = (s: GameState, a: string, b: string) => s.diplomacy[pairKey(a, b)].points;
const withPrice = (s: GameState, commodity: TradeCommodity, price: number): GameState =>
  ({ ...s, market: { ...marketOf(s), prices: { ...marketOf(s).prices, [commodity]: price } } });

function trade(s: GameState, rulesRevision?: RulesRevision): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) }));
  return { state, events };
}
const deals = (events: GameEvent[]) =>
  events.flatMap(e =>
    e.type === 'goods-sold' ? [['sold', e.nationId, e.counterpartyId, e.commodity, e.amount, e.price]]
      : e.type === 'goods-bought' ? [['bought', e.nationId, e.counterpartyId, e.commodity, e.amount, e.price]]
        : []);

describe('FR-1263 a Great Power trades with a minor without a consulate', () => {
  it('FR-1263 no consulate is no barrier: Testland buys Arvelia\'s coal and sells it clothing', () => {
    const s0 = setWarehouse(continent(), N1, { clothing: 2 });
    expect(s0.diplomacy[pairKey(N1, ARVELIA)].consulates).toEqual([]);
    expect(tradeBarrier(s0, N1, ARVELIA)).toBeUndefined();
    expect(settledTradeBarrier(s0, N1, ARVELIA)).toBeUndefined();

    const s = ordered(s0, buy(N1, ResourceType.Coal, 2), sell(N1, GoodsType.Clothing, 2));
    const { state, events } = trade(s);

    // T2 (FR-1125, rules "j25"): at this turn's prices (were the board's $900 and $100)
    const [clothing, coal] = [marketOf(state).prices.clothing, marketOf(state).prices.coal];
    expect(deals(events)).toEqual([
      ['sold', N1, ARVELIA, GoodsType.Clothing, 2, clothing],
      ['bought', N1, ARVELIA, ResourceType.Coal, 2, coal],
    ]);
    expect(treasury(state, N1)).toBe(10000 + 2 * clothing - 2 * coal);
  });

  it('FR-1263 the Board marks no minor "no consulate"', () => {
    const rows = boardOfTrade(continent(), N1);
    expect(rows.flatMap(r => [...r.sellers, ...r.buyers]).filter(p => p.barrier !== undefined)).toEqual([]);
  });

  it('FR-1263 war, a boycott and another\'s colony still stop the trade', () => {
    const atWar = setPair(continent(), N1, ARVELIA, { war: { aggressors: [N1], since: 1 } });
    expect(tradeBarrier(atWar, N1, ARVELIA)).toBe('at-war');
    const boycott = setPair(continent(), N1, ARVELIA, { boycotts: [ARVELIA] });
    expect(tradeBarrier(boycott, N1, ARVELIA)).toBe('boycott');
    const colony = { ...continent(), minorNations: continent().minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)) };
    expect(settledTradeBarrier(colony, N1, ARVELIA)).toBe('not-a-partner');
    expect(deals(trade(placed(atWar, buy(N1, ResourceType.Coal, 2))).events).filter(d => d[2] === ARVELIA)).toEqual([]);
  });

  it('FR-1263 FR-1266 replayed under "j4" the consulate barrier stands: no deal, the bid refunded', () => {
    const s = placed(continent(), buy(N1, ResourceType.Coal, 2));
    expect(settledTradeBarrier(s, N1, ARVELIA, 'j4')).toBe('no-consulate');
    const { state, events } = trade(s, 'j4');
    expect(deals(events)).toEqual([]);
    expect(treasury(state, N1)).toBe(10000);
  });

  it('FR-1263 two islands (no provinces) keeps the consulate rule', () => {
    expect(tradesWithoutConsulate(game())).toBe(false);
    expect(tradesWithoutConsulate(continent())).toBe(true);
    expect(tradesWithoutConsulate(continent(), 'j4')).toBe(false);
  });
});

describe('FR-1264 only a trade where we hold a consulate raises relations', () => {
  it('FR-1264 without a consulate the deals leave the points as they were; with one each commodity type adds 1', () => {
    const start = points(continent(), N1, ARVELIA);
    const orders = [buy(N1, ResourceType.Coal, 2), sell(N1, GoodsType.Clothing, 1)];
    const bare = trade(ordered(setWarehouse(continent(), N1, { clothing: 1 }), ...orders));
    expect(deals(bare.events).length).toBe(2);
    expect(points(bare.state, N1, ARVELIA)).toBe(start);

    const withConsulate = trade(ordered(setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 1 }), ...orders));
    expect(points(withConsulate.state, N1, ARVELIA)).toBe(start + 2);
  });

  it('FR-1264 a colony still gains with its owner (no consulate there, as before)', () => {
    let s = { ...continent(), minorNations: continent().minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
    s = setWarehouse(s, N1, { clothing: 1 });
    const start = points(s, N1, ARVELIA);
    const { state, events } = trade(ordered(s, sell(N1, GoodsType.Clothing, 1)));
    expect(deals(events).filter(d => d[2] === ARVELIA).length).toBe(1);
    expect(points(state, N1, ARVELIA)).toBe(start + 1);
  });
});

describe('FR-1268 the game marker: New game leaves the rule off', () => {
  it('FR-1268 a game begun without the marker keeps FR-185\'s consulate barrier and its relations', () => {
    const s = unmarked();
    expect(s.tradeWithoutConsulate).toBeUndefined();
    expect(tradesWithoutConsulate(s)).toBe(false);
    expect(tradeBarrier(s, N1, ARVELIA)).toBe('no-consulate');
    expect(deals(trade(placed(s, buy(N1, ResourceType.Coal, 2))).events)).toEqual([]);
    expect(continent().tradeWithoutConsulate).toBe(true);
  });

  it('FR-1268 the store\'s New game leaves it off', () => {
    const store = createGameStore({ game: unmarked() });
    store.getState().startNewGame({ ...NEW_GAME_WORLD, seed: 5 });
    expect(store.getState().game.tradeWithoutConsulate).toBeUndefined();
  });

  it('FR-1268 the marker survives a save and its replay', () => {
    const store = createGameStore({ game: continent() });
    store.getState().advanceTurn();
    const loaded = readSave({ getItem: () => JSON.stringify(saveOf(store.getState())) });
    if (loaded.kind !== 'usable') throw new Error('Expected a usable save');
    expect(loaded.save.game.tradeWithoutConsulate).toBe(true);
    const replayed = replaySession(loaded.save);
    expect(replayed.tradeWithoutConsulate).toBe(true);
    expect(replayed).toEqual(store.getState().game);
    const bogus = readSave({ getItem: () => JSON.stringify({ ...saveOf(store.getState()), game: { ...store.getState().game, tradeWithoutConsulate: 'yes' } }) });
    if (bogus.kind !== 'usable') throw new Error('Expected a usable save');
    expect(bogus.save.game.tradeWithoutConsulate).toBeUndefined();
  });
});

// T2 (FR-1125, rules "j25"): the deals settle at this turn's clearing price, so the pass-3 figures ($875 from the Board's
// $973) hold where the price is $973: on `dealPrice`, and in a turn replayed under "j21" (deals at the board price); under
// "j25" the same floor(P x 0.9) on this turn's price
describe('FR-1265 a subsidy lowers our sale price to that minor', () => {
  it('FR-1265 FR-1125 the original\'s pass 3: Board $973, a 10% subsidy, 4 clothing sold at $875 each', () => {
    expect(dealPrice(973, -10)).toBe(875);
    let s = setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { subsidies: { [N1]: 10 } });
    s = withPrice(setWarehouse(s, N1, { clothing: 4 }), GoodsType.Clothing, 973);
    // Arvelia (minor-1) is served first and wants 2
    const replayed = trade(ordered(s, sell(N1, GoodsType.Clothing, 2)), 'j21');
    expect(deals(replayed.events)).toEqual([['sold', N1, ARVELIA, GoodsType.Clothing, 2, 875]]);
    expect(treasury(replayed.state, N1)).toBe(10000 + 2 * 875);

    const { state, events } = trade(ordered(s, sell(N1, GoodsType.Clothing, 2)));
    const price = dealPrice(marketOf(state).prices.clothing, -10);
    expect(deals(events)).toEqual([['sold', N1, ARVELIA, GoodsType.Clothing, 2, price]]);
    expect(treasury(state, N1)).toBe(10000 + 2 * price);
  });

  it('FR-1265 FR-1125 the subsidising seller is paid less; an unsubsidised minor pays this turn\'s price', () => {
    let s = setPair(consulates(continent(), N1, ARVELIA), N1, ARVELIA, { subsidies: { [N1]: 10 } });
    s = withPrice(setWarehouse(s, N1, { clothing: 4 }), GoodsType.Clothing, 973);
    const { state, events } = trade(ordered(s, sell(N1, GoodsType.Clothing, 4)));
    const price = marketOf(state).prices.clothing;
    expect(deals(events)).toEqual([
      ['sold', N1, ARVELIA, GoodsType.Clothing, 2, dealPrice(price, -10)],
      ['sold', N1, SUNDMARK, GoodsType.Clothing, 2, price],
    ]);
  });
});

describe('FR-1266 rules revision "j21"', () => {
  // T2 (FR-1273): "j25" comes after "j21" and a province map settles under it
  it('FR-1266 FR-1273 "j21" is followed only by "j25" and a province map settles under that; two islands stays "m18d"', () => {
    expect(RULES_REVISIONS.slice(-3)).toEqual(['j21', 'j25', 'sqn']);
    expect(settlementRevision(continent())).toBe('sqn'); // FR-1665
    expect(settlementRevision(game())).toBe('m18d');
  });

  it('FR-1266 a save written under "j4" loads as a checkpoint at its saved position, its orders never re-validated', () => {
    const store = createGameStore({ game: continent() });
    store.getState().advanceTurn();
    const early = saveOf(store.getState());
    const loaded = readSave({ getItem: () => JSON.stringify({ ...early, game: { ...early.game, rulesRevision: 'j4' } }) });
    if (loaded.kind !== 'usable') throw new Error('Expected a usable save');
    expect(loaded.save.replayBoundary?.checkpoint?.turn).toBe(2);
    expect(loaded.save.game.rulesRevision).toBe('j4');
  });
});

describe('FR-1267 the computer still plans its trade around its consulates', () => {
  it('FR-1267 with the marker its supply counts only the minors where it holds a consulate, and it still opens one', () => {
    const s = continent();
    expect(partnerSupply(s, N1)).toEqual({});
    expect(partnerSupply(consulates(s, N1, ARVELIA), N1)[ResourceType.Coal]).toBeGreaterThan(0);
    const proposed: Order[] = [];
    planConsulate(() => s, N1, 0, { buy: { [ResourceType.Coal]: 2 }, sell: {} }, o => (proposed.push(o), true));
    expect(proposed).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: ARVELIA }]);
  });
});
