// D5 (FR-1000, FR-1001; decision Q-08, FR-547's value rule): the scripted Great Power buys the inventions its own next
// developments and its rail need, under the research rules (`GameState.researchGates`, FR-997). Pure reads of what its own
// human could see (FR-497): its civilians, its tiles and rail, its cash and the inventions on offer.
import { technologyById } from "@/definisions/technologies";
import { SCORE_WEIGHTS } from "@/definisions/scoreWeights";
import { DEVELOPMENT_COST } from "@/definisions/workPrices";
import type { GameState } from "@/types/GameState";
import type { Tile } from "@/types/Tile";
import { availableTechnologies } from "../technology";
import { yieldAtLevel } from "../map/mapHelpers";
import {
  DEVELOPMENT_TERRAINS,
  DEVELOPMENT_WORKER_TYPES,
  nationById,
  neededDevelopmentTechnology,
  nextResourceLevel,
  owns,
  TECH,
  treasuryOf,
  workersOf,
} from "../orders/queries";
import { FIXED_OUTPUT_TERRAINS } from "@/definisions/terrainDefinitions";
import { cashReserve, turnsAfter, type Propose } from "./economy";
import { campaignSaving, upkeepReserve } from "./scriptedArmy";
import { upkeepOf } from "../army/armies";
import { embassySaving, grantSaving } from "./scriptedInfluence";
import { bestDepotSite, coveredTiles } from "./railPlan";
import { computerSettings } from "./computerSettings";

/** The inventions that open rail land (rules 04 section 2): their worth is the depot they open (FR-1000 (b)). */
const RAIL_INVENTIONS: readonly string[] = [TECH.compoundSteamEngine, TECH.dynamite, TECH.ironRailroadBridge];

/** A unit a turn is worth $100 to the planner (FR-132's convention: a resource's world price, 1 point). */
const UNIT_VALUE = SCORE_WEIGHTS.dollarsPerPoint;

/** What an invention is worth to the nation now: units a turn it adds, and why (for the tests and the journal). */
export interface InventionValue {
  techId: string;
  cost: number;
  /** (a) units a turn the gathered tiles it unlocks add at their next level, (b) the new depot's units a turn. */
  developmentGain: number;
  railGain: number;
  /** Turns until its price is repaid at `UNIT_VALUE` a unit; Infinity when it adds nothing. */
  paybackTurns: number;
}

const tileKey = (tile: Pick<Tile, "x" | "y">) => `${tile.x},${tile.y}`;

/**
 * FR-1000 (a): units a turn that the nation's gathered tiles (on or next to its capital, a depot or a port, built or
 * being built) gain from the level `techId` unlocks there: a known resource with no job whose next level is one the
 * planner orders (FR-131: levels 1 and 2), that one of its civilians can work, and that needs exactly this invention.
 */
function developmentGain(state: GameState, nationId: string, techId: string): number {
  const types = new Set(workersOf(state, nationId).map(({ worker }) => worker.type).filter((t) => DEVELOPMENT_WORKER_TYPES.includes(t)));
  const covered = coveredTiles(state, nationId);
  let gain = 0;
  for (const tile of state.map.tiles.flat()) {
    if (tile.ownerNationId !== nationId || !covered.has(tileKey(tile))) continue;
    if (!tile.resource || tile.resource.discovered === false || tile.developmentJob || FIXED_OUTPUT_TERRAINS.includes(tile.terrain)) continue;
    const level = nextResourceLevel(tile);
    const price = DEVELOPMENT_COST[level as 1 | 2 | 3];
    if (price === undefined || price / SCORE_WEIGHTS.dollarsPerPoint > SCORE_WEIGHTS.pointsPerLevel) continue;
    if (![...types].some((type) => DEVELOPMENT_TERRAINS[type]?.includes(tile.terrain))) continue;
    if (neededDevelopmentTechnology(state, tile, level) !== techId) continue;
    gain += yieldAtLevel(tile, level) - yieldAtLevel(tile, level - 1);
  }
  return gain;
}

/** The state with the invention owned by the nation, to ask what the rail plan would do with it. */
const withInvention = (state: GameState, nationId: string, techId: string): GameState => ({
  ...state,
  nations: state.nations.map((n) => (n.id === nationId ? { ...n, technologies: [...(n.technologies ?? []), techId] } : n)),
});

/**
 * FR-1000 (b): the units a turn of the depot the invention opens: the rail plan's best depot site with it owned
 * (`bestDepotSite`, FR-456, FR-457), when that is a site the plan cannot take without it (hill land for Compound Steam
 * Engine, mountain rail for Dynamite). 0 when the plan's best site is the same either way.
 */
function railGain(state: GameState, nationId: string, techId: string): number {
  if (!RAIL_INVENTIONS.includes(techId)) return 0;
  const opened = bestDepotSite(withInvention(state, nationId, techId), nationId);
  if (!opened) return 0;
  const now = bestDepotSite(state, nationId);
  return now?.tileId === opened.tileId ? 0 : opened.gain;
}

/** FR-1000: each invention on offer to the nation, with what it is worth now; catalogue order. */
export function inventionValues(state: GameState, nationId: string): InventionValue[] {
  return availableTechnologies(state, nationId).map((tech) => {
    const dev = developmentGain(state, nationId, tech.id);
    const rail = railGain(state, nationId, tech.id);
    const units = dev + rail;
    return { techId: tech.id, cost: tech.cost, developmentGain: dev, railGain: rail, paybackTurns: units > 0 ? tech.cost / (units * UNIT_VALUE) : Infinity };
  });
}

const wantedCache = new WeakMap<GameState, Map<string, InventionValue | undefined>>();

/**
 * FR-1000: the invention the nation wants now, under the research rules: of those on offer that repay their price
 * (`inventionValues`) within the level's `technology.paybackTurns` and two turns before the game ends, the cheapest (the
 * one its cash reaches first), then the one that repays soonest. None while one bought is still pending (it is owned from the next turn), and none in a game begun before D5.
 */
export function wantedInvention(state: GameState, nationId: string): InventionValue | undefined {
  if (state.researchGates !== true) return undefined;
  let byNation = wantedCache.get(state);
  if (!byNation) wantedCache.set(state, (byNation = new Map()));
  if (byNation.has(nationId)) return byNation.get(nationId);
  const nation = nationById(state, nationId);
  let wanted: InventionValue | undefined;
  if (nation && !nation.pendingTechnologies?.length) {
    const { paybackTurns } = computerSettings(state, nationId).technology;
    const left = turnsAfter(state);
    wanted = inventionValues(state, nationId)
      .filter((v) => v.paybackTurns <= paybackTurns && v.paybackTurns + 2 <= left)
      .sort((a, b) => a.cost - b.cost || a.paybackTurns - b.paybackTurns)[0];
  }
  byNation.set(nationId, wanted);
  return wanted;
}

/**
 * FR-1001: the cash the economy keeps for the wanted invention (`wantedInvention`) on a level with `technology.saving`:
 * its price, kept from training (economy.ts `trainingCash`) and the mills' bids, until it is bought. Not while the
 * Council's money is kept (the embassy it saves for, FR-542, or the grants still to give, FR-490): research waits for it.
 */
export const researchSaving = (state: GameState, nationId: string): number => {
  if (!computerSettings(state, nationId).technology.saving) return 0;
  const wanted = wantedInvention(state, nationId);
  return wanted && councilSaving(state, nationId) === 0 ? wanted.cost : 0;
};

/**
 * FR-542, FR-490: on a level whose research waits for the Council (`technology.councilFirst`), the embassy saved for or
 * the grants still to give before the next meeting (never both); else 0.
 */
const councilSaving = (state: GameState, nationId: string): number => {
  const embassy = embassySaving(state, nationId);
  return computerSettings(state, nationId).technology.councilFirst ? Math.max(embassy, grantSaving(state, nationId)) : embassy;
};

/**
 * The reserve a purchase keeps: with an army its upkeep (`upkeepReserve`, FR-213 (a)), not the recruit floor; without
 * one the civilians' next jobs and a depot (`cashReserve`, FR-454); and either the embassy it saves for (FR-542) or the
 * grants its influence plan will still give before the next Council meeting (FR-490), as a land purchase keeps them
 * (`purchaseReserve`, FR-638): research never takes the Council's money.
 */
const researchReserve = (state: GameState, nationId: string): number =>
  (upkeepOf(state, nationId) > 0 ? upkeepReserve(state, nationId) : cashReserve(state, nationId)) + councilSaving(state, nationId)
  + campaignSaving(state, nationId);

/**
 * FR-1000, FR-1001: at most one invention a turn: the wanted one (`wantedInvention`), when the treasury after it keeps the
 * larger of its reserve (`researchReserve`) and the level's `technology.cashKept`. A game begun before D5 buys nothing,
 * so it plans as before.
 * FR-497: never a purchase that leaves the treasury below its army's upkeep for every turn left, this one included
 * (economy.ts `cashCrunch`'s test, whatever the level's `garrison.crunchSales`): with near-zero income the economy
 * spends down to its own floor, and a price taken from that pay leaves regiments unpaid before the last turn.
 */
export function planTechnology(state: GameState, nationId: string, propose: Propose): void {
  const wanted = wantedInvention(state, nationId);
  if (!wanted || owns(state, nationId, wanted.techId) || !technologyById(wanted.techId)) return;
  const after = treasuryOf(state, nationId) - wanted.cost;
  const upkeep = upkeepOf(state, nationId);
  if (upkeep > 0 && after < upkeep * (turnsAfter(state) + 1)) return;
  const keep = Math.max(researchReserve(state, nationId), computerSettings(state, nationId).technology.cashKept);
  if (after >= keep) propose({ kind: "buyTechnology", nationId, techId: wanted.techId });
}
