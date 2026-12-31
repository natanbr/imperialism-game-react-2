// J4 (OC-05, card Q-26 "Original rule"; rules 06 sections 2 and 3): merchant holds are spent by the deals that happen.
// Each offer may use every hold on its own; the bids together still fit the holds when placed; at End Turn the deals take
// the holds top-down in the Board's order, and a deal that finds none left fails (its goods or its money come back, with
// "no free hold" in the news and the Deal Book). Rules revision "j4": a turn replayed under an older one settles as before.
// Continent (seed 1): 4 holds each; every minor bids for 2 clothing, 2 furniture, 2 hardware; Arvelia sells 3 coal, Sundmark 1.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { marketOf, priceOf, tradeCapacityOf } from '@/engine/market/market';
import { applyBuyCommodity, applySellCommodity } from '@/engine/orders/tradeOrders';
import { bidHoldsOf, holdsSpentByDeals } from '@/engine/market/holds';
import { pairKey } from '@/engine/diplomacy/relations';
import { RULES_REVISIONS, settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { readSave, saveOf } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { marketModeOf } from '@/engine/market/partners';
import { game, N1, N2, setPair, setWarehouse, stockOf, treasury } from './fixtures';

const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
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
const consulates = (state: GameState, nationId: string, ...minors: string[]): GameState =>
  minors.reduce((s, m) => setPair(s, nationId, m, { consulates: [...s.diplomacy[pairKey(nationId, m)].consulates, nationId].sort() }), state);
const setHolds = (state: GameState, nationId: string, holds: number): GameState => ({
  ...state,
  nations: state.nations.map(n => (n.id === nationId ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds } } : n)),
});

function trade(s: GameState, rulesRevision?: RulesRevision): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) }));
  return { state, events };
}
const deals = (events: GameEvent[]) =>
  events.flatMap(e =>
    e.type === 'goods-sold' ? [['sold', e.nationId, e.counterpartyId, e.commodity, e.amount]]
      : e.type === 'goods-bought' ? [['bought', e.nationId, e.counterpartyId, e.commodity, e.amount]]
        : []
  );
const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** Testland (4 holds) with consulates in Arvelia and Sundmark and 5 clothing, 4 furniture in its warehouse. */
const trader = () => setWarehouse(consulates(continent(), N1, ARVELIA, SUNDMARK), N1, { clothing: 5, furniture: 4 });

describe('FR-1228 each offer is capped at the holds on its own; the bids together still fit them', () => {
  it('FR-1228 with 4 holds Testland offers 4 clothing and 4 furniture (8 units) and still bids for 4 coal', () => {
    const s = ordered(trader(), sell(N1, GoodsType.Clothing, 4), sell(N1, GoodsType.Furniture, 4), buy(N1, ResourceType.Coal, 3), buy(N1, ResourceType.Timber, 1));
    expect(bidHoldsOf(s, N1)).toEqual({ holds: 4, bid: 4, free: 0 });
  });

  it('FR-1228 one offer may not be larger than the holds: a 5th clothing is refused', () => {
    expect(validateOrder(trader(), sell(N1, GoodsType.Clothing, 5))).toEqual({ ok: false, reason: 'limit-reached' });
    expect(validateOrder(trader(), sell(N1, GoodsType.Clothing, 4))).toEqual({ ok: true });
  });

  it('FR-1228 the bids together may not be more than the holds: a 5th unit bid is refused, whatever is offered', () => {
    const s = ordered(trader(), buy(N1, ResourceType.Coal, 3), buy(N1, ResourceType.Timber, 1));
    expect(validateOrder(s, buy(N1, ResourceType.Timber, 2))).toEqual({ ok: false, reason: 'limit-reached' });
    // the offers do not take the bids' holds
    const offered = ordered(trader(), sell(N1, GoodsType.Clothing, 4), sell(N1, GoodsType.Furniture, 4));
    expect(validateOrder(offered, buy(N1, ResourceType.Coal, 3))).toEqual({ ok: true });
  });

  it('FR-1228 two islands keeps FR-063: sales and bids share the holds when placed', () => {
    const islands = setWarehouse(setHolds(game(), N1, 4), N1, { furniture: 3 });
    expect(holdsSpentByDeals(islands)).toBe(false);
    const bid = ordered(islands, buy(N1, ResourceType.Coal, 2));
    expect(validateOrder(bid, sell(N1, GoodsType.Furniture, 3))).toEqual({ ok: false, reason: 'limit-reached' });
    expect(bidHoldsOf(ordered(islands, sell(N1, GoodsType.Furniture, 3)), N1)).toEqual({ holds: 4, bid: 0, free: 1 });
  });

  it('FR-1228 the computer\'s planning budget is unchanged: tradeCapacityOf still counts offers and bids together (BACKLOG T-063)', () => {
    const s = ordered(trader(), sell(N1, GoodsType.Clothing, 2), buy(N1, ResourceType.Coal, 1));
    expect(tradeCapacityOf(s, N1)).toEqual({ holds: 4, used: 3, free: 1 });
  });
});

describe('FR-1229 the deals spend the holds top-down in the Board order; a deal with no hold left fails', () => {
  it('FR-1229 a purchase from another Great Power uses the buyer\'s holds, not the seller\'s; the unit that finds no hold passes on and its money comes back', () => {
    // Valdoria offers 2 steel (no minor buys steel, so the orders are placed directly); Testland bids 2 and has 1 hold left
    const placed = [sell(N2, MaterialType.Steel, 2), buy(N1, MaterialType.Steel, 2)].reduce(
      (s, o) => (o.kind === 'sellCommodity' ? applySellCommodity(s, o) : o.kind === 'buyCommodity' ? applyBuyCommodity(s, o) : s), continent());
    const start = setHolds(setHolds(placed, N1, 1), N2, 0);
    const paid = treasury(start, N1);

    const { state, events } = trade(start);

    expect(deals(events)).toEqual([['sold', N2, N1, MaterialType.Steel, 1], ['bought', N1, N2, MaterialType.Steel, 1]]);
    expect(ofType(events, 'offer-missed')).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: N2, commodity: MaterialType.Steel, amount: 1, reason: 'no-hold' },
    ]);
    // the steel that found no hold stays with its seller, and the reserve for it comes back to Testland. T2 (FR-1125, rules
    // "j25"): the unit bought is paid at this turn's price, so its reserve (the board price) returns less that price
    expect(stockOf(state, N2, MaterialType.Steel)).toBe(stockOf(start, N2, MaterialType.Steel) + 1);
    expect(treasury(state, N1)).toBe(paid + 2 * priceOf(marketOf(start), MaterialType.Steel) - priceOf(marketOf(state), MaterialType.Steel));
  });

  it('FR-1229 clothing (row 1) takes all 4 holds; the furniture finds none and comes back; the coal bid finds none and its money comes back', () => {
    const start = ordered(trader(), sell(N1, GoodsType.Clothing, 4), sell(N1, GoodsType.Furniture, 4), buy(N1, ResourceType.Coal, 2));
    const paid = treasury(start, N1);

    const { state, events } = trade(start);

    expect(deals(events).filter(d => d[1] === N1)).toEqual([
      ['sold', N1, ARVELIA, GoodsType.Clothing, 2], ['sold', N1, SUNDMARK, GoodsType.Clothing, 2],
    ]);
    expect(ofType(events, 'offer-unsold').filter(e => e.nationId === N1)).toEqual([
      { type: 'offer-unsold', nationId: N1, commodity: GoodsType.Furniture, amount: 4, cause: { kind: 'no-hold' } },
    ]);
    expect(ofType(events, 'offer-missed').filter(e => e.nationId === N1)).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: ARVELIA, commodity: ResourceType.Coal, amount: 2, reason: 'no-hold' },
      // Sundmark's coal passed Testland by too: no hold left for it either
      { type: 'offer-missed', nationId: N1, counterpartyId: SUNDMARK, commodity: ResourceType.Coal, amount: 1, reason: 'no-hold' },
    ]);
    expect(stockOf(state, N1, GoodsType.Furniture)).toBe(4);
    expect(stockOf(state, N1, GoodsType.Clothing)).toBe(1);
    const income = ofType(events, 'goods-sold').filter(e => e.nationId === N1).reduce((sum, e) => sum + e.income, 0);
    // the coal's reserve is refunded: the treasury is what it was before the bid, plus the clothing
    expect(treasury(state, N1)).toBe(paid + 2 * 100 + income);
    expect(state.nations.find(n => n.id === N1)!.merchantMarine.tradeHistory?.at(-1)).toEqual({ holds: 4, used: 4 });
  });

  it('FR-1229 a sale the holds stopped says "no free hold" even when another Great Power then served the minor', () => {
    // Testland (2 holds, Arvelia's favourite by a point) offers 2 clothing and 2 furniture; Valdoria offers 2 furniture
    let s = setPair(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N1, ARVELIA, { points: 31 });
    s = setHolds(setWarehouse(setWarehouse(s, N1, { clothing: 2, furniture: 2 }), N2, { furniture: 2 }), N1, 2);
    s = ordered(s, sell(N1, GoodsType.Clothing, 2), sell(N1, GoodsType.Furniture, 2), sell(N2, GoodsType.Furniture, 2));

    const live = trade(s).events;
    expect(deals(live)).toEqual([
      ['sold', N1, ARVELIA, GoodsType.Clothing, 2], ['sold', N2, ARVELIA, GoodsType.Furniture, 2],
    ]);
    expect(ofType(live, 'offer-unsold')).toEqual([
      { type: 'offer-unsold', nationId: N1, commodity: GoodsType.Furniture, amount: 2, cause: { kind: 'no-hold' } },
    ]);

    // FR-1231: replayed under "j10", the same turn reports the cause as before J4
    const before = trade(s, 'j10').events;
    expect(deals(before)).toEqual(deals(live));
    expect(ofType(before, 'offer-unsold')).toEqual([
      { type: 'offer-unsold', nationId: N1, commodity: GoodsType.Furniture, amount: 2, cause: { kind: 'served-first', rivalIds: [N2], barred: ['minor-2', 'minor-3', 'minor-4'].map(countryId => ({ countryId, barrier: 'no-consulate' })) } },
    ]);
  });
});

describe('FR-1232 the computer plans as before', () => {
  it('FR-1232 the computer\'s trade budget is tradeCapacityOf(...).free: holds less offers and bids together, whatever FR-1228 lets the Board place', () => {
    // The Board lets 4 holds be offered and 4 bid on at once under "j4", but the budget the computer plans with is still shared
    const s = ordered(trader(), sell(N1, GoodsType.Clothing, 4), buy(N1, ResourceType.Coal, 4));
    expect(bidHoldsOf(s, N1)).toEqual({ holds: 4, bid: 4, free: 0 });
    expect(tradeCapacityOf(s, N1)).toEqual({ holds: 4, used: 8, free: 0 });
    const offered = ordered(trader(), sell(N1, GoodsType.Clothing, 3));
    expect(bidHoldsOf(offered, N1).free).toBe(4);
    expect(tradeCapacityOf(offered, N1)).toEqual({ holds: 4, used: 3, free: 1 });
  });
});

describe('FR-1231 rules revision "j4"', () => {
  it('FR-1231 a province map in the "world" market settles with no holds spent, so its orders keep FR-063', () => {
    const world: GameState = { ...continent(), market: { ...continent().market!, mode: 'world' } };
    expect(marketModeOf(world)).toBe('world');
    expect(holdsSpentByDeals(world)).toBe(false);
    expect(holdsSpentByDeals(continent())).toBe(true);
    const offering = ordered(setWarehouse(world, N1, { clothing: 4 }), sell(N1, GoodsType.Clothing, 3));
    expect(validateOrder(offering, buy(N1, ResourceType.Coal, 2))).toEqual({ ok: false, reason: 'limit-reached' });
    expect(bidHoldsOf(offering, N1)).toEqual({ holds: 4, bid: 0, free: 1 });
  });

  it('FR-1231 a save written under "j10" loads as a checkpoint at its saved position, its orders never re-validated', () => {
    const store = createGameStore({ game: continent() });
    store.getState().advanceTurn();
    const early = saveOf(store.getState());
    const loaded = readSave({ getItem: () => JSON.stringify({ ...early, game: { ...early.game, rulesRevision: 'j10' } }) });
    if (loaded.kind !== 'usable') throw new Error('Expected a usable save');
    expect(loaded.save.replayBoundary?.checkpoint?.turn).toBe(2);
    expect(loaded.save.game.rulesRevision).toBe('j10');
  });

  it('FR-1231 "j4" is the last revision and a province map settles under it; two islands stays "m18d"', () => {
    expect(RULES_REVISIONS.slice(-5)).toEqual(['j4', 'j18', 'j21', 'j25', 'sqn']); // FR-1245: "j18" after it; FR-1273: "j25" since T2
    expect(settlementRevision(continent())).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(settlementRevision(game())).toBe('m18d');
    expect(holdsSpentByDeals(continent())).toBe(true);
    expect(holdsSpentByDeals(continent(), 'j10')).toBe(false);
  });
});

