"use client";

import { useMemo } from "react";
import { useGameStore } from "../store/rootStore";
import { workersMealFloor } from "@/engine";
import { knownFreightPlan } from "@/engine/systems/freightForecast";
import { transportNeeds, type TransportRowFigures } from "@/engine/industry/transportNeeds";
import { commoditiesOf, pairMembers, pairOf } from "@/engine/systems/transportPairs";

const NO_PLAN: Record<string, number> = {};

/**
 * The transport plan of the Transport screen. The engine's plan holds a commodity as set (a hard cap) or leaves it out
 * (automatic: it ships what the set ones leave, FR-389). The screen shows neither word (FR-1722): a row reads what it
 * carries of what there is, and a change keeps every other row as it reads. So each Order leaves out the rows that carry
 * everything (they keep doing so when a farm grows) and sets the ones that carry less at what they carry.
 * Rows and total read the plan as the logistics phase will ship it, with the player's own jobs that finish first (FR-646).
 * C7, owner decision Q-13: 'Feed workers first' is on while the nation holds a meal floor (FR-911, 0 included); while it is
 * on every Order carries the floor measured then (`workersMealFloor`, FR-910), as an Order without one clears it.
 * J19 (FR-1251): a row key is a commodity or a pair key (`cotton+wool`, `livestock+fish`). A pair's row reads both members
 * summed; changing it sends the pair key in place of the member keys of a plan saved before J19.
 */
export const useTransportAllocations = (capacity: number) => {
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const submitOrder = useGameStore((s) => s.submitOrder);

  const allocations = game.transportAllocationsByNation?.[activeNationId] ?? NO_PLAN;
  const floors = game.transportMealFloorByNation;
  const feedFirst = !!floors && Object.hasOwn(floors, activeNationId);
  const mealFloor = feedFirst ? floors[activeNationId] : undefined;
  const mealNeed = useMemo(() => workersMealFloor(game, activeNationId), [game, activeNationId]);

  const { collected, shipments } = useMemo(
    () => knownFreightPlan(game, activeNationId, capacity),
    [game, activeNationId, capacity]
  );

  const needs = useMemo(() => transportNeeds(game, activeNationId, shipments), [game, activeNationId, shipments]);

  const sumOf = (figures: Record<string, number>, key: string) => commoditiesOf(key).reduce((sum, c) => sum + (figures[c] ?? 0), 0);
  /** The plan's keys a row stands for: its own and, for a pair, its members' (a plan saved before J19). */
  const planKeysOf = (key: string) => [key, ...(pairMembers(key) ?? [])].filter((k) => Object.hasOwn(allocations, k));

  // FR-646: every row that ships counts, and what is left over
  const shippedTotal = Object.values(shipments).reduce((sum, n) => sum + n, 0);
  const spare = Math.max(0, capacity - shippedTotal);

  /** The row's cap in the plan (a pair's: the pair key's, or its members' together), undefined when it has none. */
  const capOf = (key: string): number | undefined => {
    const own = planKeysOf(key);
    return own.length ? own.reduce((sum, k) => sum + (allocations[k] ?? 0), 0) : undefined;
  };
  const carried = (key: string) => sumOf(shipments, key);
  const available = (key: string) => Math.max(0, Math.floor(sumOf(collected, key)));
  // J14 (FR-1110, FR-1137): stock, use and haul per row, from the engine query over the plan the rows show
  const figuresOf = (key: string): TransportRowFigures => needs[key] ?? { stock: 0, use: 0, haul: 0 };
  /** Units that would ride if there were cars for them (FR-1723). */
  const waiting = Object.values(collected).reduce((sum, n) => sum + Math.floor(n), 0) - shippedTotal;

  const submit = (next: Record<string, number>, feed = feedFirst) =>
    submitOrder({ kind: "setTransportAllocations", nationId: activeNationId, allocations: next, ...(feed && { mealFloor: mealNeed }) });

  /** The 'Feed workers first' tick box: the plan in force, with the meal's floor or without one. */
  const setFeedFirst = (on: boolean) => submit({ ...allocations }, on).ok;

  /** `plan` with the row at `value`, in place of its first key or last; with no value, without the row. */
  const withRow = (plan: Record<string, number>, key: string, value?: number): Record<string, number> => {
    const own = [key, ...(pairMembers(key) ?? [])].filter((k) => Object.hasOwn(plan, k));
    const entries = Object.entries(plan);
    const at = entries.findIndex(([k]) => own.includes(k));
    const kept = entries.filter(([k]) => !own.includes(k));
    if (value !== undefined) kept.splice(at < 0 ? kept.length : at, 0, [key, value]);
    return Object.fromEntries(kept);
  };

  /** The most the row can carry now: what it carries and the free cars, up to what there is (FR-1722). */
  const mostOf = (key: string) => Math.min(available(key), carried(key) + spare);

  /** FR-1722: the row carries `wanted`, or the most there are cars for; no other row changes. */
  const carry = (key: string, wanted: number) => {
    const value = Math.max(0, Math.min(mostOf(key), Math.floor(wanted) || 0));
    if (value === carried(key)) return;
    let next: Record<string, number> = { ...allocations };
    for (const other of new Set(Object.keys(collected).map((c) => pairOf(c) ?? c))) {
      if (other === key) continue;
      // A row short of cars today stays at what it carries, so the cars this change frees read as free
      if (carried(other) < Math.min(capOf(other) ?? Infinity, available(other))) next = withRow(next, other, carried(other));
    }
    submit(withRow(next, key, value < available(key) ? value : undefined));
  };

  /** FR-1723: every row carries what it can, the free cars filled in the engine's own order. */
  const fillCars = () => submit({}).ok;

  return { carry, carried, available, mostOf, shippedTotal, spare, waiting, figuresOf, fillCars, feedFirst, mealFloor, mealNeed, setFeedFirst, capOf };
};
