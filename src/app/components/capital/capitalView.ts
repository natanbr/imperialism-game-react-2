// What the capital dialog shows, derived from the game (FR-046, FR-047). No React, no store: the
// dialog's components render these views and send orders; the engine stays the judge of every order.
import { labourOf, largestOrder, migrantCap, planProduction, type Labour, type ProductionPlan } from "@/engine";
import { BUILDING_ORDER, BUILDINGS, nextCapacity } from "@/definisions/industryBuildings";
import { owns } from "@/engine/orders/queries";
import { acceptsProductionInputs, refinesOil } from "@/engine/industry/productionPlan";
import { buyingPower, hasOpenCredit } from "@/engine/credit/account";
import { EXPANSION_COST_PER_POINT, MIGRANT_COST, orderStep, RECIPES, SINGLE_CAN, TRAINING_COST } from "@/definisions/ResourceConversions";
import type { Recipe } from "@/definisions/RecipeTypes";
import type { GameState } from "@/types/GameState";
import type { BuildingType, ProductionOutput, WorkerGrade, Workers } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { MaterialType, type WarehouseCommodities } from "@/types/Resource";
import { LABOUR_PER_FUEL, nextPowerPlantCapacity } from "@/definisions/powerPlant";
import { commodityName, money } from "../gameText";

export interface InputView {
  /** The first commodity of the input, used as its id ("cotton" for cotton-or-wool). */
  key: string;
  /** The commodities it may be made from, for their icons (FR-121). */
  types: readonly WarehouseCommodities[];
  /** "2 Cotton or Wool" */
  label: string;
  /** In the warehouse, all its types together. */
  stock: number;
  /** Not enough for one batch. */
  missing: boolean;
}

export interface OutputView {
  output: ProductionOutput;
  name: string;
  acceptsInputs: boolean;
  /** Units per step of the amount control (`orderStep`). */
  batch: number;
  /** The standing order. */
  order: number;
  /** What the production phase will really make of it next (FR-119). */
  planned: number;
  /** The largest order the engine accepts now as a fresh order, never below `planned` (FR-119). */
  max: number;
  /** Why the standing order is above the plan, or null when the plan makes all of it. */
  short: "inputs" | "labour" | null;
  inputs: InputView[];
  /** FR-1569: canned food only: the inputs of a single can. */
  singleInputs?: InputView[];
}

export interface ExpansionView {
  to: number;
  lumber: number;
  steel: number;
}

export interface BuildingCardView {
  building: BuildingType;
  unlimited: boolean;
  capacity: number;
  pendingCapacity: number;
  outputs: OutputView[];
  expansion: ExpansionView | null;
}

type Stock = Record<string, number>;

interface Plans {
  /** The production phase as ordered. */
  real: ProductionPlan;
  /** The same with unlimited labour: only the stock and the capacity limit it. */
  stockOnly: ProductionPlan;
}

function outputView(nation: Nation, plans: Plans, building: BuildingType, output: ProductionOutput, oil: boolean): OutputView {
  const recipe = RECIPES[output];
  const acceptsInputs = acceptsProductionInputs(nation, building, oil);
  const stock = nation.warehouse as Stock;
  const order = nation.industry.buildings[building]?.orders[output] ?? 0;
  const planned = plans.real.made[output] ?? 0;
  const max = Math.max(planned, largestOrder(nation, building, output, oil));
  const short = order <= planned ? null : (plans.stockOnly.made[output] ?? 0) < order ? "inputs" : "labour";
  const viewOf = (input: Recipe["inputs"][number]): InputView => {
    const inStock = input.types.reduce((sum, type) => sum + (stock[type] ?? 0), 0);
    return {
      key: input.types[0],
      types: input.types as readonly WarehouseCommodities[],
      label: `${input.amount} ${input.types.map(commodityName).join(" or ")}`,
      stock: inStock,
      missing: !acceptsInputs || inStock < input.amount,
    };
  };
  return {
    output,
    name: commodityName(output),
    acceptsInputs,
    batch: orderStep(output),
    order,
    planned,
    max,
    short,
    inputs: recipe.inputs.map(viewOf),
    ...(output === MaterialType.CannedFood && { singleInputs: SINGLE_CAN.inputs.map(viewOf) }),
  };
}

function expansionView(building: BuildingType, capacity: number, pending: number): ExpansionView | null {
  const def = BUILDINGS[building];
  if (def.unlimited) return null;
  const from = capacity + pending;
  const to = nextCapacity(def.kind, from);
  const points = to - from;
  return { to, lumber: points * EXPANSION_COST_PER_POINT.lumber, steel: points * EXPANSION_COST_PER_POINT.steel };
}

const isShown = (state: GameState, nationId: string, building: BuildingType, size: number): boolean => {
  const def = BUILDINGS[building];
  if (def.needsOilDrilling) return owns(state, nationId, "oilDrilling");
  return def.unlimited || size > 0;
};

/** One card per built production building, in production order. */
export function productionCards(state: GameState, nation: Nation): BuildingCardView[] {
  const oil = refinesOil(state);
  const plans: Plans = { real: planProduction(nation, { refinesOil: oil }), stockOnly: planProduction(nation, { labour: Infinity, refinesOil: oil }) };
  return BUILDING_ORDER.flatMap((building) => {
    const { capacity = 0, pendingCapacity = 0 } = nation.industry.buildings[building] ?? {};
    if (!isShown(state, nation.id, building, capacity + pendingCapacity)) return [];
    const def = BUILDINGS[building];
    return [{
      building,
      unlimited: def.unlimited,
      capacity,
      pendingCapacity,
      outputs: def.outputs.map((output) => outputView(nation, plans, building, output, oil)),
      expansion: expansionView(building, capacity, pendingCapacity),
    }];
  });
}

/** FR-687: the Power Plant card. */
export interface PowerPlantView {
  capacity: number;
  pendingCapacity: number;
  /** The standing order. */
  fuel: number;
  /** Fuel it will really burn this turn (the stock may be short). */
  burned: number;
  /** Labour that fuel gives this turn. */
  power: number;
  fuelInStock: number;
  labourPerFuel: number;
  expansion: ExpansionView;
}

/** FR-687: shown once the nation owns Oil Drilling or has a plant (it keeps an old one); null otherwise. */
export function powerPlantView(state: GameState, nation: Nation): PowerPlantView | null {
  const plant = nation.industry.powerPlant;
  const oilDrilling = state.technologyState?.oilDrillingTechUnlocked ?? owns(state, nation.id, "oilDrilling");
  if (!plant && !oilDrilling) return null;
  const { capacity = 0, pendingCapacity = 0, fuel = 0 } = plant ?? {};
  const plan = planProduction(nation, { refinesOil: refinesOil(state) });
  const from = capacity + pendingCapacity;
  const to = nextPowerPlantCapacity(from);
  return {
    capacity,
    pendingCapacity,
    fuel,
    burned: plan.fuelBurned,
    power: plan.power,
    fuelInStock: (nation.warehouse as Stock)[MaterialType.Fuel] ?? 0,
    labourPerFuel: LABOUR_PER_FUEL,
    expansion: { to, lumber: (to - from) * EXPANSION_COST_PER_POINT.lumber, steel: (to - from) * EXPANSION_COST_PER_POINT.steel },
  };
}

export interface GradeView {
  grade: WorkerGrade;
  count: number;
  sick: number;
  training: number;
}

export interface LabourView {
  labour: Labour;
  grades: GradeView[];
  recruits: number;
  recruitCap: number;
  carsOrdered: number;
}

const GRADES: readonly WorkerGrade[] = ["untrained", "trained", "expert"];

export function labourView(state: GameState, nation: Nation): LabourView {
  const { workers, sick, training, recruits } = nation.industry;
  const of = (w: Workers, grade: WorkerGrade) => w[grade] ?? 0;
  return {
    labour: labourOf(nation, refinesOil(state)),
    grades: GRADES.map((grade) => ({ grade, count: of(workers, grade), sick: of(sick, grade), training: of(training, grade) })),
    recruits,
    recruitCap: migrantCap(state, nation.id),
    carsOrdered: Math.max(0, nation.transportCapacityPendingIncrease ?? 0),
  };
}

/** FR-572: one cost of a Trade School action, as an industry card shows an input: what one more needs and what we hold. */
export interface CostView {
  /** "paper", "cannedFood", or "cash". */
  key: string;
  /** The goods pictures (FR-331); none for cash. */
  types: readonly WarehouseCommodities[];
  /** "Paper: 1 needed, 5 in warehouse", "Cash: $100 needed, $10,000 in treasury". */
  text: string;
  /** Less than one more needs. */
  missing: boolean;
}

/** FR-572: the Trade School's actions, training (FR-047) and, merged from the Capitol, recruiting a migrant. */
export type SchoolAction = "untrained" | "trained" | "migrant";

const goodsCost = (stock: Stock, key: WarehouseCommodities, needed: number): CostView => {
  const have = stock[key] ?? 0;
  return { key, types: [key], text: `${commodityName(key)}: ${needed} needed, ${have} in warehouse`, missing: have < needed };
};

/** FR-572: per Trade School action the cash and goods one more costs (TRAINING_COST, MIGRANT_COST), against our stock. */
export function tradeSchoolCosts(nation: Nation): Record<SchoolAction, CostView[]> {
  const stock = nation.warehouse as Stock;
  const available = buyingPower(nation);
  const funds = hasOpenCredit(nation) ? `${money(available)} buying power` : `${money(available)} in treasury`;
  const training = (from: "untrained" | "trained"): CostView[] => {
    const cost = TRAINING_COST[from];
    const cash: CostView = {
      key: "cash",
      types: [],
      text: `Cash: ${money(cost.cash)} needed, ${funds}`,
      missing: available < cost.cash,
    };
    return [cash, goodsCost(stock, MaterialType.Paper, cost.paper)];
  };
  const migrant = Object.entries(MIGRANT_COST).map(([key, amount]) => goodsCost(stock, key as WarehouseCommodities, amount ?? 0));
  return { untrained: training("untrained"), trained: training("trained"), migrant };
}
