// @vitest-environment jsdom
// M18c (owner play-test 2026-11-24), the Board of Trade made simpler: a bar of figures in place of the explanation
// (FR-573); the Board tab with Commodity, Price, Available, Order, Quantity, Market, a Buy/Sell choice and one stepper
// per row, the minors as flags (FR-574); Details under the Board's table with what the rows no longer show (FR-906, was
// the FR-575 tab); a Trade policies tab sending Diplomacy's setTradePolicy (FR-576); the tabs as WAI-ARIA tabs, each
// opening on the Board (FR-907, was FR-577).
// The FR-194 to FR-494 behaviour the tabs keep is in boardOfTrade.test.tsx.
// M18c review round: "Cash before purchases"; Buy/Sell a radio group whose side follows the order in place; a refused "+"
// aria-disabled and focusable, its reason its description and shown beside it on focus or press; the pressed subsidy
// step's help as text; the panel focusable and the tab keys without modifiers.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MarketModal } from '@/components/MarketModal';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { technologyTurn } from '@/engine/technology';
import { applyOrder, BOARD_ORDER, marketOf, newGame, pairKey, tradeOrdersOf, transferProvince, validateOrder, type Order } from '@/engine';
import { withoutTradeOrder } from '@/engine/orders/tradeOrders';
import { boardView, orderHint } from '@/components/market/boardView';
import type { GameState } from '@/types/GameState';
import { GoodsType, ResourceType } from '@/types/Resource';
import { setPair, setTreasury, setWarehouse, treasury } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';

const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const withConsulate = (s: GameState, minorId: string): GameState =>
  setPair(s, N1, minorId, { consulates: [...s.diplomacy[pairKey(N1, minorId)].consulates, N1].sort() });
const now = () => useGameStore.getState().game;

let submitted: Order[] = [];
function openBoard(state: GameState) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isMarketOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
  return render(<MarketModal />);
}
/** Sends an order through the store, as another screen would, and expects it accepted. */
const order = (o: Order) => {
  let result: unknown;
  act(() => {
    result = useGameStore.getState().submitOrder(o);
  });
  expect(result).toEqual({ ok: true });
};

const dialog = () => screen.getByRole('dialog', { name: 'Board of Trade — Testland' });
const tabs = () => within(dialog()).getAllByRole('tab');
const tab = (name: string) => within(dialog()).getByRole('tab', { name });
const openTab = (name: string) => fireEvent.click(tab(name));
const panel = () => within(dialog()).getByRole('tabpanel');
const policyView = (name: 'Map' | 'List') => within(panel()).getByRole('button', { name });
const policyMap = () => within(panel()).getByRole('group', { name: 'Trade policy map' });
const policyRow = (id: string) => within(panel()).getByTestId(`policy-row-${id}`);
const step = (id: string, label: string) => within(within(policyRow(id)).getByRole('group')).getByRole('button', { name: label }) as HTMLButtonElement;
const boycott = (id: string) => within(policyRow(id)).getByRole('checkbox', { name: 'Boycott' }) as HTMLInputElement;
const figure = (id: string) => text(within(dialog()).getByTestId(id));
const row = (commodity: string) => {
  openTab('Board');
  return within(dialog()).getByTestId(`trade-row-${commodity}`);
};
/** FR-1670: a row's Buy or Sell button, pressed while it is the row's order (was a radio, one always checked). */
const choice = (commodity: string, side: 'Buy' | 'Sell') =>
  within(row(commodity)).getByRole('button', { name: `${side} ${text(within(row(commodity)).getByTestId('name'))}` });
const pressed = (commodity: string) => (['Buy', 'Sell'] as const).filter((side) => choice(commodity, side).getAttribute('aria-pressed') === 'true');
/** One more unit: the row's Buy or Sell button for the first (FR-1670), "+" after it. */
const plus = (commodity: string, name: string) => {
  const [, side, good] = /^(Buy|Sell) one more (.+)$/.exec(name)!;
  return within(row(commodity)).getByRole('button', { name: row(commodity).dataset.order === side.toLowerCase() ? name : `${side} ${good}` }) as HTMLButtonElement;
};
const less = (commodity: string, name: string) => within(row(commodity)).getByRole('button', { name }) as HTMLButtonElement;
/** The accessible description: the text of the elements aria-describedby names, "" without one. */
const description = (el: Element) =>
  (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => text(document.getElementById(id)!)).join(' ');
/** Everything on screen or read aloud in `el`: its text and every name and tooltip. */
const readable = (el: Element) =>
  [el.textContent ?? '', ...[...el.querySelectorAll('*')].flatMap((e) => ['aria-label', 'title'].map((a) => e.getAttribute(a) ?? ''))].join('\n');
/** The text drawn in `el`: its text without a refused "+"'s reason while that one is not shown (a description only). */
const drawn = (el: Element) => {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('[hidden]').forEach((e) => e.remove());
  return copy.textContent ?? '';
};

describe('FR-573 the status bar', () => {
  it('FR-605 review: interest alone can put the next purchase over the posted limit', () => {
    openBoard(setTreasury(withConsulate(start(), ARVELIA), N1, 5));
    order({ kind: 'openCredit', nationId: N1 });
    const preview = description(plus('coal', 'Buy one more Coal'));
    expect(preview).toMatch(/\$195 before interest/);
    expect(preview).toMatch(/\$12 interest/);
    expect(preview).toMatch(/\$207/);
    expect(preview).toMatch(/\$7 over/);
    expect(preview).toMatch(/forced sale/i);
  });
  it('FR-605 puts credit in the existing bar and describes the next purchase before the player pays', () => {
    openBoard(setTreasury(withConsulate(start(), ARVELIA), N1, 25));
    const buy = () => plus('coal', 'Buy one more Coal');
    expect(description(buy())).toBe('Not enough money');
    order({ kind: 'openCredit', nationId: N1 });
    const bar = within(dialog()).getByTestId('board-status');
    expect(text(bar)).toMatch(/credit\s*\$200/i);
    expect(figure('market-power')).toBe('Left to spend $225');
    expect(description(buy())).toMatch(/\$75.*debt|debt.*\$75/i);
    expect(description(buy())).toMatch(/upkeep.*\$175/i);
    fireEvent.click(buy());
    expect(figure('market-cash')).toBe('Cash before orders $25');
    expect(figure('market-committed')).toBe('Purchases $100');
    expect(figure('market-power')).toBe('Left to spend $125');
    expect(description(buy())).toMatch(/\$75 over/i);
    fireEvent.click(buy());
    expect(figure('market-power')).toBe('Left to spend $25');
    expect(buy().getAttribute('aria-disabled')).toBe('true');
    expect(description(buy())).toMatch(/\$100.*\$25/);
    const count = submitted.length;
    fireEvent.click(buy());
    expect(submitted).toHaveLength(count);
  });
  // M18c review round: "Cash: $10,000" -> "Cash before purchases: $10,000", so it is not taken for the top bar's cash
  it('FR-573 a new game: Cash before purchases, Committed, Buying power, holds as one figure and the purchases, in one bar under the title', () => {
    openBoard(start());
    const bar = within(dialog()).getByTestId('board-status');
    // FR-1300: the bar is the first thing of the card's body, right under the one banner
    expect(dialog().querySelector('header')!.nextElementSibling!.firstElementChild).toBe(bar);
    expect(['market-cash', 'market-committed', 'market-power', 'market-holds', 'market-bids'].map(figure)).toEqual([
      'Cash before orders $10,000',
      'Purchases $0',
      'Left to spend $10,000',
      'Holds for buying 0 of 4', // J4 FR-1230: was "Holds: 0 of 4 used (1 Indiaman)"
      'Goods we buy 0 of 4',
    ]);
    for (const id of ['market-cash', 'market-committed', 'market-power', 'market-holds', 'market-bids']) {
      expect(bar.contains(within(dialog()).getByTestId(id)), id).toBe(true);
    }
  });

  it('FR-573 no explanation paragraph in the Board\'s rows or bar (it is in the Details under them, FR-906), and the dialog is not described by one', () => {
    openBoard(start());
    const table = panel().querySelector('table')!;
    const above = readable(table) + readable(within(dialog()).getByTestId('board-status'));
    expect(within(table).queryByTestId('board-explanation')).toBeNull();
    expect(within(table).queryByTestId('board-duration')).toBeNull();
    expect(above).not.toMatch(/Deals settle at End Turn|orders last one turn|favours/);
    expect(dialog().getAttribute('aria-describedby')).toBeNull();
  });

  it('FR-573 after a purchase of 2 Coal and a sale of 1 Clothing: Committed is what the engine took from the treasury, Buying power what is left, Cash before purchases the two together', () => {
    openBoard(setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 2 }));
    fireEvent.click(plus('coal', 'Buy one more Coal'));
    fireEvent.click(plus('coal', 'Buy one more Coal'));
    fireEvent.click(plus('clothing', 'Sell one more Clothing')); // FR-1671: the most, 2
    expect(figure('market-sales')).toBe('Sales, if all sell $1,800');
    const paid = 10000 - treasury(now(), N1);
    expect(paid).toBe(2 * marketOf(now()).prices.coal!);
    expect(figure('market-committed')).toBe(`Purchases $${paid}`);
    expect(figure('market-power')).toBe('Left to spend $9,800');
    // M18c review round: was "Cash: $10,000"
    expect(figure('market-cash')).toBe('Cash before orders $10,000');
    // Re-recorded by J4 FR-1230: old "Holds: 3 of 4 used (1 Indiaman)" (the sale took a hold when placed)
    expect(figure('market-holds')).toBe('Holds for buying 2 of 4');
    expect(figure('market-bids')).toBe('Goods we buy 1 of 4');
  });

  it('FR-573 FR-397 "Repeat last turn\'s trades" stands in the bar after a turn with trades', () => {
    openBoard(setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 2 }));
    expect(within(dialog()).queryByRole('button', { name: "Repeat last turn's trades" })).toBeNull();
    fireEvent.click(plus('coal', 'Buy one more Coal'));
    act(() => useGameStore.getState().advanceTurn());
    const repeat = within(dialog()).getByRole('button', { name: "Repeat last turn's trades" });
    expect(within(dialog()).getByTestId('board-status').contains(repeat)).toBe(true);
  });
});

describe('FR-574 the Board tab: columns, one order per row, flags', () => {
  it('FR-574 FR-1670 the columns; no row has an order when the Board opens: Buy and Sell unpressed, no amount, and nothing says 0', () => {
    openBoard({ ...setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 2 }), turn: technologyTurn(start(), 'oilDrilling') });
    expect(within(panel().querySelector('table')!).getAllByRole('columnheader').map(text)).toEqual(['Commodity', 'Order', 'Price', 'Available', 'Amount', 'Who trades it']);
    for (const c of BOARD_ORDER) {
      const r = row(c);
      expect(pressed(c), c).toEqual([]);
      expect(r.dataset.order, c).toBeUndefined();
      expect(text(within(r).getByTestId('amount')), c).toBe('No order');
      expect(within(r).queryAllByRole('button', { name: /one (more|less)/ }), c).toEqual([]);
      expect(within(r).queryByRole('slider'), c).toBeNull();
    }
  });

  it('FR-1670 a row with an order given before the dialog opened (on an earlier opening, or by Repeat) opens with it', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 2 }), activeNationId: N1 });
    // A purchase of clothing goes toward Valdoria (FR-492), though a sale of it is open too
    order({ kind: 'buyCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 1 });
    openBoard(now());
    expect(pressed('clothing')).toEqual(['Buy']);
    expect(text(within(row('clothing')).getByTestId('bid'))).toBe('1');
  });

  it('FR-1670 the pressed button cancels its order: the money and the goods come back and the row has no order again', () => {
    openBoard(setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 2 }));
    fireEvent.click(choice('coal', 'Buy'));
    fireEvent.click(choice('clothing', 'Sell'));
    expect(submitted).toEqual([
      { kind: 'buyCommodity', nationId: N1, commodity: 'coal', amount: 1 },
      { kind: 'sellCommodity', nationId: N1, commodity: 'clothing', amount: 2 },
    ]);
    expect([pressed('coal'), pressed('clothing')]).toEqual([['Buy'], ['Sell']]);
    fireEvent.click(choice('coal', 'Buy'));
    fireEvent.click(choice('clothing', 'Sell'));
    expect(tradeOrdersOf(now(), N1)).toEqual({ buy: {}, sell: {} });
    expect(treasury(now(), N1)).toBe(10000);
    expect([pressed('coal'), pressed('clothing')]).toEqual([[], []]);
    expect(text(within(row('coal')).getByTestId('amount'))).toBe('No order');
  });

  it('FR-1670 "−" on the last unit cancels the order and the focus returns to the button that gave it', () => {
    openBoard(withConsulate(start(), ARVELIA));
    fireEvent.click(choice('coal', 'Buy'));
    act(() => less('coal', 'Buy one less Coal').focus());
    fireEvent.click(less('coal', 'Buy one less Coal'));
    expect(pressed('coal')).toEqual([]);
    expect(document.activeElement).toBe(choice('coal', 'Buy'));
  });

  it('FR-1670 the other side: its button judges the sale as if the purchase were gone, takes it back, and orders the most', () => {
    openBoard(setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 5 }));
    fireEvent.click(choice('clothing', 'Buy'));
    expect(choice('clothing', 'Sell').getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(choice('clothing', 'Sell'));
    // Arvelia wants 2 (FR-400), so 2 of the 5 are offered
    expect(tradeOrdersOf(now(), N1)).toEqual({ buy: {}, sell: { clothing: 2 } });
    expect(treasury(now(), N1)).toBe(10000);
    expect(pressed('clothing')).toEqual(['Sell']);
  });

  it('FR-1672 the slider goes from 1 to the most the holds and the money allow and sends one order on release; the money follows the drag', () => {
    openBoard(setTreasury(withConsulate(start(), ARVELIA), N1, 350));
    fireEvent.click(choice('coal', 'Buy'));
    submitted = [];
    const slider = () => within(row('coal')).getByRole('slider', { name: 'Coal to buy' }) as HTMLInputElement;
    // 4 holds, but $350 buys 3 at $100
    expect([slider().min, slider().max, slider().value]).toEqual(['1', '3', '1']);
    expect(text(within(row('coal')).getByTestId('order-money'))).toBe('Pay about $100');
    fireEvent.input(slider(), { target: { value: '3' } });
    expect(text(within(row('coal')).getByTestId('order-money'))).toBe('Pay about $300');
    expect(submitted).toEqual([]);
    fireEvent.pointerUp(slider());
    expect(submitted).toEqual([{ kind: 'buyCommodity', nationId: N1, commodity: 'coal', amount: 3 }]);
    // Down by the button and up by the same drag again: sent again, not taken for the release seen twice
    fireEvent.click(less('coal', 'Buy one less Coal'));
    fireEvent.click(less('coal', 'Buy one less Coal'));
    fireEvent.input(slider(), { target: { value: '3' } });
    fireEvent.pointerUp(slider());
    expect(tradeOrdersOf(now(), N1).buy.coal).toBe(3);
  });

  it('FR-1672 every slider\'s top is an amount the engine takes', () => {
    let s = setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 9, furniture: 1, hardware: 3 });
    s = applyOrder(applyOrder(s, { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 2 }), { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Hardware, amount: 1 });
    const view = boardView(s, s.nations.find((n) => n.id === N1)!);
    expect(view.rows.filter((r) => !r.buyRefusal).length).toBeGreaterThan(5);
    for (const r of view.rows) {
      const max = (kind: 'buyCommodity' | 'sellCommodity', amount: number) =>
        validateOrder(withoutTradeOrder(s, N1, r.commodity), { kind, nationId: N1, commodity: r.commodity, amount }).ok;
      if (!r.buyRefusal) expect(max('buyCommodity', r.bidMax), `buy ${r.bidMax} ${r.commodity}`).toBe(true);
      if (!r.sellRefusal) expect(max('sellCommodity', r.offerMax), `sell ${r.offerMax} ${r.commodity}`).toBe(true);
    }
    expect(view.rows.find((r) => r.commodity === 'hardware')).toMatchObject({ offer: 1, offerMax: 3, offerStart: 2 }); // FR-1678: more than the 2 wanted may be offered
  });

  it('FR-1670 the line over the table says how to order, and why Buy went faint once every hold is taken', () => {
    openBoard(withConsulate(start(), ARVELIA));
    const hint = () => text(within(dialog()).getByTestId('order-hint'));
    expect(hint()).toBe('Press Buy or Sell to order a good, and press it again to cancel.');
    order({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 4 });
    expect(hint()).toBe('Every hold is taken by our purchases. Lower one to buy something else.');
    expect(orderHint({ bidHoldsFree: 3, bids: { used: 4, max: 4 } })).toBe('We buy 4 goods already, the most in one turn. Cancel one to buy another.');
  });

  it('FR-1679 who trades it: one button per row, its tooltip says it in a line, a press opens Diplomacy on that good (replaces FR-1674\'s flags)', () => {
    openBoard(setPair(withConsulate(start(), ARVELIA), N1, SUNDMARK, { boycotts: [N1] }));
    const coal = within(within(row('coal')).getByTestId('market')).getByRole('button', { name: 'Who trades Coal' });
    expect(coal.title).toBe('Who trades Coal, in Diplomacy. Sellers: Arvelia; 2 we cannot trade with yet. Buyers: none now.');
    expect(within(panel().querySelector('table')!).queryAllByTestId('nation-flag')).toEqual([]);
    fireEvent.click(coal);
    const store = useGameStore.getState();
    expect([store.isDiplomacyOpen, store.isMarketOpen, store.diplomacyTarget]).toEqual([true, false, { screen: 'policies', good: 'coal' }]);
    expect(submitted).toEqual([]);
    act(() => useGameStore.getState().closeDiplomacy());
    expect(useGameStore.getState().diplomacyTarget).toBeNull();
    // Opened from anywhere else it has no good to show
    act(() => useGameStore.getState().openDiplomacy());
    expect(useGameStore.getState().diplomacyTarget).toBeNull();
  });

  it('FR-1678 in a new game every good can be bought and every good we have can be sold, whoever trades it now; the row then says what may come back', () => {
    openBoard(setWarehouse(start(), N1, { paper: 0, steel: 3 }));
    const view = boardView(now(), now().nations.find((n) => n.id === N1)!);
    expect(view.rows.filter((r) => r.buyRefusal).map((r) => r.name)).toEqual([]);
    expect(new Set(view.rows.map((r) => r.sellRefusal))).toEqual(new Set([undefined, 'None left in the warehouse']));
    expect(within(row('steel')).queryByTestId('order-note')).toBeNull();
    fireEvent.click(choice('steel', 'Sell'));
    expect(tradeOrdersOf(now(), N1).sell.steel).toBe(3);
    expect(text(within(row('steel')).getByTestId('order-note'))).toBe('No one buys this; unsold units come back');
  });

  // M18c review round: was disabled, the reason at the end of its name ("Sell one more Clothing: None left in the
  // warehouse"), out of the Tab order. Now aria-disabled and focusable, the name plain and the reason its description;
  // the row draws no reason until the "+" has focus or is pressed (next test)
  it('FR-574 why a "+" is refused is its tooltip and its description, never text drawn in the row ("None left in the warehouse" is gone: Available says 0)', () => {
    const s = withConsulate(start(), ARVELIA);
    openBoard({ ...s, turn: technologyTurn(s, 'oilDrilling') }); // re-recorded by FR-1259: the oil era, every row
    const sell = plus('clothing', 'Sell one more Clothing');
    expect([sell.getAttribute('aria-disabled'), sell.disabled, sell.title, sell.getAttribute('aria-label'), description(sell)]).toEqual([
      'true',
      false,
      'None left in the warehouse',
      'Sell Clothing',
      'None left in the warehouse',
    ]);
    expect(text(within(row('clothing')).getByTestId('available'))).toBe('0');
    const buy = plus('ironOre', 'Buy one more Iron Ore');
    expect([buy.getAttribute('aria-disabled'), buy.disabled, buy.getAttribute('aria-label'), description(buy)]).toEqual([null, false, 'Buy Iron Ore', '']);
    // Old: row(c).textContent; the reasons are in the row now, as descriptions nobody sees until asked for
    for (const c of BOARD_ORDER) expect(drawn(row(c)), c).not.toMatch(/None left|We need|No one buys|Not enough|favours|Money back/);
    expect(within(panel().querySelector('table')!).queryAllByTestId(/-note$/)).toEqual([]);
  });

  it('FR-574 a refused "+" is in the Tab order: focus or a press shows its reason beside it and sends nothing; leaving it hides the reason', () => {
    openBoard(start());
    const sell = plus('clothing', 'Sell one more Clothing'); // FR-1678: was Buy Coal without a consulate, now open
    const reason = () => within(row('clothing')).getByTestId('sell-reason');
    expect([sell.tabIndex, sell.disabled, reason().hidden, text(reason())]).toEqual([0, false, true, 'None left in the warehouse']);
    act(() => sell.focus());
    expect(document.activeElement).toBe(sell);
    expect(reason().hidden).toBe(false);
    act(() => sell.blur());
    expect(reason().hidden).toBe(true);
    fireEvent.click(sell);
    expect(reason().hidden).toBe(false);
    expect(submitted).toEqual([]);
    expect(useGameStore.getState().lastRejection).toBeNull();
  });

  it('FR-1670 a switch the engine refuses (taking the purchase back) leaves the row its order and orders nothing', () => {
    openBoard(setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 2 }));
    fireEvent.click(choice('clothing', 'Buy'));
    const accept = useGameStore.getState().submitOrder;
    // Any refusal will do; after the last turn every order is refused so (FR-069)
    const refuseZero = (o: Order) => (o.kind === 'buyCommodity' && o.amount === 0 ? ({ ok: false, reason: 'game-over' } as const) : accept(o));
    act(() => useGameStore.setState({ submitOrder: refuseZero }));
    fireEvent.click(choice('clothing', 'Sell'));
    expect(pressed('clothing')).toEqual(['Buy']);
    expect(tradeOrdersOf(now(), N1)).toEqual({ buy: { clothing: 1 }, sell: {} });
  });
});

describe('FR-906 Details under the Board', () => {
  it('FR-906 every text the rows do not show is in a "Details" section under the Board table: the minors with units and barriers, favourites, deal prices, money back, the rival\'s last turn, the first-sale help, the explanation; none in the rows or the status bar', () => {
    let s = withConsulate(start(), ARVELIA);
    s = setPair(s, N1, ARVELIA, { subsidies: { [N1]: 10 } });
    s = { ...s, market: { ...marketOf(s), lastOrders: { [N2]: { sell: { coal: 1 }, buy: {} } } } as GameState['market'] };
    openBoard(s);
    // No tab of its own: the Board's panel holds the table and, after it, the section
    expect(tabs().map(text)).not.toContain('Details');
    expect(within(dialog()).queryByRole('tab', { name: 'Details' })).toBeNull();
    const details = within(within(panel()).getByTestId('board-details'));
    const table = panel().querySelector('table')!;
    const section = within(panel()).getByTestId('board-details');
    expect(table.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // FR-1407: folded, so the Board opens on its rows
    expect(section.tagName).toBe('DETAILS');
    expect(section.hasAttribute('open')).toBe(false);
    expect(text(section.querySelector('summary')!)).toBe('Details');
    const texts = {
      explanation: text(details.getByTestId('board-explanation')),
      favourites: text(details.getByTestId('board-favourites')),
      firstSale: text(details.getByTestId('first-sale')),
      sellers: text(within(details.getByTestId('detail-row-coal')).getByTestId('sellers')),
      buyers: text(within(details.getByTestId('detail-row-clothing')).getByTestId('buyers')),
      dealPrice: text(within(details.getByTestId('detail-row-coal')).getByTestId('deal-price')),
      moneyBack: text(within(details.getByTestId('detail-row-steel')).getByTestId('bid-note')),
      rival: text(within(details.getByTestId('detail-row-coal')).getByTestId('rival-last-turn')),
      noMinor: text(within(details.getByTestId('detail-row-steel')).getByTestId('no-minor')),
    };
    expect(texts.explanation).toMatch(/^Buy and sell orders last one turn; production orders in the Capital stay\. Deals settle at End Turn/);
    expect(texts.favourites).toMatch(/favours? (Valdoria|Testland)/);
    expect(texts.firstSale).toMatch(/^Minor nations buy Clothing, Furniture and Hardware\./);
    expect(texts.sellers).toBe('Sellers: Arvelia: 3 units Sundmark: 1 unit (no consulate) Pellis: 1 unit (no consulate)');
    expect(texts.buyers).toMatch(/^Buyers: Arvelia: 2 units Sundmark: 2 units \(no consulate\)/);
    expect(texts.dealPrice).toBe('Arvelia charges $110 with our 10%');
    expect(texts.moneyBack).toBe('Money back if Valdoria does not sell.');
    expect(texts.rival).toBe('Valdoria had 1 for sale last turn.');
    expect(texts.noMinor).toBe('No minor trades this');

    // The rows and the status bar carry none of it
    const rows = readable(table) + readable(within(dialog()).getByTestId('board-status'));
    for (const t of [texts.explanation, texts.favourites, texts.firstSale, texts.dealPrice, texts.moneyBack, texts.rival, 'units', 'Deals settle']) {
      expect(rows, t).not.toContain(t);
    }
    // Another tab hides the section, and the Board shows it again
    openTab('Trade policies');
    expect(within(dialog()).queryByTestId('board-details')).toBeNull();
    openTab('Board');
    expect(within(dialog()).getByTestId('board-details')).toBeTruthy();
  });
});

describe('FR-576 the Trade policies list', () => {
  const openList = () => {
    openTab('Trade policies');
    fireEvent.click(policyView('List'));
  };
  const describedBy = (el: Element) => document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent ?? '';

  it('FR-576 every country we may set a policy for, its flag, the steps None to 100% and Boycott', () => {
    openBoard(start());
    openList();
    const rows = within(panel()).getAllByTestId(/^policy-row-/);
    expect(rows.map((r) => text(within(r).getByRole('rowheader')))).toEqual(['Valdoria', 'Arvelia', 'Sundmark', 'Lorran', 'Pellis']);
    for (const r of rows) {
      expect(within(r).getAllByTestId('nation-flag')).toHaveLength(1);
      const steps = within(within(r).getByRole('group')).getAllByRole('button');
      expect(steps.map(text)).toEqual(['None', '5%', '10%', '25%', '50%', '75%', '100%']);
      expect(steps.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false', 'false']);
      expect(steps.every((b) => b.title !== '')).toBe(true);
      expect(within(r).getByRole('checkbox', { name: 'Boycott' })).toBeTruthy();
    }
  });

  it('FR-576 FR-171 a step and the boycott send setTradePolicy; the step pressed is the policy ordered, and the deal prices follow', () => {
    openBoard(withConsulate(start(), ARVELIA));
    openList();
    fireEvent.click(step(ARVELIA, '25%'));
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 25, boycott: false }]);
    expect(step(ARVELIA, '25%').getAttribute('aria-pressed')).toBe('true');
    expect(step(ARVELIA, 'None').getAttribute('aria-pressed')).toBe('false');
    // The step in force again: nothing to send
    fireEvent.click(step(ARVELIA, '25%'));
    expect(submitted).toHaveLength(1);
    fireEvent.click(boycott(ARVELIA));
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 25, boycott: true });
    expect(boycott(ARVELIA).checked).toBe(true);
    fireEvent.click(boycott(ARVELIA));
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 25, boycott: false });
    // As in FR-394, the trade phase will find it: Arvelia's coal at the board price plus 25% (Details sit under the Board)
    openTab('Board');
    expect(text(within(within(panel()).getByTestId('detail-row-coal')).getByTestId('deal-price'))).toBe('Arvelia charges $125 with our 25%');
  });

  // M18c review round: the help was each step's tooltip only, with "Point at a step to see what it does." in the intro
  it('FR-576 FR-395 what the pressed step does is a line under the steps, as Diplomacy\'s subsidy help, and the pressed step\'s description', () => {
    openBoard(withConsulate(start(), ARVELIA));
    openList();
    expect(panel().textContent).not.toMatch(/Point at a step/);
    const help = () => text(within(policyRow(ARVELIA)).getByTestId('subsidy-help'));
    expect(help()).toBe('No subsidy: we trade at the Board price.');
    expect(description(step(ARVELIA, 'None'))).toBe('No subsidy: we trade at the Board price.');
    expect(within(panel()).getAllByTestId('subsidy-help')).toHaveLength(5);
    fireEvent.click(step(ARVELIA, '25%'));
    expect(help()).toBe(step(ARVELIA, '25%').title);
    expect(help()).toMatch(/^Subsidy 25%: .*Arvelia pays us 25% less for our goods and charges us 25% more for its own\. In return it ranks us higher as a trading partner\.$/);
    expect(description(step(ARVELIA, '25%'))).toBe(help());
    expect(description(step(ARVELIA, 'None'))).toBe('');
  });

  it('FR-576 FR-162 a refused step is disabled and its reason stands under the steps, its description, as in Diplomacy; a boycott alone is open', () => {
    openBoard(start());
    openList();
    const five = step(ARVELIA, '5%');
    expect(five.disabled).toBe(true);
    expect(describedBy(five)).toBe('we need a consulate there first');
    expect(within(policyRow(ARVELIA)).getAllByTestId('reason').map(text)).toEqual(['5%, 10%, 25%, 50%, 75%, 100%: we need a consulate there first']);
    expect(step(ARVELIA, 'None').disabled).toBe(false);
    expect(boycott(ARVELIA).disabled).toBe(false);
    fireEvent.click(five);
    expect(submitted).toEqual([]);
    fireEvent.click(boycott(ARVELIA));
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 0, boycott: true }]);
  });

  it('FR-576 FR-1073 Diplomacy keeps its own trade policy controls (subsidy steps, Boycott), and they start at the order the tab sent', () => {
    const view = openBoard(withConsulate(start(), ARVELIA));
    openList();
    fireEvent.click(step(ARVELIA, '50%'));
    view.unmount();

    act(() => useGameStore.setState({ isMarketOpen: false, isDiplomacyOpen: true }));
    render(<DiplomacyModal />);
    const diplomacy = screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
    fireEvent.click(within(within(diplomacy).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name: 'Trade' }));
    // FR-1107: our own side's tiles (subsidy steps, Boycott); the map shows the order the tab sent, and the step in force
    // applied there sends nothing
    const band = within(within(diplomacy).getByTestId('our-orders-band'));
    for (const label of ['No subsidy', 'Subsidy 50%', 'Boycott']) expect(band.getByTestId(`action-${label}`)).toBeTruthy();
    expect(band.queryByRole('button', { name: 'Set policy' })).toBeNull();
    const arvelia = within(within(diplomacy).getByRole('group', { name: /map$/ })).getByRole('button', { name: /^Arvelia,/ });
    expect(arvelia.getAttribute('aria-label')).toBe('Arvelia, subsidy 50%');
    const before = submitted.length;
    fireEvent.click(band.getByTestId('action-Subsidy 50%'));
    fireEvent.click(arvelia);
    expect(submitted.length).toBe(before);
    expect(text(band.getByTestId('armed-hint'))).toBe('Subsidy 50% is already in force with Arvelia.');
  });
});

describe('FR-579 the Trade policies map', () => {
  const countryButton = (name: string) => within(policyMap()).getByRole('button', { name });
  const marker = (id: string) => within(policyMap()).getByTestId(`policy-marker-${id}`);

  it('FR-579 opens the SVG map with the first eligible landed country selected; the player’s country is drawn but has no selection control', () => {
    openBoard(start());
    openTab('Trade policies');

    expect(policyView('Map').getAttribute('aria-pressed')).toBe('true');
    expect(policyView('List').getAttribute('aria-pressed')).toBe('false');
    expect(policyMap().localName).toBe('svg');
    const buttons = within(policyMap()).getAllByRole('button');
    expect(buttons).toHaveLength(5);
    expect(within(policyMap()).getAllByRole('button', { pressed: true })).toEqual([countryButton('Valdoria, subsidy 0%')]);
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(N2)]);
    expect(text(within(policyRow(N2)).getByRole('rowheader'))).toBe('Valdoria');

    const ownLand = policyMap().querySelector(`[data-country="${N1}"]`)!;
    const ownLabel = policyMap().querySelector(`[data-annotation-for="${N1}"]`)!;
    expect(ownLabel.querySelector('text')?.textContent).toBe('Testland');
    expect(ownLabel.querySelector('svg[data-testid="nation-flag"]')).not.toBeNull();
    expect(ownLand.querySelector('[fill="var(--color-nation-1)"]:is(path, polygon, rect)')).not.toBeNull();
    expect(within(policyMap()).queryByRole('button', { name: /Testland/ })).toBeNull();
    expect(within(policyMap()).queryByTestId(`policy-marker-${N1}`)).toBeNull();
    expect(ownLand.getAttribute('tabindex')).toBeNull();
    fireEvent.click(ownLand);
    expect(countryButton('Valdoria, subsidy 0%').getAttribute('aria-pressed')).toBe('true');
    expect(submitted).toEqual([]);
  });

  it('FR-579 clicking, Enter and Space select a country and update its pressed state and the bar', () => {
    openBoard(start());
    openTab('Trade policies');

    const arvelia = countryButton('Arvelia, subsidy 0%');
    expect(arvelia.getAttribute('aria-label')).toBe('Arvelia, subsidy 0%');
    expect(arvelia.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(arvelia);
    expect(arvelia.getAttribute('aria-pressed')).toBe('true');
    expect(countryButton('Valdoria, subsidy 0%').getAttribute('aria-pressed')).toBe('false');
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(ARVELIA)]);

    const sundmark = countryButton('Sundmark, subsidy 0%') as unknown as SVGElement;
    expect(sundmark.tabIndex).toBe(0);
    act(() => sundmark.focus());
    expect(document.activeElement).toBe(sundmark);
    fireEvent.keyDown(sundmark, { key: 'Enter' });
    expect(sundmark.getAttribute('aria-pressed')).toBe('true');
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(SUNDMARK)]);
    expect(document.activeElement).toBe(sundmark);

    const valdoria = countryButton('Valdoria, subsidy 0%') as unknown as SVGElement;
    act(() => valdoria.focus());
    expect(fireEvent.keyDown(valdoria, { key: ' ' })).toBe(false);
    expect(sundmark.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyUp(valdoria, { key: ' ' });
    expect(valdoria.getAttribute('aria-pressed')).toBe('true');
    expect(sundmark.getAttribute('aria-pressed')).toBe('false');
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(N2)]);
    expect(document.activeElement).toBe(valdoria);
    expect(submitted).toEqual([]);
  });

  it('FR-579 Tab and Shift+Tab move between the SVG country buttons in the dialog', () => {
    openBoard(start());
    openTab('Trade policies');

    const [first, second] = within(policyMap()).getAllByRole('button');
    act(() => first.focus());
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'Tab' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(policyView('List'));
  });

  it('FR-579 the selected country’s bar sends subsidy and boycott orders and the SVG changes from no fill to a quarter ring to a cross', () => {
    openBoard(withConsulate(start(), ARVELIA));
    openTab('Trade policies');
    fireEvent.click(countryButton('Arvelia, subsidy 0%'));

    const arc = () => marker(ARVELIA).querySelector('circle[stroke-dasharray]');
    const cross = () => within(marker(ARVELIA)).queryByTestId('boycott-cross');
    expect(arc()?.getAttribute('stroke-dasharray')).toBe('0 100');
    expect(cross()).toBeNull();
    expect(description(step(ARVELIA, 'None'))).toBe('No subsidy: we trade at the Board price.');

    fireEvent.click(step(ARVELIA, '25%'));
    const subsidy = { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 25, boycott: false };
    expect(submitted).toEqual([subsidy]);
    expect(countryButton('Arvelia, subsidy 25%').getAttribute('aria-pressed')).toBe('true');
    expect(arc()?.getAttribute('pathLength')).toBe('100');
    expect(arc()?.getAttribute('stroke-dasharray')).toBe('25 100');
    expect(cross()).toBeNull();
    const help = text(within(policyRow(ARVELIA)).getByTestId('subsidy-help'));
    expect(help).toMatch(/Arvelia pays us 25% less for our goods and charges us 25% more for its own/);
    expect(description(step(ARVELIA, '25%'))).toBe(help);

    fireEvent.click(boycott(ARVELIA));
    expect(submitted).toEqual([subsidy, { ...subsidy, boycott: true }]);
    expect(countryButton('Arvelia, boycott').getAttribute('aria-pressed')).toBe('true');
    expect(arc()).toBeNull();
    expect(cross()?.localName).toBe('path');
    expect(cross()?.getAttribute('d')).toMatch(/M.+[Ll].+M.+[Ll]/i);
    expect(boycott(ARVELIA).checked).toBe(true);

    fireEvent.click(boycott(ARVELIA));
    expect(submitted).toEqual([subsidy, { ...subsidy, boycott: true }, subsidy]);
    expect(countryButton('Arvelia, subsidy 25%').getAttribute('aria-pressed')).toBe('true');
    expect(arc()?.getAttribute('stroke-dasharray')).toBe('25 100');
    expect(cross()).toBeNull();
  });

  it('FR-579 the selected country’s bar visibly explains a refused step and sending is disabled', () => {
    openBoard(start());
    openTab('Trade policies');
    fireEvent.click(countryButton('Arvelia, subsidy 0%'));

    const five = step(ARVELIA, '5%');
    expect(five.disabled).toBe(true);
    expect(description(five)).toBe('we need a consulate there first');
    expect(within(policyRow(ARVELIA)).getAllByTestId('reason').map(text)).toEqual(['5%, 10%, 25%, 50%, 75%, 100%: we need a consulate there first']);
    fireEvent.click(five);
    expect(submitted).toEqual([]);
    expect(boycott(ARVELIA).disabled).toBe(false);
  });

  it('FR-579 List retains the full FR-576 list even if the first eligible country has no land, and Map restores the selected country', () => {
    const game = start();
    const landlessValdoria = game.provinces.filter((province) => province.ownerId === N2)
      .reduce((state, province) => transferProvince(state, province.id, N1), game);
    openBoard(landlessValdoria);
    openTab('Trade policies');

    expect(within(policyMap()).queryByRole('button', { name: /Valdoria/ })).toBeNull();
    expect(policyMap().querySelector(`[data-country="${N2}"]`)).toBeNull();
    expect(countryButton('Arvelia, subsidy 0%').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(countryButton('Sundmark, subsidy 0%'));

    fireEvent.click(policyView('List'));
    expect(policyView('List').getAttribute('aria-pressed')).toBe('true');
    expect(policyView('Map').getAttribute('aria-pressed')).toBe('false');
    expect(within(panel()).queryByRole('group', { name: 'Trade policy map' })).toBeNull();
    const rows = within(panel()).getAllByTestId(/^policy-row-/);
    expect(rows.map((r) => text(within(r).getByRole('rowheader')))).toEqual(['Valdoria', 'Arvelia', 'Sundmark', 'Lorran', 'Pellis']);
    fireEvent.click(boycott(N2));
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: true }]);

    fireEvent.click(policyView('Map'));
    expect(policyView('Map').getAttribute('aria-pressed')).toBe('true');
    expect(countryButton('Sundmark, subsidy 0%').getAttribute('aria-pressed')).toBe('true');
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(SUNDMARK)]);
  });
});

describe('FR-907 the tabs', () => {
  it('FR-907 FR-612 FR-1185 the four Board tabs (Market since J15), Details being no tab; the open tab is selected and alone in the Tab order; the panel is named by it', () => {
    openBoard(start());
    expect(within(dialog()).getByRole('tablist', { name: 'Board of Trade views' })).toBeTruthy();
    expect(tabs().map(text)).toEqual(['Board', 'Trade policies', 'Trade Book', 'Market']);
    expect(tabs().map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false']);
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(panel().getAttribute('aria-labelledby')).toBe(tab('Board').id);
    expect(tab('Board').getAttribute('aria-controls')).toBe(panel().id);
    // M18c review round: the panel is a Tab stop of its own, so the keyboard reaches a tab with nothing to focus in it
    expect(panel().tabIndex).toBe(0);
    openTab('Trade policies');
    expect(tabs().map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false']);
    expect(panel().dataset.testid).toBe('board-tab-policies');
    expect(within(dialog()).getByRole('tabpanel', { name: 'Trade policies' })).toBe(panel());
  });

  it('FR-907 Right and Left move to the next and the previous tab, wrapping; Home and End to the first and the last; the focus follows', () => {
    openBoard(start());
    const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k });
    act(() => tab('Board').focus());
    const expected: [string, string][] = [
      ['ArrowRight', 'Trade policies'],
      ['ArrowRight', 'Trade Book'],
      ['ArrowRight', 'Market'],
      ['ArrowRight', 'Board'],
      ['ArrowLeft', 'Market'],
      ['Home', 'Board'],
      ['End', 'Market'],
      ['ArrowLeft', 'Trade Book'],
      ['ArrowLeft', 'Trade policies'],
      ['ArrowLeft', 'Board'],
    ];
    for (const [k, name] of expected) {
      key(k);
      expect(tabs().filter((t) => t.getAttribute('aria-selected') === 'true').map(text), k).toEqual([name]);
      expect(document.activeElement, k).toBe(tab(name));
      expect(within(dialog()).getByRole('tabpanel', { name })).toBeTruthy();
    }
    // Another key does nothing
    key('ArrowDown');
    expect(document.activeElement).toBe(tab('Board'));
    // M18c review round: with Alt, Ctrl or Meta the key belongs to the browser (Alt+Left is Back)
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
      for (const k of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
        const event = fireEvent.keyDown(document.activeElement!, { key: k, [modifier]: true });
        expect(event, `${modifier} ${k}`).toBe(true);
        expect(document.activeElement, `${modifier} ${k}`).toBe(tab('Board'));
      }
    }
  });

  it('FR-907 each opening starts on the Board tab', () => {
    openBoard(start());
    openTab('Trade policies');
    act(() => useGameStore.getState().closeMarket());
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.getState().openMarket());
    expect(tab('Board').getAttribute('aria-selected')).toBe('true');
    expect(panel().dataset.testid).toBe('board-tab-board');
  });
});

describe('FR-612 Trade Book', () => {
  const region = (name: string) => within(panel()).getByRole('region', { name });
  const choices = (el: HTMLElement) => within(el).getAllByRole('option').map(text);
  const book = () => openTab('Trade Book');

  it('NR-040 keeps Repeat last turn’s trades on the existing views and hides the order in each information view', () => {
    openBoard(withConsulate(start(), ARVELIA));
    order({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 1 });
    act(() => useGameStore.getState().advanceTurn());
    const repeat = () => within(dialog()).queryByRole('button', { name: "Repeat last turn's trades" });
    expect(repeat()).toBeTruthy();
    book();
    expect(repeat()).toBeNull();
    openTab('Trade policies');
    expect(repeat()).toBeTruthy();
    const mode = within(panel()).getByRole('combobox', { name: 'Map mode' }) as HTMLSelectElement;
    for (const label of ['Relationships', 'Political status', 'Trade policies']) {
      const option = within(mode).getByRole('option', { name: label }) as HTMLOptionElement;
      fireEvent.change(mode, { target: { value: option.value } });
      expect(Boolean(repeat()), label).toBe(label === 'Trade policies');
    }
  });

  it('requires a positive bid in this round and withdraws access immediately on cancellation', () => {
    openBoard(withConsulate(start(), ARVELIA));
    book();
    expect(within(panel()).queryByRole('combobox')).toBeNull();
    expect(text(panel())).toMatch(/bid/i);
    order({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 1 });
    const current = region('Current turn 1');
    expect(choices(current)).toEqual(['Coal']);
    expect(text(current)).toMatch(/Our remaining holds\D*3/i);
    expect(text(current)).toMatch(/Arvelia\D*3 units/i);
    expect(text(current)).toMatch(/Sundmark\D*1 unit.*no consulate/i);
    const preferences = within(current).getAllByRole('list', { name: 'Seller preference' });
    expect(within(preferences[0]).getAllByRole('listitem').map(text)).toEqual(['Valdoria', 'Testland']);
    expect(within(panel()).queryByRole('region', { name: /Settled/ })).toBeNull();
    order({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 0 });
    expect(within(current).queryByRole('combobox')).toBeNull();
    expect(text(panel())).not.toMatch(/Arvelia|Seller preference/);
  });

  it('FR-1230 "Our remaining holds" counts the bids only: an offer of all 4 holds leaves the 3 a 1-unit bid leaves', () => {
    openBoard(setWarehouse(withConsulate(start(), ARVELIA), N1, { clothing: 4 }));
    book();
    order({ kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 4 });
    order({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 1 });
    expect(text(region('Current turn 1'))).toMatch(/Our remaining holds\D*3\b/i);
  });

  it('scopes an unfilled prior bid, offers and encounters to the viewer, commodity and turn', () => {
    const base = start();
    const game: GameState = { ...base, turn: 4, market: { ...marketOf(base),
      orders: { [N1]: { buy: { timber: 1 }, sell: {} } },
      lastOrders: {
        [N1]: { buy: { wool: 1, coal: 2 }, sell: { timber: 3 } },
        [N2]: { buy: { coal: 2 }, sell: { wool: 4, timber: 17 } },
      },
    } };
    openBoard(game);
    const purchase = { type: 'goods-bought', nationId: N1, commodity: ResourceType.Coal, amount: 1, price: 100, cost: 100, counterpartyId: ARVELIA } as const;
    act(() => useGameStore.setState({ eventLog: [
      { turn: 2, year: 1815, events: [{ ...purchase, amount: 91 }] },
      { turn: 3, year: 1815, events: [purchase, { ...purchase, nationId: N2, amount: 92 }, { ...purchase, commodity: ResourceType.Timber, amount: 93 },
        { ...purchase, counterpartyId: N2, amount: 94 },
        { type: 'offer-missed', nationId: N1, counterpartyId: SUNDMARK, commodity: ResourceType.Coal, amount: 1, reason: 'no-hold' }] },
    ] }));
    book();
    expect(choices(region('Current turn 4'))).toEqual(['Timber']);
    const settled = region('Settled turn 3');
    expect(choices(settled).sort()).toEqual(['Coal', 'Wool']);
    const select = within(settled).getByRole('combobox', { name: 'Commodity' });
    fireEvent.change(select, { target: { value: 'wool' } });
    expect(text(settled)).toMatch(/Valdoria\D*4 units/);
    expect(text(within(settled).getByRole('list', { name: 'Bidding Great Powers' }))).toBe('Testland');
    fireEvent.change(select, { target: { value: 'coal' } });
    expect(within(within(settled).getByRole('list', { name: 'Bidding Great Powers' })).getAllByRole('listitem').map(text)).toEqual(['Testland', 'Valdoria']);
    expect(text(settled)).toMatch(/Bought 1 Coal from Arvelia/);
    expect(text(settled)).toMatch(/Sundmark wanted to sell us 1 Coal \(no free hold\)/);
    expect(readable(settled)).not.toMatch(/91|92|93|94|17|preference|remaining holds/i);
    const before = readable(settled);
    act(() => useGameStore.setState({ game: setPair({ ...game, minorNations: game.minorNations.map(m => ({ ...m, colonyOf: N2 })) }, N1, ARVELIA, { points: 80 }) }));
    expect(readable(settled)).toBe(before);
    act(() => useGameStore.setState({ eventLog: [] }));
    expect(text(settled)).toContain('Deal Book report unavailable for this turn.');
    expect(text(settled)).not.toMatch(/Bought 1 Coal|Sundmark wanted to sell/);
    expect(within(within(settled).getByRole('list', { name: 'Bidding Great Powers' })).getAllByRole('listitem').map(text)).toEqual(['Testland', 'Valdoria']);
    act(() => useGameStore.setState({ game: { ...game, market: { ...marketOf(game), lastOrders: undefined } } }));
    expect(within(panel()).queryByRole('region', { name: /Settled/ })).toBeNull();
    expect(submitted).toEqual([]);
  });

  it('FR-612 keeps the settled page until End Turn when our current subsidy changes Arvelia’s preference', () => {
    const game = setPair(withConsulate(start(), ARVELIA), N2, ARVELIA, { consulates: [N2] });
    openBoard({ ...game, nations: game.nations.map(nation => ({ ...nation, controller: 'human' })) });
    // Both powers bid for two of Arvelia's three Coal each round; the preferred power receives two.
    const bothBid = () => {
      const bid = { kind: 'buyCommodity', commodity: ResourceType.Coal, amount: 2 } as const;
      act(() => useGameStore.setState({ game: applyOrder(now(), { ...bid, nationId: N2 }) }));
      order({ ...bid, nationId: N1 });
    };
    const arveliaPreference = () => {
      const current = region(`Current turn ${now().turn}`);
      const seller = within(current).getByText(/Arvelia.*3 units/).closest('li')!;
      const preference = within(seller).getByRole('list', { name: 'Seller preference' });
      return within(preference).getAllByRole('listitem').map(text);
    };
    bothBid();
    act(() => useGameStore.getState().advanceTurn());
    bothBid();
    book();
    expect(arveliaPreference()).toEqual(['Valdoria', 'Testland']);
    const settled = readable(region('Settled turn 1'));
    expect(settled).toContain('Bought 1 Coal from Arvelia');

    order({ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 25, boycott: false });
    expect(arveliaPreference()).toEqual(['Testland', 'Valdoria']);
    expect(readable(region('Settled turn 1'))).toBe(settled);
    expect(within(panel()).queryByRole('region', { name: 'Settled turn 2' })).toBeNull();

    act(() => useGameStore.getState().advanceTurn());
    expect(within(panel()).queryByRole('region', { name: 'Settled turn 1' })).toBeNull();
    expect(text(region('Settled turn 2'))).toContain('Bought 2 Coal from Arvelia');
  });

  it('NR-040 has identical text and accessible names on Normal and Demo around a rival private reservation, bid and boycott', () => {
    const base = start();
    const game: GameState = { ...base, market: { ...marketOf(base), orders: { [N1]: { sell: {}, buy: { coal: 1 } } } } };
    openBoard(game);
    book();
    const expected = readable(dialog());
    const boycottIntent = { id: 'private', turn: 1, nationId: N2, targetId: ARVELIA, kind: 'trade-policy', boycott: true, subsidyPercent: 0 };
    for (const difficulty of ['normal', 'demo'] as const) {
      const changed = setTreasury(game, N2, 73);
      act(() => useGameStore.setState({ game: { ...changed, difficulty, intents: [boycottIntent],
        market: { ...marketOf(game), orders: { ...marketOf(game).orders, [N2]: { buy: { coal: 3 }, sell: { wool: 1 } } } },
      } }));
      expect(readable(dialog())).toBe(expected);
    }
    expect(submitted).toEqual([]);
  });

  it('keeps the Two islands world market without a Trade Book', () => {
    openBoard(newGame({ seed: 1, world: 'two-islands' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Trade Book' })).toBeNull();
  });
});
