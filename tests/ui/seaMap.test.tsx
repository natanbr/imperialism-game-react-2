// @vitest-environment jsdom
// Owner play-test 2026-12-02: "I don't see any ships after building them", "I don't see sea regions".
// FR-696: each sea region's name is written on its water, inside the map, with a faint line where two regions meet.
// FR-697: every squadron with ships is drawn on the water where the engine has it (in port by the capital, off the coast it
// holds), with its strongest ship's picture, its number of ships, its owner's colour and a blockade or landing mark;
// two squadrons off one coast take two tiles. FR-890 (replaces FR-698's Shipyard): our own squadron is a toggle that selects it on the map.
// FR-699: the Task Force Report and Tile Info name the sea region.
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { newGame } from '@/engine/newGame';
import { approachesOf } from '@/engine/navy/approaches';
import { seaRegionAt, seaRegionsOf } from '@/engine/map/seaRegions';
import { isOcean } from '@/engine/map/mapHelpers';
import { CapitalModal } from '@/components/CapitalModal';
import { MapView } from '@/components/MapView';
import { HUD } from '@/components/HUD';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { NAVAL_MARK_ART, shipArt } from '@/components/art/inkArt';
import { seaLabels, seaRegionBorderPath, squadronMarks, squadronSea } from '@/components/navy/squadronView';
import { nationMark } from '@/components/nationMark';
import { useGameStore } from '@/store/rootStore';
import { TILE_PX } from '@/styles/theme';
import type { GameState } from '@/types/GameState';
import type { Fleet, Ship } from '@/types/Navy';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const ship = (owner: string, type: 'frigate' | 'shipOfTheLine', n: number): Ship => {
  const { type: shipType, firepower, range, armour, hull, battleMove, speed } = WARSHIPS[type];
  return { id: `${owner}-0-${type}-${n}`, type: shipType, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};

const base = () => newGame({ seed: 1, world: 'continent', landEdition: 2 });
const N1 = 'nation-1';
const N2 = 'nation-2';
const capitalProvince = (game: GameState, nationId: string) => {
  const nation = game.nations.find(n => n.id === nationId)!;
  const seat = game.map.tiles.flat().find(t => t.cityId === nation.cities[0])!;
  return game.provinces.find(p => p.id === seat.provinceId)!;
};

/** Our two Frigates in port; the rival's Ship-of-the-Line and Frigate blockading our capital's coast. */
function withSquadrons(game = base(), mission?: Fleet['mission'], siteSinceTurn?: number): GameState {
  const [us, rival] = game.nations;
  const approach = approachesOf(game, capitalProvince(game, N1).id)[0];
  const theirs: Fleet = { ...newHomeSquadron(rival, [ship(N2, 'frigate', 1), ship(N2, 'shipOfTheLine', 1)]), location: approach.seaId, approach,
    ...(mission && { mission }), ...(siteSinceTurn !== undefined && { siteSinceTurn }) };
  return { ...game, fleets: [newHomeSquadron(us, [ship(N1, 'frigate', 1), ship(N1, 'frigate', 2)]), theirs, { ...newHomeSquadron(rival, [ship(N2, 'frigate', 9)]), id: 'fleet-empty', ships: [] }] };
}

describe('FR-696 sea region names and lines', () => {
  it('names each region once, on its label tile, kept inside the map', () => {
    const game = base();
    const labels = seaLabels(game.map);
    const width = game.map.config.cols * TILE_PX + TILE_PX / 2;
    expect(labels.map(l => l.name).sort()).toEqual(seaRegionsOf(game.map).regions.map(r => r.name).sort());
    for (const l of labels) {
      expect(l.x - (l.name.length * 7) / 2).toBeGreaterThanOrEqual(0);
      expect(l.x + (l.name.length * 7) / 2).toBeLessThanOrEqual(width);
    }
  });

  it('draws a line on each side where two regions meet and none elsewhere', () => {
    const d = seaRegionBorderPath(base().map);
    expect(d.match(/M/g)?.length ?? 0).toBeGreaterThan(10);
    // No side twice
    const sides = d.split('M').filter(Boolean);
    expect(new Set(sides).size).toBe(sides.length);
  });

  it('the map draws the names, under the borders, and no squadron when there is none', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: base(), activeNationId: N1 });
    render(<MapView />);
    expect(screen.getAllByTestId('sea-name').map(e => e.textContent)).toContain('Northern Sea');
    expect(screen.getByTestId('sea-line')).toBeTruthy();
    expect(screen.queryByTestId('squadrons')).toBeNull();
  });
});

describe('FR-697 squadrons on the map', () => {
  it('draws every squadron with ships on the water, ours in port by the capital, theirs off our coast', () => {
    const game = withSquadrons();
    const marks = squadronMarks(game, N1);
    expect(marks).toHaveLength(2);
    const [ours, theirs] = marks;
    const byId = new Map(game.map.tiles.flat().map(t => [t.id, t]));
    for (const m of marks) expect(isOcean(byId.get(m.tileId)!)).toBe(true);
    expect(ours).toMatchObject({ own: true, ships: 2, place: 'berth', art: shipArt('frigate'), colour: nationMark(game, N1).colour });
    expect(ours.placeArt).toBeUndefined();
    expect(theirs).toMatchObject({ own: false, ships: 2, place: 'blockade', art: shipArt('shipOfTheLine'), placeArt: NAVAL_MARK_ART.blockade,
      colour: nationMark(game, N2).colour });
    // Both off our capital's coast: two tiles, so neither covers the other
    expect(ours.tileId).not.toBe(theirs.tileId);
    const sea = seaRegionAt(game.map, ours.tileId)!.name;
    expect(ours.label).toBe(`Testland squadron, 2 Frigates: in port at ${capitalProvince(game, N1).name}, ${sea}`);
    expect(theirs.label).toMatch(/^Valdoria squadron, 1 Frigate, 1 Ship-of-the-Line: blockade of /);
  });

  it('shows a landing site and a patrol by their missions', () => {
    expect(squadronMarks(withSquadrons(base(), undefined, 1), N1)[1]).toMatchObject({ place: 'landing', placeArt: NAVAL_MARK_ART.landing });
    const patrol = squadronMarks(withSquadrons(base(), 'patrol'), N1)[1];
    expect(patrol.place).toBe('patrol');
    expect(patrol.placeArt).toBeUndefined();
  });

  it('is the same for each viewer but whose is a button', () => {
    const game = withSquadrons();
    const a = squadronMarks(game, N1);
    const b = squadronMarks(game, N2);
    expect(b.map(m => ({ ...m, own: !m.own }))).toEqual(a);
  });

  it('FR-890 (replaces FR-698\'s Shipyard): the map draws ours as a toggle that selects it, theirs as a named picture', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: withSquadrons(), activeNationId: N1 });
    render(<><MapView /><HUD /><CapitalModal /></>);
    const squadrons = within(screen.getByTestId('squadrons'));
    expect(squadrons.getAllByTestId('squadron')).toHaveLength(2);
    // FR-1622: each ship under its owner's flag; FR-1623: a count only for more than one ship
    expect(squadrons.getAllByTestId('squadron-flag').map((f) => f.style.color)).toEqual(squadronMarks(useGameStore.getState().game, N1).map((m) => m.colour));
    expect(squadrons.getAllByTestId('squadron-count').map((c) => c.textContent)).toEqual(['2', '2']);
    const theirs = squadrons.getByRole('img', { name: /^Valdoria squadron/ });
    expect(within(theirs).getByTestId('squadron-mission')).toBeTruthy();
    const ours = squadrons.getByRole('button', { name: /^Testland squadron, 2 Frigates: in port at .*\. Select it to sail$/ });
    expect(ours.textContent).toBe('2');
    act(() => fireEvent.click(ours));
    // FR-890: selected on the map; no Capital opens
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ours.getAttribute('aria-pressed')).toBe('true');
    // FR-699, FR-1062: the Task Force Report in the squadron's Fleet operations (no longer the Shipyard's) names the sea;
    // FR-1307: they open from the right pane's Details action
    fireEvent.click(screen.getByTestId('fleet-details'));
    const panel = screen.getByRole('region', { name: 'Fleet operations' });
    const sea = squadronSea(useGameStore.getState().game, useGameStore.getState().game.fleets[0])!;
    expect(within(panel).getByRole('region', { name: 'Task Force Report' }).textContent).toContain(`Force currently located at the home berth, in the ${sea}.`);
    // The Capital button still opens on Industry
    fireEvent.click(screen.getByRole('button', { name: 'Close Fleet operations' }));
    act(() => useGameStore.getState().closeCapital());
    act(() => useGameStore.getState().openCapital());
    expect(within(screen.getByRole('dialog', { name: /^Capital/ })).getByRole('button', { name: 'Industry' }).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('FR-699 the sea region in words', () => {
  it('Tile Info names the region of a water tile and none on land', () => {
    const game = base();
    const at = (id: string) => game.map.tiles.flat().find(t => t.id === id)!;
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
    const { unmount } = render(<TileInfoPanel selectedTile={at('0-0')} />);
    expect(screen.getByTestId('tile-terrain').textContent).toMatch(/, Northwest Gulf$/);
    unmount();
    render(<TileInfoPanel selectedTile={at('2-9')} />);
    expect(screen.getByTestId('tile-terrain').textContent).not.toMatch(/Sea|Ocean|Gulf/);
  });

  it('a squadron off a coast is in that coast\'s water\'s region', () => {
    const game = withSquadrons();
    const theirs = game.fleets[1];
    expect(squadronSea(game, theirs)).toBe(seaRegionAt(game.map, squadronMarks(game, N1)[1].tileId)!.name);
  });
});
