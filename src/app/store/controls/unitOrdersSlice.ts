import { StateCreator } from "zustand";
import type { GameStore } from "../rootStore";
import type { GameState } from "@/types/GameState";

/**
 * FR-1302, FR-1303 (owner 2026-12-11, the original's unit buttons): which units the player put aside. "No orders this
 * turn" skips a unit until End Turn; "Sleep" until the player wakes it. Both are view state, like the selection: no Order,
 * no engine change, never saved. Keys: a civilian's or a squadron's id, `army:<provinceId>` for an army.
 * FR-1305: the army whose actions the HUD shows (a click on our army marker), with or without regiments picked.
 */
export interface UnitOrdersSlice {
  skippedUnitIds: string[];
  sleepingUnitIds: string[];
  skipUnit: (key: string) => void;
  sleepUnit: (key: string) => void;
  wakeUnit: (key: string) => void;
  hudArmyProvinceId: string | null;
  showArmyInHud: (provinceId: string | null) => void;
}

export const armyKey = (provinceId: string): string => `army:${provinceId}`;

const without = (list: string[], key: string) => list.filter((k) => k !== key);

/**
 * FR-1303: the units an accepted order gives orders to (a civilian, a squadron, an army by the province it leaves or
 * stands in). Any such order wakes the unit and ends its "No orders this turn", so a unit given work is never left
 * silently asleep.
 */
export function unitKeysOf(order: object): string[] {
  const o = order as { workerId?: unknown; fleetId?: unknown; fromProvinceId?: unknown; kind?: unknown; provinceId?: unknown };
  const keys: string[] = [];
  if (typeof o.workerId === "string") keys.push(o.workerId);
  if (typeof o.fleetId === "string") keys.push(o.fleetId);
  if (typeof o.fromProvinceId === "string") keys.push(armyKey(o.fromProvinceId));
  return keys;
}

/**
 * FR-1303: a sleeping key whose unit is gone (a civilian disbanded, a squadron sunk, no army of ours left in the
 * province) is dropped at End Turn, so another army arriving there is not shown asleep.
 */
export function stillThere(game: GameState, nationId: string, key: string): boolean {
  if (key.startsWith("army:")) {
    const provinceId = key.slice("army:".length);
    return game.armies.some((a) => a.ownerId === nationId && a.provinceId === provinceId && a.regiments.length > 0);
  }
  return game.fleets.some((f) => f.id === key) || game.map.tiles.some((row) => row.some((t) => t.workers.some((w) => w.id === key)));
}

/** The two lists without the given units' keys (FR-1303). */
export function awake(s: Pick<UnitOrdersSlice, "skippedUnitIds" | "sleepingUnitIds">, keys: string[]): Pick<UnitOrdersSlice, "skippedUnitIds" | "sleepingUnitIds"> {
  return { skippedUnitIds: s.skippedUnitIds.filter((k) => !keys.includes(k)), sleepingUnitIds: s.sleepingUnitIds.filter((k) => !keys.includes(k)) };
}

export const createUnitOrdersSlice: StateCreator<GameStore, [], [], UnitOrdersSlice> = (set) => ({
  skippedUnitIds: [],
  sleepingUnitIds: [],
  skipUnit: (key) => set((s) => (s.skippedUnitIds.includes(key) ? {} : { skippedUnitIds: [...s.skippedUnitIds, key] })),
  sleepUnit: (key) => set((s) => (s.sleepingUnitIds.includes(key) ? {} : { sleepingUnitIds: [...s.sleepingUnitIds, key] })),
  wakeUnit: (key) => set((s) => ({ sleepingUnitIds: without(s.sleepingUnitIds, key), skippedUnitIds: without(s.skippedUnitIds, key) })),
  hudArmyProvinceId: null,
  // One selection at a time (FR-890): the army's actions drop a civilian and a squadron
  showArmyInHud: (provinceId) =>
    set(provinceId ? { hudArmyProvinceId: provinceId, selectedWorkerId: undefined, fleetSelection: null } : { hudArmyProvinceId: null }),
});
