// @vitest-environment jsdom
// FR-1404, FR-1406, FR-1407, FR-1408, FR-1413 (owner 2026-12-25: follow the original's "way of doing things"): the order
// buttons keep their places whatever is selected, the waiting civilians are picked by their pictures, the four screens
// switch without the map in between, and "n" does not end the turn from the City.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Home from '@/page';
import { ScreenSwitch, showScreen } from '@/components/card/ScreenSwitch';
import { HudOrders } from '@/components/HUD/orders/HudOrders';
import { idleCivilians } from '@/components/nextCivilian';
import { HOW_TO_PLAY_SEEN_KEY } from '@/store/persistence';
import { useGameStore } from '@/store/rootStore';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const store = () => useGameStore.getState();
const open = () => {
  const s = store();
  return { transport: s.isTransportAllocationOpen, city: s.isCityOpen, trade: s.isMarketOpen, diplomacy: s.isDiplomacyOpen };
};

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

describe('FR-1406 the four screens switch directly', () => {
  it('one screen opens in place of another; the City stays under a screen opened from it, and shows again', () => {
    showScreen('transport');
    expect(open()).toEqual({ transport: true, city: false, trade: false, diplomacy: false });
    showScreen('trade');
    expect(open()).toEqual({ transport: false, city: false, trade: true, diplomacy: false });
    showScreen('diplomacy');
    expect(open()).toEqual({ transport: false, city: false, trade: false, diplomacy: true });
    showScreen('city');
    expect(open()).toEqual({ transport: false, city: true, trade: false, diplomacy: false });
    showScreen('transport');
    expect(open()).toEqual({ transport: true, city: true, trade: false, diplomacy: false });
    showScreen('city');
    expect(open()).toEqual({ transport: false, city: true, trade: false, diplomacy: false });
  });

  it('the four buttons in the order of the keys 1 to 4, the current one marked and doing nothing', () => {
    render(<ScreenSwitch current="trade" />);
    const buttons = within(screen.getByRole('group', { name: 'Screens' })).getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Transport orders', 'City', 'Board of Trade orders', 'Diplomacy orders']);
    expect(buttons.map((b) => b.getAttribute('aria-current'))).toEqual([null, null, 'page', null]);
    fireEvent.click(buttons[2]);
    expect(open().trade).toBe(false);
    fireEvent.click(buttons[3]);
    expect(open().diplomacy).toBe(true);
  });
});

describe('FR-1404 the orders under the mini map', () => {
  const actions = () => within(screen.getAllByRole('group')[0]).getAllByRole('button').map((b) => b.getAttribute('aria-label'));

  it('nothing selected: a picture per waiting civilian; a click selects it, and the four order buttons keep their places', () => {
    render(<HudOrders />);
    const idle = idleCivilians(store().game, store().activeNationId);
    const waiting = within(screen.getByTestId('waiting-civilians')).getAllByRole('button');
    expect(waiting).toHaveLength(idle.length);
    expect(waiting[0].getAttribute('aria-label')?.toLowerCase()).toContain(idle[0].type);
    const before = actions();
    fireEvent.click(waiting[1]);
    expect(store().selectedWorkerId).toBe(idle[1].id);
    expect(actions()).toHaveLength(before.length);
    expect(before).toHaveLength(4);
  });
});

describe('FR-1408 large monitors', () => {
  it('the pane and the dialogs grow with the window, and the windows still fill the screen', () => {
    const css = readFileSync('src/app/styles/tokens.css', 'utf8');
    const zooms = [...css.matchAll(/--ui-zoom: ([\d.]+);/g)].map((m) => Number(m[1]));
    expect(zooms[0]).toBe(1);
    expect(zooms).toEqual([...zooms].sort((a, b) => a - b));
    expect(css).toContain('--win-w: calc(100vw / var(--ui-zoom));');
  });
});

describe('FR-1413 the key "n" in the City', () => {
  it('does not end the turn while the City covers the map; back on the map it does', async () => {
    localStorage.clear();
    localStorage.setItem(HOW_TO_PLAY_SEEN_KEY, '1');
    render(<Home />);
    await act(async () => {});
    const turn = store().game.turn;
    act(() => store().openCity());
    fireEvent.keyDown(document.body, { key: 'n' });
    expect(store().game.turn).toBe(turn);
    act(() => store().closeCity());
    fireEvent.keyDown(document.body, { key: 'n' });
    await waitFor(() => expect(store().game.turn).toBe(turn + 1));
  });
});
