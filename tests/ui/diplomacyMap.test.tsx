// @vitest-environment jsdom
// FR-751 (in part replaced by FR-1067): the Diplomacy screen shows the world map, as the original's Diplomacy screen
// does; the map belongs to the chosen screen tab (Information by default) and its words follow that screen. FR-752: a
// click on a country of the map selects it in the country list and shows its details; the list's selection is
// outlined on the map; our own land is Home and selects nothing; the chosen screen outlives a close.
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
const map = () => within(dialog()).getByRole('group', { name: /^(Information|Diplomatic overtures|Foreign grants|Trade policies) map$/ });
const land = (id: string) => map().querySelector(`[data-country="${id}"]`) as HTMLElement;
const countries = () => within(dialog()).getByRole('tablist', { name: 'Countries' });
const selectedCountry = () => within(countries()).getByRole('tab', { selected: true });
const screenTab = (name: string) => within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name });

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState());
});

describe('FR-751 the world map in Diplomacy', () => {
  it('draws every country on the Information map, beside the country list, before the country band', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    expect(map().getAttribute('aria-label')).toBe('Information map');
    expect(within(dialog()).queryByRole('combobox')).toBeNull();
    for (const id of ['nation-1', 'nation-2', 'minor-1', 'minor-2', 'minor-3', 'minor-4']) expect(land(id)).toBeTruthy();
    expect(land(N1).getAttribute('aria-label')).toBe('Testland, Home');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Minor nation');
    expect(land('nation-2').getAttribute('aria-label')).toBe('Valdoria, Great Power');
    const band = within(dialog()).getByRole('tabpanel', { name: 'Valdoria' });
    expect(map().compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(map().compareDocumentPosition(countries()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names each country on the map, and on Diplomatic overtures shows our offices and a colony', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const game = { ...s, minorNations: s.minorNations.map((m) => (m.id === 'minor-2' ? { ...m, colonyOf: 'nation-2' } : m)) };
    open(game);
    expect(map().querySelectorAll('[data-annotation-for]').length).toBe(6);
    fireEvent.click(screenTab('Diplomatic overtures'));
    expect(map().getAttribute('aria-label')).toBe('Diplomatic overtures map');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Peace, our offices there: Consulate, Embassy');
    expect(land('minor-2').getAttribute('aria-label')).toBe('Sundmark, Colony of Valdoria');
  });

  it('the map words follow the screen: relations on Foreign grants, the policy on Trade policies', () => {
    open();
    fireEvent.click(screenTab('Foreign grants'));
    expect(map().getAttribute('aria-label')).toBe('Foreign grants map');
    expect(land(ARVELIA).getAttribute('aria-label')).toMatch(/^Arvelia, \w+/);
    fireEvent.click(screenTab('Trade policies'));
    expect(map().getAttribute('aria-label')).toBe('Trade policies map');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, no subsidy');
  });

  it('keeps the chosen screen after a close', () => {
    open();
    fireEvent.click(screenTab('Foreign grants'));
    act(() => useGameStore.setState({ isDiplomacyOpen: false }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.setState({ isDiplomacyOpen: true }));
    expect(screenTab('Foreign grants').getAttribute('aria-selected')).toBe('true');
    expect(map().getAttribute('aria-label')).toBe('Foreign grants map');
  });
});

describe('FR-752 the map and the list select together', () => {
  it('a click on a country of the map selects it in the list and shows its details', () => {
    open();
    expect(selectedCountry().getAttribute('aria-labelledby')).toBeTruthy();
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
    fireEvent.click(within(countries()).getByRole('tab', { name: 'Sundmark' }));
    expect(land('minor-2').getAttribute('aria-pressed')).toBe('true');
    const outline = map().querySelector('[data-testid="selected-outline"]');
    expect(outline?.getAttribute('d')).toBe(land('minor-2').querySelector('path')?.getAttribute('d'));
  });

  it('our own land is Home and not a button', () => {
    open();
    expect(land(N1).getAttribute('role')).toBe('img');
    fireEvent.click(land(N1));
    expect(within(dialog()).getByRole('tabpanel', { name: 'Valdoria' })).toBeTruthy();
  });
});
