// @vitest-environment jsdom
// The Offer Sheet between turns (FR-1524 to FR-1526; rules 11 section 1.1): End Turn stops at each offer that reaches our
// bid, the sheet takes the answer, the last one settles the turn and opens the Deal Book.
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { DealBookModal } from '@/components/DealBookModal';
import { OfferSheetModal } from '@/components/OfferSheetModal';
import { SHEET_LOCK_MS } from '@/store/gameSlice';
import { createGameStore, useGameStore } from '@/store/rootStore';
import { standingOrders } from '@/store/controls/standingTrades';
import { isDialogOpen } from '@/store/controls/overlaySlice';
import { readSave, writeSave, saveOf } from '@/store/persistence';
import { replaySession } from '@/store/sessionReplay';
import { newGame, pairKey, type CouncilMetEvent, type Order } from '@/engine';
import type { BattleReport } from '@/types/Battle';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

// Each sheet takes answers after SHEET_LOCK_MS: a test's clock stands still unless `later` moves it
let clock = 0;
const later = (ms = SHEET_LOCK_MS) => { clock += ms; };
beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => clock); });
afterEach(() => { vi.restoreAllMocks(); });

const N1 = 'nation-1';
const withConsulate = (s: GameState, minorId: string): GameState =>
  setPair(s, N1, minorId, { consulates: [...new Set([...s.diplomacy[pairKey(N1, minorId)].consulates, N1])].sort() });
/** Continent seed 1, consulates in Arvelia (3 coal), Sundmark (1) and Pellis (1). */
const start = () => ['minor-1', 'minor-2', 'minor-4'].reduce(withConsulate, newGame({ seed: 1, world: 'continent' }));
const bid = (amount: number, commodity = ResourceType.Coal): Order => ({ kind: 'buyCommodity', nationId: N1, commodity: commodity as never, amount });
const store = () => useGameStore.getState();

/** The page's two screens on a fresh session, the orders given, then End Turn. */
function endTurnWith(...orders: Order[]) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: start(), activeNationId: N1 });
  for (const order of orders) expect(store().submitOrder(order)).toEqual({ ok: true });
  render(<><OfferSheetModal /><DealBookModal /></>);
  act(() => store().endTurn());
}
const sheet = () => screen.getByRole('dialog', { name: 'Offer Sheet' });
const offer = () => text(within(sheet()).getByTestId('offer-sheet-text'));
const units = () => within(sheet()).getByRole<HTMLInputElement>('spinbutton', { name: 'Purchase' });
const press = (name: string) => { later(); click(name); };
const click = (name: string) => fireEvent.click(within(sheet()).getByRole('button', { name }));
const dealBook = () => screen.getByRole('dialog', { name: /^Deal Book/ });

describe('FR-1525 the sheet', () => {
  it('FR-1525 names the offer, opens on the bid\'s number, and shows cash, holds, advice and the Trade Book', () => {
    endTurnWith(bid(2));
    expect(store().game.turn).toBe(1);
    expect(isDialogOpen(store())).toBe(true);
    expect(offer()).toMatch(/^Arvelia offers 3 units of Coal @ \$\d+ \/ unit$/);
    expect(units().value).toBe('2');
    expect(document.activeElement).toBe(units());
    expect(text(screen.getByTestId('offer-sheet-holds'))).toBe('Free holds 4');
    expect(text(screen.getByTestId('offer-sheet-advice'))).toMatch(/Purchase Recommended|Our industry needs Coal/);
    expect(text(within(sheet()).getByTestId('market-commodity'))).toBe('Coal');
    expect(within(sheet()).queryByRole('button', { name: /^Close/ })).toBeNull();
  });

  it('FR-1525 "+" stops at what they offer and says why; Accept needs a unit', () => {
    endTurnWith(bid(2));
    press('One unit more');
    const more = within(sheet()).getByRole<HTMLButtonElement>('button', { name: 'One unit more' });
    expect(units().value).toBe('3');
    expect(more.disabled).toBe(true);
    expect(more.title).toBe('That is all they offer');
    fireEvent.change(units(), { target: { value: '9' } });
    expect(units().value).toBe('3');
    fireEvent.change(units(), { target: { value: '0' } });
    expect(within(sheet()).getByRole<HTMLButtonElement>('button', { name: 'Accept' }).disabled).toBe(true);
  });
});

describe('FR-1524 answering', () => {
  it('FR-1524 Accept goes on to the next seller with the cash and holds after it, then the turn ends in the Deal Book', () => {
    endTurnWith(bid(4));
    press('Accept');
    expect(offer()).toMatch(/^Sundmark offers 1 unit of Coal/);
    expect(units().value).toBe('1');
    expect(document.activeElement).toBe(units());
    expect(text(screen.getByTestId('offer-sheet-holds'))).toBe('Free holds 1');
    press('Accept');
    expect(screen.queryByRole('dialog', { name: 'Offer Sheet' })).toBeNull();
    expect(store().game.turn).toBe(2);
    expect(store().isMarketRoundOpen).toBe(false);
    expect(text(within(dealBook()).getByRole('list', { name: 'Bought' }))).toMatch(/Bought 3 Coal from Arvelia.*Bought 1 Coal from Sundmark/);
  });

  it('FR-1524 Escape rejects; the Deal Book says we declined', () => {
    endTurnWith(bid(1));
    later();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(offer()).toMatch(/^Sundmark offers/);
    press('Reject');
    press('Reject');
    expect(text(dealBook())).toContain('Arvelia wanted to sell us 1 Coal (we declined)');
  });

  it('FR-1524 "No more offers of Coal" ends the coal offers; the next sheet opens unticked', () => {
    endTurnWith(bid(1), bid(1, ResourceType.Cotton));
    // cotton comes first on the Board
    const box = () => within(sheet()).getByRole<HTMLInputElement>('checkbox');
    expect(offer()).toContain('Cotton');
    fireEvent.click(box());
    press('Reject');
    expect(offer()).toContain('Coal');
    expect(box().checked).toBe(false);
    fireEvent.click(box());
    later();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(store().game.turn).toBe(2);
  });

  it('FR-1524 "Fill the rest from my bids" settles the turn as the bids alone would after the answers given', () => {
    endTurnWith(bid(3));
    press('Fill the rest from my bids');
    expect(store().game.turn).toBe(2);
    const plain = createGameStore({ game: start(), activeNationId: N1 });
    plain.getState().submitOrder(bid(3));
    plain.getState().advanceTurn();
    // FR-1693: the HUD's End Turn also opens the next turn with the trades that stand
    const { game: next, standingTrades = [], submitOrder } = plain.getState();
    for (const o of standingOrders(next, N1, standingTrades)) submitOrder(o);
    expect(store().game).toEqual(plain.getState().game);
    expect(store().selectedWorkerId).toBeDefined(); // FR-1414: the settled turn opens on the next waiting civilian
  });

  it('FR-1524 a second answer to the same sheet, and a second End Turn, do nothing', () => {
    endTurnWith(bid(4));
    const first = store().pendingTurn!.sheet;
    later();
    act(() => { store().answerOfferSheet(first, 1); later(); store().answerOfferSheet(first, 1); });
    expect(store().pendingTurn!.answers).toHaveLength(1);
    act(() => store().endTurn());
    expect(store().pendingTurn!.answers).toHaveLength(1);
    expect(store().game.turn).toBe(1);
  });

  it('FR-1524 a double click on Advance Turn or Accept answers no sheet unseen; a held key answers one', () => {
    endTurnWith(bid(4));
    later(SHEET_LOCK_MS - 1);
    click('Fill the rest from my bids');
    click('Accept');
    expect(store().pendingTurn!.answers).toHaveLength(0);
    press('Accept');
    click('Accept');
    expect(store().pendingTurn!.answers).toHaveLength(1);
    later();
    for (const key of ['Escape', 'Enter']) expect(fireEvent.keyDown(document.activeElement!, { key, repeat: true })).toBe(false);
    expect(store().pendingTurn!.answers).toHaveLength(1);
  });

  it('FR-1524 no bid, no sheet: the turn ends at once; an order or a new game drops a waiting turn', () => {
    endTurnWith();
    expect(store().game.turn).toBe(2);
    expect(store().isDealBookOpen).toBe(false);
    act(() => { useGameStore.setState({ ...useGameStore.getInitialState(), game: start(), activeNationId: N1 }); store().submitOrder(bid(1)); store().endTurn(); });
    expect(store().pendingTurn).not.toBeNull();
    act(() => { store().submitOrder(bid(2)); });
    expect(store().pendingTurn).toBeNull();
    act(() => store().endTurn());
    act(() => store().startNewGame({ seed: 3 }));
    expect(store().pendingTurn).toBeNull();
  });

  it('FR-1524 a save made while a sheet waits holds the turn before End Turn; the settled turn replays from its log', () => {
    endTurnWith(bid(4));
    press('Accept');
    const slot = new Map<string, string>();
    const storage = { getItem: (k: string) => slot.get(k) ?? null, setItem: (k: string, v: string) => void slot.set(k, v) } as unknown as Storage;
    writeSave(saveOf(store()), storage);
    const saved = readSave(storage);
    expect(saved.kind === 'usable' && [saved.save.game.turn, saved.save.ordersThisTurn]).toEqual([1, [bid(4)]]);
    press('Reject');
    while (store().pendingTurn) press('Reject');
    expect(store().orderLog.find(e => e.nationId === N1)!.orders.map(o => o.kind)).toEqual(['buyCommodity', 'answerOffer', 'answerOffer', 'answerOffer']);
    // the session began on `start()`, not a plain new game: replay from it
    const session = { ...store(), replayBoundary: { turn: 1, appliedOrders: 0, checkpoint: start() } };
    expect(JSON.stringify(replaySession(session))).toBe(JSON.stringify(store().game));
  });
});

describe('FR-1526 after the last sheet', () => {
  it.each([
    ['Battle', { battleQueue: [{} as BattleReport] }, { battleQueue: [] }],
    ['Council', { councilShown: {} as CouncilMetEvent }, { councilShown: null }],
    ['reward', { rewardQueue: [{} as never] }, { rewardQueue: [] }],
  ])('FR-1526 the Deal Book waits for the %s screens', (_name, waiting, done) => {
    endTurnWith(bid(1));
    press('Accept');
    act(() => useGameStore.setState(waiting));
    expect(screen.queryByRole('dialog', { name: /^Deal Book/ })).toBeNull();
    act(() => useGameStore.setState(done));
    expect(dealBook()).toBeTruthy();
  });
});
