// @vitest-environment jsdom
// FR-784: a squadron at sea between coasts is drawn in the sea region its voyage has reached, with a dashed frame, and
// names where it is bound and when it arrives. FR-785: the Task Force Report says where it is at sea and its arrival, and
// before an order the Fleet panel says how many turns the voyage to the chosen coast takes.
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { capitalProvinceOf } from '@/engine/army/armies';
import { seaRegionsOf } from '@/engine/map/seaRegions';
import { homeApproach } from '@/engine/navy/fleets';
import { voyageRoute } from '@/engine/navy/voyages';
import { approachTiles } from '@/engine/navy/approaches';
import { tryApplyOrder } from '@/engine/orders/apply';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { newGame } from '@/engine/newGame';
import { HUD } from '@/components/HUD';
import { MapView } from '@/components/MapView';
import { squadronMarks, squadronSea } from '@/components/navy/squadronView';
import { transportText } from '@/components/army/moveChoice';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ship = (type: 'frigate' | 'shipOfTheLine', n: number): Ship => {
  const { type: shipType, firepower, range, armour, hull, battleMove, speed } = WARSHIPS[type];
  return { id: `${N1}-${type}-${n}`, type: shipType, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};

/** Our Ship-of-the-Line in port on the continent. */
function inPort(): GameState {
  const game = newGame({ seed: 1, world: 'continent', landEdition: 2 });
  const us = game.nations.find(n => n.id === N1)!;
  const fleet = newHomeSquadron(us, [ship('shipOfTheLine', 1)]);
  return { ...game, fleets: [fleet], nations: game.nations.map(n => n.id === N1 ? { ...n, fleets: [fleet.id] } : n) };
}

/** The same squadron one End Turn into its two-turn voyage to the rival capital. */
function atSea(): GameState {
  const game = inPort();
  const fleetId = game.fleets[0].id;
  return resolveTurn(game, { [N1]: [{ kind: 'setFleetMission', nationId: N1, fleetId, mission: 'move', provinceId: capitalProvinceOf(game, N2)!.id }] }).state;
}

describe('FR-784 a squadron at sea on the map', () => {
  it('is drawn on water of the region its voyage reached, named "at sea, bound for …, arrives in 1 turn"', () => {
    const game = atSea();
    const fleet = game.fleets[0];
    expect(fleet.voyage).toBeDefined();
    // As another nation sees it (FR-1624 draws ours where it goes)
    const [mark] = squadronMarks(game, N2);
    expect(mark.place).toBe('underway');
    const region = seaRegionsOf(game.map).regions.find(r => r.id === fleet.voyage!.route[fleet.voyage!.reached])!;
    expect(region.tileIds).toContain(mark.tileId);
    expect(mark.tileId).not.toBe(region.labelTileId);
    const target = capitalProvinceOf(game, N2)!.name;
    expect(mark.label).toBe(`Testland squadron, 1 Ship-of-the-Line: at sea, bound for ${target}, in the ${region.name}, arrives in 1 turn`);
    expect(squadronSea(game, fleet)).toBe(region.name);
  });

  it('the map draws it with the underway place', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: atSea(), activeNationId: N1 });
    render(<MapView />);
    const mark = within(screen.getByTestId('squadrons')).getByTestId('squadron');
    expect(mark.getAttribute('data-place')).toBe('underway');
    expect(mark.getAttribute('data-on-the-way')).toBe('true');
    expect(within(mark).getByTestId('squadron-navigation')).toBeTruthy();
    expect(mark.getAttribute('aria-label')).toMatch(/: on the way to .*, arrives in 1 turn \(now in the .*\)\. Select it to sail$/);
  });

  // FR-1624 (owner 2026-12-27: "after sending the ship to sail to another sea I expect to see the ship appears there with
  // some 'navigation' icon ... leaving the ship in the original location is confusing")
  it('FR-1624 the turn it is sent, and each turn at sea, ours stands off the coast it goes to; cancelled, it is back', () => {
    const start = inPort();
    const target = capitalProvinceOf(start, N2)!;
    const home = squadronMarks(start, N1)[0];
    expect(home).toMatchObject({ place: 'berth', onTheWay: false });
    const goal = approachTiles(start, homeApproach(start, N2)!)[0].id;
    const move = { kind: 'setFleetMission', nationId: N1, fleetId: start.fleets[0].id, mission: 'move', provinceId: target.id } as const;
    const sent = tryApplyOrder(start, move).state;
    const [mark] = squadronMarks(sent, N1);
    expect(mark).toMatchObject({ place: 'underway', onTheWay: true, tileId: goal });
    expect(mark.label).toContain(`on the way to ${target.name}`);
    expect(mark.label).toContain(`arrives in 2 turns (now in the ${squadronSea(start, start.fleets[0])})`);
    // The others still see it where it is, and so do our own reports
    expect(squadronMarks(sent, N2)[0]).toMatchObject({ place: 'berth', onTheWay: false, tileId: home.tileId });
    expect(squadronSea(sent, sent.fleets[0])).toBe(squadronSea(start, start.fleets[0]));
    expect(squadronMarks(atSea(), N1)[0]).toMatchObject({ onTheWay: true, tileId: goal });
    const back = tryApplyOrder(sent, { ...move, mission: 'cancel', provinceId: undefined }).state;
    expect(squadronMarks(back, N1)[0]).toEqual(home);
    // There at last: an ordinary squadron, on the tile it was shown on
    const there = resolveTurn(atSea(), {}).state;
    expect(squadronMarks(there, N1)[0]).toMatchObject({ place: 'move', onTheWay: false, tileId: goal });
  });

  it('FR-1624 a Return shows it at the home berth; a mission off its own coast leaves it there', () => {
    const start = inPort();
    const off = { provinceId: capitalProvinceOf(start, N2)!.id, seaId: homeApproach(start, N2)!.seaId };
    const away: GameState = { ...start, fleets: [{ ...start.fleets[0], approach: off, location: off.seaId, mission: 'move' }] };
    const order = (mission: 'return' | 'patrol', provinceId?: string) => tryApplyOrder(away, { kind: 'setFleetMission', nationId: N1, fleetId: away.fleets[0].id, mission, provinceId }).state;
    expect(squadronMarks(order('return'), N1)[0]).toMatchObject({ onTheWay: true, tileId: squadronMarks(start, N1)[0].tileId });
    expect(squadronMarks(order('patrol', off.provinceId), N1)[0]).toMatchObject({ onTheWay: false, tileId: squadronMarks(away, N1)[0].tileId });
  });
});

/** FR-1062, FR-1307: our squadron selected shows its orders in the right pane; Details opens its Fleet operations. */
function openFleetOperations() {
  render(<HUD />);
  act(() => useGameStore.getState().selectFleet(useGameStore.getState().game.fleets[0].id));
  fireEvent.click(screen.getByTestId('fleet-details'));
  return screen.getByRole('region', { name: 'Fleet operations' });
}

describe('FR-785 FR-1062 the Fleet operations on the map and Task Force Report', () => {
  it('before sailing: the voyage to the chosen coast takes 2 turns at 2 sea zones a turn', () => {
    const game = inPort();
    const target = capitalProvinceOf(game, N2)!;
    const route = voyageRoute(game, game.fleets[0], { provinceId: target.id, seaId: homeApproach(game, N2)!.seaId })!;
    expect(route).toHaveLength(4);
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
    const dialog = openFleetOperations();
    act(() => fireEvent.change(within(dialog).getByLabelText('Destination coast'), { target: { value: target.id } }));
    expect(within(dialog).getByTestId('voyage-estimate').textContent).toBe(`The voyage to ${target.name} takes 2 turns at 2 sea zones a turn.`);
    act(() => fireEvent.click(within(dialog).getByRole('button', { name: 'Sail' })));
    expect(within(dialog).getByText(`Sail to ${target.name} at End Turn. It arrives in 2 turns.`)).toBeTruthy();
  });

  it('at sea: where it is, where it is bound, the mission on arrival; Return is offered, Sail to the same coast is not', () => {
    const game = atSea();
    const target = capitalProvinceOf(game, N2)!;
    const sea = squadronSea(game, game.fleets[0]);
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
    const dialog = openFleetOperations();
    const report = within(dialog).getByRole('region', { name: 'Task Force Report' });
    expect(report.textContent).toContain(`Force currently at sea in the ${sea}, bound for ${target.name}; arrives in 1 turn.`);
    expect(report.textContent).toContain(`Sailing to ${target.name}; Hold on arrival.`);
    expect(within(dialog).getByText(new RegExp(`^At sea, bound for ${target.name}, arrives in 1 turn`))).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Return to berth' })).toBeTruthy();
    // The destination list starts on the coast it is bound for
    expect((within(dialog).getByLabelText('Destination coast') as HTMLSelectElement).value).toBe(target.id);
    expect(transportText(game, N1)).toMatch(new RegExp(`Sea: the squadron is at sea, bound for ${target.name}, arriving in 1 turn\\.$`));
    expect(within(dialog).getByRole('button', { name: 'Sail' }).hasAttribute('disabled')).toBe(true);
    expect(within(dialog).getByText('The squadron is already bound for this coast.')).toBeTruthy();
  });

  it('a Return from a far coast says it arrives in 2 turns', () => {
    const game = inPort();
    const target = capitalProvinceOf(game, N2)!;
    const fleet = { ...game.fleets[0], approach: { provinceId: target.id, seaId: homeApproach(game, N2)!.seaId }, location: homeApproach(game, N2)!.seaId };
    useGameStore.setState({ ...useGameStore.getInitialState(), game: { ...game, fleets: [fleet] }, activeNationId: N1 });
    const dialog = openFleetOperations();
    act(() => fireEvent.click(within(dialog).getByRole('button', { name: 'Return to berth' })));
    expect(within(dialog).getByText('Return to berth at End Turn. It arrives in 2 turns.')).toBeTruthy();
  });
});
