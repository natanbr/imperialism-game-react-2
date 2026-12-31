// M7 QA fix round. FR-252, FR-253: in "partners" a bid or an offer that nobody the nation may trade with could take this
// turn is refused when ordered, with a reason the Board of Trade and the scripted player share; a bid or offer that a
// rival may win is still allowed. FR-255: the units of a bid or an offer that found no counterparty carry their cause.
// FR-256: the Deal Book data lists the diplomacy costs of the turn and explains the treasury's change.
// Testland is nation-1, Valdoria nation-2; Arvelia minor-1, Sundmark minor-2, Lorran minor-3, Pellis minor-4.
// Continent start offers: timber (Arvelia 4, Sundmark 1, Lorran 2, Pellis 1), coal (3, 1, 0, 1), iron ore (2, 1, 1, 0),
// cotton (2, 1, 0, 2); every minor buys 2 clothing, 2 furniture, 2 hardware; nobody offers or buys anything else.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { applyBuyCommodity, applySellCommodity } from '@/engine/orders/tradeOrders';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { buyersOf, partnerRefusal, sellersOf } from '@/engine/market/partners';
import { dealBook } from '@/engine/market/dealBook';
import { marketOf } from '@/engine/market/market';
import { pairKey } from '@/engine/diplomacy/relations';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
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
const consulate = (nationId: string, targetId: string): Order => ({ kind: 'proposeOverture', nationId, overture: 'consulate', targetId });

const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);
/** Places a bid or an offer with its order-time effects but without the order-time check (see partnerMarket.test.ts). */
const placed = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, o) => (o.kind === 'sellCommodity' ? applySellCommodity(s, o) : o.kind === 'buyCommodity' ? applyBuyCommodity(s, o) : s), state);
/** Test setup: the nation holds a consulate in each minor given (FR-163). */
const consulates = (state: GameState, nationId: string, ...minors: string[]): GameState =>
  minors.reduce((s, m) => setPair(s, nationId, m, { consulates: [...s.diplomacy[pairKey(nationId, m)].consulates, nationId].sort() }), state);
/** Test setup: the Great Powers' public bids and offers of last turn (FR-491). */
const lastOrders = (s: GameState, orders: Record<string, { sell: Record<string, number>; buy: Record<string, number> }>): GameState =>
  ({ ...s, market: { ...s.market!, lastOrders: orders } }) as GameState;
const refused = (reason: string) => ({ ok: false, reason });
const OK = { ok: true };
/**
 * FR-1678 (owner 2026-12-30): an order nobody could fill now is allowed (was refused with this reason, FR-252, FR-253). The
 * order must pass; the answer is the market's reason, which the Board of Trade says and the computer plans by.
 */
const unfilled = (state: GameState, o: Order): string | undefined => {
  if (o.kind !== 'buyCommodity' && o.kind !== 'sellCommodity') throw new Error(o.kind);
  expect({ o, result: validateOrder(state, o) }).toEqual({ o, result: { ok: true } });
  return partnerRefusal(state, o.nationId, o.kind === 'buyCommodity' ? 'buy' : 'sell', o.commodity);
};

function trade(s: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e) }));
  return events;
}
const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe('FR-252 a bid needs a minor that sells the commodity and that the nation may trade with', () => {
  // Re-recorded by M13 FR-492 (card Q118 (a)): was refused('no-seller') for all five; another Great Power the nation may
  // trade with is now a seller of what no minor sells, so the bid is allowed at peace and "sellers-barred" at war.
  it('FR-252 FR-492 a commodity no minor nation offers this turn: allowed while Valdoria may sell it (was "no-seller"); at war with Valdoria "sellers-barred"', () => {
    // FR-517: horses have 0 -> 1 minor seller. Oil still exercises the Great-Power-only case.
    for (const commodity of [MaterialType.Lumber, MaterialType.Steel, GoodsType.Clothing, ResourceType.Wool, ResourceType.Oil]) {
      expect(validateOrder(consulates(continent(), N1, ARVELIA), buy(N1, commodity, 1))).toEqual(OK);
      expect(unfilled(setPair(consulates(continent(), N1, ARVELIA), N1, N2, { war: { aggressors: [N2], since: 1 } }), buy(N1, commodity, 1))).toBe('sellers-barred');
    }
    expect(sellersOf(continent(), ResourceType.Coal)).toEqual([ARVELIA, SUNDMARK, PELLIS]);
    expect(sellersOf(continent(), MaterialType.Lumber)).toEqual([]);
    expect(sellersOf(continent(), ResourceType.Horses)).toEqual([ARVELIA]);
  });

  it('FR-252 every seller barred: "sellers-barred" without a consulate, at war, under a boycott; a consulate ordered this turn opens it', () => {
    expect(unfilled(continent(), buy(N1, ResourceType.Coal, 1))).toBe('sellers-barred');
    // Arvelia at war, Sundmark under a boycott, Pellis without a consulate: still no seller open to Testland
    let s = setPair(consulates(continent(), N1, ARVELIA, SUNDMARK), N1, ARVELIA, { war: { aggressors: [N1], since: 1 } });
    s = setPair(s, N1, SUNDMARK, { boycotts: [SUNDMARK] });
    expect(unfilled(s, buy(N1, ResourceType.Coal, 1))).toBe('sellers-barred');
    // Lorran sells no coal: a consulate there does not help; one with Pellis, ordered this turn, does
    expect(unfilled(ordered(s, consulate(N1, LORRAN)), buy(N1, ResourceType.Coal, 1))).toBe('sellers-barred');
    expect(validateOrder(ordered(s, consulate(N1, PELLIS)), buy(N1, ResourceType.Coal, 1))).toEqual(OK);
    // A war declared this turn already bars the seller (FR-246)
    const war = ordered(consulates(continent(), N1, ARVELIA), { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA });
    expect(unfilled(war, buy(N1, ResourceType.Coal, 1))).toBe('sellers-barred');
  });

  it('FR-252 a bid a rival may win is allowed: Arvelia favours Valdoria, Testland may still bid', () => {
    const s = setPair(consulates(continent(), N1, ARVELIA), N2, ARVELIA, { points: 40 });
    expect(partnerRefusal(s, N1, 'buy', ResourceType.Coal)).toBeUndefined();
    expect(validateOrder(s, buy(N1, ResourceType.Coal, 3))).toEqual(OK);
  });

  it('FR-252 FR-1678 a bid whose consulate was withdrawn can come down, and go up (was: not up)', () => {
    let s = ordered(continent(), consulate(N1, ARVELIA), buy(N1, ResourceType.Coal, 2));
    s = ordered(s, { kind: 'withdrawOverture', nationId: N1, overture: 'consulate', targetId: ARVELIA });
    expect(unfilled(s, buy(N1, ResourceType.Coal, 3))).toBe('sellers-barred');
    expect(validateOrder(s, buy(N1, ResourceType.Coal, 1))).toEqual(OK);
    expect(validateOrder(s, buy(N1, ResourceType.Coal, 0))).toEqual(OK);
  });

  // Re-recorded by M13 FR-492: the lumber bid was refused('no-seller'); Valdoria may sell lumber now, so the market has a
  // seller and the nation's own limit speaks ("limit-reached"). At war with Valdoria the market's reason still comes first.
  it('FR-252 FR-492 FR-1678 only the nation\'s own limits refuse a bid: with every hold taken a lumber bid is "limit-reached", at war with Valdoria too', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2), buy(N1, ResourceType.Timber, 2));
    expect(validateOrder(s, buy(N1, ResourceType.IronOre, 1))).toEqual(refused('limit-reached'));
    expect(validateOrder(s, buy(N1, MaterialType.Lumber, 1))).toEqual(refused('limit-reached'));
    // FR-1678: at war the market has nobody to say no; the holds do (was "sellers-barred")
    expect(validateOrder(setPair(s, N1, N2, { war: { aggressors: [N2], since: 1 } }), buy(N1, MaterialType.Lumber, 1))).toEqual(refused('limit-reached'));
  });

  it('FR-252 FR-253 in "world" nothing changes: the world sells and buys everything', () => {
    const world = newGame({ seed: 1, world: 'continent', market: 'world' });
    expect(validateOrder(world, buy(N1, MaterialType.Steel, 1))).toEqual(OK);
    expect(validateOrder(world, sell(N1, MaterialType.Lumber, 1))).toEqual(OK);
    expect(partnerRefusal(world, N1, 'buy', MaterialType.Steel)).toBeUndefined();
  });
});

describe('FR-253 an offer needs a buyer the nation may trade with: a minor that wants it, or a Great Power that may bid for it', () => {
  it('FR-253 a commodity no minor wants and no Great Power may bid for: "no-buyer"', () => {
    for (const commodity of [MaterialType.Lumber, MaterialType.Steel, ResourceType.Timber, ResourceType.Coal]) {
      expect(unfilled(consulates(continent(), N1, ARVELIA), sell(N1, commodity, 1))).toBe('no-buyer');
    }
    expect(buyersOf(continent(), N1, MaterialType.Lumber)).toEqual([]);
  });

  it('FR-253 goods with every minor buyer barred: "buyers-barred"; a consulate with one of them opens the offer', () => {
    const s = setWarehouse(continent(), N1, { clothing: 2 });
    expect(unfilled(s, sell(N1, GoodsType.Clothing, 1))).toBe('buyers-barred');
    expect(validateOrder(ordered(s, consulate(N1, PELLIS)), sell(N1, GoodsType.Clothing, 2))).toEqual(OK);
  });

  // Re-recorded by the M13 review fix round, FR-540 (UTH-1; card Q118 (a), which replaces FR-253's Great Power buyers): a
  // Great Power with a consulate in a minor that sells the commodity was a buyer (old: [N2] and OK for timber and iron
  // ore), so the Board invited offers that always came back unsold (audit MKT-02). It is a buyer only once it bid for the
  // commodity last turn (FR-491, `market.lastOrders`).
  it('FR-253 FR-540 raw a rival may buy from minors is "no-buyer" (was allowed) until it bid for it last turn: Valdoria with a consulate in Arvelia (which sells timber)', () => {
    const s = consulates(continent(), N2, ARVELIA);
    expect(buyersOf(s, N1, ResourceType.Timber)).toEqual([]);
    expect(unfilled(s, sell(N1, ResourceType.Timber, 2))).toBe('no-buyer');
    expect(unfilled(s, sell(N1, ResourceType.IronOre, 1))).toBe('no-buyer');
    // Valdoria bid for timber last turn: it is a buyer of timber (not of iron ore)
    const bidLastTurn = lastOrders(s, { [N2]: { sell: {}, buy: { timber: 2 } } });
    expect(buyersOf(bidLastTurn, N1, ResourceType.Timber)).toEqual([N2]);
    expect(validateOrder(bidLastTurn, sell(N1, ResourceType.Timber, 2))).toEqual(OK);
    expect(unfilled(bidLastTurn, sell(N1, ResourceType.IronOre, 1))).toBe('no-buyer');
    // At war with Valdoria, the one buyer is barred
    expect(unfilled(setPair(bidLastTurn, N1, N2, { war: { aggressors: [N2], since: 1 } }), sell(N1, ResourceType.Timber, 1))).toBe('buyers-barred');
  });

  // Re-recorded by the M13 review fix round, FR-540 and FR-497 (EFD-2): a Great Power's bid of THIS turn made it a buyer
  // (old: [N2] and OK). That is another nation's order of this turn: the computer, which plans after the person, read the
  // person's unpublished bid when it validated its own offers. Only last turn's public bid counts now.
  it('FR-253 FR-540 FR-497 a Great Power\'s bid of this turn does not make it a buyer (was: it did); its bid of last turn does', () => {
    const s = placed(continent(), buy(N2, MaterialType.Steel, 1));
    expect(buyersOf(s, N1, MaterialType.Steel)).toEqual([]);
    expect(unfilled(s, sell(N1, MaterialType.Steel, 1))).toBe('no-buyer');
    // the computer's side: Testland's bid of this turn is no buyer for Valdoria's hardware either
    const hardware = setWarehouse(placed(continent(), buy(N1, GoodsType.Hardware, 2)), N2, { hardware: 2 });
    expect(buyersOf(hardware, N2, GoodsType.Hardware)).toEqual(['minor-1', 'minor-2', 'minor-3', 'minor-4']);
    expect(buyersOf(hardware, N2, GoodsType.Hardware)).not.toContain(N1);
    const last = lastOrders(continent(), { [N2]: { sell: {}, buy: { steel: 1 } } });
    expect(buyersOf(last, N1, MaterialType.Steel)).toEqual([N2]);
    expect(validateOrder(last, sell(N1, MaterialType.Steel, 1))).toEqual(OK);
  });

  it('FR-540 (M13 review UTH-1) cotton, coal and iron ore (minors sell them, none buys): with Valdoria in every minor and no bid of it last turn, an offer is "no-buyer"', () => {
    let s = continent();
    for (const m of [ARVELIA, SUNDMARK, LORRAN, PELLIS]) s = consulates(s, N2, m);
    s = setWarehouse(s, N1, { cotton: 3, coal: 3, ironOre: 3 });
    for (const commodity of [ResourceType.Cotton, ResourceType.Coal, ResourceType.IronOre] as TradeCommodity[]) {
      expect(sellersOf(s, commodity).length).toBeGreaterThan(0);
      expect(buyersOf(s, N1, commodity)).toEqual([]);
      expect(unfilled(s, sell(N1, commodity, 1))).toBe('no-buyer');
      expect(validateOrder(lastOrders(s, { [N2]: { sell: {}, buy: { [commodity]: 1 } } }), sell(N1, commodity, 1))).toEqual(OK);
    }
  });

  it('FR-1678 an order nobody can fill now stands through End Turn: the bid\'s money and the units come back, and the bid is public next turn', () => {
    const s = setWarehouse(continent(), N1, { steel: 2 });
    const { state, events } = resolveTurn(ordered(s, buy(N1, ResourceType.Coal, 1), sell(N1, MaterialType.Steel, 2)), {}, s.seed);
    expect(ofType(events, 'order-rejected')).toEqual([]);
    expect(ofType(events, 'bid-unfilled').filter(e => e.nationId === N1).map(e => [e.commodity, e.amount])).toEqual([[ResourceType.Coal, 1]]);
    expect(ofType(events, 'offer-unsold').filter(e => e.nationId === N1).map(e => [e.commodity, e.amount])).toEqual([[MaterialType.Steel, 2]]);
    expect(state.nations.find(n => n.id === N1)!.warehouse.steel).toBe(2);
    expect(state.market!.lastOrders![N1]).toEqual({ sell: { steel: 2 }, buy: { coal: 1 } });
  });

  it('FR-1678 the computer still orders only what it can trade: no bid or offer of 6 scripted turns had nobody to trade with', () => {
    let s = continent();
    let trades = 0;
    for (let turn = 0; turn < 6; turn++) {
      const orders = { [N1]: scriptedPlayer(s, N1), [N2]: scriptedPlayer(s, N2) };
      for (const id of [N1, N2] as const) {
        let view = s;
        for (const o of orders[id]) {
          if ((o.kind === 'buyCommodity' || o.kind === 'sellCommodity') && o.amount > 0) {
            trades++;
            expect(unfilled(view, o), JSON.stringify(o)).toBeUndefined();
          }
          view = tryApplyOrder(view, o).state;
        }
      }
      s = resolveTurn(s, orders, s.seed).state;
    }
    expect(trades).toBeGreaterThan(0);
  });

  it('FR-252 FR-253 the scripted player\'s orders pass the check: 6 turns of both nations scripted, no order refused', () => {
    let s = continent();
    for (let turn = 0; turn < 6; turn++) {
      const orders = { [N1]: scriptedPlayer(s, N1), [N2]: scriptedPlayer(s, N2) };
      const { state, events } = resolveTurn(s, orders, s.seed);
      expect(ofType(events, 'order-rejected')).toEqual([]);
      s = state;
    }
  });
});

describe('FR-255 the cause of units not traded', () => {
  it('FR-255 a bid nobody offered: "nobody"', () => {
    const events = trade(placed(continent(), buy(N1, MaterialType.Steel, 2)));
    expect(ofType(events, 'bid-unfilled')).toEqual([{ type: 'bid-unfilled', nationId: N1, commodity: MaterialType.Steel, amount: 2, cause: { kind: 'nobody' } }]);
  });

  it('FR-255 a war declared after the bid: "barred", each seller with its barrier (Arvelia at war, Sundmark and Pellis no consulate)', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2), { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA });
    const { events } = resolveTurn(s, {}, s.seed);
    expect(ofType(events, 'bid-unfilled').filter(e => e.nationId === N1)).toEqual([
      {
        type: 'bid-unfilled', nationId: N1, commodity: ResourceType.Coal, amount: 2,
        cause: { kind: 'barred', barred: [{ countryId: ARVELIA, barrier: 'at-war' }, { countryId: SUNDMARK, barrier: 'no-consulate' }, { countryId: PELLIS, barrier: 'no-consulate' }] },
      },
    ]);
  });

  it('FR-255 FR-259 an offer the favourite rival served first: "served-first" with Valdoria, and the barred minors that still wanted clothing', () => {
    let s = setPair(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA), N2, ARVELIA, { points: 40 });
    s = ordered(setWarehouse(setWarehouse(s, N1, { clothing: 2 }), N2, { clothing: 2 }), sell(N1, GoodsType.Clothing, 2), sell(N2, GoodsType.Clothing, 2));
    const events = trade(s);
    const barred = [SUNDMARK, LORRAN, PELLIS].map(countryId => ({ countryId, barrier: 'no-consulate' }));
    expect(ofType(events, 'offer-unsold')).toEqual([
      { type: 'offer-unsold', nationId: N1, commodity: GoodsType.Clothing, amount: 2, cause: { kind: 'served-first', rivalIds: [N2], barred } },
    ]);
  });

  it('FR-255 FR-259 an offer above the open buyers\' demand: "used-up" (Arvelia wanted 2 of 3), and the barred minors that still wanted furniture', () => {
    const s = ordered(setWarehouse(consulates(continent(), N1, ARVELIA), N1, { furniture: 3 }), sell(N1, GoodsType.Furniture, 3));
    const barred = [SUNDMARK, LORRAN, PELLIS].map(countryId => ({ countryId, barrier: 'no-consulate' }));
    expect(ofType(trade(s), 'offer-unsold')).toEqual([{ type: 'offer-unsold', nationId: N1, commodity: GoodsType.Furniture, amount: 1, cause: { kind: 'used-up', barred } }]);
  });

  it('FR-259 a barred minor whose units all went to a rival is not named: a consulate there would not have served Testland', () => {
    // Iron ore: Arvelia 2, Sundmark 1, Lorran 1. Testland has a consulate in Arvelia only; Valdoria in all three and is Arvelia's favourite
    let s = setPair(consulates(consulates(continent(), N1, ARVELIA), N2, ARVELIA, SUNDMARK, LORRAN), N2, ARVELIA, { points: 40 });
    // Valdoria bids for all 4: Sundmark's and Lorran's units went to it, so only Valdoria explains Testland's 2
    const all = trade(ordered(s, buy(N1, ResourceType.IronOre, 2), buy(N2, ResourceType.IronOre, 4)));
    expect(ofType(all, 'bid-unfilled')).toEqual([
      { type: 'bid-unfilled', nationId: N1, commodity: ResourceType.IronOre, amount: 2, cause: { kind: 'served-first', rivalIds: [N2] } },
    ]);
    // Valdoria bids for Arvelia's 2 only: Sundmark's and Lorran's units went to nobody, so they are named
    s = ordered(s, buy(N1, ResourceType.IronOre, 2), buy(N2, ResourceType.IronOre, 2));
    const barred = [SUNDMARK, LORRAN].map(countryId => ({ countryId, barrier: 'no-consulate' }));
    expect(ofType(trade(s), 'bid-unfilled')).toEqual([
      { type: 'bid-unfilled', nationId: N1, commodity: ResourceType.IronOre, amount: 2, cause: { kind: 'served-first', rivalIds: [N2], barred } },
    ]);
  });

  it('FR-259 a barred Great Power that still bids is named too, after the minors: Testland at war with Valdoria, which bids for clothing', () => {
    let s = setWarehouse(consulates(continent(), N1, ARVELIA), N1, { clothing: 3 });
    s = placed(ordered(s, sell(N1, GoodsType.Clothing, 3)), buy(N2, GoodsType.Clothing, 2));
    s = setPair(s, N1, N2, { war: { aggressors: [N2], since: 1 } });
    // Arvelia takes 2 of the 3; the other minors (no consulate) and Valdoria (at war) still wanted clothing
    const barred = [...[SUNDMARK, LORRAN, PELLIS].map(countryId => ({ countryId, barrier: 'no-consulate' })), { countryId: N2, barrier: 'at-war' }];
    expect(ofType(trade(s), 'offer-unsold')).toEqual([
      { type: 'offer-unsold', nationId: N1, commodity: GoodsType.Clothing, amount: 1, cause: { kind: 'used-up', barred } },
    ]);
  });

  it('FR-255 unknown when an open Great Power still bids: it could not take the units (its own offer-missed says why)', () => {
    let s = placed(continent(), sell(N2, MaterialType.Steel, 2), buy(N1, MaterialType.Steel, 2));
    s = { ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds: 1 } } : n)) };
    const events = trade(s);
    expect(ofType(events, 'offer-unsold')).toEqual([{ type: 'offer-unsold', nationId: N2, commodity: MaterialType.Steel, amount: 1 }]);
    expect(ofType(events, 'offer-missed').map(e => [e.nationId, e.reason])).toEqual([[N1, 'no-hold']]);
  });
});

describe('FR-256 the diplomacy costs and the treasury change in the Deal Book data', () => {
  const EVENTS: GameEvent[] = [
    { type: 'overture-done', nationId: N1, overture: 'consulate', targetId: ARVELIA },
    { type: 'overture-done', nationId: N1, overture: 'pact', targetId: SUNDMARK },
    { type: 'overture-done', nationId: N2, overture: 'embassy', targetId: ARVELIA },
    { type: 'overture-done', nationId: N1, overture: 'embassy', targetId: N2 },
    { type: 'grant-paid', nationId: N1, targetId: SUNDMARK, amount: 1000 },
    { type: 'goods-bought', nationId: N1, commodity: ResourceType.Coal, amount: 3, price: 100, cost: 300, counterpartyId: ARVELIA },
  ];

  it('FR-256 consulates and embassies opened (at $500 and $5,000) and grants paid are the diplomacy costs; a pact costs nothing; another nation\'s are not ours', () => {
    expect(dealBook(EVENTS, N1).diplomacy).toEqual([
      { kind: 'consulate', targetId: ARVELIA, amount: 500 },
      { kind: 'embassy', targetId: N2, amount: 5000 },
      { kind: 'grant', targetId: SUNDMARK, amount: 1000 },
    ]);
    expect(dealBook(EVENTS, N2).diplomacy).toEqual([{ kind: 'embassy', targetId: ARVELIA, amount: 5000 }]);
  });

  it('FR-256 with the treasury at the start and the end: the change, and what the trade and the diplomacy leave unexplained', () => {
    // Trade net -300, diplomacy 6,500, a change of -7,000: $200 of other spending (a development, say)
    expect(dealBook(EVENTS, N1, { start: 10000, end: 3000 }).treasury).toEqual({ start: 10000, end: 3000, change: -7000, other: -200 });
    expect(dealBook(EVENTS, N1, { start: 10000, end: 3200 }).treasury).toEqual({ start: 10000, end: 3200, change: -6800, other: 0 });
    expect(dealBook(EVENTS, N1).treasury).toBeUndefined();
  });

  it('FR-256 a resolved turn: a consulate with Arvelia and 2 coal bought explain the whole change, other is 0', () => {
    const s = ordered(continent(), consulate(N1, ARVELIA), buy(N1, ResourceType.Coal, 2));
    const { state, events } = resolveTurn(s, {}, s.seed);
    const end = state.nations.find(n => n.id === N1)!.treasury;
    const book = dealBook(events, N1, { start: 10000, end });
    expect(book.diplomacy).toEqual([{ kind: 'consulate', targetId: ARVELIA, amount: 500 }]);
    // T2 (FR-1125): the 2 coal at this turn's price ($200 at the board's $100 before rules "j25")
    const bought = 2 * marketOf(state).prices.coal!;
    expect(book.bottomLine).toMatchObject({ bought, militaryUpkeep: 100, net: -bought - 100 }); // FR-202: the start army's upkeep
    expect(book.treasury).toEqual({ start: 10000, end: 10000 - 500 - bought - 100, change: -500 - bought - 100, other: 0 });
  });
});
