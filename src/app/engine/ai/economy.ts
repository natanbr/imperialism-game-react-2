// The scripted player's economy (NR-023, FR-126 to FR-131): what it ships, trains, builds, makes and
// trades each turn. Read-only planning on the player's private view; every order goes through
// `propose`, which keeps only the orders that validate in sequence (FR-016). Deterministic: fixed
// orders everywhere, no randomness.
//
// Where the points come from (score: $100 = 1 point, a capacity point = 10, a resource level = 10):
// a lumber + a steel expand a building by one capacity point (10 points; sold, the two bring about
// $600 = 6), so the industry turns its coal, iron and timber into lumber + steel pairs first; goods
// fill the 4 cargo holds for the cash that pays for level-1 development ($100 for 10 points); spare
// holds and cash buy more pairs while a pair costs less than the $1,000 its point is worth.
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import type { Tile } from "@/types/Tile";
import type { BuildingType, ProductionOutput } from "@/types/Industry";
import type { TradeAmounts, TradeCommodity } from "@/types/Market";
import { SHIPS, WARSHIPS } from "@/definisions/ships";
import { GoodsType, MaterialType, ResourceType } from "@/types/Resource";
import type { Order } from "../orders/Order";
import { nationById } from "../orders/queries";
import { BUILDING_ORDER, BUILDINGS, nextCapacity } from "@/definisions/industryBuildings";
import { FREIGHT_CAR_COST, MIGRANT_COST, RECIPES, TRAINING_COST } from "@/definisions/ResourceConversions";
import { TRADE_COMMODITIES } from "@/definisions/marketPrices";
import { SCORE_WEIGHTS } from "@/definisions/scoreWeights";
import { CONSTRUCTION_COST, DEVELOPMENT_COST } from "@/definisions/workPrices";
import { buildingOf, START_WORKERS } from "../industry/industryState";
import { planProduction, refinesOil } from "../industry/productionPlan";
import { GRADES, healthyWorkers, labourTotal } from "../industry/labour";
import { marketOf, priceOf, tradeCapacityOf, tradeOrdersOf } from "../market/market";
import { marketModeOf } from "../market/partners";
import { partnerDemand, partnerSupply, planConsulate } from "./scriptedPartners";
import { councilTradeInputs, embassySaving, planInfluence, pushSaving } from "./scriptedInfluence";
import { greatPowerTradeCaps } from "./scriptedGreatPowerTrade";
import { mealNeeds, RAW_FOOD } from "../systems/foodSystem";
import { productionSystem } from "../systems/productionSystem";
import { forecastFreight, projectedFreightPlan, rawFreightSupply, transportShipments, updateNationStateWithTransportedResources } from "../systems/logisticsSystem";
import { freightAtLogistics, ownWork } from "../systems/freightForecast";
import { transportConnectivitySystem } from "../systems/transportConnectivitySystem";
import { createTurnContext } from "../turn/context";
import { turnLimitOf } from "../turn/gameOver";
import { armamentsWanted, campaignSaving, planGarrison, upkeepReserve } from "./scriptedArmy";
import { researchSaving } from "./scriptedTechnology";
import { workersKeptForCampaign } from "./scriptedWar";
import { capitalComponent, foodRailCost } from "./railPlan";
import { upkeepOf } from "../army/armies";
import { heldTilesOf } from "../overseas/holdings";
import { WorkerStatus, WorkerType } from "@/types/Workers";
import { computerSettings } from "./computerSettings";
import { WAR_FLEET_SHIP, warshipShortfall } from "./warFleet";
import { LABOUR_PER_FUEL } from "@/definisions/powerPlant";

export type Propose = (order: Order) => boolean;
type Stock = Record<string, number>;

/** Turns still to be resolved after this one (0 on the last turn). */
export const turnsAfter = (state: GameState): number => Math.max(0, turnLimitOf(state) - state.turn);

/**
 * The cash reserve of a new game (FR-128, FR-129): one depot and a level-1 job for each of the five developers. Since
 * FR-454 the reserve follows what the civilians need soon (`cashReserve`); this is its value while the engineer is free
 * to start a depot, and a nation with an army keeps it (FR-213's recruit floor).
 */
export const CASH_RESERVE = CONSTRUCTION_COST.depot + 5 * DEVELOPMENT_COST[1];

/** The most one rail section costs (swamp, mountains): kept while a depot is being built or joined (FR-454). */
const RAIL_RESERVE = 300;
const DEVELOPERS: readonly WorkerType[] = [WorkerType.Farmer, WorkerType.Rancher, WorkerType.Forester, WorkerType.Miner, WorkerType.Driller];

/** FR-454: one level-one job for each of the nation's developers on its land. */
export function developerReserve(ownTiles: Tile[], nationId: string): number {
  const developers = ownTiles.reduce((n, t) => n + t.workers.filter((w) => w.nationId === nationId && DEVELOPERS.includes(w.type)).length, 0);
  return developers * DEVELOPMENT_COST[1];
}

/**
 * FR-454: the cash the civilians need soon, kept from bids and the pairs-first run (FR-128, FR-129) and, without an
 * army, from training (FR-460): a level-1 job ($100) for each developer, plus a depot's price while the engineer is
 * free to start one (no depot being built, every built depot joined to the capital), else one rail section. Cash beyond
 * it buys lumber + steel pairs instead of lying idle until the next depot. A new game keeps CASH_RESERVE; so does a
 * nation with an army (FR-213, FR-274).
 */
export function cashReserve(state: GameState, nationId: string): number {
  // FR-920: the level's recruit floor (Normal $2,500, Easy $2,750, Hard $2,000 since tuning 1)
  // FR-942: plus the push's embassy before the last meeting (computer nations, `pushSaving`)
  if (upkeepOf(state, nationId) > 0) {
    return Math.max(CASH_RESERVE, computerSettings(state, nationId).garrison.treasuryFloor) + pushSaving(state, nationId);
  }
  const own = state.map.tiles.flat().filter((t) => t.ownerNationId === nationId);
  const component = capitalComponent(state, nationId);
  const depotWork = own.some((t) => t.constructionJob?.kind === "depot" || (!!t.depot && !component.has(`${t.x},${t.y}`)));
  // FR-638: a Miner or Driller on a held tile (FR-634) still needs its next job's price
  return developerReserve([...own, ...heldTilesOf(state, nationId)], nationId) + (depotWork ? RAIL_RESERVE : CONSTRUCTION_COST.depot);
}

/**
 * FR-940: on a level whose row sells in a crunch (`garrison.crunchSales`: Easy and Hard; FR-987: Normal in its last
 * `garrison.endgameCrunchTurns`, 16), a computer nation pays an army (upkeep above 0) and its treasury does not hold
 * that upkeep for every turn left, this one included: without sales its regiments would go unpaid before the last turn
 * (FR-497). Never on a world without armies (two-islands, FR-125),
 * and never for a person's nation (FR-943), so the frozen human policies of the sims play as before.
 */
export function cashCrunch(state: GameState, nationId: string): boolean {
  const nation = nationOf(state, nationId);
  const upkeep = upkeepOf(state, nationId);
  const { crunchSales, endgameCrunchTurns } = computerSettings(state, nationId).garrison;
  // FR-987: on a level without crunch sales, in its last `endgameCrunchTurns` turns only
  return (crunchSales || turnsAfter(state) < endgameCrunchTurns) && upkeep > 0
    && nation.treasury < upkeep * (turnsAfter(state) + 1);
}

/** Untrained to trained gives 1 more labour a turn from next turn on; trained to expert 2 more (FR-130). */
export const TRAIN_MIN_TURNS = 3;
export const EXPERT_MIN_TURNS = 8;

/** A freight car costs a lumber + steel pair (one capacity point) and 2 labour: none in the last turns (FR-127). */
export const CAR_MIN_TURNS = 8;

/** A lumber + steel pair expands one capacity point: worth buying while both cost less than its points (FR-128). */
export const PAIR_VALUE = SCORE_WEIGHTS.pointsPerCapacity * SCORE_WEIGHTS.dollarsPerPoint;

const nationOf = (state: GameState, nationId: string): Nation => nationById(state, nationId)!;
/** Start putting materials aside when a phase fills the fleet. Three full phases justify the order itself. */
function fullTradePhases(state: GameState, nationId: string): number {
  if (!state.provinces.length) return 0;
  const marine = nationOf(state, nationId).merchantMarine;
  if (marine.pendingShips?.indiaman || (marine.lastShipOrderTurn !== undefined && state.turn - marine.lastShipOrderTurn < 4)) return 0;
  return (marine.tradeHistory ?? []).filter(phase => phase.holds > 0 && phase.used === phase.holds).length;
}
export function saveShipMaterials(state: GameState, nationId: string): boolean {
  if (nationOf(state, nationId).controller !== "scripted") return false;
  // Unmatched partner bids can leave a small fleet idle again before its mills finish the hull.
  // World-market orders always settle, so the existing cargo history is enough there.
  return fullTradePhases(state, nationId) >= (marketModeOf(state) === "partners" ? 1 : 3);
}
const mouthsOf = (nation: Nation): number => {
  const { untrained, trained, expert } = nation.industry.workers;
  return untrained + trained + expert;
};
const capacityOf = (nation: Nation, building: BuildingType): number => {
  const { capacity, pendingCapacity } = buildingOf(nation, building);
  return capacity + pendingCapacity;
};

/**
 * The whole economy of one turn, in the order the orders must be given. The garrison's recruit (FR-213) comes right
 * after the standing orders are cleared, so its worker is free before training and the run take the labour.
 */
export function planEconomy(view: () => GameState, nationId: string, propose: Propose): void {
  const baseFreight = planTransport(view(), nationId, propose);
  clearStandingOrders(view(), nationId, propose);
  // FR-1034: the Power Plant's fuel first, so the training and the run plan on its labour
  planPowerPlant(view, nationId, propose);
  // FR-1014, FR-1015: the war fleet's Frigate before the recruit, from the armaments beyond the garrison's (FR-213)
  planWarships(view(), nationId, propose);
  planGarrison(view, nationId, propose);
  planTraining(view, nationId, propose);
  if (fullTradePhases(view(), nationId) >= 3) {
    propose({ kind: "setShipyard", nationId, ship: "indiaman", count: 1 });
  }
  if (!saveShipMaterials(view(), nationId)) planFreightCars(view, nationId, propose);
  planExpansion(view, nationId, propose);
  proposeRun(view, nationId, propose);
  const workforce = view();
  const replaceWorker = migrantsWanted(workforce, nationId) > 0;
  if (replaceWorker) planMigrant(workforce, nationId, baseFreight, propose);
  planTrade(view, nationId, propose);
  if (!replaceWorker) planOptionalMigrant(workforce, view(), nationId, baseFreight, propose);
}

// --- transport (FR-127) ---------------------------------------------------------------------

/**
 * Units worth shipping this turn, in priority order: the meal's raw food that the warehouse lacks
 * (keeping one meal in stock), plus one canned-food batch's while the cans are fewer than the
 * workers; the steel mill's coal and iron (the scarcer in stock first), the lumber mill's timber,
 * the textile mill's cotton and wool, each up to two turns of its mill at full capacity.
 */
export function shippingWants(
  state: GameState, nationId: string, gathered = rawFreightSupply(state, nationId)
): [string, number][] {
  const nation = nationOf(state, nationId);
  const stock = nation.warehouse as Stock;
  const mouths = mouthsOf(nation);
  const needs = mealNeeds(mouths);
  const canning = (stock[MaterialType.CannedFood] ?? 0) < mouths;
  const batch = (type: ResourceType) =>
    canning ? (RECIPES[MaterialType.CannedFood].inputs.find((input) => input.types.includes(type))?.amount ?? 0) : 0;
  const food = (type: ResourceType, need: number): [string, number] => {
    const want = need + batch(type);
    return [type, Math.max(0, Math.min(want, need + want - (stock[type] ?? 0)))];
  };
  const input = (type: ResourceType, perTurn: number): [string, number] => [
    type,
    Math.max(0, Math.min(gathered[type] ?? 0, 2 * perTurn - (stock[type] ?? 0))),
  ];
  const steelCap = capacityOf(nation, "steelMill");
  const fibreUse = 2 * capacityOf(nation, "textileMill");
  const ores = [input(ResourceType.Coal, steelCap), input(ResourceType.IronOre, steelCap)].sort(
    (a, b) => (stock[a[0]] ?? 0) - (stock[b[0]] ?? 0)
  );
  return [
    food(ResourceType.Grain, needs.grain),
    food(ResourceType.Fruit, needs.fruit),
    food(ResourceType.Livestock, needs.meat),
    ...ores,
    input(ResourceType.Timber, 2 * capacityOf(nation, "lumberMill")),
    input(ResourceType.Cotton, fibreUse),
    input(ResourceType.Wool, fibreUse),
  ];
}

type Offers = ReturnType<typeof forecastFreight>["offers"];

/**
 * The scripted transport plan since FR-389 (a set amount is exact, an absent commodity automatic), for `capacity` cars
 * and the `collected` units: each commodity with a want is set, in the wants' order, to the larger of its want and what
 * the rule from before FR-389 (the wants first, then the cars left filled in tile order) ships of it; every other
 * commodity stays automatic and takes the cars left in tile order. The logistics phase then ships what that rule
 * shipped. FR-628: after the wants, the cars left go to the individual town `offers` in province and chain order (West's
 * Furniture before East's Lumber), then to the raw fill.
 * Only the chosen town units enter the commodity-level Order.
 */
export function priorityPlan(
  capacity: number, collected: Stock, wants: readonly (readonly [string, number])[], offers: Offers = [],
): Record<string, number> {
  return schedule(capacity, collected, wants, offers).plan;
}

/**
 * `priorityPlan`'s rule, with the `meal` units loaded before the wants, and what it ships. A reserved commodity is set
 * to exactly what it ships: a larger set amount would let the logistics phase, which serves set amounts in plan order,
 * take a car the schedule gave to a later want. `guardMeal` turns this into the Order for a settlement that collects
 * other food than the forecast.
 */
function schedule(
  capacity: number, collected: Stock, wants: readonly (readonly [string, number])[], offers: Offers, meal: Stock = {},
): { plan: Record<string, number>; shipped: Stock } {
  const shipped: Stock = {};
  let used = 0;
  const ship = (res: string, wanted: number) => {
    const units = Math.max(0, Math.min(wanted, (collected[res] ?? 0) - (shipped[res] ?? 0), capacity - used));
    if (units <= 0) return;
    shipped[res] = (shipped[res] ?? 0) + units;
    used += units;
  };
  const wanted = wants.map(([res, want]) => [res, Math.floor(want) || 0] as const).filter(([, want]) => want > 0);
  for (const [res, units] of Object.entries(meal)) ship(res, units);
  for (const [res, want] of wanted) ship(res, want - (meal[res] ?? 0));
  const selectedTowns: Stock = {};
  for (const offer of offers) {
    for (const [res, amount] of offer.units) {
      ship(res, amount);
      if (shipped[res]) selectedTowns[res] = shipped[res];
    }
  }
  for (const [res, amount] of Object.entries(collected)) ship(res, amount);
  const plan: Stock = Object.fromEntries(Object.keys(meal).map(res => [res, shipped[res]]));
  for (const [res, want] of wanted) plan[res] = Object.hasOwn(meal, res) ? shipped[res] : Math.max(want, shipped[res] ?? 0);
  return { plan: Object.assign(plan, selectedTowns), shipped };
}

const carsOf = (state: GameState, nationId: string): number => Math.max(0, nationOf(state, nationId).transportCapacity ?? 0);

/**
 * FR-652 (FR-628 follow-up; owner decision 2026-11-27, FR-545 floor 14/24): the meal slots that the warehouse at meal
 * time leaves to this turn's freight. The stock is the one this turn's confirmed Canned Food run leaves (its inputs
 * taken) or, with no such run, the warehouse; any slot can take a can, the run's included. Only the nation's own
 * warehouse and orders are read (FR-497).
 * Only `planFinalTransport` sees a run: Food Processing forgets its orders every turn (`keepsOrders: false`) and
 * `planTransport` runs before `proposeRun`, so the first plan, which the trade's projection keeps, reads the warehouse.
 * The scripted run cans only while every slot stays covered (`planRun`), so for the computer the run decides nothing
 * today; the clause covers a run that takes the meal's own food (`tests/engine/townFreight.test.ts`).
 */
function uncoveredMeal(view: GameState, nationId: string) {
  const nation = nationOf(view, nationId);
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

/**
 * C7, owner decision Q-13 (FR-910): the meal floor that the human's 'Feed workers first' sends with its freight Order. The
 * worker meal slots (grain, fruit, meat or fish) that the warehouse at meal time leaves to this turn's freight, less
 * the cans, measured as the computer measures them (`uncoveredMeal`): 0 when the stock feeds every worker. Only the
 * nation's own warehouse and orders are read (FR-497).
 */
export function workersMealFloor(view: GameState, nationId: string): number {
  const { grain, fruit, meat, cans } = uncoveredMeal(view, nationId);
  return Math.max(0, grain + fruit + meat - cans);
}

type FreightPlan = { allocations: Stock; mealFloor?: number };

/**
 * The computer's freight plan (FR-652): `priorityPlan`, unless its shipment leaves a meal slot unfed that the collected
 * food could fill. Then the cars first carry the food of as many of those slots as the collection and cars allow (grain,
 * fruit, then livestock before fish), `priorityPlan`'s rule fills the cars left, and `guardMeal` gives the Order a meal
 * floor so that a settlement collecting other food than the forecast still feeds the workers first. Trap (Task 60,
 * measured): reserving even when the normal shipment and the cans already covered the meal displaced the mills' freight;
 * FR-545 fell 15 -> 13 of 24 and FR-489 24 -> 23 of 24.
 * `base` is `priorityPlan`'s allocations; it is `allocations` itself when nothing is reserved.
 */
function planFreight(
  view: GameState, nationId: string, { collected, offers }: ReturnType<typeof forecastFreight>, rawWants: [string, number][],
): FreightPlan & { base: Stock } {
  const capacity = carsOf(view, nationId);
  const normal = schedule(capacity, collected, rawWants, offers);
  const { grain, fruit, meat, cans, hungry } = uncoveredMeal(view, nationId);
  const covers = (freight: Stock) => Math.min(grain, freight[ResourceType.Grain] ?? 0) + Math.min(fruit, freight[ResourceType.Fruit] ?? 0)
    + Math.min(meat, (freight[ResourceType.Livestock] ?? 0) + (freight[ResourceType.Fish] ?? 0));
  const fillable = Math.min(Math.max(0, grain + fruit + meat - cans), capacity, covers(collected));
  if (covers(normal.shipped) >= fillable) return { allocations: normal.plan, base: normal.plan };
  const livestock = Math.min(meat, collected[ResourceType.Livestock] ?? 0);
  const meal = transportShipments(fillable, collected, {
    [ResourceType.Grain]: grain, [ResourceType.Fruit]: fruit, [ResourceType.Livestock]: livestock, [ResourceType.Fish]: meat - livestock,
  }, []);
  const reserved = schedule(capacity, collected, rawWants, offers, meal);
  const sent = (res: string) => reserved.shipped[res] ?? 0;
  const unfed: Stock = {
    [ResourceType.Grain]: Math.max(0, grain - sent(ResourceType.Grain)),
    [ResourceType.Fruit]: Math.max(0, fruit - sent(ResourceType.Fruit)),
    [ResourceType.Livestock]: Math.max(0, meat - sent(ResourceType.Livestock) - sent(ResourceType.Fish)),
  };
  unfed[ResourceType.Fish] = unfed[ResourceType.Livestock];
  const starving = hungry > RAW_FOOD.reduce((sum, res) => sum + sent(res), 0);
  const short = Math.max(0, grain + fruit + meat - cans - covers(reserved.shipped));
  return { ...guardMeal(collected, meal, rawWants, reserved, normal.plan, unfed, short, starving), base: normal.plan };
}

const isRawFood = (res: string) => (RAW_FOOD as readonly string[]).includes(res);

/**
 * FR-652 under FR-497 (Codex task 69 and its adversarial verify): the reservation's Order for a settlement that collects
 * other food than the forecast. A rival's private order (a fleet opening or closing a port, an army taking a province)
 * or the computer's own later orders can bring more of a commodity, or less, and the computer may not foresee another
 * nation's orders. With every reserved food held to exactly its forecast shipment, Grain that a lifted blockade added did
 * not ship, and the car of a food that a new blockade kept away went to a mill's set amount: a worker starved whom
 * `priorityPlan` alone fed. A plan alone cannot prevent that, as logistics serves each commodity once, in plan order:
 * of two foods with collection left, the first must be held to its shipment, so it cannot take the car the second leaves.
 * - `mealFloor`, the raw food the plan's food entries ship on the forecast, is therefore part of the Order: when less
 *   arrives, the logistics phase tops the raw food up to it from any food left before a mill or a town takes a car, and
 *   a car still free at the end carries food left (`transportShipments`). Human and recorded Orders carry no floor.
 * - The reserved foods with collection left come first, each set to exactly its shipment. The ones the forecast ships all
 *   of follow, so more of one, if it arrives, takes a car from a want, a mill or a town, never from another reserved
 *   food. Each may take one more unit for each of its own meal slots still unfed (`unfed`, at most the slots the cans
 *   leave, `short`): a unit beyond them feeds no slot and would take a mill's car only to make a worker sick. When the
 *   forecast leaves a worker starving, it may take up to its want, as in `priorityPlan`, or `short` more: any raw food
 *   then keeps a worker alive.
 * - The wants, the mills and the towns keep `schedule`'s order and amounts.
 * - Every commodity that `priorityPlan`'s Order (`base`) sets and this one would not follows last at `base`'s amount
 *   (Codex task 70): a town good whose last forecast car the reserved food took. Unlisted, it turned automatic, and
 *   logistics loads automatic town goods (FR-628) before the end fill of raw food: when a mill's input did not arrive,
 *   both towns' Lumber took the cars it freed while the floor was already met, and a worker starved whom the base fed.
 *   So no use of a car other than raw food is looser than in `base`, and only the floor's food comes first.
 * On the forecast's supply the Order ships `shipped`: a set amount above a shipment is a food with no collection left,
 * the reserved foods' order does not change what they ship (they all fit in the cars), the top-up finds the floor met,
 * no car is free while food is left, and the commodities carried from `base` come after every car is taken.
 */
function guardMeal(
  collected: Stock, meal: Stock, rawWants: readonly (readonly [string, number])[], { plan, shipped }: { plan: Stock; shipped: Stock },
  base: Stock, unfed: Stock, short: number, starving: boolean,
): FreightPlan {
  const sent = (res: string) => shipped[res] ?? 0;
  const want = (res: string) => Math.floor(rawWants.find(([w]) => w === res)?.[1] ?? 0) || 0;
  const open = (res: string) => isRawFood(res) && (collected[res] ?? 0) <= sent(res);
  const more = (res: string) => starving ? Math.max(want(res), sent(res) + short) : sent(res) + Math.min(short, unfed[res] ?? 0);
  const reserved = Object.keys(meal);
  const order = [...reserved.filter(res => !open(res)), ...reserved.filter(open), ...Object.keys(plan).filter(res => !Object.hasOwn(meal, res))];
  const allocations: Stock = Object.fromEntries(order.map(res => [res, open(res) ? Math.max(plan[res], more(res)) : plan[res]]));
  for (const [res, limit] of Object.entries(base)) if (!Object.hasOwn(allocations, res)) allocations[res] = limit;
  return { allocations, mealFloor: order.filter(isRawFood).reduce((sum, res) => sum + sent(res), 0) };
}

const freightOrder = (nationId: string, { allocations, mealFloor }: FreightPlan): Order =>
  ({ kind: "setTransportAllocations", nationId, allocations, ...(mealFloor ? { mealFloor } : {}) });

/**
 * The first plan, on what the hubs collect now: the one the trade's projection ships (`projectTurn` runs no development).
 * It returns `priorityPlan`'s allocations when the meal reservation changed the Order, for the migrants (the can check of
 * `migrantLeavesTheMeal`; no optional migrant, `planOptionalMigrant`), and undefined when the Order is `priorityPlan`'s own.
 */
function planTransport(state: GameState, nationId: string, propose: Propose): Stock | undefined {
  const supply = forecastFreight(state, nationId);
  const plan = planFreight(state, nationId, supply, shippingWants(state, nationId, supply.collected));
  propose(freightOrder(nationId, plan));
  return plan.allocations === plan.base ? undefined : plan.base;
}

/**
 * The final plan's freight: the logistics phase's (`freightAtLogistics`) with only the jobs the nation's own workers hold
 * and no survey finishing (FR-497, `ownWork`), as its human's forecast reads it. A due job naming another nation's worker
 * comes from an edited save (Codex task 69); a survey's result, even the computer's own, is drawn only in the settlement.
 */
const finalFreight = (view: GameState, nationId: string) => freightAtLogistics(ownWork(view, nationId), nationId);

export function collectedAtLogistics(view: GameState, nationId: string): Stock {
  return finalFreight(view, nationId).collected;
}

/**
 * FR-389: the plan given again once the turn's other orders are known (scriptedPlayer, after the civilians): a rail
 * an engineer starts may finish in this turn's development phase and join a new hub, and a set amount no longer takes
 * the cars that frees. The raw wants are the turn's start's (`start`), the collection and the towns' wants (FR-628) the
 * logistics phase's (`collectedAtLogistics(view)`); the cars ordered this turn join only after the phases.
 */
export function planFinalTransport(start: GameState, view: GameState, nationId: string, propose: Propose): void {
  propose(freightOrder(nationId, planFreight(view, nationId, finalFreight(view, nationId), shippingWants(start, nationId))));
}

/** One freight car a turn while the cargo worth shipping is more than the cars carry (FR-127). */
function planFreightCars(view: () => GameState, nationId: string, propose: Propose): void {
  const state = view();
  if (turnsAfter(state) < CAR_MIN_TURNS) return;
  // Raw wants only (FR-628): FR-628 changed which freight ships first, not when a car is bought. Counting town goods
  // here would also bring back the town projection that Task 57 removed from this per-turn query.
  const wanted = shippingWants(state, nationId).reduce((sum, [, n]) => sum + n, 0);
  if (wanted > Math.max(0, nationOf(state, nationId).transportCapacity ?? 0)) propose({ kind: "changeTransportCapacity", nationId, delta: 1 });
}

// --- industry -------------------------------------------------------------------------------

/** Standing orders kept from last turn would hold labour and stock: the run is planned afresh (FR-070). */
function clearStandingOrders(state: GameState, nationId: string, propose: Propose): void {
  const nation = nationOf(state, nationId);
  for (const building of BUILDING_ORDER) {
    for (const [output, amount] of Object.entries(buildingOf(nation, building).orders)) {
      if ((amount ?? 0) > 0) propose({ kind: "setProduction", nationId, building, output: output as ProductionOutput, amount: 0 });
    }
  }
}

/**
 * FR-460: the cash training may spend. The economy plans before the civilians, so a nation without an army keeps its
 * reserve (`cashReserve`, FR-454) for them: before FR-460 a training to expert ($1,000) left the engineer $116 for a
 * rail section (two-islands seed 7, turn 25), and the depot joined a turn late. A nation with an army trains as before
 * (FR-455, FR-458: its regiments draw trained workers): keeping a reserve there too lowered FR-260's start-army scores
 * (by up to 55 points), so its engineer can still wait a turn for a section (card Q107). FR-542: either way it leaves the
 * embassy's $5,000 while one is wanted (`embassySaving`). FR-947: not the push's (`pushSaving`), which only the bids and
 * the pairs-first run keep: measured on Hard, training held for it cost the computer two Councils.
 */
const trainingCash = (state: GameState, nation: Nation): number =>
  nation.treasury - (upkeepOf(state, nation.id) > 0 ? 0 : cashReserve(state, nation.id)) - embassySaving(state, nation.id)
  // FR-988: and, on a level that saves for its campaign, the next recruit's; FR-1001: and the wanted invention's price
  - campaignSaving(state, nation.id) - researchSaving(state, nation.id);

/**
 * Training (FR-130), only on a turn whose run would use all the labour (less than 2 left, so more
 * labour would be used): as many as the paper and cash allow (`trainingCash`, FR-460), untrained first.
 */
function planTraining(view: () => GameState, nationId: string, propose: Propose): void {
  const left = turnsAfter(view());
  if (planRun(view(), nationId).labour >= 2) return;
  for (const from of ["untrained", "trained"] as const) {
    if (left < (from === "untrained" ? TRAIN_MIN_TURNS : EXPERT_MIN_TURNS)) continue;
    const nation = nationOf(view(), nationId);
    const cost = TRAINING_COST[from];
    const paper = (nation.warehouse as Stock)[MaterialType.Paper] ?? 0;
    // FR-458: the campaign's recruits keep their grade
    const free = healthyWorkers(nation.industry, from) - workersKeptForCampaign(view(), nationId, from);
    const most = Math.min(free, Math.floor(paper / cost.paper), Math.floor(trainingCash(view(), nation) / cost.cash));
    for (let n = most; n > 0; n--) if (propose({ kind: "trainWorkers", nationId, from, delta: n })) break;
  }
}

/** FR-213, FR-1018: the armaments the garrison keeps while arms are wanted (`armamentsWanted`). */
const garrisonTarget = (state: GameState, nationId: string): number => armamentsWanted(state, nationId);

/** FR-1016: the next Frigate's materials while the war fleet is short (`warshipShortfall`); undefined otherwise. */
const warshipMaterials = (state: GameState, nationId: string) =>
  warshipShortfall(state, nationId) > 0 ? WARSHIPS[WAR_FLEET_SHIP] : undefined;

/**
 * FR-1014, FR-1015: the Frigates the war fleet still wants, as many as the stock builds once this turn's commitments
 * are kept (the Indiaman's hull, the migrant's goods, the garrison's armaments), ordered on the turn its run's
 * materials are in the warehouse (FR-1016). Planned before the garrison's recruit (FR-213), whose armaments it leaves:
 * FR-1015's contest is not held back by `armsWanted`, so under a land threat with a hostile squadron offshore the
 * Frigate takes only the armaments beyond the recruit's.
 */
export function planWarships(state: GameState, nationId: string, propose: Propose): void {
  const short = warshipShortfall(state, nationId);
  if (short <= 0) return;
  const cost = WARSHIPS[WAR_FLEET_SHIP];
  const free = stockAfterCommitments(state, nationId, { keepWarship: false });
  const count = Math.min(short, ...(["lumber", "fabric", "armaments"] as const).map((r) => Math.floor(free[r] / cost[r])));
  if (count <= 0) return;
  const pending = nationById(state, nationId)?.pendingWarships?.[WAR_FLEET_SHIP] ?? 0;
  propose({ kind: "setShipyard", nationId, ship: WAR_FLEET_SHIP, count: pending + count });
}

/** The armaments the run makes first while arms are wanted (FR-213, FR-274): up to 2 in stock, within the metal works. */
const garrisonArmaments = (nation: Nation, target: number): number => {
  const short = target - (nation.warehouse[GoodsType.Armaments] ?? 0);
  return Math.max(0, Math.min(short, buildingOf(nation, "metalWorks").capacity));
};

/**
 * Materials expansion and coastal defence may spend after paid orders, standing production and protected plans.
 * FR-1016: with `keepWarship` (the default) the war fleet's next Frigate is one of those plans; its own order
 * (`planWarships`) and the relief of a threatened port (FR-557) spend it. The garrison's armaments (FR-213) are kept
 * either way.
 */
export function stockAfterCommitments(state: GameState, nationId: string, { keepWarship = true }: { keepWarship?: boolean } = {}) {
  const nation = nationOf(state, nationId);
  const { stock, made } = planProduction(nation, { refinesOil: refinesOil(state) });
  const hull = saveShipMaterials(state, nationId) ? SHIPS.indiaman : undefined;
  const warship = keepWarship ? warshipMaterials(state, nationId) : undefined;
  const migrant = nextMigrantWanted(state, nationId);
  const arms = garrisonTarget(state, nationId) + (warship?.armaments ?? 0);
  // Scheduled batches have already taken their inputs from stock. Reserve inputs only for the unfilled plan.
  const furniture = migrant && !made.furniture ? RECIPES[GoodsType.Furniture].inputs[0].amount : 0;
  const clothing = migrant && !made.clothing ? RECIPES[GoodsType.Clothing].inputs[0].amount : 0;
  const armsToMake = Math.max(0, garrisonArmaments(nation, arms) - (made.armaments ?? 0));
  // Unbuilt cars refund their cost at resolution. An order now can spend only what is already in the warehouse.
  const free = (resource: MaterialType | GoodsType, reserved: number) =>
    Math.max(0, Math.min(nation.warehouse[resource] ?? 0, (stock[resource] ?? 0) - reserved));
  return {
    lumber: free(MaterialType.Lumber, (hull?.lumber ?? 0) + (warship?.lumber ?? 0) + furniture),
    fabric: free(MaterialType.Fabric, (hull?.fabric ?? 0) + (warship?.fabric ?? 0) + clothing),
    steel: free(MaterialType.Steel, armsToMake * RECIPES[GoodsType.Armaments].inputs[0].amount),
    armaments: free(GoodsType.Armaments, arms),
  };
}

/** The lumber + steel pairs the labour can make a turn (4 labour a pair). */
const pairsLabourAllows = (state: GameState, nationId: string): number =>
  Math.floor(planLabour(state, nationId) / (RECIPES[MaterialType.Lumber].labour + RECIPES[MaterialType.Steel].labour));

/**
 * FR-1033 (D2, T-012): the labour its plan counts: the workers' (`labourTotal`) and, on a level with
 * `workforce.powerPlant`, the Power Plant's, 1 per Fuel the standing order burns from the stock (FR-686, as
 * `planProduction` burns it). Without the knob (BEFORE_TUNING, FR-943) the workers' alone, as before D2.
 */
export function planLabour(state: GameState, nationId: string): number {
  const nation = nationOf(state, nationId);
  const workers = labourTotal(nation.industry);
  const plant = nation.industry.powerPlant;
  if (!plant || !computerSettings(state, nationId).workforce.powerPlant) return workers;
  const fuel = (nation.warehouse as Stock)[MaterialType.Fuel] ?? 0;
  return workers + Math.max(0, Math.min(plant.fuel, plant.capacity, fuel)) * LABOUR_PER_FUEL;
}

/**
 * FR-1034 (D2, T-012): with a Power Plant in service (on a level with `workforce.powerPlant`), it burns the Fuel in stock
 * its run is short of labour for, up to the plant's capacity: the labour the run would use with no limit, less the
 * workers'. The order is standing, so it is set only when it changes (a lower one may be refused while the labour is
 * committed, FR-686; then the old one stands).
 */
function planPowerPlant(view: () => GameState, nationId: string, propose: Propose): void {
  const state = view();
  const nation = nationOf(state, nationId);
  const plant = nation.industry.powerPlant;
  if (!plant || plant.capacity <= 0 || !computerSettings(state, nationId).workforce.powerPlant) return;
  const workers = labourTotal(nation.industry);
  const unlimited = 1_000_000;
  const wanted = unlimited - planRun(state, nationId, unlimited).labour;
  const stock = Math.floor((nation.warehouse as Stock)[MaterialType.Fuel] ?? 0);
  const fuel = Math.max(0, Math.min(plant.capacity, stock, Math.ceil((wanted - workers) / LABOUR_PER_FUEL)));
  if (fuel !== plant.fuel) propose({ kind: "setPowerPlant", nationId, fuel });
}

/**
 * Every lumber + steel pair in stock becomes capacity (FR-126): first the steel and lumber mills,
 * while they are smaller than the pairs the labour can make, then the building whose next step is
 * cheapest (ties to the smaller building, then production order: a point scores the same anywhere,
 * so the factories grow evenly). The refinery needs Oil Drilling and is skipped. Under an army threat
 * the steel of the garrison's armaments stays out (FR-213: the run makes them first).
 */
function planExpansion(view: () => GameState, nationId: string, propose: Propose): void {
  const capped = BUILDING_ORDER.filter((b) => !BUILDINGS[b].unlimited && !BUILDINGS[b].needsOilDrilling);
  const { lumber, steel } = stockAfterCommitments(view(), nationId);
  let pairs = Math.min(lumber, steel);
  for (let guard = 0; guard < 64; guard++) {
    const nation = nationOf(view(), nationId);
    const target = pairsLabourAllows(view(), nationId);
    const steps = capped
      .map((building) => {
        const size = capacityOf(nation, building);
        const cost = nextCapacity(BUILDINGS[building].kind, size) - size;
        const mill = building === "steelMill" || building === "lumberMill";
        return { building, size, cost, first: mill && size < target ? 0 : 1 };
      })
      .filter((step) => step.cost <= pairs)
      .sort((a, b) => a.first - b.first || a.cost - b.cost || a.size - b.size);
    const expanded = steps.find(({ building }) => propose({ kind: "expandBuilding", nationId, building }));
    if (!expanded) return;
    pairs -= expanded.cost;
  }
}

interface Run {
  /** Labour left unused. */
  labour: number;
  stock: Stock;
  room: Partial<Record<BuildingType, number>>;
  made: Partial<Record<ProductionOutput, number>>;
}

/** Makes up to `units` of `output` within the run's labour, room and stock; returns what it made. */
function make(run: Run, output: ProductionOutput, units: number): number {
  const recipe = RECIPES[output];
  const building = recipe.building as BuildingType;
  const unlimited = BUILDINGS[building].unlimited;
  const room = unlimited ? Infinity : (run.room[building] ?? 0);
  const inStock = Math.min(
    ...recipe.inputs.map((input) => Math.floor(input.types.reduce((sum, t) => sum + (run.stock[t] ?? 0), 0) / input.amount))
  );
  const batches = Math.max(0, Math.min(Math.floor(Math.min(units, room) / recipe.batch), Math.floor(run.labour / recipe.labour), inStock));
  if (batches <= 0) return 0;
  // A mixed input (cotton or wool) is taken from the larger stock first, as the production phase does.
  for (const input of recipe.inputs) {
    let remaining = batches * input.amount;
    for (const type of [...input.types].sort((a, b) => (run.stock[b] ?? 0) - (run.stock[a] ?? 0))) {
      const take = Math.min(run.stock[type] ?? 0, remaining);
      run.stock[type] = (run.stock[type] ?? 0) - take;
      remaining -= take;
    }
  }
  run.labour -= batches * recipe.labour;
  if (!unlimited) run.room[building] = room - batches * recipe.batch;
  run.made[output] = (run.made[output] ?? 0) + batches * recipe.batch;
  return batches * recipe.batch;
}

/**
 * FR-455: the labour one turn of what the hubs gather needs (the transport screen's figures): a timber
 * (half a lumber), a coal + iron ore pair (a steel) 2, a cotton or wool 1 for its half fabric and 1/2 for its quarter
 * clothing. The start stock is left out: it is spent within a few turns whatever the labour.
 */
export function hubLabourNeed(state: GameState, nationId: string): number {
  const gathered = rawFreightSupply(state, nationId);
  const of = (type: ResourceType) => gathered[type] ?? 0;
  const steel = Math.min(of(ResourceType.Coal), of(ResourceType.IronOre)) * RECIPES[MaterialType.Steel].labour;
  const timber = (of(ResourceType.Timber) / RECIPES[MaterialType.Lumber].inputs[0].amount) * RECIPES[MaterialType.Lumber].labour;
  const fibre = of(ResourceType.Cotton) + of(ResourceType.Wool);
  const fabric = fibre / RECIPES[MaterialType.Fabric].inputs[0].amount;
  const clothing = fabric / RECIPES[GoodsType.Clothing].inputs[0].amount;
  return steel + timber + fabric * RECIPES[MaterialType.Fabric].labour + clothing * RECIPES[GoodsType.Clothing].labour;
}

/**
 * Paper next turn's training can use: one per untrained worker, two per trained one (when it still pays). FR-455: none
 * while the workers' labour covers what the hubs gather a turn (`hubLabourNeed`): more labour would then stand idle,
 * and the paper only takes the lumber mill's timber from lumber (measured: the 10 start timber made into paper on turns
 * 1 and 2 cost 4 lumber + steel pairs by turn 15). A nation with an army trains as before: its regiments draw trained
 * workers (the campaign's Cuirassiers, FR-274), so there training pays beyond the labour.
 */
function paperWanted(state: GameState, nation: Nation): number {
  if (upkeepOf(state, nation.id) === 0 && hubLabourNeed(state, nation.id) <= planLabour(state, nation.id)) return 0;
  const left = turnsAfter(state) - 1;
  const { industry } = nation;
  let want = 0;
  if (left >= TRAIN_MIN_TURNS) want += (industry.workers.untrained - industry.training.untrained) * TRAINING_COST.untrained.paper;
  if (left >= EXPERT_MIN_TURNS) want += (industry.workers.trained + industry.training.untrained) * TRAINING_COST.trained.paper;
  return Math.max(0, want - ((nation.warehouse as Stock)[MaterialType.Paper] ?? 0));
}

/**
 * This turn's run on the current plan (FR-129; nothing is ordered), by priority: under an army threat
 * the armaments the garrison recruits with, up to 2 in stock (FR-213); canned food while
 * the cans are fewer than the workers; while a migrant is wanted next turn (FR-485) a clothing and a furniture for him
 * and the fabric of the clothing after; paper for next turn's training; then the pairs and the goods,
 * the goods first while the treasury is below the reserve (`cashReserve`, FR-454); last, canned food from raw food above a
 * meal. Pairs: lumber + steel, the scarcer one first, so the pairs stay even. Goods for the holds
 * from stock the pairs do not need: clothing, furniture from unpaired lumber, and fabric and spare
 * lumber for next turn's goods. On the last turn nothing is made: it would be neither used nor sold.
 * `labour` replaces the workers' labour (FR-486's measure runs it with unlimited labour).
 */
export function planRun(state: GameState, nationId: string, labour = planLabour(state, nationId)): Run {
  const nation = nationOf(state, nationId);
  const stock = { ...(nation.warehouse as Stock) };
  const room: Run["room"] = {};
  for (const building of BUILDING_ORDER) room[building] = buildingOf(nation, building).capacity;
  const cars = Math.max(0, Math.floor(nation.transportCapacityPendingIncrease ?? 0));
  const run: Run = { labour: labour - cars * FREIGHT_CAR_COST.labour, stock, room, made: {} };
  const left = turnsAfter(state);
  if (left === 0) return run;

  const mouths = mouthsOf(nation);
  const needs = mealNeeds(mouths);
  const aboveMeal = (): boolean =>
    (stock[ResourceType.Grain] ?? 0) >= needs.grain + 2 &&
    (stock[ResourceType.Fruit] ?? 0) >= needs.fruit + 1 &&
    (stock[ResourceType.Livestock] ?? 0) >= needs.meat + 1;
  const start = { ...stock };
  const have = (type: string) => (stock[type] ?? 0) + (run.made[type as ProductionOutput] ?? 0);

  // FR-213: under a threat the run first makes the garrison's armaments, up to 2 in stock
  make(run, GoodsType.Armaments, garrisonArmaments(nation, garrisonTarget(state, nationId)));
  if (saveShipMaterials(state, nationId)) {
    // A full fleet competes with expansion for lumber and with the clothing factory for fabric.
    // Reserve this hull's stock and run the mills for its shortfall before those uses.
    for (const material of [MaterialType.Lumber, MaterialType.Fabric] as const) {
      const target = SHIPS.indiaman[material];
      make(run, material, Math.max(0, target - (stock[material] ?? 0)));
      stock[material] = Math.max(0, (stock[material] ?? 0) - target);
    }
  }
  while (have(MaterialType.CannedFood) < mouths && aboveMeal() && make(run, MaterialType.CannedFood, 2) > 0);
  if (nextMigrantWanted(state, nationId)) {
    // FR-485: made this turn, in the warehouse for next turn's migrant (goods made this turn are not offered)
    make(run, GoodsType.Clothing, 1);
    make(run, GoodsType.Furniture, 1);
    make(run, MaterialType.Fabric, RECIPES[GoodsType.Clothing].inputs[0].amount - (stock[MaterialType.Fabric] ?? 0) - (run.made[MaterialType.Fabric] ?? 0));
  }
  // FR-1016: then the war fleet's next Frigate: its armaments beside the garrison's, its lumber and fabric kept from
  // expansion and goods as the Indiaman's are above (after the migrant's goods, FR-485)
  const warship = warshipMaterials(state, nationId);
  if (warship) {
    make(run, GoodsType.Armaments, garrisonArmaments(nation, garrisonTarget(state, nationId) + warship.armaments) - (run.made[GoodsType.Armaments] ?? 0));
    for (const material of [MaterialType.Lumber, MaterialType.Fabric] as const) {
      make(run, material, Math.max(0, warship[material] - (stock[material] ?? 0)));
      stock[material] = Math.max(0, (stock[material] ?? 0) - warship[material]);
    }
  }
  make(run, MaterialType.Paper, paperWanted(state, nation));

  const pairs = () => {
    for (let guard = 0; guard < 256; guard++) {
      const first = have(MaterialType.Steel) <= have(MaterialType.Lumber) ? MaterialType.Steel : MaterialType.Lumber;
      if (make(run, first, 1) > 0) continue;
      // The scarcer one (steel when even) cannot be made: one more of the other would have no pair.
      return;
    }
  };
  // FR-940: short of its army's pay to the last turn, it makes goods of every lumber and steel it holds (furniture and
  // hardware the minors buy) before any pair, so its sales pay the regiments instead of its capacity growing
  const crunch = cashCrunch(state, nationId);
  const goods = () => {
    make(run, GoodsType.Clothing, Infinity);
    // A furniture takes 2 lumber: only lumber with no steel to pair with is spent (FR-140); all of it in a cash crunch.
    const unpaired = (start[MaterialType.Lumber] ?? 0) - (crunch ? 0 : (start[MaterialType.Steel] ?? 0));
    make(run, GoodsType.Furniture, Math.max(0, Math.floor(unpaired / RECIPES[GoodsType.Furniture].inputs[0].amount)));
    if (crunch) make(run, GoodsType.Hardware, Infinity);
    if (left < 2) return;
    make(run, MaterialType.Fabric, 2 * capacityOf(nation, "clothingFactory") - (stock[MaterialType.Fabric] ?? 0));
    const spareLumber = have(MaterialType.Lumber) - have(MaterialType.Steel);
    make(run, MaterialType.Lumber, 2 * capacityOf(nation, "furnitureFactory") - spareLumber);
  };
  if (nation.treasury < cashReserve(state, nationId)) {
    goods();
    pairs();
  } else {
    pairs();
    goods();
  }
  while (aboveMeal() && make(run, MaterialType.CannedFood, 2) > 0);
  return run;
}

function proposeRun(view: () => GameState, nationId: string, propose: Propose): void {
  const run = planRun(view(), nationId);
  for (const building of BUILDING_ORDER) {
    for (const output of BUILDINGS[building].outputs) {
      const amount = run.made[output] ?? 0;
      const batch = RECIPES[output].batch;
      for (let n = amount; n > 0; n -= batch) if (propose({ kind: "setProduction", nationId, building, output, amount: n })) break;
    }
  }
}

// --- workforce (FR-485, FR-486; card Q116 (b)) ---------------------------------------------------

/** A migrant only while at least this many turns follow: he joins after this turn's meal and works from next turn on. */
export const MIGRANT_MIN_TURNS = 3;

/** A new game's workforce (START_WORKERS: 7), what FR-485 keeps. */
const START_WORKFORCE = GRADES.reduce((n, grade) => n + START_WORKERS[grade], 0);

/** Healthy workers (not sick; a worker in training is back next turn) and the migrants ordered this turn. */
const workforceOf = (nation: Nation): number =>
  GRADES.reduce((n, grade) => n + nation.industry.workers[grade] - nation.industry.sick[grade], 0) + nation.industry.recruits;

const hasMigrantGoods = (nation: Nation): boolean =>
  Object.entries(MIGRANT_COST).every(([commodity, each]) => ((nation.warehouse as Stock)[commodity] ?? 0) >= (each ?? 0));

/**
 * FR-485: the workers it is short of a new game's workforce (its regiments took them, FR-455), on a world with provinces;
 * always 0 on a world without (FR-498: two-islands play does not move).
 */
export function migrantsWanted(state: GameState, nationId: string): number {
  if (state.provinces.length === 0) return 0;
  return Math.max(0, START_WORKFORCE - workforceOf(nationOf(state, nationId)));
}

/** FR-485: one more migrant is wanted after this turn's (if its goods are in stock now), with the turns to use him. */
function nextMigrantWanted(state: GameState, nationId: string): boolean {
  if (turnsAfter(state) < MIGRANT_MIN_TURNS + 1) return false;
  const now = hasMigrantGoods(nationOf(state, nationId)) ? 1 : 0;
  return migrantsWanted(state, nationId) - now > 0;
}

/**
 * M13 T-15 (FR-485, FR-040): a migrant leaves the cans this turn's meal needs: the meal slots that the raw food in the
 * warehouse at meal time (after this turn's run and shipment, `projectTurn`) does not cover take a can each. Measured
 * before it: FR-260 seed 2, turn 18, the migrant took the one can and a worker fell sick.
 * FR-652 under FR-485 (Codex task 71, owner decision 2026-11-29): when the meal reservation changed the first freight
 * Order, the can must be spare under `priorityPlan`'s shipment (`baseFreight`) as well as under the Order in force. The
 * reservation's forecast can see more food arrive than the settlement brings (a rival Frigate closing a port), and the
 * migrant then spent the last can of a worker whom the base, which kept the can, fed.
 */
function migrantLeavesTheMeal(state: GameState, nationId: string, baseFreight?: Stock): boolean {
  const needs = mealNeeds(mouthsOf(nationOf(state, nationId)));
  const leaves = (atMeal: Stock) => {
    const short = (need: number, ...types: ResourceType[]) => Math.max(0, need - types.reduce((n, t) => n + (atMeal[t] ?? 0), 0));
    const cans = short(needs.grain, ResourceType.Grain) + short(needs.fruit, ResourceType.Fruit) + short(needs.meat, ResourceType.Livestock, ResourceType.Fish);
    return (atMeal[MaterialType.CannedFood] ?? 0) - (MIGRANT_COST[MaterialType.CannedFood] ?? 0) >= cans;
  };
  return leaves(projectTurn(state, nationId).next) && (!baseFreight || leaves(projectTurn(state, nationId, baseFreight).next));
}

const cappedRoom = (run: Run): number => BUILDING_ORDER.filter((b) => !BUILDINGS[b].unlimited).reduce((n, b) => n + (run.room[b] ?? 0), 0);

/**
 * FR-486: the capacity points this turn's run (`planRun`) leaves idle for want of labour: the room of the capped
 * buildings it would fill from its stock with unlimited labour, less what it fills with the labour it has.
 */
export const idleForWantOfLabour = (state: GameState, nationId: string): number =>
  cappedRoom(planRun(state, nationId)) - cappedRoom(planRun(state, nationId, Infinity));

/**
 * FR-485, FR-486: the migrant must leave the meal's cans and have at least MIGRANT_MIN_TURNS to work.
 * FR-485 replacement workers get their goods before this turn's offers.
 */
function planMigrant(state: GameState, nationId: string, baseFreight: Stock | undefined, propose: Propose): void {
  if (turnsAfter(state) >= MIGRANT_MIN_TURNS && migrantLeavesTheMeal(state, nationId, baseFreight)) propose({ kind: "recruitWorkers", nationId, delta: 1 });
}

/**
 * FR-486: a worker to staff idle mills gets only goods surplus to this turn's partners, including a new consulate.
 * FR-652 under FR-486 (Codex task 72, owner decision 2026-11-29): none on a turn whose first freight Order the meal
 * reservation changed (`baseFreight`). The trade plan reads the projection of that Order, so the reservation also changes
 * the consulate, the sales and the partners' demand that decide whether the goods are spare: in Codex's case `priorityPlan`'s
 * plan opened a second consulate and sold all three Clothing and Furniture, the reservation's kept the first and sold two,
 * and its migrant spent the last can of a worker who starved when a rival's Frigate closed the port. The reservation fires
 * only when the normal shipment leaves a meal slot unfed, so on such a turn the can stays with the workers.
 * Rejected: approving the migrant only when a second trade plan under `priorityPlan`'s freight approves it too. It needs the
 * scripted player's own acceptance of each Order (the upkeep guard, a policy's veto) inside the economy and holds only while
 * no step before the trade reads the freight Order. Measured, neither ordered an optional migrant on any of 1,001 such turns
 * of played games (FR-652); with no cash the base's own plan orders one, and its migrant starves that worker too.
 */
function planOptionalMigrant(beforeTrade: GameState, afterTrade: GameState, nationId: string, baseFreight: Stock | undefined, propose: Propose): void {
  if (baseFreight || beforeTrade.provinces.length === 0 || marketModeOf(beforeTrade) !== "partners" || turnsAfter(beforeTrade) < MIGRANT_MIN_TURNS) return;
  const nation = nationOf(beforeTrade, nationId);
  // FR-920: the level's `workforce.migrantIdleCapacity` (Normal 4) idle capacity points call for a migrant
  if (nation.industry.recruits > 0 || idleForWantOfLabour(beforeTrade, nationId) < computerSettings(beforeTrade, nationId).workforce.migrantIdleCapacity) return;
  const stock = nation.warehouse as Stock;
  const demand = partnerDemand(afterTrade, nationId);
  const spare = Object.entries(MIGRANT_COST).every(([c, each]) => (stock[c] ?? 0) - (demand[c as TradeCommodity] ?? 0) >= (each ?? 0));
  if (spare) planMigrant(afterTrade, nationId, undefined, propose);
}

// --- world market (FR-128) ------------------------------------------------------------------

/**
 * The stock that this turn's production leaves untouched now (`leftNow`) and the warehouse once this
 * turn's shipment is in (`next`, what next turn starts with before trade), from a run of the
 * production and transport phases on the plan; nothing is kept. A `plan` other than the one in force ships with no meal
 * floor (`mealFloorOf`).
 */
function projectTurn(state: GameState, nationId: string, plan?: Stock): { leftNow: Stock; next: Stock } {
  const made: Stock = {};
  const ctx = createTurnContext({
    turn: state.turn,
    emit: (e) => {
      if (e.type === "goods-produced" && e.nationId === nationId) made[e.output] = (made[e.output] ?? 0) + e.amount;
    },
  });
  const produced = productionSystem(state, ctx);
  const after = nationOf(produced, nationId).warehouse as Stock;
  const leftNow = Object.fromEntries(Object.entries(after).map(([key, n]) => [key, n - (made[key] ?? 0)]));
  const connected = transportConnectivitySystem(produced, ctx);
  const nation = nationOf(connected, nationId);
  const { shipments } = projectedFreightPlan(connected, nationId, carsOf(connected, nationId), plan);
  return { leftNow, next: updateNationStateWithTransportedResources(nation, shipments).warehouse };
}

/**
 * What next turn's run may use, kept from the holds: all lumber and steel (pairs) and paper
 * (training), a meal of canned food, and one full run of the mills (coal and iron only as far as
 * they pair with each other). Goods are all sold, except under an army threat the garrison's 2
 * armaments (FR-213). On the last turn nothing is kept: stock is not scored.
 */
function nextUseOf(state: GameState, nationId: string, next: Stock): Stock {
  if (turnsAfter(state) === 0) return {};
  const nation = nationOf(state, nationId);
  const steelCap = capacityOf(nation, "steelMill");
  const fibreUse = 2 * capacityOf(nation, "textileMill");
  const ore = (other: ResourceType) => Math.min(steelCap, next[other] ?? 0);
  return {
    [GoodsType.Armaments]: garrisonTarget(state, nationId),
    [MaterialType.Lumber]: Infinity,
    [MaterialType.Steel]: Infinity,
    [MaterialType.Paper]: Infinity,
    [MaterialType.CannedFood]: mouthsOf(nation),
    [MaterialType.Fabric]: 2 * capacityOf(nation, "clothingFactory"),
    [ResourceType.Coal]: ore(ResourceType.IronOre),
    [ResourceType.IronOre]: ore(ResourceType.Coal),
    [ResourceType.Timber]: 2 * capacityOf(nation, "lumberMill"),
    [ResourceType.Cotton]: fibreUse,
    [ResourceType.Wool]: fibreUse,
  };
}

/** The goods the minors buy (FR-184); in "partners" the scripted player offers only these (FR-245 (c)). */
const MINOR_GOODS: readonly TradeCommodity[] = [GoodsType.Clothing, GoodsType.Furniture, GoodsType.Hardware];

/**
 * FR-245 (b): the raw inputs next turn's run lacks, each up to one turn of its mill at capacity: timber for the
 * lumber mill, coal and iron ore for the steel mill (the inputs of a lumber + steel pair, worth buying while
 * 2 timber + 1 coal + 1 iron ore cost less than PAIR_VALUE), and cotton for the textile mill (wool counts as
 * cotton; while the 4 units of a clothing cost less than a clothing). Not in the last 2 turns: what arrives
 * next turn is made into steel and lumber the turn after.
 */
function rawWants(state: GameState, nationId: string, next: Stock): TradeAmounts {
  if (turnsAfter(state) < 2) return {};
  const nation = nationOf(state, nationId);
  const market = marketOf(state);
  const price = (c: TradeCommodity) => priceOf(market, c);
  const short = (need: number, have: number) => Math.max(0, need - have);
  const wants: TradeAmounts = {};
  if (2 * price(ResourceType.Timber) + price(ResourceType.Coal) + price(ResourceType.IronOre) < PAIR_VALUE) {
    const steelCap = capacityOf(nation, "steelMill");
    wants[ResourceType.Timber] = short(2 * capacityOf(nation, "lumberMill"), next[ResourceType.Timber] ?? 0);
    wants[ResourceType.Coal] = short(steelCap, next[ResourceType.Coal] ?? 0);
    wants[ResourceType.IronOre] = short(steelCap, next[ResourceType.IronOre] ?? 0);
  }
  const fabric = RECIPES[MaterialType.Fabric].inputs[0].amount * RECIPES[GoodsType.Clothing].inputs[0].amount;
  if (fabric * price(ResourceType.Cotton) < price(GoodsType.Clothing)) {
    wants[ResourceType.Cotton] = short(2 * capacityOf(nation, "textileMill"), (next[ResourceType.Cotton] ?? 0) + (next[ResourceType.Wool] ?? 0));
  }
  return Object.fromEntries(Object.entries(wants).filter(([, n]) => (n ?? 0) > 0));
}

/**
 * The 4 cargo holds (FR-063, FR-128) each turn: (1) offer the units that pay more a hold than half
 * a bought pair gains, best world price first (ties in market order); (2) bid for the lumber or
 * steel that pairs with stock, then for whole pairs, while lumber + steel cost less than PAIR_VALUE
 * and the bids leave the reserve (`cashReserve`, FR-454; not on the last turn); (3) offer the rest, best price first.
 * Offers stop at what this turn's run leaves and next turn's run keeps.
 *
 * In a "partners" market (FR-245; scriptedPartners.ts) nobody sells lumber or steel: a consulate first, only
 * with a minor whose offer or demand it will use; step (2) bids for the raw inputs of its mills instead
 * (`rawWants`), each bid capped at what the minors it may trade with offer; offers are goods only, each capped
 * at what those minors want. In "world" nothing changes. M13: the grants (`planInfluence`, FR-490) come right after
 * the consulate, and in "partners" the trade with another Great Power (`greatPowerTradeCaps`, FR-493) raises those caps
 * and adds its bids after the mills' inputs; from turn 7 a standing bid of 1 steel toward a Great Power a person plays
 * goes before them (FR-539).
 */
function planTrade(view: () => GameState, nationId: string, propose: Propose): void {
  const partners = marketModeOf(view()) === "partners";
  const start = view();
  const { leftNow, next } = projectTurn(start, nationId);
  const keep = nextUseOf(start, nationId, next);
  const sellable = (commodity: TradeCommodity) =>
    Math.floor(Math.min(leftNow[commodity] ?? 0, (next[commodity] ?? 0) - (keep[commodity] ?? 0)));
  const raw = partners ? rawWants(start, nationId, next) : {};
  if (partners) {
    const sell = Object.fromEntries(MINOR_GOODS.map((c) => [c, Math.max(0, sellable(c))]).filter(([, n]) => (n as number) > 0));
    planConsulate(view, nationId, cashReserve(start, nationId), { buy: raw, sell }, propose);
  }
  // FR-490, FR-542 (M13): the embassy, the pact and the grants before a Council meeting (scriptedInfluence.ts)
  planInfluence(view, nationId, cashReserve(start, nationId), propose);
  const supply = partners ? partnerSupply(view(), nationId) : undefined;
  const demand = partners ? partnerDemand(view(), nationId) : undefined;
  // FR-493 (M13): trade with another Great Power, on top of the minors' supply and demand (scriptedGreatPowerTrade.ts)
  const shipLumber = saveShipMaterials(view(), nationId) ? SHIPS.indiaman.lumber : 0;
  const rival = partners ? greatPowerTradeCaps(view(), nationId, next, shipLumber) : undefined;
  const market = marketOf(start);
  // FR-1035 (D2): a food rail open to the engineer while the meal is short keeps its price above the upkeep reserve
  const railFloor = foodRailFloor(start, nationId);
  const ranked = [...TRADE_COMMODITIES].sort((a, b) => priceOf(market, b) - priceOf(market, a));
  const pairPrice = priceOf(market, MaterialType.Lumber) + priceOf(market, MaterialType.Steel);
  const buying = turnsAfter(start) > 0 && pairPrice < PAIR_VALUE;
  const buyGainPerHold = buying ? (PAIR_VALUE - pairPrice) / 2 / SCORE_WEIGHTS.dollarsPerPoint : 0;

  const offer = (aboveGain: number) => {
    for (const commodity of ranked) {
      if (priceOf(market, commodity) / SCORE_WEIGHTS.dollarsPerPoint <= aboveGain) return;
      const free = tradeCapacityOf(view(), nationId).free;
      if (free <= 0) return;
      const offered = tradeOrdersOf(view(), nationId).sell[commodity] ?? 0;
      const wanted = demand ? (demand[commodity] ?? 0) + (rival?.sell[commodity] ?? 0) : Infinity;
      const more = Math.min(free, Math.min(sellable(commodity), wanted) - offered);
      for (let n = more; n > 0; n--) if (propose({ kind: "sellCommodity", nationId, commodity, amount: offered + n })) break;
    }
  };
  // FR-1001: the mills' bids keep the wanted invention's price too (`researchSaving`)
  const bidFloor = Math.max(cashReserve(start, nationId) + researchSaving(start, nationId), railFloor);
  const bid = (commodity: TradeCommodity, units: number, floor = bidFloor): number => {
    const current = tradeOrdersOf(view(), nationId).buy[commodity] ?? 0;
    const cash = nationOf(view(), nationId).treasury - floor;
    // FR-1032: and what another Great Power offered last turn of the mills' raw inputs (`rival.supply`, a level's knob)
    const offered = supply ? (supply[commodity] ?? 0) + (rival?.buy[commodity] ?? 0) + (rival?.supply[commodity] ?? 0) - current : Infinity;
    const most = Math.min(units, tradeCapacityOf(view(), nationId).free, Math.floor(cash / priceOf(market, commodity)), offered);
    for (let n = most; n > 0; n--) if (propose({ kind: "buyCommodity", nationId, commodity, amount: current + n })) return n;
    return 0;
  };

  offer(buyGainPerHold);
  if (partners) {
    // FR-493 (a): a bid toward another Great Power that offered the commodity last turn goes before the mills' inputs
    const rivalBids = Object.entries(rival?.buy ?? {}) as [TradeCommodity, number][];
    // A single hold can complete a pair: bid for the material scarcer in next turn's warehouse first.
    rivalBids.sort(([a], [b]) => (next[a] ?? 0) - (next[b] ?? 0));
    for (const [commodity, units] of rivalBids) if (rival?.offeredLastTurn.includes(commodity)) bid(commodity, units);
    // FR-539: the standing steel bid toward a person, before the mills' inputs, so they cannot fill the 4 holds first (QA
    // check 4 saw them full; placed after them it also met FR-539's sim rows, so this is for robustness). Its
    // floor is the upkeep reserve, not cashReserve: unanswered, it is refunded in this turn's trade phase, and during the
    // campaign on a minor the treasury stays below cashReserve (measured: the Steel row on 6 of turns 3 to 20, required 9).
    for (const [commodity, units] of Object.entries(rival?.standing ?? {}) as [TradeCommodity, number][]) {
      const current = tradeOrdersOf(view(), nationId).buy[commodity] ?? 0;
      // FR-1035 leaves this floor as it was: with the food rail's price added the Board's Steel row (FR-539) fell from 18 to
      // 17 of 24 games, below its bar (docs/journal/task-D2.md)
      if (units > current) bid(commodity, units - current, upkeepReserve(start, nationId));
    }
    // Use one of the mills' wanted units for Council support first. Its price, reserve,
    // remaining turns and quantity are subject to the same limits as every raw bid.
    const supported = councilTradeInputs(view(), nationId, next).find(input => (raw[input] ?? 0) > 0 && bid(input, 1) > 0);
    for (const [commodity, units] of Object.entries(raw) as [TradeCommodity, number][]) {
      bid(commodity, commodity === supported ? units - 1 : units);
    }
    for (const [commodity, units] of rivalBids) if (!rival?.offeredLastTurn.includes(commodity)) bid(commodity, units);
  } else if (buying) {
    const pairFloor = computerSettings(start, nationId).trade.keepFoodRail ? bidFloor : cashReserve(start, nationId);
    const lumber = next[MaterialType.Lumber] ?? 0;
    const steel = next[MaterialType.Steel] ?? 0;
    if (lumber > steel) bid(MaterialType.Steel, lumber - steel);
    else if (steel > lumber) bid(MaterialType.Lumber, steel - lumber);
    for (let guard = 0; guard < 16; guard++) {
      if (tradeCapacityOf(view(), nationId).free < 2) break;
      // D2 review: the pair's cash is the bids' own floor, so the steel half is not refused for the lumber's (FR-1035's
      // food rail). Without `trade.keepFoodRail` (BEFORE_TUNING) the recruit floor as before D2 (BACKLOG T-045)
      if (nationOf(view(), nationId).treasury - pairFloor < pairPrice) break;
      if (bid(MaterialType.Lumber, 1) === 0 || bid(MaterialType.Steel, 1) === 0) break;
    }
  }
  offer(-Infinity);
  // FR-1012 (D7): the late standing bid, last and only into a free hold, from the cash above the upkeep reserve (FR-539's floor)
  for (const [commodity, units] of Object.entries(rival?.lateStanding ?? {}) as [TradeCommodity, number][]) {
    const current = tradeOrdersOf(view(), nationId).buy[commodity] ?? 0;
    const more = Math.min(units - current, tradeCapacityOf(view(), nationId).free);
    const cash = nationOf(view(), nationId).treasury - upkeepReserve(start, nationId);
    if (more > 0 && cash >= more * priceOf(market, commodity)) propose({ kind: "buyCommodity", nationId, commodity, amount: current + more });
  }
  // FR-1031 (D2): last, only into a hold nothing else took, its surplus to a Great Power that bid for it last turn
  if (rival) offerSurplus(view, nationId, rival.wanted, { leftNow, next, keep, shipLumber }, propose);
}

/**
 * FR-1035 (D2, BACKLOG T-002's follow-up fix): on a level with `trade.keepFoodRail`, while an engineer is free to work, the
 * meal is short of what the warehouse holds (`uncoveredMeal`) and the engineer's first rail section joins a depot that
 * gathers food (`foodRailCost`), the cash its trade bids must leave: the upkeep reserve (FR-213 (a)) and that section's
 * price, so the rail (planned after the trade) is still affordable. 0 otherwise (no floor beyond the bids' own).
 */
function foodRailFloor(state: GameState, nationId: string): number {
  if (!computerSettings(state, nationId).trade.keepFoodRail) return 0;
  const engineer = state.map.tiles.flat().some((t) => t.workers.some((w) =>
    w.nationId === nationId && w.type === WorkerType.Engineer && w.status === WorkerStatus.Available && !w.justMoved));
  if (!engineer) return 0;
  const { grain, fruit, meat } = uncoveredMeal(state, nationId);
  if (grain + fruit + meat <= 0) return 0;
  const cost = foodRailCost(state, nationId);
  return cost > 0 ? upkeepReserve(state, nationId) + cost : 0;
}

/**
 * FR-1031 (D2, T-009): offers another Great Power the lumber, steel and raw inputs it bid for last turn (`wanted`) that the
 * nation holds beyond next turn's use, up to that bid and the holds left free, best price first: lumber or steel beyond
 * the other one of the pair in next turn's warehouse and its own bids for that other one (each such pair becomes capacity,
 * FR-126), less the hull's lumber it saves (FR-539's `shipLumber`), and at most what the plan's commitments leave
 * (`stockAfterCommitments`) less next turn's furniture lumber; coal or iron ore beyond the steel mill's use of the other
 * one next turn and this turn's bid for it; another raw input beyond next turn's run (`nextUseOf`). Not
 * a commodity it bids for itself this turn. Units the run uses this turn are never offered (`leftNow`).
 */
function offerSurplus(
  view: () => GameState, nationId: string, wanted: TradeAmounts,
  { leftNow, next, keep, shipLumber }: { leftNow: Stock; next: Stock; keep: Stock; shipLumber: number }, propose: Propose,
): void {
  const market = marketOf(view());
  const commodities = (Object.keys(wanted) as TradeCommodity[]).sort((a, b) => priceOf(market, b) - priceOf(market, a));
  const nation = nationOf(view(), nationId);
  for (const commodity of commodities) {
    const placed = tradeOrdersOf(view(), nationId);
    if ((placed.buy[commodity] ?? 0) > 0) continue;
    const free = tradeCapacityOf(view(), nationId).free;
    if (free <= 0) return;
    const pairedWith = commodity === MaterialType.Lumber ? MaterialType.Steel : commodity === MaterialType.Steel ? MaterialType.Lumber : undefined;
    const ore = commodity === ResourceType.Coal ? ResourceType.IronOre : commodity === ResourceType.IronOre ? ResourceType.Coal : undefined;
    let beyond: number;
    if (pairedWith) {
      // D2 review: and never what the plan keeps (`stockAfterCommitments`: the hull, the war fleet's next Frigate, the
      // migrant's furniture, the garrison's armaments), nor next turn's furniture lumber (2 a point, as `planRun` keeps it)
      const committed = stockAfterCommitments(view(), nationId);
      const kept = commodity === MaterialType.Lumber ? committed.lumber - 2 * capacityOf(nation, "furnitureFactory") : committed.steel;
      beyond = Math.min(kept, (next[commodity] ?? 0) - (next[pairedWith] ?? 0) - (placed.buy[pairedWith] ?? 0) - (commodity === MaterialType.Lumber ? shipLumber : 0));
    } else if (ore && turnsAfter(view()) > 0) {
      // D2 review: coal and iron ore pair in the steel mill with the other one next turn and with its own bid this turn
      beyond = (next[commodity] ?? 0) - Math.min(capacityOf(nation, "steelMill"), (next[ore] ?? 0) + (placed.buy[ore] ?? 0));
    } else {
      beyond = (next[commodity] ?? 0) - (keep[commodity] ?? 0);
    }
    const offered = placed.sell[commodity] ?? 0;
    const more = Math.min(free, (wanted[commodity] ?? 0) - offered, Math.floor(Math.min(leftNow[commodity] ?? 0, beyond)) - offered);
    for (let n = more; n > 0; n--) if (propose({ kind: "sellCommodity", nationId, commodity, amount: offered + n })) break;
  }
}
