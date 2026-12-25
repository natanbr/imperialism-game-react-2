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
const map = () => within(dialog()).getByRole('group', { name: /^(Information|Diplomatic|Relationships|Trade) map$/ });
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
    // FR-1107: our own side's band, where our orders start
    const band = within(dialog()).getByTestId('our-orders-band');
    expect(map().compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(map().compareDocumentPosition(countries()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names each country on the map, and on Diplomatic overtures shows our offices and a colony', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const game = { ...s, minorNations: s.minorNations.map((m) => (m.id === 'minor-2' ? { ...m, colonyOf: 'nation-2' } : m)) };
    open(game);
    expect(map().querySelectorAll('[data-annotation-for]').length).toBe(6);
    fireEvent.click(screenTab('Diplomatic'));
    expect(map().getAttribute('aria-label')).toBe('Diplomatic map');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Peace, our offices there: Consulate, Embassy');
    expect(land('minor-2').getAttribute('aria-label')).toBe('Sundmark, Colony of Valdoria');
  });

  it('the map words follow the screen: relations on Foreign grants, the policy on Trade policies', () => {
    open();
    fireEvent.click(screenTab('Relationships'));
    expect(map().getAttribute('aria-label')).toBe('Relationships map');
    expect(land(ARVELIA).getAttribute('aria-label')).toMatch(/^Arvelia, \w+/);
    fireEvent.click(screenTab('Trade'));
    expect(map().getAttribute('aria-label')).toBe('Trade map');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, no subsidy');
  });

  it('keeps the chosen screen after a close', () => {
    open();
    fireEvent.click(screenTab('Relationships'));
    act(() => useGameStore.setState({ isDiplomacyOpen: false }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.setState({ isDiplomacyOpen: true }));
    expect(screenTab('Relationships').getAttribute('aria-selected')).toBe('true');
    expect(map().getAttribute('aria-label')).toBe('Relationships map');
  });
});

// Re-recorded by FR-1107 (card Q-24 answer C): without an action picked, a map click shows that country's own side, as its
// list tab does; on our side the map outlines the country a question (war, a large grant) is about.
describe('FR-752 the map and the list select together', () => {
  it('a click on a country of the map selects it in the list and shows its side', () => {
    open();
    expect(selectedCountry().getAttribute('aria-labelledby')).toBeTruthy();
    expect(within(countries()).getByRole('tab', { name: 'Testland' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(land('minor-3'));
    expect(within(countries()).getByRole('tab', { name: 'Lorran' }).getAttribute('aria-selected')).toBe('true');
    expect(within(dialog()).getByTestId('subject-minor-3')).toBeTruthy();
    expect(land('minor-3').getAttribute('aria-label')).toBe('Lorran, the country seen');
  });

  it('Enter on a focused country selects it too', () => {
    open();
    fireEvent.keyDown(land(ARVELIA), { key: 'Enter' });
    expect(within(countries()).getByRole('tab', { name: 'Arvelia' }).getAttribute('aria-selected')).toBe('true');
  });

  it('the country a question is about is the one outlined; a list tab shows its own side, with no outline', () => {
    open();
    fireEvent.click(screenTab('Diplomatic'));
    fireEvent.click(within(dialog()).getByTestId('action-Declare war'));
    fireEvent.click(land(ARVELIA));
    expect(land(ARVELIA).getAttribute('aria-pressed')).toBe('true');
    const outline = map().querySelector('[data-testid="selected-outline"]');
    expect(outline?.getAttribute('d')).toBe(land(ARVELIA).querySelector('path')?.getAttribute('d'));
    fireEvent.click(screenTab('Diplomatic')); // FR-1410: puts the picked action down, else the list applies it
    fireEvent.click(within(countries()).getByRole('tab', { name: 'Sundmark' }));
    expect(land('minor-2').getAttribute('aria-label')).toBe('Sundmark, the country seen');
    expect(map().querySelector('[data-testid="selected-outline"]')).toBeNull();
    // Our own land is a button there: a click goes back to our side
    fireEvent.click(land(N1));
    expect(within(countries()).getByRole('tab', { name: 'Testland' }).getAttribute('aria-selected')).toBe('true');
  });

  it('our own land is Home and not a button', () => {
    open();
    expect(land(N1).getAttribute('role')).toBe('img');
    fireEvent.click(land(N1));
    expect(within(dialog()).getByTestId('our-orders-band')).toBeTruthy();
  });
});
