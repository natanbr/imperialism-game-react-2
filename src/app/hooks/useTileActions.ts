import { useMemo } from 'react';
import { Tile } from '@/types/Tile';
import { Worker, WorkerStatus, WorkerType } from '@/types/Workers';
import { isLand } from '@/engine/orders/queries';
import { GameMap } from '@/types/Map';
import { PossibleAction } from '@/types/actions';
import { getProspectorActions } from '@/workers/ProspectorWorker';
import { getEngineerActions } from '@/workers/EngineerWorker';
import { getFarmerActions } from '@/workers/FarmerWorker';
import { getForesterActions } from '@/workers/ForesterWorker';
import { getMinerActions } from '@/workers/MinerWorker';
import { getRancherActions } from '@/workers/RancherWorker';
import { getDrillerActions } from '@/workers/DrillerWorker';

/**
 * Determine what action a worker can perform on a tile (also read by the click cursors, tileClickOrders.clickCursors)
 */
export function getPossibleAction(
  tile: Tile,
  selectedWorker: Worker | null,
  map: GameMap,
  /** FR-1133: whether the tile's province fort can still rise, for the engineer's Construction Options. */
  fortCanRise?: boolean
): PossibleAction {
  if (!selectedWorker || selectedWorker.pendingDisband) return null;

  switch (selectedWorker.type) {
    case WorkerType.Prospector:
      return getProspectorActions(tile, map, selectedWorker);
    case WorkerType.Engineer:
      return getEngineerActions(tile, map, selectedWorker, fortCanRise);
    case WorkerType.Farmer:
      return getFarmerActions(tile, map, selectedWorker);
    case WorkerType.Rancher:
      return getRancherActions(tile, map, selectedWorker);
    case WorkerType.Forester:
      return getForesterActions(tile, map, selectedWorker);
    case WorkerType.Miner:
      return getMinerActions(tile, map, selectedWorker);
    case WorkerType.Driller:
      return getDrillerActions(tile, map, selectedWorker);
    // FR-639: land no Great Power owns, a Minor Nation's; validation decides whether it is for sale (FR-631)
    case WorkerType.Developer:
      return selectedWorker.status === WorkerStatus.Available && isLand(tile) && tile.ownerNationId === undefined ? { type: 'buy-land' } : null;
    default:
      return null;
  }
}

/**
 * Hook to determine what action a selected worker can perform on a tile
 *
 * @param tile - The tile to check actions for
 * @param selectedWorker - The currently selected worker
 * @param map - The game map
 * @param fortCanRise - FR-1133: whether the tile's province fort can still rise
 * @returns The possible action the worker can perform, or null
 */
export function useTileActions(
  tile: Tile,
  selectedWorker: Worker | null,
  map: GameMap,
  fortCanRise?: boolean
): PossibleAction {
  return useMemo(() => {
    if (!selectedWorker) return null;

    // Use the up-to-date worker object from the current tile for action checks
    const tileWorker = tile.workers.find(w => w.id === selectedWorker.id);
    const workerForAction = tileWorker || selectedWorker;

    return getPossibleAction(tile, workerForAction, map, fortCanRise);
  }, [tile, selectedWorker, map, fortCanRise]);
}
