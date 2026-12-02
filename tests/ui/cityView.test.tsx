// @vitest-environment jsdom
// FR-726 to FR-728 (roadmap IS-30, Nathan 2026-12-02: "I would prefer like the original game to have a city with all the
// buildings that I can click on to open the different popups"): the City view, the capital drawn as its buildings, each a
// button that opens its screen; an unbuilt building is an empty lot that says why.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityView } from '@/components/city/CityView';
import { cityPlots } from '@/components/city/cityView';
import { CapitalModal } from '@/components/CapitalModal';
import { TopBar } from '@/components/HUD/TopBar';
import { INK_ART_FILES } from '@/components/art/inkArt';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf, setTechnologies } from '../engine/fixtures';
import { text } from './domText';

const ROOT = join(__dirname, '..', '..');

const PLOT_NAMES = [
  'University', 'Trade School', 'Capitol', 'Warehouse', 'Armoury',
  'Steel mill', 'Lumber mill', 'Textile mill', 'Food processing', 'Refinery', 'Power Plant',
  'Metal works', 'Furniture factory', 'Clothing factory', 'Board of Trade', 'Foreign Office',
  'Railyard', 'Shipyard',
];

function openCity(state: GameState = game()) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true });
  return render(<CityView />);
}

const plotButton = (id: string) => screen.getByTestId(`city-${id}`) as HTMLButtonElement;
const nameOf = (button: HTMLElement) => button.querySelector('[class*="name"]')!.textContent;
const withOil = (state: GameState) => setTechnologies(state, N1, ...(nationOf(state, N1).technologies ?? []), 'oilDrilling');
const store = () => useGameStore.getState();

describe('FR-726 the City shows the capital as its buildings', () => {
  it('FR-726 one button per building, in reading order, each named by its visible name; the title names the capital of the country', () => {
    const state = newGame({ seed: 1, world: 'two-islands' });
    openCity(state);
    const city = screen.getByTestId('city-view');
    expect(within(city).getByRole('heading', { level: 2 }).textContent).toBe(`The capital of ${nationOf(state, N1).name}`);
    const buttons = within(screen.getByRole('list', { name: 'Buildings' })).getAllByRole('button');
    expect(buttons.map(nameOf)).toEqual(PLOT_NAMES);
    for (const button of buttons) {
      expect(button.getAttribute('type')).toBe('button');
      expect(text(button)).toContain(nameOf(button));
    }
  });

  it('FR-726 every picture comes from the art table (FR-318) and is decorative beside its name', () => {
    openCity();
    const files = new Set(INK_ART_FILES.map((f) => f.file));
    const pictures = [...screen.getByTestId('city-view').querySelectorAll('img')];
    expect(screen.getByTestId('city-view').querySelectorAll('button img')).toHaveLength(PLOT_NAMES.length);
    for (const img of pictures) {
      expect(files.has(img.getAttribute('data-art')!), img.getAttribute('src')!).toBe(true);
      expect(img.getAttribute('alt')).toBe('');
    }
    expect(plotButton('steelMill').querySelector('img')!.getAttribute('data-art')).toBe('buildings/steel-mill.png');
    expect(plotButton('capitol').querySelector('img')!.getAttribute('data-art')).toBe('buildings/capitol.png');
  });

  it('FR-726 "Back to map" and Escape return to the map; Escape is a dialog\'s key while one is open', () => {
    openCity();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Back to map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to map' }));
    expect(store().isCityOpen).toBe(false);

    act(() => useGameStore.setState({ isCityOpen: true }));
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(store().isCityOpen).toBe(true);
    dialog.remove();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(store().isCityOpen).toBe(false);
    expect(screen.queryByTestId('city-view')).toBeNull();
  });

  it('FR-726 the top bar\'s City button opens and closes it, pressed while it shows; a new game starts on the map', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1 });
    render(<TopBar />);
    const city = within(screen.getByTestId('topbar-strip')).getAllByRole('button')[0];
    expect(text(city)).toBe('City');
    expect(city.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(city);
    expect(store().isCityOpen).toBe(true);
    expect(city.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(city);
    expect(store().isCityOpen).toBe(false);

    act(() => useGameStore.setState({ isCityOpen: true }));
    act(() => store().startNewGame());
    expect(store().isCityOpen).toBe(false);
  });

  it('FR-726 City keeps its label at every width, and the scene draws under the top bar and over the map (CSS)', () => {
    const globals = readFileSync(join(ROOT, 'src/app/globals.css'), 'utf8');
    expect(globals).toMatch(/\.topbar-strip \.btn\.topbar-button\.topbar-city > \.topbar-label \{[^}]*position: static;[^}]*clip-path: none;/);
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).toMatch(/\.city \{[^}]*top: var\(--topbar-height\);[^}]*z-index: 20;/);
  });
});

describe('FR-727 a building opens its screen', () => {
  it('FR-727 each Capital building opens the Capital on its section, over the City', () => {
    const cases: [string, string][] = [
      ['university', 'University'],
      ['tradeSchool', 'Trade School'],
      ['capitol', 'Industry'],
      ['steelMill', 'Industry'],
      ['railyard', 'Transport'],
      ['shipyard', 'Shipyard'],
    ];
    for (const [id, section] of cases) {
      const { unmount } = openCity();
      fireEvent.click(plotButton(id));
      expect(store().isCapitalOpen, id).toBe(true);
      expect(store().isCityOpen, id).toBe(true);
      const capital = render(<CapitalModal />);
      const sections = within(screen.getByRole('navigation', { name: 'Capital sections' })).getAllByRole('button');
      expect(sections.filter((b) => b.getAttribute('aria-expanded') === 'true').map((b) => b.textContent), id).toEqual([section]);
      capital.unmount();
      unmount();
    }
  });

  it('FR-727 an industry building names its card; the top bar\'s Open Capital opens on Industry with none', () => {
    openCity();
    fireEvent.click(plotButton('lumberMill'));
    expect(store().capitalAt).toEqual({ section: 'industry', building: 'lumberMill' });
    act(() => store().closeCapital());
    act(() => store().openCapital());
    expect(store().capitalAt).toEqual({ section: 'industry' });
  });

  it('FR-727 Warehouse, Board of Trade, Foreign Office and (with provinces) Armoury open their dialogs', () => {
    const cases: [string, 'isWarehouseOpen' | 'isMarketOpen' | 'isDiplomacyOpen' | 'isArmouryOpen'][] = [
      ['warehouse', 'isWarehouseOpen'],
      ['boardOfTrade', 'isMarketOpen'],
      ['foreignOffice', 'isDiplomacyOpen'],
      ['armoury', 'isArmouryOpen'],
    ];
    for (const [id, flag] of cases) {
      const { unmount } = openCity(newGame({ seed: 1, world: 'continent' }));
      expect(store()[flag], id).toBe(false);
      fireEvent.click(plotButton(id));
      expect(store()[flag], id).toBe(true);
      unmount();
    }
  });
});

describe('FR-728 an unbuilt building is an empty lot that says why', () => {
  it('FR-728 on two islands the Armoury is a lot (no army); before Oil Drilling the Refinery and the Power Plant are', () => {
    openCity(game());
    for (const [id, reason] of [['armoury', 'No army on this map'], ['refinery', 'Needs Oil Drilling'], ['powerPlant', 'Needs Oil Drilling']]) {
      const button = plotButton(id);
      expect(button.disabled, id).toBe(true);
      expect(text(button), id).toContain(reason);
      expect(button.getAttribute('data-empty'), id).toBe('true');
    }
    expect(plotButton('steelMill').disabled).toBe(false);
  });

  it('FR-728 after Oil Drilling the Refinery and Power Plant open, as not yet built', () => {
    const plots = cityPlots(withOil(game()), nationOf(withOil(game()), N1));
    for (const id of ['refinery', 'powerPlant']) {
      const plot = plots.find((p) => p.id === id)!;
      expect(plot.emptyReason, id).toBeNull();
      expect(plot.note, id).toBe('Not built yet');
    }
  });

  it('FR-728 a production building shows its capacity; food processing has no limit', () => {
    const state = game();
    const plots = cityPlots(state, nationOf(state, N1));
    const steel = nationOf(state, N1).industry.buildings.steelMill!;
    expect(plots.find((p) => p.id === 'steelMill')!.note).toBe(`Capacity ${steel.capacity + (steel.pendingCapacity ?? 0)}`);
    expect(plots.find((p) => p.id === 'foodProcessing')!.note).toBe('No limit');
  });
});
