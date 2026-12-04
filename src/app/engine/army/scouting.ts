// FR-650 (M18l; Imp1 Scouting Report, rules 11 section 5.3; rules 08: "We cannot scout this province without a nearby
// ship or neighboring armies"): what a nation's scouts see of another country's province. A read only: no Order, no state
// change. Card Q32 makes defenders fully visible in the Attack preview, so `scoutingReport` counts the same regiments
// (`defendersOf`) exactly, by type. FR-880 (owner 2026-12-04): the dialog shows `scoutingEstimate` instead, which is
// exact on the Demo level only.
import { REGIMENT_TYPES } from "@/definisions/regiments";
import type { CountryId, NationId, ProvinceId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { RegimentType } from "@/types/Unit";
import { pairKey } from "../diplomacy/relations";
import { nationById } from "../orders/queries";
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

export interface ScoutingEstimate {
  provinceId: ProvinceId;
  ownerId: CountryId;
  /** Absent when no one of ours can scout the province: nothing is named and nothing is unknown. */
  observer?: ScoutingObserver;
  /** The types identified, each with a count that may be off (at least 1), in REGIMENT_TYPES order. */
  named: ScoutedForce[];
  /** The regiments of the types not identified: "N units of unknown type". */
  unknown: number;
}

/**
 * FR-880 estimate rule. Every number is inferred [?]: the rules give none, rules 08 only says a General nearby helps.
 * Quality q: +1 for a consulate we hold in the owner's country, or +2 for an embassy (not both); +1 for our squadron (a
 * ship in it) lying off the province; +1 for a General of ours among the scouting regiments, in any bordering province
 * where we hold regiments (none for a fleet alone, which has none). q is 0 to 4. Each type present
 * is named with probability min(1, 0.4 + 0.15 q) [?]; a named type reads its count moved by a whole number in [-e, +e],
 * never below 1, e by q [?]. At q 4 the report is exact.
 */
export const SCOUTING_ESTIMATE = {
  consulate: 1,
  embassy: 2,
  squadron: 1,
  general: 1,
  nameChanceBase: 0.4,
  nameChancePerQuality: 0.15,
  /** e by q: q 0 and 1 read up to 2 off, q 2 up to 1 off, q 3 and 4 exact. */
  countErrorByQuality: [2, 2, 1, 0, 0],
} as const;

function estimateQuality(state: GameState, viewerId: NationId, ownerId: CountryId, provinceId: ProvinceId): number {
  const rules = SCOUTING_ESTIMATE;
  const pair = state.diplomacy[pairKey(viewerId, ownerId)];
  let q = pair?.embassies.includes(viewerId) ? rules.embassy : pair?.consulates.includes(viewerId) ? rules.consulate : 0;
  if (state.fleets.some((f) => f.ownerNationId === viewerId && f.ships.length > 0 && f.approach?.provinceId === provinceId)) q += rules.squadron;
  // The scouting regiments are ours in the bordering provinces, whichever of them `scoutingObserver` names
  const scouting = new Set(adjacentProvinces(state, provinceId).filter((p) => holdsRegiments(state, viewerId, p.id)).map((p) => p.id));
  if (nationById(state, viewerId)?.generals?.some((g) => scouting.has(g.provinceId))) q += rules.general;
  return q;
}

/**
 * What the Scouting Report shows (FR-880); undefined exactly where `scoutingReport` is. The Demo level (FR-561) reads the
 * exact forces. Every other level reads an estimate drawn type by type from the seeded RNG of the game seed and turn,
 * mixed with the province and the scouting nation: the same save always reads the same report, and no other stream moves.
 */
export function scoutingEstimate(state: GameState, viewerId: NationId, provinceId: ProvinceId): ScoutingEstimate | undefined {
  const report = scoutingReport(state, viewerId, provinceId);
  if (!report) return undefined;
  const { observer, forces, ownerId } = report;
  if (!observer) return { provinceId, ownerId, named: [], unknown: 0 };
  if (state.difficulty === "demo") return { provinceId, ownerId, observer, named: forces, unknown: 0 };
  const rules = SCOUTING_ESTIMATE;
  const q = Math.min(estimateQuality(state, viewerId, ownerId, provinceId), rules.countErrorByQuality.length - 1);
  const nameChance = Math.min(1, rules.nameChanceBase + rules.nameChancePerQuality * q);
  const error = rules.countErrorByQuality[q];
  const rng = createTurnRng(((state.seed ?? 0) ^ fnv1a32(`scouting|${provinceId}|${viewerId}`)) >>> 0, state.turn);
  const named: ScoutedForce[] = [];
  let unknown = 0;
  for (const { type, count } of forces) {
    // Two draws per type whatever the outcome, so one type's result never moves the next type's draws
    const nameDraw = rng.next();
    const shift = Math.floor(rng.next() * (2 * error + 1)) - error;
    if (nameDraw < nameChance) named.push({ type, count: Math.max(1, count + shift) });
    else unknown += count;
  }
  return { provinceId, ownerId, observer, named, unknown };
}
