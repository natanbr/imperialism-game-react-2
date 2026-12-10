// @vitest-environment jsdom
// FR-1095 (roadmap H2, owner's card Q-23 "Both", 2026-12-10): Propose alliance one click from a Great Power chosen on the
// Diplomacy map, in the band's title row on every screen but Diplomatic overtures (its Alliance tile is there).
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });
let submitted: Order[] = [];

function open(state: GameState = start()) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => (submitted.push(order), submitOrder(order)) });
  return render(<DiplomacyModal />);
}

const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const map = () => within(dialog()).getByRole('group', { name: /map$/ });
const clickCountry = (id: string) => fireEvent.click(map().querySelector(`[data-country="${id}"]`) as HTMLElement);
const shortcut = () => within(dialog()).queryByRole('button', { name: 'Propose alliance' });

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

describe('FR-1095 Propose alliance from the map', () => {
  it('a Great Power clicked on the map offers Propose alliance; one click sends the alliance overture', () => {
    open();
    clickCountry(N2);
    expect(within(dialog()).getByTestId('band-title').textContent).toContain('Valdoria');
    fireEvent.click(shortcut()!);
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'alliance', targetId: N2 }]);
    // Ordered for this End Turn: the button is now refused, its reason beside it
    expect((shortcut() as HTMLButtonElement).disabled).toBe(true);
    expect(within(dialog()).getByTestId('alliance-shortcut-reason').textContent).not.toBe('');
  });

  it('none for a minor nation, none while allied, none on the Diplomatic overtures screen (its Alliance tile is there)', () => {
    open(setPair(start(), N1, N2, { alliance: true }));
    clickCountry(N2);
    expect(shortcut()).toBeNull();
    clickCountry(ARVELIA);
    expect(within(dialog()).getByTestId('band-title').textContent).toContain('Arvelia');
    expect(shortcut()).toBeNull();
  });

  it('the Diplomatic overtures screen keeps only its Alliance tile', () => {
    open();
    clickCountry(N2);
    fireEvent.click(within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name: 'Diplomatic overtures' }));
    expect(shortcut()).toBeNull();
    expect(within(dialog()).getByRole('button', { name: /^Alliance/ })).toBeTruthy();
  });
});
