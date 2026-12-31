// FR-1229, FR-1230 (J4, OC-05; rules 06 sections 2 and 3): the Board of Trade, the City HUD, the Market book, the news and
// the Deal Book say how the holds work under rules "j4": the bids together take at most the holds, each offer may use them
// all, and at End Turn the deals that happen spend them in the Board's order; a sale they stopped says "no free hold".
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { technologyTurn } from '@/engine/technology';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { boardView, HOLDS_SHARED_TITLE, HOLDS_SPENT_FUEL_NOTE, HOLDS_SPENT_TITLE, MORE_REFUSAL_TEXT } from '@/components/market/boardView';
import { holdsItem } from '@/components/city/holdsItem';
import { eventText } from '@/components/gameText';
import { dealLineText } from '@/components/market/dealBookView';
import type { GameState } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { game, N1, setPair, setWarehouse } from '../engine/fixtures';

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
/** Testland (4 holds, 1 Indiaman) with a consulate in Arvelia, 5 clothing and 4 furniture. */
const trader = () =>
  setWarehouse(setPair(continent(), N1, ARVELIA, { consulates: [N1] }), N1, { clothing: 5, furniture: 4 });
const nationOf = (s: GameState) => s.nations.find(n => n.id === N1)!;
const row = (s: GameState, commodity: TradeCommodity) => boardView(s, nationOf(s)).rows.find(r => r.commodity === commodity)!;

describe('FR-1230 the Board of Trade counts the bids against the holds and says how the deals spend them', () => {
  it('FR-1230 "Holds for buying 1 of 4" (FR-1673) with 8 units offered; the tooltip gives the rule', () => {
    const s = ordered(trader(), sell(GoodsType.Clothing, 4), sell(GoodsType.Furniture, 4), buy(ResourceType.Coal, 1));
    const view = boardView(s, nationOf(s));
    expect([view.holdsLabel, view.holdsText]).toEqual(['Holds for buying', '1 of 4']);
    expect(view.holdsTitle).toBe(`Our merchant ships: 1 Indiaman. ${HOLDS_SPENT_TITLE}`);
    expect(HOLDS_SPENT_TITLE).toMatch(/Board's order, top row first; a deal that finds no hold left fails/);
    expect(view.bidHoldsFree).toBe(3);
  });

  it('FR-1259 in the oil era the Fuel row stands after Steel but settles after Horses: the tooltip says so; before it, no note', () => {
    const before = trader();
    expect(boardView(before, nationOf(before)).rows.some(r => r.commodity === MaterialType.Fuel)).toBe(false);
    expect(boardView(before, nationOf(before)).holdsTitle).toMatch(/deals that happen spend the holds(?!.*Fuel)/);
    const era: GameState = { ...before, turn: technologyTurn(before, 'oilDrilling') };
    const view = boardView(era, nationOf(era));
    const commodities = view.rows.map(r => r.commodity);
    expect(commodities.indexOf(MaterialType.Fuel)).toBe(commodities.indexOf(MaterialType.Steel) + 1);
    expect(view.holdsTitle.endsWith(HOLDS_SPENT_TITLE + HOLDS_SPENT_FUEL_NOTE)).toBe(true);
    expect(view.holdsTitle).toMatch(/Fuel settles after Horses/);
  });

  it('FR-1230 an offer at the holds: its "+" says no sale can be larger than the holds; the other rows may still offer', () => {
    const s = ordered(trader(), sell(GoodsType.Clothing, 4));
    expect(row(s, GoodsType.Clothing).offerMoreRefusal).toBe(MORE_REFUSAL_TEXT.offerHolds);
    expect(MORE_REFUSAL_TEXT.offerHolds).toBe('No sale can be larger than the holds');
    expect(row(s, GoodsType.Furniture).offerMoreRefusal).toBeUndefined();
  });

  it('FR-1230 bids that take every hold: a bid "+" says "No free hold this turn"', () => {
    const s = ordered(trader(), sell(GoodsType.Clothing, 4), buy(ResourceType.Coal, 3), buy(ResourceType.Timber, 1));
    expect(row(s, ResourceType.Coal).bidMoreRefusal).toBe(MORE_REFUSAL_TEXT.holds);
  });

  it('FR-1230 two islands keeps FR-573\'s "Holds: N of M used" and its tooltip', () => {
    const s = game();
    const view = boardView(s, nationOf(s));
    expect([view.holdsLabel, view.holdsText]).toEqual(['Holds used', expect.stringMatching(/^0 of \d+$/)]);
    expect(view.holdsTitle.endsWith(HOLDS_SHARED_TITLE)).toBe(true);
  });
});

describe('FR-1230 the City HUD\'s holds item counts what the bids leave', () => {
  it('FR-1230 offers 8, bid 1: "3/4" and its sentence', () => {
    const s = ordered(trader(), sell(GoodsType.Clothing, 4), sell(GoodsType.Furniture, 4), buy(ResourceType.Coal, 1));
    expect(holdsItem(s, N1)).toEqual({
      holds: 4,
      free: 3,
      sentence: "Holds 4 (3 left for buying): each sale may use them all; at End Turn the deals that happen spend them in the Board's order",
    });
  });

  it('FR-1210 two islands keeps "sales and purchases together"', () => {
    expect(holdsItem(game(), N1).sentence).toMatch(/sales and purchases together$/);
  });
});

describe('FR-1229 a sale the holds stopped, in the news and the Deal Book', () => {
  const unsold = { type: 'offer-unsold', nationId: N1, commodity: GoodsType.Furniture, amount: 4, cause: { kind: 'no-hold' } } as const;

  it('FR-1229 news: "4 Furniture not sold: no free hold; back in the warehouse."', () => {
    expect(eventText(unsold)).toBe('4 Furniture not sold: no free hold; back in the warehouse.');
    expect(eventText({ ...unsold, cause: { kind: 'nobody' } })).toBe('4 Furniture not sold; back in the warehouse.');
  });

  it('FR-1229 Deal Book: "4 Furniture not sold (no free hold), back in the warehouse"', () => {
    expect(dealLineText({ kind: 'unsold', commodity: GoodsType.Furniture, amount: 4, cause: { kind: 'no-hold' } }, id => id))
      .toBe('4 Furniture not sold (no free hold), back in the warehouse');
  });
});

