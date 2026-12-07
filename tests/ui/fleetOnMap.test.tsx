// @vitest-environment jsdom
// Owner 2026-12-05: "Warships should behave like in a real game (when selected don't open the city map only allow to
// move on the map)". Imp1 (rules 11 section 5.1, 5.3): click the fleet, click where it goes, the Task Force Report gives
// the mission. FR-890: our squadron on the map is a toggle that selects it (no Capital, no City); Escape, a second click
// or End Turn drop it. FR-891: a coastal province's tile, or the water beside a coast, then asks the Task Force orders
// there on the map; OK orders `setFleetMission`, drops the selection and says the order. FR-892: the sea way's cursor.
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { newGame } from '@/engine/newGame';
import { isOcean } from '@/engine/map/mapHelpers';
import { pendingFleetMission } from '@/engine/navy/fleets';
import { MapView } from '@/components/MapView';
import { MOVE_KIND_ART } from '@/components/art/inkArt';
import { NO_COAST_TEXT, coastAt, coastalProvinceIds, fleetTargetTiles } from '@/components/navy/fleetOnMap';
import { cursorArtOf } from '@/hooks/tileCursor';
import { deselectOneStep } from '@/hooks/useMapKeyboard';
import { selectClickCursors } from '@/store/selectors';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ship = (n: number): Ship => {
  const { type, firepower, range, armour, hull, battleMove, speed } = WARSHIPS.frigate;
  return { id: `${N1}-0-frigate-${n}`, type, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};

/** Continent seed 1 with our two Frigates in port. */
function withOurSquadron(): GameState {
  const game = newGame({ seed: 1, world: 'continent', landEdition: 2 });
  return { ...game, fleets: [newHomeSquadron(game.nations[0], [ship(1), ship(2)])] };
}

const tile = (id: string) => document.querySelector(`[data-tile-id="${id}"]`) as HTMLElement;
const ours = () => within(screen.getByTestId('squadrons')).getByRole('button', { name: /^Testland squadron, 2 Frigates: .*\. Select it to sail$/ });
const capitalTileOf = (game: GameState, nationId: string) => game.map.tiles.flat().find(t => t.cityId === game.nations.find(n => n.id === nationId)!.cities[0])!;
/** A tile whose click reaches no coast: open sea (on the continent every province has a coast). */
const noCoast = (game: GameState) => {
  const coastal = coastalProvinceIds(game);
  return game.map.tiles.flat().find(t => coastAt(game, t.id, coastal) === undefined)!;
};

describe('FR-890 our squadron is selected on the map, not opened in the City or the Capital', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('FR-890 a click selects it (pressed, ringed, said on the map line); no dialog and no City open; a second click drops it', () => {
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    const s = useGameStore.getState();
    expect(s.fleetSelection).toBe(s.game.fleets[0].id);
    expect(s.isCapitalOpen).toBe(false);
    expect(s.isCityOpen).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ours().getAttribute('aria-pressed')).toBe('true');
    expect(ours().hasAttribute('data-selected')).toBe(true);
    expect(text(screen.getByTestId('map-status'))).toBe('Testland squadron selected. Click a coast or the water beside it to send it there; Escape to drop it.');
    act(() => fireEvent.click(ours()));
    expect(useGameStore.getState().fleetSelection).toBeNull();
    expect(ours().getAttribute('aria-pressed')).toBe('false');
  });

  it('FR-890 Escape drops it first; a selected civilian or regiments drop it too; End Turn drops it', () => {
    const fleetId = useGameStore.getState().game.fleets[0].id;
    act(() => useGameStore.getState().selectFleet(fleetId));
    act(() => deselectOneStep());
    expect(useGameStore.getState().fleetSelection).toBeNull();
    act(() => useGameStore.getState().selectFleet(fleetId));
    const worker = useGameStore.getState().game.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === N1)!;
    act(() => useGameStore.getState().selectWorker(worker.id));
    expect(useGameStore.getState().fleetSelection).toBeNull();
    act(() => useGameStore.getState().selectFleet(fleetId));
    expect(useGameStore.getState().selectedWorkerId).toBeUndefined();
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().fleetSelection).toBeNull();
  });
});

describe('FR-891 a click on a coast asks the Task Force orders there, on the map', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('FR-891 the rival capital\'s coast: the Task Force Report on the map; Patrol and OK order it, drop the selection and say it', () => {
    const game = useGameStore.getState().game;
    const target = capitalTileOf(game, N2);
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    act(() => fireEvent.click(tile(target.id)));
    const dialog = screen.getByRole('dialog', { name: /^Testland squadron to / });
    const report = within(dialog).getByRole('region', { name: 'Task Force Report' });
    expect(report.textContent).toContain('Force currently located at the home berth');
    expect(within(dialog).getByTestId('fleet-orders-voyage').textContent).toMatch(/^The voyage takes \d turns? at 3 sea zones a turn\.$/);
    act(() => fireEvent.click(within(report).getByRole('radio', { name: 'Patrol' })));
    act(() => fireEvent.click(within(report).getByRole('button', { name: 'OK' })));
    const s = useGameStore.getState();
    expect(pendingFleetMission(s.game, N1)).toMatchObject({ mission: 'patrol', provinceId: target.provinceId });
    expect(s.fleetSelection).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    const name = game.provinces.find(p => p.id === target.provinceId)!.name;
    expect(text(screen.getByTestId('map-status'))).toBe(`Testland squadron patrols off ${name} at End Turn.`);
  });

  it('FR-891 a click on our own army chip on a coast is a click on its tile: the orders open, not the Army screen', () => {
    const game = useGameStore.getState().game;
    const capital = capitalTileOf(game, N1);
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    const chip = tile(capital.id).querySelector('[data-testid="army-marker"][data-owner-id="nation-1"]') as HTMLElement;
    expect(chip).toBeTruthy();
    act(() => fireEvent.click(chip));
    expect(useGameStore.getState().armyProvinceId).toBeNull();
    expect(screen.getByRole('dialog', { name: `Testland squadron to ${game.provinces.find(p => p.id === capital.provinceId)!.name}` })).toBeTruthy();
  });

  it('FR-891 Move at the coast it already holds says it holds there, not that it sails', () => {
    const game = useGameStore.getState().game;
    const target = capitalTileOf(game, N2);
    useGameStore.getState().submitOrder({ kind: 'setFleetMission', nationId: N1, fleetId: game.fleets[0].id, mission: 'patrol', provinceId: target.provinceId! });
    for (let i = 0; i < 6 && !useGameStore.getState().game.fleets.some(f => f.ownerNationId === N1 && f.approach && !f.voyage); i++) act(() => useGameStore.getState().advanceTurn());
    const away = useGameStore.getState().game.fleets.find(f => f.ownerNationId === N1 && f.approach && !f.voyage)!;
    render(<MapView />);
    act(() => useGameStore.getState().selectFleet(away.id));
    act(() => fireEvent.click(tile(target.id)));
    const report = within(screen.getByRole('dialog')).getByRole('region', { name: 'Task Force Report' });
    act(() => fireEvent.click(within(report).getByRole('radio', { name: 'Move' })));
    act(() => fireEvent.click(within(report).getByRole('button', { name: 'OK' })));
    const name = game.provinces.find(p => p.id === target.provinceId)!.name;
    expect(text(screen.getByTestId('map-status'))).toBe(`Testland squadron holds off ${name} at End Turn.`);
  });

  it('FR-891 the water beside a coast goes to that coast; Cancel closes the orders and keeps the squadron selected', () => {
    const game = useGameStore.getState().game;
    const capital = capitalTileOf(game, N2);
    const water = game.map.tiles.flat().find(t => isOcean(t) && coastAt(game, t.id) === capital.provinceId)!;
    expect(water).toBeTruthy();
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    act(() => fireEvent.click(tile(water.id)));
    const dialog = screen.getByRole('dialog', { name: `Testland squadron to ${game.provinces.find(p => p.id === capital.provinceId)!.name}` });
    act(() => fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' })));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().fleetSelection).toBe(game.fleets[0].id);
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toBeUndefined();
  });

  it('FR-891 open sea far from a coast orders nothing, says where ships go, and keeps the squadron selected', () => {
    const game = useGameStore.getState().game;
    const land = noCoast(game);
    expect(land).toBeTruthy();
    expect(coastAt(game, land.id)).toBeUndefined();
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    act(() => fireEvent.click(tile(land.id)));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(text(screen.getByTestId('map-status'))).toBe(NO_COAST_TEXT);
    expect(useGameStore.getState().fleetSelection).toBe(game.fleets[0].id);
    expect(useGameStore.getState().selectedTileId).toBeUndefined();
  });

  it('FR-891 a squadron off a coast can be sent home from the orders: Return to berth', () => {
    const game = useGameStore.getState().game;
    const target = capitalTileOf(game, N2);
    useGameStore.getState().submitOrder({ kind: 'setFleetMission', nationId: N1, fleetId: game.fleets[0].id, mission: 'move', provinceId: target.provinceId! });
    // Sail until it holds the coast
    for (let i = 0; i < 6 && !useGameStore.getState().game.fleets.some(f => f.ownerNationId === N1 && f.approach && !f.voyage); i++) act(() => useGameStore.getState().advanceTurn());
    const away = useGameStore.getState().game.fleets.find(f => f.ownerNationId === N1 && f.approach && !f.voyage)!;
    expect(away).toBeTruthy();
    render(<MapView />);
    act(() => useGameStore.getState().selectFleet(away.id));
    act(() => fireEvent.click(tile(capitalTileOf(game, N1).id)));
    act(() => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Return to berth' })));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ mission: 'return' });
    expect(text(screen.getByTestId('map-status'))).toBe('Testland squadron returns to the home berth at End Turn.');
  });
});

describe('FR-892 the sea way\'s cursor while a squadron is selected', () => {
  it('FR-892 the ship over coasts and the water beside them, none on open sea; gone with the selection', () => {
    const game = withOurSquadron();
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
    act(() => useGameStore.getState().selectFleet(game.fleets[0].id));
    const cursors = selectClickCursors(useGameStore.getState());
    const coast = capitalTileOf(game, N2);
    expect(cursors.get(coast.id)).toEqual({ type: 'army', kind: 'sea' });
    expect(cursorArtOf(cursors.get(coast.id)!)).toBe(MOVE_KIND_ART.sea);
    expect(cursors.get(noCoast(game).id)).toBeUndefined();
    expect(cursors.size).toBe(fleetTargetTiles(game).size);
    act(() => useGameStore.getState().selectFleet(null));
    expect(selectClickCursors(useGameStore.getState()).get(coast.id)).toBeUndefined();
  });
});
