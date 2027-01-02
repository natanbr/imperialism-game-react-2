// @vitest-environment jsdom
// FR-1104 to FR-1106 (roadmap I4, owner 2026-12-10): the Diplomacy screen's Military tab. Every province in its owner's
// colour; at each province our regiments and the others' we know as two columns (in our land every foreign regiment,
// elsewhere what our scouts make out, FR-900, and "?" where none of ours is near); every squadron on the water.
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { militaryMapView, othersWords, provincePower } from '@/components/diplomacy/militaryMapView';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { seaRegionsOf } from '@/engine/map/seaRegions';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { GameState } from '@/types/GameState';
import { frigate } from '../engine/blockadeFixture';
import { failOnActWarnings } from './actWarnings';
import { countryTab } from './diplomacyPick';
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

describe('FR-1691 the power of a province', () => {
  it('ours: every regiment by kind, militia too, and their firepower with their health', () => {
    const g = start();
    const sw = provincePower(g, N1, 'province-nation-1-sw')!;
    // 4 Minutemen (5), 2 Regulars (10), 1 Artillery (16)
    expect(sw.ours).toEqual({ regiments: [{ type: 'minutemen', count: 4 }, { type: 'regulars', count: 2 }, { type: 'artillery', count: 1 }], power: 56 });
    expect(sw.others).toBeUndefined();
    const hurt = { ...g, armies: g.armies.map((a) => (a.provinceId === 'province-nation-1-sw' ? { ...a, regiments: a.regiments.map((r) => ({ ...r, health: 50 })) } : a)) };
    expect(provincePower(hurt, N1, 'province-nation-1-sw')!.ours!.power).toBe(28);
    expect(provincePower(invaded(), N1, 'province-nation-1-nw')!.others!.regiments.reduce((n, r) => n + r.count, 0)).toBe(2);
  });

  it("another country's: only what the scouts make out, as the column says, and nothing where none of ours sees", () => {
    const g = start();
    const column = province(militaryMapView(g, N1), 'province-minor-1').others;
    const seen = provincePower(g, N1, 'province-minor-1')!.others!;
    const known = seen.regiments.reduce((n, r) => n + r.count, 0);
    expect(seen.power).toBe(known * 5); // Minutemen
    if (column.kind === 'estimate') expect([known + seen.unseen!.low, known + seen.unseen!.high]).toEqual([column.low, column.high]);
    else expect(seen.unseen).toBeUndefined();
    expect(provincePower(g, N1, 'province-nation-2-nw')).toEqual({ id: 'province-nation-2-nw', name: 'Valdoria North-West', ownerId: N2, ours: undefined, unscouted: true });
  });
});

describe('FR-1692 the sea lines', () => {
  it('draws each line between two sea regions once, and writes names on open water only', () => {
    const g = newGame({ seed: 5 });
    const { sea } = militaryMapView(g, N1);
    expect(sea.lines).toMatch(/^M[-\d.]+ [-\d.]+L/);
    expect(sea.lines).not.toContain('NaN');
    const regions = seaRegionsOf(g.map).regions;
    expect(sea.names.length).toBeGreaterThan(0);
    expect(new Set(sea.names.map((n) => n.id)).size).toBe(sea.names.length);
    for (const n of sea.names) {
      expect(regions.find((r) => r.id === n.id)!.name).toBe(n.name);
      const half = (n.name.length * 10.5) / 2;
      expect(n.at.x - half > 0 && n.at.x + half < 1000).toBe(true);
    }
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

  it('the fifth tab: the province map with columns, a page of our forces and no orders', () => {
    const dialog = open(invaded());
    const map = within(dialog).getByRole('group', { name: 'Military map' });
    expect(map.querySelectorAll('[data-province]')).toHaveLength(12);
    const nw = map.querySelector('[data-columns-for="province-nation-1-nw"]')!;
    expect(nw.querySelector('[data-column="ours"]')).not.toBeNull();
    expect(nw.querySelector('[data-column="others"]')).not.toBeNull();
    expect(map.querySelector('[data-province="province-nation-2-nw"]')!.getAttribute('data-fog')).toBe('true'); // FR-1687: unscouted land is pale
    const band = within(dialog).getByTestId('page-nation-1');
    expect(text(within(band).getByTestId('military-totals'))).toBe('Our regiments: 19. Our squadrons: 0 (0 ships).');
    expect(text(within(band).getByTestId('military-row-province-nation-1-nw'))).toContain('2 other regiments');
    expect(within(dialog).queryByRole('button', { name: /Declare war|Consulate/ })).toBeNull();
  });

  it('a row selects its province on the map; another country\'s page lists its provinces, and every province keeps its colour (FR-1767)', () => {
    const dialog = open(start());
    fireEvent.click(within(dialog).getByTestId('military-row-province-nation-1-sw').querySelector('button')!);
    expect(within(dialog).getByTestId('province-selected')).toBeTruthy();
    // FR-1691, FR-1692: its power on the page, the sea's lines on the map
    expect(text(within(dialog).getByTestId('power-ours'))).toBe('56 our power 4 Minutemen 2 Regulars 1 Artillery');
    expect(within(dialog).getByTestId('sea-lines').querySelector('path')!.getAttribute('d')).not.toBeNull();
    fireEvent.click(countryTab('Valdoria'));
    const list = within(within(dialog).getByTestId('page-nation-2')).getByRole('list', { name: 'Provinces' });
    expect(within(list).getAllByRole('listitem').map((r) => text(r.querySelector('button')!).replace(/ ?\?$/, ''))).toEqual([
      'Valdoria North-West', 'Valdoria North-East', 'Valdoria South-West', 'Valdoria South-East',
    ]);
    const map = within(dialog).getByRole('group', { name: 'Military map' });
    expect(map.querySelectorAll('[data-province]')).toHaveLength(12);
    expect(map.querySelector('[class*="provinceDim"]')).toBeNull();
  });
});
