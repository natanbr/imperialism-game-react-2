// The Offer Sheet's engine side (FR-1520 to FR-1523, FR-1525; rules 06 sections 2 and 7.4, 11 section 1.1): the turn stops at
// each offer that reaches the asked nation's bid, every answer is an `answerOffer` Order, and a turn with its answers
// settles in one pure call, so a replay never asks.
// Continent (seed 1): 4 holds each; Arvelia (minor-1) sells 3 coal, Sundmark (minor-2) 1, Pellis (minor-4) 1.
import { describe, it, expect } from 'vitest';
import { computerOrders, newGame, pairKey, resolveTurn, resolveTurnOrAsk, tryApplyOrder, type GameEvent, type OfferSheet, type Order } from '@/engine';
import { offerAdvice } from '@/engine/market/offerSheet';
import { MAX_RELATION_POINTS } from '@/engine/diplomacy/relations';
import { offerSheetView } from '@/components/market/offerSheetView';
import { marketOf } from '@/engine/market/market';
import type { GameState } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { MaterialType, ResourceType } from '@/types/Resource';
import { N1, N2, setPair, setWarehouse } from './fixtures';

const [ARVELIA, SUNDMARK, PELLIS] = ['minor-1', 'minor-2', 'minor-4'];
const COAL = ResourceType.Coal;
const consulates = (state: GameState, ...minors: string[]): GameState =>
  minors.reduce((s, m) => setPair(s, N1, m, { consulates: [...new Set([...s.diplomacy[pairKey(N1, m)].consulates, N1])].sort() }), state);
const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);
const bid = (commodity: TradeCommodity, amount: number): Order => ({ kind: 'buyCommodity', nationId: N1, commodity, amount });
const pick = (sellerId: string, amount: number): Order => ({ kind: 'buyFrom', nationId: N1, commodity: COAL, sellerId, amount });
const answer = (sheet: OfferSheet, units: number, noMore?: true): Order =>
  ({ kind: 'answerOffer', nationId: N1, commodity: sheet.commodity, sellerId: sheet.sellerId, units, ...(noMore && { noMore }) });

const trader = () => consulates(newGame({ seed: 1, world: 'continent' }), ARVELIA, SUNDMARK, PELLIS);
/** Answers every sheet with `say` (its suggestion by default); the sheets met, the answers and the settled turn. */
function play(state: GameState, say: (sheet: OfferSheet, n: number) => Order = (s) => answer(s, s.suggested), computer: Record<string, Order[]> = {}) {
  const sheets: OfferSheet[] = [];
  const answers: Order[] = [];
  for (;;) {
    const result = resolveTurnOrAsk(ordered(state, ...answers), computer, N1);
    if (result.kind === 'settled') return { sheets, answers, state: result.state, events: result.events };
    sheets.push(result.sheet);
    answers.push(say(result.sheet, sheets.length));
    if (sheets.length > 50) throw new Error('asks for ever');
  }
}
const bought = (events: GameEvent[]) => events.flatMap(e => (e.type === 'goods-bought' && e.nationId === N1 ? [[e.counterpartyId, e.commodity, e.amount]] : []));
const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) => events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe('FR-1521 the turn stops at an offer', () => {
  it('FR-1521 the first sheet: seller, units, price, what the bid takes, cash with the bid\'s money, free holds; the input is untouched', () => {
    const s = ordered(trader(), bid(COAL, 2));
    const before = structuredClone(s);
    const result = resolveTurnOrAsk(s, {}, N1);
    if (result.kind !== 'offer') throw new Error('settled');
    expect(result.sheet).toMatchObject({ nationId: N1, commodity: COAL, sellerId: ARVELIA, units: 3, suggested: 2, most: 3, limit: 'units', holds: 4, bought: 0, raisesRelations: true });
    expect(result.sheet.cash).toBe(trader().nations[0].treasury);
    expect(result.pages.find(p => p.commodity === COAL)?.offers.map(o => o.countryId)).toEqual(expect.arrayContaining([ARVELIA, SUNDMARK]));
    expect(s).toEqual(before);
  });

  it('FR-1521 no bid, no sheet; and nobody is asked by resolveTurn', () => {
    expect(resolveTurnOrAsk(trader(), {}, N1).kind).toBe('settled');
    expect(bought(resolveTurn(ordered(trader(), bid(COAL, 2)), {}).events)).toEqual([[ARVELIA, COAL, 2]]);
  });

  it('FR-1521 cash and holds follow each answer', () => {
    const { sheets } = play(ordered(trader(), bid(COAL, 4)), (s) => answer(s, Math.min(1, s.most)));
    expect(sheets.map(s => [s.sellerId, s.holds, s.bought])).toEqual([[ARVELIA, 4, 0], [SUNDMARK, 3, 1], [PELLIS, 2, 2]]);
    expect(sheets[1].cash).toBe(sheets[0].cash - sheets[0].unitPrice);
  });

  it('FR-1521 no sheet for an offer we have no hold for', () => {
    const s = ordered(trader(), bid(COAL, 4));
    const { sheets, events } = play(s, (sheet) => answer(sheet, sheet.most));
    // 3 of Arvelia and 1 of Sundmark fill the 4 holds
    expect(sheets.map(x => x.sellerId)).toEqual([ARVELIA, SUNDMARK]);
    expect(bought(events)).toEqual([[ARVELIA, COAL, 3], [SUNDMARK, COAL, 1]]);
  });
});

describe('FR-1522 answers', () => {
  it('FR-1522 every sheet answered as suggested gives the turn the bids alone give', () => {
    for (const orders of [[bid(COAL, 2)], [bid(COAL, 4)], [bid(COAL, 2), bid(ResourceType.Cotton, 2)], [bid(COAL, 4), pick(SUNDMARK, 1), pick(PELLIS, 1)], [bid(COAL, 4), pick(ARVELIA, 1)]] as Order[][]) {
      const s = ordered(trader(), ...orders);
      const computer = computerOrders(s);
      const plain = resolveTurn(s, computer);
      const asked = play(s, undefined, computer);
      expect(asked.sheets.length).toBeGreaterThan(0);
      expect(asked.state).toEqual(plain.state);
      expect(asked.events).toEqual(plain.events);
    }
  });

  it('FR-1522 a replay: the same orders and answers through resolveTurn give the same turn', () => {
    const s = ordered(trader(), bid(COAL, 3), bid(ResourceType.Cotton, 1));
    const computer = computerOrders(s);
    const live = play(s, (sheet, n) => answer(sheet, n % 2 ? 1 : 0), computer);
    const replay = resolveTurn(ordered(s, ...live.answers), computer);
    expect(replay.state).toEqual(live.state);
    expect(replay.events).toEqual(live.events);
    expect(marketOf(live.state).offerAnswers).toBeUndefined();
  });

  it('FR-1522 more than the bid is paid from the treasury', () => {
    const s = ordered(trader(), bid(COAL, 1));
    const { sheets, events, state } = play(s, (sheet) => answer(sheet, 3));
    expect(sheets).toHaveLength(1);
    expect(bought(events)).toEqual([[ARVELIA, COAL, 3]]);
    const plain = resolveTurn(s, {}).state;
    expect(plain.nations[0].treasury - state.nations[0].treasury).toBe(2 * sheets[0].unitPrice);
  });

  it('FR-1522 picks fill in the sheets: only the chosen seller asks', () => {
    const { sheets } = play(ordered(trader(), bid(COAL, 1), pick(SUNDMARK, 1)));
    expect(sheets.map(s => [s.sellerId, s.suggested])).toEqual([[SUNDMARK, 1]]);
  });

  it('FR-1522 another Great Power\'s offer of this turn comes as a sheet too', () => {
    const s = setPair(newGame({ seed: 1, world: 'continent' }), N1, N2, { consulates: [N1, N2], embassies: [N1, N2] });
    // placed in the market directly: the orders themselves need a trade of last turn (FR-540)
    const orders = { [N1]: { sell: {}, buy: { [MaterialType.Steel]: 2 } }, [N2]: { sell: { [MaterialType.Steel]: 2 }, buy: {} } };
    const withBid = { ...s, market: { ...marketOf(s), orders } };
    const { sheets, events } = play(withBid);
    expect(sheets.map(x => [x.sellerId, x.units, x.favouriteId])).toEqual([[N2, 2, undefined]]);
    expect(bought(events)).toEqual([[N2, MaterialType.Steel, 2]]);
  });
});

describe('FR-1523 rejecting', () => {
  it('FR-1523 a rejected offer passes on, the next seller asks, and the money comes back', () => {
    const s = ordered(trader(), bid(COAL, 2));
    const { sheets, events, state } = play(s, (sheet) => answer(sheet, 0));
    expect(sheets.map(x => x.sellerId)).toEqual([ARVELIA, SUNDMARK, PELLIS]);
    expect(bought(events)).toEqual([]);
    expect(ofType(events, 'offer-missed').filter(e => e.nationId === N1).map(e => [e.counterpartyId, e.amount, e.reason])).toEqual([[ARVELIA, 2, 'declined'], [SUNDMARK, 1, 'declined'], [PELLIS, 1, 'declined']]);
    expect(ofType(events, 'bid-unfilled').filter(e => e.nationId === N1)).toEqual([]);
    expect(state.nations[0].treasury).toBe(resolveTurn(trader(), {}).state.nations[0].treasury);
  });

  it('FR-1523 "No more offers of Coal" ends coal for the turn; cotton still asks; with units it still buys them', () => {
    const s = ordered(trader(), bid(COAL, 3), bid(ResourceType.Cotton, 1));
    const { sheets, events } = play(s, (sheet) => (sheet.commodity === COAL ? answer(sheet, 1, true) : answer(sheet, sheet.suggested)));
    expect(sheets.filter(x => x.commodity === COAL)).toHaveLength(1);
    expect(sheets.filter(x => x.commodity === ResourceType.Cotton).length).toBeGreaterThan(0);
    expect(bought(events).filter(([, commodity]) => commodity === COAL)).toEqual([[ARVELIA, COAL, 1]]);
    expect(ofType(events, 'bid-unfilled').filter(e => e.nationId === N1 && e.commodity === COAL)).toEqual([]);
  });

  it('FR-1523 a rejected pick is not called short, and that seller does not ask twice', () => {
    const s = ordered(trader(), bid(COAL, 3), pick(ARVELIA, 1), pick(SUNDMARK, 1), pick(PELLIS, 1));
    const { sheets, events } = play(s, (sheet) => answer(sheet, 0));
    expect(sheets.map(x => x.sellerId)).toEqual([ARVELIA, SUNDMARK, PELLIS]);
    expect(ofType(events, 'pick-short')).toEqual([]);
  });
});

describe('FR-1522 FR-1523 what the turn says of holds, money and picks', () => {
  it('FR-1523 a seller picked for a bid that an earlier sheet filled is not called short', () => {
    const { events, sheets } = play(ordered(trader(), bid(COAL, 2), pick(ARVELIA, 1), pick(SUNDMARK, 1)), (s) => answer(s, 2));
    expect(sheets.map(s => s.sellerId)).toEqual([ARVELIA]);
    expect(ofType(events, 'pick-short')).toEqual([]);
  });
  it('FR-1521 FR-1523 a sheet our holds limit; what they kept from a rejected offer is "no-hold", not unfilled', () => {
    const s = ordered(trader(), bid(COAL, 3));
    const twoHolds = { ...s, nations: s.nations.map(n => n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds: 2 } } : n) };
    const { events, sheets } = play(twoHolds, (sheet) => answer(sheet, 0));
    expect(sheets[0]).toMatchObject({ sellerId: ARVELIA, units: 3, suggested: 2, most: 2, limit: 'holds' });
    expect(ofType(events, 'offer-missed').filter(e => e.nationId === N1 && e.counterpartyId === ARVELIA).map(e => [e.reason, e.amount])).toEqual([['declined', 2], ['no-hold', 1]]);
    expect(ofType(events, 'bid-unfilled').filter(e => e.nationId === N1)).toEqual([]);
  });
  it('FR-1521 a sheet our money limits: the bid\'s own $100 and what is left', () => {
    const s = ordered(trader(), bid(COAL, 1));
    const price = play(s).sheets[0].unitPrice;
    const { sheets } = play({ ...s, nations: s.nations.map(n => n.id === N1 ? { ...n, treasury: price } : n) });
    expect(sheets[0]).toMatchObject({ units: 3, suggested: 1, most: 2, limit: 'cash', cash: 100 + price });
  });
});

describe('FR-1520 the answerOffer Order', () => {
  it('FR-1520 needs a bid, another country and a whole number of units', () => {
    const s = ordered(trader(), bid(COAL, 1));
    const say = (o: object) => tryApplyOrder(s, { kind: 'answerOffer', nationId: N1, commodity: COAL, sellerId: ARVELIA, units: 1, ...o } as Order).result;
    expect(say({})).toEqual({ ok: true });
    expect(say({ units: 0 })).toEqual({ ok: true });
    expect(say({ commodity: ResourceType.Timber })).toEqual({ ok: false, reason: 'invalid-target' });
    expect(say({ sellerId: N1 })).toEqual({ ok: false, reason: 'invalid-target' });
    expect(say({ sellerId: 'nobody' })).toEqual({ ok: false, reason: 'invalid-target' });
    expect(say({ units: 1.5 })).toEqual({ ok: false, reason: 'invalid-amount' });
    expect(say({ units: -1 })).toEqual({ ok: false, reason: 'invalid-amount' });
    const world = newGame({ seed: 1 });
    expect(tryApplyOrder(world, { kind: 'answerOffer', nationId: N1, commodity: COAL, sellerId: ARVELIA, units: 1 }).result).toEqual({ ok: false, reason: 'invalid-target' });
  });
});

describe('FR-1525 the minister\'s advice', () => {
  const sheet = (over: Partial<OfferSheet> = {}): OfferSheet => ({ nationId: N1, commodity: COAL, sellerId: ARVELIA, units: 3, unitPrice: 100, suggested: 1, most: 3, limit: 'units', cash: 0, holds: 4, bought: 0, raisesRelations: true, ...over });
  it('FR-1525 no need and a deal that raises relations is recommended; one that does not is not', () => {
    const s = setWarehouse(trader(), N1, { [COAL]: 50 });
    expect(offerAdvice(s, sheet(), {}).verdict).toBe('good-will');
    expect(offerAdvice(s, sheet({ raisesRelations: false }), {})).toMatchObject({ verdict: 'not-recommended', warehouse: 50, transport: 0 });
  });
  it('FR-1525 the money limit names our other bids only when they hold money', () => {
    const limitText = (cash: number) => offerSheetView(sheet({ most: 2, limit: 'cash', cash }), { verdict: 'needed', need: 0, warehouse: 0, transport: 0, bought: 0 }, id => id, true).limitText;
    expect(limitText(250)).toBe('Our money buys 2');
    expect(limitText(350)).toBe('Our money buys 2; the rest is kept for our other bids');
  });
  it('FR-1525 a first deal raises relations, but not at their top', () => {
    const s = ordered(trader(), bid(COAL, 1));
    expect(play(s).sheets[0].raisesRelations).toBe(true);
    expect(play(setPair(s, N1, ARVELIA, { points: MAX_RELATION_POINTS })).sheets[0].raisesRelations).toBe(false);
  });
});
