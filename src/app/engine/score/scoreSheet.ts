// FR-723: the original-style score sheet, a pure query on any state. It does not decide the game (FR-067 does).
import type { GameState } from "@/types/GameState";
import type { NationId } from "@/types/Common";
import { DIFFICULTY_MULTIPLIER, SCORE_SHEET } from "@/definisions/scoreSheet";
import { cargoHolds, isWarship, WARSHIPS } from "@/definisions/ships";
import { TIME_CONFIG } from "@/constants/gameConstants";
import { labourTotal } from "../industry/labour";
import { militaryStrength } from "../diplomacy/queries";
import { levelOfPoints, relationOf } from "../diplomacy/relations";
import { provincesOf } from "../world/provinces";
import { nationById } from "../orders/queries";
import { scoreOf } from "./score";

/** The nine categories in the original's order: the left column, then the right. */
export const SCORE_SHEET_CATEGORIES = [
  { key: "labour", label: "Labor" },
  { key: "transport", label: "Transport" },
  { key: "industry", label: "Industry" },
  { key: "provinces", label: "Provinces Controlled or Colonized" },
  { key: "year", label: "Year" },
  { key: "military", label: "Military" },
  { key: "navy", label: "Navy" },
  { key: "diplomacy", label: "Diplomatic Relations" },
  { key: "merchantMarine", label: "Merchant Marine" },
] as const;
export type ScoreSheetCategory = (typeof SCORE_SHEET_CATEGORIES)[number]["key"];

export interface ScoreSheet {
  nationId: NationId;
  points: Record<ScoreSheetCategory, number>;
  subtotal: number;
  multiplier: number;
  total: number;
}

/** Whole years left before the turn limit (4 turns a year) when the game ended before it; 0 otherwise. */
function yearsLeft(state: GameState): number {
  if (!state.gameOver || state.gameOver.winnerId === undefined) return 0;
  const limit = state.turnLimit ?? TIME_CONFIG.TURN_LIMIT;
  return Math.max(0, Math.floor((limit - state.gameOver.turn) / 4));
}

export function scoreSheet(state: GameState, nationId: NationId): ScoreSheet {
  const nation = nationById(state, nationId);
  const w = SCORE_SHEET;
  const network = state.transportNetwork.railroadNetworks?.[nationId];
  const hubs = (network?.depots.filter((d) => d.isActive).length ?? 0) + (network?.ports.filter((p) => p.isActive).length ?? 0);
  const armaments = state.fleets
    .filter((f) => f.ownerNationId === nationId)
    .flatMap((f) => f.ships)
    .reduce((sum, ship) => sum + (isWarship(ship.type) ? WARSHIPS[ship.type].armaments : 0), 0);
  const relationLevels = state.minorNations
    .filter((m) => m.colonyOf === undefined)
    .reduce((sum, m) => {
      const pair = relationOf(state, nationId, m.id);
      return sum + (pair && pair.war === undefined ? levelOfPoints(pair.points) : 0);
    }, 0);
  const points: Record<ScoreSheetCategory, number> = {
    labour: nation ? labourTotal(nation.industry) * w.perLabour : 0,
    transport: (nation ? Math.max(0, nation.transportCapacity) * w.perFreightCar : 0) + hubs * w.perHub,
    // FR-067's industry part: 10 per capacity point of the mills and factories
    industry: nation ? scoreOf(state, nationId).capacity * w.perCapacity : 0,
    provinces: provincesOf(state, nationId).length * w.perProvince,
    year: state.gameOver?.winnerId === nationId ? yearsLeft(state) * w.perYearLeft : 0,
    military: Math.floor(militaryStrength(state, nationId) * w.perStrength + 1e-9),
    navy: armaments * w.perWarshipArmament,
    diplomacy: relationLevels * w.perRelationLevel,
    merchantMarine: nation ? cargoHolds(nation.merchantMarine) * w.perHold : 0,
  };
  const subtotal = SCORE_SHEET_CATEGORIES.reduce((sum, c) => sum + points[c.key], 0);
  const multiplier = DIFFICULTY_MULTIPLIER[state.difficulty] ?? 1;
  return { nationId, points, subtotal, multiplier, total: Math.round(subtotal * multiplier) };
}
