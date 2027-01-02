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
import { apply, countryTab, page } from './diplomacyPick';

failOnActWarnings();

const N1 = 'nation-1';
const ARVELIA = 'minor-1';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });

function open(state: GameState = start()) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  return render(<DiplomacyModal />);
}

const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const map = () => within(dialog()).getByRole('group', { name: /^(Information|Treaties|Grants|Trade) map$/ });
const land = (id: string) => map().querySelector(`[data-country="${id}"]`) as HTMLElement;
const screenTab = (name: string) => within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name });

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState());
});

describe('FR-751 the world map in Diplomacy', () => {
  it('draws every country on the Information map, before the page beside it', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    expect(map().getAttribute('aria-label')).toBe('Information map');
    expect(within(dialog()).queryByRole('combobox')).toBeNull();
    for (const id of ['nation-1', 'nation-2', 'minor-1', 'minor-2', 'minor-3', 'minor-4']) expect(land(id)).toBeTruthy();
    expect(land(N1).getAttribute('aria-label')).toBe('Testland, Home');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Minor nation');
    expect(land('nation-2').getAttribute('aria-label')).toBe('Valdoria, Great Power');
    expect(map().compareDocumentPosition(page()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names each country on the map, and on Treaties shows our offices and a colony', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const game = { ...s, minorNations: s.minorNations.map((m) => (m.id === 'minor-2' ? { ...m, colonyOf: 'nation-2' } : m)) };
    open(game);
    expect(map().querySelectorAll('[data-annotation-for]').length).toBe(6);
    fireEvent.click(screenTab('Treaties'));
    expect(map().getAttribute('aria-label')).toBe('Treaties map');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Peace, our offices there: Consulate, Embassy');
    expect(land('minor-2').getAttribute('aria-label')).toBe('Sundmark, Colony of Valdoria');
  });

  it('the map words follow the screen: relations on Grants, the policy on Trade', () => {
    open();
    fireEvent.click(screenTab('Grants'));
    expect(map().getAttribute('aria-label')).toBe('Grants map');
    expect(land(ARVELIA).getAttribute('aria-label')).toMatch(/^Arvelia, \w+/);
    fireEvent.click(screenTab('Trade'));
    expect(map().getAttribute('aria-label')).toBe('Trade map');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, no subsidy');
  });

  it('keeps the chosen screen after a close', () => {
    open();
    fireEvent.click(screenTab('Grants'));
    act(() => useGameStore.setState({ isDiplomacyOpen: false }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.setState({ isDiplomacyOpen: true }));
    expect(screenTab('Grants').getAttribute('aria-selected')).toBe('true');
    expect(map().getAttribute('aria-label')).toBe('Grants map');
  });
});

// FR-1761: a country clicked on the map shows its page and is outlined, as its tab in the list does.
describe('FR-752 the map and the list select together', () => {
  it('a click on a country of the map shows its page, outlines it and selects its tab', () => {
    open();
    expect(page().dataset.testid).toBe('page-nation-1');
    fireEvent.click(land('minor-3'));
    expect(page().dataset.testid).toBe('page-minor-3');
    expect(land('minor-3').getAttribute('aria-pressed')).toBe('true');
    expect(map().querySelector('[data-testid="selected-outline"]')?.getAttribute('d')).toBe(land('minor-3').querySelector('path')?.getAttribute('d'));
    expect(countryTab('Lorran').getAttribute('aria-selected')).toBe('true');
    fireEvent.click(countryTab('Sundmark'));
    expect(land('minor-2').getAttribute('aria-pressed')).toBe('true');
  });

  it('Enter on a focused country selects it too', () => {
    open();
    fireEvent.keyDown(land(ARVELIA), { key: 'Enter' });
    expect(page().dataset.testid).toBe('page-minor-1');
  });

  it('a click on our own land goes back to our page, and drops an open war question', () => {
    open();
    apply('Declare war', 'Arvelia');
    expect(within(page()).getByRole('group', { name: 'Confirm war on Arvelia' })).toBeTruthy();
    fireEvent.click(land(N1));
    expect(page().dataset.testid).toBe('page-nation-1');
    fireEvent.click(land(ARVELIA));
    expect(within(page()).queryByRole('group', { name: 'Confirm war on Arvelia' })).toBeNull();
  });
});
