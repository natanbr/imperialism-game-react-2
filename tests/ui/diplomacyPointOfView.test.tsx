// @vitest-environment jsdom
// FR-1100 to FR-1103 (roadmap I1 to I3, owner 2026-12-10): the Diplomacy screen by point of view. A list tab shows that
// country's side (map, marks and a read-only band); our own tab, first in the list, holds our orders, and on our side a
// click on the map picks the country they go to (card Q-24's recommended answer). Tabs: Information, Diplomatic,
// Relationships, Trade.
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { subjectBand } from '@/components/diplomacy/subjectView';
import { worldMapCountries } from '@/components/diplomacy/worldMapView';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });

function open(state: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  return render(<DiplomacyModal />);
}
const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const list = () => within(dialog()).getByRole('tablist', { name: 'Countries' });
const tab = (name: string) => within(list()).getByRole('tab', { name });
const choose = (name: string) => fireEvent.click(within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name }));
const map = () => within(dialog()).getByRole('group', { name: /map$/ });
const land = (id: string) => map().querySelector(`[data-country="${id}"]`) as HTMLElement;
const fillOf = (id: string) => land(id).querySelector('path')!.getAttribute('fill');
const marks = (name: string) => [...tab(name).querySelectorAll('[data-mark]')].map((m) => m.getAttribute('data-mark'));

/** Valdoria at war with Arvelia, an embassy and a $3,000 grant in Sundmark, a 25% subsidy and a total boycott on Testland. */
function world(): GameState {
  let s = start();
  s = setPair(s, N2, ARVELIA, { war: { aggressors: [N2], since: 2 }, points: 5 });
  s = setPair(s, N2, SUNDMARK, { consulates: [N2], embassies: [N2], lockedGrants: { [N2]: 3000 }, subsidies: { [N2]: 25 }, points: 72 });
  s = setPair(s, N1, N2, { boycotts: [N2], colonyBoycotts: [N2] });
  return s;
}

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

describe('FR-1100 the tabs', () => {
  it('Information, Diplomatic, Relationships (was Foreign grants), Trade; then Military (FR-1104)', () => {
    open(start());
    const names = within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getAllByRole('tab').map((t) => t.getAttribute('aria-label') ?? text(t));
    expect(names).toEqual(['Information', 'Diplomatic', 'Relationships', 'Trade', 'Military']);
  });
});

describe('FR-1101 FR-1103 another country\'s side', () => {
  it('a list tab shows its side: the map coloured from it, a band with no orders and a way back to ours', () => {
    open(world());
    fireEvent.click(tab('Valdoria'));
    choose('Diplomatic');
    // From Valdoria's side: Arvelia at war in dark grey, Sundmark at its relation, Valdoria itself the country seen
    expect(fillOf(ARVELIA)).toBe('var(--color-map-war)');
    expect(fillOf(SUNDMARK)).toBe('var(--color-relation-7)');
    expect(land(N2).getAttribute('aria-label')).toBe('Valdoria, the country seen');
    const band = within(dialog()).getByRole('tabpanel', { name: 'Valdoria' });
    expect(within(band).queryAllByRole('button').map(text)).toEqual(['Our orders (Testland)']);
    expect(within(within(band).getByRole('group', { name: 'At war with' })).getByText('Arvelia')).toBeTruthy();
    expect(within(within(band).getByRole('group', { name: 'Embassies' })).getByText('Sundmark')).toBeTruthy();
    // A click on the map shows another country's side; our own land is a way back too
    fireEvent.click(land(ARVELIA));
    expect(tab('Arvelia').getAttribute('aria-selected')).toBe('true');
    fireEvent.click(within(dialog()).getByTestId('our-orders'));
    expect(tab('Testland').getAttribute('aria-selected')).toBe('true');
    // FR-1107: our side shows our orders, with no country picked
    expect(within(dialog()).getByTestId('our-orders-band')).toBeTruthy();
  });

  it('review: "Our orders" hands the focus to our tab; the band shows no exact strength number, only the word', async () => {
    open(world());
    fireEvent.click(tab('Valdoria'));
    const band = within(dialog()).getByRole('tabpanel', { name: 'Valdoria' });
    // FR-1107: on Information the band is the country's own (FR-1070): its facts carry the Military word, no Strength number
    const terms = within(band).getAllByTestId('fact').map((f) => text(f.querySelector('dt')!));
    expect(terms).not.toContain('Strength');
    expect(terms).toContain('Military');
    within(dialog()).getByTestId('our-orders').focus();
    fireEvent.click(within(dialog()).getByTestId('our-orders'));
    await waitFor(() => expect(document.activeElement).toBe(tab('Testland')));
  });

  it('the list marks are toward the country seen: Diplomatic its most advanced state, war above all', () => {
    open(world());
    fireEvent.click(tab('Valdoria'));
    choose('Diplomatic');
    expect(marks('Arvelia')).toEqual(['war']);
    expect(tab('Arvelia').querySelector('[data-testid="relation-swatch"]')).toBeNull();
    expect(marks('Sundmark')).toEqual(['embassy']);
    // Relationships: the swatch and the grant it pays; Trade: its subsidy, and its total boycott of Testland
    choose('Relationships');
    expect(marks('Sundmark')).toEqual(['grant']);
    expect(tab('Sundmark').querySelector('[data-testid="relation-swatch"]')).toBeTruthy();
    choose('Trade');
    expect(marks('Sundmark')).toEqual(['subsidy']);
    expect(marks('Testland')).toEqual(['boycott']); // FR-1684: one mark for the two, named in full
    expect(text(tab('Testland').querySelector('[data-mark="boycott"]')!)).toMatch(/boycott.*\. .*olon/i);
    expect(land(N1).getAttribute('aria-label')).toBe('Testland, total boycott');
  });

  it('Relationships shows the grants it pays, never the grants others pay it; Trade a minor\'s exports and imports', () => {
    const s = setPair(world(), N1, N2, { lockedGrants: { [N1]: 5000 } });
    const valdoria = subjectBand(s, N1, N2, 'grants');
    expect(valdoria.parts.map((p) => p.title)).toEqual(['Grants it pays', 'Relations']);
    expect(valdoria.parts[0].lines.map((l) => `${l.name}: ${l.text}`)).toEqual(['Sundmark: $3,000 each turn']);
    const arvelia = subjectBand(s, N1, ARVELIA, 'policies');
    expect(arvelia.exports.length).toBeGreaterThan(0);
    expect(arvelia.imports.length).toBeGreaterThan(0);
    expect(subjectBand(s, N1, N2, 'policies').parts.map((p) => p.title)).toEqual(['Subsidies it gives', 'Its boycotts']);
  });
});

describe('FR-1101 our own side', () => {
  // Re-recorded by FR-1107 (card Q-24 answer C): a map click shows that country's side; our orders start from a tile
  it('our tab is first, set apart, selected at the start; a tile picked there, a map click applies it', () => {
    open(world());
    expect(tab('Testland').getAttribute('aria-selected')).toBe('true');
    expect(tab('Testland').className).toMatch(/tabUs/);
    choose('Diplomatic');
    fireEvent.click(within(dialog()).getByTestId('action-Consulate'));
    fireEvent.click(land(SUNDMARK));
    expect(tab('Testland').getAttribute('aria-selected')).toBe('true');
    expect(text(within(dialog()).getByTestId('armed-hint'))).toBe('Consulate: ordered for Sundmark.');
    // Without an action picked, the click shows Sundmark's side
    fireEvent.click(land(SUNDMARK));
    expect(tab('Sundmark').getAttribute('aria-selected')).toBe('true');
  });

  it('FR-1102 Great Powers carry a full border of their colour; minors stand apart under their own heading', () => {
    open(start());
    expect(tab('Valdoria').className).toMatch(/tabPower/);
    expect(tab('Arvelia').className).toMatch(/tabMinor/);
    expect([...list().querySelectorAll('span[role="presentation"]')].map(text)).toEqual(['Great Powers', 'Minor nations']);
  });

  it('the map from our side is as before but Diplomatic, where a war is dark grey', () => {
    const s = setPair(start(), N1, ARVELIA, { war: { aggressors: [N1], since: 1 } });
    const ours = worldMapCountries(s, N1, 'overtures', []);
    expect(ours.find((c) => c.id === ARVELIA)!.fill).toBe('var(--color-map-war)');
  });
});
