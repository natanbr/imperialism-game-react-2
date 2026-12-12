// @vitest-environment jsdom
// J15 (FR-1113, OC-22; card Q-28 "Between turns and a Trade tab"; rules 11 section 1.2): the Market book of the round
// just settled opens after End Turn when we traded (FR-1183), one commodity a page with click and keyboard paging
// (FR-1184), and the Board of Trade's "Market" tab shows the latest round (FR-1185).
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MarketRoundModal } from '@/components/MarketRoundModal';
import { MarketModal } from '@/components/MarketModal';
import { useGameStore } from '@/store/rootStore';
import { isDialogOpen } from '@/store/controls/overlaySlice';
import { newGame, pairKey, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import type { BattleReport } from '@/types/Battle';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { councilVote, type GameEvent } from '@/engine';
import { marketRound, marketRoundHolds } from '@/engine/market/marketRound';
import type { RewardEvent } from '@/store/controls/rewardQueue';
import { setPair, setWarehouse } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const ARVELIA = 'minor-1';

const withConsulate = (s: GameState, minorId: string): GameState =>
  setPair(s, N1, minorId, { consulates: [...s.diplomacy[pairKey(N1, minorId)].consulates, N1].sort() });
/** Continent seed 1, Testland with a consulate in Arvelia and 2 clothing in store. */
const start = (): GameState => setWarehouse(withConsulate(newGame({ seed: 1, world: 'continent' }), ARVELIA), N1, { [GoodsType.Clothing]: 2 });
const store = () => useGameStore.getState();
const submit = (order: Order) => expect(store().submitOrder(order)).toEqual({ ok: true });

/** A new session on `game`, the given orders submitted, then End Turn. */
function endTurnWith(game: GameState, ...orders: Order[]) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  for (const order of orders) submit(order);
  act(() => store().advanceTurn());
}
const bidTimber: Order = { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Timber, amount: 2 };
const offerClothing: Order = { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 1 };

const dialog = () => screen.getByRole('dialog', { name: 'Market — Testland' });
const commodity = () => text(within(dialog()).getByTestId('market-commodity'));
const offers = () => within(dialog()).getByTestId('market-offers').querySelectorAll(':scope > li');
const lines = (testId: string) => [...within(dialog()).getByTestId(testId).querySelectorAll(':scope > li')].map(li => text(li.querySelector('span')!));

describe('FR-1183 the Market book opens between turns', () => {
  it('FR-1183 End Turn with a bid opens it on the first commodity we traded in, Accept Offer waiting for it', () => {
    endTurnWith(start(), bidTimber);
    expect(store().isMarketRoundOpen).toBe(true);
    expect(isDialogOpen(store())).toBe(true);
    render(<MarketRoundModal />);
    expect(commodity()).toBe('Timber');
    expect(text(within(dialog()).getByTestId('market-date'))).toBe('Turn 1, Spring 1815');
    expect(lines('market-offers')).toEqual(['Arvelia: 4 units', 'Sundmark: 1 unit', 'Lorran: 2 units', 'Pellis: 1 unit']);
    // Arvelia's flags: the bidders it may sell to, in its order; we have its consulate
    const arvelia = within(offers()[0] as HTMLElement).getByRole('list', { name: 'Arvelia: 4 units: preferred bidders' });
    expect(within(arvelia).getAllByRole('img').map(img => img.getAttribute('aria-label'))).toContain('Testland');
    expect(lines('market-bids')[0]).toBe('Testland (us): 2 units');
  });

  it('FR-1183 a turn with no order of ours opens nothing', () => {
    endTurnWith(start());
    expect(store().isMarketRoundOpen).toBe(false);
    const { container } = render(<MarketRoundModal />);
    expect(container.innerHTML).toBe('');
  });

  it('FR-1183 it waits for the Battle, Council and reward screens', () => {
    endTurnWith(start(), offerClothing);
    act(() => useGameStore.setState({ battleQueue: [{} as BattleReport] }));
    render(<MarketRoundModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.setState({ battleQueue: [] }));
    expect(commodity()).toBe('Clothing');
    expect(lines('market-offers')).toEqual(['Testland (us): 1 unit']);
  });

  it('FR-1183 our standing unsold offer of last turn (FR-748) is no order of this turn: with no order of ours nothing opens', () => {
    // Testland itself holds 1 steel, 2 offered last turn and unsold, still for sale; this turn it orders nothing
    const s0 = setWarehouse(start(), N1, { [MaterialType.Steel]: 1 });
    const s = { ...s0, market: { ...s0.market!, unsoldOffers: { [N1]: { [MaterialType.Steel]: 2 } } } };
    endTurnWith(s);
    const steel = marketRound(store().eventLog[0].events)!.find(p => p.commodity === MaterialType.Steel)!;
    expect(steel.offers).toEqual([{ countryId: N1, units: 1, standing: true }]);
    expect(store().isMarketRoundOpen).toBe(false);
    const { container } = render(<MarketRoundModal />);
    expect(container.innerHTML).toBe('');
  });

  it('FR-1183 it waits for the Council screen and for a reward card too', () => {
    endTurnWith(start(), offerClothing);
    const vote = councilVote(store().game)!;
    const council: GameEvent = { type: 'council-met', turn: 10, year: 1817, ...vote };
    const reward: RewardEvent = { type: 'developer-arrived', nationId: N1, workerId: 'developer-nation-1-6', tileId: '3-3', minorId: 'minor-2' };
    act(() => useGameStore.setState({ councilShown: council as never, rewardQueue: [reward] }));
    render(<MarketRoundModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.setState({ councilShown: null }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.setState({ rewardQueue: [] }));
    expect(commodity()).toBe('Clothing');
  });

  it('FR-1183 it never opens over the Game over screen: the turn that ends the game leaves it closed', () => {
    endTurnWith({ ...start(), turnLimit: 1 }, bidTimber);
    expect(store().game.gameOver).toBeDefined();
    expect(store().isMarketRoundOpen).toBe(false);
    const { container } = render(<MarketRoundModal />);
    expect(container.innerHTML).toBe('');
  });

  it('FR-1183 its "Deal Book" button goes on to the Deal Book; × and Escape close it; a new game starts with it closed', () => {
    endTurnWith(start(), bidTimber);
    render(<MarketRoundModal />);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Deal Book' }));
    expect(store().isMarketRoundOpen).toBe(false);
    expect(store().isDealBookOpen).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => useGameStore.setState({ isMarketRoundOpen: true, isDealBookOpen: false }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close Market' }));
    expect(store().isMarketRoundOpen).toBe(false);

    act(() => useGameStore.setState({ isMarketRoundOpen: true }));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(store().isMarketRoundOpen).toBe(false);

    act(() => useGameStore.setState({ isMarketRoundOpen: true }));
    act(() => store().startNewGame({ seed: 3, world: 'continent' }));
    expect(store().isMarketRoundOpen).toBe(false);
  });
});

describe('FR-1184 one commodity a page, paged by click and keyboard', () => {
  const open = () => {
    endTurnWith(start(), bidTimber);
    render(<MarketRoundModal />);
  };
  const button = (name: string) => within(dialog()).getByRole('button', { name }) as HTMLButtonElement;
  const tabs = () => within(within(dialog()).getByRole('tablist', { name: 'Commodities' })).getAllByRole('tab');
  const book = () => within(dialog()).getByTestId('market-book');

  it('FR-1184 Previous and Next, disabled at the ends, with the page count', () => {
    open();
    const names = tabs().map(t => t.getAttribute('aria-label'));
    const at = names.indexOf('Timber');
    fireEvent.click(button('Next commodity'));
    expect(commodity()).toBe(names[at + 1]);
    expect(text(within(dialog()).getByTestId('market-page-count'))).toBe(`Page ${at + 2} of ${names.length}`);
    fireEvent.click(tabs()[0]);
    expect(commodity()).toBe(names[0]);
    expect(button('Previous commodity').disabled).toBe(true);
    fireEvent.click(tabs()[names.length - 1]);
    expect(button('Next commodity').disabled).toBe(true);
  });

  it('FR-1184 the spine is a tab list: the open page\'s tab selected, Up and Down move it and the focus, Home and End', () => {
    open();
    const names = tabs().map(t => t.getAttribute('aria-label'));
    const selected = () => tabs().find(t => t.getAttribute('aria-selected') === 'true')!;
    expect(selected().getAttribute('aria-label')).toBe('Timber');
    expect(tabs().filter(t => t.tabIndex === 0)).toHaveLength(1);
    fireEvent.keyDown(selected(), { key: 'ArrowUp' });
    expect(commodity()).toBe(names[names.indexOf('Timber') - 1]);
    expect(document.activeElement).toBe(selected());
    fireEvent.keyDown(selected(), { key: 'Home' });
    expect(commodity()).toBe(names[0]);
    fireEvent.keyDown(selected(), { key: 'End' });
    expect(commodity()).toBe(names.at(-1));
    expect(within(dialog()).getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(selected().id);
  });

  it('FR-1184 the focus opens on the selected commodity\'s tab, so Right pages at once, before any click or Tab', () => {
    open();
    const names = tabs().map(t => t.getAttribute('aria-label'));
    const at = names.indexOf('Timber');
    expect(document.activeElement).toBe(tabs()[at]);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(commodity()).toBe(names[at + 1]);
    expect(document.activeElement).toBe(tabs()[at + 1]);
  });

  it('FR-1184 Left / Right and Page Up / Page Down on the book turn the pages', () => {
    open();
    const names = tabs().map(t => t.getAttribute('aria-label'));
    const at = names.indexOf('Timber');
    fireEvent.keyDown(book(), { key: 'ArrowRight' });
    expect(commodity()).toBe(names[at + 1]);
    fireEvent.keyDown(book(), { key: 'PageUp' });
    fireEvent.keyDown(book(), { key: 'ArrowLeft' });
    expect(commodity()).toBe(names[at - 1]);
    fireEvent.keyDown(book(), { key: 'PageDown' });
    expect(commodity()).toBe('Timber');
  });
});

describe('FR-1185 a Market tab on the Board of Trade', () => {
  const openBoard = () => {
    act(() => useGameStore.setState({ isMarketOpen: true }));
    return render(<MarketModal />);
  };
  const board = () => screen.getByRole('dialog', { name: 'Board of Trade — Testland' });

  it('FR-1185 after Trade Book; it shows the latest round on the first commodity we traded in', async () => {
    endTurnWith(start(), bidTimber);
    act(() => store().closeMarketRound());
    openBoard();
    const names = (await within(board()).findAllByRole('tab')).map(t => text(t));
    expect(names).toEqual(['Board', 'Trade policies', 'Trade Book', 'Market']);
    fireEvent.click(within(board()).getByRole('tab', { name: 'Market' }));
    const panel = within(board()).getByTestId('board-tab-market');
    expect(text(within(panel).getByTestId('market-commodity'))).toBe('Timber');
    expect(text(within(panel).getByTestId('market-date'))).toBe('Turn 1, Spring 1815');
  });

  it('FR-1185 no round in the log: "No market round recorded yet."', async () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: start(), activeNationId: N1 });
    openBoard();
    fireEvent.click(await within(board()).findByRole('tab', { name: 'Market' }));
    expect(text(within(board()).getByTestId('market-book-empty'))).toBe('No market round recorded yet.');
  });

  it('FR-1185 the turn log keeps the latest round only', () => {
    endTurnWith(start(), bidTimber);
    act(() => store().advanceTurn());
    const rounds = store().eventLog.map(report => report.events.filter(e => e.type === 'trade-round').length);
    expect(rounds).toEqual([0, 1]);
  });
});

describe('FR-1255 the Market book shows each Great Power\'s holds (OC-22, "Remaining Merchant Marine")', () => {
  const holdsLines = () => [...within(dialog()).getByRole('list', { name: 'Remaining Merchant Marine' }).querySelectorAll(':scope > li')].map(li => text(li));

  it('FR-1255 one line per Great Power with its flag, ours "(us)": the holds the deals left of those it had', () => {
    endTurnWith(start(), bidTimber);
    render(<MarketRoundModal />);
    const holds = marketRoundHolds(store().eventLog[0].events)!;
    const ours = holds.find(h => h.nationId === N1)!;
    expect(ours.left).toBe(ours.holds - 2);
    const shown = holdsLines();
    expect(shown).toHaveLength(holds.length);
    expect(shown[0]).toBe(`Testland (us): ${ours.left} of ${ours.holds} holds left`);
    expect(within(dialog()).getByRole('heading', { name: 'Remaining Merchant Marine' })).toBeTruthy();
    // the same list on every page: the round's, not the commodity's
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Next commodity' }));
    expect(holdsLines()).toEqual(shown);
  });

  it('FR-1255 a round recorded before J20 (no holds in the event) shows no such list', () => {
    endTurnWith(start(), bidTimber);
    const [report] = store().eventLog;
    const events = report.events.map(e => (e.type === 'trade-round' ? { type: e.type, pages: e.pages } : e));
    act(() => useGameStore.setState({ eventLog: [{ ...report, events }] }));
    render(<MarketRoundModal />);
    expect(commodity()).toBe('Timber');
    expect(within(dialog()).queryByRole('list', { name: 'Remaining Merchant Marine' })).toBeNull();
  });
});
