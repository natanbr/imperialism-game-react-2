// M12 (NR-033), lane L2. FR-378 (ECONOMY-02, ECONOMY-03): the engineer offers a fort only where one can rise. FR-1133: a
// fort rises to level 3, so the capital (level 1, FR-203) opens Construction Options for its own engineer until level 3,
// and a click on it from a neighbouring rail tile still reaches moveOrders and orders the rail section into it (FR-137). FR-932: a click on a town
// opens Construction Options, which offers its fort beside the depot and the port; it never starts a fort by itself.
import { describe, it, expect } from 'vitest';
import { getEngineerActions } from '@/workers/EngineerWorker';
import { isFortSite, nextFortLevel } from '@/engine/orders/queries';
import { newGame } from '@/engine/newGame';
import { clickCursors, tileClickOrders } from '@/hooks/tileClickOrders';
import { TerrainType } from '@/types/Tile';
import { WorkerStatus, WorkerType } from '@/types/Workers';
import { game, locate, N1, N2, put, setTile, T, tileAt, workerId } from '../engine/fixtures';

const ENGINEER = workerId(N1, WorkerType.Engineer);
const offer = (s: ReturnType<typeof game>, tileId: string) => getEngineerActions(tileAt(s, tileId), s.map, locate(s, ENGINEER)!.worker);

describe('FR-378 the engineer offers a fort only where one can be built', () => {
  it('FR-378 FR-1133 the capital opens Construction Options while its fort can rise (level 2 next); at level 3 nothing', () => {
    const s = put(game(), ENGINEER, T.capital1);
    expect(isFortSite(s, tileAt(s, T.capital1))).toBe(true);
    expect(offer(s, T.capital1)).toEqual({ type: 'open-construct-modal' });
    const top = setTile(s, T.capital1, { fortLevel: 3 });
    expect(isFortSite(top, tileAt(top, T.capital1))).toBe(false);
    expect(offer(top, T.capital1)).toBeNull();
  });

  it('FR-378 FR-932 FR-1133 a town opens Construction Options (its fort among them), with or without a depot, until its fort is at level 3', () => {
    const s = put(game(), ENGINEER, T.town1);
    expect(offer(s, T.town1)).toEqual({ type: 'open-construct-modal' });
    expect(offer(setTile(s, T.town1, { depot: true }), T.town1)).toEqual({ type: 'open-construct-modal' });
    const fortified = setTile(s, T.town1, { fortLevel: 1 });
    expect(offer(fortified, T.town1)).toEqual({ type: 'open-construct-modal' });
    expect(offer(setTile(fortified, T.town1, { depot: true }), T.town1)).toEqual({ type: 'open-construct-modal' });
    expect(offer(setTile(s, T.town1, { depot: true, fortLevel: 3 }), T.town1)).toBeNull();
  });

  it('FR-1133 the caller passes the PROVINCE\'s fort: a capital whose province has a level-3 fort elsewhere opens nothing, though its own tile is at level 1', () => {
    const start = newGame({ seed: 1, world: 'continent' });
    const capital = start.map.tiles.flat().find(t => t.terrain === TerrainType.Capital && t.ownerNationId === N1)!;
    const engineer = capital.workers.find(w => w.type === WorkerType.Engineer)!;
    const sibling = start.provinces.find(p => p.id === capital.provinceId)!.tileIds.find(id => id !== capital.id)!;
    const s = setTile(start, sibling, { fortLevel: 3 });
    const worker = locate(s, engineer.id)!.worker;
    expect(tileAt(s, capital.id).fortLevel ?? 0).toBeLessThan(3);
    expect(nextFortLevel(s, tileAt(s, capital.id))).toBeUndefined();
    // the tile's own level alone would still open the dialog; what the callers (clickCursors, Tile) pass shuts it
    expect(getEngineerActions(tileAt(s, capital.id), s.map, worker)).toEqual({ type: 'open-construct-modal' });
    expect(getEngineerActions(tileAt(s, capital.id), s.map, worker, nextFortLevel(s, tileAt(s, capital.id)) !== undefined)).toBeNull();
    expect(clickCursors(s, N1, engineer.id).get(capital.id)).not.toEqual({ type: 'open-construct-modal' });
    // below level 3 in the province the capital still opens it
    expect(clickCursors(start, N1, engineer.id).get(capital.id)).toEqual({ type: 'open-construct-modal' });
  });

  it('FR-932 a click on a town seat of edition 5 land opens Construction Options and orders nothing (edition 4 the same)', () => {
    for (const landEdition of [4, 5] as const) {
      const start = newGame({ seed: 1, world: 'continent', landEdition });
      const engineer = start.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === N1 && w.type === WorkerType.Engineer)!;
      const s = put(start, engineer.id, '7-10'); // South-East seat: a Town on edition 5, a farm on 4
      expect(tileAt(s, '7-10').terrain).toBe(landEdition === 5 ? TerrainType.Town : TerrainType.Farm);
      const action = getEngineerActions(tileAt(s, '7-10'), s.map, locate(s, engineer.id)!.worker);
      expect(action, `edition ${landEdition}`).toEqual({ type: 'open-construct-modal' });
      expect(tileClickOrders(s, N1, engineer.id, '7-10', action)).toEqual([]);
      expect(clickCursors(s, N1, engineer.id).get('7-10')).toEqual({ type: 'open-construct-modal' });
    }
  });

  it('FR-378 other own land still offers Construction Options; another nation\'s tile and a busy engineer offer nothing', () => {
    const s = put(game(), ENGINEER, T.orchard1);
    expect(offer(s, T.orchard1)).toEqual({ type: 'open-construct-modal' });
    expect(offer(s, T.farm2)).toBeNull();
    expect(tileAt(s, T.farm2).ownerNationId).toBe(N2);
    const busy = put(game(), ENGINEER, T.orchard1, { status: WorkerStatus.Working });
    expect(offer(busy, T.orchard1)).toBeNull();
  });
});
