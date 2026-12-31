// @vitest-environment jsdom
// FR-1742 to FR-1744 (owner 2026-12-30: "the original artwork included different states for working and non working mills and
// workshops in the city revisit it"): a site that makes something this turn is drawn working (goods, light, smoke), any
// other idle (no goods, fires out), at every size.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react';
import { CityView } from '@/components/city/CityView';
import { CITY_LAYERS, layerArt, type CityLayer } from '@/components/city/cityDevelopment';
import { CHIMNEYS, CITY_PUFF_ART, CITY_STATES_BASE, STATE_ART, allCityStateArt, siteStates, smokeOf, stateArt } from '@/components/city/cityStates';
import { useGameStore } from '@/store/rootStore';
import { MaterialType, ResourceType } from '@/types/Resource';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf, setBuilding, setIndustry, setTechnologies, setWarehouse } from '../engine/fixtures';

const ROOT = join(__dirname, '..', '..');
const layer = (id: string): CityLayer => CITY_LAYERS.find((l) => l.id === id)!;
const stateIn = (state: GameState, id: string) => siteStates(state, nationOf(state, N1))(layer(id));
/** A steel mill of size 8 (level 3) with steel ordered and the goods for it. */
const steelRuns = (state = game()) =>
  setWarehouse(setBuilding(state, N1, 'steelMill', { capacity: 8, orders: { [MaterialType.Steel]: 2 } }), N1, { [ResourceType.Coal]: 10, [ResourceType.IronOre]: 10 });
const openCity = (state: GameState) => {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true });
  return render(<CityView />);
};
const over = (id: string) => screen.getByTestId('city-scene').querySelector(`img[data-over="${id}"]`);
const patch = (id: string) => screen.getByTestId('city-scene').querySelector(`img[data-layer="${id}"]`)!;

describe('FR-1742 which sites work', () => {
  it('FR-1742 a mill works when its order will be made this turn; without an order or without its goods it is idle', () => {
    expect(stateIn(steelRuns(), 'steel-mill')).toBe('working');
    expect(stateIn(setBuilding(steelRuns(), N1, 'steelMill', { capacity: 8, orders: {} }), 'steel-mill')).toBe('idle');
    // Ordered, but no iron to make it from
    expect(stateIn(setWarehouse(steelRuns(), N1, { [ResourceType.Coal]: 10, [ResourceType.IronOre]: 0 }), 'steel-mill')).toBe('idle');
  });

  it('FR-1742 the Power Plant works while it burns fuel; the offices, station, warehouse and shipyard have no state', () => {
    const plant = (fuel: number) =>
      setWarehouse(setIndustry(setTechnologies(game(), N1, 'oilDrilling'), N1, { powerPlant: { capacity: 4, pendingCapacity: 0, fuel } }), N1, { [MaterialType.Fuel]: 5 });
    expect(stateIn(plant(2), 'power-plant')).toBe('working');
    expect(stateIn(plant(0), 'power-plant')).toBe('idle');
    for (const id of ['capitol', 'army', 'training-campus', 'station', 'warehouse', 'shipyard', 'incoming-train']) expect(stateIn(steelRuns(), id), id).toBeNull();
  });
});

describe('FR-1743 the pictures of the two states', () => {
  it('FR-1743 every mill, workshop and plant differs between working and idle at every size', () => {
    for (const { id, plots, maxLevel } of CITY_LAYERS.filter((l) => STATE_ART[l.id])) {
      expect(plots).toHaveLength(1);
      for (let level = id === 'farm' ? 4 : 1; level <= maxLevel; level++) expect(stateArt(id, level, 'working'), `${id} ${level}`).not.toBe(stateArt(id, level, 'idle'));
    }
    expect(stateArt('warehouse', 4, null)).toBeNull();
  });

  it('FR-1743 the listed pictures are exactly the files on disk, each the size of its patch', () => {
    const DIR = join(ROOT, 'public', 'assets', 'city-states');
    const listed = allCityStateArt();
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.map((src) => src.slice(CITY_STATES_BASE.length)).sort()).toEqual(readdirSync(DIR).sort());
    for (const src of listed.filter((s) => s !== CITY_PUFF_ART)) {
      const [, id, level] = /([a-z-]+)-l(\d)-(?:idle|lit)\.webp$/.exec(src)!;
      const png = readFileSync(join(ROOT, 'public', layerArt(layer(id), Number(level))));
      const webp = readFileSync(join(ROOT, 'public', src));
      // The extended WebP header holds width - 1 and height - 1, 24 bits each; the PNG's header its width and height
      expect(webp.toString('latin1', 12, 16), src).toBe('VP8X');
      expect([webp.readUIntLE(24, 3) + 1, webp.readUIntLE(27, 3) + 1], src).toEqual([png.readUInt32BE(16), png.readUInt32BE(20)]);
    }
  });

  it('FR-1743 the City lays the state over its patch, in the same box, and says it in the tooltip', () => {
    const view = openCity(steelRuns());
    expect(patch('steel-mill').getAttribute('data-state')).toBe('working');
    expect(over('steel-mill')!.getAttribute('src')).toBe(`${CITY_STATES_BASE}steel-mill-l3-lit.webp`);
    expect(over('steel-mill')!.getAttribute('style')).toBe(patch('steel-mill').getAttribute('style'));
    expect(patch('steel-mill').nextElementSibling).toBe(over('steel-mill'));
    expect(screen.getByTestId('city-steelMill').title).toBe('Open Steel mill (working this turn)');
    view.unmount();

    openCity(setBuilding(steelRuns(), N1, 'steelMill', { capacity: 8, orders: {} }));
    expect(over('steel-mill')!.getAttribute('src')).toBe(`${CITY_STATES_BASE}steel-mill-l3-idle.webp`);
    expect(screen.getByTestId('city-steelMill').title).toBe('Open Steel mill (idle this turn)');
    expect(screen.getByTestId('city-warehouse').title).toBe('Open Warehouse');
    expect(over('warehouse')).toBeNull();
  });
});

describe('FR-1744 chimney smoke', () => {
  it('FR-1744 smoke rises from a working mill\'s chimney only, its foot inside the mill\'s own picture', () => {
    const p = { layer: layer('steel-mill'), level: 3, src: '' };
    expect(smokeOf(p, 'idle')).toEqual([]);
    expect(smokeOf(p, 'working')).toEqual([{ x: 604 + 212, y: 351 + 15 }]);
    for (const [id, levels] of Object.entries(CHIMNEYS)) {
      for (const [x, y] of Object.values(levels!).flat()) expect(x > 0 && y > 0 && x < layer(id).width && y < layer(id).height / 2, id).toBe(true);
    }
    const view = openCity(steelRuns());
    expect(screen.getByTestId('city-scene').querySelectorAll('[data-smoke]')).toHaveLength(1);
    view.unmount();
    openCity(setBuilding(steelRuns(), N1, 'steelMill', { capacity: 8, orders: {} }));
    expect(screen.getByTestId('city-scene').querySelectorAll('[data-smoke]')).toHaveLength(0);
  });

  it('FR-1744 the smoke moves only with motion allowed and lets the mouse through', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.smoke img \{\s*animation: city-smoke/);
    expect(css.match(/animation:/g)).toHaveLength(1);
    expect(css).toMatch(/\.smoke \{[^}]*pointer-events: none;/);
  });
});
