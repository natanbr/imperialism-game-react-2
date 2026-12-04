// @vitest-environment jsdom
// FR-777 (roadmap A1, bug B-A01): undoing a move puts the civilian last in its tile's list (the engine keeps that order so
// old saves replay, FR-632). The tray shows the player's civilians by type and then id, so an undone move leaves the tray
// as it was.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { TileWorkers } from '@/components/Tile/TileWorkers';
import { newGame } from '@/engine/newGame';
import { universityCapital } from '@/engine/orders/civilianOrders';
import { applyOrder } from '@/engine/orders/apply';
import type { GameState } from '@/types/GameState';
import { WorkerStatus, WorkerType, type Worker } from '@/types/Workers';

const N1 = 'nation-1';
const tray = (workers: Worker[]) => {
  const view = render(
    <TileWorkers workers={workers} playerId={N1} otherNationName={undefined} selectedWorkerId={undefined} trayOpen
      trayPlacement={{ align: 'center', above: false }} selectedElsewhere={undefined} onWorkerSelect={() => {}} onOpenTray={() => {}} />
  );
  const names = within(screen.getByTestId('worker-tray')).getAllByTestId('worker-caption').map((c) => c.textContent);
  view.unmount();
  return names;
};
const w = (id: string, type: WorkerType): Worker => ({ id, type, nationId: N1, efficiency: 100, status: WorkerStatus.Available, justMoved: false });

describe('FR-777 the tray keeps its order whatever order the tile holds', () => {
  it('lists by type, then by id with numbers in order', () => {
    const shuffled = [w('worker-a-10', WorkerType.Farmer), w('worker-a-2', WorkerType.Farmer), w('worker-a-3', WorkerType.Engineer), w('worker-a-1', WorkerType.Prospector)];
    const reversed = [...shuffled].reverse();
    expect(tray(shuffled)).toEqual(tray(reversed));
    expect(tray(shuffled).map((n) => n?.toLowerCase())).toEqual(['prospector', 'farmer', 'farmer', 'engineer']);
  });

  it('a move undone in the game leaves the capital tray as it was, though the tile list changed', () => {
    const start = newGame({ seed: 1, world: 'continent' });
    const capital = universityCapital(start, start.nations.find((n) => n.id === N1)!)!;
    const onCapital = (s: GameState) => s.map.tiles.flat().find((t) => t.id === capital.id)!.workers;
    const first = onCapital(start).find((x) => x.nationId === N1)!;
    const to = start.map.tiles.flat().find((t) => t.id === '9-3')!.id;
    const moved = applyOrder(start, { kind: 'moveWorker', nationId: N1, workerId: first.id, toTileId: to });
    expect(onCapital(moved).some((x) => x.id === first.id)).toBe(false);
    const undone = applyOrder(moved, { kind: 'cancelWorkerAction', nationId: N1, workerId: first.id, tileId: to });
    expect(onCapital(undone).map((x) => x.id)).not.toEqual(onCapital(start).map((x) => x.id));
    expect(onCapital(undone).at(-1)!.id).toBe(first.id);
    expect(tray(onCapital(undone))).toEqual(tray(onCapital(start)));
  });
});
