// @vitest-environment jsdom
// FR-1219, FR-1220 (J12, OC-42; the original's HUD tooltips "Give Transport Orders (no new orders yet)" and its Civilian
// Report's "Time to completion", screenshot original/13). The two-nation game, seed 1: every N1 civilian on 1-1.
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { ScreenSwitch } from '@/components/card/ScreenSwitch';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { workInProgressRows } from '@/components/HUD/hudView';
import { ordersGiven } from '@/components/city/orderStatus';
import { useGameStore } from '@/store/rootStore';
import { WorkerType } from '@/types/Workers';
import { GoodsType } from '@/types/Resource';
import { game, N1, N2, tileAt, workerId } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();
afterEach(cleanup);

const start = () => useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1 });
const titleOf = (name: string) => within(screen.getByRole('group', { name: 'Screens' })).getByRole('button', { name }).getAttribute('title');

describe('FR-1219 the screen buttons say whether orders were given this turn', () => {
  it('ordersGiven sorts this turn\'s orders of the nation into transport, trade and diplomacy', () => {
    expect(ordersGiven([], N1)).toEqual({ transport: false, trade: false, diplomacy: false });
    expect(ordersGiven([
      { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 1 },
      { kind: 'setTransportAllocations', nationId: N2, allocations: {} },
      { kind: 'setTradePolicy', nationId: N1 } as never,
    ], N1)).toEqual({ transport: false, trade: true, diplomacy: true });
  });

  it('each tooltip ends "(no new orders yet)" until an order of its kind is given', () => {
    start();
    render(<ScreenSwitch current="city" />);
    expect(titleOf('Transport orders')).toBe('Transport orders: what the railways carry to the capital (no new orders yet)');
    expect(titleOf('Board of Trade orders')).toMatch(/\(no new orders yet\)$/);
    expect(titleOf('Diplomacy orders')).toMatch(/\(no new orders yet\)$/);
    act(() => {
      useGameStore.getState().submitOrder({ kind: 'setTransportAllocations', nationId: N1, allocations: {} });
    });
    expect(titleOf('Transport orders')).toBe('Transport orders: what the railways carry to the capital (orders given this turn)');
    expect(titleOf('Board of Trade orders')).toMatch(/\(no new orders yet\)$/);
  });
});

describe('FR-1220 Tile Info gives a working civilian its time to completion', () => {
  it('the Farmer sent to develop grain on 0-0 says how many turns are left, as Work in progress does', () => {
    start();
    act(() => {
      useGameStore.getState().submitOrder({ kind: 'moveAndStartDevelopment', nationId: N1, workerId: workerId(N1, WorkerType.Farmer), toTileId: '0-0' });
    });
    const state = useGameStore.getState().game;
    const left = workInProgressRows(state, N1).find((r) => r.tileId === '0-0')!.turnsLeft;
    render(<TileInfoPanel selectedTile={tileAt(state, '0-0')} />);
    expect(screen.getByTestId('worker-completion').textContent).toBe(`Time to completion: ${left} ${left === 1 ? 'turn' : 'turns'}`);
  });
});
