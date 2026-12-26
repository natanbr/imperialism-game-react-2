// FR-1580 to FR-1584 (roadmap R3, "bank-warnings"): the bank's printed rate, its two warnings and its auction, against the
// numbers read off the original on Normal (docs/journal/task-capital-site-and-bank.md).
import { describe, expect, it } from 'vitest';
import { bankInterest, bankStep } from '@/engine/credit/settlement';
import { upkeepForecast, validateOrder } from '@/engine';
import { BOARD_ORDER } from '@/definisions/partnersMarket';
import { marketOf, priceOf } from '@/engine/market/market';
import { newGame } from '@/engine/newGame';
import type { Order } from '@/engine/orders/Order';
import type { GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState, OriginalRule } from '@/types/GameState';
import type { Nation } from '@/types/Nation';
import { readSave, saveOf, type SavedGame } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { deepFreeze, emptyWarehouse, N1, nationOf, setTreasury, setWarehouse, stockOf, treasury } from './fixtures';

const RULES: OriginalRule[] = ['open-credit', 'bank-warnings'];
// No army and a world market: nothing but the bank moves the treasury
const start = (cash: number, rules = RULES): GameState => setTreasury(emptyWarehouse(newGame({ seed: 1, world: 'two-islands', originalRules: rules }), N1), N1, cash);
const account = (state: GameState, patch: Partial<NonNullable<Nation['creditAccount']>>): GameState =>
  ({ ...state, nations: state.nations.map(n => n.id === N1 ? { ...n, creditAccount: { ...n.creditAccount!, ...patch } } : n) });
const settle = (state: GameState, ...orders: Order[]) => resolveTurn(deepFreeze(state), { [N1]: orders });
const eventsOf = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe('FR-1580 the interest is half the printed rate', () => {
  it.each([[698, 13, 46], [844, 14, 60], [625, 12, 38], [0, 15, 0], [1, 12, 1]])('$%i at "%i%%" costs $%i, as in the original', (debt, rate, amount) =>
    expect(bankInterest(debt, rate)).toBe(amount));

  it('the rate goes up a point each turn over the limit, holds within it and comes down below half of it', () => {
    const at = (rate: number | undefined, debt: number) => bankStep({ limit: 200, saleReceipts: [], ...(rate && { rate }) }, debt).rate;
    expect([at(undefined, 0), at(undefined, 200), at(undefined, 201), at(13, 500), at(20, 500)]).toEqual([12, 12, 13, 14, 20]);
    expect([at(15, 200), at(15, 101), at(15, 100), at(15, 0), at(13, 0)]).toEqual([15, 15, 14, 14, 12]);
  });

  it('within the limit there is no warning and the account stays plain', () => {
    const { state, events } = settle(start(-150));
    expect(eventsOf(events, 'credit-interest')).toEqual([{ type: 'credit-interest', nationId: N1, debt: 150, limit: 200, ratePercent: 6, amount: 9, printedRate: 12 }]);
    expect(eventsOf(events, 'bank-warning')).toEqual([]);
    expect(nationOf(state, N1).creditAccount).toEqual({ limit: 200, saleReceipts: [0] });
    expect(treasury(state, N1)).toBe(-159);
  });
});

describe('FR-1581, FR-1582 two warnings, then the auction', () => {
  it('plays the original\'s three turns: $46 at 13%, $60 at 14%, then five furniture gone and no interest', () => {
    const first = settle(setWarehouse(start(-698), N1, { furniture: 5, timber: 10 }));
    expect(eventsOf(first.events, 'bank-warning')).toEqual([{ type: 'bank-warning', nationId: N1, last: false, debt: 698 + 46, limit: 200 }]);
    expect(eventsOf(first.events, 'credit-interest')[0]).toMatchObject({ printedRate: 13, amount: 46 });
    expect(nationOf(first.state, N1).creditAccount).toMatchObject({ rate: 13, warnings: 1 });

    const second = settle(setTreasury(first.state, N1, -844));
    expect(eventsOf(second.events, 'bank-warning')).toEqual([{ type: 'bank-warning', nationId: N1, last: true, debt: 844 + 60, limit: 200 }]);
    expect(eventsOf(second.events, 'credit-interest')[0]).toMatchObject({ printedRate: 14, amount: 60 });
    expect(eventsOf([...first.events, ...second.events], 'forced-sale')).toEqual([]);

    // The trade phase takes the unsold furniture from $916 to $911 before the bank comes: 27.5% of it is $250
    const market = marketOf(second.state);
    const priced: GameState = { ...second.state, market: { ...market, prices: { ...market.prices, furniture: 916 } } };
    const { state, events } = settle(priced);
    expect(eventsOf(events, 'bank-auction')).toEqual([{ type: 'bank-auction', nationId: N1, debt: 904, proceeds: 1250, sold: [{ commodity: 'furniture', amount: 5 }] }]);
    expect(eventsOf(events, 'forced-sale')).toEqual([{ type: 'forced-sale', nationId: N1, commodity: 'furniture', amount: 5, price: 250, proceeds: 1250 }]);
    expect(eventsOf(events, 'bank-warning')).toEqual([]);
    expect(eventsOf(events, 'credit-interest')).toEqual([]);
    expect(treasury(state, N1)).toBe(1250 - 904);
    expect(stockOf(state, N1, 'timber')).toBe(10);
    // The rate it reached stays for the next debt, the warnings start again
    expect(nationOf(state, N1).creditAccount).toEqual({ limit: 200, saleReceipts: [0, 0, 0], rate: 15 });
  });

  it('a debt back within the limit takes the warnings back', () => {
    const first = settle(start(-500));
    const paid = settle(setTreasury(first.state, N1, -190));
    expect(nationOf(paid.state, N1).creditAccount).toEqual({ limit: 200, saleReceipts: [0, 0], rate: 13 });
    expect(eventsOf(settle(setTreasury(paid.state, N1, -500)).events, 'bank-warning').map(e => e.last)).toEqual([false]);
  });

  it('sells the dearest goods first and only until the debt is paid; one too large to pay is sold for again next turn', () => {
    const all = setWarehouse(account(start(-100000), { warnings: 2 }), N1, { timber: 3, furniture: 1, steel: 2 });
    const { state, events } = settle(all);
    const market = marketOf(all);
    const byPrice = [...BOARD_ORDER].filter(c => ['timber', 'furniture', 'steel'].includes(c)).sort((a, b) => priceOf(market, b) - priceOf(market, a));
    expect(eventsOf(events, 'forced-sale').map(e => e.commodity)).toEqual(byPrice);
    expect(eventsOf(events, 'credit-interest')).toHaveLength(1);
    expect(nationOf(state, N1).creditAccount?.warnings).toBe(2);
    const again = settle(emptyWarehouse(state, N1));
    expect(eventsOf(again.events, 'bank-auction')).toEqual([expect.objectContaining({ proceeds: 0, sold: [] })]);
  });
});

describe('FR-1583 a purchase may pass the limit', () => {
  const bid = (amount: number): Order => ({ kind: 'buyCommodity', nationId: N1, commodity: 'coal', amount } as Order);
  it('while buying power is left, a bid and nothing else', () => {
    const state = start(-166);
    expect(priceOf(marketOf(state), 'coal' as never)).toBeGreaterThan(34);
    expect(validateOrder(state, bid(4))).toEqual({ ok: true });
    expect(validateOrder(state, { kind: 'expandBuilding', nationId: N1, building: 'textileMill' } as Order).ok).toBe(false);
    expect(validateOrder(start(-200), bid(1))).toMatchObject({ ok: false, reason: 'insufficient-funds' });
    expect(validateOrder(start(-166, ['open-credit']), bid(4))).toMatchObject({ ok: false, reason: 'insufficient-funds' });
  });
});

describe('FR-1584 the forecast says what the bank will do', () => {
  it.each([[-150, undefined, undefined], [-500, undefined, 'first-warning'], [-500, 1, 'last-warning'], [-500, 2, 'auction']] as const)('cash %i after %s warnings: %s', (cash, warnings, action) => {
    const forecast = upkeepForecast(account(start(cash), warnings ? { warnings } : {}), N1);
    expect(forecast.bank?.action).toBe(action);
    expect(forecast.forcedSaleRisk).toBeUndefined();
  });
});

describe('older games and saves', () => {
  it('a game begun without the rule settles as before', () => {
    const { events } = settle(setWarehouse(start(-500, ['open-credit']), N1, { timber: 2 }));
    expect(eventsOf(events, 'bank-warning')).toEqual([]);
    expect(eventsOf(events, 'forced-sale')).toHaveLength(1);
    expect(eventsOf(events, 'credit-interest')[0]).toEqual({ type: 'credit-interest', nationId: N1, debt: 500, limit: 200, ratePercent: 6, amount: 30 });
  });

  it('the account is kept in the save, replays, and is refused when it could not be real', () => {
    const store = createGameStore({ seed: 5 });
    for (const commodity of BOARD_ORDER) store.getState().submitOrder({ kind: 'buyCommodity', nationId: N1, commodity, amount: 1 });
    store.getState().advanceTurn();
    store.getState().advanceTurn();
    expect(replaySession(store.getState())).toEqual(store.getState().game);
    const save = saveOf(store.getState());
    const kind = (patch: object, originalRules = save.game.originalRules) => {
      const nations = save.game.nations.map(n => n.id === N1 ? { ...n, creditAccount: { ...n.creditAccount!, ...patch } } : n);
      return readSave({ getItem: () => JSON.stringify({ ...save, game: { ...save.game, nations, originalRules } } as SavedGame) }).kind;
    };
    expect([kind({}), kind({ rate: 13, warnings: 1 }), kind({ rate: 20, warnings: 2 })]).toEqual(['usable', 'usable', 'usable']);
    expect([kind({ rate: 12 }), kind({ rate: 21 }), kind({ rate: 13.5 }), kind({ warnings: 3 }), kind({ warnings: 0 }), kind({ warnings: 1 }, ['open-credit'])]).toEqual(Array(6).fill('unusable'));
  });
});
