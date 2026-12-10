// What the Armoury (FR-212) shows, derived from the regiment table (FR-199) and the engine's recruiting reads (FR-200).
// No React, no store: the dialog renders this view and sends `setRecruitment`; the engine stays the judge of every order.
import {
  entrenches,
  freeWorkersOf,
  recruitableFor,
  recruitingOf,
  REGIMENTS,
  upkeepForecast,
  validateOrder,
  type RegimentType,
  type ValidationResult,
} from "@/engine";
import type { GameState } from "@/types/GameState";
import type { WorkerGrade } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { GoodsType, MaterialType, ResourceType } from "@/types/Resource";
import { fundsNeededText, REFUSAL_TEXT, upkeepDueText, upkeepWarningText } from "../gameText";
import { knownFreightPlan } from "@/engine/systems/freightForecast";
import { labourOf, refinesOil } from "@/engine/industry/productionPlan";
import { healthyWorkers } from "@/engine/industry/labour";
import { LABOUR_PER_WORKER } from "@/definisions/ResourceConversions";
import { CATEGORY_TEXT } from "./armyView";
import { buyingPower } from "@/engine/credit/account";

/** One input a regiment takes besides its cash: a worker of its grade, armaments, horses, Fuel (FR-864). */
export type ArmouryInputKey = "worker" | "armaments" | "horses" | "fuel";

/**
 * FR-1056, FR-1057: one cost input, shown once as "need (left)": what one more regiment takes and what is left after
 * this turn's recruit orders (free workers of the grade, the warehouse's stock), so an order turns "1 (2)" into "1 (1)".
 */
export interface ArmouryInput {
  key: ArmouryInputKey;
  /** "Untrained worker", "Armaments", "Horses", "Fuel" */
  label: string;
  need: number;
  left: number;
  /** A worker input's grade, for its grade picture (FR-332). */
  grade?: WorkerGrade;
}

export interface ArmouryCardView {
  type: RegimentType;
  /** "Regulars" */
  name: string;
  /** "Regular Infantry" */
  category: string;
  firepower: number;
  move: number;
  range: number;
  entrench: boolean;
  inputs: ArmouryInput[];
  /** The cash one regiment costs. */
  price: number;
  /** Less buying power than the price (FR-1056: the price is marked short; no cash is shown). */
  priceShort: boolean;
  /** FR-517, FR-646: the horses the turn's freight brings, for a regiment that needs horses. */
  horseSupply?: number;
  /** Ordered this turn. */
  count: number;
  /** Why one more would be refused (validateOrder), in words; absent when "+" is enabled. */
  moreRefusal?: string;
  /**
   * Why one less would be refused (validateOrder), in words; absent when "−" is enabled or nothing is ordered. The engine
   * refuses even lowering when another country holds the capital province or the type is no longer recruitable (FR-200).
   */
  lessRefusal?: string;
}

export interface ArmouryView {
  /** "Army upkeep at End Turn: $100" (FR-261); this turn's recruits pay from next turn. */
  upkeep: string;
  /** FR-261: the cash End Turn will find is below the upkeep; absent otherwise. */
  upkeepWarning?: string;
  cards: ArmouryCardView[];
}

/**
 * FR-1078: a worker of the grade is there but its whole labour is committed to production, so the engine counts it as not
 * free. Say how much labour it needs and how much is free, since the City HUD shows the free labour and the worker count;
 * `fallback` when no healthy worker of the grade is left.
 */
export function workerLabourText(nation: Nation, grade: WorkerGrade, oil: boolean, fallback: string): string {
  if (healthyWorkers(nation.industry, grade) < 1) return fallback;
  const free = labourOf(nation, oil).free;
  return `The ${grade} worker needs ${LABOUR_PER_WORKER[grade]} free labour (${free} free): produce less first`;
}

const capitalized = (word: string) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

/** "+" or "−" disabled (FR-212): the engine's reason, named for the thing that is short. */
function moreRefusalText(result: Extract<ValidationResult, { ok: false }>, nation: Nation, type: RegimentType, oil: boolean): string {
  const { reason } = result;
  const def = REGIMENTS[type];
  switch (reason) {
    case "insufficient-funds":
      return "cost" in result ? fundsNeededText(result.cost, result.buyingPower) : "Not enough money";
    case "insufficient-resources":
      if ((nation.warehouse[GoodsType.Armaments] ?? 0) < def.stats.armamentsCost) return "Not enough armaments";
      // FR-864
      return (nation.warehouse[MaterialType.Fuel] ?? 0) < (def.fuel ?? 0) ? "Not enough fuel" : "Not enough horses";
    case "insufficient-labour":
      return workerLabourText(nation, def.worker ?? "untrained", oil, `No free ${def.worker ?? "untrained"} worker`);
    default: {
      const words = REFUSAL_TEXT[reason];
      return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
    }
  }
}

export function armouryView(state: GameState, nation: Nation): ArmouryView {
  // FR-646: the plan the logistics phase ships, with our own jobs that finish before it (a depot that reaches a ranch)
  const { shipments } = knownFreightPlan(state, nation.id, nation.transportCapacity ?? 0);
  const horseSupply = shipments[ResourceType.Horses] ?? 0;
  // What is left after this turn's recruit orders: they have taken their workers, goods and cash already
  const stock = (key: GoodsType | ResourceType | MaterialType) => nation.warehouse[key] ?? 0;
  const oil = refinesOil(state);
  const cash = buyingPower(nation);
  // FR-709: each category's best type the nation's technologies unlock
  const cards = recruitableFor(nation.technologies).map((type): ArmouryCardView => {
    const def = REGIMENTS[type];
    const grade = def.worker ?? "untrained";
    const fuel = def.fuel ?? 0;
    const count = recruitingOf(nation, type);
    const inputs: ArmouryInput[] = [
      { key: "worker", label: `${capitalized(grade)} worker`, need: 1, left: freeWorkersOf(nation, grade, oil), grade },
      { key: "armaments", label: "Armaments", need: def.stats.armamentsCost, left: stock(GoodsType.Armaments) },
      ...(def.horses > 0 ? [{ key: "horses" as const, label: "Horses", need: def.horses, left: stock(ResourceType.Horses) }] : []),
      // FR-864: the era-3 third input
      ...(fuel > 0 ? [{ key: "fuel" as const, label: "Fuel", need: fuel, left: stock(MaterialType.Fuel) }] : []),
    ];
    const result = validateOrder(state, { kind: "setRecruitment", nationId: nation.id, regiment: type, count: count + 1 });
    const less = count > 0 ? validateOrder(state, { kind: "setRecruitment", nationId: nation.id, regiment: type, count: count - 1 }) : undefined;
    return {
      type,
      name: def.name,
      category: CATEGORY_TEXT[def.category],
      firepower: def.stats.fpNormal,
      move: def.stats.move,
      range: def.stats.range,
      entrench: entrenches(type),
      inputs,
      price: def.cash,
      priceShort: cash < def.cash,
      ...(def.horses > 0 ? { horseSupply } : {}),
      count,
      ...(result.ok ? {} : { moreRefusal: moreRefusalText(result, nation, type, oil) }),
      ...(less && !less.ok ? { lessRefusal: moreRefusalText(less, nation, type, oil) } : {}),
    };
  });
  const forecast = upkeepForecast(state, nation.id);
  const warning = upkeepWarningText(forecast);
  return { upkeep: upkeepDueText(forecast), ...(warning ? { upkeepWarning: warning } : {}), cards };
}
