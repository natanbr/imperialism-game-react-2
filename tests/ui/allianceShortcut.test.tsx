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
const land = (id: string) => map().querySelector(`[data-country="${id}"]`) as HTMLElement;
const shortcut = () => within(dialog()).queryByRole('button', { name: 'Propose alliance' });
const showScreen = (name: string) =>
  fireEvent.click(within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name }));

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

// FR-1107: the shortcut now picks the Alliance overture on our side; the next click on a Great Power on the map sends it
describe('FR-1095 Propose alliance from the map', () => {
  it('Propose alliance picks the Alliance overture; a Great Power clicked on the map gets it', () => {
    open();
    fireEvent.click(shortcut()!);
    expect(shortcut()!.getAttribute('aria-pressed')).toBe('true');
    expect(land(N2).getAttribute('data-armed')).toBe('ok');
    fireEvent.click(land(N2));
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'alliance', targetId: N2 }]);
    // Ordered for this End Turn: picked again, the map refuses Valdoria with its reason
    fireEvent.click(shortcut()!);
    expect(land(N2).getAttribute('data-armed')).toBe('refused');
    expect(land(N2).getAttribute('aria-description')).toMatch(/^Alliance: ./);
  });

  it('refused toward a minor nation and while allied: the map says why, the click does nothing (FR-1143) and nothing is sent', () => {
    open(setPair(start(), N1, N2, { alliance: true }));
    fireEvent.click(shortcut()!);
    expect(land(N2).getAttribute('data-armed')).toBe('refused');
    expect(land(ARVELIA).getAttribute('data-armed')).toBe('refused');
    fireEvent.click(land(ARVELIA));
    expect(submitted).toEqual([]);
    expect(within(dialog()).getByTestId('armed-hint').textContent).toBe('Alliance: click a country on the map to apply it. Escape, or the tile again, puts it down.');
  });

  it('the Diplomatic overtures screen keeps only its Alliance tile', () => {
    open();
    showScreen('Diplomatic');
    expect(shortcut()).toBeNull();
    expect(within(dialog()).getByTestId('action-Alliance')).toBeTruthy();
  });
});
