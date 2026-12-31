// @vitest-environment jsdom
// FR-1038 to FR-1045 (roadmap G1 and G2, owner feedback 2026-12-09, docs/report/feedback/2026-12-09/README.md): one popup
// style for every City building. One banner on top (picture, title, level, upgrade icon, close), no inner cards, no labour
// or food rows, the recipe "equation" in large pictures, one draggable amount per product. The Railyard: the equation and
// the number of freight cars only. The Capital keeps its cards and its labour bar.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { buildingLevel, equationText, railyardView, recipeEquations } from '@/components/city/buildingPopup';
import { validateSetProduction } from '@/engine/orders/industryOrders';
import CapitalModal from '@/components/CapitalModal';
import { useGameStore } from '@/store/rootStore';
import { GoodsType, MaterialType } from '@/types/Resource';
import type { GameState } from '@/types/GameState';
import type { CityBuildingId } from '@/components/city/cityLayout';
import { game, N1, nationOf, setBuilding, setTechnologies, setWarehouse } from '../engine/fixtures';

const ROOT = join(__dirname, '..', '..');
const withOil = (state: GameState) => setTechnologies(state, N1, ...(nationOf(state, N1).technologies ?? []), 'oilDrilling');
const store = () => useGameStore.getState();

/** Opens one City building's popup over a store holding `state`; returns the orders the popup sends. */
function openPopup(id: CityBuildingId, state: GameState = game()) {
  const orders: Record<string, unknown>[] = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true, cityBuilding: id });
  const real = store().submitOrder;
  act(() => useGameStore.setState({ submitOrder: ((o: Record<string, unknown>) => { orders.push(o); return real(o as never); }) as never }));
  const view = render(<CityBuildingModal />);
  return { orders, view, dialog: () => screen.getAllByRole('dialog')[0] };
}

/** FR-1740: the Upgrade question's Accept. */
const accept = () => fireEvent.click(screen.getByRole('button', { name: 'Accept' }));

const EVERY_POPUP: [CityBuildingId, string][] = [
  ['steelMill', 'Steel mill'], ['lumberMill', 'Lumber mill'], ['textileMill', 'Textile mill'], ['foodProcessing', 'Food processing'],
  ['metalWorks', 'Metal works'], ['furnitureFactory', 'Furniture factory'], ['clothingFactory', 'Clothing factory'], ['refinery', 'Refinery'],
  ['powerPlant', 'Power Plant'], ['tradeSchool', 'Trade School'], ['railyard', 'Railyard'], ['university', 'University'], ['shipyard', 'Shipyard'],
];

describe('FR-1038 one banner on top of every City building popup', () => {
  it('FR-1038 each popup\'s first part is the shared banner: the building\'s picture, its name as the dialog\'s title, and the Close ×', () => {
    for (const [id, name] of EVERY_POPUP) {
      const { view, dialog } = openPopup(id, withOil(game()));
      const d = dialog();
      expect(d.getAttribute('aria-labelledby'), id).toBeTruthy();
      expect(screen.getByRole('dialog', { name }), id).toBe(d);
      const banner = within(d).getByTestId('popup-banner');
      expect(d.firstElementChild, id).toBe(banner);
      expect(banner.querySelector('h2')?.textContent, id).toBe(name);
      expect(banner.querySelector('img[data-art]'), id).not.toBeNull();
      expect(within(banner).getByRole('button', { name: `Close ${name}` }), id).toBeTruthy();
      // One banner only: no panel or card keeps its own heading under it (the unit grid's h3 names the selected item, FR-1056)
      expect([...d.querySelectorAll('h2, h3')].filter((h) => !h.closest('[data-testid="unit-info"]')).length, id).toBe(1);
      view.unmount();
    }
  });

  it('FR-1038 the banner is one component, flush at the top and the full width of the popup (CSS)', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
    const banner = css.match(/\.banner \{[^}]*\}/)![0];
    expect(banner).toMatch(/margin:\s*0/);
    expect(banner).toMatch(/background:\s*var\(--chrome-ribbon\)/);
    const dialog = css.match(/\.buildingDialog \{[^}]*\}/)![0];
    expect(dialog).not.toMatch(/padding/);
  });
});

describe('FR-1039 the banner shows the building\'s level', () => {
  it('FR-1039 the level is the steps of its capacity ladder the built capacity has reached; none for an unlimited or unsized building', () => {
    expect(buildingLevel('steelMill', 0)).toBeNull();
    expect(buildingLevel('steelMill', 2)).toBe(1);
    expect(buildingLevel('steelMill', 4)).toBe(2);
    expect(buildingLevel('steelMill', 7)).toBe(2);
    expect(buildingLevel('steelMill', 24)).toBe(5);
    expect(buildingLevel('steelMill', 32)).toBe(6);
    expect(buildingLevel('metalWorks', 1)).toBe(1);
    expect(buildingLevel('metalWorks', 12)).toBe(5);
    expect(buildingLevel('metalWorks', 16)).toBe(6);
    expect(buildingLevel('powerPlant', 2)).toBe(2);
    expect(buildingLevel('foodProcessing', 5)).toBeNull();
  });

  it('FR-1039 a mill says "Level N" in its banner and the build ordered this turn as "+N next turn"; food processing, the Railyard and the offices have none', () => {
    let state = setBuilding(game(), N1, 'lumberMill', { capacity: 4, pendingCapacity: 4 });
    let { view, dialog } = openPopup('lumberMill', state);
    const banner = within(dialog()).getByTestId('popup-banner');
    expect(within(banner).getByTestId('popup-level').textContent).toBe('Level 2');
    expect(within(banner).getByTestId('popup-pending').textContent).toBe('+4 next turn');
    view.unmount();
    for (const id of ['foodProcessing', 'railyard', 'tradeSchool', 'university', 'shipyard'] as const) {
      ({ view, dialog } = openPopup(id));
      expect(within(dialog()).queryByTestId('popup-level'), id).toBeNull();
      view.unmount();
    }
    state = withOil(game());
    ({ view, dialog } = openPopup('powerPlant', state));
    expect(within(dialog()).queryByTestId('popup-level'), 'an unbuilt plant').toBeNull();
    view.unmount();
  });
});

describe('FR-1740 FR-1741 the Upgrade icon asks before it orders', () => {
  const mill = (stock: Record<string, number>, pendingCapacity = 0) =>
    setBuilding(setWarehouse(game(), N1, stock), N1, 'lumberMill', { capacity: 4, pendingCapacity });
  const openQuestion = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade Lumber mill' }));
    return screen.getByRole('dialog', { name: 'Upgrade Lumber mill' });
  };

  it('FR-1740 it opens a second popup with the capacity, each material needed and held, Accept and Decline; only Accept orders', () => {
    const { orders } = openPopup('lumberMill', mill({ lumber: 20, steel: 5 }));
    let question = openQuestion();
    expect(orders).toEqual([]);
    expect(within(question).getByTestId('upgrade-capacity').textContent).toMatch(/4.*8/);
    expect(within(question).getByTestId('upgrade-lumber').textContent).toBe('4 Lumber20 in the warehouse');
    expect(within(question).getByTestId('upgrade-steel').textContent).toBe('4 Steel5 in the warehouse');
    // Enter does not spend by accident: the focus starts on Decline
    expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Decline' }));
    fireEvent.click(within(question).getByRole('button', { name: 'Decline' }));
    expect(screen.queryByRole('dialog', { name: 'Upgrade Lumber mill' })).toBeNull();
    question = openQuestion();
    fireEvent.keyDown(question, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Upgrade Lumber mill' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Lumber mill' })).toBeTruthy();
    expect(orders).toEqual([]);
    openQuestion();
    accept();
    expect(orders).toEqual([{ kind: 'expandBuilding', nationId: N1, building: 'lumberMill' }]);
    expect(screen.queryByRole('dialog', { name: 'Upgrade Lumber mill' })).toBeNull();
    expect(screen.getByTestId('popup-pending').textContent).toBe('+4 next turn');
  });

  it('FR-1741 with too little in the warehouse Accept cannot be pressed and the popup says what is missing', () => {
    const { orders } = openPopup('lumberMill', mill({ lumber: 20, steel: 1 }));
    const question = openQuestion();
    const button = within(question).getByRole('button', { name: 'Accept' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(within(question).getByTestId('upgrade-note').textContent).toBe('Needs 3 more Steel.');
    expect(within(question).getByTestId('upgrade-steel').getAttribute('data-missing')).toBe('true');
    fireEvent.click(button);
    expect(orders).toEqual([]);
  });

  it('FR-1740 a second upgrade in the same turn starts from the size already ordered', () => {
    openPopup('lumberMill', mill({ lumber: 20, steel: 20 }, 4));
    expect(within(openQuestion()).getByTestId('upgrade-capacity').textContent).toMatch(/8.*16/);
  });
});

describe('FR-1040 the Upgrade icon in the banner', () => {
  it('FR-1040 a capped building\'s banner has "Upgrade <name>" with its cost as the tooltip; the question it opens sends, on Accept, the Expand order; a Cancel icon, shown while one is ordered, takes it back', () => {
    const state = setBuilding(setWarehouse(game(), N1, { lumber: 20, steel: 20 }), N1, 'lumberMill', { capacity: 4, pendingCapacity: 0 });
    const { orders, dialog } = openPopup('lumberMill', state);
    const banner = within(dialog()).getByTestId('popup-banner');
    const upgrade = within(banner).getByRole('button', { name: 'Upgrade Lumber mill' });
    expect(upgrade.getAttribute('title')).toBe('Expand to 8: 4 Lumber, 4 Steel');
    expect(upgrade.querySelector('svg, img')).not.toBeNull();
    // The cancel icon stands only while an expansion is ordered
    expect(within(banner).queryByRole('button', { name: 'Cancel expansion of Lumber mill' })).toBeNull();
    fireEvent.click(upgrade);
    accept();
    expect(orders).toEqual([{ kind: 'expandBuilding', nationId: N1, building: 'lumberMill' }]);
    const cancel = within(within(dialog()).getByTestId('popup-banner')).getByRole('button', { name: 'Cancel expansion of Lumber mill' }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(false);
    fireEvent.click(cancel);
    expect(orders[1]).toEqual({ kind: 'expandBuilding', nationId: N1, building: 'lumberMill', delta: -1 });
  });

  it('FR-1040 the Power Plant\'s icon builds it before it stands and upgrades it after; no Upgrade where nothing can be upgraded', () => {
    let { view, orders, dialog } = openPopup('powerPlant', withOil(setWarehouse(game(), N1, { lumber: 20, steel: 20 })));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Build Power Plant' }));
    accept();
    expect(orders).toEqual([{ kind: 'expandPowerPlant', nationId: N1 }]);
    view.unmount();
    const built = withOil(game());
    nationOf(built, N1).industry.powerPlant = { capacity: 2, pendingCapacity: 0, fuel: 0 };
    ({ view, orders, dialog } = openPopup('powerPlant', built));
    expect(within(dialog()).getByRole('button', { name: 'Upgrade Power Plant' }).getAttribute('title')).toBe('Expand to 4: 2 Lumber, 2 Steel');
    expect(within(dialog()).getByTestId('popup-level').textContent).toBe('Level 2');
    view.unmount();
    for (const id of ['foodProcessing', 'railyard', 'tradeSchool', 'university', 'shipyard'] as const) {
      ({ view, dialog } = openPopup(id));
      expect(within(dialog()).queryByRole('button', { name: /^Upgrade / }), id).toBeNull();
      view.unmount();
    }
  });
});

describe('FR-1041 no inner cards, no labour or food rows', () => {
  it('FR-1041 no popup shows the labour bar, a Labour or Food row, or a bordered card or panel', () => {
    for (const [id] of EVERY_POPUP) {
      const { view, dialog } = openPopup(id, withOil(game()));
      const d = dialog();
      expect(within(d).queryByTestId('labour-panel'), id).toBeNull();
      expect(within(d).queryByTestId('labour'), id).toBeNull();
      expect(within(d).queryByTestId('food'), id).toBeNull();
      expect(d.querySelector('[class*="card"], [class*="panel"]'), id).toBeNull();
      view.unmount();
    }
  });

  it('FR-1041 the Capital keeps its labour bar and its industry cards', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1, isCapitalOpen: true });
    render(<CapitalModal />);
    expect(screen.getByTestId('labour-panel')).toBeTruthy();
    expect(screen.getByTestId('building-steelMill').className).toMatch(/card/);
    expect(screen.getByRole('button', { name: 'Expand Steel mill' })).toBeTruthy();
  });
});

describe('FR-1042 the recipe equation on top, in large pictures', () => {
  it('FR-1042 the equations come from the recipes: outputs with the same labour and inputs share one', () => {
    expect(recipeEquations('metalWorks')).toEqual([
      { labour: 2, inputs: [{ types: [MaterialType.Steel], amount: 2 }], outputs: [{ output: GoodsType.Hardware, amount: 1 }, { output: GoodsType.Armaments, amount: 1 }] },
    ]);
    expect(recipeEquations('lumberMill')).toHaveLength(1);
    expect(recipeEquations('lumberMill')[0].outputs.map((o) => o.output)).toEqual([MaterialType.Lumber, MaterialType.Paper]);
    expect(recipeEquations('steelMill')[0].inputs).toHaveLength(2);
    expect(recipeEquations('foodProcessing')[0].outputs).toEqual([{ output: MaterialType.CannedFood, amount: 2 }]);
    expect(equationText(recipeEquations('metalWorks')[0])).toBe('2 labour + 2 Steel makes Hardware or Armaments');
    expect(equationText(recipeEquations('textileMill')[0])).toBe('2 labour + 2 Cotton or Wool makes Fabric');
  });

  it('FR-1042 a production popup draws its equation first under the banner: one picture per unit, 48 px or more, with the sentence as its name', () => {
    const { dialog } = openPopup('metalWorks', setBuilding(game(), N1, 'metalWorks', { capacity: 2 }));
    const eq = within(dialog()).getByRole('img', { name: '2 labour + 2 Steel makes Hardware or Armaments' });
    expect(eq.getAttribute('data-testid')).toBe('equation');
    const pictures = [...eq.querySelectorAll('img')];
    expect(pictures.map((p) => p.getAttribute('data-art'))).toEqual([
      expect.stringContaining('labour'), expect.stringContaining('labour'), expect.stringContaining('steel'), expect.stringContaining('steel'),
      expect.stringContaining('hardware'), expect.stringContaining('armaments'),
    ]);
    for (const p of pictures) expect(Number(p.getAttribute('width'))).toBeGreaterThanOrEqual(48);
  });

  it('FR-1042 the Power Plant: 1 Fuel makes labour; the Railyard: labour, lumber and steel make a freight car', () => {
    const built = withOil(game());
    nationOf(built, N1).industry.powerPlant = { capacity: 2, pendingCapacity: 0, fuel: 0 };
    let { view, dialog } = openPopup('powerPlant', built);
    expect(within(dialog()).getByRole('img', { name: '1 Fuel makes 1 labour' })).toBeTruthy();
    view.unmount();
    ({ view, dialog } = openPopup('railyard'));
    expect(within(dialog()).getByRole('img', { name: '2 labour + 1 Lumber + 1 Steel makes a freight car' })).toBeTruthy();
    view.unmount();
  });
});

describe('FR-1043 one draggable amount per product', () => {
  it('FR-1043 each output is a row with its picture (32 px or more), its name and a slider from 0 to the most that can be ordered', () => {
    const state = setWarehouse(setBuilding(game(), N1, 'metalWorks', { capacity: 2, orders: {} }), N1, { steel: 10 });
    const { orders, dialog } = openPopup('metalWorks', state);
    const row = within(dialog()).getByTestId('output-hardware');
    expect(Number(row.querySelector('img')!.getAttribute('width'))).toBeGreaterThanOrEqual(32);
    expect(row.textContent).toContain('Hardware');
    const slider = within(row).getByRole('slider', { name: 'Hardware amount' }) as HTMLInputElement;
    expect(slider.min).toBe('0');
    expect(Number(slider.max)).toBeGreaterThan(0);
    expect(slider.value).toBe('0');
    fireEvent.change(slider, { target: { value: '1' } });
    expect(orders).toEqual([{ kind: 'setProduction', nationId: N1, building: 'metalWorks', output: GoodsType.Hardware, amount: 1 }]);
    expect((within(dialog()).getByRole('slider', { name: 'Hardware amount' }) as HTMLInputElement).value).toBe('1');
    expect(within(dialog()).getByRole('slider', { name: 'Hardware amount' }).getAttribute('aria-valuetext')).toMatch(/^1 of \d+$/);
  });

  it('FR-1043 FR-1569 canned food steps by one can (was its batch of 2); a product nothing can be made of has a disabled slider', () => {
    let { view, dialog } = openPopup('foodProcessing');
    expect((within(dialog()).getByRole('slider', { name: 'Canned Food amount' }) as HTMLInputElement).step).toBe('1');
    view.unmount();
    const none = setWarehouse(setBuilding(game(), N1, 'metalWorks', { capacity: 2, orders: {} }), N1, { steel: 0 });
    ({ view, dialog } = openPopup('metalWorks', none));
    expect((within(dialog()).getByRole('slider', { name: 'Armaments amount' }) as HTMLInputElement).disabled).toBe(true);
    view.unmount();
  });

  it('FR-1043 the Power Plant\'s row sets the Fuel burned (setPowerPlant), up to its capacity and the Fuel in stock', () => {
    const built = setWarehouse(withOil(game()), N1, { fuel: 1 });
    nationOf(built, N1).industry.powerPlant = { capacity: 2, pendingCapacity: 0, fuel: 0 };
    const { orders, dialog } = openPopup('powerPlant', built);
    const slider = within(dialog()).getByRole('slider', { name: 'Fuel burned amount' }) as HTMLInputElement;
    expect(slider.max).toBe('1');
    fireEvent.change(slider, { target: { value: '1' } });
    expect(orders).toEqual([{ kind: 'setPowerPlant', nationId: N1, fuel: 1 }]);
  });
});

describe('FR-1043 review fixes: a standing order that makes nothing can be cleared; a drag sends one order', () => {
  it('FR-1043 a standing order with no stock keeps its slider enabled and a "Clear <product> order" icon that sends 0; the capacity it held is free for the sibling', () => {
    const stale = setWarehouse(setBuilding(game(), N1, 'metalWorks', { capacity: 2, orders: { [GoodsType.Hardware]: 2 } }), N1, { steel: 0 });
    const { orders, dialog } = openPopup('metalWorks', stale);
    const row = within(dialog()).getByTestId('output-hardware');
    expect((within(row).getByRole('slider', { name: 'Hardware amount' }) as HTMLInputElement).disabled).toBe(false);
    // The sibling has no order of its own: no clear icon there
    expect(within(dialog()).queryByRole('button', { name: 'Clear Armaments order' })).toBeNull();
    // Once steel arrives the stale order would still hold the capacity
    const withSteel = (state: GameState) => nationOf(setWarehouse(state, N1, { steel: 4 }), N1);
    const armaments = { kind: 'setProduction', nationId: N1, building: 'metalWorks', output: GoodsType.Armaments, amount: 2 } as const;
    expect(validateSetProduction(withSteel(stale), armaments, false)).toMatchObject({ ok: false, reason: 'limit-reached' });
    fireEvent.click(within(row).getByRole('button', { name: 'Clear Hardware order' }));
    expect(orders).toEqual([{ kind: 'setProduction', nationId: N1, building: 'metalWorks', output: GoodsType.Hardware, amount: 0 }]);
    const after = store().game;
    expect(nationOf(after, N1).industry.buildings.metalWorks!.orders[GoodsType.Hardware] ?? 0).toBe(0);
    expect(validateSetProduction(withSteel(after), armaments, false).ok).toBe(true);
    expect(within(dialog()).queryByRole('button', { name: 'Clear Hardware order' })).toBeNull();
  });

  it('FR-1043 the Power Plant: Fuel ordered with none in stock shows "Clear Fuel order", which sends fuel 0', () => {
    const built = setWarehouse(withOil(game()), N1, { fuel: 0 });
    nationOf(built, N1).industry.powerPlant = { capacity: 2, pendingCapacity: 0, fuel: 2 };
    const { orders, dialog } = openPopup('powerPlant', built);
    expect((within(dialog()).getByRole('slider', { name: 'Fuel burned amount' }) as HTMLInputElement).disabled).toBe(false);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Clear Fuel order' }));
    expect(orders).toEqual([{ kind: 'setPowerPlant', nationId: N1, fuel: 0 }]);
    expect(nationOf(store().game, N1).industry.powerPlant!.fuel).toBe(0);
    expect(within(dialog()).queryByRole('button', { name: 'Clear Fuel order' })).toBeNull();
  });

  it('FR-1043 a drag from 0 to N shows the amount while dragging and sends exactly one order on release; the engine holds N', () => {
    const state = setWarehouse(setBuilding(game(), N1, 'metalWorks', { capacity: 2, orders: {} }), N1, { steel: 10 });
    const { orders, dialog } = openPopup('metalWorks', state);
    const slider = () => within(dialog()).getByRole('slider', { name: 'Hardware amount' }) as HTMLInputElement;
    const before = store().ordersThisTurn.length;
    fireEvent.pointerDown(slider());
    fireEvent.input(slider(), { target: { value: '1' } });
    fireEvent.input(slider(), { target: { value: '2' } });
    expect(orders).toEqual([]);
    expect(within(dialog()).getByTestId('output-hardware-value').textContent).toBe('2');
    fireEvent.pointerUp(slider());
    fireEvent.change(slider(), { target: { value: '2' } });
    expect(orders).toEqual([{ kind: 'setProduction', nationId: N1, building: 'metalWorks', output: GoodsType.Hardware, amount: 2 }]);
    expect(store().ordersThisTurn.length - before).toBe(1);
    expect(nationOf(store().game, N1).industry.buildings.metalWorks!.orders[GoodsType.Hardware]).toBe(2);
    expect(slider().value).toBe('2');
  });

  it('FR-1044 a Railyard drag sends one changeTransportCapacity of the released value less the cars ordered', () => {
    const state = setWarehouse(game(), N1, { lumber: 3, steel: 5 });
    const max = railyardView(state, nationOf(state, N1)).max;
    expect(max).toBeGreaterThanOrEqual(2);
    const { orders, dialog } = openPopup('railyard', state);
    const slider = () => within(dialog()).getByRole('slider', { name: 'Freight cars amount' }) as HTMLInputElement;
    for (let v = 1; v <= max; v++) fireEvent.input(slider(), { target: { value: String(v) } });
    expect(orders).toEqual([]);
    fireEvent.touchEnd(slider());
    expect(orders).toEqual([{ kind: 'changeTransportCapacity', nationId: N1, delta: max }]);
    expect(railyardView(store().game, nationOf(store().game, N1)).ordered).toBe(max);
    // Keys commit on keyup, once
    fireEvent.keyDown(slider(), { key: 'ArrowLeft' });
    fireEvent.input(slider(), { target: { value: String(max - 1) } });
    fireEvent.keyUp(slider(), { key: 'ArrowLeft' });
    expect(orders.slice(1)).toEqual([{ kind: 'changeTransportCapacity', nationId: N1, delta: -1 }]);
  });

  it('FR-1043 an order the engine refuses snaps the slider back to the engine\'s value', () => {
    const built = setWarehouse(withOil(game()), N1, { fuel: 2 });
    nationOf(built, N1).industry.powerPlant = { capacity: 2, pendingCapacity: 0, fuel: 2 };
    const { dialog } = openPopup('powerPlant', built);
    act(() => useGameStore.setState({ submitOrder: (() => ({ ok: false, reason: 'insufficient-labour' })) as never }));
    const slider = () => within(dialog()).getByRole('slider', { name: 'Fuel burned amount' }) as HTMLInputElement;
    expect(slider().value).toBe('2');
    fireEvent.input(slider(), { target: { value: '0' } });
    expect(within(dialog()).getByTestId('output-power-value').textContent).toBe('0');
    fireEvent.pointerUp(slider());
    expect(slider().value).toBe('2');
    expect(within(dialog()).getByTestId('output-power-value').textContent).toBe('2');
  });
});

describe('FR-1044 the Railyard: the equation and the number of freight cars (G2)', () => {
  it('FR-1044 the slider is the cars ordered this turn, up to what the stock and labour allow; a drag sends one changeTransportCapacity of the difference', () => {
    const state = setWarehouse(game(), N1, { lumber: 3, steel: 5 });
    const view = railyardView(state, nationOf(state, N1));
    expect(view.ordered).toBe(0);
    expect(view.max).toBeGreaterThan(0);
    expect(view.max).toBeLessThanOrEqual(3);
    const { orders, dialog } = openPopup('railyard', state);
    const slider = within(dialog()).getByRole('slider', { name: 'Freight cars amount' }) as HTMLInputElement;
    expect(slider.max).toBe(String(view.max));
    fireEvent.change(slider, { target: { value: '2' } });
    expect(orders).toEqual([{ kind: 'changeTransportCapacity', nationId: N1, delta: 2 }]);
    fireEvent.change(within(dialog()).getByRole('slider', { name: 'Freight cars amount' }), { target: { value: '1' } });
    expect(orders[1]).toEqual({ kind: 'changeTransportCapacity', nationId: N1, delta: -1 });
    expect(within(dialog()).getByTestId('cars-in-service').textContent).toMatch(/^\d+ in service$/);
  });

  it('FR-1044 no labour row, no Transportation of Commodities button and no Town income in the Railyard; the Capital\'s Transport keeps Town income', () => {
    const { view, dialog } = openPopup('railyard');
    expect(within(dialog()).queryByRole('button', { name: 'Transportation of Commodities' })).toBeNull();
    expect(within(dialog()).queryByText('Town income')).toBeNull();
    view.unmount();
    useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1, isCapitalOpen: true, capitalAt: { section: 'transport' } });
    render(<CapitalModal />);
    expect(screen.getByText('Town income')).toBeTruthy();
  });
});

describe('FR-1058 FR-1059 FR-1061 the order panels are the unit grid (FR-1045 replaced for all three)', () => {
  it('FR-1058 FR-1059 FR-1061 the Trade School, University and Shipyard show the unit grid', () => {
    for (const id of ['tradeSchool', 'university', 'shipyard'] as const) {
      const { view, dialog } = openPopup(id);
      expect(within(dialog()).getByTestId('unit-grid')).toBeTruthy();
      view.unmount();
    }
  });
});
