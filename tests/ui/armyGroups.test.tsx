// @vitest-environment jsdom
// FR-718, FR-719 (owner 2026-12-02: "to avoid hand picking the army each time they should travel as group"; "two tabs for
// Army (active, and defend) and option to bulk move them between lists"; "when clicking on 'next' ... they will also show
// as a group"). The continent, seed 1: Testland South-West holds 1st and 2nd Regulars, 1st Artillery and 4 Minutemen.
import { describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ArmyModal } from '@/components/ArmyModal';
import { MapView } from '@/components/MapView';
import { NextArmyButton, selectNextArmy } from '@/components/army/NextArmyButton';
import { nextArmyGroup } from '@/components/army/armyView';
import { NO_UNIT_TEXT } from '@/components/army/nextUnit';
import { deselectOneStep } from '@/hooks/useMapKeyboard';
import { useGameStore } from '@/store/rootStore';
import { tryApplyOrder, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { addRegiments, continent, idOf, NE1, NW1, SW1 } from '../engine/armyFixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const show = (state: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1 });
const dialog = () => screen.getByRole('dialog', { name: /^Army in/ });
const tab = (name: RegExp) => within(dialog()).getByRole('tab', { name });
const box = (name: string | RegExp) => within(dialog()).getByRole('checkbox', { name }) as HTMLInputElement;
const button = (name: string) => within(dialog()).getByRole('button', { name }) as HTMLButtonElement;
const ordersOf = (kind: Order['kind']) => useGameStore.getState().ordersThisTurn.filter((o) => o.kind === kind);
const selection = () => useGameStore.getState().armySelection;

function ordered(s: GameState, ...orders: Order[]): GameState {
  return orders.reduce((state, order) => {
    const { state: next, result } = tryApplyOrder(state, order);
    if (!result.ok) throw new Error(`${order.kind} refused: ${result.reason}`);
    return next;
  }, s);
}

function openArmy(state: GameState, provinceId = SW1) {
  show(state);
  act(() => useGameStore.getState().openArmy(provinceId));
  return render(<ArmyModal />);
}

describe('FR-718 the Army screen: Active and Defend tabs, the group comes ticked', () => {
  it('opens on Active with its free regiments ticked as the army selection; the militia are in Defend', () => {
    const s = continent();
    openArmy(s);
    expect(text(tab(/^Active/))).toBe('Active (3)');
    expect(text(tab(/^Defend/))).toBe('Defend (4)');
    expect(tab(/^Active/).getAttribute('aria-selected')).toBe('true');
    const group = ['1st Regulars', '2nd Regulars', '1st Artillery'];
    for (const name of group) expect(box(name).checked).toBe(true);
    expect(selection()).toEqual({ provinceId: SW1, regimentIds: group.map((n) => idOf(s, N1, n)) });
    fireEvent.click(tab(/^Defend/));
    expect(within(dialog()).getAllByTestId(/^regiment-/).map((r) => r.dataset.testid)).toEqual(
      ['9th', '10th', '11th', '12th'].map((n) => `regiment-${n} Minutemen`));
    expect(within(dialog()).queryAllByRole('checkbox')).toEqual([]);
  });

  it('"Set to defend" sends one setStance for the ticked regiments; they move to Defend, "On guard", out of the group', () => {
    const s = continent();
    openArmy(s);
    fireEvent.click(box('1st Regulars'));
    fireEvent.click(box('2nd Regulars'));
    fireEvent.click(button('Set to defend'));
    expect(ordersOf('setStance')).toEqual([{ kind: 'setStance', nationId: N1, provinceId: SW1, regimentIds: [idOf(s, N1, '1st Artillery')], stance: 'defend' }]);
    expect(text(tab(/^Active/))).toBe('Active (2)');
    expect(text(tab(/^Defend/))).toBe('Defend (5)');
    expect(selection()).toBeNull();
    fireEvent.click(tab(/^Defend/));
    expect(text(within(within(dialog()).getByTestId('regiment-1st Artillery')).getByTestId('status'))).toBe('On guard');
    // a guard has a tick box here; militia do not
    expect(box('1st Artillery').checked).toBe(false);
    expect(within(within(dialog()).getByTestId('regiment-9th Minutemen')).queryByRole('checkbox')).toBeNull();
  });

  it('with nothing ticked, "Set to defend" and "Make active" are disabled and say why', () => {
    const s = ordered(continent(), { kind: 'setStance', nationId: N1, provinceId: SW1, regimentIds: ['regiment-3'], stance: 'defend' });
    openArmy(s);
    fireEvent.click(box(/^Tick all/));
    expect(button('Set to defend').disabled).toBe(true);
    expect(text(within(dialog()).getByTestId('defend-reason'))).toBe('Tick the regiments to set to defend first.');
    fireEvent.click(tab(/^Defend/));
    expect(button('Make active').disabled).toBe(true);
    expect(text(within(dialog()).getByTestId('activate-reason'))).toBe('Tick the regiments to make active first.');
  });

  it('bulk: "Tick all" in Defend and "Make active" bring every guard back, ticked into the group', () => {
    const s = continent();
    const ids = ['1st Regulars', '2nd Regulars', '1st Artillery'].map((n) => idOf(s, N1, n));
    const guarded = ordered(s, { kind: 'setStance', nationId: N1, provinceId: SW1, regimentIds: ids, stance: 'defend' });
    openArmy(guarded);
    // only the Defend tab has regiments: it opens there
    expect(tab(/^Defend/).getAttribute('aria-selected')).toBe('true');
    expect(text(tab(/^Defend/))).toBe('Defend (7)');
    expect(selection()).toBeNull();
    fireEvent.click(box(/^Tick all/));
    fireEvent.click(button('Make active'));
    expect(ordersOf('setStance')).toEqual([{ kind: 'setStance', nationId: N1, provinceId: SW1, regimentIds: ids, stance: 'active' }]);
    expect(text(tab(/^Active/))).toBe('Active (3)');
    expect(selection()).toEqual({ provinceId: SW1, regimentIds: ids });
    fireEvent.click(tab(/^Active/));
    for (const name of ['1st Regulars', '2nd Regulars', '1st Artillery']) expect(box(name).checked).toBe(true);
  });

  it('with every regiment on guard, the Active tab says how to march them and has no march controls', () => {
    const s = continent();
    const guarded = ordered(s, { kind: 'setStance', nationId: N1, provinceId: SW1, regimentIds: ['regiment-1', 'regiment-2', 'regiment-3'], stance: 'defend' });
    openArmy(guarded);
    fireEvent.click(tab(/^Active/));
    expect(text(within(dialog()).getByTestId('no-active'))).toBe('No active regiment here. Tick regiments in the Defend tab and make them active to march them.');
    expect(within(dialog()).queryByRole('button', { name: 'Choose on map' })).toBeNull();
  });

  it('"Tick all" in Active unticks and ticks the group; reopened, the player\'s ticks stay', () => {
    const s = continent();
    const { unmount } = openArmy(s);
    fireEvent.click(box(/^Tick all/));
    expect(selection()).toBeNull();
    fireEvent.click(box(/^Tick all/));
    expect(selection()?.regimentIds).toHaveLength(3);
    fireEvent.click(box('2nd Regulars'));
    act(() => useGameStore.getState().closeArmy());
    unmount();
    act(() => useGameStore.getState().openArmy(SW1));
    render(<ArmyModal />);
    expect(box('2nd Regulars').checked).toBe(false);
    expect(selection()?.regimentIds).toEqual([idOf(s, N1, '1st Regulars'), idOf(s, N1, '1st Artillery')]);
  });

  it('FR-279: back from the Attack screen the screen ticks nothing by itself', () => {
    show(continent());
    act(() => useGameStore.setState({ armyProvinceId: SW1, armyTargetId: NW1, armySelection: null }));
    render(<ArmyModal />);
    expect(selection()).toBeNull();
    expect(box('1st Regulars').checked).toBe(false);
  });

  it('a province with no free active regiment leaves a group selected elsewhere (review F3)', () => {
    const s = addRegiments(continent(), N1, NE1, ['regulars']);
    show(s);
    act(() => useGameStore.getState().selectRegiments(NE1, ['regiment-x']));
    act(() => useGameStore.getState().openArmy(NW1));
    render(<ArmyModal />);
    expect(selection()).toEqual({ provinceId: NE1, regimentIds: ['regiment-x'] });
  });

  it('Arrow keys move between the tabs', () => {
    openArmy(continent());
    fireEvent.keyDown(tab(/^Active/), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tab(/^Defend/));
    expect(tab(/^Defend/).getAttribute('aria-selected')).toBe('true');
  });
});

describe('FR-719 Next army selects the next group', () => {
  /** South-West's start army, and a Regulars of ours in North-East. */
  const twoArmies = () => addRegiments(continent(), N1, NE1, ['regulars']);
  beforeEach(() => show(twoArmies()));

  it('each press selects the next province with free active regiments, in province order, wrapping round', () => {
    const s = useGameStore.getState().game;
    const order = s.provinces.map((p) => p.id);
    const [first, second] = [SW1, NE1].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    render(<><MapView /><NextArmyButton /></>);
    const next = screen.getByRole('button', { name: /Next unit/ }) // FR-1092: was 'Next army';
    fireEvent.click(next);
    expect(selection()?.provinceId).toBe(first);
    fireEvent.click(next);
    expect(selection()?.provinceId).toBe(second);
    fireEvent.click(next);
    expect(selection()?.provinceId).toBe(first);
  });

  it('the group is every free active regiment there; the map line names it and the marker shows it selected', () => {
    const s = ordered(twoArmies(), { kind: 'setStance', nationId: N1, provinceId: SW1, regimentIds: ['regiment-3'], stance: 'defend' });
    show(s);
    render(<MapView />);
    act(() => useGameStore.getState().selectRegiments(NE1, ['x']));
    act(() => selectNextArmy());
    if (selection()?.provinceId !== SW1) act(() => selectNextArmy());
    expect(selection()).toEqual({ provinceId: SW1, regimentIds: ['regiment-1', 'regiment-2'] });
    expect(text(screen.getByTestId('map-status'))).toBe('Testland South-West: 2 regiments selected. Click where to send them; Next unit for the next, Escape to drop them.');
    expect(document.querySelectorAll('[data-selected="true"]')).toHaveLength(1);
  });

  it('then a click on the map sends the whole group', () => {
    const s = continent();
    show(s);
    render(<MapView />);
    act(() => selectNextArmy());
    const nw = s.map.tiles.flat().find((t) => t.provinceId === NW1)!;
    fireEvent.click(document.querySelector(`[data-tile-id="${nw.id}"]`) as HTMLElement);
    expect(ordersOf('moveArmy')).toEqual([{ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NW1, regimentIds: ['regiment-1', 'regiment-2', 'regiment-3'] }]);
  });

  it('regiments with orders, guards and militia are left out; with none free the line says so', () => {
    const s = ordered(continent(),
      { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NW1, regimentIds: ['regiment-1'] },
      { kind: 'setStance', nationId: N1, provinceId: SW1, regimentIds: ['regiment-2', 'regiment-3'], stance: 'defend' });
    expect(nextArmyGroup(s, N1)).toBeUndefined();
    show(s);
    render(<MapView />);
    act(() => selectNextArmy());
    expect(selection()).toBeNull();
    // FR-1092: with no free army the next unit may be a squadron; with none either, the line says so
    if (useGameStore.getState().fleetSelection === null) expect(text(screen.getByTestId('map-status'))).toBe(NO_UNIT_TEXT);
  });

  it('Escape on the map drops the army selection first', () => {
    act(() => selectNextArmy());
    act(() => useGameStore.getState().selectTile('tile-0-0'));
    act(() => deselectOneStep());
    expect(selection()).toBeNull();
    expect(useGameStore.getState().selectedTileId).toBe('tile-0-0');
  });
});
