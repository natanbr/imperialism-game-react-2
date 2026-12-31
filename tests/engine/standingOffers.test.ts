// FR-746 to FR-749 (M18t): a Great Power's offer that sold to nobody stays buyable for one more turn by another Great
// Power's bid, so trade between the two Great Powers settles without either one guessing the other's orders of this turn.
// Owner's rule 2026-11-30: no computer decision changes; the scripted Great Power's plans are as before.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameEvent } from '@/engine/turn/context';
import { unsoldOffersOf } from '@/engine/market/partners';
import { settlementRevision, type GameState } from '@/types/GameState';
import { MaterialType, GoodsType } from '@/types/Resource';
import { N1, N2, setPair, setWarehouse } from './fixtures';

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const buy = (nationId: string, commodity: string, amount: number): Order => ({ kind: 'buyCommodity', nationId, commodity, amount } as Order);
const sell = (nationId: string, commodity: string, amount: number): Order => ({ kind: 'sellCommodity', nationId, commodity, amount } as Order);
const stock = (s: GameState, nationId: string, commodity: string): number =>
  (s.nations.find(n => n.id === nationId)!.warehouse as Record<string, number>)[commodity] ?? 0;
const cash = (s: GameState, nationId: string): number => s.nations.find(n => n.id === nationId)!.treasury;

function order(s: GameState, o: Order): GameState {
  const { state, result } = tryApplyOrder(s, o);
  expect(result).toEqual({ ok: true });
  return state;
}

const deals = (events: GameEvent[]) =>
  events.flatMap(e => (e.type === 'goods-bought' || e.type === 'goods-sold') && e.counterpartyId?.startsWith('nation')
    ? [[e.type, e.nationId, e.counterpartyId, e.commodity, e.amount, e.price]] : []);

/** Valdoria took back 2 steel unsold last turn and holds `held` steel now. */
const valdoriaUnsold = (held: number, units = 2): GameState => {
  const s = setWarehouse(continent(), N2, { [MaterialType.Steel]: held });
  return { ...s, market: { ...s.market!, unsoldOffers: { [N2]: { [MaterialType.Steel]: units } } } };
};

describe('FR-747 the unsold offers are public for one turn', () => {
  it('FR-747 Testland offers 2 clothing nobody buys (no consulate; Valdoria bid 1 last turn, none now): they come back and are recorded', () => {
    const start = setWarehouse(continent(), N1, { [GoodsType.Clothing]: 2 });
    const asked = { ...start, market: { ...start.market!, lastOrders: { [N2]: { sell: {}, buy: { [GoodsType.Clothing]: 1 } } } } };
    const s = order(asked, sell(N1, GoodsType.Clothing, 2));
    const { state } = resolveTurn(s, {}, s.seed);
    expect(unsoldOffersOf(state, N1)).toEqual({ [GoodsType.Clothing]: 2 });
    expect(stock(state, N1, GoodsType.Clothing)).toBe(2);
    expect(settlementRevision(state)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-748 m18t, FR-713 medals; FR-830: ports since blockades loot and wear; FR-1202: j9 since the depot on the port tile; FR-1162: j11 since J5 and J11; FR-1198: j10 since J10; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    // the next trade phase replaces the record: nothing offered, nothing recorded
    const next = resolveTurn(state, {}, state.seed).state;
    expect(next.market!.unsoldOffers).toBeUndefined();
  });
});

describe('FR-748 a bid buys another Great Power\'s unsold offer of last turn', () => {
  // T2 (FR-1125, rules "j25"): at this turn's clearing price, which the Board shows next (was the board price)
  it('FR-748 FR-1125 Testland bids 2 steel: it buys Valdoria\'s 2 unsold at this turn\'s price; the steel leaves Valdoria\'s warehouse and the money reaches it', () => {
    const base = valdoriaUnsold(5);
    const s = order(base, buy(N1, MaterialType.Steel, 2));
    const without = resolveTurn(order({ ...base, market: { ...base.market!, unsoldOffers: undefined } }, buy(N1, MaterialType.Steel, 2)), {}, s.seed);
    const { state, events } = resolveTurn(s, {}, s.seed);
    const price = state.market!.prices[MaterialType.Steel];
    expect(without.state.market!.prices[MaterialType.Steel]).toBe(price);

    expect(deals(events)).toEqual([
      ['goods-sold', N2, N1, MaterialType.Steel, 2, price],
      ['goods-bought', N1, N2, MaterialType.Steel, 2, price],
    ]);
    expect(deals(without.events)).toEqual([]);
    expect(stock(state, N2, MaterialType.Steel)).toBe(stock(without.state, N2, MaterialType.Steel) - 2);
    expect(cash(state, N2)).toBe(cash(without.state, N2) + 2 * price);
    expect(cash(state, N1)).toBe(cash(without.state, N1) - 2 * price);
  });

  it('FR-748 no more than the seller still holds, and no more than the bid', () => {
    const one = resolveTurn(order(valdoriaUnsold(1), buy(N1, MaterialType.Steel, 2)), {}, 1);
    expect(deals(one.events).filter(d => d[0] === 'goods-bought').map(d => d[4])).toEqual([1]);
    const bidOne = resolveTurn(order(valdoriaUnsold(5), buy(N1, MaterialType.Steel, 1)), {}, 1);
    expect(deals(bidOne.events).filter(d => d[0] === 'goods-bought').map(d => d[4])).toEqual([1]);
  });

  it('FR-748 the units this turn\'s production will use stay home: Testland\'s 2 steel feed its hardware, Valdoria\'s bid buys none', () => {
    let s = setWarehouse(continent(), N1, { [MaterialType.Steel]: 2 });
    s = { ...s, market: { ...s.market!, unsoldOffers: { [N1]: { [MaterialType.Steel]: 2 } } } };
    s = order(s, { kind: 'setProduction', nationId: N1, building: 'metalWorks', output: GoodsType.Hardware, amount: 1 } as Order);
    const { state, events } = resolveTurn(s, { [N2]: [buy(N2, MaterialType.Steel, 2)] }, s.seed);
    expect(deals(events)).toEqual([]);
    expect(events).toContainEqual(expect.objectContaining({ type: 'goods-produced', nationId: N1, output: GoodsType.Hardware, amount: 1 }));
    expect(stock(state, N1, GoodsType.Hardware)).toBe(1);
  });

  it('FR-748 an offer of this turn replaces the record: Valdoria offers 2 now (2 unsold last turn) and sells no more than 2', () => {
    const v = valdoriaUnsold(6);
    // Testland bid for steel last turn, so Valdoria may offer it (FR-540)
    const base = { ...v, market: { ...v.market!, lastOrders: { [N1]: { sell: {}, buy: { [MaterialType.Steel]: 4 } } } } };
    const s = order(order(base, sell(N2, MaterialType.Steel, 2)), buy(N1, MaterialType.Steel, 4));
    const { events } = resolveTurn(s, {}, s.seed);
    expect(deals(events).filter(d => d[0] === 'goods-bought').map(d => d[4])).toEqual([2]);
  });

  it('FR-748 a bid that found nothing names the standing seller it was barred from, not "nobody"', () => {
    const bid = order(valdoriaUnsold(5), buy(N1, MaterialType.Steel, 2));
    const { events } = resolveTurn(setPair(bid, N1, N2, { boycotts: [N2] }), {}, 1);
    const unfilled = events.find(e => e.type === 'bid-unfilled' && e.nationId === N1 && e.commodity === MaterialType.Steel);
    expect(unfilled).toMatchObject({ cause: { kind: 'barred' } });
  });

  it('FR-748 FR-185 not across a war or a boycott', () => {
    // the bid was placed at peace; the war or the boycott is recorded before the trade phase (hand-set)
    const bid = order(valdoriaUnsold(5), buy(N1, MaterialType.Steel, 2));
    const atWar = setPair(bid, N1, N2, { war: { aggressors: [N2], since: 1 }, consulates: [], embassies: [] });
    expect(deals(resolveTurn(atWar, {}, 1).events)).toEqual([]);
    expect(deals(resolveTurn(setPair(bid, N1, N2, { boycotts: [N2] }), {}, 1).events)).toEqual([]);
  });

  it('FR-748 a turn replayed under the M18r rules buys nothing from the record (saves keep their history)', () => {
    const s = order(valdoriaUnsold(5), buy(N1, MaterialType.Steel, 2));
    expect(deals(resolveTurn(s, {}, s.seed, { rulesRevision: 'm18r' }).events)).toEqual([]);
  });

  it('FR-748 the computer\'s bid buys the person\'s unsold offer the same way (its plan unchanged: only the settlement)', () => {
    let s = setWarehouse(continent(), N1, { [MaterialType.Steel]: 3 });
    s = { ...s, market: { ...s.market!, unsoldOffers: { [N1]: { [MaterialType.Steel]: 3 } } } };
    const { state, events } = resolveTurn(s, { [N2]: [buy(N2, MaterialType.Steel, 2)] }, s.seed);
    // T2 (FR-1125): at this turn's price
    expect(deals(events).filter(d => d[0] === 'goods-bought')).toEqual([['goods-bought', N2, N1, MaterialType.Steel, 2, state.market!.prices[MaterialType.Steel]]]);
  });
});
