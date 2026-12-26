// @vitest-environment jsdom
// FR-1222 to FR-1226 (roadmap I5, owner 2026-12-10: the province map "in the main map for easier 'army' maneuvers without
// the distracting details"): the "Tactical map" button switches the main map between the terrain and J16's tactical map
// (FR-1205 to FR-1208), drawn in place over the map area; a refused province is "not allowed" and its click does nothing;
// the switch and the layer work from the keyboard; the choice is remembered for the browser tab's session.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { attackTargets, marchTargets } from '@/engine';
import { newGame } from '@/engine/newGame';
import { approachesOf } from '@/engine/navy/fleets';
import { MapView } from '@/components/MapView';
import { nextArmyGroup } from '@/components/army/armyView';
import { movedText } from '@/components/army/moveChoice';
import { MAP_LAYER_KEY, restoreMapLayer, toggleMapLayer } from '@/hooks/mapActions';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { setPair } from '../engine/fixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';
import { ZoomButtons } from '@/components/HUD/PaneButtons';
import { PaneRows } from './pane';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ship = (n: number): Ship => {
  const { type, firepower, range, armour, hull, battleMove, speed } = WARSHIPS.frigate;
  return { id: `${N1}-0-frigate-${n}`, type, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};

/** Continent seed 1 (12 provinces; our free group of 3 in Testland South-West) with our two Frigates at the home berth. */
function world(): GameState {
  const game = newGame({ seed: 1, world: 'continent', landEdition: 2 });
  return { ...game, fleets: [newHomeSquadron(game.nations[0], [ship(1), ship(2)])] };
}

const store = () => useGameStore.getState();
const switchButton = () => screen.getByRole('button', { name: 'Tactical map' });
const layer = () => screen.getByRole('region', { name: 'Tactical map' });
const map = () => within(layer()).getByRole('group', { name: 'Military map' });
const province = (id: string) => map().querySelector(`[data-province="${id}"]`) as SVGElement;
const status = () => text(within(layer()).getByTestId('tactical-status'));
const terrain = () => screen.getByTestId('map-scroll');

function mount(game: GameState = world()) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  return render(<><PaneRows /><MapView /><ZoomButtons area={{ width: 550, height: 410 }} /></>);
}

beforeEach(() => window.sessionStorage.clear());

describe('FR-1222 a layer switch on the main map', () => {
  it('FR-1222 the switch shows the province layer in place of the terrain, which stays mounted but inert; pressed again, the terrain at the same camera and zoom', () => {
    mount();
    act(() => store().zoomTo(1.5, { x: 40, y: 30 }));
    expect(switchButton().getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('region', { name: 'Tactical map' })).toBeNull();
    expect(terrain().hasAttribute('inert')).toBe(false);

    act(() => fireEvent.click(switchButton()));
    expect(switchButton().getAttribute('aria-pressed')).toBe('true');
    expect(store().mapLayer).toBe('provinces');
    expect(map().querySelectorAll('[data-province]').length).toBe(store().game.provinces.length);
    expect(terrain().hasAttribute('inert')).toBe(true);
    expect(terrain().getAttribute('aria-hidden')).toBe('true');
    expect(screen.getAllByTestId('tile').length).toBeGreaterThan(0);
    // No dialog; the map line stays in the page
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('map-status')).toBeTruthy();
    // FR-1307: Fleet operations left the map for the right pane, so no panel covers the layer's provinces
    act(() => store().selectFleet(store().game.fleets[0].id));
    expect(screen.queryByTestId('squadron-panel')).toBeNull();

    act(() => fireEvent.click(switchButton()));
    expect(switchButton().getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('region', { name: 'Tactical map' })).toBeNull();
    expect(terrain().hasAttribute('inert')).toBe(false);
    expect(store()).toMatchObject({ zoom: 1.5, cameraX: 40, cameraY: 30 });
    expect(screen.queryByTestId('squadron-panel')).toBeNull();
  });
});

describe('FR-1223 one drawing, one click logic', () => {
  it('FR-1223 a selection made on the terrain (Next unit) is the layer\'s: the province pressed and named; a move from the layer is the terrain\'s march arrow', () => {
    const game = world();
    const group = nextArmyGroup(game, N1)!;
    const to = marchTargets(game, N1, group.provinceId)[0].id;
    mount(game);
    act(() => store().selectRegiments(group.provinceId, group.regimentIds));
    act(() => fireEvent.click(switchButton()));
    expect(province(group.provinceId).getAttribute('aria-pressed')).toBe('true');
    expect(within(layer()).getByRole('status')).toBe(within(layer()).getByTestId('tactical-status'));
    expect(status()).toBe(`${group.provinceName}: 3 regiments selected. Click a province to send them there; click ${group.provinceName} again to drop them.`);
    act(() => fireEvent.click(province(to)));
    const order = { kind: 'moveArmy', nationId: N1, fromProvinceId: group.provinceId, regimentIds: group.regimentIds, toProvinceId: to } as const;
    expect(status()).toBe(movedText(game, 'walk', order));
    expect(within(map()).getAllByTestId('tactical-order')).toHaveLength(1);
    act(() => fireEvent.click(switchButton()));
    expect(screen.getAllByTestId('march-arrow')).toHaveLength(1);
  });
});

describe('FR-1224 a refused click is "not allowed", never a popup', () => {
  it('FR-1224 a province the regiments cannot reach: not-allowed cursor, the reason as tooltip, aria-disabled; its click sends nothing and says nothing', () => {
    const game = world();
    const group = nextArmyGroup(game, N1)!;
    mount(game);
    act(() => fireEvent.click(switchButton()));
    act(() => fireEvent.click(province(group.provinceId)));
    const far = game.provinces.find((p) => p.ownerId === N2 && !attackTargets(setPair(game, N1, N2, { war: { since: 1, aggressors: [N1] } }), N1, group.provinceId).some((t) => t.id === p.id))!;
    const target = province(far.id);
    expect(target.style.cursor).toBe('not-allowed');
    expect(target.getAttribute('aria-disabled')).toBe('true');
    expect(target.querySelector('title')!.textContent).toBe(`Not next to ${far.name}: the selected regiments are in ${group.provinceName}.`);
    const before = { game: store().game, status: status() };
    act(() => fireEvent.click(target));
    expect(store().game).toBe(before.game);
    expect(store().armySelection?.provinceId).toBe(group.provinceId);
    expect(status()).toBe(before.status);
    expect(store().mapStatus).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('FR-1224 a squadron selected: the coast it already holds is not allowed and its click keeps the squadron, says nothing', () => {
    const base = world();
    const to = 'province-nation-2-se';
    const approach = approachesOf(base, to)[0];
    const held: GameState = { ...base, fleets: [{ ...base.fleets[0], location: approach.seaId, approach, mission: 'move' }] };
    mount(held);
    act(() => fireEvent.click(switchButton()));
    act(() => fireEvent.click(within(map()).getByRole('button', { name: /^Testland squadron, 2 Frigates/ })));
    const target = province(to);
    expect(target.getAttribute('data-target')).toBe('blocked');
    expect(target.style.cursor).toBe('not-allowed');
    expect(target.getAttribute('aria-disabled')).toBe('true');
    const before = status();
    act(() => fireEvent.click(target));
    expect(store().game).toBe(held);
    expect(store().fleetSelection).toBe(held.fleets[0].id);
    expect(status()).toBe(before);
    expect(store().mapStatus).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('FR-1225 keyboard', () => {
  it('FR-1225 the switch is a plain button in the Tab order; provinces take Enter; Escape drops the selection on the layer', () => {
    const game = world();
    const group = nextArmyGroup(game, N1)!;
    mount(game);
    expect(switchButton().tagName).toBe('BUTTON');
    expect(switchButton().getAttribute('tabindex')).toBeNull();
    act(() => fireEvent.click(switchButton()));
    expect(province(group.provinceId).getAttribute('tabindex')).toBe('0');
    act(() => fireEvent.keyDown(province(group.provinceId), { key: 'Enter' }));
    expect(store().armySelection?.provinceId).toBe(group.provinceId);
    act(() => fireEvent.keyDown(window, { key: 'Escape' }));
    expect(store().armySelection).toBeNull();
    act(() => fireEvent.keyDown(within(map()).getByRole('button', { name: /^Testland squadron, 2 Frigates/ }), { key: ' ' }));
    expect(store().fleetSelection).toBe(game.fleets[0].id);
    act(() => fireEvent.keyDown(window, { key: 'Escape' }));
    expect(store().fleetSelection).toBeNull();
  });

  it('FR-1225 on the layer the zoom steps are disabled and say why, and "+" and "-" do nothing; on the terrain they zoom', () => {
    mount();
    act(() => store().zoomTo(1, { x: 0, y: 0 }));
    act(() => fireEvent.click(switchButton()));
    const zoomIn = screen.getByRole('button', { name: 'Zoom in' });
    expect((zoomIn as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Zoom out' }) as HTMLButtonElement).disabled).toBe(true);
    expect(zoomIn.getAttribute('title')).toBe('Zoom works on the terrain map');
    for (const key of ['+', '-', '=']) act(() => fireEvent.keyDown(window, { key }));
    expect(store().zoom).toBe(1);
    // FR-1222: Ctrl and the wheel leave the hidden terrain's zoom alone too, and the page's own zoom stays off
    expect(fireEvent.wheel(terrain(), { deltaY: -500, ctrlKey: true })).toBe(false);
    expect(store().zoom).toBe(1);
    act(() => fireEvent.click(switchButton()));
    expect((screen.getByRole('button', { name: 'Zoom in' }) as HTMLButtonElement).disabled).toBe(false);
    act(() => fireEvent.keyDown(window, { key: '+' }));
    expect(store().zoom).toBeGreaterThan(1);
    const zoomed = store().zoom;
    act(() => fireEvent.keyDown(window, { key: '-' }));
    const lowered = store().zoom;
    expect(lowered).toBeLessThan(zoomed);
    act(() => fireEvent.keyDown(window, { key: '=' }));
    expect(store().zoom).toBeGreaterThan(lowered);
  });
});

describe('FR-1226 remembered for the session', () => {
  it('FR-1226 the switch writes the tab\'s sessionStorage; a reload reads it back; New game keeps the layer', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: world(), activeNationId: N1 });
    toggleMapLayer();
    expect(window.sessionStorage.getItem(MAP_LAYER_KEY)).toBe('provinces');
    act(() => store().startNewGame({ seed: 2, world: 'continent' }));
    expect(store().mapLayer).toBe('provinces');
    // A reload: a fresh store reads the tab's choice when the map mounts
    useGameStore.setState({ ...useGameStore.getInitialState(), game: world(), activeNationId: N1 });
    expect(store().mapLayer).toBe('terrain');
    render(<><PaneRows /><MapView /></>);
    expect(store().mapLayer).toBe('provinces');
    expect(switchButton().getAttribute('aria-pressed')).toBe('true');
    act(() => toggleMapLayer());
    expect(window.sessionStorage.getItem(MAP_LAYER_KEY)).toBe('terrain');
  });

  it('FR-1226 a value that is not a layer reads as the terrain; blocked storage still switches, unremembered', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: world(), activeNationId: N1 });
    window.sessionStorage.setItem(MAP_LAYER_KEY, 'satellite');
    restoreMapLayer();
    expect(store().mapLayer).toBe('terrain');
    const blocked = [
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('blocked');
      }),
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked');
      }),
    ];
    try {
      toggleMapLayer();
      expect(store().mapLayer).toBe('provinces');
      restoreMapLayer();
      expect(store().mapLayer).toBe('provinces');
    } finally {
      // Only the Storage spies: the act guard's console.error spy must reach its own check
      blocked.forEach(spy => spy.mockRestore());
    }
  });
});
