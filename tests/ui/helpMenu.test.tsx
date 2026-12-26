// @vitest-environment jsdom
// J20 (FR-1260, FR-1261; the original's "Help" menu, live Easy pass docs/report/original-comparison-2026-12-11/original/easy/
// e26): one menu in the side pane (FR-1401; it was in the top bar) that groups the screens we already have: Advice, Tips, Newspaper, Deal Book, Battle Report,
// Status.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useGameStore } from '@/store/rootStore';
import type { TurnReport } from '@/store/gameSlice';
import type { GameEvent } from '@/engine';
import type { BattleReport } from '@/types/Battle';
import type { GameState } from '@/types/GameState';
import { N1, N2 } from '../engine/fixtures';
import { continent } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';
import { PaneRows } from './pane';

failOnActWarnings();

const ITEMS = ['Advice', 'Tips', 'Newspaper', 'Deal Book', 'Battle Report', 'Status', 'Warehouse', 'Capital'];

function show(state: GameState, events: GameEvent[] = []) {
  const report: TurnReport = { turn: 1, year: 1815, events };
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, eventLog: events.length ? [report] : [] });
  render(<PaneRows />);
}
const help = () => screen.getByRole('button', { name: 'Help' });
const menu = () => screen.getByRole('menu', { name: 'Help' });
const item = (name: string) => within(menu()).getByRole('menuitem', { name });
const store = () => useGameStore.getState();

const warOnUs = { type: 'war-declared', nationId: N2, targetId: N1, startsTurn: 2 } as GameEvent;
/** A battle Testland fought (FR-232's `battlesFoughtBy` reads attackers and defender). */
const battle = { type: 'battle-resolved', nationId: N2, attackerIds: [N2], defenderId: N1, provinceTaken: false, regiments: [] } as unknown as GameEvent;

describe('FR-1260 one help menu', () => {
  it('FR-1260 FR-1401 "Help" opens a menu of the six entries in the original\'s order, then our Warehouse and Capital; it closes when one is chosen', () => {
    show(continent());
    expect(help().getAttribute('aria-haspopup')).toBe('menu');
    expect(help().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(help());
    expect(help().getAttribute('aria-expanded')).toBe('true');
    expect(within(menu()).getAllByRole('menuitem').map(text)).toEqual(ITEMS);
    fireEvent.click(item('Deal Book'));
    expect(store().isDealBookOpen).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(help().getAttribute('aria-expanded')).toBe('false');
  });

  it('FR-1260 Tips is How to play, Newspaper the Imperial Times, Status the Stats dialog', () => {
    show(continent());
    fireEvent.click(help());
    fireEvent.click(item('Tips'));
    expect(store().isHowToPlayOpen).toBe(true);
    fireEvent.click(help());
    fireEvent.click(item('Newspaper'));
    expect(store().isImperialTimesOpen).toBe(true);
    fireEvent.click(help());
    fireEvent.click(item('Status'));
    expect(screen.getByRole('dialog', { name: 'Status' })).toBeTruthy();
  });

  it('FR-1260 with no advice and no battle last turn, Advice and Battle Report are disabled with their reason, and do nothing', () => {
    show(continent());
    fireEvent.click(help());
    const advice = item('Advice');
    expect(advice.getAttribute('aria-disabled')).toBe('true');
    expect(advice.getAttribute('title')).toBe('No advice from our ministers this turn');
    const battleReport = item('Battle Report');
    expect(battleReport.getAttribute('aria-disabled')).toBe('true');
    expect(battleReport.getAttribute('title')).toBe('No battle of ours last turn');
    fireEvent.click(advice);
    fireEvent.click(battleReport);
    expect(store().isImperialTimesOpen).toBe(false);
    expect(store().battleQueue).toEqual([]);
    expect(menu()).toBeTruthy();
  });

  it('FR-1260 Advice opens the Imperial Times, where the ministers\' advice is; Battle Report shows last turn\'s battles of ours again', () => {
    show(continent(), [warOnUs, battle]);
    fireEvent.click(help());
    expect(item('Advice').getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(item('Advice'));
    expect(store().isImperialTimesOpen).toBe(true);
    act(() => store().closeImperialTimes());
    fireEvent.click(help());
    fireEvent.click(item('Battle Report'));
    expect(store().battleQueue).toEqual([battle as unknown as BattleReport]);
  });
});

describe('FR-1261 the menu by keyboard', () => {
  it('FR-1261 Enter opens it on the first item; Down and Up move and wrap, Home and End jump; Escape closes it, the focus back on Help', () => {
    show(continent());
    help().focus();
    fireEvent.keyDown(help(), { key: 'Enter' });
    expect(document.activeElement).toBe(item('Advice'));
    // disabled items stay focusable (aria-disabled), so the keys skip none
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item('Tips'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(item('Capital'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item('Advice'));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(item('Capital'));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(item('Advice'));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(help());
  });

  it('FR-1261 Up opens it on the last item, Down on the first; Enter on an item chooses it; Tab closes the menu', () => {
    show(continent());
    help().focus();
    fireEvent.keyDown(help(), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(item('Capital'));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    fireEvent.keyDown(help(), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item('Advice'));
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.keyDown(help(), { key: ' ' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(store().isHowToPlayOpen).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('FR-1261 a chosen screen opens with the focus on Help, so closing it by Escape returns the focus there', () => {
    show(continent());
    help().focus();
    fireEvent.keyDown(help(), { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(item('Status'));
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    const stats = screen.getByRole('dialog', { name: 'Status' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.keyDown(stats, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Status' })).toBeNull();
    expect(document.activeElement).toBe(help());
  });
});
