// @vitest-environment jsdom
// FR-726 to FR-730 (Nathan 2026-12-02: "I would prefer like the original game to have a city with all the
// buildings that I can click on to open the different popups"): the City view, the capital drawn as its buildings, each a
// button that opens its screen; an unbuilt building is an empty lot that says why.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityButton, CityView, pageUrl } from '@/components/city/CityView';
import { CITY_SPOTS, cityPlots, type CityPlot } from '@/components/city/cityView';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { HUD_FOOD, HUD_STOCK } from '@/components/city/CityHud';
import { BUILDINGS } from '@/definisions/industryBuildings';
import { CITY_GROUND_ART, INK_ART_FILES } from '@/components/art/inkArt';
import { useGameStore } from '@/store/rootStore';
import { foodForecast, newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf, setBuilding, setTechnologies } from '../engine/fixtures';
import { labourView, powerPlantView, productionCards } from '@/components/capital/capitalView';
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
    const buildings = screen.getByRole('list', { name: 'Buildings' });
    const pictures = [...buildings.querySelectorAll('img')];
    expect(buildings.querySelectorAll('button img')).toHaveLength(PLOT_NAMES.length);
    for (const img of pictures) {
      expect(files.has(img.getAttribute('data-art')!), img.getAttribute('src')!).toBe(true);
      expect(img.getAttribute('alt')).toBe('');
    }
    expect(plotButton('steelMill').querySelector('img')!.getAttribute('data-art')).toBe('buildings/steel-mill.png');
    expect(plotButton('capitol').querySelector('img')!.getAttribute('data-art')).toBe('buildings/capitol.png');
    // FR-934, FR-935: the two offices and the Capitol are buildings like the others, standing on their plot's bottom
    expect(plotButton('boardOfTrade').querySelector('img')!.getAttribute('data-art')).toBe('buildings/board-of-trade.png');
    expect(plotButton('foreignOffice').querySelector('img')!.getAttribute('data-art')).toBe('buildings/foreign-office.png');
    for (const img of pictures) expect(img.getAttribute('data-art-anchor'), img.getAttribute('data-art')!).toBe('bottom-center');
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

describe('FR-727 FR-729 a building opens its own popup', () => {
  // Nathan 2026-12-02: "when clicking on the build inside the city it should open the inner popup"
  it('FR-729 each building opens its own popup over the City, with only its card or panel and the labour bar', () => {
    const cases: [string, string, string][] = [
      ['steelMill', 'Steel mill', '[data-testid="building-steelMill"]'],
      ['lumberMill', 'Lumber mill', '[data-testid="building-lumberMill"]'],
      ['foodProcessing', 'Food processing', '[data-testid="building-foodProcessing"]'],
      ['powerPlant', 'Power Plant', '[data-testid="power-plant"]'],
      ['tradeSchool', 'Trade School', 'section[aria-label="Trade School"]'],
      ['railyard', 'Railyard', '[data-testid="freight-cars"]'],
      ['university', 'University', 'section[aria-label="University"]'],
      ['shipyard', 'Shipyard', 'section[aria-label="Shipyard"]'],
    ];
    for (const [id, name, part] of cases) {
      const { unmount } = openCity(withOil(game()));
      act(() => useGameStore.setState({ lastRejection: { reason: 'stale' } as never }));
      fireEvent.click(plotButton(id));
      expect(store().cityBuilding, id).toBe(id);
      expect(store().isCapitalOpen, id).toBe(false);
      expect(store().lastRejection, id).toBeNull();
      expect(store().isCityOpen, id).toBe(true);
      const popup = render(<CityBuildingModal />);
      const dialog = screen.getByRole('dialog', { name: name });
      expect(dialog.querySelector(part), id).not.toBeNull();
      // Its own card alone: no other building's card, no Capital sections
      expect(dialog.querySelectorAll('[data-testid^="building-"], [data-testid="power-plant"]').length, id).toBe(part.includes('building-') || part.includes('power-plant') ? 1 : 0);
      expect(within(dialog).queryByRole('navigation', { name: 'Capital sections' }), id).toBeNull();
      expect(within(dialog).getByTestId('labour-panel'), id).toBeTruthy();
      popup.unmount();
      act(() => store().closeCityBuilding());
      unmount();
    }
  });

  it('FR-729 the popup closes by its button and Escape, leaving the City open; Escape is the popup\'s while it is open', () => {
    openCity();
    fireEvent.click(plotButton('textileMill'));
    const popup = render(<CityBuildingModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Close Textile mill' }));
    expect(store().cityBuilding).toBeNull();
    popup.rerender(<CityBuildingModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(plotButton('textileMill'));
    popup.rerender(<CityBuildingModal />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(store().cityBuilding).toBeNull();
    expect(store().isCityOpen).toBe(true);
  });

  it('FR-729 the popup\'s card sends its orders as the Capital\'s does', () => {
    openCity();
    const orders: unknown[] = [];
    act(() => useGameStore.setState({ submitOrder: ((o: unknown) => { orders.push(o); return { ok: true }; }) as never }));
    fireEvent.click(plotButton('lumberMill'));
    render(<CityBuildingModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Expand Lumber mill' }));
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ nationId: N1 });
  });

  it('FR-727 the Capitol opens the whole Capital on Industry; a new game closes a popup', () => {
    openCity();
    fireEvent.click(plotButton('capitol'));
    expect(store().isCapitalOpen).toBe(true);
    expect(store().capitalAt).toEqual({ section: 'industry' });
    expect(store().cityBuilding).toBeNull();
    act(() => useGameStore.setState({ cityBuilding: 'steelMill' }));
    act(() => store().startNewGame({ seed: 2 }));
    expect(store().cityBuilding).toBeNull();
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

describe('FR-730 the City has its own HUD', () => {
  it('FR-730 it shows the workforce by grade, free and total labour, the meal and the food held', () => {
    const state = game();
    openCity(state);
    const nation = nationOf(state, N1);
    const hud = screen.getByRole('complementary', { name: 'City summary' });
    const view = labourView(state, nation);
    for (const g of view.grades) expect(text(within(hud).getByTestId(`hud-grade-${g.grade}`)), g.grade).toContain(String(g.count));
    expect(text(within(hud).getByTestId('hud-labour'))).toContain(`${view.labour.free} / ${view.labour.total}`);
    const meal = foodForecast(state, N1);
    expect(text(within(hud).getByTestId('hud-meal'))).toContain(`${meal.fed} of ${meal.mouths} fed`);
    for (const c of [...HUD_FOOD, ...HUD_STOCK]) expect(text(within(hud).getByTestId(`hud-${c}`)), c).toContain(String(nation.warehouse[c] ?? 0));
  });

  it('FR-730 its buttons open the Capital, transport orders, trade and diplomacy', () => {
    const cases: [string, 'isCapitalOpen' | 'isTransportAllocationOpen' | 'isMarketOpen' | 'isDiplomacyOpen'][] = [
      ['Capital', 'isCapitalOpen'],
      ['Transport', 'isTransportAllocationOpen'],
      ['Trade', 'isMarketOpen'],
      ['Diplomacy', 'isDiplomacyOpen'],
    ];
    for (const [name, flag] of cases) {
      const { unmount } = openCity();
      const nav = screen.getByRole('navigation', { name: 'City screens' });
      fireEvent.click(within(nav).getByRole('button', { name }));
      expect(store()[flag], name).toBe(true);
      unmount();
    }
  });

  it('FR-730 it stands at the right of the buildings, and under them on a narrow window (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).toMatch(/\.main \{[^}]*display: flex;/);
    expect(css).toMatch(/\.hud \{[^}]*flex: 0 0 272px;[^}]*border-left:/);
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*\.main \{[^}]*flex-direction: column;/);
  });
});

describe('FR-731 the City is the painted capital', () => {
  // Nathan 2026-12-02 picked option A of three mockups: the pack's painted city scene with the buildings in its lots
  it('FR-731 FR-935 the scene draws city/capital-ground.png from the art table; every plot stands on its own spot inside the picture', () => {
    openCity();
    const view = screen.getByTestId('city-view');
    expect(view.style.getPropertyValue('--city-scene')).toBe(`url(${new URL(CITY_GROUND_ART, document.baseURI).href})`);
    expect(CITY_GROUND_ART.endsWith('city/capital-ground.png')).toBe(true);
    // No grass patch over a painted mine any more (FR-935)
    expect(screen.getByTestId('city-scene').querySelectorAll(':scope > div')).toHaveLength(0);
    const ids = cityPlots(game(), nationOf(game(), N1)).map((p) => p.id);
    expect(Object.keys(CITY_SPOTS).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const { x, y, w, ar = 1 } = CITY_SPOTS[id];
      expect(x - w / 2, id).toBeGreaterThanOrEqual(0);
      expect(x + w / 2, id).toBeLessThanOrEqual(100);
      expect(y - (w * 1.5) / ar, id).toBeGreaterThanOrEqual(0);
      expect(y, id).toBeLessThanOrEqual(100);
      const li = plotButton(id).closest('li')!;
      expect(li.style.getPropertyValue('--x'), id).toBe(`${x}%`);
      expect(li.style.getPropertyValue('--y'), id).toBe(`${y}%`);
    }
  });

  it('FR-731 FR-935 no two plots overlap, and the Capitol is a building like the others (the ground has an empty Capitol site)', () => {
    const ids = Object.keys(CITY_SPOTS) as (keyof typeof CITY_SPOTS)[];
    const box = (id: keyof typeof CITY_SPOTS) => {
      const { x, y, w, ar = 1 } = CITY_SPOTS[id];
      return { l: x - w / 2, r: x + w / 2, t: y - (w * 1.5) / ar, b: y };
    };
    for (const a of ids) for (const b of ids) {
      if (a >= b) continue;
      const p = box(a), q = box(b);
      const overlap = p.l < q.r - 0.01 && q.l < p.r - 0.01 && p.t < q.b - 0.01 && q.t < p.b - 0.01;
      expect(overlap, `${a} ${b}`).toBe(false);
    }
    // The ground no longer draws the Capitol or the mine: no hidden Capitol picture, no grass patch over the mine
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).not.toMatch(/visibility: hidden/);
    expect(css).not.toMatch(/\.patch\b/);
  });

  // FR-935: the lots of city/capital-ground.png (measured on the picture, in % of it): each building's box lies inside
  // its lot across, and its foot (y) inside the lot's depth; the Capitol in the double lot, the railyard on the railway
  // (x 6 to 49, rails at y 82 to 88), the shipyard on the quay (x 66 to 97, its edge at y 84)
  it('FR-935 every building stands in its own lot of the empty-lot ground, in reading order; two lots stay empty', () => {
    const LOTS: Record<string, { l: number; r: number; t: number; b: number }> = {
      university: { l: 11.4, r: 22.6, t: 17.7, b: 29.8 },
      tradeSchool: { l: 23.7, r: 34.8, t: 17.7, b: 29.8 },
      capitol: { l: 35.9, r: 64.3, t: 17.7, b: 29.8 },
      warehouse: { l: 65.4, r: 76.3, t: 17.7, b: 29.8 },
      armoury: { l: 77.3, r: 88.2, t: 17.7, b: 29.8 },
      steelMill: { l: 9.6, r: 22.5, t: 31.5, b: 43.8 },
      lumberMill: { l: 23.6, r: 36, t: 31.5, b: 43.8 },
      textileMill: { l: 37.1, r: 49.5, t: 31.5, b: 43.8 },
      foodProcessing: { l: 50.7, r: 63.2, t: 31.5, b: 43.8 },
      refinery: { l: 64.3, r: 76.7, t: 31.5, b: 43.8 },
      powerPlant: { l: 77.9, r: 90.5, t: 31.5, b: 43.8 },
      metalWorks: { l: 7.7, r: 21.1, t: 60.1, b: 74.3 },
      furnitureFactory: { l: 22.3, r: 35.4, t: 60.1, b: 74.3 },
      clothingFactory: { l: 36.6, r: 49.7, t: 60.1, b: 74.3 },
      boardOfTrade: { l: 51.6, r: 64.8, t: 60.1, b: 74.3 },
      foreignOffice: { l: 66, r: 79.4, t: 60.1, b: 74.3 },
      railyard: { l: 6, r: 49, t: 76.3, b: 91.7 },
      shipyard: { l: 66, r: 97, t: 76.3, b: 91.7 },
    };
    expect(Object.keys(LOTS).sort()).toEqual(Object.keys(CITY_SPOTS).sort());
    for (const [id, lot] of Object.entries(LOTS)) {
      const { x, y, w, ar = 1 } = CITY_SPOTS[id as keyof typeof CITY_SPOTS];
      expect([x - w / 2 >= lot.l, x + w / 2 <= lot.r, y > lot.t, y <= lot.b, ar], id).toEqual([true, true, true, true, 1]);
    }
    // The Capitol is the largest building, in the middle of its double lot
    expect(Math.max(...Object.values(CITY_SPOTS).map((s) => s.w))).toBe(CITY_SPOTS.capitol.w);
    expect(Math.abs(CITY_SPOTS.capitol.x - (35.9 + 64.3) / 2)).toBeLessThan(0.5);
    // Reading order (the Tab order, FR-726): the lot rows top to bottom, each left to right
    const ids = cityPlots(game(), nationOf(game(), N1)).map((p) => p.id).filter((id) => id !== 'railyard' && id !== 'shipyard');
    const rows = [...new Set(ids.map((id) => CITY_SPOTS[id].y))];
    expect(rows).toEqual([...rows].sort((a, b) => a - b));
    for (const row of rows) {
      const xs = ids.filter((id) => CITY_SPOTS[id].y === row).map((id) => CITY_SPOTS[id].x);
      expect(xs, String(row)).toEqual([...xs].sort((a, b) => a - b));
    }
  });

  it('FR-731 the picture keeps its 3:2 shape as large as fits; at 1100 px and below the plots are cards again (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).toMatch(/\.stage \{[^}]*container-type: size;/);
    expect(css).toMatch(/\.scene \{[^}]*width: min\(100cqw, 150cqh\);[^}]*aspect-ratio: 3 \/ 2;[^}]*background-image: var\(--city-scene\);/);
    // The two modes are complements: the scene above 1100 px, the cards at 1100 px and below, no width in between
    expect(css).toContain('@media not (max-width: 1100px) {');
    const cards = css.slice(css.indexOf('@media (max-width: 1100px) {'), css.indexOf('@media (max-width: 900px) {'));
    for (const rule of [/\.stage \{[^}]*container-type: normal;/, /\.scene \{[^}]*aspect-ratio: auto;/, /\.grid \{[^}]*position: static;[^}]*display: grid;/, /\.plot \{[^}]*position: static;/]) {
      expect(cards, String(rule)).toMatch(rule);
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
      const isCard = (p: CityPlot) => p.target.kind === 'building' && (p.id === 'powerPlant' || p.id in BUILDINGS);
      const open = cityPlots(state, nation).filter((p) => isCard(p) && p.emptyReason === null);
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

describe('FR-870 the painted capital loads wherever the game is served', () => {
  // Nathan 2026-12-04: "city image is not loading" in the playable preview, which serves the pack from relative paths. A
  // relative url() in a custom property resolved against the CSS chunk's folder there, so the picture was never found.
  it('FR-870 every City picture in a custom property is an absolute address on the page, also from a relative path', () => {
    openCity();
    const view = screen.getByTestId('city-view');
    for (const name of ['--city-grass', '--city-water', '--city-scene']) {
      expect(view.style.getPropertyValue(name), name).toMatch(/^url\(https?:\/\//);
    }
    const base = document.baseURI;
    expect(pageUrl('assets/ink-and-wash/city/city-ground.png')).toBe(`url(${new URL('assets/ink-and-wash/city/city-ground.png', base).href})`);
    expect(pageUrl('assets/ink-and-wash/city/city-ground.png')).not.toContain('nxt/static');
  });
});
