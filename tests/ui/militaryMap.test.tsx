// @vitest-environment jsdom
// FR-1104 to FR-1106 (roadmap I4, owner 2026-12-10): the Diplomacy screen's Military tab. Every province in its owner's
// colour; at each province our regiments and the others' we know as two columns (in our land every foreign regiment,
// elsewhere what our scouts make out, FR-900, and "?" where none of ours is near); every squadron on the water.
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { militaryMapView, othersWords } from '@/components/diplomacy/militaryMapView';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { GameState } from '@/types/GameState';
import { frigate } from '../engine/blockadeFixture';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const province = (view: ReturnType<typeof militaryMapView>, id: string) => view.provinces.find((p) => p.id === id)!;

/** Two Valdorian regiments marched into Testland North-West. */
function invaded(): GameState {
  const s = start();
  const theirs = s.armies.find((a) => a.ownerId === N2)!;
  return {
    ...s,
    armies: [...s.armies, { id: 'army-nation-2-province-nation-1-nw', ownerId: N2, provinceId: 'province-nation-1-nw', regiments: theirs.regiments.slice(0, 2) }],
  };
}

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

describe('FR-1104 FR-1105 the Military map view', () => {
  it('draws every province once, in its owner colour, with our regiments counted where they stand', () => {
    const g = start();
    const view = militaryMapView(g, N1);
    expect(view.provinces.map((p) => p.id).sort()).toEqual(g.provinces.map((p) => p.id).sort());
    expect(province(view, 'province-nation-1-sw').ours).toBe(7);
    expect(province(view, 'province-nation-2-sw').ours).toBe(0);
    expect(view.borders).toHaveLength(6);
    expect(view.top).toBe(7);
    // Names only on countries of several provinces: a minor's name would sit on its columns
    expect(view.countries.map((c) => c.name).sort()).toEqual(['Testland', 'Valdoria']);
  });

  it('foreign regiments in our own land are in sight, exactly', () => {
    const view = militaryMapView(invaded(), N1);
    expect(province(view, 'province-nation-1-nw').others).toEqual({ kind: 'exact', count: 2 });
    expect(province(view, 'province-nation-1-ne').others).toEqual({ kind: 'none' });
    expect(province(view, 'province-nation-1-nw').label).toBe('Testland North-West, ours: 4 regiments of ours, 2 other regiments');
  });

  it("another country's province: what our scouts make out beside it (a range holding the truth), else unknown", () => {
    const view = militaryMapView(start(), N1);
    // Arvelia borders our garrisons: scouted; its 3 regiments lie inside the range
    const arvelia = province(view, 'province-minor-1').others;
    expect(arvelia.kind === 'estimate' || arvelia.kind === 'exact').toBe(true);
    if (arvelia.kind === 'estimate') expect(arvelia.low <= 3 && 3 <= arvelia.high).toBe(true);
    // Valdoria is beyond the minors: nothing of ours is near
    expect(province(view, 'province-nation-2-nw').others).toEqual({ kind: 'unknown' });
    expect(othersWords({ kind: 'unknown' })).toBe('not scouted: no garrison, army or squadron of ours beside it');
    expect(othersWords({ kind: 'estimate', low: 2, high: 4 })).toBe('2 to 4 other regiments');
  });

  it('FR-1106 every squadron with ships is on the water, ours marked as ours', () => {
    const s = start();
    const g = withFleets(s, [frigate(N1, homeApproach(s, N1)!), frigate(N2, homeApproach(s, N2)!)]);
    const view = militaryMapView(g, N1);
    expect(view.ships.map((x) => [x.fleetId, x.own, x.ships])).toEqual([
      ['fleet-nation-1', true, 1],
      ['fleet-nation-2', false, 1],
    ]);
    for (const ship of view.ships) expect(ship.x > 0 && ship.x < 1000 && ship.y > 0 && ship.y < 640).toBe(true);
  });
});

describe('FR-1104 the Military tab on the Diplomacy screen', () => {
  function open(state: GameState) {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
    render(<DiplomacyModal />);
    const dialog = screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
    fireEvent.click(within(within(dialog).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name: 'Military' }));
    return dialog;
  }

  it('the fifth tab: the province map with columns, a band of our forces and no orders', () => {
    const dialog = open(invaded());
    const map = within(dialog).getByRole('group', { name: 'Military map' });
    expect(map.querySelectorAll('[data-province]')).toHaveLength(12);
    const nw = map.querySelector('[data-columns-for="province-nation-1-nw"]')!;
    expect(nw.querySelector('[data-column="ours"]')).not.toBeNull();
    expect(nw.querySelector('[data-column="others"]')).not.toBeNull();
    expect(map.querySelector('[data-province="province-nation-2-nw"]')!.getAttribute('data-fog')).toBe('true'); // FR-1687: unscouted land is pale
    const band = within(dialog).getByRole('tabpanel', { name: 'Our forces' });
    expect(text(within(band).getByTestId('military-totals'))).toBe('Our regiments: 19. Our squadrons: 0 (0 ships).');
    expect(text(within(band).getByTestId('military-row-province-nation-1-nw'))).toContain('2 other regiments');
    expect(within(dialog).queryByRole('button', { name: /Declare war|Consulate/ })).toBeNull();
  });

  it('a row selects its province on the map; another country\'s tab lists its provinces and dims the rest', () => {
    const dialog = open(start());
    fireEvent.click(within(dialog).getByRole('button', { name: 'Testland South-West' }));
    expect(within(dialog).getByRole('button', { name: 'Testland South-West' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(dialog).getByTestId('province-selected')).toBeTruthy();
    fireEvent.click(within(within(dialog).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name: 'Valdoria' }));
    const band = within(dialog).getByRole('tabpanel', { name: 'Valdoria' });
    expect(within(within(band).getByRole('list', { name: 'Provinces' })).getAllByRole('listitem').map((r) => text(r.querySelector('button')!).replace(/ ?(not scouted.*|\d.*)$/, ''))).toEqual([
      'Valdoria North-West', 'Valdoria North-East', 'Valdoria South-West', 'Valdoria South-East',
    ]);
    const map = within(dialog).getByRole('group', { name: 'Military map' });
    expect(map.querySelector('[data-province="province-nation-1-nw"]')!.getAttribute('class')).toMatch(/provinceDim/);
    expect(map.querySelector('[data-province="province-nation-2-nw"]')!.getAttribute('class')).not.toMatch(/provinceDim/);
  });
});
