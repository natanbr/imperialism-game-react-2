// @vitest-environment jsdom
// FR-1117, FR-1205 to FR-1208 (roadmap J16, owner 2026-12-11, playing the original together: "a similar tactical map in
// our version to move ships and forces"): a "Tactical map" button over the main map opens the whole world as the
// Diplomacy screen's Military map; our squadron and a province with free regiments of ours are selected there, and a
// click on a province sends them with the main map's own Orders (moveArmy, setFleetMission "move"). Refused provinces are
// "not allowed" with the reason (FR-1141, FR-1142). This turn's moves are drawn as lines.
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { adjacentProvinces, attackTargets, marchTargets, pendingArmyOrders } from '@/engine';
import { newGame } from '@/engine/newGame';
import { approachesOf, pendingFleetMission } from '@/engine/navy/fleets';
import { MapView } from '@/components/MapView';
import { TacticalMapModal } from '@/components/map/TacticalMapModal';
import { tacticalLines, tacticalTargets } from '@/components/map/tacticalMap';
import { militaryMapView } from '@/components/diplomacy/militaryMapView';
import { nextArmyGroup } from '@/components/army/armyView';
import { movedText } from '@/components/army/moveChoice';
import { fleetOrderedText } from '@/components/navy/fleetOnMap';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { setPair } from '../engine/fixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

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
const dialog = () => screen.getByRole('dialog', { name: 'Tactical map' });
const map = () => within(dialog()).getByRole('group', { name: 'Military map' });
const province = (id: string) => map().querySelector(`[data-province="${id}"]`) as SVGElement;
const status = () => text(within(dialog()).getByTestId('tactical-status'));
const ourShip = () => within(map()).getByRole('button', { name: /^Testland squadron, 2 Frigates/ });
const nameOf = (game: GameState, id: string) => game.provinces.find((p) => p.id === id)!.name;

function open(game: GameState = world()) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, isTacticalMapOpen: true });
  return render(<TacticalMapModal />);
}

describe('FR-1205 the tactical map opens over the main map and selects our units', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: world(), activeNationId: N1 }));

  it('FR-1205 the "Tactical map" button beside the zoom buttons opens the Military map of the whole world; × and Escape close it', () => {
    render(<><MapView /><TacticalMapModal /></>);
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Tactical map' })));
    expect(map().querySelectorAll('[data-province]').length).toBe(store().game.provinces.length);
    expect(ourShip()).toBeTruthy();
    act(() => fireEvent.click(within(dialog()).getByRole('button', { name: 'Close the tactical map' })));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Tactical map' })));
    act(() => fireEvent.keyDown(dialog(), { key: 'Escape' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-1205 a province with free regiments of ours selects them as Next unit does; a second click on it drops them; the selection outlives the dialog', () => {
    const game = world();
    const group = nextArmyGroup(game, N1)!;
    const view = open(game);
    expect(status()).toMatch(/^Click our squadron or a province with regiments of ours/);
    act(() => fireEvent.click(province(group.provinceId)));
    expect(store().armySelection).toEqual({ provinceId: group.provinceId, regimentIds: group.regimentIds });
    expect(province(group.provinceId).getAttribute('aria-pressed')).toBe('true');
    expect(status()).toBe(`${group.provinceName}: 3 regiments selected. Click a province to send them there; click ${group.provinceName} again to drop them.`);
    act(() => fireEvent.click(province(group.provinceId)));
    expect(store().armySelection).toBeNull();
    act(() => fireEvent.click(province(group.provinceId)));
    act(() => store().closeTacticalMap());
    view.rerender(<TacticalMapModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store().armySelection?.provinceId).toBe(group.provinceId);
  });

  it('FR-1205 our squadron is a button: pressed when selected, a second click drops it; a province without free regiments says so', () => {
    const game = world();
    open(game);
    act(() => fireEvent.click(ourShip()));
    expect(store().fleetSelection).toBe(game.fleets[0].id);
    expect(ourShip().getAttribute('aria-pressed')).toBe('true');
    expect(status()).toBe('Testland squadron selected. Click a coastal province to sail there and hold; once it is there, give its mission on the main map (patrol, blockade, landing site).');
    act(() => fireEvent.click(ourShip()));
    expect(store().fleetSelection).toBeNull();
    act(() => fireEvent.click(province('province-nation-2-se')));
    expect(store().armySelection).toBeNull();
    expect(status()).toBe('No regiments of ours free to move in Valdoria South-East.');
  });
});

describe('FR-1206 regiments move from the tactical map with the main map\'s Orders', () => {
  it('FR-1206 a province of ours they may reach on foot: the moveArmy Order, the main map\'s line, the selection dropped, the way\'s picture as cursor', () => {
    const game = world();
    const group = nextArmyGroup(game, N1)!;
    const to = marchTargets(game, N1, group.provinceId)[0].id;
    open(game);
    act(() => fireEvent.click(province(group.provinceId)));
    expect(tacticalTargets(store().game, N1, { army: store().armySelection, fleetId: null }).get(to)).toEqual({ type: 'army', kind: 'walk' });
    expect(province(to).getAttribute('data-target')).toBe('walk');
    act(() => fireEvent.click(province(to)));
    const order = { kind: 'moveArmy', nationId: N1, fromProvinceId: group.provinceId, regimentIds: group.regimentIds, toProvinceId: to } as const;
    expect(pendingArmyOrders(store().game, N1).marches).toEqual([{ fromProvinceId: group.provinceId, toProvinceId: to, count: 3 }]);
    expect(store().armySelection).toBeNull();
    expect(status()).toBe(movedText(game, 'walk', order));
  });

  it('FR-1206 a province they do not border is "not allowed" with the reason as its tooltip; its click does nothing', () => {
    const game = world();
    const group = nextArmyGroup(game, N1)!;
    open(game);
    act(() => fireEvent.click(province(group.provinceId)));
    const far = game.provinces.find((p) => p.ownerId === N2 && !attackTargets(setPair(game, N1, N2, { war: { since: 1, aggressors: [N1] } }), N1, group.provinceId).some((t) => t.id === p.id))!;
    expect(province(far.id).getAttribute('data-target')).toBe('blocked');
    expect(province(far.id).style.cursor).toBe('not-allowed');
    expect(province(far.id).querySelector('title')!.textContent).toBe(`Not next to ${far.name}: the selected regiments are in ${group.provinceName}.`);
    const before = store().game;
    act(() => fireEvent.click(province(far.id)));
    expect(store().game).toBe(before);
    expect(store().armySelection?.provinceId).toBe(group.provinceId);
  });

  it('FR-1206 at war, a bordering enemy province closes the dialog and opens the Attack screen with the plan', () => {
    // Our Regulars and Artillery moved into the province of ours on a foreign border (Arvelia's), at war with its owner
    const base = world();
    const border = base.provinces.find((p) => p.ownerId === N1 && adjacentProvinces(base, p.id).some((q) => q.ownerId !== N1))!;
    const enemy = adjacentProvinces(base, border.id).find((q) => q.ownerId !== N1)!.ownerId;
    const atWar = setPair(base, N1, enemy, { war: { since: 1, aggressors: [N1] } });
    const from = nextArmyGroup(atWar, N1)!;
    const moving = atWar.armies.find((a) => a.provinceId === from.provinceId && a.ownerId === N1)!.regiments.filter((r) => from.regimentIds.includes(r.id));
    const game: GameState = {
      ...atWar,
      armies: atWar.armies.map((a) => a.ownerId !== N1 ? a
        : a.provinceId === from.provinceId ? { ...a, regiments: a.regiments.filter((r) => !from.regimentIds.includes(r.id)) }
        : a.provinceId === border.id ? { ...a, regiments: [...a.regiments, ...moving] } : a),
    };
    const group = nextArmyGroup(game, N1)!;
    expect(group.provinceId).toBe(border.id);
    const target = attackTargets(game, N1, group.provinceId)[0];
    expect(target).toBeTruthy();
    open(game);
    act(() => fireEvent.click(province(group.provinceId)));
    expect(province(target.id).getAttribute('data-target')).toBe('attack');
    act(() => fireEvent.click(province(target.id)));
    expect(store().isTacticalMapOpen).toBe(false);
    expect(store().attackPlan).toEqual({ fromProvinceId: group.provinceId, toProvinceId: target.id, regimentIds: group.regimentIds });
  });
});

describe('FR-1207 squadrons sail from the tactical map', () => {
  it('FR-1207 a coastal province: setFleetMission "move" there (sail and hold), the main map\'s line, the selection dropped', () => {
    const game = world();
    const to = 'province-nation-2-se';
    open(game);
    act(() => fireEvent.click(ourShip()));
    expect(province(to).getAttribute('data-target')).toBe('sea');
    act(() => fireEvent.click(province(to)));
    expect(pendingFleetMission(store().game, N1)).toMatchObject({ mission: 'move', provinceId: to, fleetId: game.fleets[0].id });
    expect(store().fleetSelection).toBeNull();
    expect(status()).toBe(fleetOrderedText(game, game.fleets[0], 'move', to));
    expect(status()).toBe(`Testland squadron sails to ${nameOf(game, to)} and holds there at End Turn.`);
  });

  it('FR-1207 the coast it already holds is "not allowed" with the engine\'s refusal; a province with no coast says ships sail to a coast', () => {
    const base = world();
    const to = 'province-nation-2-se';
    const approach = approachesOf(base, to)[0];
    const held: GameState = { ...base, fleets: [{ ...base.fleets[0], location: approach.seaId, approach, mission: 'move' }] };
    open(held);
    act(() => fireEvent.click(ourShip()));
    expect(province(to).getAttribute('data-target')).toBe('blocked');
    expect(province(to).querySelector('title')!.textContent).toBe(`Testland squadron is already bound for or holding off ${nameOf(held, to)}.`);
    const before = store().game;
    act(() => fireEvent.click(province(to)));
    expect(store().game).toBe(before);
    expect(store().fleetSelection).toBe(held.fleets[0].id);
    // On the continent every province has a coast: an empty coast set stands for an inland province
    const inland = tacticalTargets(held, N1, { army: null, fleetId: held.fleets[0].id }, new Set<string>());
    expect(inland.get(to)).toEqual({ type: 'blocked', reason: `Ships sail to a coast: ${nameOf(held, to)} has none.` });
  });
});

describe('FR-1208 this turn\'s moves on the tactical map', () => {
  it('FR-1208 a march is a line between the two seats with its words; our squadron\'s pending voyage a dashed line to the coast', () => {
    const game = world();
    const group = nextArmyGroup(game, N1)!;
    const to = marchTargets(game, N1, group.provinceId)[0].id;
    open(game);
    act(() => fireEvent.click(province(group.provinceId)));
    act(() => fireEvent.click(province(to)));
    act(() => fireEvent.click(ourShip()));
    act(() => fireEvent.click(province('province-nation-2-se')));
    const lines = within(map()).getAllByTestId('tactical-order');
    expect(lines.map((l) => [l.getAttribute('data-kind'), l.getAttribute('aria-label')])).toEqual([
      ['walk', `${nameOf(game, to)}: 3 regiments marching in from ${group.provinceName}`],
      ['voyage', `Testland squadron sails to Valdoria South-East and holds there`],
    ]);
    const view = militaryMapView(store().game, N1);
    const [march] = tacticalLines(store().game, N1, view);
    const seat = view.provinces.find((p) => p.id === group.provinceId)!.seat;
    expect(march.from).toEqual({ x: seat.x, y: seat.y + 14 });
  });
});
