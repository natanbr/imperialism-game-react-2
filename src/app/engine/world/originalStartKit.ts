// J7 (FR-1235 to FR-1238; OC-09, OC-44; rules 01 §3 [L1]): the original's Easy start, as measured live on 2026-12-11, a
// start option behind the game marker `originalStartKit`. New game leaves it off while card Q-27 is open (FR-1239, T-064).
import type { GameState } from "@/types/GameState";
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";
import { WorkerStatus, WorkerType, type Worker } from "@/types/Workers";
import { warehouseWith } from "./startWorld";

/** The original's Easy kit, every Great Power alike: the numbers seen on its start screens (FR-1235, FR-1236). */
export const ORIGINAL_START_KIT = {
  /** On the capital, in this order (FR-1235); the measured start had no Farmer, Rancher, Forester, Miner or Driller. */
  civilians: [WorkerType.Prospector, WorkerType.Engineer] as readonly WorkerType[],
  /** The whole warehouse: every other commodity 0, the start forces' extra horses included (FR-1235). */
  stock: {
    [GoodsType.Clothing]: 5,
    [GoodsType.Furniture]: 5,
    [MaterialType.CannedFood]: 20,
    [MaterialType.Fabric]: 10,
    [MaterialType.Lumber]: 15,
    [MaterialType.Paper]: 8,
    [MaterialType.Steel]: 10,
    [ResourceType.Cotton]: 5,
    [ResourceType.Wool]: 5,
    [ResourceType.Timber]: 10,
    [ResourceType.Coal]: 5,
    [ResourceType.IronOre]: 5,
    [ResourceType.Horses]: 2,
  } as Readonly<Partial<Record<WarehouseCommodities, number>>>,
  /** Minutemen in each Great Power province (OC-44; FR-1236), read by `withStartForces`. */
  militiaPerGreatPowerProvince: 3,
} as const;

/**
 * A new game's start with the kit (FR-1235): each Great Power's warehouse replaced by the kit's stock and its civilians by
 * the kit's, on its capital (`worker-<nation>-1`, `-2`). Run after `withStartForces`, which raised 3 Minutemen a province
 * for the marked state (FR-1236). Minors, cash, holds, industry and the map's land are left as they were.
 */
export function withOriginalStartKit(state: GameState): GameState {
  const capitals = new Map(state.nations.map((n) => [n.cities[0], n.id]));
  const greatPowers = new Set(state.nations.map((n) => n.id));
  const tiles = state.map.tiles.map((row) =>
    row.some((t) => t.workers.some((w) => greatPowers.has(w.nationId)) || (t.cityId && capitals.has(t.cityId)))
      ? row.map((t) => {
          const owner = t.cityId ? capitals.get(t.cityId) : undefined;
          const others = t.workers.filter((w) => !greatPowers.has(w.nationId));
          if (!owner) return others.length === t.workers.length ? t : { ...t, workers: others };
          const civilians: Worker[] = ORIGINAL_START_KIT.civilians.map((type, i) => ({
            id: `worker-${owner}-${i + 1}`, type, nationId: owner, assignedTileId: t.id, efficiency: 100,
            status: WorkerStatus.Available, justMoved: false,
          }));
          return { ...t, workers: [...others, ...civilians] };
        })
      : row
  );
  const nations = state.nations.map((n) => ({ ...n, warehouse: warehouseWith(ORIGINAL_START_KIT.stock) }));
  return { ...state, nations, map: { ...state.map, tiles } };
}
