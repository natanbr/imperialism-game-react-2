"use client";

import { useMemo } from "react";
import { useGameStore } from "../store/rootStore";
import { workersMealFloor } from "@/engine";
import { knownFreightPlan } from "@/engine/systems/freightForecast";
import { transportNeeds, type TransportRowFigures } from "@/engine/industry/transportNeeds";
import { commoditiesOf, pairMembers } from "@/engine/systems/transportPairs";

const NO_PLAN: Record<string, number> = {};

/**
 * The transport plan of the popup (FR-133, FR-389, FR-390): a commodity in the plan is set (a hard cap, 0 ships nothing),
 * one not in it is automatic and shares the capacity the set ones leave. Each change sends the whole plan as one
 * `setTransportAllocations` order. Rows, sliders and header read the plan as the logistics phase will ship it, with the
 * player's own jobs that finish before it (FR-646).
 * C7, owner decision Q-13: 'Feed workers first' is on while the nation holds a meal floor (FR-911, 0 included). Ticking
 * sends the plan in force with the meal's floor (`workersMealFloor`, FR-910); while it is on every Order the popup sends
 * carries the floor measured then, as an Order without one clears it; unticking sends the plan without it. The dialog
 * has no unsent draft: each change is an Order at once, and the forecast reads the floor in force with it (FR-913).
 * J19 (FR-1251): a row key is a commodity or a pair key (`cotton+wool`, `livestock+fish`). A pair's row reads both
 * members summed; it is set while the plan holds the pair key or a member key (a plan saved before J19), at their sum;
 * moving its slider sends the pair key in place of the member keys, and Auto drops all three.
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

  // A saved cap can exceed today's supply. Only its actual shipment uses capacity. The set rows only: sliders clamp
  // against it, so a set slider can still take capacity from the automatic rows.
  const setCommodities = new Set(Object.keys(allocations).flatMap(commoditiesOf));
  const totalAllocated = [...setCommodities].reduce((sum, c) => sum + (shipments[c] ?? 0), 0);
  // FR-646: the header counts every row that ships, set or automatic, and what is left over
  const shippedTotal = Object.values(shipments).reduce((sum, n) => sum + n, 0);
  const spare = Math.max(0, capacity - shippedTotal);

  const isSet = (key: string) => planKeysOf(key).length > 0;
  /** The row's set amount: the pair key's, or its members' together. */
  const capOf = (key: string) => planKeysOf(key).reduce((sum, k) => sum + (allocations[k] ?? 0), 0);
  const scheduledAmount = (key: string) => sumOf(shipments, key);
  const sliderMax = (key: string) => Math.max(0, Math.floor(sumOf(collected, key)));
  // J14 (FR-1110, FR-1137): stock, use and haul per row, from the engine query over the plan the rows show
  const figuresOf = (key: string): TransportRowFigures => needs[key] ?? { stock: 0, use: 0, haul: 0 };

  const submit = (next: Record<string, number>, feed = feedFirst) =>
    submitOrder({ kind: "setTransportAllocations", nationId: activeNationId, allocations: next, ...(feed && { mealFloor: mealNeed }) });

  /** The 'Feed workers first' tick box: the plan in force, with the meal's floor or without one. */
  const setFeedFirst = (on: boolean) => submit({ ...allocations }, on).ok;

  /** The plan with the row set to `value`: in place of its first key, its other keys dropped, or last. */
  const withRow = (key: string, value: number) => {
    const own = planKeysOf(key);
    if (!own.length) return { ...allocations, [key]: value };
    return Object.fromEntries(Object.entries(allocations).flatMap(([k, n]): [string, number][] =>
      k === own[0] ? [[key, value]] : own.includes(k) ? [] : [[k, n]]));
  };

  /** Moving a slider sets its commodity or pair, an automatic one too (FR-389, FR-1251). */
  const handleAllocChange = (key: string, nextValRaw: number) => {
    const maxForKey = sliderMax(key);
    const nextVal = Math.max(0, Math.min(maxForKey, Math.floor(nextValRaw) || 0));
    const ownSet = new Set(planKeysOf(key).flatMap(commoditiesOf));
    const othersTotal = totalAllocated - [...ownSet].reduce((sum, c) => sum + (shipments[c] ?? 0), 0);
    const allowedForKey = Math.max(0, Math.min(capacity - othersTotal, maxForKey));
    const clamped = Math.min(nextVal, allowedForKey);
    if (isSet(key) && clamped === capOf(key) && Object.hasOwn(allocations, key)) return;
    submit(withRow(key, clamped));
  };

  /** The Auto button: the commodity or pair leaves the plan and is automatic again (FR-390, FR-1251). */
  const setAuto = (key: string) => {
    const own = planKeysOf(key);
    if (!own.length) return false;
    const next = { ...allocations };
    for (const k of own) delete next[k];
    return submit(next).ok;
  };

  return {
    allocations,
    handleAllocChange,
    setAuto,
    isSet,
    capOf,
    scheduledAmount,
    shippedTotal,
    spare,
    collected,
    sliderMax,
    figuresOf,
    feedFirst,
    mealFloor,
    mealNeed,
    setFeedFirst,
  };
};
