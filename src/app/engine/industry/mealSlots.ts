// The meal slots this turn's freight must fill (FR-652, FR-882): read by the computer's meal reservation
// (`ai/economy.ts`) and by the logistics phase and the forecasts for a human's "Feed workers first", so both compute
// the floor with the same function. A neutral module, as no turn system imports `engine/ai`.
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { MaterialType, ResourceType } from "@/types/Resource";
import { nationById } from "../orders/queries";
import { mealNeeds, RAW_FOOD } from "../systems/foodSystem";
import { buildingOf } from "./industryState";
import { planProduction, refinesOil } from "./productionPlan";

type Stock = Record<string, number>;

/** The workers that eat at the meal, healthy or not. */
export const mouthsOf = (nation: Nation): number => {
  const { untrained, trained, expert } = nation.industry.workers;
  return untrained + trained + expert;
};

/**
 * FR-652 (FR-628 follow-up; owner decision 2026-11-27, FR-545 floor 14/24): the meal slots that the warehouse at meal
 * time leaves to this turn's freight. The stock is the one this turn's confirmed Canned Food run leaves (its inputs
 * taken) or, with no such run, the warehouse; any slot can take a can, the run's included. Only the nation's own
 * warehouse and orders are read (FR-497).
 * For the computer only `planFinalTransport` sees a run: Food Processing forgets its orders every turn
 * (`keepsOrders: false`) and `planTransport` runs before `proposeRun`, so the first plan, which the trade's projection
 * keeps, reads the warehouse. The scripted run cans only while every slot stays covered (`planRun`), so for the computer
 * the run decides nothing today; the clause covers a run that takes the meal's own food
 * (`tests/engine/townFreight.test.ts`). In the logistics phase production has run and forgotten the orders, so the
 * warehouse already holds the run's cans and lacks its inputs.
 */
export function uncoveredMeal(view: GameState, nationId: string) {
  const nation = nationById(view, nationId)!;
  const run = buildingOf(nation, "foodProcessing").orders[MaterialType.CannedFood] ? planProduction(nation, { refinesOil: refinesOil(view) }) : undefined;
  const stock = run?.stock ?? (nation.warehouse as Stock);
  const mouths = mouthsOf(nation);
  const needs = mealNeeds(mouths);
  const cans = (stock[MaterialType.CannedFood] ?? 0) + (run?.made[MaterialType.CannedFood] ?? 0);
  return {
    grain: Math.max(0, needs.grain - (stock[ResourceType.Grain] ?? 0)),
    fruit: Math.max(0, needs.fruit - (stock[ResourceType.Fruit] ?? 0)),
    meat: Math.max(0, needs.meat - (stock[ResourceType.Livestock] ?? 0) - (stock[ResourceType.Fish] ?? 0)),
    cans,
    /** The meals that neither the stock's raw food nor the cans give: any raw food keeps a worker alive (FR-040). */
    hungry: Math.max(0, mouths - cans - RAW_FOOD.reduce((sum, res) => sum + (stock[res] ?? 0), 0)),
  };
}

export type Meal = ReturnType<typeof uncoveredMeal>;

/** The uncovered slots of each food: Grain, Fruit, and the meat slot that Livestock or Fish fills. */
export type MealSlots = Pick<Meal, "grain" | "fruit" | "meat">;

/** The meal slots that `freight` fills: Grain and Fruit their own, Livestock or Fish the meat slot. */
export const coveredBy = ({ grain, fruit, meat }: MealSlots, freight: Stock) => Math.min(grain, freight[ResourceType.Grain] ?? 0)
  + Math.min(fruit, freight[ResourceType.Fruit] ?? 0) + Math.min(meat, (freight[ResourceType.Livestock] ?? 0) + (freight[ResourceType.Fish] ?? 0));

/** The meal slots the stock and cans leave uncovered that the collection and the cars can fill (FR-652). */
export const fillableOf = (meal: Meal, collected: Stock, capacity: number) =>
  Math.min(Math.max(0, meal.grain + meal.fruit + meal.meat - meal.cans), capacity, coveredBy(meal, collected));

/**
 * FR-882: the floor of "Feed workers first" with the slots it counts, so that the logistics phase fills it with each
 * slot's own food (`transportShipments`): a food beyond its slots feeds no one the floor counted.
 */
export interface WorkersFirstFloor {
  floor: number;
  slots: MealSlots;
}

/**
 * FR-882: the meal floor of the human's "Feed workers first", the computer's reservation (`planFreight`) on the same
 * facts: the raw food the meal still needs that `collected` and `capacity` cars can fill, and the slots it fills. The
 * logistics phase and the forecasts compute it every turn from that turn's state (`mealFloorOf`), so it follows the
 * workforce and the stock.
 */
export function workersFirstMeal(state: GameState, nationId: string, collected: Stock, capacity: number): WorkersFirstFloor {
  const meal = uncoveredMeal(state, nationId);
  return { floor: fillableOf(meal, collected, Math.max(0, capacity)), slots: { grain: meal.grain, fruit: meal.fruit, meat: meal.meat } };
}

/** FR-882: the number of `workersFirstMeal`, the meal slots the floor fills. */
export const workersFirstFloor = (state: GameState, nationId: string, collected: Stock, capacity: number): number =>
  workersFirstMeal(state, nationId, collected, capacity).floor;
