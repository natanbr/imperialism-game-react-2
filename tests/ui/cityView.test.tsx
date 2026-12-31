// @vitest-environment jsdom
// FR-726 to FR-730 (Nathan 2026-12-02: "I would prefer like the original game to have a city with all the
// buildings that I can click on to open the different popups"): the City view, the capital drawn as its buildings, each a
// button that opens its screen; an unbuilt building is an empty lot that says why.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityButton, CityView } from '@/components/city/CityView';
import { cityPlots, type CityPlot } from '@/components/city/cityLayout';
import { CITY_BASE_ART, CITY_DEVELOPMENT_BASE, LAYER_OF, cityPatches, hitClipPath, labelAnchor, labelledPlot } from '@/components/city/cityDevelopment';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { cityFood } from '@/components/city/cityFood';
import { BUILDINGS } from '@/definisions/industryBuildings';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { MaterialType, ResourceType } from '@/types/Resource';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf, setBuilding, setIndustry, setTechnologies, setWarehouse } from '../engine/fixtures';
import { labourView, powerPlantView, productionCards } from '@/components/capital/capitalView';
import { useMapKeyboard } from '@/hooks/useMapKeyboard';
import { text } from './domText';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
import { transportNeeds } from '@/engine/industry/transportNeeds';
import { PaneRows } from './pane';

/** FR-1256: per commodity what the transport plan hauls this turn (J14's figures over the Transport dialog's plan). */
const hauls = (state: GameState): Record<string, number> => {
  const nation = nationOf(state, N1);
  const rows = transportNeeds(state, N1, knownFreightPlan(state, N1, nation.transportCapacity ?? 0).shipments);
  return Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, r.haul]));
};

const ROOT = join(__dirname, '..', '..');

// Re-recorded by FR-1047, FR-1048 (roadmap G8): no Capitol or Board of Trade plot; the Armoury, then the Capitol's halves
// Re-recorded by FR-1075, FR-1076 (roadmap G11): the station is the Transport Office, the train the Railyard
const PLOT_NAMES = [
  'Armoury', 'Trade School', 'Foreign Office', 'University', 'Warehouse',
  'Steel mill', 'Lumber mill', 'Textile mill', 'Food processing', 'Refinery', 'Power Plant',
  'Metal works', 'Furniture factory', 'Clothing factory',
  'Transport Office', 'Railyard', 'Shipyard',
];

function openCity(state: GameState = game()) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true });
  return render(<CityView />);
}

const plotButton = (id: string) => screen.getByTestId(`city-${id}`) as HTMLButtonElement;
const nameOf = (button: HTMLElement) => button.getAttribute('aria-label') ?? button.querySelector('[class*="name"]')!.textContent;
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

  it('FR-1402 the City button stands in the pane\'s row of screens; FR-726 the scene draws under the top bar and over the map (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).not.toMatch(/\.cityButton/);
    render(<PaneRows />);
    expect(within(screen.getByTestId('pane-screens')).getByRole('button', { name: 'City' })).toBeTruthy();
    expect(css).toMatch(/\.city \{[^}]*top: var\(--topbar-height\);[^}]*z-index: 20;/);
  });
});

describe('FR-727 FR-729 a building opens its own popup', () => {
  // Nathan 2026-12-02: "when clicking on the build inside the city it should open the inner popup"
  // Re-recorded by FR-1041 (roadmap G1): the popup no longer has the labour bar (the City HUD shows labour)
  it('FR-729 FR-1041 each building opens its own popup over the City, with only its own part and no labour bar', () => {
    const cases: [string, string, string][] = [
      ['steelMill', 'Steel mill', '[data-testid="building-steelMill"]'],
      ['lumberMill', 'Lumber mill', '[data-testid="building-lumberMill"]'],
      ['foodProcessing', 'Food processing', '[data-testid="building-foodProcessing"]'],
      ['powerPlant', 'Power Plant', '[data-testid="power-plant"]'],
      ['tradeSchool', 'Trade School', '[data-testid="unit-grid"] ul[aria-label="Workers"]'],
      ['railyard', 'Railyard', '[data-testid="freight-cars"]'],
      ['university', 'University', '[data-testid="unit-grid"] ul[aria-label="Civilians"]'],
      // Re-recorded by FR-1061 (roadmap G3): the Shipyard is the unit grid of ships (was its stepper panel); FR-1209 its two lists stand in the "Ships" group
      ['shipyard', 'Shipyard', '[data-testid="unit-grid"] [role="group"][aria-label="Ships"]'],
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
      expect(within(dialog).queryByTestId('labour-panel'), id).toBeNull();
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

  // Re-recorded by FR-1040: the Expand button is the banner's Upgrade icon
  it('FR-729 FR-1040 the popup sends its orders as the Capital\'s card does', () => {
    openCity(setWarehouse(game(), N1, { lumber: 20, steel: 20 }));
    const orders: unknown[] = [];
    act(() => useGameStore.setState({ submitOrder: ((o: unknown) => { orders.push(o); return { ok: true }; }) as never }));
    fireEvent.click(plotButton('lumberMill'));
    render(<CityBuildingModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade Lumber mill' }));
    // FR-1720: the icon asks first
    expect(orders).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ nationId: N1 });
  });

  // Re-recorded by FR-1047: the Capitol is no plot (the top bar's Open Capital opens the whole Capital)
  it('FR-727 FR-1047 no plot opens the whole Capital; a new game closes a popup', () => {
    openCity();
    expect(screen.queryByTestId('city-capitol')).toBeNull();
    expect(cityPlots(game(), nationOf(game(), N1)).some((p) => (p.target.kind as string) === 'capital')).toBe(false);
    act(() => useGameStore.setState({ cityBuilding: 'steelMill' }));
    act(() => store().startNewGame({ seed: 2 }));
    expect(store().cityBuilding).toBeNull();
  });

  // Re-recorded by FR-1047: the Board of Trade is the HUD's button (FR-1050), no plot
  it('FR-727 FR-1047 Warehouse, Foreign Office and (with provinces) Armoury open their dialogs', () => {
    const cases: [string, 'isWarehouseOpen' | 'isDiplomacyOpen' | 'isArmouryOpen'][] = [
      ['warehouse', 'isWarehouseOpen'],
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

describe('FR-730 FR-981 the City has its own HUD, icons and numbers only', () => {
  // Nathan 2026-12-08: "we don't need text in the HUD it's enough to show labor icons, food requierment (livestock and fish
  // are interchangeable therefore is one item) no warehouse info, no capital, transport, trade, diplomacy buttons"
  const hud = () => screen.getByRole('complementary', { name: 'City summary' });
  const value = (el: HTMLElement) => el.querySelector('[class*="hudValue"]')!.textContent;

  it('FR-981 the workers by grade and free of total labour, each a picture and its number; the words are the pictures\' names and a sentence for screen readers', () => {
    const state = game();
    openCity(state);
    const view = labourView(state, nationOf(state, N1));
    for (const g of view.grades) {
      const item = within(hud()).getByTestId(`hud-grade-${g.grade}`);
      expect(value(item), g.grade).toBe(String(g.count));
      expect(item.querySelector('img')!.getAttribute('alt'), g.grade).toMatch(/^(Untrained|Trained|Expert) workers$/);
      expect(item.getAttribute('title'), g.grade).toMatch(new RegExp(`workers: ${g.count}`));
    }
    const labour = within(hud()).getByTestId('hud-labour');
    expect(value(labour)).toBe(`${view.labour.free}/${view.labour.total}`);
    expect(labour.getAttribute('title')).toBe(`Labour: ${view.labour.free} free of ${view.labour.total}, ${view.labour.committed} committed${view.labour.power ? `, ${view.labour.power} from power` : ''}`);
    expect(within(labour).getByRole('img', { name: 'Labour' })).toBeTruthy();
  });

  it('FR-981 the food the meal asks for, held of needed, livestock and fish one item with both pictures; no separate meal cell', () => {
    const state = game();
    openCity(state);
    const items = within(hud()).getByRole('list', { name: "Food for this turn's meal" });
    // FR-1256 re-recorded: with what the transport plan hauls of each raw food
    const food = cityFood(nationOf(state, N1), hauls(state));
    expect(food.map((f) => f.id)).toEqual(['grain', 'fruit', 'meat', 'cannedFood']);
    for (const f of food) {
      const item = within(items).getByTestId(`hud-food-${f.id}`);
      const on = f.transporting ? ` +${f.transporting}` : '';
      expect(value(item), f.id).toBe(`${f.short ? '✗' : ''}${f.held}/${f.needed}${on}`);
      expect(item.getAttribute('title'), f.id).toBe(`${f.name}: ${f.held} held, ${f.needed} needed this turn${f.short ? ', short' : ''}${f.transporting !== undefined ? `, ${f.transporting} transporting` : ''}`);
      expect(within(item).getByRole('img', { name: f.name }), f.id).toBeTruthy();
    }
    const meat = within(items).getByTestId('hud-food-meat');
    expect([...meat.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toHaveLength(2);
    expect(within(items).queryByTestId('hud-meal')).toBeNull();
  });

  it('FR-981 a shortage is the warn colour and a mark, not the colour alone', () => {
    const state = game();
    const nation = nationOf(state, N1);
    nation.warehouse[ResourceType.Grain] = 0;
    nation.warehouse[MaterialType.CannedFood] = 0;
    openCity(state);
    const grain = within(hud()).getByTestId('hud-food-grain');
    expect(grain.getAttribute('data-short')).toBe('true');
    expect(value(grain)!.startsWith('✗')).toBe(true);
    expect(text(grain)).toContain('short');
  });

  // Re-recorded by FR-1406: the orders buttons moved from the strip to the title bar (cityMapG8.test.tsx)
  it('FR-981 FR-1050 no warehouse grid, no Capital button, no button, no word but the pictures\' names', () => {
    openCity(newGame({ seed: 1, world: 'continent' }));
    expect(within(hud()).queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('navigation', { name: 'City screens' })).toBeNull();
    expect(within(hud()).queryByRole('heading')).toBeNull();
    for (const c of ['coal', 'ironOre', 'steel', 'lumber', 'armaments']) expect(within(hud()).queryByTestId(`hud-${c}`), c).toBeNull();
    // The visible text is numbers and marks only
    const visible = [...hud().querySelectorAll('[class*="hudValue"]')].map((el) => el.textContent).join(' ');
    expect(visible).toMatch(/^[\d/✗ +]+$/);
    // Every picture has a name
    for (const img of hud().querySelectorAll('img')) expect(img.getAttribute('alt') !== '' || img.closest('[role="img"][aria-label], button[aria-label]'), img.getAttribute('src')!).toBeTruthy();
    // The Foreign Office (the Capitol's right half) opens Diplomacy; the Railyard its freight cars
    act(() => useGameStore.setState({ isDiplomacyOpen: false }));
    fireEvent.click(plotButton('foreignOffice'));
    expect(store().isDiplomacyOpen).toBe(true);
    fireEvent.click(plotButton('railyard'));
    expect(store().cityBuilding).toBe('railyard');
    // FR-1075: the Transport Office (the station) opens Transport Orders, as the HUD's first button does
    fireEvent.click(plotButton('transportOffice'));
    expect(store().isTransportAllocationOpen).toBe(true);
  });

  it('FR-980 FR-981 the strip stands flush at the scene\'s right, as tall as it; a row under it on an area nearer square than 7:5 (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).toMatch(/\.body \{[^}]*display: flex;/);
    // FR-1046: the strip's left edge is the frame's material band
    expect(css).toMatch(/\.hud \{[^}]*flex: none;[^}]*width: var\(--city-strip\);[^}]*max-height: var\(--city-scene-h\);[^}]*border-width: 0 0 0 var\(--city-band\);/);
    expect(css).toMatch(/@container city-area \(aspect-ratio < 7 \/ 5\)[\s\S]*\.body \{[^}]*flex-direction: column;/);
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*\.body \{[^}]*flex-direction: column;/);
  });
});

describe('FR-960 to FR-963 the City draws the development set', () => {
  // The handoff of 2026-12-07 ("Centered city development"): one base and a registered patch per building at its size,
  // all scaled together, like the original game's capital
  const layerImgs = () => [...screen.getByTestId('city-scene').querySelectorAll<HTMLImageElement>('img[data-layer]')];

  it('FR-960 the base and each drawn patch sit at their registered box and z-index, in percent of the 1536 x 1024 canvas', () => {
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

  it('FR-959 FR-960 a steel mill of capacity 0 draws no patch and its label says "Not built"; at capacity 8 it draws level 3', () => {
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

  // FR-1047: the Capitol's halves have no label (cityMapG8.test.tsx places them)
  it('FR-961 FR-1047 each label stands at its anchor near the bottom of its layer', () => {
    openCity();
    for (const plot of cityPlots(game(), nationOf(game(), N1)).filter((p) => labelledPlot(p.id))) {
      const li = plotButton(plot.id).closest('li')!;
      const at = labelAnchor(plot.id);
      expect([li.style.getPropertyValue('--x'), li.style.getPropertyValue('--y')], plot.id).toEqual([`${(at.x / 1536) * 100}%`, `${(at.y / 1024) * 100}%`]);
      expect(li.getAttribute('data-plot')).toBe(plot.id);
    }
  });

  it('FR-962 an open plot alone on its layer is also its picture\'s click area: aria-hidden, out of the Tab order, it opens the plot and hands the focus to the label', () => {
    const state = withOil(game());
    openCity(state);
    const hits = [...screen.getByTestId('city-scene').querySelectorAll<HTMLElement>('[data-hit]')];
    // Re-recorded by FR-1076 (roadmap G11): the train (the Railyard) is its own area button, like the Capitol's halves
    const open = cityPlots(state, nationOf(state, N1)).filter((p) => p.emptyReason === null && LAYER_OF[p.id].plots.length === 1 && p.id !== 'railyard');
    expect(hits.map((h) => h.getAttribute('data-hit'))).toEqual(open.map((p) => p.id));
    // Not the Capitol's halves (their own buttons, FR-1048), not the Armoury here (no army); the University since FR-1049
    for (const id of ['foreignOffice', 'tradeSchool', 'armoury', 'railyard']) expect(hits.map((h) => h.dataset.hit), id).not.toContain(id);
    expect(hits.map((h) => h.dataset.hit)).toContain('university');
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

  it('FR-962 a disabled plot has no click area: before Oil Drilling neither the refinery nor the Power Plant', () => {
    openCity(game());
    const hits = [...screen.getByTestId('city-scene').querySelectorAll<HTMLElement>('[data-hit]')].map((h) => h.dataset.hit);
    expect(hits).not.toContain('refinery');
    expect(hits).not.toContain('powerPlant');
    expect(plotButton('refinery').disabled).toBe(true);
  });

  it('FR-960 FR-961 FR-963 FR-980 the scene keeps its 3:2 shape as large as fits, the labels over the pictures; at 900 px and below the labels are cards under it (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    // FR-980: the area under the top bar is the size container; the popup's formula gives the scene's height, the ratio its width
    expect(css).toMatch(/\.city \{[^}]*container: city-area \/ size;/);
    expect(css).toMatch(/\.popup \{[^}]*--city-scene-h: min\(\s*calc\(100cqh \/ var\(--ui-zoom\) - 2 \* var\(--city-gap\) - var\(--city-title\) - 2 \* var\(--city-edge\)\),\s*calc\(\(100cqw \/ var\(--ui-zoom\) - 2 \* var\(--city-gap\) - var\(--city-strip\) - 2 \* var\(--city-edge\)\) \/ 1\.5\)\s*\);/);
    expect(css).toMatch(/\.scene \{[^}]*flex: none;[^}]*height: var\(--city-scene-h\);[^}]*aspect-ratio: 3 \/ 2;/);
    expect(css).toMatch(/\.layers \{[^}]*position: absolute;[^}]*inset: 0;[^}]*z-index: 0;/);
    expect(css).toMatch(/\.grid \{[^}]*z-index: 1;[^}]*pointer-events: none;/);
    expect(css).toMatch(/\.plot \{[^}]*left: var\(--x\);[^}]*top: var\(--y\);[^}]*transform: translate\(-50%, -100%\);[^}]*pointer-events: auto;/);
    const cards = css.slice(css.indexOf('@media (max-width: 900px) {'), css.indexOf('@media (max-width: 480px) {'));
    for (const rule of [/\.scene \{[^}]*display: contents;/, /\.layers \{[^}]*position: relative;[^}]*aspect-ratio: 3 \/ 2;/, /\.hud \{[^}]*order: 1;/, /\.grid \{[^}]*order: 2;[^}]*position: static;[^}]*display: grid;/, /\.plot,\s*\.areaPlot \{[^}]*position: static;/]) {
      expect(cards, String(rule)).toMatch(rule);
    }
    // No size cap from the sprite plots survives (review of FR-955: the Capitol's 160 px leaked into the scene)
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
  it('FR-870 FR-980 every picture of the City is an <img>, which resolves against the page; no picture in a custom property', () => {
    openCity();
    const view = screen.getByTestId('city-view');
    for (const el of [view, ...view.querySelectorAll<HTMLElement>('*')]) expect(el.getAttribute('style') ?? '', el.tagName).not.toMatch(/url\(/);
    expect(screen.getByTestId('city-base').tagName).toBe('IMG');
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    expect(css).not.toMatch(/url\(/);
  });
});

// FR-1091 (owner 2026-12-10, roadmap H3): "when there is not enough food workers become sick, new icon needed and losing
// working power" — the food system already makes them sick (no labour); the HUD now shows the count and the labour lost.
describe('FR-1091 sick workers in the City HUD', () => {
  const hud = () => screen.getByRole('complementary', { name: 'City summary' });
  it('FR-1091 no sick item while nobody is sick', () => {
    openCity(game());
    expect(within(hud()).queryByTestId('hud-sick')).toBeNull();
    expect(within(hud()).getByTestId('hud-labour').getAttribute('title')).not.toMatch(/sickness/);
  });

  it('FR-1091 1 untrained and 1 expert sick: the sick icon, "2 −5" marked short, the labour lost in both sentences', () => {
    const state = setIndustry(game(), N1, { sick: { untrained: 1, trained: 0, expert: 1 } });
    openCity(state);
    const item = within(hud()).getByTestId('hud-sick');
    expect(item.querySelector('[data-art="sick-worker-standin"]')).not.toBeNull();
    expect(item.dataset.short).toBe('true');
    expect(item.querySelector('[class*="hudValue"]')!.textContent).toBe('✗2 −5');
    expect(item.getAttribute('title')).toBe('Sick: 2 workers, 5 labour lost this turn (fed only another raw food last turn)');
    const labour = within(hud()).getByTestId('hud-labour');
    expect(labour.getAttribute('title')).toMatch(/, 5 lost to sickness$/);
    expect(labourView(state, nationOf(state, N1)).labour.total).toBe(12 - 5);
  });
});

// FR-1119, FR-1210 (roadmap J16, owner 2026-12-11: "we need place to see the current cargo size"): the holds in the City HUD
describe('FR-1210 the cargo holds in the City HUD', () => {
  const hud = () => screen.getByRole('complementary', { name: 'City summary' });
  const value = (el: HTMLElement) => el.querySelector('[class*="hudValue"]')!.textContent;
  /** Four holds with this turn's offers and bids of `used` units. */
  function withHolds(used: number): GameState {
    const state = game();
    const nations = state.nations.map((n) => (n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds: 4 } } : n));
    const market = state.market && { ...state.market, orders: { ...state.market.orders, [N1]: { sell: { [MaterialType.Fabric]: Math.min(1, used) }, buy: { [MaterialType.Lumber]: Math.max(0, used - 1) } } } };
    return { ...state, nations, ...(market && { market }) };
  }

  it('FR-1210 the Trader\'s picture, left/total, and "Holds 4 (2 left)" as its sentence, after the labour', () => {
    openCity(withHolds(2));
    const item = within(hud()).getByTestId('hud-holds');
    expect(value(item)).toBe('2/4');
    expect(item.getAttribute('title')).toBe('Holds 4 (2 left): units the merchant marine can carry this turn, sales and purchases together');
    expect(within(item).getByRole('img', { name: 'Cargo holds' })).toBeTruthy();
    expect(item.hasAttribute('data-short')).toBe(false);
    const items = [...hud().querySelectorAll('li[data-testid]')].map((li) => li.getAttribute('data-testid'));
    expect(items.indexOf('hud-holds')).toBe(items.indexOf('hud-labour') + 1);
  });

  it('FR-1210 none left: marked short', () => {
    openCity(withHolds(4));
    const item = within(hud()).getByTestId('hud-holds');
    expect(value(item)).toBe('✗0/4');
    expect(item.getAttribute('data-short')).toBe('true');
    expect(item.getAttribute('title')).toMatch(/^Holds 4 \(0 left\)/);
  });
});

describe('FR-1256 food on the way (OC-42: the original\'s "Needed 4, Transporting 7")', () => {
  const hud = () => screen.getByRole('complementary', { name: 'City summary' });
  const value = (el: HTMLElement) => el.querySelector('[class*="hudValue"]')!.textContent;

  it('FR-1256 each raw food adds what the transport plan hauls this turn: grain 4, fruit 3, livestock or fish 1 (fish); canned food none', () => {
    const state = newGame({ seed: 1, world: 'continent' });
    openCity(state);
    const nation = nationOf(state, N1);
    const needs = cityFood(nation);
    const grain = within(hud()).getByTestId('hud-food-grain');
    const g = needs.find((f) => f.id === 'grain')!;
    expect(value(grain)).toBe(`${g.held}/${g.needed} +4`);
    expect(grain.getAttribute('title')).toBe(`Grain: ${g.held} held, ${g.needed} needed this turn, 4 transporting`);
    expect(value(within(hud()).getByTestId('hud-food-fruit'))!.endsWith(' +3')).toBe(true);
    const meat = within(hud()).getByTestId('hud-food-meat');
    expect(value(meat)!.endsWith(' +1')).toBe(true);
    expect(meat.getAttribute('title')).toMatch(/, 1 transporting$/);
    const cans = within(hud()).getByTestId('hud-food-cannedFood');
    expect(value(cans)).not.toContain('+');
    expect(cans.getAttribute('title')).not.toContain('transporting');
  });

  it('FR-1256 a plan that ships no grain: "0 transporting" in words, no "+" in the number; the shortage mark is still FR-981\'s', () => {
    const s = newGame({ seed: 1, world: 'continent' });
    const state: GameState = { ...s, transportAllocationsByNation: { ...s.transportAllocationsByNation, [N1]: { [ResourceType.Grain]: 0 } } };
    openCity(state);
    const grain = within(hud()).getByTestId('hud-food-grain');
    expect(value(grain)).not.toContain('+');
    expect(grain.getAttribute('title')).toMatch(/, 0 transporting$/);
  });
});
