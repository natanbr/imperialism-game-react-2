// @vitest-environment jsdom
// FR-751: the Diplomacy screen shows the world map above its two panes, as the original's Diplomacy screen does, in a
// Political status (default), Relationships or Information mode with that mode's key. FR-752: a click on a country of
// the map selects it in the country list and shows its details; the list's selection is outlined on the map; our own
// land is Home and selects nothing; the mode outlives a close.
import { describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const ARVELIA = 'minor-1';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });

function open(state: GameState = start()) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  return render(<DiplomacyModal />);
}

const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const map = () => within(dialog()).getByRole('group', { name: /^(Political status|Relationships|Information) map$/ });
const land = (id: string) => map().querySelector(`[data-country="${id}"]`) as HTMLElement;
const selectedTab = () => within(dialog()).getByRole('tab', { selected: true });
const modeSelect = () => within(dialog()).getByRole('combobox', { name: 'Map' }) as HTMLSelectElement;

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState());
});

describe('FR-751 the world map in Diplomacy', () => {
  it('draws every country on a Political status map with its key, above the country list', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    expect(map()).toBeTruthy();
    expect(modeSelect().value).toBe('Political status');
    for (const id of ['nation-1', 'nation-2', 'minor-1', 'minor-2', 'minor-3', 'minor-4']) expect(land(id)).toBeTruthy();
    expect(land(N1).getAttribute('aria-label')).toBe('Testland, Home');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Peace, our offices there: Consulate');
    expect(within(dialog()).getByRole('group', { name: 'Political status key' })).toBeTruthy();
    const section = within(dialog()).getByRole('region', { name: 'World map' });
    const list = within(dialog()).getByRole('tablist', { name: 'Countries' });
    expect(section.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names each country with its flag, and shows an embassy and a colony in Political status', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const game = { ...s, minorNations: s.minorNations.map((m) => (m.id === 'minor-2' ? { ...m, colonyOf: 'nation-2' } : m)) };
    open(game);
    expect(map().querySelectorAll('[data-testid="nation-flag"]').length).toBe(6);
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Peace, our offices there: Consulate, Embassy');
    expect(land('minor-2').getAttribute('aria-label')).toBe('Sundmark, Empire · Colony of Valdoria');
  });

  it('switches to Relationships and Information, each with its own key', () => {
    open();
    fireEvent.change(modeSelect(), { target: { value: 'Relationships' } });
    expect(map().getAttribute('aria-label')).toBe('Relationships map');
    expect(within(dialog()).getByRole('group', { name: 'Relationships key' })).toBeTruthy();
    expect(land(ARVELIA).getAttribute('aria-label')).toMatch(/^Arvelia, Yellow/);
    fireEvent.change(modeSelect(), { target: { value: 'Information' } });
    expect(map().getAttribute('aria-label')).toBe('Information map');
    expect(within(dialog()).getByRole('group', { name: 'Information key' })).toBeTruthy();
    expect(land(ARVELIA).getAttribute('aria-label')).toMatch(/^Arvelia, Military \w+, 1 province/);
    expect(land(N1).getAttribute('aria-label')).toMatch(/^Testland, Home, Our forces, \d+ provinces, Industry /);
  });

  it('keeps the chosen mode after a close', () => {
    open();
    fireEvent.change(modeSelect(), { target: { value: 'Relationships' } });
    act(() => useGameStore.setState({ isDiplomacyOpen: false }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.setState({ isDiplomacyOpen: true }));
    expect(modeSelect().value).toBe('Relationships');
  });
});

describe('FR-752 the map and the list select together', () => {
  it('a click on a country of the map selects it in the list and shows its details', () => {
    open();
    expect(selectedTab().getAttribute('aria-labelledby')).toBeTruthy();
    expect(within(dialog()).getByRole('tabpanel', { name: 'Valdoria' })).toBeTruthy();
    fireEvent.click(land('minor-3'));
    expect(within(dialog()).getByRole('tabpanel', { name: 'Lorran' })).toBeTruthy();
    expect(land('minor-3').getAttribute('aria-pressed')).toBe('true');
    expect(land('nation-2').getAttribute('aria-pressed')).toBe('false');
  });

  it('Enter on a focused country selects it too', () => {
    open();
    fireEvent.keyDown(land(ARVELIA), { key: 'Enter' });
    expect(within(dialog()).getByRole('tabpanel', { name: 'Arvelia' })).toBeTruthy();
  });

  it('a country chosen in the list is the one outlined on the map', () => {
    open();
    fireEvent.click(within(dialog()).getByRole('tab', { name: 'Sundmark' }));
    expect(land('minor-2').getAttribute('aria-pressed')).toBe('true');
    const outline = map().querySelector('path[fill="none"]');
    expect(outline?.getAttribute('d')).toBe(land('minor-2').querySelector('path')?.getAttribute('d'));
  });

  it('our own land is Home and not a button', () => {
    open();
    expect(land(N1).getAttribute('role')).toBe('img');
    fireEvent.click(land(N1));
    expect(within(dialog()).getByRole('tabpanel', { name: 'Valdoria' })).toBeTruthy();
  });
});
