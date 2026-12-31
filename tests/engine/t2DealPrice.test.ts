// T2 (FR-1125, FR-1273, FR-1278; OC-11, rules 06 section 7.2): the Board shows last turn's price and the deals settle at
// this turn's. On a province map, under rules "j25" and while DEALS_AT_CLEARING_PRICE is on, the FR-065 price step runs
// first on the units the Great Powers offered (supply) and bid for (demand) this turn, and every deal settles at its result,
// which is next turn's board; a bid's reserve stays at the board price it was paid at. A turn replayed under an older
// revision settles at the board price with the step after the deals (old saves replay unchanged).
// Continent (seed 1): Testland nation-1, Valdoria nation-2; Arvelia minor-1 offers 3 coal and wants 2 clothing.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { applyBuyCommodity, applySellCommodity } from '@/engine/orders/tradeOrders';
import type { Order } from '@/engine/orders/Order';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { marketOf, nextPrices } from '@/engine/market/market';
import { pairKey } from '@/engine/diplomacy/relations';
import { BEFORE_TUNING } from '@/engine/ai/computerSettings';
import { DEALS_AT_CLEARING_PRICE, PRICE_FLOOR, PRICE_FLOOR_J8 } from '@/definisions/marketPrices';
import { RULES_REVISIONS, settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import type { TradeAmounts, TradeCommodity } from '@/types/Market';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { readSave, saveOf } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { game, N1, N2, setPair, setTreasury, setWarehouse, treasury } from './fixtures';

const ARVELIA = 'minor-1';
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const sell = (commodity: string, amount: number): Order => ({ kind: 'sellCommodity', nationId: N1, commodity: commodity as TradeCommodity, amount });
const buy = (commodity: string, amount: number): Order => ({ kind: 'buyCommodity', nationId: N1, commodity: commodity as TradeCommodity, amount });
const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);
const withConsulate = (state: GameState): GameState =>
  setPair(state, N1, ARVELIA, { consulates: [...state.diplomacy[pairKey(N1, ARVELIA)].consulates, N1].sort() });

/** The trade phase alone, today's rules (live) or replayed under `rulesRevision`. */
function trade(s: GameState, rulesRevision?: RulesRevision): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) }));
  return { state, events };
}
/** FR-065's step from `s`'s board with the trade phase's own draws (the turn's first, one per commodity). */
const stepped = (s: GameState, supply: TradeAmounts, demand: TradeAmounts, floor = PRICE_FLOOR_J8) =>
  nextPrices(marketOf(s).prices, supply, demand, createTurnContext({ turn: s.turn, seed: s.seed, emit: () => {} }).rng, {}, floor);
const deals = (events: GameEvent[]) =>
  events.flatMap(e =>
    e.type === 'goods-sold' ? [['sold', e.counterpartyId, e.commodity, e.amount, e.price]]
      : e.type === 'goods-bought' ? [['bought', e.counterpartyId, e.commodity, e.amount, e.price]]
        : []);

/** Testland offers 3 clothing (Arvelia wants 2) and bids for 2 of Arvelia's coal, with a consulate there. */
const market = (): GameState => ordered(setWarehouse(withConsulate(continent()), N1, { clothing: 3 }), sell(GoodsType.Clothing, 3), buy(ResourceType.Coal, 2));

describe('FR-1125 deals at this turn\'s clearing price', () => {
  it('FR-1125 the step runs first on the units offered and bid for (3 clothing offered, 2 sold), every deal settles at it, and it is next turn\'s board', () => {
    const s = market();
    const board = marketOf(s).prices;
    expect([board.clothing, board.coal]).toEqual([900, 100]);
    const clearing = stepped(s, { clothing: 3 }, { coal: 2 });
    // the unsold third unit counts as supply: the step on the 2 sold would give another price
    expect(clearing.clothing).not.toBe(stepped(s, { clothing: 2 }, { coal: 2 }).clothing);
    const { state, events } = trade(s);
    expect(deals(events)).toEqual([
      ['sold', ARVELIA, GoodsType.Clothing, 2, clearing.clothing],
      ['bought', ARVELIA, ResourceType.Coal, 2, clearing.coal],
    ]);
    expect(marketOf(state).prices).toEqual(clearing);
  });

  it('FR-1125 a bid\'s reserve stays at the board price: the deal takes the difference from the treasury, a lower price refunds it', () => {
    const s = market();
    const clearing = stepped(s, { clothing: 3 }, { coal: 2 });
    // the order paid 2 x $100 (FR-062); the trade phase settles 2 x the clearing price and pays the clothing at its own
    expect(treasury(s, N1)).toBe(10000 - 2 * 100);
    expect(treasury(trade(s).state, N1)).toBe(10000 - 2 * clearing.coal + 2 * clearing.clothing);
  });

  it('FR-1125 a clearing price above the board with cash equal to the reserve: a partial fill with "no-cash", the rest refunded, the treasury never below 0', () => {
    // Valdoria offers 2 steel and Testland bids 2 with exactly 2 x the board price (no minor sells steel: placed by the order appliers)
    let s = setTreasury(setWarehouse(continent(), N2, { steel: 2 }), N1, 600);
    s = applySellCommodity(s, { kind: 'sellCommodity', nationId: N2, commodity: MaterialType.Steel as TradeCommodity, amount: 2 });
    s = applyBuyCommodity(s, { kind: 'buyCommodity', nationId: N1, commodity: MaterialType.Steel as TradeCommodity, amount: 2 });
    const board = marketOf(s).prices.steel!;
    const clearing = stepped(s, { steel: 2 }, { steel: 2 }).steel!;
    expect([board, clearing]).toEqual([300, 306]);
    expect(treasury(s, N1)).toBe(0);
    const { state, events } = trade(s);
    // 600 buys one unit at 306, not two (612): the second unit is missed for want of cash
    expect(deals(events)).toEqual([
      ['sold', N1, MaterialType.Steel, 1, 306],
      ['bought', N2, MaterialType.Steel, 1, 306],
    ]);
    expect(events).toContainEqual(expect.objectContaining({ type: 'offer-missed', nationId: N1, commodity: MaterialType.Steel, amount: 1, reason: 'no-cash' }));
    expect(treasury(state, N1)).toBe(600 - 306);
    expect(treasury(state, N1)).toBeGreaterThanOrEqual(0);
  });

  it('FR-1125 a subsidy applies to the clearing price: 10% to Arvelia sells at floor(P x 0.9)', () => {
    const s = ordered(setPair(setWarehouse(withConsulate(continent()), N1, { clothing: 2 }), N1, ARVELIA, { subsidies: { [N1]: 10 } }), sell(GoodsType.Clothing, 2));
    const clearing = stepped(s, { clothing: 2 }, {});
    expect(deals(trade(s).events)).toEqual([['sold', ARVELIA, GoodsType.Clothing, 2, Math.floor(clearing.clothing * 0.9)]]);
  });
});

describe('FR-1273 rules revision "j25" and its switch', () => {
  it('FR-1273 "j25" is in the list ("sqn" after it, FR-1665), a province map settles under that and the switch is on; two islands stays "m18d"', () => {
    expect(RULES_REVISIONS.slice(-3)).toEqual(['j21', 'j25', 'sqn']);
    expect(DEALS_AT_CLEARING_PRICE).toBe(true);
    const s = continent();
    expect(settlementRevision(s)).toBe('sqn'); // FR-1665
    expect(resolveTurn(s, {}, s.seed).state.rulesRevision).toBe('sqn'); // FR-1665
    expect(settlementRevision(game())).toBe('m18d');
  });

  it('FR-1273 a turn replayed under "j21" settles at the board price and steps after the deals, on the units dealt', () => {
    const s = market();
    const { state, events } = trade(s, 'j21');
    expect(deals(events)).toEqual([
      ['sold', ARVELIA, GoodsType.Clothing, 2, 900],
      ['bought', ARVELIA, ResourceType.Coal, 2, 100],
    ]);
    expect(treasury(state, N1)).toBe(10000 + 2 * 900 - 2 * 100);
    expect(marketOf(state).prices).toEqual(stepped(s, { clothing: 2 }, { coal: 2 }));
  });

  it('FR-1273 two islands keeps its v1 market: deals at the world price, the 50% floor', () => {
    const v1 = game();
    const id = v1.nations[0].id;
    const s = ordered(setWarehouse(v1, id, { clothing: 1 }), { kind: 'sellCommodity', nationId: id, commodity: GoodsType.Clothing as TradeCommodity, amount: 1 });
    const price = marketOf(s).prices.clothing;
    const { state, events } = trade(s);
    expect(events).toContainEqual(expect.objectContaining({ type: 'goods-sold', nationId: id, commodity: GoodsType.Clothing, amount: 1, price }));
    // the old step after the deals, on the 1 unit sold, with the 50% floor
    expect(marketOf(state).prices).toEqual(stepped(s, { clothing: 1 }, {}, PRICE_FLOOR));
    expect(marketOf(state).prices.clothing).not.toBe(price);
    expect(PRICE_FLOOR).toBe(0.5);
  });
});

describe('FR-1278 the yardstick and old saves', () => {
  it('FR-1278 a save written under "j21" loads as a checkpoint at its saved position, so its turns are never settled again under "j25"', () => {
    const store = createGameStore({ game: continent() });
    store.getState().advanceTurn();
    const early = saveOf(store.getState());
    expect(early.game.rulesRevision).toBe('sqn'); // FR-1665
    const loaded = readSave({ getItem: () => JSON.stringify({ ...early, game: { ...early.game, rulesRevision: 'j21' } }) });
    if (loaded.kind !== 'usable') throw new Error('Expected a usable save');
    expect(loaded.save.replayBoundary?.checkpoint?.turn).toBe(2);
    expect(loaded.save.game.rulesRevision).toBe('j21');
  });

  it('FR-1278 the yardstick (a person\'s nation the script plans, FR-943) places no late standing bid', () => {
    expect(BEFORE_TUNING.trade.lateStanding).toBe(false);
  });
});
