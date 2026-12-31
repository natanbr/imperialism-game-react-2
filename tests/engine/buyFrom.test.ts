// J18 (FR-1115, FR-1241 to FR-1245; rules 06 section 2, 11 section 1.1): the player picks, per commodity it bids for, how
// many of the bid's units to buy from which seller (`buyFrom`). At End Turn the picked units are kept for the chosen seller,
// which still serves its preferred bidders first; a seller that has fewer for us than picked falls back to the automatic
// rule with a `pick-short` note. Rules revision "j18": a turn replayed under an older one ignores the picks.
// Continent (seed 1): 4 holds each; Arvelia (minor-1) sells 3 coal, 1 cotton; Sundmark (minor-2) 1 coal, 1 cotton; Pellis
// (minor-4) 1 coal, 2 cotton. Arvelia and Sundmark prefer Valdoria, Pellis prefers Testland.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { settlePartnerTrade, type Interception } from '@/engine/market/settlePartners';
import { marketOf, tradeOrdersOf } from '@/engine/market/market';
import { applyBuyCommodity, applySellCommodity } from '@/engine/orders/tradeOrders';
import { pairKey } from '@/engine/diplomacy/relations';
import { RULES_REVISIONS, settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { MaterialType, ResourceType } from '@/types/Resource';
import { game, N1, N2, setPair, setWarehouse } from './fixtures';

const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const LORRAN = 'minor-3';
const PELLIS = 'minor-4';
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const buy = (nationId: string, commodity: string, amount: number): Order =>
  ({ kind: 'buyCommodity', nationId, commodity: commodity as TradeCommodity, amount });
const from = (nationId: string, commodity: string, sellerId: string, amount: number): Order =>
  ({ kind: 'buyFrom', nationId, commodity: commodity as TradeCommodity, sellerId, amount });

const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);
const consulates = (state: GameState, nationId: string, ...minors: string[]): GameState =>
  minors.reduce((s, m) => setPair(s, nationId, m, { consulates: [...new Set([...s.diplomacy[pairKey(nationId, m)].consulates, nationId])].sort() }), state);
const withoutConsulate = (state: GameState, nationId: string, minorId: string): GameState =>
  setPair(state, nationId, minorId, { consulates: state.diplomacy[pairKey(nationId, minorId)].consulates.filter((id) => id !== nationId) });

function trade(s: GameState, rulesRevision?: RulesRevision): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) }));
  return { state, events };
}
const bought = (events: GameEvent[], nationId = N1) =>
  events.flatMap(e => (e.type === 'goods-bought' && e.nationId === nationId ? [[e.counterpartyId, e.commodity, e.amount]] : []));
const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** Testland with consulates in Arvelia, Sundmark and Pellis. */
const trader = () => consulates(continent(), N1, ARVELIA, SUNDMARK, PELLIS);

describe('FR-1241 the buyFrom Order', () => {
  it('FR-1241 picks 1 of a 2-coal bid from Sundmark; the pick sits in our orders, private', () => {
    const s = ordered(trader(), buy(N1, ResourceType.Coal, 2), from(N1, ResourceType.Coal, SUNDMARK, 1));
    expect(tradeOrdersOf(s, N1).from).toEqual({ coal: { [SUNDMARK]: 1 } });
    expect(tradeOrdersOf(s, N1).buy).toEqual({ coal: 2 });
    // nothing paid or reserved for a pick: it is a unit of the bid
    expect(s.nations.find(n => n.id === N1)!.treasury).toBe(ordered(trader(), buy(N1, ResourceType.Coal, 2)).nations.find(n => n.id === N1)!.treasury);
    // lowering, and 0 removes it
    const removed = ordered(s, from(N1, ResourceType.Coal, SUNDMARK, 0));
    expect(tradeOrdersOf(removed, N1).from).toBeUndefined();
  });

  it('FR-1241 refusals: no bid, above the bid, above the minor\'s offer, ourselves, unknown, no offer, barred, a bad amount', () => {
    const bid = ordered(trader(), buy(N1, ResourceType.Coal, 2));
    const refused = (s: GameState, order: Order) => validateOrder(s, order);
    expect(refused(trader(), from(N1, ResourceType.Coal, ARVELIA, 1))).toEqual({ ok: false, reason: 'limit-reached' });
    expect(refused(bid, from(N1, ResourceType.Coal, ARVELIA, 3))).toEqual({ ok: false, reason: 'limit-reached' });
    expect(refused(bid, from(N1, ResourceType.Coal, SUNDMARK, 2))).toEqual({ ok: false, reason: 'limit-reached' });
    const twoPicked = ordered(bid, from(N1, ResourceType.Coal, ARVELIA, 1), from(N1, ResourceType.Coal, SUNDMARK, 1));
    expect(refused(twoPicked, from(N1, ResourceType.Coal, ARVELIA, 2))).toEqual({ ok: false, reason: 'limit-reached' });
    expect(refused(bid, from(N1, ResourceType.Coal, N1, 1))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(refused(bid, from(N1, ResourceType.Coal, 'minor-9', 1))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(refused(bid, from(N1, 'gold', ARVELIA, 1))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(refused(bid, from(N1, ResourceType.Coal, LORRAN, 1))).toEqual({ ok: false, reason: 'no-seller' });
    expect(refused(withoutConsulate(bid, N1, SUNDMARK), from(N1, ResourceType.Coal, SUNDMARK, 1))).toEqual({ ok: false, reason: 'sellers-barred' });
    expect(refused(bid, from(N1, ResourceType.Coal, ARVELIA, -1))).toEqual({ ok: false, reason: 'invalid-amount' });
    expect(refused(bid, from(N1, ResourceType.Coal, ARVELIA, 1.5))).toEqual({ ok: false, reason: 'invalid-amount' });
    // lowering is always allowed, even to a seller now barred
    expect(refused(withoutConsulate(ordered(bid, from(N1, ResourceType.Coal, SUNDMARK, 1)), N1, SUNDMARK), from(N1, ResourceType.Coal, SUNDMARK, 0))).toEqual({ ok: true });
  });

  it('FR-1241 a Great Power is a seller only when it offered the commodity last turn or still has it unsold', () => {
    const bid = ordered(continent(), buy(N1, MaterialType.Steel, 1));
    expect(validateOrder(bid, from(N1, MaterialType.Steel, N2, 1))).toEqual({ ok: false, reason: 'no-seller' });
    const offered: GameState = { ...bid, market: { ...marketOf(bid), lastOrders: { [N2]: { sell: { steel: 2 }, buy: {} } } } };
    expect(validateOrder(offered, from(N1, MaterialType.Steel, N2, 1))).toEqual({ ok: true });
    const unsold: GameState = { ...bid, market: { ...marketOf(bid), unsoldOffers: { [N2]: { steel: 1 } } } };
    expect(validateOrder(unsold, from(N1, MaterialType.Steel, N2, 1))).toEqual({ ok: true });
  });

  it('FR-1241 two islands has no pick (its market is the world market)', () => {
    const islands = ordered(game(), buy(N1, ResourceType.Coal, 1));
    expect(validateOrder(islands, from(N1, ResourceType.Coal, N2, 1))).toEqual({ ok: false, reason: 'invalid-target' });
  });

  it('FR-1241 the trade phase clears the picks with the orders and never makes them public', () => {
    const s = ordered(trader(), buy(N1, ResourceType.Coal, 2), from(N1, ResourceType.Coal, SUNDMARK, 1));
    const { state } = trade(s);
    expect(marketOf(state).orders).toEqual({});
    expect(marketOf(state).lastOrders?.[N1]).toEqual({ sell: {}, buy: { coal: 2 } });
  });
});

describe('FR-1242 the picks follow the bid', () => {
  it('FR-1242 lowering the bid trims the picks, the highest seller id first; a bid of 0 drops them', () => {
    const s = ordered(trader(), buy(N1, ResourceType.Coal, 3), from(N1, ResourceType.Coal, ARVELIA, 2), from(N1, ResourceType.Coal, SUNDMARK, 1));
    expect(tradeOrdersOf(ordered(s, buy(N1, ResourceType.Coal, 2)), N1).from).toEqual({ coal: { [ARVELIA]: 2 } });
    expect(tradeOrdersOf(ordered(s, buy(N1, ResourceType.Coal, 1)), N1).from).toEqual({ coal: { [ARVELIA]: 1 } });
    const none = ordered(s, buy(N1, ResourceType.Coal, 0));
    expect(tradeOrdersOf(none, N1).from).toBeUndefined();
    expect(marketOf(none).orders[N1]).toBeUndefined();
  });

  it('FR-1242 another commodity\'s picks stay when one bid is lowered', () => {
    const s = ordered(trader(), buy(N1, ResourceType.Coal, 1), buy(N1, ResourceType.Cotton, 2),
      from(N1, ResourceType.Coal, SUNDMARK, 1), from(N1, ResourceType.Cotton, PELLIS, 2));
    expect(tradeOrdersOf(ordered(s, buy(N1, ResourceType.Coal, 0)), N1).from).toEqual({ cotton: { [PELLIS]: 2 } });
  });
});

describe('FR-1243 the trade round fills the picks first', () => {
  it('FR-1243 without a pick a 2-coal bid is filled by Arvelia (minors in id order); with 1 picked from Sundmark, 1 from each', () => {
    const plain = ordered(trader(), buy(N1, ResourceType.Coal, 2));
    expect(bought(trade(plain).events)).toEqual([[ARVELIA, 'coal', 2]]);
    const picked = ordered(plain, from(N1, ResourceType.Coal, SUNDMARK, 1));
    const { events } = trade(picked);
    expect(bought(events)).toEqual([[ARVELIA, 'coal', 1], [SUNDMARK, 'coal', 1]]);
    expect(ofType(events, 'pick-short')).toEqual([]);
  });

  it('FR-1243 2 cotton picked from Pellis come from Pellis, though Arvelia and Sundmark come first in id order', () => {
    const plain = ordered(trader(), buy(N1, ResourceType.Cotton, 2));
    expect(bought(trade(plain).events)).toEqual([[ARVELIA, 'cotton', 1], [SUNDMARK, 'cotton', 1]]);
    expect(bought(trade(ordered(plain, from(N1, ResourceType.Cotton, PELLIS, 2))).events)).toEqual([[PELLIS, 'cotton', 2]]);
  });

  it('FR-1243 the deals still spend our holds in the Board order (J4): the picks change only the seller', () => {
    const plain = ordered(trader(), buy(N1, ResourceType.Coal, 2), buy(N1, ResourceType.Cotton, 2));
    const picked = ordered(plain, from(N1, ResourceType.Cotton, PELLIS, 2), from(N1, ResourceType.Coal, SUNDMARK, 1));
    const last = (s: GameState) => s.nations.find(n => n.id === N1)!.merchantMarine.tradeHistory!.at(-1);
    expect(last(trade(picked).state)).toEqual(last(trade(plain).state));
    expect(last(trade(picked).state)).toEqual({ holds: 4, used: 4 });
  });

  it('FR-1243 a seller still serves the Great Power it prefers first: Valdoria takes Sundmark\'s coal, our pick of it is short', () => {
    // Valdoria (consulates in Arvelia and Sundmark, both prefer it) bids 4 coal: Arvelia's 3 and Sundmark's 1
    const rival = applyBuyCommodity(consulates(trader(), N2, ARVELIA, SUNDMARK), { kind: 'buyCommodity', nationId: N2, commodity: ResourceType.Coal, amount: 4 });
    const s = ordered(withoutConsulate(rival, N1, PELLIS), buy(N1, ResourceType.Coal, 2), from(N1, ResourceType.Coal, SUNDMARK, 1));
    const { events } = trade(s);
    expect(bought(events, N2)).toEqual([[ARVELIA, 'coal', 3], [SUNDMARK, 'coal', 1]]);
    expect(bought(events)).toEqual([]);
    expect(ofType(events, 'pick-short')).toEqual([{ type: 'pick-short', nationId: N1, commodity: 'coal', sellerId: SUNDMARK, picked: 1, amount: 1 }]);
    expect(ofType(events, 'bid-unfilled').filter(e => e.nationId === N1).map(e => e.amount)).toEqual([2]);
  });

  it('FR-1243 a pick from another Great Power\'s offer: Valdoria\'s steel offer serves the pick', () => {
    const offered = applySellCommodity(setWarehouse(continent(), N2, { steel: 3 }), { kind: 'sellCommodity', nationId: N2, commodity: MaterialType.Steel, amount: 2 });
    const withLast: GameState = { ...offered, market: { ...marketOf(offered), lastOrders: { [N2]: { sell: { steel: 2 }, buy: {} } } } };
    const s = ordered(withLast, buy(N1, MaterialType.Steel, 2), from(N1, MaterialType.Steel, N2, 2));
    expect(bought(trade(s).events)).toEqual([[N2, 'steel', 2]]);
  });
});

describe('FR-1244 a seller short of the pick: the rest by the automatic rule, with a note', () => {
  it('FR-1244 Sundmark barred at End Turn: the picked coal comes from Arvelia and the pick-short note says so', () => {
    const s = withoutConsulate(ordered(trader(), buy(N1, ResourceType.Coal, 2), from(N1, ResourceType.Coal, SUNDMARK, 1)), N1, SUNDMARK);
    const { events } = trade(s);
    expect(bought(events)).toEqual([[ARVELIA, 'coal', 2]]);
    expect(ofType(events, 'pick-short')).toEqual([{ type: 'pick-short', nationId: N1, commodity: 'coal', sellerId: SUNDMARK, picked: 1, amount: 1 }]);
    expect(ofType(events, 'bid-unfilled').filter(e => e.nationId === N1)).toEqual([]);
  });

  it('FR-1244 units the seller offered that our holds could not take are not short: they pass on as before', () => {
    // our holds cut to 1 after ordering: Pellis offers us its 2 cotton, 1 is taken and 1 passes on (no-hold)
    const s = ordered(trader(), buy(N1, ResourceType.Cotton, 2), from(N1, ResourceType.Cotton, PELLIS, 2));
    const short = { ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds: 1 } } : n)) };
    const { events } = trade(short);
    expect(bought(events)).toEqual([[PELLIS, 'cotton', 1]]);
    expect(ofType(events, 'offer-missed').filter(e => e.nationId === N1)).toEqual([
      { type: 'offer-missed', nationId: N1, counterpartyId: PELLIS, commodity: 'cotton', amount: 1, reason: 'no-hold' },
    ]);
    expect(ofType(events, 'pick-short')).toEqual([]);
  });
});

describe('FR-1244 a seller that intercepts the buyer: reported once, though the fallback seeks the units again', () => {
  it('FR-1244 Arvelia catches our merchants; the pick of Sundmark is short; the fallback does not report Arvelia a second time', () => {
    const s = withoutConsulate(ordered(trader(), buy(N1, ResourceType.Coal, 2), from(N1, ResourceType.Coal, SUNDMARK, 1)), N1, SUNDMARK);
    const events: GameEvent[] = [];
    const exposure = { approach: { provinceId: 'p', seaId: 'sea' }, blockaderId: N2, ships: 1, chance: 1 } as unknown as Interception;
    settlePartnerTrade(s, s.turn, e => events.push(e), (carrierId, counterpartyId) => (carrierId === N1 && counterpartyId === ARVELIA ? exposure : undefined),
      undefined, { honourPicks: true });
    expect(ofType(events, 'pick-short')).toHaveLength(1);
    expect(ofType(events, 'merchants-intercepted').map(e => [e.nationId, e.counterpartyId, e.side, e.amount])).toEqual([[N1, ARVELIA, 'bought', 1]]);
  });
});

describe('FR-1244 a pick from a seller without our consulate, in a game that trades without one (FR-1263)', () => {
  /** The marked game: Testland holds a consulate in Arvelia only, bids 2 coal and picks 1 of it from Sundmark. */
  const marked = (): GameState => {
    const s = consulates(newGame({ seed: 1, world: 'continent', tradeWithoutConsulate: true }), N1, ARVELIA);
    return ordered(s, buy(N1, ResourceType.Coal, 2), from(N1, ResourceType.Coal, SUNDMARK, 1));
  };

  it('FR-1244 the order is accepted and the pick is served by Sundmark, no consulate there', () => {
    const s = marked();
    expect(s.diplomacy[pairKey(N1, SUNDMARK)].consulates).not.toContain(N1);
    const { events } = trade(s);
    expect(bought(events)).toEqual([[ARVELIA, 'coal', 1], [SUNDMARK, 'coal', 1]]);
    expect(ofType(events, 'pick-short')).toEqual([]);
  });

  it('FR-1244 replayed under "j18" the consulate barrier holds: Sundmark is barred, the pick is short, Arvelia sells both', () => {
    const { events } = trade(marked(), 'j18');
    expect(bought(events)).toEqual([[ARVELIA, 'coal', 2]]);
    expect(ofType(events, 'pick-short')).toEqual([{ type: 'pick-short', nationId: N1, commodity: 'coal', sellerId: SUNDMARK, picked: 1, amount: 1 }]);
  });

  it('FR-1244 without the marker the order itself is refused (barrier as before)', () => {
    const s = ordered(consulates(continent(), N1, ARVELIA), buy(N1, ResourceType.Coal, 2));
    expect(validateOrder(s, from(N1, ResourceType.Coal, SUNDMARK, 1))).toEqual({ ok: false, reason: 'sellers-barred' });
  });
});

describe('FR-1245 rules revision "j18"', () => {
  it('FR-1245 "j18" is in the list ("j21" and "j25" after it) and a province map settles under it or later; two islands stays "m18d"', () => {
    expect(RULES_REVISIONS.at(-1)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1273: "j25" since T2
    expect(RULES_REVISIONS.slice(-5)).toEqual(['j4', 'j18', 'j21', 'j25', 'sqn']); // FR-1266: "j21" after it; FR-1273: "j25" after that
    expect(settlementRevision(continent())).toBe('sqn'); // FR-1665
    expect(settlementRevision(game())).toBe('m18d');
  });

  it('FR-1245 a turn replayed under "j4" ignores the picks: the deals are those without them', () => {
    const plain = ordered(trader(), buy(N1, ResourceType.Cotton, 2));
    const picked = ordered(plain, from(N1, ResourceType.Cotton, PELLIS, 2));
    const old = trade(picked, 'j4');
    expect(old.events).toEqual(trade(plain, 'j4').events);
    expect(ofType(old.events, 'pick-short')).toEqual([]);
    // under "j18" the same orders buy from Pellis
    expect(bought(trade(picked, 'j18').events)).toEqual([[PELLIS, 'cotton', 2]]);
  });

  it('FR-1245 without a pick the round is byte for byte the one "j4" settles', () => {
    const plain = ordered(trader(), buy(N1, ResourceType.Coal, 2), buy(N1, ResourceType.Cotton, 1));
    expect(trade(plain, 'j18')).toEqual(trade(plain, 'j4'));
  });
});
