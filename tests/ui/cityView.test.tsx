// @vitest-environment jsdom
// FR-726 to FR-728 (Nathan 2026-12-02: "I would prefer like the original game to have a city with all the
// buildings that I can click on to open the different popups"): the City view, the capital drawn as its buildings, each a
// button that opens its screen; an unbuilt building is an empty lot that says why.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityButton, CityView } from '@/components/city/CityView';
import { cityPlots } from '@/components/city/cityView';
import { CapitalModal } from '@/components/CapitalModal';
import { INK_ART_FILES } from '@/components/art/inkArt';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf, setBuilding, setTechnologies } from '../engine/fixtures';
import { powerPlantView, productionCards } from '@/components/capital/capitalView';
import { useMapKeyboard } from '@/hooks/useMapKeyboard';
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
    expect(plotButton('boardOfTrade').querySelector('img')!.getAttribute('data-art')).toBe('ui/market.png');
    expect(plotButton('foreignOffice').querySelector('img')!.getAttribute('data-art')).toBe('ui/diplomacy.png');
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

  it('FR-726 the map\'s City button opens it, and the key "c" opens and closes it (not in a field, not under a dialog); a new game starts on the map', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1 });
    render(<CityButton />);
    const button = screen.getByRole('button', { name: 'City' });
    fireEvent.click(button);
    expect(store().isCityOpen).toBe(true);
    fireEvent.keyDown(window, { key: 'c' });
    expect(store().isCityOpen).toBe(false);
    fireEvent.keyDown(window, { key: 'C' });
    expect(store().isCityOpen).toBe(true);
    act(() => store().closeCity());

    const field = document.createElement('input');
    document.body.appendChild(field);
    fireEvent.keyDown(field, { key: 'c' });
    expect(store().isCityOpen).toBe(false);
    field.remove();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    fireEvent.keyDown(window, { key: 'c' });
    expect(store().isCityOpen).toBe(false);
    dialog.remove();

    act(() => useGameStore.setState({ isCityOpen: true, capitalAt: { section: 'shipyard' } }));
    act(() => store().startNewGame());
    expect(store().isCityOpen).toBe(false);
    expect(store().capitalAt).toEqual({ section: 'industry' });
    // A restored game too (the Saved game dialog's Continue)
    act(() => useGameStore.setState({ isCityOpen: true, capitalAt: { section: 'shipyard' } }));
    const s = store();
    act(() => s.restoreGame({ game: s.game, activeNationId: s.activeNationId, eventLog: [], rankHistory: [], orderLog: [], ordersThisTurn: [] } as never));
    expect(store().isCityOpen).toBe(false);
    expect(store().capitalAt).toEqual({ section: 'industry' });
  });

  it('FR-726 the focus comes back where it was when the City closes; under the City the map keys do nothing (Escape keeps a selection)', () => {
    const Keys = () => { useMapKeyboard(); return null; };
    useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1 });
    render(<><Keys /><CityButton /><CityView /></>);
    const button = screen.getByRole('button', { name: 'City' });
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Back to map' }));
    act(() => useGameStore.setState({ selectedTileId: 'tile-1' }));
    const zoom = store().zoom;
    fireEvent.keyDown(window, { key: '+' });
    expect(store().zoom).toBe(zoom);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(store().isCityOpen).toBe(false);
    expect(store().selectedTileId).toBe('tile-1');
    expect(document.activeElement).toBe(button);
  });

  it('FR-726 the button sits above the zoom steps over the map; the scene draws under the top bar and over the map (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).toMatch(/\.cityButton \{[^}]*left: 12px;[^}]*bottom: 52px;[^}]*z-index: 9;/);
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
      ['powerPlant', 'Industry'],
      ['railyard', 'Transport'],
      ['shipyard', 'Shipyard'],
    ];
    for (const [id, section] of cases) {
      const { unmount } = openCity(withOil(game()));
      act(() => useGameStore.setState({ lastRejection: { reason: 'stale' } as never }));
      fireEvent.click(plotButton(id));
      expect(store().isCapitalOpen, id).toBe(true);
      expect(store().lastRejection, id).toBeNull();
      expect(store().isCityOpen, id).toBe(true);
      const capital = render(<CapitalModal />);
      const sections = within(screen.getByRole('navigation', { name: 'Capital sections' })).getAllByRole('button');
      expect(sections.filter((b) => b.getAttribute('aria-expanded') === 'true').map((b) => b.textContent), id).toEqual([section]);
      capital.unmount();
      unmount();
    }
  });

  it('FR-727 an industry building\'s card, or the Power Plant\'s, scrolls into view in the Capital', () => {
    const scrolled: string[] = [];
    // jsdom has no scrollIntoView: give it one that records its element
    const had = Object.hasOwn(Element.prototype, 'scrollIntoView');
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.getAttribute('data-testid') ?? '');
    };
    for (const id of ['lumberMill', 'powerPlant']) {
      const { unmount } = openCity(withOil(game()));
      fireEvent.click(plotButton(id));
      const capital = render(<CapitalModal />);
      capital.unmount();
      unmount();
    }
    if (!had) delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    expect(scrolled).toEqual(['building-lumberMill', 'power-plant']);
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

  it('FR-728 a capped mill of size 0 is a lot that says "Not built"; capacity counts the pending build', () => {
    let state = setBuilding(game(), N1, 'steelMill', { capacity: 0, pendingCapacity: 0 });
    state = setBuilding(state, N1, 'lumberMill', { capacity: 2, pendingCapacity: 2 });
    const plots = cityPlots(state, nationOf(state, N1));
    expect(plots.find((p) => p.id === 'steelMill')).toMatchObject({ emptyReason: 'Not built', note: 'Not built' });
    expect(plots.find((p) => p.id === 'lumberMill')).toMatchObject({ emptyReason: null, note: 'Capacity 4' });
  });

  it('FR-728 FR-727 a plot opens exactly when the Capital shows its card (parity with productionCards and powerPlantView)', () => {
    const states = [game(), withOil(game()), setBuilding(game(), N1, 'textileMill', { capacity: 0, pendingCapacity: 0 }), newGame({ seed: 1, world: 'continent' })];
    for (const state of states) {
      const nation = nationOf(state, N1);
      const cards = new Set<string>(productionCards(state, nation).map((c) => c.building));
      if (powerPlantView(state, nation)) cards.add('powerPlant');
      const open = cityPlots(state, nation).filter((p) => p.target.kind === 'capital' && p.target.section === 'industry' && p.target.building && p.emptyReason === null);
      expect(new Set(open.map((p) => p.id))).toEqual(cards);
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
