// @vitest-environment jsdom
// FR-726 to FR-730 (Nathan 2026-12-02: "I would prefer like the original game to have a city with all the
// buildings that I can click on to open the different popups"): the City view, the capital drawn as its buildings, each a
// button that opens its screen; an unbuilt building is an empty lot that says why.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityButton, CityView, pageUrl } from '@/components/city/CityView';
import { cityPlots, type CityPlot } from '@/components/city/cityView';
import { CITY_BASE_ART, CITY_DEVELOPMENT_BASE, LAYER_OF, cityPatches, hitClipPath, labelAnchor } from '@/components/city/cityDevelopment';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { HUD_FOOD, HUD_STOCK } from '@/components/city/CityHud';
import { BUILDINGS } from '@/definisions/industryBuildings';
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

describe('FR-940 to FR-943 the City draws the development set', () => {
  // The handoff of 2026-12-07 ("Centered city development"): one base and a registered patch per building at its size,
  // all scaled together, like the original game's capital
  const layerImgs = () => [...screen.getByTestId('city-scene').querySelectorAll<HTMLImageElement>('img[data-layer]')];

  it('FR-940 the base and each drawn patch sit at their registered box and z-index, in percent of the 1536 x 1024 canvas', () => {
    const state = game();
    openCity(state);
    const base = screen.getByTestId('city-base') as HTMLImageElement;
    expect(base.getAttribute('src')).toBe(CITY_BASE_ART);
    const nation = nationOf(state, N1);
    const patches = cityPatches(nation, cityPlots(state, nation));
    expect(layerImgs().map((img) => img.getAttribute('data-layer'))).toEqual(patches.map((p) => p.layer.id));
    for (const [i, img] of layerImgs().entries()) {
      const { layer, level, src } = patches[i];
      expect(img.getAttribute('src'), layer.id).toBe(src);
      expect(img.getAttribute('data-level'), layer.id).toBe(String(level));
      expect([img.style.left, img.style.top, img.style.width, img.style.height, img.style.zIndex], layer.id).toEqual([
        `${(layer.x / 1536) * 100}%`, `${(layer.y / 1024) * 100}%`, `${(layer.width / 1536) * 100}%`, `${(layer.height / 1024) * 100}%`, String(layer.zIndex),
      ]);
    }
    // Every picture is decorative, under one aria-hidden layer: the labels are the City's controls and hold no picture
    for (const img of [base, ...layerImgs()]) {
      expect(img.getAttribute('alt')).toBe('');
      expect(img.getAttribute('decoding')).toBe('async');
      expect(img.closest('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(screen.getByRole('list', { name: 'Buildings' }).querySelectorAll('img')).toHaveLength(0);
  });

  it('FR-939 FR-940 a steel mill of capacity 0 draws no patch and its label says "Not built"; at capacity 8 it draws level 3', () => {
    const { unmount } = openCity(setBuilding(game(), N1, 'steelMill', { capacity: 0, pendingCapacity: 0 }));
    expect(layerImgs().some((img) => img.getAttribute('data-layer') === 'steel-mill')).toBe(false);
    expect(plotButton('steelMill').disabled).toBe(true);
    expect(text(plotButton('steelMill'))).toContain('Not built');
    unmount();
    openCity(setBuilding(game(), N1, 'steelMill', { capacity: 8, pendingCapacity: 0 }));
    const steel = layerImgs().find((img) => img.getAttribute('data-layer') === 'steel-mill')!;
    expect(steel.getAttribute('src')).toBe(`${CITY_DEVELOPMENT_BASE}overlays/steel-mill-l3.png`);
  });

  it('FR-339 the City\'s pictures load only while it is open: nothing is mounted on the map', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1, isCityOpen: false });
    const { container } = render(<CityView />);
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('FR-941 each label stands at its anchor near the bottom of its layer (the plots\' order, names and targets unchanged)', () => {
    openCity();
    for (const plot of cityPlots(game(), nationOf(game(), N1))) {
      const li = plotButton(plot.id).closest('li')!;
      const at = labelAnchor(plot.id);
      expect([li.style.getPropertyValue('--x'), li.style.getPropertyValue('--y')], plot.id).toEqual([`${(at.x / 1536) * 100}%`, `${(at.y / 1024) * 100}%`]);
      expect(li.getAttribute('data-plot')).toBe(plot.id);
    }
  });

  it('FR-942 an open plot alone on its layer is also its picture\'s click area: aria-hidden, out of the Tab order, it opens the plot and hands the focus to the label', () => {
    const state = withOil(game());
    openCity(state);
    const hits = [...screen.getByTestId('city-scene').querySelectorAll<HTMLElement>('[data-hit]')];
    const open = cityPlots(state, nationOf(state, N1)).filter((p) => p.emptyReason === null && LAYER_OF[p.id].plots.length === 1);
    expect(hits.map((h) => h.getAttribute('data-hit'))).toEqual(open.map((p) => p.id));
    // Not the Capitol's three nor the campus's two (several plots on one layer), not the Armoury here (no army)
    for (const id of ['capitol', 'boardOfTrade', 'foreignOffice', 'university', 'tradeSchool', 'armoury']) expect(hits.map((h) => h.dataset.hit), id).not.toContain(id);
    for (const hit of hits) {
      const layer = LAYER_OF[hit.dataset.hit as CityPlot['id']];
      expect(hit.tabIndex).toBe(-1);
      expect(hit.closest('[aria-hidden="true"]')).not.toBeNull();
      expect([hit.style.left, hit.style.top, hit.style.zIndex], layer.id).toEqual([`${(layer.x / 1536) * 100}%`, `${(layer.y / 1024) * 100}%`, String(layer.zIndex)]);
      expect(hit.style.clipPath, layer.id).toBe(hitClipPath(layer));
    }
    fireEvent.click(hits.find((h) => h.dataset.hit === 'lumberMill')!);
    expect(store().cityBuilding).toBe('lumberMill');
    expect(document.activeElement).toBe(plotButton('lumberMill'));
    act(() => store().closeCityBuilding());
    fireEvent.click(hits.find((h) => h.dataset.hit === 'warehouse')!);
    expect(store().isWarehouseOpen).toBe(true);
  });

  it('FR-942 a disabled plot has no click area: before Oil Drilling neither the refinery nor the Power Plant', () => {
    openCity(game());
    const hits = [...screen.getByTestId('city-scene').querySelectorAll<HTMLElement>('[data-hit]')].map((h) => h.dataset.hit);
    expect(hits).not.toContain('refinery');
    expect(hits).not.toContain('powerPlant');
    expect(plotButton('refinery').disabled).toBe(true);
  });

  it('FR-940 FR-941 FR-943 the scene keeps its 3:2 shape as large as fits, the labels over the pictures; at 1100 px and below the labels are cards under it (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).toMatch(/\.stage \{[^}]*container-type: size;/);
    expect(css).toMatch(/\.scene \{[^}]*width: min\(100cqw, 150cqh\);[^}]*aspect-ratio: 3 \/ 2;/);
    expect(css).toMatch(/\.layers \{[^}]*position: absolute;[^}]*inset: 0;[^}]*z-index: 0;/);
    expect(css).toMatch(/\.grid \{[^}]*z-index: 1;[^}]*pointer-events: none;/);
    expect(css).toMatch(/\.plot \{[^}]*left: var\(--x\);[^}]*top: var\(--y\);[^}]*transform: translate\(-50%, -100%\);[^}]*pointer-events: auto;/);
    const cards = css.slice(css.indexOf('@media (max-width: 1100px) {'), css.indexOf('@media (max-width: 900px) {'));
    for (const rule of [/\.stage \{[^}]*container-type: normal;/, /\.layers \{[^}]*position: relative;[^}]*aspect-ratio: 3 \/ 2;/, /\.grid \{[^}]*position: static;[^}]*display: grid;/, /\.plot \{[^}]*position: static;/]) {
      expect(cards, String(rule)).toMatch(rule);
    }
    // No size cap from the sprite plots survives (review of FR-935: the Capitol's 160 px leaked into the scene)
    expect(css).not.toMatch(/data-plot=/);
    expect(css).not.toMatch(/\.stand\b|\.picture\b/);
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

describe('FR-870 the City\'s pictures load wherever the game is served', () => {
  // Nathan 2026-12-04: "city image is not loading" in the playable preview, which serves the pack from relative paths. A
  // relative url() in a custom property resolved against the CSS chunk's folder there, so the picture was never found.
  it('FR-870 the grass in a custom property is an absolute address on the page, also from a relative path; the scene is images', () => {
    openCity();
    const view = screen.getByTestId('city-view');
    expect(view.style.getPropertyValue('--city-grass')).toMatch(/^url\(https?:\/\//);
    // FR-940: the base and the patches are <img> elements, which resolve against the page themselves
    expect(view.style.getPropertyValue('--city-scene')).toBe('');
    expect(screen.getByTestId('city-base').tagName).toBe('IMG');
    const base = document.baseURI;
    expect(pageUrl('assets/ink-and-wash/city/city-ground.png')).toBe(`url(${new URL('assets/ink-and-wash/city/city-ground.png', base).href})`);
    expect(pageUrl('assets/ink-and-wash/city/city-ground.png')).not.toContain('nxt/static');
  });
});
