// @vitest-environment jsdom
// FR-1693 (owner 2026-12-30, "I like the way it was setup in original game"; rules 06: "Orders persist: yes; revisit the
// screen only to change them" [M p68]): a trade stands until the player changes it. The store orders it again as each turn opens.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createGameStore } from '@/store/rootStore';
import { afterOrder, readStandingTrades, standingOrders, type StandingTrade } from '@/store/controls/standingTrades';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, SAVE_KEY } from '@/store/persistence';
import { computerOrders, newGame, tradeOrdersOf, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { N1, N2, setTreasury, setWarehouse, treasury } from '../engine/fixtures';

const buy = (commodity: string, amount: number): Order => ({ kind: 'buyCommodity', nationId: N1, commodity: commodity as TradeCommodity, amount });
const sell = (commodity: string, amount: number): Order => ({ kind: 'sellCommodity', nationId: N1, commodity: commodity as TradeCommodity, amount });
const stand = (side: 'buy' | 'sell', commodity: string, amount: number): StandingTrade => ({ side, commodity: commodity as TradeCommodity, amount });
const continent = () => newGame({ seed: 1, world: 'continent' });

function play(game: GameState = continent()) {
  vi.useFakeTimers();
  const store = createGameStore({ game });
  const give = (...orders: Order[]) => orders.forEach((o) => expect(store.getState().submitOrder(o)).toEqual({ ok: true }));
  /** End Turn as the HUD does it; no consulate here, so no Offer Sheet waits. */
  const endTurn = () => {
    const { turn } = store.getState().game;
    store.getState().endTurn();
    vi.advanceTimersByTime(1000);
    expect([store.getState().pendingTurn, store.getState().game.turn]).toEqual([null, turn + 1]);
  };
  return { store, give, endTurn, trades: () => tradeOrdersOf(store.getState().game, N1) };
}
afterEach(() => void vi.useRealTimers());

describe('FR-1693 trades stand until changed', () => {
  it('a purchase and a sale nobody took are ordered again on each next turn, as the player\'s own logged orders', () => {
    const { store, give, endTurn, trades } = play(setWarehouse(continent(), N1, { armaments: 3 }));
    give(buy('paper', 2), sell('armaments', 3));
    for (let i = 0; i < 3; i++) {
      endTurn();
      expect(trades()).toEqual({ buy: { paper: 2 }, sell: { armaments: 3 } });
    }
    expect(store.getState().ordersThisTurn).toEqual([buy('paper', 2), sell('armaments', 3)]);
    expect(store.getState().lastRejection).toBeNull();
  });

  it('a change stands from then on; 0 ends it; the other side takes its place', () => {
    const { give, endTurn, trades } = play(setWarehouse(continent(), N1, { steel: 3 }));
    give(buy('paper', 2), buy('oil', 1), buy('steel', 1));
    endTurn();
    give(buy('paper', 1), buy('oil', 0), buy('steel', 0), sell('steel', 2));
    endTurn();
    expect(trades()).toEqual({ buy: { paper: 1 }, sell: { steel: 2 } });
  });

  it('a turn places what stock and cash allow, never on credit; the rest is still wanted and placed once it can be', () => {
    const wanted = [stand('sell', 'steel', 4), stand('buy', 'paper', 3), stand('sell', 'fabric', 2)];
    let s = setTreasury(setWarehouse(continent(), N1, { steel: 1 }), N1, 700); // paper costs $300
    s = { ...s, nations: s.nations.map((n) => (n.id === N1 ? { ...n, warehouse: { ...n.warehouse, fabric: 0 } } : n)) };
    const price = s.market!.prices.paper!;
    expect(standingOrders(s, N1, wanted)).toEqual([sell('steel', 1), buy('paper', Math.floor(700 / price))]);
    expect(standingOrders(setTreasury(s, N1, 0), N1, wanted)).toEqual([sell('steel', 1)]);
    // Through the store: the steel is gone for one turn and back the next
    const { store, give, endTurn, trades } = play(setWarehouse(continent(), N1, { steel: 3 }));
    give(sell('steel', 3));
    store.setState({ game: { ...store.getState().game, market: { ...store.getState().game.market!, orders: {} } } });
    endTurn();
    expect(trades().sell).toEqual({});
    expect(store.getState().standingTrades).toEqual([stand('sell', 'steel', 3)]);
    store.setState({ game: setWarehouse(store.getState().game, N1, { steel: 2 }) });
    endTurn();
    expect(trades().sell).toEqual({ steel: 2 });
    expect(store.getState().standingTrades).toEqual([stand('sell', 'steel', 3)]);
  });

  it('the logged game replays to the same state, and the computer plans the turn the same way with or without a trade that stands', () => {
    const { store, give, endTurn } = play();
    give(buy('paper', 2));
    endTurn();
    const opened = store.getState().game;
    endTurn();
    expect(replaySession(store.getState())).toEqual(store.getState().game);
    // FR-497: the player's order of this turn is not read by the computer
    const without = { ...opened, market: { ...opened.market!, orders: { ...opened.market!.orders, [N1]: { buy: {}, sell: {} } } } };
    expect(computerOrders(opened)[N2]).toEqual(computerOrders(setTreasury(without, N1, treasury(opened, N1)))[N2]);
  });

  it('a save keeps them; a save from before them starts with this turn\'s orders; a malformed list too', () => {
    const { store, give } = play();
    give(buy('paper', 2));
    const saved = JSON.parse(JSON.stringify(saveOf(store.getState())));
    const load = (value: unknown) => {
      const slot = readSave({ getItem: (key) => (key === SAVE_KEY ? JSON.stringify(value) : null) });
      if (slot.kind !== 'usable') throw new Error(slot.kind);
      const next = createGameStore({ seed: 2 });
      next.getState().restoreGame(slot.save);
      return next.getState().standingTrades;
    };
    expect(load({ ...saved, standingTrades: [stand('sell', 'coal', 5)] })).toEqual([stand('sell', 'coal', 5)]);
    const { standingTrades, ...older } = saved;
    expect(standingTrades).toEqual([stand('buy', 'paper', 2)]);
    expect(load(older)).toEqual([stand('buy', 'paper', 2)]);
    expect(load({ ...saved, standingTrades: [{ side: 'both' }] })).toEqual([stand('buy', 'paper', 2)]);
    expect(readStandingTrades(undefined, continent(), N1)).toEqual([]);
  });

  it('a new game starts with none, and the World market of the old worlds keeps one-turn orders', () => {
    const { store, give } = play();
    give(buy('paper', 2));
    store.getState().startNewGame({ seed: 3 });
    expect(store.getState().standingTrades).toEqual([]);
    expect(standingOrders(newGame({ seed: 1, world: 'two-islands' }), N1, [stand('sell', 'lumber', 1)])).toEqual([]);
  });

  it('afterOrder leaves other orders and other goods alone', () => {
    const list = [stand('buy', 'paper', 2), stand('sell', 'steel', 1)];
    expect(afterOrder(list, { kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: 'minor-1' })).toBe(list);
    expect(afterOrder(list, sell('paper', 0))).toEqual(list);
    expect(afterOrder(list, buy('paper', 5))).toEqual([stand('buy', 'paper', 5), stand('sell', 'steel', 1)]);
  });
});
