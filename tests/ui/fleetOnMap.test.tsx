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
import { getAdjacentTiles, isOcean } from '@/engine/map/mapHelpers';
import { seaRegionsOf } from '@/engine/map/seaRegions';
import { approachesOf } from '@/engine/navy/approaches';
import { approachRegion } from '@/engine/navy/voyages';
import { fleetArms, pendingFleetMission } from '@/engine/navy/fleets';
import { MapView } from '@/components/MapView';
import { HUD } from '@/components/HUD';
import { MOVE_KIND_ART, NAVAL_MARK_ART } from '@/components/art/inkArt';
import { SHIPS_AT_SEA_TEXT, coastAt, coastsByTile, fleetSelectedText } from '@/components/navy/fleetOnMap';
import { harboursOf } from '@/components/navy/harbours';
import { cursorArtOf } from '@/hooks/tileCursor';
import { deselectOneStep } from '@/hooks/useMapKeyboard';
import { selectClickCursors } from '@/store/selectors';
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

/** Continent seed 1 with our two Frigates in port. */
function withOurSquadron(): GameState {
  const game = newGame({ seed: 1, world: 'continent', landEdition: 2 });
  return { ...game, fleets: [newHomeSquadron(game.nations[0], [ship(1), ship(2)])] };
}

const harbourOf = (game: GameState, id: string) => harboursOf(game, N1).find(h => h.nationId === id)!;
const tile = (id: string) => document.querySelector(`[data-tile-id="${id}"]`) as HTMLElement;
const ours = () => within(screen.getByTestId('squadrons')).getByRole('button', { name: /^Testland squadron, 2 Frigates: .*\. Select it to sail$/ });
/** A sea tile whose click goes to the coast of `provinceId`. */
const waterOf = (game: GameState, provinceId: string | undefined) => game.map.tiles.flat().find(t => isOcean(t) && coastAt(game, t.id) === provinceId)!;
const capitalTileOf = (game: GameState, nationId: string) => game.map.tiles.flat().find(t => t.cityId === game.nations.find(n => n.id === nationId)!.cities[0])!;
/** Open sea: water with no land beside it. */
const openSea = (game: GameState) => game.map.tiles.flat().filter(t => isOcean(t) && getAdjacentTiles(game.map, t.x, t.y).every(isOcean));
/** The game with one inland tile of no province, as every province of the continent has a coast: its click reaches none. */
function withInlandTile(game: GameState): { game: GameState; inland: string } {
  const inland = game.map.tiles.flat().find(t => !isOcean(t) && !t.cityId && !t.workers.length && t.id !== game.provinces.find(p => p.id === t.provinceId)?.seatTileId && getAdjacentTiles(game.map, t.x, t.y).every(n => !isOcean(n)))!.id;
  const tiles = game.map.tiles.map(row => row.map(t => (t.id === inland ? { ...t, provinceId: undefined } : t)));
  return { game: { ...game, map: { ...game.map, tiles } }, inland };
}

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
    expect(text(screen.getByTestId('map-status'))).toBe('Testland squadron selected. Click anywhere on the sea to send it there, or an enemy port to blockade it; Escape to drop it.');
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

// FR-1093 (owner 2026-12-10, roadmap H4; replaces FR-891's Task Force orders dialog): "first it must get to the
// destination (only move possible); then after it's there the player clicks on the province to select the type of action:
// at war a province click lands, a dock click blockades; not at war a province click patrols".
describe('FR-1093 ships move first, then act by a click on arrival', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  /** Sails our squadron to the rival capital's coast and ends turns until it holds it; returns the state's squadron. */
  function arrive(patch?: (g: GameState) => GameState) {
    const game = useGameStore.getState().game;
    const target = capitalTileOf(game, N2);
    useGameStore.getState().submitOrder({ kind: 'setFleetMission', nationId: N1, fleetId: game.fleets[0].id, mission: 'move', provinceId: target.provinceId! });
    for (let i = 0; i < 6 && !useGameStore.getState().game.fleets.some(f => f.ownerNationId === N1 && f.approach && !f.voyage); i++) act(() => useGameStore.getState().advanceTurn());
    if (patch) act(() => useGameStore.setState({ game: patch(useGameStore.getState().game) }));
    const away = useGameStore.getState().game.fleets.find(f => f.ownerNationId === N1 && f.approach && !f.voyage)!;
    expect(away.approach!.provinceId).toBe(target.provinceId);
    return { away, target, name: game.provinces.find(p => p.id === target.provinceId)!.name };
  }

  it('FR-1093 away from a coast a click only moves: no dialog, "move" ordered there, the selection dropped and the line says it', () => {
    const game = useGameStore.getState().game;
    const target = capitalTileOf(game, N2);
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    act(() => fireEvent.click(tile(waterOf(game, target.provinceId).id)));
    expect(screen.queryByRole('dialog')).toBeNull();
    const s = useGameStore.getState();
    expect(pendingFleetMission(s.game, N1)).toMatchObject({ mission: 'move', provinceId: target.provinceId });
    expect(s.fleetSelection).toBeNull();
    const name = game.provinces.find(p => p.id === target.provinceId)!.name;
    expect(text(screen.getByTestId('map-status'))).toBe(`Testland squadron sails to ${name} and holds there at End Turn.`);
  });

  it('FR-1661 our own land, army chip and all, is not for ships: "not allowed", and a click gives no order and opens no Army screen', () => {
    const game = useGameStore.getState().game;
    const capital = capitalTileOf(game, N1);
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    expect(tile(capital.id).title).toBe(SHIPS_AT_SEA_TEXT);
    const chip = tile(capital.id).querySelector('[data-testid="army-marker"][data-owner-id="nation-1"]') as HTMLElement;
    expect(chip).toBeTruthy();
    act(() => fireEvent.click(chip));
    expect(useGameStore.getState().armyProvinceId).toBeNull();
    expect(useGameStore.getState().game.fleets[0]).toEqual(game.fleets[0]);
    expect(useGameStore.getState().fleetSelection).toBe(game.fleets[0].id);
  });

  it('FR-1093 the water beside a coast sails to that coast', () => {
    const game = useGameStore.getState().game;
    const capital = capitalTileOf(game, N2);
    const water = game.map.tiles.flat().find(t => isOcean(t) && coastAt(game, t.id) === capital.provinceId)!;
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    act(() => fireEvent.click(tile(water.id)));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ mission: 'move', provinceId: capital.provinceId });
  });

  it('FR-1093 FR-1661 arrived and not at war: a click on the sea there patrols', () => {
    const { away, target, name } = arrive();
    render(<MapView />);
    act(() => useGameStore.getState().selectFleet(away.id));
    expect(fleetSelectedText(useGameStore.getState().game, away)).toMatch(/Click the sea here to patrol, or elsewhere to sail there; in war click this coast's land to land troops, or an enemy port to blockade it/);
    act(() => fireEvent.click(tile(waterOf(useGameStore.getState().game, target.provinceId).id)));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ mission: 'patrol', provinceId: target.provinceId });
    // Re-recorded by FR-1211: the mission named ("patrols off X" before)
    expect(text(screen.getByTestId('map-status'))).toBe(`Testland squadron: Patrol off ${name} at End Turn.`);
  });

  it('FR-1093 arrived and at war: a click on the province sets a landing site; a click on its port blockades', () => {
    const { away, target, name } = arrive((g) => setPair(g, N1, N2, { war: { since: 1, aggressors: [N1] } }));
    const land = useGameStore.getState().game.map.tiles.flat().find(t => t.provinceId === target.provinceId && !isOcean(t) && !t.port && !t.cityId)!;
    render(<MapView />);
    act(() => useGameStore.getState().selectFleet(away.id));
    act(() => fireEvent.click(tile(land.id)));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ mission: 'station' });
    // Re-recorded by FR-1211: the mission named, and when the troops can attack ("sets a landing site off X" before)
    expect(text(screen.getByTestId('map-status'))).toBe(`Testland squadron: Landing site ${name} at End Turn. Troops can attack ${name} from next turn; force size up to ${fleetArms(away)}.`);
    // the dock: the capital city, a port (as the home berth is)
    const port = target;
    act(() => useGameStore.getState().selectFleet(away.id));
    act(() => fireEvent.click(tile(port.id)));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ mission: 'blockade', provinceId: target.provinceId });
    expect(text(screen.getByTestId('map-status'))).toBe(`Testland squadron: Blockade ${name}'s port at End Turn.`);
  });

  it('FR-1093 FR-1142 land away from the sea shows "not allowed" with where ships go as its tooltip; its click orders nothing, says nothing and keeps the squadron selected', () => {
    const { game, inland } = withInlandTile(useGameStore.getState().game);
    act(() => useGameStore.setState({ game }));
    const land = { id: inland };
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    const selectedLine = text(screen.getByTestId('map-status'));
    expect(tile(land.id).style.cursor).toBe('not-allowed');
    expect(tile(land.id).dataset.blocked).toBe('true');
    expect(tile(land.id).title).toBe(SHIPS_AT_SEA_TEXT);
    act(() => fireEvent.click(tile(land.id)));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(text(screen.getByTestId('map-status'))).toBe(selectedLine);
    expect(useGameStore.getState().game.fleets[0]).toEqual(game.fleets[0]);
    expect(useGameStore.getState().fleetSelection).toBe(game.fleets[0].id);
  });

  it('FR-1142 a click the engine would refuse shows "not allowed" with the refusal as its tooltip; the click sends nothing and the squadron stays selected', () => {
    const { away, target } = arrive();
    render(<MapView />);
    act(() => useGameStore.getState().selectFleet(away.id));
    // The sea off the coast it patrols already
    const water = waterOf(useGameStore.getState().game, target.provinceId);
    act(() => useGameStore.setState(({ game }) => ({ game: { ...game, fleets: game.fleets.map(f => (f.id === away.id ? { ...f, mission: 'patrol' as const } : f)) } })));
    expect(tile(water.id).style.cursor).toBe('not-allowed');
    expect(tile(water.id).title).toMatch(/^Testland squadron already does that off /);
    const before = useGameStore.getState().game;
    act(() => fireEvent.click(tile(water.id)));
    expect(useGameStore.getState().game).toBe(before);
    expect(text(screen.getByTestId('map-status'))).toBe('');
    expect(useGameStore.getState().fleetSelection).toBe(away.id);
  });
});

describe('FR-1211 FR-1212 a mission is named, and Blockade and Landing site do not look alike', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  /** Our squadron arrived off the rival capital's coast (as FR-1093's tests), optionally at war. */
  function arrived(war: boolean) {
    const game = useGameStore.getState().game;
    const target = capitalTileOf(game, N2);
    useGameStore.getState().submitOrder({ kind: 'setFleetMission', nationId: N1, fleetId: game.fleets[0].id, mission: 'move', provinceId: target.provinceId! });
    for (let i = 0; i < 6 && !useGameStore.getState().game.fleets.some(f => f.ownerNationId === N1 && f.approach && !f.voyage); i++) act(() => useGameStore.getState().advanceTurn());
    if (war) act(() => useGameStore.setState({ game: setPair(useGameStore.getState().game, N1, N2, { war: { since: 1, aggressors: [N1] } }) }));
    const away = useGameStore.getState().game.fleets.find(f => f.ownerNationId === N1 && f.approach && !f.voyage)!;
    const land = useGameStore.getState().game.map.tiles.flat().find(t => t.provinceId === target.provinceId && !isOcean(t) && !t.port && !t.cityId)!;
    return { away, target, land, name: game.provinces.find(p => p.id === target.provinceId)!.name };
  }

  it('FR-1211 after a mission click the squadron stays selected, so the right pane names the mission (FR-1307); another click changes it', () => {
    const { away, target, land, name } = arrived(true);
    render(<><MapView /><HUD /></>);
    act(() => useGameStore.getState().selectFleet(away.id));
    act(() => fireEvent.click(tile(land.id)));
    expect(useGameStore.getState().fleetSelection).toBe(away.id);
    // FR-1307: the squadron's orders sit in the right pane (Fleet operations open from its Details action)
    const panel = screen.getByTestId('fleet-orders');
    expect(text(within(panel).getByTestId('fleet-mission'))).toBe(`Mission: Landing site ${name}. Troops can attack ${name} from next turn; force size up to ${fleetArms(away)}.`);
    act(() => fireEvent.click(tile(target.id)));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ mission: 'blockade' });
    expect(text(within(panel).getByTestId('fleet-mission'))).toBe(`Mission: Blockade ${name}'s port.`);
    expect(useGameStore.getState().fleetSelection).toBe(away.id);
  });

  it('FR-1211 FR-1307 at peace the patrol is named in the right pane', () => {
    const { away, target, name } = arrived(false);
    render(<><MapView /><HUD /></>);
    act(() => useGameStore.getState().selectFleet(away.id));
    act(() => fireEvent.click(tile(waterOf(useGameStore.getState().game, target.provinceId).id)));
    expect(text(screen.getByTestId('fleet-mission'))).toBe(`Mission: Patrol off ${name}.`);
  });

  it('FR-1212 at war the port shows the blockade mark and "Blockade X\'s port", the other land the landing mark and when troops can attack', () => {
    const { away, target, land, name } = arrived(true);
    render(<MapView />);
    act(() => useGameStore.getState().selectFleet(away.id));
    const cursors = selectClickCursors(useGameStore.getState());
    expect(cursors.get(target.id)).toEqual({ type: 'fleet', mission: 'blockade', hint: `Blockade ${name}'s port` });
    expect(cursorArtOf(cursors.get(target.id)!)).toBe(NAVAL_MARK_ART.blockade);
    expect(cursors.get(land.id)).toEqual({ type: 'fleet', mission: 'station', hint: `Landing site ${name}: troops can attack from next turn` });
    expect(cursorArtOf(cursors.get(land.id)!)).toBe(NAVAL_MARK_ART.landing);
    expect(tile(target.id).title).toBe(`Blockade ${name}'s port`);
    expect(tile(land.id).title).toBe(`Landing site ${name}: troops can attack from next turn`);
    expect(tile(target.id).dataset.blocked).toBeUndefined();
  });

  it('FR-1212 FR-1661 at peace the sea off the coast shows the squadron mark and "Patrol off X"; other sea keeps the sea way\'s mark; the land is refused, with why', () => {
    const { away, target, name } = arrived(false);
    act(() => useGameStore.getState().selectFleet(away.id));
    const cursors = selectClickCursors(useGameStore.getState());
    const game = useGameStore.getState().game;
    const here = cursors.get(waterOf(game, target.provinceId).id)!;
    expect(here).toEqual({ type: 'fleet', mission: 'patrol', hint: `Patrol off ${name}` });
    expect(cursorArtOf(here)).toBe(NAVAL_MARK_ART.fleet);
    const home = capitalTileOf(game, N1);
    expect(cursors.get(waterOf(game, home.provinceId).id)).toMatchObject({ type: 'army', kind: 'sea' });
    expect(cursors.get(target.id)).toEqual({ type: 'blocked', reason: 'Ships can land troops or blockade here only in war: we are at peace with Valdoria.' });
  });
});

describe('FR-892 the sea way\'s cursor while a squadron is selected', () => {
  it('FR-892 FR-1661 the ship over the sea alone, "not allowed" on all land (owner 2026-12-30), an enemy\'s coast we are not off too; gone with the selection', () => {
    const { game: peace, inland } = withInlandTile(withOurSquadron());
    const game = setPair(peace, N1, N2, { war: { since: 1, aggressors: [N1] } });
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
    act(() => useGameStore.getState().selectFleet(game.fleets[0].id));
    const cursors = selectClickCursors(useGameStore.getState());
    const coast = capitalTileOf(game, N2);
    const name = game.provinces.find(p => p.id === coast.provinceId)!.name;
    // FR-1668: their capital is blockaded from anywhere; their other land waits until we lie off it
    expect(cursors.get(coast.id)).toEqual({ type: 'fleet', mission: 'blockade', hint: `Blockade ${name}'s port` });
    const field = game.map.tiles.flat().find(t => t.provinceId === coast.provinceId && !t.cityId && !t.port && !isOcean(t))!;
    expect(cursors.get(field.id)).toEqual({ type: 'blocked', reason: `First sail to the sea beside ${name}; from there the squadron can land troops or blockade.` });
    const docks = new Set([coast.id, harbourOf(game, N2).tileId, ...game.map.tiles.flat().filter(t => t.port && t.ownerNationId === N2).map(t => t.id)]);
    expect(cursors.get(inland)).toEqual({ type: 'blocked', reason: SHIPS_AT_SEA_TEXT });
    expect(cursorArtOf(cursors.get(openSea(game)[0].id)!)).toBe(MOVE_KIND_ART.sea);
    for (const t of game.map.tiles.flat()) expect(cursors.get(t.id)?.type, t.id).toBe(docks.has(t.id) ? 'fleet' : isOcean(t) ? 'army' : 'blocked');
    expect(cursors.size).toBe(game.map.tiles.flat().length);
    act(() => useGameStore.getState().selectFleet(null));
    expect(selectClickCursors(useGameStore.getState()).get(coast.id)).toBeUndefined();
  });
});

// Owner 2026-12-27: "ship should be deployed by clicking on any cell in the sea not only the one closest to the shore".
describe('FR-1610 FR-1611 a click on any cell of the sea sends the squadron there', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('FR-1610 a click on open sea orders "move" to the coast its tooltip names, and the map line says it', () => {
    const { game } = useGameStore.getState();
    const water = openSea(game)[0];
    const coast = coastAt(game, water.id)!;
    const name = game.provinces.find(p => p.id === coast)!.name;
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    expect(tile(water.id).dataset.blocked).toBeUndefined();
    expect(tile(water.id).title).toBe(`Sail to ${name}`);
    act(() => fireEvent.click(tile(water.id)));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ mission: 'move', provinceId: coast });
    expect(useGameStore.getState().fleetSelection).toBeNull();
    expect(text(screen.getByTestId('map-status'))).toBe(`Testland squadron sails to ${name} and holds there at End Turn.`);
  });

  it('FR-1610 from the home berth no cell of the sea is refused', () => {
    const { game } = useGameStore.getState();
    act(() => useGameStore.getState().selectFleet(game.fleets[0].id));
    const cursors = selectClickCursors(useGameStore.getState());
    const sea = game.map.tiles.flat().filter(isOcean);
    expect(openSea(game).length).toBeGreaterThan(50);
    expect(sea.filter(t => cursors.get(t.id)?.type !== 'army').map(t => t.id)).toEqual([]);
  });

  it.each([['continent', { world: 'continent' }], ["original's", { world: 'random', randomMapSize: 'original', landEdition: 7 }]] as const)('FR-1610 on the %s world every cell of the sea reaches a coast, and the squadron ends in the clicked cell\'s sea region where that region has a coast to lie off', (_name, options) => {
    const game = newGame({ seed: 1, ...options });
    const coasts = coastsByTile(game);
    const { regionOf } = seaRegionsOf(game.map);
    const berths = (provinceId: string) => approachesOf(game, provinceId).map(a => approachRegion(game, a));
    const sea = game.map.tiles.flat().filter(isOcean);
    expect(sea.filter(t => !coasts.has(t.id))).toEqual([]);
    // Regions some shore cell of theirs is a berth for: all their open water goes to a berth in the same region
    const reachable = new Set(sea.filter(t => !openSea(game).includes(t) && berths(coasts.get(t.id)!).includes(regionOf.get(t.id))).map(t => regionOf.get(t.id)));
    expect(reachable.size).toBeGreaterThan(4);
    const wrong = openSea(game).filter(t => reachable.has(regionOf.get(t.id)) && !berths(coasts.get(t.id)!).includes(regionOf.get(t.id)));
    expect(wrong.map(t => t.id)).toEqual([]);
  });
});
