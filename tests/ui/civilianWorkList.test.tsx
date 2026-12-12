// @vitest-environment jsdom
// FR-1114 (owner 2026-12-11), FR-1214 (J12, OC-41): with a civilian selected, Tile Info lists the resources it can work in
// our land with a count each; a click centres the map on the next such tile, cycling and wrapping. The two-nation game,
// seed 1: every N1 civilian on 1-1; the Farmer's grain is on 0-0, 2-1 and 1-4.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CivilianOrders } from '@/components/HUD/orders/CivilianOrders';
import { useGameStore } from '@/store/rootStore';
import { WorkerType } from '@/types/Workers';
import { game, N1, workerId } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();
afterEach(cleanup);

const select = (type: WorkerType) => {
  const s = game();
  useGameStore.setState({ ...useGameStore.getInitialState(), game: s, activeNationId: N1, selectedTileId: '1-1', selectedWorkerId: workerId(N1, type) });
  // FR-1302: the list is the selected civilian's HUD orders, under a count of the tiles
  return render(<CivilianOrders workerId={workerId(N1, type)} />);
};

describe('FR-1114 FR-1214 the civilian work list', () => {
  it('the Farmer lists grain 3, cotton 1, fruit 2', () => {
    select(WorkerType.Farmer);
    const list = screen.getByRole('list', { name: 'Farmer can work' });
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Grain 3', 'Cotton 1', 'Fruit 2']);
    expect(screen.getByTestId('work-site-count').textContent).toBe('6 tiles to work');
  });

  it('a click centres the map on the next grain tile, three tiles then back to the first', () => {
    select(WorkerType.Farmer);
    const grain = screen.getByRole('button', { name: 'Grain 3' });
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const moves = useGameStore.getState().cameraMoves;
      fireEvent.click(grain);
      expect(useGameStore.getState().cameraMoves).toBe(moves + 1);
      seen.push(screen.getByTestId('work-site-status').textContent!);
    }
    expect(seen).toEqual(['Grain 1 of 3: 0-0', 'Grain 2 of 3: 2-1', 'Grain 3 of 3: 1-4', 'Grain 1 of 3: 0-0']);
    // The civilian stays selected, so a click on that tile on the map sends it there
    expect(useGameStore.getState().selectedWorkerId).toBe(workerId(N1, WorkerType.Farmer));
  });

  it('the Prospector lists the terrains to search; the Engineer has no list', () => {
    select(WorkerType.Prospector);
    const list = screen.getByRole('list', { name: 'Prospector can search' });
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Mountains 2', 'Barren hills 2']);
    cleanup();
    select(WorkerType.Engineer);
    expect(screen.queryByRole('list', { name: /Engineer can/ })).toBeNull();
  });
});
