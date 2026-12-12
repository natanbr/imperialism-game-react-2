// FR-981: the City HUD's food items, what this turn's meal asks of each food (the engine's rule, foodSystem.ts) against
// what the warehouse holds now. No React, no store.
import { mealNeeds } from "@/engine/systems/foodSystem";
import type { Nation } from "@/types/Nation";
import { MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";

export type CityFoodId = "grain" | "fruit" | "meat" | "cannedFood";

export interface CityFoodItem {
  id: CityFoodId;
  /** The goods it counts, whose pictures it shows: livestock and fish are one item, as the meal takes either. */
  commodities: readonly WarehouseCommodities[];
  name: string;
  held: number;
  needed: number;
  /** Fewer held than needed. */
  short: boolean;
  /** FR-1256: what this turn's transport plan hauls of it; absent for canned food, which is not hauled. */
  transporting?: number;
}

/**
 * Every fourth worker prefers grain, fruit, grain, then livestock or fish (`mealNeeds`). A slot whose food is missing takes
 * canned food, so the cans are needed for the slots the raw food leaves uncovered; a slot left with neither eats any other
 * raw food and falls sick, or starves (foodSystem's three passes). Food arriving or used this turn is the forecast's
 * (`foodForecast`), not counted here; `haul` (FR-1256) is what the transport plan ships per commodity, shown beside it.
 */
export function cityFood(nation: Nation, haul: Readonly<Record<string, number>> = {}): CityFoodItem[] {
  const { untrained, trained, expert } = nation.industry.workers;
  const needs = mealNeeds(untrained + trained + expert);
  const held = (c: WarehouseCommodities) => nation.warehouse[c] ?? 0;
  const raw = (id: CityFoodId, name: string, commodities: readonly WarehouseCommodities[], needed: number): CityFoodItem => {
    const have = commodities.reduce((sum, c) => sum + held(c), 0);
    return { id, commodities, name, held: have, needed, short: have < needed };
  };
  // FR-1256 (OC-42, the original's "Transporting 7"): the raw foods the railways bring this turn
  const hauled = (item: CityFoodItem): CityFoodItem => ({ ...item, transporting: item.commodities.reduce((sum, c) => sum + (haul[c] ?? 0), 0) });
  const items = [
    raw("grain", "Grain", [ResourceType.Grain], needs.grain),
    raw("fruit", "Fruit", [ResourceType.Fruit], needs.fruit),
    raw("meat", "Livestock or fish", [ResourceType.Livestock, ResourceType.Fish], needs.meat),
  ].map(hauled);
  const uncovered = items.reduce((sum, item) => sum + Math.max(0, item.needed - item.held), 0);
  return [...items, raw("cannedFood", "Canned food", [MaterialType.CannedFood], uncovered)];
}
