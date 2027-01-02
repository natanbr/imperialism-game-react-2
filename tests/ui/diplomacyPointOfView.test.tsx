// @vitest-environment jsdom
// FR-1100 to FR-1103, FR-1761: the Diplomacy screen by point of view. A country clicked shows its page, from our side; "Their
// view" there turns the map and the page to that country's own view of the world, read only.
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { subjectBand } from '@/components/diplomacy/subjectView';
import { worldMapCountries } from '@/components/diplomacy/worldMapView';
import { failOnActWarnings } from './actWarnings';
import { countryTab as tab, dialog, page, showCountry, showScreen as choose, worldMap as map } from './diplomacyPick';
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
const land = (id: string) => map().querySelector(`[data-country="${id}"]`) as HTMLElement;
const fillOf = (id: string) => land(id).querySelector('path')!.getAttribute('fill');
/** `name`'s own view of the world. */
const viewOf = (name: string) => {
  showCountry(name);
  const button = within(dialog()).getByTestId('their-view');
  if (button.getAttribute('aria-pressed') !== 'true') fireEvent.click(button);
};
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
  it('Information, Treaties, Grants, Trade; then Military (FR-1104)', () => {
    open(start());
    const names = within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getAllByRole('tab').map((t) => t.getAttribute('aria-label') ?? text(t));
    expect(names).toEqual(['Information', 'Treaties', 'Grants', 'Trade', 'Military']);
  });
});

describe('FR-1101 FR-1103 another country\'s side', () => {
  it('"Their view" colours the map from its side and lists its treaties, with no orders; pressed again, our view is back', () => {
    open(world());
    choose('Treaties');
    viewOf('Valdoria');
    // From Valdoria's side: Arvelia at war in dark grey, Sundmark at peace, Valdoria itself the country seen
    expect(fillOf(ARVELIA)).toContain('var(--color-map-war)');
    expect(fillOf(SUNDMARK)).toContain('var(--color-map-minor-land)');
    expect(land(N2).getAttribute('aria-label')).toBe('Valdoria, the country seen');
    expect(text(within(page()).getByTestId('band-kind'))).toBe('Their view of the world');
    expect(within(page()).queryAllByTestId(/^(action|take-back)-/)).toEqual([]);
    expect(within(within(page()).getByRole('group', { name: 'At war with' })).getByText('Arvelia')).toBeTruthy();
    expect(within(within(page()).getByRole('group', { name: 'Embassies' })).getByText('Sundmark')).toBeTruthy();
    // A click on the map goes on to the next country's view; our own land is the way back to ours
    fireEvent.click(land(ARVELIA));
    expect(page().dataset.testid).toBe('page-minor-1');
    expect(text(within(page()).getByTestId('band-kind'))).toBe('Their view of the world');
    fireEvent.click(within(dialog()).getByTestId('their-view'));
    expect(text(within(page()).getByTestId('band-kind'))).toBe('Minor nation');
    fireEvent.click(land(N1));
    expect(page().dataset.testid).toBe('page-nation-1');
    expect(within(dialog()).queryByTestId('their-view')).toBeNull();
  });

  it('its page shows no exact strength number, only the word; Information and Military have no other view', () => {
    open(world());
    showCountry('Valdoria');
    const terms = within(page()).getAllByTestId('fact').map((f) => text(f.querySelector('dt')!));
    expect(terms).not.toContain('Strength');
    expect(terms).toContain('Military');
    expect(within(dialog()).queryByTestId('their-view')).toBeNull();
  });

  it('the list marks are toward the country seen: Treaties its most advanced state, war above all', () => {
    open(world());
    choose('Treaties');
    viewOf('Valdoria');
    expect(marks('Arvelia')).toEqual(['war']);
    expect(tab('Arvelia').querySelector('[data-testid="relation-swatch"]')).toBeNull();
    expect(marks('Sundmark')).toEqual(['embassy']);
    // Grants: the swatch and the grant it pays; Trade: its subsidy, and its total boycott of Testland
    choose('Grants');
    expect(marks('Sundmark')).toEqual(['grant']);
    expect(tab('Sundmark').querySelector('[data-testid="relation-swatch"]')).toBeTruthy();
    choose('Trade');
    expect(marks('Sundmark')).toEqual(['subsidy']);
    expect(marks('Testland')).toEqual(['boycott']); // FR-1684: one mark for the two, named in full
    expect(text(tab('Testland').querySelector('[data-mark="boycott"]')!)).toMatch(/boycott.*\. .*olon/i);
    expect(land(N1).getAttribute('aria-label')).toBe('Testland, total boycott');
  });

  it('Grants shows the grants it pays, never the grants others pay it; Trade a minor\'s exports and imports', () => {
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
  it('our tab is first, set apart, selected at the start', () => {
    open(world());
    expect(tab('Testland').getAttribute('aria-selected')).toBe('true');
    expect(tab('Testland').className).toMatch(/tabUs/);
  });

  it('FR-1102 Great Powers carry a full border of their colour; minors stand apart under their own heading', () => {
    open(start());
    expect(tab('Valdoria').className).toMatch(/tabPower/);
    expect(tab('Arvelia').className).toMatch(/tabMinor/);
    expect([...tab('Testland').parentElement!.querySelectorAll('span[role="presentation"]')].map(text)).toEqual(['Great Powers', 'Minor nations']);
  });

  it('the map from our side is as before but on Treaties, where a war is dark grey', () => {
    const s = setPair(start(), N1, ARVELIA, { war: { aggressors: [N1], since: 1 } });
    const ours = worldMapCountries(s, N1, 'overtures', []);
    expect(ours.find((c) => c.id === ARVELIA)!.fill).toBe('var(--color-map-war)');
  });
});
