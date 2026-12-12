// @vitest-environment jsdom
// J18 (FR-1115, FR-1244, FR-1246): the Trade Book's current page gives each minor seller of a commodity we bid for a "Buy
// from" stepper sending `buyFrom`, its "+" disabled with the refusal in words, and a line saying how much of the bid is
// chosen; a seller short of its pick reads in the news and the Deal Book. Continent (seed 1): Arvelia offers 3 coal,
// Sundmark 1, Pellis 1; Testland has 4 holds.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MarketModal } from '@/components/MarketModal';
import { useGameStore } from '@/store/rootStore';
import { dealBook, newGame, pairKey, tradeOrdersOf, type GameEvent, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { dealBookView } from '@/components/market/dealBookView';
import { eventText } from '@/components/gameText';
import { ordersGiven } from '@/components/city/orderStatus';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const PELLIS = 'minor-4';
const names: Record<string, string> = { [ARVELIA]: 'Arvelia', [SUNDMARK]: 'Sundmark', [PELLIS]: 'Pellis', [N1]: 'Testland' };
const nameOf = (id: string) => names[id] ?? id;

const withConsulates = (s: GameState, ...minors: string[]): GameState =>
  minors.reduce((g, m) => setPair(g, N1, m, { consulates: [...g.diplomacy[pairKey(N1, m)].consulates, N1].sort() }), s);
const start = () => withConsulates(newGame({ seed: 1, world: 'continent' }), ARVELIA, SUNDMARK);

let submitted: Order[] = [];
function openBook(state: GameState) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isMarketOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
  render(<MarketModal />);
}
const order = (o: Order) => {
  let result: unknown;
  act(() => {
    result = useGameStore.getState().submitOrder(o);
  });
  expect(result).toEqual({ ok: true });
};
const dialog = () => screen.getByRole('dialog', { name: 'Board of Trade — Testland' });
const openTab = (name: string) => fireEvent.click(within(dialog()).getByRole('tab', { name }));
const current = () => within(within(dialog()).getByRole('tabpanel')).getByRole('region', { name: 'Current turn 1' });
const more = (seller: string) => within(current()).getByRole('button', { name: `Buy one more Coal from ${seller}` }) as HTMLButtonElement;
const now = () => useGameStore.getState().game;

describe('FR-1246 "Buy from" on the Trade Book', () => {
  it('FR-1246 a stepper per minor seller sends buyFrom; the line says how much of the bid is chosen', () => {
    openBook(start());
    order({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 2 });
    openTab('Trade Book');
    expect(within(current()).getByTestId('pick-line').textContent).toBe('No seller chosen: the sellers serve the bid in their order.');
    expect(within(current()).getByTestId(`pick-${SUNDMARK}`).textContent).toBe('0');

    fireEvent.click(more('Sundmark'));
    expect(submitted.at(-1)).toEqual({ kind: 'buyFrom', nationId: N1, commodity: ResourceType.Coal, sellerId: SUNDMARK, amount: 1 });
    expect(tradeOrdersOf(now(), N1).from).toEqual({ coal: { [SUNDMARK]: 1 } });
    expect(within(current()).getByTestId(`pick-${SUNDMARK}`).textContent).toBe('1');
    expect(within(current()).getByTestId('pick-line').textContent).toBe('Chosen: 1 of 2 units; the rest from the sellers in their order.');

    // Sundmark offers 1: its "+" says so
    expect(more('Sundmark').disabled).toBe(true);
    expect(more('Sundmark').title).toBe('Sundmark offers 1');

    fireEvent.click(more('Arvelia'));
    expect(within(current()).getByTestId('pick-line').textContent).toBe('Chosen: 2 of 2 units.');
    expect(more('Arvelia').title).toBe('All 2 units are chosen');

    fireEvent.click(within(current()).getByRole('button', { name: 'Buy one less Coal from Sundmark' }));
    expect(submitted.at(-1)).toEqual({ kind: 'buyFrom', nationId: N1, commodity: ResourceType.Coal, sellerId: SUNDMARK, amount: 0 });
    expect(tradeOrdersOf(now(), N1).from).toEqual({ coal: { [ARVELIA]: 1 } });
  });

  it('FR-1246 a seller we may not trade with has its "+" disabled with the barrier', () => {
    openBook(start());
    order({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 2 });
    openTab('Trade Book');
    expect(more('Pellis').disabled).toBe(true);
    expect(more('Pellis').title).toBe('No trade with Pellis: no consulate');
  });

  it('FR-1246 a pick counts as a trade order for the City HUD\'s order status (FR-1219)', () => {
    expect(ordersGiven([{ kind: 'buyFrom', nationId: N1, commodity: ResourceType.Coal, sellerId: SUNDMARK, amount: 1 }], N1).trade).toBe(true);
  });
});

describe('FR-1244 a seller short of the pick, in words', () => {
  const short: GameEvent = { type: 'pick-short', nationId: N1, commodity: ResourceType.Coal, sellerId: SUNDMARK, picked: 2, amount: 1 };

  it('FR-1244 the news line', () => {
    expect(eventText(short, nameOf)).toBe('Sundmark had 1 of the 2 Coal we chose; 1 sought from the other sellers.');
  });

  it('FR-1244 the Deal Book\'s Not traded line, after the other entries', () => {
    const unfilled: GameEvent = { type: 'bid-unfilled', nationId: N1, commodity: ResourceType.Coal, amount: 1 };
    const view = dealBookView(dealBook([short, unfilled], N1), nameOf);
    expect(view.notTraded).toEqual(['Nobody sold us 1 Coal (money back)', 'Sundmark had 1 of the 2 Coal we chose (1 sought from the other sellers)']);
    expect(view.empty).toBe(false);
  });
});
