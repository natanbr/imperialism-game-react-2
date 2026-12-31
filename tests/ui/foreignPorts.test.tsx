// @vitest-environment jsdom
// Owner 2026-12-30: "I cant find other capital ports. in the original game I should be able to move my ship to the enemy
// port to take some of the shipments" and "current fleet (Squadrons) in the menu ... it's missing different fleets from
// different places on the map". FR-1666 (the ships picked), FR-1667 (the list by place), FR-1668 (the capitals' ports).
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { newGame } from '@/engine/newGame';
import { fleetMissionOf, homeApproach } from '@/engine/navy/fleets';
import { provinceById } from '@/engine';
import { HUD } from '@/components/HUD';
import { MapView } from '@/components/MapView';
import { harboursOf } from '@/components/navy/harbours';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ship = (n: number): Ship => ({ ...WARSHIPS.frigate, id: `ship-${n}`, experience: 0 });
function world(war: boolean): GameState {
  const base = newGame({ seed: 1, world: 'continent', landEdition: 2 });
  const game = war ? setPair(base, N1, N2, { war: { since: 1, aggressors: [N1] } }) : base;
  const away = { ...newHomeSquadron(game.nations[0], [ship(9)]), location: '0-0', approach: { provinceId: 'province-minor-2', seaId: '0-0' }, mission: 'patrol' as const };
  return { ...game, fleets: [newHomeSquadron(game.nations[0], [ship(1), ship(2), ship(3)]), away] };
}
const store = () => useGameStore.getState();
const show = (war: boolean) => {
  act(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: world(war), activeNationId: N1 }));
  render(<><MapView /><HUD /></>);
  act(() => store().selectFleet(store().game.fleets[0].id));
};
const tile = (id: string) => document.querySelector(`[data-tile-id="${id}"][data-testid^="tile"], [data-tile-id="${id}"]:not(svg):not(button)`) as HTMLElement;

describe('FR-1667 the pane lists every squadron with its place', () => {
  beforeEach(() => show(false));
  it('one row each: in port and off the coast it patrols; a row selects its squadron', () => {
    const rows = within(screen.getByTestId('fleet-chooser')).getAllByRole('button');
    const coast = provinceById(store().game, 'province-minor-2')!.name;
    expect(rows.map(r => r.getAttribute('aria-label'))).toEqual(['In port, 3 ships', `Patrol off ${coast}, 1 ship`]);
    act(() => fireEvent.click(rows[1]));
    expect(store().fleetSelection).toBe('fleet-ship-9');
  });
});

describe('FR-1666 the ships that go are picked in the pane', () => {
  it('a ship left out stays in port when the others are sent; the last one cannot be left out', () => {
    show(false);
    const ships = () => within(screen.getByTestId('ship-chooser')).getAllByRole('button');
    act(() => fireEvent.click(ships()[0]));
    act(() => fireEvent.click(ships()[1]));
    act(() => fireEvent.click(ships()[2]));
    expect(ships().map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(ships()[2].getAttribute('aria-disabled')).toBe('true');
    const harbour = harboursOf(store().game, N1)[0];
    act(() => fireEvent.click(tile(harbour.tileId)));
    const mine = store().game.fleets.filter(f => f.ownerNationId === N1).map(f => [f.ships.map(s => s.id), !!fleetMissionOf(store().game, f.id)]);
    expect(mine).toEqual([[['ship-1', 'ship-2'], false], [['ship-9'], false], [['ship-3'], true]]);
    expect(store().shipsStaying).toEqual([]);
  });
});

describe('FR-1668 the other capitals\' ports', () => {
  it('no anchor without a squadron selected; one at each other Great Power with it', () => {
    show(false);
    expect(screen.getAllByTestId('harbour')).toHaveLength(store().game.nations.length - 1);
    act(() => store().selectFleet(null));
    expect(screen.queryAllByTestId('harbour')).toEqual([]);
  });

  it('at peace the port is listed, its blockade refused with the reason', () => {
    show(false);
    const button = within(screen.getByTestId('harbour-list')).getByRole('button', { name: /^Blockade / });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.title).toMatch(/: We are at peace with Valdoria\.$/);
    act(() => fireEvent.click(button));
    expect(store().game.intents.filter(i => i.kind === 'fleet-mission')).toEqual([]);
  });

  it.each(['the list', 'the anchor on the map'])('at war %s blockades it from anywhere', (where) => {
    show(true);
    const fleetId = store().game.fleets[0].id;
    const harbour = harboursOf(store().game, N1)[0];
    expect(screen.getByTestId('harbour').hasAttribute('data-war')).toBe(true);
    act(() => fireEvent.click(where === 'the list' ? within(screen.getByTestId('harbour-list')).getByRole('button', { name: /^Blockade / }) : tile(harbour.tileId)));
    expect(fleetMissionOf(store().game, fleetId)).toMatchObject({ mission: 'blockade', provinceId: homeApproach(store().game, N2)!.provinceId });
  });
});
