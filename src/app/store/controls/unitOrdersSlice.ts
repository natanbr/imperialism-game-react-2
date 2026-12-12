import { StateCreator } from "zustand";
import type { GameStore } from "../rootStore";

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
