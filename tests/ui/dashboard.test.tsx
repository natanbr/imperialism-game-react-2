// @vitest-environment jsdom
// M18a FR-562: the debug dashboard of the Demo level. A "Dashboard" button in the top bar, on Demo only, opens a dialog
// with one card per Great Power in its nation colour (FR-097) and a row of section buttons (Economy, Military, Trade,
// Diplomacy, Council, Bug report; no drop-downs): every nation's cash, stock, army, fleet, buy and sell orders, relations
// and Council forecast. "Details for bug reports" moves from the right pane into it on Demo; on every other level the
// pane keeps it and there is no Dashboard (NR-037). FR-497: the dashboard reads and never writes, so the computer's
// orders on a Demo game are the same with and without it open.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TopBar } from '@/components/HUD/TopBar';
import { HUD } from '@/components/HUD';
import { amountsText, dashboardCards, DASHBOARD_SECTIONS } from '@/components/HUD/dashboardView';
import { useGameStore } from '@/store/rootStore';
import { computerOrders, councilVote, newGame, regimentsOf, relationLevel, tradeOrdersOf, type Order } from '@/engine';
import { lastTradeOrdersOf } from '@/engine/market/partners';
import { money } from '@/components/gameText';
import { relationText } from '@/components/diplomacy/diplomacyView';
import { nationColor } from '@/styles/theme';
import type { GameState } from '@/types/GameState';
import { N1, N2, setTreasury } from '../engine/fixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';
import { chooseEntry, openMenu } from './pane';

failOnActWarnings();

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A cash no screen of a Normal game shows for the rival: only the dashboard reveals it. */
const RIVAL_CASH = 77_777;

/** A Demo game on the continent with the rival's cash set by hand: a number no Normal screen shows for the rival. */
function demoGame(difficulty: 'demo' | 'normal' = 'demo'): GameState {
  return setTreasury(newGame({ seed: 1, world: 'continent', difficulty }), N2, RIVAL_CASH);
}

function show(game: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
}

/**
 * Review M18a finding 1: a Demo game played through the real store, New game's Demo start then `turns` End Turns, so the
 * computer's orders are what advanceTurn plans (gameSlice.ts), not hand-written ones. On seed 1 Valdoria has bid and
 * offered by turn 4.
 */
function playedDemo(turns = 3): GameState {
  useGameStore.setState(useGameStore.getInitialState());
  useGameStore.getState().startNewGame({ seed: 1, difficulty: 'demo' });
  for (let i = 0; i < turns; i++) useGameStore.getState().advanceTurn();
  return useGameStore.getState().game;
}

const Screen = () => (
  <>
    <TopBar />
    <HUD />
  </>
);

/** FR-1401: the Dashboard is an entry of the pane's Game menu, on Demo only. */
const offersDashboard = () => openMenu('Dashboard').includes('Dashboard');
const openDashboard = () => {
  chooseEntry('Dashboard');
  return screen.getByRole('dialog', { name: 'Dashboard' });
};
const section = (dialog: HTMLElement, name: string) => {
  fireEvent.click(within(within(dialog).getByRole('group', { name: 'Dashboard sections' })).getByRole('button', { name }));
};
const card = (dialog: HTMLElement, nationId: string) => within(dialog).getByTestId(`dashboard-card-${nationId}`);

/** Freezes the state all the way down, so any write into it throws (ES modules run in strict mode). */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

describe('FR-562 the debug dashboard on the Demo level', () => {
  it('FR-562 FR-599 shows current credit debt and ignores the legacy debt field', () => {
    const game = setTreasury(demoGame(), N1, -80);
    const nations = game.nations.map(nation => nation.id === N1
      ? { ...nation, creditAccount: { limit: 200, saleReceipts: [] }, debt: 987 }
      : { ...nation, debt: 432 });
    const [player, rival] = dashboardCards({ ...game, nations }, N1);
    expect(player.sections.economy).toContainEqual({ term: 'Debt', value: '$80' });
    expect(rival.sections.economy.some(line => line.term === 'Debt')).toBe(false);
  });

  it('FR-562 on Demo the Game menu has a Dashboard entry that opens a dialog with one card per Great Power, each in its nation colour', () => {
    const game = demoGame();
    show(game);
    render(<Screen />);
    expect(offersDashboard()).toBe(true);
    const dialog = openDashboard();
    for (const nation of game.nations) {
      const c = card(dialog, nation.id);
      expect(text(c)).toContain(nation.name);
      expect(c.style.getPropertyValue('--nation-colour')).toBe(nationColor(nation.colorSlot));
      expect((within(c).getByTestId('nation-flag') as HTMLElement).style.color).toBe(nationColor(nation.colorSlot));
    }
    // The player's own card first, marked as ours
    expect(within(dialog).getAllByTestId(/^dashboard-card-/)[0].getAttribute('data-testid')).toBe(`dashboard-card-${N1}`);
    expect(text(card(dialog, N1))).toContain('(you)');
  });

  it('FR-562 section buttons, not drop-downs: Economy, Military, Trade, Diplomacy, Council, Bug report; Economy first, one pressed at a time', () => {
    show(demoGame());
    render(<Screen />);
    const dialog = openDashboard();
    const group = within(dialog).getByRole('group', { name: 'Dashboard sections' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map(text)).toEqual(['Economy', 'Military', 'Trade', 'Diplomacy', 'Council', 'Bug report']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false']);
    fireEvent.click(buttons[2]);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true', 'false', 'false', 'false']);
    expect(within(dialog).queryAllByRole('combobox')).toHaveLength(0);
    expect(within(dialog).queryAllByRole('listbox')).toHaveLength(0);
    expect(dialog.querySelectorAll('select, details')).toHaveLength(0);
    expect(DASHBOARD_SECTIONS.map((s) => s.label)).toEqual(['Economy', 'Military', 'Trade', 'Diplomacy', 'Council', 'Bug report']);
  });

  it("FR-562 Economy shows a rival's hidden cash and stock", () => {
    const game = demoGame();
    show(game);
    render(<Screen />);
    const dialog = openDashboard();
    const rival = text(card(dialog, N2));
    expect(rival).toContain(`Cash ${money(RIVAL_CASH)}`);
    expect(rival).toMatch(/Stock .*\d/);
    expect(text(card(dialog, N1))).toContain(`Cash ${money(game.nations.find((n) => n.id === N1)!.treasury)}`);
  });

  it("FR-562 Military shows a rival's army (regiments and strength) and every nation's fleet", () => {
    const game = demoGame();
    show(game);
    render(<Screen />);
    const dialog = openDashboard();
    section(dialog, 'Military');
    const rival = text(card(dialog, N2));
    expect(rival).toContain(`Regiments ${regimentsOf(game, N2).length}`);
    expect(rival).toMatch(/Strength \d/);
    expect(rival).toMatch(/Fleet /);
    // The Demo kit's Frigate (FR-561) is the player's
    expect(text(card(dialog, N1))).toMatch(/Fleet .*Frigate/);
    // The Economy section's lines are gone
    expect(rival).not.toContain('Cash');
  });

  // Review M18a finding 1: the computer plans its orders inside End Turn, so on the player's turn a rival has none in the
  // market yet; a "this turn: none" line read as if it would not trade. Its real data is last turn's orders.
  it("FR-562 Trade, in real play: a rival's buy and sell orders of last turn, and no 'this turn' line, as the computer decides at End Turn", () => {
    const game = playedDemo(3);
    const last = lastTradeOrdersOf(game, N2);
    // The precondition real play gives: the rival bid or offered last turn, and has nothing in this turn's market
    expect(amountsText(last.buy) !== 'none' || amountsText(last.sell) !== 'none').toBe(true);
    expect(tradeOrdersOf(game, N2)).toEqual({ buy: {}, sell: {} });
    render(<Screen />);
    const dialog = openDashboard();
    section(dialog, 'Trade');
    const rival = text(card(dialog, N2));
    expect(rival).toContain(`Buy last turn ${amountsText(last.buy)}`);
    expect(rival).toContain(`Sell last turn ${amountsText(last.sell)}`);
    expect(rival).toContain('This turn decided at End Turn');
    expect(rival).not.toContain('Buy this turn');
    expect(rival).not.toContain('Sell this turn');
  });

  it("FR-562 Trade: the player's own orders of this turn, as submitted through the store", () => {
    playedDemo(1);
    expect(useGameStore.getState().submitOrder({ kind: 'sellCommodity', nationId: N1, commodity: 'lumber', amount: 2 } as Order).ok).toBe(true);
    render(<Screen />);
    const dialog = openDashboard();
    section(dialog, 'Trade');
    const own = text(card(dialog, N1));
    expect(own).toContain('Sell this turn Lumber 2');
    expect(own).toContain('Buy this turn none');
    expect(own).not.toContain('decided at End Turn');
  });

  it("FR-562 Diplomacy shows each nation's relation with every other country; Council the forecast", () => {
    const game = demoGame();
    show(game);
    render(<Screen />);
    const dialog = openDashboard();
    section(dialog, 'Diplomacy');
    const player = game.nations.find((n) => n.id === N1)!;
    expect(text(card(dialog, N2))).toContain(`${player.name} ${relationText(relationLevel(game, N2, N1)!)}`);
    for (const minor of game.minorNations) expect(text(card(dialog, N1))).toContain(minor.name);

    section(dialog, 'Council');
    const vote = councilVote(game)!;
    const nominee = vote.nominees.find((n) => n.nationId === N1)!;
    expect(text(within(dialog).getByTestId('dashboard-council-forecast'))).toMatch(/^If it met now: /);
    expect(text(card(dialog, N1))).toContain(`Votes if it met now ${nominee.total}`);
  });

  it('FR-562 FR-476 the bug-report details sit in the dashboard on Demo, and no longer in the right pane', () => {
    const game = demoGame();
    show(game);
    render(<Screen />);
    // FR-1309: the groups sit in the pane's Help tab
    fireEvent.click(screen.getByTestId('hud-tab-help'));
    // The pane keeps Nation and Work in progress; Details for bug reports moved
    expect(screen.queryByRole('button', { name: 'Details for bug reports' })).toBeNull();
    expect(within(screen.getByTestId('hud-groups')).getAllByRole('heading', { level: 3 }).map(text)).toEqual(['Nation', 'Work in progress (0)']);
    const dialog = openDashboard();
    section(dialog, 'Bug report');
    const lines = within(dialog).getAllByTestId('hud-debug-line').map(text);
    expect(lines).toContain(`Seed: ${game.seed}`);
    expect(lines).toContain(`Nation: ${N1}`);
    expect(within(dialog).getByRole('button', { name: 'Copy details' })).not.toBeNull();
  });

  it('FR-562 Close and Escape close the dashboard', () => {
    show(demoGame());
    render(<Screen />);
    let dialog = openDashboard();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close dashboard' }));
    expect(screen.queryByRole('dialog', { name: 'Dashboard' })).toBeNull();
    dialog = openDashboard();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Dashboard' })).toBeNull();
    expect(dialog.isConnected).toBe(false);
  });
});

describe('NR-037 FR-562 the other levels are unchanged', () => {
  it('NR-037 on Normal: no Dashboard button, no rival cash anywhere, Details for bug reports still in the right pane', () => {
    show(demoGame('normal'));
    render(<Screen />);
    expect(offersDashboard()).toBe(false);
    fireEvent.click(screen.getByTestId('hud-tab-help'));
    expect(within(screen.getByTestId('hud-groups')).getAllByRole('heading', { level: 3 }).map(text)).toEqual([
      'Nation',
      'Work in progress (0)',
      'Details for bug reports',
    ]);
    // Every group open: still no rival cash
    for (const name of ['Nation', /^Work in progress/, 'Details for bug reports']) fireEvent.click(screen.getByRole('button', { name }));
    expect(document.body.textContent).not.toContain(money(RIVAL_CASH));
    expect(screen.queryByTestId(/^dashboard-card-/)).toBeNull();
  });
});

describe('FR-497 NR-037 the dashboard only reads', () => {
  // Review M18a finding 2: the property itself. Demo reveals numbers to the human screen only, so the computer plans the
  // same orders on a Demo state as on the same state on Normal: at the start and after three End Turns of real play.
  it('FR-497 NR-037 the computer orders of a Demo state equal those of the same state with difficulty "normal"', () => {
    for (const game of [newGame({ seed: 1, world: 'continent', difficulty: 'demo' }), playedDemo(3)]) {
      expect(game.difficulty).toBe('demo');
      const orders = computerOrders(game);
      expect(Object.keys(orders)).toEqual([N2]);
      expect(orders[N2].length, `turn ${game.turn}`).toBeGreaterThan(0);
      expect(computerOrders({ ...game, difficulty: 'normal' })).toEqual(orders);
    }
  });

  it('FR-497 the computer orders on a Demo game are identical with and without the dashboard open and its view called', () => {
    const game = demoGame();
    const snapshot = structuredClone(game);
    const before = computerOrders(structuredClone(game));
    deepFreeze(game);
    show(game);
    render(<Screen />);
    const dialog = openDashboard();
    for (const { label } of DASHBOARD_SECTIONS) section(dialog, label);
    for (const nation of game.nations) dashboardCards(game, nation.id);

    expect(useGameStore.getState().game).toBe(game);
    expect(useGameStore.getState().ordersThisTurn).toEqual([]);
    expect(game).toEqual(snapshot);
    expect(computerOrders(structuredClone(useGameStore.getState().game))).toEqual(before);
  });
});
