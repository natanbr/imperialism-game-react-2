// @vitest-environment jsdom
// FR-750 (roadmap IS-29): the colony boycott in the Diplomacy screen's trade policy, toward the other Great Power only.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { Toasts } from '@/components/Toasts';
import { useGameStore } from '@/store/rootStore';
import { newGame, pairKey, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();
afterEach(cleanup);

const N1 = 'nation-1';
const N2 = 'nation-2';
let submitted: Order[] = [];

function openDiplomacy(state: GameState) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => { submitted.push(order); return submitOrder(order); } });
  return render(<><DiplomacyModal /><Toasts /></>);
}

const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const country = (name: string) => {
  const us = within(within(dialog()).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name: 'Testland' });
  if (us.getAttribute('aria-selected') !== 'true') fireEvent.click(us);
  const shown = within(dialog()).queryByRole('tabpanel', { name });
  if (shown) return shown;
  // FR-1101 (card Q-24): on our own side a click on the map picks the country our orders go to
  const map = within(dialog()).getByRole('group', { name: /map$/ });
  fireEvent.click(within(map).getByRole('button', { name: new RegExp(`^${name},`) }));
  return within(dialog()).getByRole('tabpanel', { name });
};
const policy = (name: string) => {
  const screens = within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' });
  const tab = within(screens).getByRole('tab', { name: 'Trade' });
  if (tab.getAttribute('aria-selected') !== 'true') fireEvent.click(tab);
  return within(within(country(name)).getByRole('group', { name: 'Trade policy' }));
};
const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const pressed = (el: HTMLElement) => el.getAttribute('aria-pressed') === 'true';

// FR-1073: the trade policy is a row of toggles that send their order at once (no Set policy); the colony boycott is
// one of them, toward the other Great Power only.
describe('FR-750 the colony boycott in the trade policy', () => {
  it('FR-750 toward the other Great Power: a Colony boycott toggle and its line; it sends the colony boycott at once', () => {
    openDiplomacy(start());
    const toggle = () => policy('Valdoria').getByRole('button', { name: 'Colony boycott' });
    expect(pressed(toggle())).toBe(false);
    expect(text(policy('Valdoria').getByTestId('colony-boycott-help'))).toBe(
      'Colony boycott (free): at End Turn Valdoria loses the land it bought in our colonies, with no refund, and goes on losing any while it stands.'
    );
    fireEvent.click(toggle());
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: false, colonyBoycott: true });
    expect(pressed(toggle())).toBe(true);
    expect(within(country('Valdoria')).queryAllByTestId('ordered').map(text)[0]).toMatch(/^Trade policy: no subsidy, colony boycott/);
    // A subsidy step afterwards keeps it (the order leaves the field out, so the colony boycott stands)
    fireEvent.click(policy('Valdoria').getByRole('button', { name: 'Subsidy 5%' }));
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 5, boycott: false });
    expect(pressed(toggle())).toBe(true);
    expect(within(country('Valdoria')).queryAllByTestId('ordered').map(text)[0]).toMatch(/^Trade policy: subsidy 5%, colony boycott/);
  });

  it('FR-750 lifting a standing colony boycott reads ", no colony boycott" in the ordered line', () => {
    openDiplomacy(setPair(start(), N1, N2, { colonyBoycotts: [N1] }));
    fireEvent.click(policy('Valdoria').getByRole('button', { name: 'Colony boycott' }));
    expect(submitted.at(-1)).toMatchObject({ colonyBoycott: false });
    expect(within(country('Valdoria')).queryAllByTestId('ordered').map(text)[0]).toMatch(/^Trade policy: no subsidy, no colony boycott/);
  });

  it('FR-750 toward a minor there is no colony boycott toggle', () => {
    openDiplomacy(start());
    expect(policy('Arvelia').queryByRole('button', { name: 'Colony boycott' })).toBeNull();
    expect(policy('Arvelia').queryByTestId('colony-boycott-help')).toBeNull();
  });

  it('FR-750 a standing colony boycott shows pressed, and as a treaty chip on both sides', () => {
    const s = setPair(start(), N1, N2, { colonyBoycotts: [N1] });
    expect(s.diplomacy[pairKey(N1, N2)].colonyBoycotts).toEqual([N1]);
    openDiplomacy(s);
    expect(pressed(policy('Valdoria').getByRole('button', { name: 'Colony boycott' }))).toBe(true);
    const chips = within(within(within(dialog()).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name: 'Valdoria' }))
      .getAllByTestId('treaty').map(text);
    expect(chips).toContain('Our colonies boycott them');
    cleanup();
    openDiplomacy(setPair(start(), N1, N2, { colonyBoycotts: [N2] }));
    const theirs = within(within(within(dialog()).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name: 'Valdoria' }))
      .getAllByTestId('treaty').map(text);
    expect(theirs).toContain('Their colonies boycott us');
  });
});
