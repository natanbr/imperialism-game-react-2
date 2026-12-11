// FR-650 (M18l; Imp1 Scouting Report, rules 11 section 5.3; rules 08: "We cannot scout this province without a nearby
// ship or neighboring armies"): what a nation's scouts see of another country's province. A read only: no Order, no draw
// of the game's RNG streams, no state change. `scoutingReport` is the truth the availability rests on (the same regiments
// as the Attack preview's `defendersOf`, card Q32); what the Scouting Report shows is `scoutingEstimate` (FR-900 to
// FR-902, roadmap C2, owner decision Q-04): types made out at a chance, the rest a range of units of unknown type; exact
// on the Demo level (FR-1500).
import { REGIMENT_TYPES } from "@/definisions/regiments";
import { GOOD_SCOUTING_PERCENT, SCOUTING_ACCURACY, UNKNOWN_RANGE_WIDTH } from "@/definisions/scoutingRules";
import type { CountryId, NationId, ProvinceId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { RegimentType } from "@/types/Unit";
import { relationOf } from "../diplomacy/relations";
import { approachesOf } from "../navy/approaches";
import { createTurnRng, fnv1a32 } from "../rng";
import { adjacentProvinces, provinceById } from "../world/provinces";
import { armyAt } from "./armies";
import { defendersOf } from "./combat";

/**
 * Who sees the province, the first that applies: our garrison in a bordering province we own, our army in a bordering
 * province we do not own, our squadron lying off the province. The remake has no named sea zones (card Q144 chose
 * province approaches), so "a ship in a sea zone touching it" is a squadron whose approach is this province.
 */
export type ScoutingObserver =
  | { kind: "garrison"; provinceId: ProvinceId }
  | { kind: "army"; provinceId: ProvinceId }
  | { kind: "fleet"; fleetId: string; provinceId: ProvinceId };

export interface ScoutedForce {
  type: RegimentType;
  count: number;
}

export interface ScoutingReport {
  provinceId: ProvinceId;
  ownerId: CountryId;
  /** Absent when no one of ours can scout the province: the report is unavailable. */
  observer?: ScoutingObserver;
  /** The owner's regiments in the province by type (militia included), in REGIMENT_TYPES order; empty without an observer. */
  forces: ScoutedForce[];
}

const holdsRegiments = (state: GameState, ownerId: CountryId, provinceId: ProvinceId): boolean =>
  (armyAt(state, ownerId, provinceId)?.regiments.length ?? 0) > 0;

/** Bordering provinces in state order, so the same state always names the same estimator. */
export function scoutingObserver(state: GameState, viewerId: NationId, provinceId: ProvinceId): ScoutingObserver | undefined {
  const around = adjacentProvinces(state, provinceId);
  const garrison = around.find((p) => p.ownerId === viewerId && holdsRegiments(state, viewerId, p.id));
  if (garrison) return { kind: "garrison", provinceId: garrison.id };
  const army = around.find((p) => holdsRegiments(state, viewerId, p.id));
  if (army) return { kind: "army", provinceId: army.id };
  const fleet = state.fleets.find((f) => f.ownerNationId === viewerId && f.ships.length > 0 && f.approach?.provinceId === provinceId);
  return fleet ? { kind: "fleet", fleetId: fleet.id, provinceId } : undefined;
}

/**
 * The viewer's Scouting Report on another country's province; undefined for an unknown province, one of the viewer's
 * own or one with no owner (only a damaged save has one; a world without provinces has none). Settled positions only:
 * an Order queued this turn moves no regiment and no squadron until settlement (FR-497).
 */
export function scoutingReport(state: GameState, viewerId: NationId, provinceId: ProvinceId): ScoutingReport | undefined {
  const province = provinceById(state, provinceId);
  if (!province?.ownerId || province.ownerId === viewerId) return undefined;
  const observer = scoutingObserver(state, viewerId, provinceId);
  if (!observer) return { provinceId, ownerId: province.ownerId, forces: [] };
  const counts = new Map<RegimentType, number>();
  for (const { regiment } of defendersOf(state, provinceId)) counts.set(regiment.type, (counts.get(regiment.type) ?? 0) + 1);
  const forces = REGIMENT_TYPES.flatMap((type) => {
    const count = counts.get(type);
    return count ? [{ type, count }] : [];
  });
  return { provinceId, ownerId: province.ownerId, observer, forces };
}

/** How sharp an estimate is: rough (below GOOD_SCOUTING_PERCENT), good, or exact (100 percent). */
export type ScoutingGrade = "rough" | "good" | "exact";

/** FR-900 to FR-902: the fogged report the Scouting Report shows (roadmap C2, owner decision Q-04). */
export interface ScoutingEstimate {
  provinceId: ProvinceId;
  ownerId: CountryId;
  observer: ScoutingObserver;
  /** Percent chance that one regiment's type is made out (SCOUTING_ACCURACY, capped at 100). */
  percent: number;
  grade: ScoutingGrade;
  /** What sharpens it: our consulate or embassy in the owner country, our squadron lying off the province. */
  helpers: { mission?: "consulate" | "embassy"; squadron: boolean };
  /** Whether the province touches the sea, so that a squadron of ours could lie off it (`approachesOf`). */
  coastal: boolean;
  /** The regiments made out, by type in REGIMENT_TYPES order; each count is at most the true count. */
  identified: ScoutedForce[];
  /** The range the regiments not made out lie in (the true number is inside it); { 0, 0 } when exact. */
  unknown: { low: number; high: number };
  /** FR-1500: set when the Demo level alone makes the count exact (the helpers give less than 100). */
  demo?: true;
}

/** The percent and its helpers (FR-900): base, plus our consulate or embassy in the owner, plus our squadron off the province. */
function scoutingAccuracy(state: GameState, viewerId: NationId, ownerId: CountryId, provinceId: ProvinceId) {
  const pair = relationOf(state, viewerId, ownerId);
  const mission = pair?.embassies.includes(viewerId) ? "embassy" : pair?.consulates.includes(viewerId) ? "consulate" : undefined;
  const squadron = state.fleets.some((f) => f.ownerNationId === viewerId && f.ships.length > 0 && f.approach?.provinceId === provinceId);
  const percent = Math.min(
    100,
    SCOUTING_ACCURACY.base + (mission ? SCOUTING_ACCURACY[mission] : 0) + (squadron ? SCOUTING_ACCURACY.squadron : 0)
  );
  const helpers: ScoutingEstimate["helpers"] = mission ? { mission, squadron } : { squadron };
  return { percent, helpers };
}

/**
 * The estimate's own generator (FR-902): the seeded turn generator of `createTurnRng`, keyed by viewer and province, so
 * the same seed, turn, viewer and province always read the same and no draw of the game's streams (`ctx.rng`,
 * `createStreamRng`) is taken or shifted. Local to this read: nothing of it is kept in the state.
 */
const estimateRng = (state: GameState, viewerId: NationId, provinceId: ProvinceId) =>
  createTurnRng(((state.seed ?? 0) ^ fnv1a32(`scouting|${viewerId}|${provinceId}`)) >>> 0, state.turn);

/**
 * FR-900 to FR-902 (roadmap C2, owner decision Q-04; rules 11 section 5.3): the fogged report on another country's
 * province, undefined where `scoutingReport` has no observer. Each regiment (in `defendersOf` order) is made out when its
 * draw is below the percent, so a sharper estimate the same turn makes out a superset; the rest are "unknown type", shown
 * as a range of UNKNOWN_RANGE_WIDTH whose low end is the true number less a drawn 0 to width (never below 0).
 * FR-1500 (owner, Q-04, 2026-12-04: "Estimates, for real game, keep for debug mode"): the Demo level reads 100 percent,
 * so every regiment is made out and none is unknown, whatever helps.
 */
export function scoutingEstimate(state: GameState, viewerId: NationId, provinceId: ProvinceId): ScoutingEstimate | undefined {
  const report = scoutingReport(state, viewerId, provinceId);
  if (!report?.observer) return undefined;
  const helped = scoutingAccuracy(state, viewerId, report.ownerId, provinceId);
  const { helpers } = helped;
  const demo = state.difficulty === "demo" && helped.percent < 100;
  const percent = demo ? 100 : helped.percent;
  const grade: ScoutingGrade = percent >= 100 ? "exact" : percent >= GOOD_SCOUTING_PERCENT ? "good" : "rough";
  const rng = estimateRng(state, viewerId, provinceId);
  const counts = new Map<RegimentType, number>();
  let hidden = 0;
  for (const { regiment } of defendersOf(state, provinceId)) {
    if (rng.next() * 100 < percent) counts.set(regiment.type, (counts.get(regiment.type) ?? 0) + 1);
    else hidden++;
  }
  const width = UNKNOWN_RANGE_WIDTH[grade];
  const low = Math.max(0, hidden - Math.floor(rng.next() * (width + 1)));
  const identified = REGIMENT_TYPES.flatMap((type) => {
    const count = counts.get(type);
    return count ? [{ type, count }] : [];
  });
  const coastal = approachesOf(state, provinceId).length > 0;
  return {
    provinceId, ownerId: report.ownerId, observer: report.observer, percent, grade, helpers, coastal, identified, unknown: { low, high: low + width },
    ...(demo ? { demo: true as const } : {}),
  };
}
