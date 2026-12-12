// J14 (FR-1137, FR-1138): the Transport rows' figures. A read-only query: the nation and the shipments are only read.
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import type { ProductionOutput } from "@/types/Industry";
import { ResourceType } from "@/types/Resource";
import { BUILDING_ORDER, BUILDINGS } from "@/definisions/industryBuildings";
import { RECIPES } from "@/definisions/ResourceConversions";
import { mealNeeds } from "../systems/foodSystem";
import { acceptsProductionInputs, refinesOil } from "./productionPlan";
import { TRANSPORT_PAIRS } from "../systems/transportPairs";

type Stock = Record<string, number>;

/** FR-1138: `short` (red) the stock will not cover use above haul next turn; `drawing` (yellow) it does. */
export type TransportUrgency = "short" | "drawing";

export interface TransportRowFigures {
  /** In the warehouse now. */
  stock: number;
  /** Used per turn at the current orders (FR-1137). */
  use: number;
  /** Shipped per turn under the transport plan. */
  haul: number;
  urgency?: TransportUrgency;
}

/** FR-1138: use above haul is drawn from stock; the row is short when the stock cannot pay the gap. */
export function transportUrgency(stock: number, use: number, haul: number): TransportUrgency | undefined {
  const gap = use - haul;
  if (gap <= 0) return undefined;
  return gap > stock ? "short" : "drawing";
}

/**
 * Adds `amount` of a mixed input to `use`: from the type with the most stock plus haul left first, as the production
 * phase (`takeInputs`) and the meal (`takeOne`) take it; what none of them holds falls on the first of the larger.
 */
function share(use: Stock, left: Stock, types: readonly string[], amount: number): void {
  const order = [...types].sort((a, b) => (left[b] ?? 0) - (left[a] ?? 0));
  let remaining = amount;
  for (const type of order) {
    const take = Math.min(Math.max(0, left[type] ?? 0), remaining);
    if (take <= 0) continue;
    use[type] = (use[type] ?? 0) + take;
    left[type] = (left[type] ?? 0) - take;
    remaining -= take;
  }
  if (remaining > 0) use[order[0]] = (use[order[0]] ?? 0) + remaining;
}

/**
 * FR-1137: the units used per turn: every standing order's inputs, capped by its building's capacity (not by stock or
 * labour: the original's demand is "relative to maximum capacity", rules 04 §4), and the workers' meal, less what the
 * capital's own mills make of the same commodity at those orders. `available` (stock plus haul) splits a mixed input.
 */
export function unitsUsedPerTurn(nation: Nation, available: Stock, oil: boolean): Stock {
  const use: Stock = {};
  const left: Stock = { ...available };
  const made: Partial<Record<ProductionOutput, number>> = {};
  for (const name of BUILDING_ORDER) {
    const building = nation.industry.buildings[name];
    if (!building || !acceptsProductionInputs(nation, name, oil)) continue;
    const def = BUILDINGS[name];
    let room = def.unlimited ? Infinity : building.capacity;
    for (const output of def.outputs) {
      const recipe = RECIPES[output];
      const batches = Math.floor(Math.max(0, Math.min(building.orders[output] ?? 0, room)) / recipe.batch);
      if (batches <= 0) continue;
      room -= batches * recipe.batch;
      made[output] = (made[output] ?? 0) + batches * recipe.batch;
      for (const input of recipe.inputs) share(use, left, input.types, batches * input.amount);
    }
  }
  const { untrained, trained, expert } = nation.industry.workers;
  const meal = mealNeeds(untrained + trained + expert);
  share(use, left, [ResourceType.Grain], meal.grain);
  share(use, left, [ResourceType.Fruit], meal.fruit);
  share(use, left, [ResourceType.Livestock, ResourceType.Fish], meal.meat);
  for (const [output, amount] of Object.entries(made)) {
    if (use[output] !== undefined) use[output] = Math.max(0, use[output] - (amount ?? 0));
  }
  return use;
}

/**
 * FR-1110, FR-1137, FR-1138: per commodity the nation stocks, uses or ships, its stock, use per turn, haul per turn
 * (`shipments`, the transport plan the dialog shows) and urgency. Only the nation's own warehouse and orders are read.
 * J19 (FR-1252): each pair key (`cotton+wool`, `livestock+fish`) has a row too, the members' sums and their urgency.
 */
export function transportNeeds(state: GameState, nationId: string, shipments: Readonly<Stock>): Record<string, TransportRowFigures> {
  const nation = state.nations.find(n => n.id === nationId);
  if (!nation) return {};
  const stock = nation.warehouse as Stock;
  const keys = new Set([...Object.keys(stock), ...Object.keys(shipments)]);
  const available: Stock = {};
  for (const key of keys) available[key] = (stock[key] ?? 0) + (shipments[key] ?? 0);
  const use = unitsUsedPerTurn(nation, available, refinesOil(state));
  const rows: Record<string, TransportRowFigures> = {};
  for (const key of new Set([...keys, ...Object.keys(use)])) {
    const figures = { stock: stock[key] ?? 0, use: use[key] ?? 0, haul: shipments[key] ?? 0 };
    const urgency = transportUrgency(figures.stock, figures.use, figures.haul);
    rows[key] = urgency ? { ...figures, urgency } : figures;
  }
  for (const [pair, members] of Object.entries(TRANSPORT_PAIRS)) {
    const sum = (field: "stock" | "use" | "haul") => members.reduce((total, m) => total + (rows[m]?.[field] ?? 0), 0);
    const figures = { stock: sum("stock"), use: sum("use"), haul: sum("haul") };
    const urgency = transportUrgency(figures.stock, figures.use, figures.haul);
    rows[pair] = urgency ? { ...figures, urgency } : figures;
  }
  return rows;
}
