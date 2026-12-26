// FR-1039, FR-1042, FR-1044 (roadmap G1, G2): what a City building's popup shows besides the Capital's views: the level in
// its banner, its recipe "equation" read from the recipe table, and the Railyard's freight cars. No React, no store; the
// engine stays the judge of every order.
import type { Recipe } from "@/definisions/RecipeTypes";
import { validateOrder } from "@/engine";
import { BUILDINGS, nextCapacity } from "@/definisions/industryBuildings";
import { FREIGHT_CAR_COST, RECIPES, SINGLE_CAN } from "@/definisions/ResourceConversions";
import { LABOUR_PER_FUEL, nextPowerPlantCapacity } from "@/definisions/powerPlant";
import type { GameState } from "@/types/GameState";
import type { BuildingType, ProductionOutput } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { MaterialType, type WarehouseCommodities } from "@/types/Resource";
import { commodityName } from "../gameText";

/**
 * FR-1039: a building's level, the steps of its capacity ladder its built capacity has reached (mills 2, 4, 8, 16, 24, then
 * every 8; factories and the Power Plant 1, 2, 4, 8, 12, then every 4); null while it has no capacity, and for an
 * unlimited building (food processing), which has no ladder.
 */
export function buildingLevel(building: BuildingType | "powerPlant", capacity: number): number | null {
  if (building !== "powerPlant" && BUILDINGS[building].unlimited) return null;
  const next = building === "powerPlant" ? nextPowerPlantCapacity : (c: number) => nextCapacity(BUILDINGS[building].kind, c);
  let level = 0;
  for (let at = next(0); at <= capacity; at = next(at)) level += 1;
  return level > 0 ? level : null;
}

/** One side's term: a commodity (or its alternatives, "Cotton or Wool") and how many units. */
export interface EquationInput {
  types: readonly WarehouseCommodities[];
  amount: number;
}

/** FR-1042: "labour + inputs => outputs". Outputs of one building that share labour and inputs share one equation. */
export interface RecipeEquation {
  labour: number;
  inputs: EquationInput[];
  outputs: { output: ProductionOutput; amount: number }[];
}

const recipeKey = (output: ProductionOutput): string => {
  const { labour, inputs } = RECIPES[output];
  return JSON.stringify([labour, inputs.map((i) => [i.types, i.amount])]);
};

const inputsOf = (recipe: Recipe): EquationInput[] =>
  recipe.inputs.map((i) => ({ types: i.types as readonly WarehouseCommodities[], amount: i.amount }));

/** FR-1042: a production building's equations, in its outputs' order, from the recipe table (RECIPES), then FR-1569's single can. */
export function recipeEquations(building: BuildingType): RecipeEquation[] {
  const byKey = new Map<string, RecipeEquation>();
  for (const output of BUILDINGS[building].outputs) {
    const recipe = RECIPES[output];
    const key = recipeKey(output);
    const found = byKey.get(key);
    if (found) found.outputs.push({ output, amount: recipe.batch });
    else {
      byKey.set(key, {
        labour: recipe.labour,
        inputs: inputsOf(recipe),
        outputs: [{ output, amount: recipe.batch }],
      });
    }
  }
  const single = building === SINGLE_CAN.building
    ? [{ labour: SINGLE_CAN.labour, inputs: inputsOf(SINGLE_CAN), outputs: [{ output: MaterialType.CannedFood, amount: SINGLE_CAN.batch }] } satisfies RecipeEquation]
    : [];
  return [...byKey.values(), ...single];
}

/** FR-1042: the equation as a sentence, its accessible name: "2 labour + 2 Steel makes Hardware or Armaments". */
export function equationText(eq: RecipeEquation): string {
  const left = [
    ...(eq.labour > 0 ? [`${eq.labour} labour`] : []),
    ...eq.inputs.map((i) => `${i.amount} ${i.types.map(commodityName).join(" or ")}`),
  ].join(" + ");
  const right = eq.outputs.map((o) => (o.amount > 1 ? `${o.amount} ${commodityName(o.output)}` : commodityName(o.output))).join(" or ");
  return `${left} makes ${right}`;
}

/** FR-1042: the Power Plant's equation: 1 Fuel makes LABOUR_PER_FUEL labour. */
export const POWER_PLANT_EQUATION = {
  fuel: 1,
  labour: LABOUR_PER_FUEL,
  text: `1 ${commodityName(MaterialType.Fuel)} makes ${LABOUR_PER_FUEL} labour`,
} as const;

/** FR-1042: the Railyard's equation: a freight car's labour, lumber and steel (FREIGHT_CAR_COST). */
export const FREIGHT_CAR_EQUATION = {
  labour: FREIGHT_CAR_COST.labour,
  inputs: [
    { types: [MaterialType.Lumber], amount: FREIGHT_CAR_COST.lumber },
    { types: [MaterialType.Steel], amount: FREIGHT_CAR_COST.steel },
  ] as EquationInput[],
  text: `${FREIGHT_CAR_COST.labour} labour + ${FREIGHT_CAR_COST.lumber} ${commodityName(MaterialType.Lumber)} + ${FREIGHT_CAR_COST.steel} ${commodityName(MaterialType.Steel)} makes a freight car`,
} as const;

/** FR-1044: the Railyard's one amount. */
export interface RailyardView {
  /** Freight cars in service: the transport capacity (FR-101). */
  inService: number;
  /** Cars ordered this turn (built at its end). */
  ordered: number;
  /** The most cars this turn: those ordered and the largest further order the engine accepts. */
  max: number;
}

/** Probing stops here: no stock holds more cars in one turn. */
const CAR_PROBE_LIMIT = 200;

/** FR-1044: the cars ordered and the most the stock and the free labour allow, as the engine judges a further order. */
export function railyardView(state: GameState, nation: Nation): RailyardView {
  const ordered = Math.max(0, nation.transportCapacityPendingIncrease ?? 0);
  let more = 0;
  while (more < CAR_PROBE_LIMIT && validateOrder(state, { kind: "changeTransportCapacity", nationId: nation.id, delta: more + 1 }).ok) more += 1;
  return { inService: nation.transportCapacity ?? 0, ordered, max: ordered + more };
}
