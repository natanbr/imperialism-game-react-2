// What the production phase will make (FR-116): the one computation the phase, the labour count,
// the order validation and the capital dialog share, so none of them can show or allow more than the
// nation really makes. Pure: the nation is only read.
import type { BuildingType, ProductionOutput } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { settlementRevision, settlesUnder, type GameState, type RulesRevision } from "@/types/GameState";
import { MaterialType } from "@/types/Resource";
import { BUILDING_ORDER, BUILDINGS } from "@/definisions/industryBuildings";
import { FREIGHT_CAR_COST, RECIPES, SINGLE_CAN } from "@/definisions/ResourceConversions";
import type { Recipe } from "@/definisions/RecipeTypes";
import { labourTotal } from "./labour";
import { LABOUR_PER_FUEL } from "@/definisions/powerPlant";

type Stock = Record<string, number>;

/**
 * FR-661, FR-662: whether the refinery takes oil. A province map has drilling land (FR-584), so since M18q its refinery
 * runs on our own wells; two islands (oil swamps only from land edition 5, FR-930: B-A07's fix is the land alone), and
 * every turn settled before M18q, keep FR-525's closed refinery. Orders and views ask under this build's rules; the
 * production phase passes the revision the turn settles under.
 */
export const refinesOil = (state: GameState, revision: RulesRevision = settlementRevision(state)): boolean =>
  settlementRevision(state) !== "m18d" && settlesUnder(revision, "m18q");

/** FR-525: the refinery uses warehouse oil only where `refinesOil` holds, or for a nation with the pre-M16 oil supply. */
export const acceptsProductionInputs = (nation: Nation, building: BuildingType, oil: boolean): boolean =>
  building !== "refinery" || oil || nation.legacyOilSupply === true;

export interface Labour {
  /** Labour of the healthy workers not in training, plus the Power Plant's power (FR-686). */
  total: number;
  /** FR-686: the part of `total` the Power Plant makes from fuel this turn; absent when it makes none. */
  power?: number;
  /** Labour the production phase will use: this turn's freight cars and what the standing orders really make (FR-117). */
  committed: number;
  free: number;
}

export interface ProductionPlan {
  /** Freight cars built, of those ordered this turn (first, while the labour lasts). */
  cars: number;
  /** Units made per output. */
  made: Partial<Record<ProductionOutput, number>>;
  /** Labour the cars and the buildings use. */
  labourUsed: number;
  /** FR-686: fuel the Power Plant burns this turn (taken from `stock`), and the labour it adds. */
  fuelBurned: number;
  power: number;
  /** The warehouse once the inputs are taken and the unbuilt cars' lumber and steel are back; outputs not added. */
  stock: Stock;
}

/** How many batches the stock allows. */
const batchesInStock = (stock: Stock, recipe: Recipe): number =>
  Math.min(...recipe.inputs.map((input) => Math.floor(input.types.reduce((sum, t) => sum + (stock[t] ?? 0), 0) / input.amount)));

/** Takes the inputs of `batches` batches; a mixed input is taken from the larger stock first. */
function takeInputs(stock: Stock, recipe: Recipe, batches: number): void {
  for (const input of recipe.inputs) {
    let remaining = batches * input.amount;
    const byStock = [...input.types].sort((a, b) => (stock[b] ?? 0) - (stock[a] ?? 0));
    for (const type of byStock) {
      const take = Math.min(stock[type] ?? 0, remaining);
      stock[type] = (stock[type] ?? 0) - take;
      remaining -= take;
    }
  }
}

/**
 * The production phase on this nation (FR-037): the freight cars ordered are built first, then each
 * building in production order makes min(order, capacity left, what the stock allows, what the labour
 * left allows). A standing order whose inputs run short makes as much as they allow (FR-116).
 * `labour` replaces the nation's labour (validation asks with Infinity whether the stock alone is short).
 */
export function planProduction(nation: Nation, { labour: labourGiven, refinesOil: oil }: { labour?: number; refinesOil: boolean }): ProductionPlan {
  const industry = nation.industry;
  const stock: Stock = { ...(nation.warehouse as Stock) };
  // FR-686: power is made from fuel in stock at the start of production and joins the labour (rules 05 section 6).
  const plant = industry.powerPlant;
  const fuelBurned = plant ? Math.max(0, Math.min(plant.fuel, plant.capacity, stock[MaterialType.Fuel] ?? 0)) : 0;
  const power = fuelBurned * LABOUR_PER_FUEL;
  if (fuelBurned > 0) stock[MaterialType.Fuel] -= fuelBurned;
  // A given `labour` (validation's Infinity) replaces the whole pool, power included; the fuel is still taken from the copy.
  let labour = labourGiven ?? labourTotal(industry) + power;
  let used = 0;

  // Freight cars first: their lumber and steel were paid when ordered (FR-039).
  const ordered = Math.max(0, Math.floor(nation.transportCapacityPendingIncrease ?? 0));
  const cars = Math.min(ordered, Math.floor(labour / FREIGHT_CAR_COST.labour));
  labour -= cars * FREIGHT_CAR_COST.labour;
  used += cars * FREIGHT_CAR_COST.labour;
  const unbuilt = ordered - cars;
  stock[MaterialType.Lumber] = (stock[MaterialType.Lumber] ?? 0) + unbuilt * FREIGHT_CAR_COST.lumber;
  stock[MaterialType.Steel] = (stock[MaterialType.Steel] ?? 0) + unbuilt * FREIGHT_CAR_COST.steel;

  const made: Partial<Record<ProductionOutput, number>> = {};
  for (const name of BUILDING_ORDER) {
    const building = industry.buildings[name];
    if (!building || !acceptsProductionInputs(nation, name, oil)) continue;
    const def = BUILDINGS[name];
    let room = def.unlimited ? Infinity : building.capacity;
    for (const output of def.outputs) {
      const recipe = RECIPES[output];
      const wanted = Math.min(building.orders[output] ?? 0, room);
      const batches = Math.min(Math.floor(wanted / recipe.batch), Math.floor(labour / recipe.labour), batchesInStock(stock, recipe));
      const run = (of: Recipe, count: number) => {
        takeInputs(stock, of, count);
        labour -= count * of.labour;
        used += count * of.labour;
        room -= count * of.batch;
        made[output] = (made[output] ?? 0) + count * of.batch;
      };
      if (batches > 0) run(recipe, batches);
      // FR-1569: the last can of an odd order, once its full batches are made; an even order runs in batches of 2 as before
      const odd = output === MaterialType.CannedFood && (building.orders[output] ?? 0) % recipe.batch !== 0;
      if (odd && wanted > (made[output] ?? 0) && labour >= SINGLE_CAN.labour && batchesInStock(stock, SINGLE_CAN) > 0) {
        run(SINGLE_CAN, 1);
      }
    }
  }
  return { cars, made, labourUsed: used, stock, fuelBurned, power };
}

/**
 * Total, committed and free labour (FR-035, FR-117). Committed is what the production plan uses, so
 * a standing order that cannot run for lack of inputs commits nothing and blocks no other order.
 */
export function labourOf(nation: Nation, refinesOil: boolean): Labour {
  const plan = planProduction(nation, { refinesOil });
  const total = labourTotal(nation.industry) + plan.power;
  return { total, ...(plan.power > 0 && { power: plan.power }), committed: plan.labourUsed, free: total - plan.labourUsed };
}
