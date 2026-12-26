import { refinesOil } from "../industry/productionPlan";
import type { GameState } from "@/types/GameState";
import type { Tile } from "@/types/Tile";
import { WorkerStatus, WorkerType, type Worker } from "@/types/Workers";
import type { ConstructionKind } from "@/types/jobs/ConstructionJob";
import { DRILLING_TERRAINS, FIXED_OUTPUT_TERRAINS, PROSPECTABLE_TERRAIN_TYPES } from "@/definisions/terrainDefinitions";
import { CONSTRUCTION_COST, DEVELOPMENT_COST, PROSPECT_COST, constructionCost } from "@/definisions/workPrices";
import {
  validateCapacityChange,
  validateExpandBuilding,
  validateExpandPowerPlant,
  validateSetPowerPlant,
  validateRecruitWorkers,
  validateSetProduction,
  validateTrainWorkers,
} from "./industryOrders";
import { validateAnswerOffer, validateBuyFrom, validateTradeOrder } from "./tradeOrders";
import { canAfford } from "../credit/account";
import { validateDiplomacyOrder } from "./diplomacyOrders";
import { validateArmyOrder } from "./armyOrders";
import { validateCivilianOrder } from "./civilianOrders";
import { validateTechnologyOrder } from "./technologyOrders";
import { validateShipyard } from "./shipyardOrders";
import { isWarship, shipTechnology, SHIPS } from "@/definisions/ships";
import { validateFleetAggression, validateFleetMission } from "./fleetOrders";
import { developsFree, validateDebugOption } from "./debugOrders";
import { isGameOver } from "../turn/gameOver";
import { isChoosingCapital, validateChooseCapitalSite } from "../world/capitalSite";
import { holderOf, landPrice, landSiteRefusal, overseasEntryRefusal } from "../overseas/holdings";
import { areTilesAdjacent } from "../map/mapHelpers";
import type {
  OrdinaryRejectReason,
  BuyLandOrder,
  CancelWorkerActionOrder,
  MoveAndBuildRailOrder,
  Order,
  SetTransportAllocationsOrder,
  ValidationResult,
} from "./Order";
import { validateDeclineCouncil } from "../council/decline";
import {
  DEVELOPMENT_TERRAINS,
  DEVELOPMENT_WORKER_TYPES,
  findWorker,
  hasJob,
  hasMovedThisTurn,
  holdsJob,
  isLand,
  isConstructionSite,
  isWorkerBusy,
  FORT_LEVEL_TECHNOLOGY,
  nationById,
  neededDevelopmentTechnology,
  nextFortLevel,
  nextResourceLevel,
  owns,
  railConstructionStart,
  railOnMoveStart,
  tileById,
  type WorkerLocation,
} from "./queries";

export type { RejectReason, ValidationResult } from "./Order";

const OK: ValidationResult = { ok: true };
const reject = (reason: OrdinaryRejectReason): ValidationResult => ({ ok: false, reason });

type Checked<T> = { ok: true; value: T } | { ok: false; reason: OrdinaryRejectReason };

/**
 * Says whether `order` may be applied to `state` now, and if not, why (FR-004). Pure: the
 * state is only read. A rule here is the single source of truth for what the UI may offer and
 * what an AI may do.
 */
export function validateOrder(state: GameState, order: Order): ValidationResult {
  if (order.kind === "declineCouncil") return validateDeclineCouncil(state, order);
  if (isGameOver(state)) return reject("game-over");
  const nation = nationById(state, order.nationId);
  if (!nation) return reject("unknown-nation");

  if (order.kind === "chooseCapitalSite") {
    const refusal = validateChooseCapitalSite(state, order);
    return refusal ? reject(refusal) : OK;
  }
  if (isChoosingCapital(state, order.nationId)) return reject("capital-first");

  switch (order.kind) {
    case "openCredit":
      return nation.controller === "human" ? OK : reject("not-owner");
    case "buyTechnology":
    case "withdrawTechnology":
      if (state.technologyState) return reject("invalid-target");
      return validateTechnologyOrder(state, order);
    case "setShipyard":
      // FR-1175: pre-M16 saves knew no ship that needs an invention (the Clipper as before, the later ships too).
      if (state.technologyState && (isWarship(order.ship) || Object.hasOwn(SHIPS, order.ship)) && shipTechnology(order.ship)) return reject("invalid-target");
      return validateShipyard(state, order);
    case "setFleetMission":
      return validateFleetMission(state, order);
    case "setFleetAggression":
      return validateFleetAggression(state, order);
    case "setDebugOption":
      return validateDebugOption(state, nation);
    case "setUniversity":
    case "disbandCivilian":
    case "cancelDisbandCivilian":
      return validateCivilianOrder(state, nation, order);
    case "moveWorker":
      return validateMove(state, order.nationId, order.workerId, order.toTileId);
    case "moveAndBuildRail":
      return validateMoveAndBuildRail(state, order);
    case "startProspecting":
      return validateStart(state, order.nationId, order.workerId, order.tileId, checkProspecting);
    case "startDevelopment":
      return validateStart(state, order.nationId, order.workerId, order.tileId, checkDevelopment);
    case "startConstruction":
      return validateStart(state, order.nationId, order.workerId, order.tileId, constructionCheck(order.structure, order.fromTileId));
    case "moveAndStartProspecting":
      return validateMoveAndStart(state, order.nationId, order.workerId, order.toTileId, checkProspecting);
    case "moveAndStartDevelopment":
      return validateMoveAndStart(state, order.nationId, order.workerId, order.toTileId, checkDevelopment);
    case "moveAndStartConstruction":
      return validateMoveAndStart(state, order.nationId, order.workerId, order.toTileId, constructionCheck(order.structure, order.fromTileId));
    case "buyLand":
      return validateBuyLand(state, order);
    case "cancelWorkerAction":
      return validateCancel(state, order);
    case "setTransportAllocations":
      return validateAllocations(order);
    case "changeTransportCapacity":
      return validateCapacityChange(nation, order, refinesOil(state));
    case "setProduction":
      return validateSetProduction(nation, order, refinesOil(state));
    case "expandBuilding":
      return validateExpandBuilding(state, nation, order);
    case "expandPowerPlant":
      return validateExpandPowerPlant(state, nation, order);
    case "setPowerPlant":
      return validateSetPowerPlant(nation, order, refinesOil(state));
    case "trainWorkers":
      return validateTrainWorkers(nation, order, refinesOil(state));
    case "recruitWorkers":
      return validateRecruitWorkers(state, nation, order);
    case "sellCommodity":
    case "buyCommodity":
      return validateTradeOrder(state, nation, order);
    case "buyFrom":
      return validateBuyFrom(state, nation, order);
    case "answerOffer":
      return validateAnswerOffer(state, nation, order);
    case "proposeOverture":
    case "giveGrant":
    case "setTradePolicy":
    case "withdrawOverture":
    case "answerProposal":
      return validateDiplomacyOrder(state, nation, order);
    case "setRecruitment":
    case "setUpgrade":
    case "moveGeneral":
    case "setStance":
    case "moveArmy":
    case "cancelArmyMove":
    case "disbandRegiments":
    case "cancelDisband":
      return validateArmyOrder(state, nation, order);
    default: {
      const unknown: never = order;
      void unknown;
      return reject("invalid-target");
    }
  }
}

// --- workers -------------------------------------------------------------------------------

/** The worker exists, belongs to the nation, is not working and has not moved this turn (FR-006). */
function checkActor(state: GameState, nationId: string, workerId: string): Checked<WorkerLocation> {
  const loc = findWorker(state, workerId);
  if (!loc) return { ok: false, reason: "unknown-worker" };
  if (loc.worker.nationId !== nationId) return { ok: false, reason: "not-owner" };
  if (isWorkerBusy(loc.tile, loc.worker)) return { ok: false, reason: "worker-busy" };
  if (hasMovedThisTurn(loc.worker)) return { ok: false, reason: "worker-moved" };
  return { ok: true, value: loc };
}

/** Any land tile of the worker's nation; beyond it, an open Minor Nation for the Developer and the Prospector (FR-1568) and held tiles for the holder's improvers (FR-631, FR-634). */
function checkMoveTarget(state: GameState, worker: Worker, from: Tile, toTileId: string): Checked<Tile> {
  const to = tileById(state, toTileId);
  if (!to || to.id === from.id || !isLand(to)) return { ok: false, reason: "invalid-target" };
  const refusal = to.ownerNationId === worker.nationId ? undefined : overseasEntryRefusal(state, worker, to);
  return refusal ? { ok: false, reason: refusal } : { ok: true, value: to };
}

function validateMove(state: GameState, nationId: string, workerId: string, toTileId: string): ValidationResult {
  const actor = checkActor(state, nationId, workerId);
  if (!actor.ok) return actor;
  const target = checkMoveTarget(state, actor.value.worker, actor.value.tile, toTileId);
  return target.ok ? OK : target;
}

function validateMoveAndBuildRail(state: GameState, order: MoveAndBuildRailOrder): ValidationResult {
  const actor = checkActor(state, order.nationId, order.workerId);
  if (!actor.ok) return actor;
  const { worker, tile: from } = actor.value;
  if (worker.type !== WorkerType.Engineer) return reject("wrong-worker-type");
  const target = checkMoveTarget(state, worker, from, order.toTileId);
  if (!target.ok) return target;
  const to = target.value;
  if (!areTilesAdjacent(state.map, from.x, from.y, to.x, to.y)) return reject("invalid-target");
  if (hasJob(to)) return reject("tile-has-job");
  if (!railOnMoveStart(state, order.nationId, from, to)) return reject("invalid-site");
  return canAfford(nationById(state, order.nationId)!, constructionCost("rail", to.terrain));
}

/** Job rules for a worker standing on `tile` (the actor checks are done by the caller). */
type JobCheck = (state: GameState, worker: Worker, tile: Tile) => ValidationResult;

function validateStart(state: GameState, nationId: string, workerId: string, tileId: string, check: JobCheck): ValidationResult {
  const actor = checkActor(state, nationId, workerId);
  if (!actor.ok) return actor;
  if (actor.value.tile.id !== tileId) return reject("invalid-target");
  return check(state, actor.value.worker, actor.value.tile);
}

/** All or nothing: the move must be legal and the job must be startable on the target (FR-007). */
function validateMoveAndStart(state: GameState, nationId: string, workerId: string, toTileId: string, check: JobCheck): ValidationResult {
  const actor = checkActor(state, nationId, workerId);
  if (!actor.ok) return actor;
  const { worker, tile: from } = actor.value;
  // Already on the target (the construction modal does this): it is a plain start.
  if (toTileId === from.id) return check(state, worker, from);
  const target = checkMoveTarget(state, worker, from, toTileId);
  if (!target.ok) return target;
  return check(state, worker, target.value);
}

/** FR-631, FR-632: the Developer, moved to the tile if needed, buys it at `landPrice` within its nation's buying power. */
function validateBuyLand(state: GameState, order: BuyLandOrder): ValidationResult {
  const actor = checkActor(state, order.nationId, order.workerId);
  if (!actor.ok) return actor;
  const { worker, tile: from } = actor.value;
  if (worker.type !== WorkerType.Developer) return reject("wrong-worker-type");
  const target: Checked<Tile> = order.tileId === from.id ? { ok: true, value: from } : checkMoveTarget(state, worker, from, order.tileId);
  if (!target.ok) return target;
  const refusal = landSiteRefusal(state, order.nationId, target.value);
  if (refusal) return reject(refusal);
  return canAfford(nationById(state, order.nationId)!, landPrice(state, target.value)!);
}

const checkProspecting: JobCheck = (state, worker, tile) => {
  if (worker.type !== WorkerType.Prospector) return reject("wrong-worker-type");
  // FR-1568: also the land of a Minor Nation where we hold an embassy
  const refusal = tile.ownerNationId === worker.nationId ? undefined : overseasEntryRefusal(state, worker, tile);
  if (refusal) return reject(refusal);
  if (!PROSPECTABLE_TERRAIN_TYPES.includes(tile.terrain)) return reject("invalid-site");
  if (tile.prospected || tile.resource?.discovered) return reject("invalid-target");
  if (hasJob(tile)) return reject("tile-has-job");
  if (DRILLING_TERRAINS.includes(tile.terrain) && !owns(state, worker.nationId, "oilDrilling")) {
    return { ok: false, reason: "missing-technology", techId: "oilDrilling" };
  }
  return canAfford(nationById(state, worker.nationId)!, PROSPECT_COST);
};

const checkDevelopment: JobCheck = (state, worker, tile) => {
  if (!DEVELOPMENT_WORKER_TYPES.includes(worker.type)) return reject("wrong-worker-type");
  // FR-634: the holder raises its held tile under the home rules
  if (tile.ownerNationId !== worker.nationId && holderOf(state, tile.id) !== worker.nationId) return reject("not-owner");
  const terrains = DEVELOPMENT_TERRAINS[worker.type];
  if (FIXED_OUTPUT_TERRAINS.includes(tile.terrain) || (terrains && !terrains.includes(tile.terrain))) return reject("invalid-site");
  if (!tile.resource || tile.resource.discovered === false) return reject("invalid-target");
  const level = nextResourceLevel(tile);
  if (level > 3) return reject("invalid-target");
  if (hasJob(tile)) return reject("tile-has-job");
  if (developsFree(state, worker.nationId)) return OK;
  const techId = neededDevelopmentTechnology(state, tile, level);
  if (techId && !owns(state, worker.nationId, techId)) return { ok: false, reason: "missing-technology", techId };
  return canAfford(nationById(state, worker.nationId)!, DEVELOPMENT_COST[level as 1 | 2 | 3]);
};

/** `fromTileId` names the start of a rail section (FR-137); no other structure takes one. */
const constructionCheck = (structure: ConstructionKind, fromTileId?: string): JobCheck => (state, worker, tile) => {
  if (worker.type !== WorkerType.Engineer) return reject("wrong-worker-type");
  if (tile.ownerNationId !== worker.nationId) return reject("not-owner");
  if (!Object.hasOwn(CONSTRUCTION_COST, structure)) return reject("invalid-target");
  if (fromTileId !== undefined && structure !== "rail") return reject("invalid-target");
  if (hasJob(tile)) return reject("tile-has-job");
  const site =
    structure === "rail"
      ? !!railConstructionStart(state, worker.nationId, tile, fromTileId)
      : isConstructionSite(state, tile, structure, worker.nationId);
  if (!site) return reject("invalid-site");
  // FR-1130: a fort's next level, and the invention it needs above level 1
  const fortLevel = structure === "fort" ? nextFortLevel(state, tile)! : 1;
  const techId = fortLevel > 1 ? FORT_LEVEL_TECHNOLOGY[fortLevel as 2 | 3] : undefined;
  if (techId && !owns(state, worker.nationId, techId)) return { ok: false, reason: "missing-technology", techId };
  return canAfford(nationById(state, worker.nationId)!, constructionCost(structure, tile.terrain, fortLevel));
};

function validateCancel(state: GameState, order: CancelWorkerActionOrder): ValidationResult {
  const loc = findWorker(state, order.workerId);
  if (!loc) return reject("unknown-worker");
  if (loc.worker.nationId !== order.nationId) return reject("not-owner");
  if (loc.tile.id !== order.tileId) return reject("invalid-target");
  if (loc.worker.status === WorkerStatus.Working || holdsJob(loc.tile, loc.worker.id)) return OK;
  if (loc.worker.status === WorkerStatus.Moved && loc.worker.previousTileId && tileById(state, loc.worker.previousTileId)) return OK;
  return reject("invalid-target");
}

// --- transport -----------------------------------------------------------------------------

const isAmount = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;

function validateAllocations(order: SetTransportAllocationsOrder): ValidationResult {
  if (!order.allocations || typeof order.allocations !== "object") return reject("invalid-amount");
  if (order.mealFloor !== undefined && !isAmount(order.mealFloor)) return reject("invalid-amount");
  return Object.values(order.allocations).every(isAmount) ? OK : reject("invalid-amount");
}
