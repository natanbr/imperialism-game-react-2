// J15 (FR-1113, OC-22; rules 11 section 1.2): the trade phase records its round, who offered what and who bid, in one
// public `trade-round` event (FR-1181), and pure selectors read it (FR-1182).
// Continent start (partnerMarket.test.ts): timber 8 offered (Arvelia 4, Sundmark 1, Lorran 2, Pellis 1); every minor bids
// for 2 clothing, 2 furniture and 2 hardware.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { applyBuyCommodity, applySellCommodity } from '@/engine/orders/tradeOrders';
import type { Order } from '@/engine/orders/Order';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { pairKey } from '@/engine/diplomacy/relations';
import { marketRound, marketRoundHolds, marketRoundOf } from '@/engine/market/marketRound';
import { cargoHolds } from '@/definisions/ships';
import type { GameState } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { N1, N2, setPair, setWarehouse } from './fixtures';

const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const LORRAN = 'minor-3';
const PELLIS = 'minor-4';

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const sell = (nationId: string, commodity: string, amount: number): Order => ({ kind: 'sellCommodity', nationId, commodity: commodity as TradeCommodity, amount });
const buy = (nationId: string, commodity: string, amount: number): Order => ({ kind: 'buyCommodity', nationId, commodity: commodity as TradeCommodity, amount });
/** Bids and offers with their order-time effects, without the order-time check (as partnerMarket.test.ts `placed`). */
const placed = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, o) => (o.kind === 'sellCommodity' ? applySellCommodity(s, o) : o.kind === 'buyCommodity' ? applyBuyCommodity(s, o) : s), state);
const consulates = (state: GameState, nationId: string, ...minors: string[]): GameState =>
  minors.reduce((s, m) => setPair(s, nationId, m, { consulates: [...s.diplomacy[pairKey(nationId, m)].consulates, nationId].sort() }), state);

function trade(s: GameState): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e) }));
  return { state, events };
}
const rounds = (events: GameEvent[]) => events.filter(e => e.type === 'trade-round');

describe('FR-1181 the trade phase records its round', () => {
  it('FR-1181 one public event: the minors\' timber with the bidders each prefers and may trade with, the Great Powers\' bids', () => {
    // Testland may trade with Arvelia and Lorran, Valdoria with Arvelia only; both bid for timber
    let s = consulates(continent(), N1, ARVELIA, LORRAN);
    s = consulates(s, N2, ARVELIA);
    s = placed(s, buy(N1, ResourceType.Timber, 2), buy(N2, ResourceType.Timber, 1));
    const { events } = trade(s);
    expect(rounds(events)).toHaveLength(1);
    const event = rounds(events)[0];
    expect(event).not.toHaveProperty('nationId');
    const pages = marketRound(events)!;
    const timber = pages.find(p => p.commodity === ResourceType.Timber)!;
    const arveliaOrder = timber.offers.find(o => o.countryId === ARVELIA)!.prefers!;
    expect([...arveliaOrder].sort()).toEqual([N1, N2]);
    expect(timber.offers).toEqual([
      { countryId: ARVELIA, units: 4, prefers: arveliaOrder },
      { countryId: SUNDMARK, units: 1, prefers: [] },
      { countryId: LORRAN, units: 2, prefers: [N1] },
      { countryId: PELLIS, units: 1, prefers: [] },
    ]);
    expect(timber.bids).toEqual([{ countryId: N1, units: 2 }, { countryId: N2, units: 1 }]);
    // the minors' demand: every minor bids for 2 hardware; nobody offers it
    const hardware = pages.find(p => p.commodity === GoodsType.Hardware)!;
    expect(hardware).toEqual({
      commodity: GoodsType.Hardware, offers: [],
      bids: [ARVELIA, SUNDMARK, LORRAN, PELLIS].map(countryId => ({ countryId, units: 2 })),
    });
  });

  it('FR-1181 a Great Power\'s offer as ordered, and a standing unsold offer marked with the units still for sale', () => {
    let s = setWarehouse(continent(), N1, { [GoodsType.Clothing]: 3 });
    s = setWarehouse(s, N2, { [MaterialType.Steel]: 1 });
    s = { ...s, market: { ...s.market!, unsoldOffers: { [N2]: { [MaterialType.Steel]: 2 } } } };
    s = placed(s, sell(N1, GoodsType.Clothing, 3), buy(N1, MaterialType.Steel, 2));
    const { events } = resolveTurn(s, {}, s.seed);
    const pages = marketRound(events)!;
    expect(pages.find(p => p.commodity === GoodsType.Clothing)!.offers).toEqual([{ countryId: N1, units: 3 }]);
    const steel = pages.find(p => p.commodity === MaterialType.Steel)!;
    expect(steel.offers).toEqual([{ countryId: N2, units: 1, standing: true }]);
    expect(steel.bids).toEqual([{ countryId: N1, units: 2 }]);
  });

  it('FR-1181 pages in Board order, only commodities someone offered or bid for; after the deals', () => {
    const s = placed(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Timber, 1));
    const { events } = trade(s);
    const pages = marketRound(events)!;
    expect(pages.every(p => p.offers.length + p.bids.length > 0)).toBe(true);
    expect(pages.map(p => p.commodity)).toContain(ResourceType.Coal);
    expect(pages.map(p => p.commodity)).not.toContain(MaterialType.Steel);
    const at = events.findIndex(e => e.type === 'trade-round');
    expect(events.findIndex(e => e.type === 'goods-bought')).toBeLessThan(at);
  });

  it('FR-1181 "world" records no round', () => {
    const s = newGame({ seed: 1, world: 'two-islands' });
    const { events } = resolveTurn(s, {}, s.seed);
    expect(rounds(events)).toEqual([]);
    expect(marketRound(events)).toBeUndefined();
  });
});

describe('FR-1182 the selectors', () => {
  it('FR-1182 marketRoundOf: the commodities the nation offered or bid for, in Board order', () => {
    let s = setWarehouse(consulates(continent(), N1, ARVELIA), N1, { [GoodsType.Clothing]: 2 });
    s = placed(s, buy(N1, ResourceType.Timber, 1), sell(N1, GoodsType.Clothing, 2));
    const pages = marketRound(trade(s).events)!;
    expect(marketRoundOf(pages, N1)).toEqual([GoodsType.Clothing, ResourceType.Timber]);
    expect(marketRoundOf(pages, N2)).toEqual([]);
  });

  it('FR-1182 marketRoundOf ignores a standing offer (FR-748): it is no order of this turn', () => {
    const pages = [
      { commodity: MaterialType.Steel, offers: [{ countryId: N1, units: 1, standing: true as const }], bids: [] },
      { commodity: GoodsType.Clothing, offers: [{ countryId: N1, units: 1 }], bids: [] },
    ];
    expect(marketRoundOf(pages, N1)).toEqual([GoodsType.Clothing]);
    expect(marketRoundOf(pages.slice(0, 1), N1)).toEqual([]);
  });

  it('FR-1182 no round in the events: undefined', () => {
    expect(marketRound([])).toBeUndefined();
    expect(marketRoundOf(undefined, N1)).toEqual([]);
  });
});

describe('FR-1254 the round records each Great Power\'s holds (OC-22, "Remaining Merchant Marine")', () => {
  it('FR-1254 per Great Power in id order: its holds when the phase began and those left after the deals', () => {
    const s = placed(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Timber, 2));
    const { events } = trade(s);
    const holds = marketRoundHolds(events)!;
    const powers = s.nations.filter(n => holds.some(h => h.nationId === n.id));
    expect(holds.map(h => h.nationId)).toEqual([...holds.map(h => h.nationId)].sort());
    expect(holds.map(h => h.nationId)).toContain(N1);
    for (const h of holds) expect(h.holds, h.nationId).toBe(cargoHolds(powers.find(n => n.id === h.nationId)!.merchantMarine));
    const bought = events.filter((e): e is Extract<GameEvent, { type: 'goods-bought' }> => e.type === 'goods-bought' && e.nationId === N1)
      .reduce((sum, e) => sum + e.amount, 0);
    expect(bought).toBe(2);
    const ours = holds.find(h => h.nationId === N1)!;
    expect(ours.left).toBe(ours.holds - 2);
    // a Great Power with no deal keeps all of them
    const idle = holds.find(h => h.nationId === N2)!;
    expect(idle.left).toBe(idle.holds);
  });

  it('FR-1254 an older log without the field: undefined', () => {
    expect(marketRoundHolds([])).toBeUndefined();
    expect(marketRoundHolds([{ type: 'trade-round', pages: [] }])).toBeUndefined();
  });
});
