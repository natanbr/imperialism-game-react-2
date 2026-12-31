// @vitest-environment jsdom
// FR-770 (owner 2026-12-02: "select a province on the map to march the army, not a name from the list"): with regiments
// of ours selected, a click on a tile of a bordering province of ours orders their march there, says so on the map's
// line and drops the selection; the Army screen's "Choose on map" closes it, keeps the ticks and says what to click.
import { describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { ArmyModal, MAP_PICK_TEXT } from '@/components/ArmyModal';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { continent, idOf, NW1, relocate, SE1, SW1 } from '../engine/armyFixtures';
import { moveKindTo } from '@/components/army/moveChoice';
import { MOVE_KIND_ART } from '@/components/art/inkArt';
import { townShortName } from '@/components/towns/townView';
import { text } from './domText';
import { selectClickCursors } from '@/store/selectors';
import { cursorArtOf } from '@/hooks/tileCursor';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const show = (state: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1 });
const tileOf = (state: GameState, provinceId: string) => state.map.tiles.flat().find((t) => t.provinceId === provinceId)!;
const tile = (id: string) => document.querySelector(`[data-tile-id="${id}"]`) as HTMLElement;
const pendingMarches = () => useGameStore.getState().ordersThisTurn.filter((o) => o.kind === 'moveArmy');

describe('FR-770 march by a click on the map', () => {
  beforeEach(() => show(continent()));

  it('FR-770 one regiment selected, a click in Testland North-West: the march is ordered, said on the map, the selection dropped', () => {
    const state = useGameStore.getState().game;
    const regiment = idOf(state, N1, '1st Regulars');
    render(<MapView />);
    act(() => useGameStore.getState().selectRegiments(SW1, [regiment]));
    fireEvent.click(tile(tileOf(state, NW1).id));

    expect(pendingMarches()).toEqual([{ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [regiment], toProvinceId: NW1 }]);
    expect(text(screen.getByTestId('map-status'))).toBe('1 regiment marches to Testland North-West at End Turn.');
    expect(useGameStore.getState().armySelection).toBeNull();
    expect(screen.getAllByTestId('march-arrow')).toHaveLength(1);
  });

  it('FR-770 a click in the selection\'s own province orders nothing and drops the selection (as before)', () => {
    const state = useGameStore.getState().game;
    render(<MapView />);
    act(() => useGameStore.getState().selectRegiments(SW1, [idOf(state, N1, '1st Regulars')]));
    fireEvent.click(tile(tileOf(state, SW1).id));
    expect(pendingMarches()).toEqual([]);
    expect(useGameStore.getState().armySelection).toBeNull();
  });
});

describe('FR-770 the Army screen\'s "Choose on map"', () => {
  beforeEach(() => show(continent()));

  it('FR-770 disabled with nothing ticked; ticked, it closes the screen, keeps the ticks and says what to click', () => {
    const state = useGameStore.getState().game;
    act(() => useGameStore.getState().openArmy(SW1));
    render(<><MapView /><ArmyModal /></>);
    const choose = screen.getByRole('button', { name: 'Choose on map' });
    // FR-718: the group comes ticked; with every tick taken off it is disabled
    expect((choose as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: /^Tick all/ }));
    expect((choose as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: '1st Regulars' }));
    expect((choose as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(choose);

    expect(useGameStore.getState().armyProvinceId).toBeNull();
    expect(useGameStore.getState().armySelection).toEqual({ provinceId: SW1, regimentIds: [idOf(state, N1, '1st Regulars')] });
    expect(text(screen.getByTestId('map-status'))).toBe(MAP_PICK_TEXT);

    fireEvent.click(tile(tileOf(state, NW1).id));
    expect(pendingMarches()).toHaveLength(1);
  });
});

// FR-773 (owner 2026-12-02: "rail deployment should be baked into the regular deployment, just a different icon on the
// map"): the destination decides the way. A province of ours that does not border the regiments' is reached by rail
// (same land); the map's arrow carries a mark for its way; the Army screen has no rail or sea panel, only one line.
describe('FR-773 rail deployment is a way of going, not a panel', () => {
  const railGame = () => {
    const s = continent();
    return relocate(s, [idOf(s, N1, '1st Regulars')], NW1);
  };

  it('FR-773 the far province of ours is a rail move: a click sends it with via "rail", said on the map, the arrow marked rail', () => {
    const state = railGame();
    show(state);
    const regiment = idOf(state, N1, '1st Regulars');
    expect(moveKindTo(state, N1, NW1, SE1)).toBe('rail');
    render(<MapView />);
    act(() => useGameStore.getState().selectRegiments(NW1, [regiment]));
    fireEvent.click(tile(tileOf(state, SE1).id));

    expect(pendingMarches()).toEqual([{ kind: 'moveArmy', nationId: N1, fromProvinceId: NW1, regimentIds: [regiment], toProvinceId: SE1, via: 'rail' }]);
    expect(text(screen.getByTestId('map-status'))).toBe('1 regiment goes by rail to Testland South-East at End Turn.');
    const arrow = screen.getByTestId('march-arrow');
    expect(arrow.getAttribute('aria-label')).toBe('Testland South-East: 1 regiment coming by rail from Testland North-West');
    expect(screen.getByTestId('march-kind').getAttribute('data-kind')).toBe('rail');
    expect(screen.getByTestId('march-kind').querySelector('image')!.getAttribute('href')).toBe(MOVE_KIND_ART.rail);
  });

  it('FR-773 a march on foot is marked walk; an attack arrow carries the attack mark', () => {
    const state = continent();
    show(state);
    render(<MapView />);
    act(() => useGameStore.getState().selectRegiments(SW1, [idOf(state, N1, '1st Regulars')]));
    fireEvent.click(tile(tileOf(state, NW1).id));
    expect(screen.getByTestId('march-kind').getAttribute('data-kind')).toBe('walk');
    expect(screen.getByTestId('march-kind').querySelector('image')!.getAttribute('href')).toBe(MOVE_KIND_ART.walk);
  });

  it('FR-773 "March to" lists the far province "(by rail)", its button reads "Deploy by rail"; no rail or sea panel, one transport line', () => {
    const state = railGame();
    show(state);
    act(() => useGameStore.getState().openArmy(NW1));
    render(<ArmyModal />);
    const select = screen.getByRole('combobox', { name: 'March to' }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toContain('Testland South-East (by rail)');
    fireEvent.change(select, { target: { value: SE1 } });
    expect((screen.getByRole('checkbox', { name: '1st Regulars' }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole('button', { name: 'Deploy by rail' })).toBeTruthy();
    expect(screen.queryByText(/^Rail deployment/)).toBeNull();
    expect(screen.queryByText(/^Sea deployment/)).toBeNull();
    // FR-1121: the rail limit says where it comes from (transport capacity / 5)
    expect(text(screen.getByTestId('transport-line'))).toBe('Rail: up to 3 (transport capacity 15 / 5), 0 used this turn. Sea: select a squadron on the map and click the sea beside a coast.');

    fireEvent.click(screen.getByRole('button', { name: 'Deploy by rail' }));
    expect(pendingMarches()).toEqual([expect.objectContaining({ toProvinceId: SE1, via: 'rail' })]);
    expect(text(screen.getByTestId('transport-line'))).toMatch(/^Rail: up to 3 \(transport capacity 15 \/ 5\), 1 used this turn\./);
  });
});

describe('FR-773 the rail allowance still refuses', () => {
  it('FR-773 FR-1141 four ARMS to a far province with 3 of rail allowance: "not allowed" with why as the tooltip; the click sends nothing and the selection stays', () => {
    const s0 = continent();
    const ids = ['1st Regulars', '2nd Regulars', '1st Artillery'].map((n) => idOf(s0, N1, n));
    const state = relocate(s0, ids, NW1);
    show(state);
    render(<MapView />);
    act(() => useGameStore.getState().selectRegiments(NW1, ids));
    const far = tile(tileOf(state, SE1).id);
    expect(far.style.cursor).toBe('not-allowed');
    expect(far.title).toBe('Our internal transport network can only handle a force of size 3 this turn (the selected troops are size 4).'); // FR-1135: the original's words
    fireEvent.click(far);
    expect(text(screen.getByTestId('map-status'))).toBe('');
    expect(pendingMarches()).toEqual([]);
    expect(useGameStore.getState().armySelection).toEqual({ provinceId: NW1, regimentIds: ids });
  });
});

// FR-772 (owner 2026-12-02: "add small label for city name on the map"): every town seat shows its name, a Great
// Power's name dropped from the front; a Great Power's capital shows the country; a minor's capital keeps its tag.
describe('FR-772 town names on the map', () => {
  it('FR-772 "North-West" on Testland North-West\'s seat, "Testland" on the capital, none doubled on a minor capital', () => {
    const state = continent();
    show(state);
    render(<MapView />);
    const nameOn = (provinceId: string) => {
      const seat = state.provinces.find((p) => p.id === provinceId)!.seatTileId;
      return tile(seat).querySelector('[data-testid="town-name"]')?.textContent;
    };
    expect(nameOn(NW1)).toBe('North-West');
    expect(nameOn(SW1)).toBe('Testland');
    expect(nameOn('province-minor-1')).toBeUndefined();
    expect(townShortName('Testland North-West', ['Testland', 'Valdoria'])).toBe('North-West');
    expect(townShortName('Lorran', ['Testland', 'Valdoria'])).toBe('Lorran');
  });
});

// FR-776 (owner 2026-12-02: "with a 'choose on map' option show an 'attack' or 'March' or 'by rail' mouse icon"): with
// regiments selected, each province's tiles carry the cursor of the way a click sends them there.
describe('FR-776 the map cursor says how a click sends the selected regiments', () => {
  it('FR-776 march next door, rail farther, nothing in their own province; dropped with the selection', () => {
    const state = continent();
    show(state);
    act(() => useGameStore.getState().selectRegiments(SW1, [idOf(state, N1, '1st Regulars')]));
    const cursorOn = (provinceId: string) => selectClickCursors(useGameStore.getState()).get(tileOf(state, provinceId).id);
    expect(cursorOn(NW1)).toEqual({ type: 'army', kind: 'walk' });
    expect(cursorArtOf(cursorOn(NW1)!)).toBe(MOVE_KIND_ART.walk);
    expect(cursorOn(SW1)).toBeUndefined();
    const far = relocate(state, [idOf(state, N1, '1st Regulars')], NW1);
    show(far);
    act(() => useGameStore.getState().selectRegiments(NW1, [idOf(far, N1, '1st Regulars')]));
    expect(selectClickCursors(useGameStore.getState()).get(tileOf(far, SE1).id)).toEqual({ type: 'army', kind: 'rail' });
    expect(cursorArtOf({ type: 'army', kind: 'rail' })).toBe(MOVE_KIND_ART.rail);
    expect(cursorArtOf({ type: 'army', kind: 'attack' })).toBe(MOVE_KIND_ART.attack);
    act(() => useGameStore.getState().clearArmySelection());
    expect(selectClickCursors(useGameStore.getState()).size).toBe(0);
  });
});

// FR-1141 (owner 2026-12-11: "avoid showing non allowed actions, replace them with non allowed icon and disable the
// action"): a province the selection could go to but the game refuses now is "not allowed", with the reason.
describe('FR-1141 a refused move is "not allowed" on the map', () => {
  it('FR-1141 the selected regiment already has its order: Testland North-West shows "not allowed" with why as its tooltip; the click orders nothing more and keeps the selection', () => {
    const state = continent();
    show(state);
    const regiment = idOf(state, N1, '1st Regulars');
    act(() => void useGameStore.getState().submitOrder({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [regiment], toProvinceId: NW1 }));
    render(<MapView />);
    act(() => useGameStore.getState().selectRegiments(SW1, [regiment]));
    const cursor = selectClickCursors(useGameStore.getState()).get(tileOf(state, NW1).id);
    expect(cursor).toEqual({ type: 'blocked', reason: expect.any(String) });
    const target = tile(tileOf(state, NW1).id);
    expect(target.style.cursor).toBe('not-allowed');
    expect(target.title).toBe(cursor?.type === 'blocked' ? cursor.reason : '');
    fireEvent.click(target);
    expect(pendingMarches()).toHaveLength(1);
    expect(text(screen.getByTestId('map-status'))).toBe('');
    expect(useGameStore.getState().armySelection).toEqual({ provinceId: SW1, regimentIds: [regiment] });
  });
});
