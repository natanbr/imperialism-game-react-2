// @vitest-environment jsdom
// M7 UI half. FR-195 (Imp1 Deal Book, rules 11 section 2): the HUD's "Deal Book" button opens a dialog named "Deal Book"
// with the last resolved turn's deals for the player (the engine's `dealBook`, in the words of
// components/market/dealBookView.ts, FR-244) in two lists, "Sold" and "Bought" (missed offers and bids nobody filled under
// Bought), the turn it shows (FR-248) and the
// bottom line (Sold, Bought, Military upkeep, Net); with no deal it says "No deals last turn.". FR-197 in the store: a
// consulate with Arvelia and a bid of 2 coal on turn 1 end the turn as "Bought 2 Coal from Arvelia @ $100".
// QA fix round: what was not traded is a third list, "Not traded", each line with its cause (FR-255); the bottom line
// ends in the Trade net and the Treasury table beside it adds the diplomacy costs and the rest up to the treasury's
// change over the turn, from the store's turn report (FR-256).
// M12 FR-396 (audit ARMY-WAR-06): the bottom line is Sold, Bought and the Trade net (Sold less Bought); the army upkeep
// is its own Treasury line, and a turn without deals has no Trade net line.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { DealBookModal } from '@/components/DealBookModal';
import { useGameStore, type TurnReport } from '@/store/rootStore';
import { newGame, type GameEvent, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { GoodsType, ResourceType } from '@/types/Resource';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';
import { PaneRows, chooseEntry } from './pane';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const DEAL_BOOK = 'Deal Book — Testland';

const start = (): GameState => newGame({ seed: 1, world: 'continent' });

/** Testland's turn 1: 1 clothing sold to Arvelia at $810, 2 coal bought at $110, no hold for 1 iron ore, 1 furniture unsold. */
const EVENTS: GameEvent[] = [
  { type: 'goods-sold', nationId: N1, commodity: GoodsType.Clothing, amount: 1, price: 810, income: 810, counterpartyId: ARVELIA },
  { type: 'goods-bought', nationId: N1, commodity: ResourceType.Coal, amount: 2, price: 110, cost: 220, counterpartyId: ARVELIA },
  { type: 'goods-bought', nationId: N2, commodity: ResourceType.Coal, amount: 1, price: 100, cost: 100, counterpartyId: ARVELIA },
  { type: 'offer-missed', nationId: N1, counterpartyId: ARVELIA, commodity: ResourceType.IronOre, amount: 1, reason: 'no-hold' },
  { type: 'offer-unsold', nationId: N1, commodity: GoodsType.Furniture, amount: 1 },
  { type: 'turn-ended', turn: 1, year: 1815 },
];

/** Opens the Deal Book on `state` with these resolved turns in the event log. */
function openDealBook(eventLog: TurnReport[], state: GameState = start()) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, eventLog, isDealBookOpen: true });
  return render(<DealBookModal />);
}

const dialog = () => screen.getByRole('dialog', { name: DEAL_BOOK });
const lines = (name: 'Sold' | 'Bought' | 'Not traded') =>
  within(within(dialog()).getByRole('list', { name })).getAllByRole('listitem').map((li) => text(li));
const bottomLine = () =>
  within(within(dialog()).getByRole('table', { name: 'Bottom line' })).getAllByRole('row').map((r) => text(r));
const treasuryLines = () =>
  within(within(dialog()).getByRole('table', { name: 'Treasury' })).getAllByRole('row').map((r) => text(r));

describe('FR-604 FR-605 the current credit line and dated statement', () => {
  const account = () => within(dialog()).getByRole('region', { name: 'Current credit line' });

  it('explains and opens the offered line by Order before the first settlement', () => {
    openDealBook([]);
    const open = within(account()).getByRole('button', { name: 'Open credit line' });
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(open);
    expect(text(account())).toMatch(/Opening limit\s*\$200/i);
    expect(text(account())).toMatch(/3%.*half.*6%/i);
    expect(text(account())).toMatch(/embassies require cash/i);
    expect(text(account())).toMatch(/forced sale/i);
    expect(text(account())).toMatch(/buying power\s*\$10,000/i);
    fireEvent.click(open);
    expect(useGameStore.getState().ordersThisTurn).toEqual([{ kind: 'openCredit', nationId: N1 }]);
    expect(within(account()).queryByRole('button', { name: 'Open credit line' })).toBeNull();
    expect(account().contains(document.activeElement)).toBe(true);
    expect(text(account())).toMatch(/buying power\s*\$10,200/i);
    expect(text(account())).toMatch(/3%.*half.*6%.*embassies require cash.*forced sale/i); // FR-1561: the terms stay
    expect(text(account())).toMatch(/debt\s*\$0/i);
    expect(within(dialog()).queryByRole('table', { name: 'Treasury' })).toBeNull();
  });

  it('keeps the recorded balance below the total when the next bid spends the live line', () => {
    const game = start();
    game.nations[0] = { ...game.nations[0], treasury: -25, creditAccount: { limit: 200, saleReceipts: [] } };
    openDealBook([{ turn: 1, year: 1815, events: [
      { type: 'army-upkeep', nationId: N1, amount: 100 },
      { type: 'credit-interest', nationId: N1, debt: 24, limit: 200, ratePercent: 3, amount: 1 },
      { type: 'credit-settled', nationId: N1, limit: 200, closingDebt: 25 },
    ], treasuries: { [N1]: { start: 76, end: -25 } } }], game);
    const dated = ['Army upkeep -$100', 'Interest (3% per turn, inferred) -$1', 'Treasury change -$101', 'Closing debt $25', 'Credit limit $200'];
    expect(treasuryLines()).toEqual(dated);
    expect(text(account())).toMatch(/buying power\s*\$175/i);
    act(() => {
      // Coal (barred before a consulate) -> Wool, a $100 bid a Great Power may fill.
      expect(useGameStore.getState().submitOrder({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Wool, amount: 1 })).toEqual({ ok: true });
    });
    expect(text(account())).toMatch(/buying power\s*\$75/i);
    expect(text(account())).toMatch(/debt\s*\$125/i);
    expect(treasuryLines()).toEqual(dated);
    expect(text(within(dialog()).getByTestId('treasury'))).toContain('From $76 to -$25');
  });
});

describe('FR-195 the Deal Book', () => {
  it('FR-195 is closed until opened; the HUD button "Deal Book" opens it', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: start(), activeNationId: N1 });
    render(<><PaneRows /><DealBookModal /></>);
    expect(screen.queryByRole('dialog')).toBeNull();
    chooseEntry('Deal Book');
    expect(useGameStore.getState().isDealBookOpen).toBe(true);
    expect(dialog()).toBeTruthy();
    expect(text(within(dialog()).getByRole('heading', { level: 2 }))).toBe(DEAL_BOOK);
  });

  it('FR-195 FR-244 FR-248 FR-255 the last turn\'s deals: Sold and Bought, then Not traded (the unsold unit, the missed offer), the turn and the bottom line', () => {
    openDealBook([{ turn: 1, year: 1815, events: EVENTS }]);
    expect(lines('Sold')).toEqual(['Sold 1 Clothing to Arvelia @ $810']);
    expect(lines('Bought')).toEqual(['Bought 2 Coal from Arvelia @ $110']);
    expect(lines('Not traded')).toEqual(['1 Furniture not sold, back in the warehouse', 'Arvelia wanted to sell us 1 Iron Ore (no free hold)']);
    expect(bottomLine()).toEqual(['Sold $810', 'Bought $220', 'Trade net $590']);
    // A report made by hand has no treasuries: no Treasury table
    expect(within(dialog()).queryByRole('table', { name: 'Treasury' })).toBeNull();
    expect(text(within(dialog()).getByTestId('deal-book-turn'))).toBe('Turn 1, Spring 1815');
    expect(within(dialog()).queryByText('No deals last turn.')).toBeNull();
    // Each line shows its commodity's goods picture first, decorative (M11 FR-331, which replaces FR-121's Game Icon)
    const sold = within(within(dialog()).getByRole('list', { name: 'Sold' })).getAllByRole('listitem');
    expect(sold[0].firstElementChild?.tagName.toLowerCase()).toBe('img');
    expect(sold[0].querySelector('img')?.getAttribute('data-art')).toBe('goods/clothing.png');
    expect(sold[0].querySelector('img')?.getAttribute('alt')).toBe('');
    // No Game Icon: the line's one svg is its partner's flag (FR-564)
    expect([...sold[0].querySelectorAll('svg')].map((svg) => svg.parentElement?.getAttribute('data-testid'))).toEqual(['nation-flag']);
    const notTraded = within(within(dialog()).getByRole('list', { name: 'Not traded' })).getAllByRole('listitem');
    expect(notTraded.map((li) => li.querySelector('img')?.getAttribute('data-art'))).toEqual(['goods/furniture.png', 'goods/iron-ore.png']);
  });

  it('FR-195 only the last resolved turn counts; a loss shows as a negative net', () => {
    const later: GameEvent[] = [
      { type: 'goods-bought', nationId: N1, commodity: GoodsType.Hardware, amount: 1, price: 1369, cost: 1369, counterpartyId: N2 },
      { type: 'turn-ended', turn: 2, year: 1815 },
    ];
    openDealBook([{ turn: 1, year: 1815, events: EVENTS }, { turn: 2, year: 1815, events: later }]);
    expect(lines('Bought')).toEqual(['Bought 1 Hardware from Valdoria @ $1,369']);
    // Nothing sold: the Sold page says so instead of an empty list
    expect(within(dialog()).queryByRole('list', { name: 'Sold' })).toBeNull();
    expect(text(within(dialog()).getByTestId('sold-none'))).toBe('Nothing sold.');
    expect(bottomLine()).toEqual(['Sold $0', 'Bought $1,369', 'Trade net -$1,369']);
    // Everything traded: no Not traded list
    expect(within(dialog()).queryByRole('list', { name: 'Not traded' })).toBeNull();
    expect(text(within(dialog()).getByTestId('deal-book-turn'))).toBe('Turn 2, Summer 1815');
  });

  it('FR-244 FR-195 FR-255 a turn whose only trade is a bid nobody filled says so under Not traded, with its cause, not "No deals last turn."', () => {
    const cause = { kind: 'barred', barred: [{ countryId: 'minor-3', barrier: 'no-consulate' }] } as const;
    openDealBook([{ turn: 1, year: 1815, events: [{ type: 'bid-unfilled', nationId: N1, commodity: ResourceType.Coal, amount: 2, cause: { ...cause, barred: [...cause.barred] } }, EVENTS[5]] }]);
    expect(lines('Not traded')).toEqual(['Nobody sold us 2 Coal (no consulate with Lorran; money back)']);
    expect(text(within(dialog()).getByTestId('bought-none'))).toBe('Nothing bought.');
    expect(within(dialog()).queryByTestId('deal-book-empty')).toBeNull();
    expect(bottomLine()).toEqual(['Sold $0', 'Bought $0', 'Trade net $0']);
  });

  it('FR-195 a turn without a deal, and a game before its first End Turn, say "No deals last turn."', () => {
    const view = openDealBook([{ turn: 1, year: 1815, events: [{ type: 'turn-ended', turn: 1, year: 1815 }] }]);
    expect(text(within(dialog()).getByTestId('deal-book-empty'))).toBe('No deals last turn.');
    expect(within(dialog()).queryByRole('list')).toBeNull();
    expect(within(dialog()).queryByRole('table')).toBeNull();
    view.unmount();

    openDealBook([]);
    expect(text(within(dialog()).getByTestId('deal-book-empty'))).toBe('No deals last turn.');
    expect(within(dialog()).queryByTestId('deal-book-turn')).toBeNull();
  });

  it("FR-195 another nation's deals are not ours", () => {
    openDealBook([{ turn: 1, year: 1815, events: [EVENTS[2], EVENTS[5]] }]);
    expect(text(within(dialog()).getByTestId('deal-book-empty'))).toBe('No deals last turn.');
  });

  it('FR-195 Close closes it, and a new game closes it too', () => {
    openDealBook([{ turn: 1, year: 1815, events: EVENTS }]);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close Deal Book' }));
    expect(useGameStore.getState().isDealBookOpen).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => useGameStore.getState().openDealBook());
    expect(dialog()).toBeTruthy();
    act(() => useGameStore.getState().startNewGame({ seed: 2 }));
    expect(useGameStore.getState().isDealBookOpen).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('FR-197 FR-195 in the store: a consulate and a bid on turn 1, then End Turn', () => {
  // T2 (FR-1125, rules "j25"): the coal is bought at this turn's clearing price, $99 (was the board's $100): every figure
  // below re-recorded ($200 -> $198, $9,200 -> $9,202)
  it('FR-197 FR-1125 a consulate with Arvelia and 2 coal bid: the Deal Book reads "Bought 2 Coal from Arvelia @ $99"', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: start(), activeNationId: N1 });
    const orders: Order[] = [
      { kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: ARVELIA },
      { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 2 },
    ];
    for (const order of orders) expect(useGameStore.getState().submitOrder(order)).toEqual({ ok: true });
    useGameStore.getState().advanceTurn();
    useGameStore.getState().openDealBook();

    render(<DealBookModal />);
    expect(lines('Bought')).toEqual(['Bought 2 Coal from Arvelia @ $99']);
    // M12 FR-396: the bottom line is the trade only; the start army's $100 upkeep (FR-202) is a Treasury line
    expect(bottomLine()).toEqual(['Sold $0', 'Bought $198', 'Trade net -$198']);
    expect(text(within(dialog()).getByTestId('deal-book-turn'))).toBe('Turn 1, Spring 1815');
    // FR-256: the consulate's $500 and the trade net explain the whole change of the treasury, $10,000 to $9,202
    expect(treasuryLines()).toEqual(['Trade net -$198', 'Army upkeep -$100', 'Consulate in Arvelia -$500', 'Treasury change -$798']);
    expect(text(within(dialog()).getByTestId('treasury'))).toMatch(/From \$10,000 to \$9,202$/);
    expect(useGameStore.getState().game.nations[0].treasury).toBe(9202);
  });

  it('FR-256 the store\'s turn report holds each nation\'s treasury at the turn\'s start (before the first order) and after it', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: start(), activeNationId: N1 });
    expect(useGameStore.getState().submitOrder({ kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: ARVELIA })).toEqual({ ok: true });
    // A refused order changes nothing. Re-recorded by M13 T-15 (FR-492): was a bid for 1 wool, refused "no-seller"; a
    // bid is now accepted while Valdoria may trade with us, so the refused order is an offer of 1 wool, which no minor
    // and no Great Power bid for last turn ("no-buyer"). By FR-1678: that offer is accepted now; one of more wool than we
    // have is not
    expect(useGameStore.getState().submitOrder({ kind: 'sellCommodity', nationId: N1, commodity: ResourceType.Wool, amount: 999 }).ok).toBe(false);
    const before = useGameStore.getState().game;
    useGameStore.getState().advanceTurn();
    const report = useGameStore.getState().eventLog.at(-1)!;
    const end = (id: string) => useGameStore.getState().game.nations.find((n) => n.id === id)!.treasury;
    // Valdoria's orders apply inside End Turn: its start is its treasury when the turn was ended
    expect(report.treasuries).toEqual({
      [N1]: { start: 10000, end: end(N1) },
      [N2]: { start: before.nations[1].treasury, end: end(N2) },
    });
    // the consulate's $500 and the start army's $100 upkeep (FR-202)
    expect(report.treasuries![N1].end).toBe(9400);

    // A turn without an order of ours starts where the last one ended
    useGameStore.getState().advanceTurn();
    expect(useGameStore.getState().eventLog.at(-1)!.treasuries![N1].start).toBe(9400);
  });

  it('FR-262 review R5: 1 Regular ordered in the Armoury on turn 1, then End Turn: the Treasury table names it, "1 Regular recruited -$500", not "Other"', () => {
    const armed = start();
    const withArmaments: GameState = { ...armed, nations: armed.nations.map((n) => (n.id === N1 ? { ...n, warehouse: { ...n.warehouse, armaments: 1 } } : n)) };
    useGameStore.setState({ ...useGameStore.getInitialState(), game: withArmaments, activeNationId: N1 });
    expect(useGameStore.getState().submitOrder({ kind: 'setRecruitment', nationId: N1, regiment: 'regulars', count: 1 })).toEqual({ ok: true });
    useGameStore.getState().advanceTurn();
    useGameStore.getState().openDealBook();

    render(<DealBookModal />);
    // $10,000 - $500 (the recruit, paid when ordered) - $100 (the start army's upkeep)
    // M12 FR-396: no deals, so no Trade net; the upkeep is named
    expect(treasuryLines()).toEqual(['Army upkeep -$100', '1 Regular recruited -$500', 'Treasury change -$600']);
    expect(text(within(dialog()).getByTestId('treasury'))).toMatch(/From \$10,000 to \$9,400$/);
  });

  it('FR-256 a turn with only a consulate: "No deals last turn." and the Treasury table, which explains the $500', () => {
    const events: GameEvent[] = [{ type: 'overture-done', nationId: N1, overture: 'consulate', targetId: ARVELIA }, EVENTS[5]];
    openDealBook([{ turn: 1, year: 1815, events, treasuries: { [N1]: { start: 10000, end: 9500 } } }]);
    expect(text(within(dialog()).getByTestId('deal-book-empty'))).toBe('No deals last turn.');
    expect(within(dialog()).queryByRole('table', { name: 'Bottom line' })).toBeNull();
    // M12 FR-396: no deals, no Trade net line
    expect(treasuryLines()).toEqual(['Consulate in Arvelia -$500', 'Treasury change -$500']);
  });
});
