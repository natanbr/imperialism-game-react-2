// J8 (OC-10, OC-11; rules 06 sections 2, 4 and 7.2): what a Great Power may sell is its warehouse less the inputs this
// turn's industry orders use, and a price can fall to 10% of its start. Rules revision "j8": a turn replayed under an
// older revision settles as before (FR-1127). FR-1125 (deals at this turn's clearing price) was built and measured here but
// deferred (it moved the protected Hard row from 5 to 9 diplomat wins, docs/ai-tuning/BACKLOG.md T-046); T2 built it under
// rules "j25" with the levels re-tuned (FR-1273 to FR-1277, tests/engine/t2DealPrice.test.ts).
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { createTurnRng } from '@/engine/rng';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { marketOf, nextPrices } from '@/engine/market/market';
import { boardOfTrade } from '@/engine/market/partners';
import { sellableStock } from '@/engine/market/sellable';
import { boardView } from '@/components/market/boardView';
import { pairKey } from '@/engine/diplomacy/relations';
import { PRICE_FLOOR_J8, START_PRICES, TRADE_COMMODITIES } from '@/definisions/marketPrices';
import { settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { N1, N2, nationOf, setBuilding, setPair, setWarehouse, stockOf } from './fixtures';

const ARVELIA = 'minor-1';
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const sell = (nationId: string, commodity: string, amount: number): Order =>
  ({ kind: 'sellCommodity', nationId, commodity: commodity as TradeCommodity, amount });
const buy = (nationId: string, commodity: string, amount: number): Order =>
  ({ kind: 'buyCommodity', nationId, commodity: commodity as TradeCommodity, amount });
const furniture = (amount: number): Order => ({ kind: 'setProduction', nationId: N1, building: 'furnitureFactory', output: GoodsType.Furniture, amount });

const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);
/** 20 holds and a furniture factory of capacity 4, so the examples are about stock alone. */
const roomy = (state: GameState, nationId: string): GameState => setBuilding({
  ...state,
  nations: state.nations.map(n => (n.id === nationId ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds: 20 } } : n)),
}, nationId, 'furnitureFactory', { capacity: 4 });
const consulate = (state: GameState, nationId: string, minorId: string): GameState =>
  setPair(state, nationId, minorId, { consulates: [...state.diplomacy[pairKey(nationId, minorId)].consulates, nationId].sort() });

/** The trade phase alone, today's rules (live) or replayed under `rulesRevision`. */
function trade(s: GameState, rulesRevision?: RulesRevision): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) }));
  return { state, events };
}
const deals = (events: GameEvent[]) =>
  events.flatMap(e => (e.type === 'goods-sold' || e.type === 'goods-bought') ? [[e.type, e.nationId, e.counterpartyId, e.commodity, e.amount, e.price]] : []);

/** Valdoria bid for lumber and clothing last turn, so Testland may offer them (FR-540); Testland holds 10 lumber. */
const lumberBuyer = (): GameState => {
  const s = setWarehouse(roomy(continent(), N1), N1, { [MaterialType.Lumber]: 10 });
  return { ...s, market: { ...s.market!, lastOrders: { [N2]: { sell: {}, buy: { [MaterialType.Lumber]: 10, [GoodsType.Clothing]: 2 } } } } };
};

describe('FR-1123 sellable stock: the warehouse less this turn\'s industry inputs', () => {
  it('FR-1123 3 furniture ordered use 6 of 10 lumber: 4 may be offered, a 5th is refused, and production keeps its inputs', () => {
    const s = ordered(lumberBuyer(), furniture(3));
    expect(stockOf(s, N1, MaterialType.Lumber)).toBe(10);
    expect(sellableStock(s, nationOf(s, N1), MaterialType.Lumber)).toBe(4);
    expect(validateOrder(s, sell(N1, MaterialType.Lumber, 5))).toEqual({ ok: false, reason: 'insufficient-resources' });
    const offered = ordered(s, sell(N1, MaterialType.Lumber, 4));
    expect(sellableStock(offered, nationOf(offered, N1), MaterialType.Lumber)).toBe(0);
    // the industry order still makes all 3 furniture (the sale no longer shrinks it, OC-10)
    const { events } = resolveTurn(offered, {}, offered.seed);
    expect(events).toContainEqual(expect.objectContaining({ type: 'goods-produced', nationId: N1, output: GoodsType.Furniture, amount: 3 }));
  });

  it('FR-1123 without industry orders the whole warehouse is sellable; lowering an offer is always allowed', () => {
    const s = lumberBuyer();
    expect(sellableStock(s, nationOf(s, N1), MaterialType.Lumber)).toBe(10);
    const offered = ordered(s, sell(N1, MaterialType.Lumber, 10));
    expect(validateOrder(ordered(offered, furniture(0)), sell(N1, MaterialType.Lumber, 3))).toEqual({ ok: true });
  });

  it('FR-1123 two islands keeps its v1 rule: the whole warehouse is sellable', () => {
    const v1 = newGame({ seed: 1, world: 'two-islands' });
    const id = v1.nations[0].id;
    const s = ordered(setWarehouse(roomy(v1, id), id, { [MaterialType.Lumber]: 10 }), { kind: 'setProduction', nationId: id, building: 'furnitureFactory', output: GoodsType.Furniture, amount: 3 });
    expect(sellableStock(s, nationOf(s, id), MaterialType.Lumber)).toBe(10);
    expect(validateOrder(s, sell(id, MaterialType.Lumber, 10))).toEqual({ ok: true });
  });
});

describe('FR-1124 the Board of Trade\'s Available is the sellable stock', () => {
  it('FR-1124 Available reads 4 of 10 lumber, and "+" at 4 says industry uses the rest', () => {
    const s = ordered(lumberBuyer(), furniture(3));
    expect(boardOfTrade(s, N1).find(r => r.commodity === MaterialType.Lumber)!.available).toBe(4);
    const offered = ordered(s, sell(N1, MaterialType.Lumber, 4));
    const row = boardView(offered, nationOf(offered, N1)).rows.find(r => r.commodity === MaterialType.Lumber)!;
    expect(row.available).toBe(0);
    expect(row.offerMoreRefusal).toBe('This turn\'s industry uses the rest');
  });

  it('FR-1124 with nothing held the refusal still says the warehouse is empty', () => {
    const s = setWarehouse(lumberBuyer(), N1, { [MaterialType.Lumber]: 0 });
    expect(boardView(s, nationOf(s, N1)).rows.find(r => r.commodity === MaterialType.Lumber)!.offerMoreRefusal).toBe('None left in the warehouse');
  });
});

describe('FR-1126 prices fall to 10% of their start', () => {
  const at = (s: GameState, commodity: TradeCommodity, price: number): GameState =>
    ({ ...s, market: { ...s.market!, prices: { ...s.market!.prices, [commodity]: price } } });

  it('FR-1126 horses at $30 (the original\'s 1853 board) stay at or above $30 under "j8"; the old 50% floor lifts them to $150', () => {
    const s = at(continent(), ResourceType.Horses, 30);
    const now = marketOf(trade(s).state).prices.horses;
    expect(now).toBeGreaterThanOrEqual(30);
    expect(now).toBeLessThanOrEqual(31);
    expect(marketOf(trade(s, 'ports').state).prices.horses).toBe(150);
  });

  it('FR-1126 the floor is ceil(10% of start) and the ceiling stays 250%', () => {
    expect(PRICE_FLOOR_J8).toBe(0.1);
    const low = Object.fromEntries(TRADE_COMMODITIES.map(c => [c, 1]));
    const high = Object.fromEntries(TRADE_COMMODITIES.map(c => [c, 1e6]));
    const rng = () => createTurnRng(1, 2);
    const floored = nextPrices(low, {}, {}, rng(), {}, PRICE_FLOOR_J8);
    const capped = nextPrices(high, {}, {}, rng(), {}, PRICE_FLOOR_J8);
    for (const c of TRADE_COMMODITIES) {
      expect(floored[c]).toBe(Math.ceil(START_PRICES[c] * 0.1));
      expect(capped[c]).toBe(Math.floor(START_PRICES[c] * 2.5));
    }
  });
});

describe('FR-1127 the rules revision "j8"', () => {
  it('FR-1127 a province map settles under "j8"; two islands stays "m18d" and trades as in v1', () => {
    const s = continent();
    expect(settlementRevision(s)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(resolveTurn(s, {}, s.seed).state.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    const v1 = newGame({ seed: 1, world: 'two-islands' });
    expect(settlementRevision(v1)).toBe('m18d');
    const id = v1.nations[0].id;
    const sold = ordered(setWarehouse(v1, id, { [MaterialType.Lumber]: 1 }), sell(id, MaterialType.Lumber, 1));
    expect(deals(trade(sold).events)).toEqual([['goods-sold', id, undefined, MaterialType.Lumber, 1, 300]]);
  });

  // T2 (FR-1125, FR-1273): was "deals stay at the board price under every revision"; under "j25" they settle at this turn's
  // clearing price, and every older revision keeps the board price
  it('FR-1127 FR-1273 a turn replayed before "j8" keeps the 50% floor; deals stay at the board price under every revision before "j25"', () => {
    const horses = { ...continent(), market: { ...continent().market!, prices: { ...START_PRICES, horses: 30 } } };
    expect(marketOf(trade(horses, 'j8').state).prices.horses).toBe(marketOf(trade(horses).state).prices.horses);
    expect(marketOf(trade(horses, 'conquest').state).prices.horses).toBe(150);
    const s = ordered(consulate(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2));
    for (const revision of ['j21', 'j8', 'ports'] as const) {
      expect(deals(trade(s, revision).events)).toEqual([['goods-bought', N1, ARVELIA, ResourceType.Coal, 2, 100]]);
    }
    const live = trade(s);
    expect(deals(live.events)).toEqual([['goods-bought', N1, ARVELIA, ResourceType.Coal, 2, marketOf(live.state).prices.coal]]);
  });
});
