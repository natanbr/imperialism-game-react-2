// FR-652 under FR-497 (Codex task 72): an edited save whose farm job is due this turn, the setting of the edited-save known cost
// (mealReservationKnownCost.test.ts) and of the helper test that shows it (mealSettle.test.ts). Not a test file.
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { WorkerType } from '@/types/Workers';
import { emptyWarehouse, game, N1, N2, put, setTile } from './fixtures';
import { withComputer, withWorkers } from './mealSettle';

/** Who holds the due job on 2-1: nobody (no job), a rival's farmer elsewhere (an edited save), or Testland's own farmer on the tile. */
export type JobHolder = 'none' | 'rival' | 'own';

const farmerOf = (state: GameState, nationId: string): string =>
  state.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === nationId && w.type === WorkerType.Farmer)!.id;

/**
 * Codex task 72: the two-nation game on turn 3, Testland the computer with eight untrained workers, eight cars, no cash and
 * an empty warehouse. Every river and resource is cleared, then a level-2 Grain stands on 2-1 and a level-3 Grain on 1-2
 * (Grain 3 and 4 a turn). On 2-1 a level-3 improvement (started on turn 1, three turns) falls due in this turn's development
 * phase, and its finishing adds one Grain (3 -> 4): the settlement produces eight Grain, seven without the job.
 * The job names the farmer of `holder`; Testland's own is put on the tile, as a job of Testland's own holds it there.
 */
export function dueJobSave(holder: JobHolder): GameState {
  let state: GameState = { ...game(), turn: 3 };
  for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined, hasRiver: false });
  state = setTile(setTile(state, '2-1', { resource: { type: ResourceType.Grain, level: 2 } }), '1-2', { resource: { type: ResourceType.Grain, level: 3 } });
  if (holder !== 'none') {
    const workerId = farmerOf(state, holder === 'own' ? N1 : N2);
    state = setTile(state, '2-1', { developmentJob: { workerId, workerType: WorkerType.Farmer, targetLevel: 3 as const, startedOnTurn: 1, durationTurns: 3 } });
    if (holder === 'own') state = put(state, workerId, '2-1');
  }
  return withWorkers(withComputer(emptyWarehouse(state, N1, {}), 8), 8);
}
