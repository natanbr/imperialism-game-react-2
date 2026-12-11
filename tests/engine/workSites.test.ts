// FR-1213 (J12, OC-41, FR-1114): the tiles a civilian can work in our land, by resource or terrain, each a tile whose
// move-and-start order the engine would take (money aside). The two-nation game, seed 1: every N1 civilian on 1-1.
import { describe, expect, it } from 'vitest';
import { validateOrder } from '@/engine';
import { nextWorkSite, workSites } from '@/engine/orders/workSites';
import { WorkerType } from '@/types/Workers';
import { game, N1, N2, setTile, setTreasury, workerId } from './fixtures';

const farmer = workerId(N1, WorkerType.Farmer);

describe('FR-1213 a civilian counts the tiles it can work', () => {
  it('the Farmer lists grain 3, cotton 1, fruit 2 in map order; the Prospector its terrains to search', () => {
    const s = game();
    expect(workSites(s, N1, farmer)).toEqual([
      { key: 'grain', by: 'resource', tileIds: ['0-0', '2-1', '1-4'] },
      { key: 'cotton', by: 'resource', tileIds: ['3-0'] },
      { key: 'fruit', by: 'resource', tileIds: ['3-1', '1-2'] },
    ]);
    expect(workSites(s, N1, workerId(N1, WorkerType.Prospector))).toEqual([
      { key: 'mountains', by: 'terrain', tileIds: ['0-1', '2-3'] },
      { key: 'barrenHills', by: 'terrain', tileIds: ['0-2', '2-4'] },
    ]);
  });

  it('every listed tile is one the engine would accept the move-and-start order on', () => {
    const s = game();
    for (const group of workSites(s, N1, farmer)) for (const tileId of group.tileIds) {
      expect(validateOrder(s, { kind: 'moveAndStartDevelopment', nationId: N1, workerId: farmer, toTileId: tileId }).ok).toBe(true);
    }
  });

  it('a tile at level 3 or with a job drops out; no money keeps it (the job offer says why)', () => {
    let s = setTile(game(), '2-1', { resource: { type: 'grain' as never, level: 3 } });
    s = setTile(s, '1-4', { prospected: true, developmentJob: { workerId: 'x', workerType: WorkerType.Farmer, targetLevel: 1, startedOnTurn: 1, durationTurns: 1 } as never });
    expect(workSites(s, N1, farmer)[0]).toEqual({ key: 'grain', by: 'resource', tileIds: ['0-0'] });
    expect(workSites(setTreasury(game(), N1, 0), N1, farmer)).toEqual(workSites(game(), N1, farmer));
  });

  it('the Engineer, another nation\'s civilian and an unknown id list nothing', () => {
    const s = game();
    expect(workSites(s, N1, workerId(N1, WorkerType.Engineer))).toEqual([]);
    expect(workSites(s, N2, farmer)).toEqual([]);
    expect(workSites(s, N1, 'nobody')).toEqual([]);
  });

  it('nextWorkSite cycles and wraps', () => {
    const ids = ['a', 'b', 'c'];
    expect([nextWorkSite(ids, undefined), nextWorkSite(ids, 'a'), nextWorkSite(ids, 'b'), nextWorkSite(ids, 'c'), nextWorkSite(ids, 'z')]).toEqual(['a', 'b', 'c', 'a', 'a']);
    expect(nextWorkSite([], 'a')).toBeUndefined();
  });
});
