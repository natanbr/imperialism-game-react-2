// M12 (NR-033), lane L2. FR-378 (ECONOMY-02, ECONOMY-03): the engineer offers a fort only where `isFortSite` holds. A
// capital holds its level-1 fort (FR-203) and only level 1 can be built, so the capital offers no fort, and a click on it
// from a neighbouring rail tile reaches moveOrders and orders the rail section into it (FR-137). FR-932: a click on a town
// opens Construction Options, which offers its fort beside the depot and the port; it never starts a fort by itself.
import { describe, it, expect } from 'vitest';
import { getEngineerActions } from '@/workers/EngineerWorker';
import { isFortSite } from '@/engine/orders/queries';
import { newGame } from '@/engine/newGame';
import { clickCursors, tileClickOrders } from '@/hooks/tileClickOrders';
import { TerrainType } from '@/types/Tile';
import { WorkerStatus, WorkerType } from '@/types/Workers';
import { game, locate, N1, N2, put, setTile, T, tileAt, workerId } from '../engine/fixtures';

const ENGINEER = workerId(N1, WorkerType.Engineer);
const offer = (s: ReturnType<typeof game>, tileId: string) => getEngineerActions(tileAt(s, tileId), s.map, locate(s, ENGINEER)!.worker);

describe('FR-378 the engineer offers a fort only where one can be built', () => {
  it('FR-378 the capital: no fort (it holds its level-1 fort), and no Construction Options there either', () => {
    const s = put(game(), ENGINEER, T.capital1);
    expect(isFortSite(tileAt(s, T.capital1))).toBe(false);
    expect(offer(s, T.capital1)).toBeNull();
  });

  it('FR-378 FR-932 a town opens Construction Options (its fort among them), with or without a depot; a fortified town with a depot offers nothing', () => {
    const s = put(game(), ENGINEER, T.town1);
    expect(offer(s, T.town1)).toEqual({ type: 'open-construct-modal' });
    expect(offer(setTile(s, T.town1, { depot: true }), T.town1)).toEqual({ type: 'open-construct-modal' });
    const fortified = setTile(s, T.town1, { fortLevel: 1 });
    expect(offer(fortified, T.town1)).toEqual({ type: 'open-construct-modal' });
    expect(offer(setTile(fortified, T.town1, { depot: true }), T.town1)).toBeNull();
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
