// @vitest-environment jsdom
// FR-1302 (roadmap L2): with a civilian selected, the Orders tab shows its orders, then the tile it stands on folded in
// "About this tile"; another tile clicked for viewing with the civilian kept (FR-149, FR-155) shows open, so its Tile Info
// is in sight. The two-nation game, seed 1: every N1 civilian on 1-1.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { HudOrders, hudSelection } from '@/components/HUD/orders/HudOrders';
import { useGameStore } from '@/store/rootStore';
import { WorkerType } from '@/types/Workers';
import { game, N1, workerId } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();
afterEach(cleanup);

const show = (selectedTileId: string) => {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1, selectedTileId, selectedWorkerId: workerId(N1, WorkerType.Farmer) });
  return render(<HudOrders />);
};

describe('FR-1302 the civilian and its tile in the Orders tab', () => {
  it('FR-1302 on its own tile: the orders, then "About this tile" folded with that tile\'s Tile Info', () => {
    show('1-1');
    expect(screen.getByTestId('civilian-orders')).toBeTruthy();
    const folded = screen.getByTestId('civilian-tile') as HTMLDetailsElement;
    expect(folded.open).toBe(false);
    expect(within(folded).getByTestId('tile-info')).toBeTruthy();
  });

  it('FR-1302 FR-155 another tile selected for viewing: its Tile Info shows open under the orders, no folded block', () => {
    show('0-0');
    expect(screen.getByTestId('civilian-orders')).toBeTruthy();
    expect(screen.queryByTestId('civilian-tile')).toBeNull();
    const info = screen.getByTestId('tile-info');
    expect(info.closest('details')).toBeNull();
    // 0-0 is an empty grain farm; the civilians' tile 1-1 holds them all
    expect(info.textContent).toContain('Resource: Grain');
    expect(info.textContent).toContain('Workers on Tile:None');
  });

  it('FR-1309 FR-1302 the selection picks civilian before fleet, army and tile', () => {
    expect(hudSelection({ selectedWorkerId: 'w', fleetSelection: 'f', hudArmyProvinceId: 'p', armySelection: null, selectedTileId: 't' })).toEqual({ kind: 'civilian', workerId: 'w' });
    expect(hudSelection({ selectedWorkerId: undefined, fleetSelection: 'f', hudArmyProvinceId: 'p', armySelection: null, selectedTileId: 't' })).toEqual({ kind: 'fleet', fleetId: 'f' });
    expect(hudSelection({ selectedWorkerId: undefined, fleetSelection: null, hudArmyProvinceId: 'p', armySelection: null, selectedTileId: 't' })).toEqual({ kind: 'army', provinceId: 'p' });
    expect(hudSelection({ selectedWorkerId: undefined, fleetSelection: null, hudArmyProvinceId: null, armySelection: null, selectedTileId: 't' })).toEqual({ kind: 'tile', tileId: 't' });
  });
});
