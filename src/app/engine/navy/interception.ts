// FR-667, FR-668 (M18r): merchants intercepted at sea. Rules 06 sections 3 and 7.5, rules 08 section 6: merchant ships
// never show on the map but can be caught; a blockade gives better odds against ships using that port; home-port
// warships at full strength escort merchants. The odds are inferred (the original's speeds and escorts are undocumented).
import { isWarship } from "@/definisions/ships";
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { Approach } from "@/types/Navy";
import { warActive } from "../diplomacy/queries";
import { closesPorts, homeApproach, homeFleet, isPortClosed } from "./fleets";
import { tradePort } from "./ports";

/** FR-668: the chance an exposed deal is caught, and with an escort at the home berth. */
export const INTERCEPTION_CHANCE = 1 / 2;
export const ESCORTED_INTERCEPTION_CHANCE = 1 / 4;
/**
 * FR-702: a patrol on the same sea, not a blockade of the port: half a blockade's odds (rules 08 section 6: a blockade
 * has "better odds against ships using it"). Inferred, like FR-668's; recorded as an assumption on the roadmap.
 */
export const PATROL_INTERCEPTION_CHANCE = 1 / 4;
export const ESCORTED_PATROL_INTERCEPTION_CHANCE = 1 / 8;

export interface Exposure {
  approach: Approach;
  blockaderId: NationId;
  /** The ships of the blockading squadron. */
  ships: number;
  chance: number;
  /** FR-702: set when a patrol, not a blockade, exposes the deals. */
  mission?: "patrol";
}

/**
 * FR-667: whether the deals the nation's own holds carry are exposed: its home approach is closed by a squadron of a
 * country at war with it (FR-554). The blockader is the strongest such squadron there (most ships, then fleet id).
 * Public: fleet positions as settled. `reroute` (FR-823, rules "ports"): the deals sail from the trade port instead.
 */
export function exposureOf(state: GameState, nationId: NationId, rules: { reroute?: boolean } = {}): Exposure | undefined {
  const approach = homeApproach(state, nationId);
  if (!approach) return undefined;
  // FR-823 (rules "ports"): merchants sail from an open port joined to the capital by rail; only a Patrol on its sea
  // catches them there. With none, they run the capital's blockade as before.
  const rerouted = rules.reroute ? tradePort(state, nationId) : undefined;
  if (rerouted) return patrolExposure(state, nationId, rerouted.approach);
  if (!isPortClosed(state, nationId, approach.provinceId, approach.seaId)) return patrolExposure(state, nationId, approach);
  const squadron = state.fleets
    .filter(f => f.approach?.provinceId === approach.provinceId && f.approach.seaId === approach.seaId && !f.contested &&
      closesPorts(f) && f.ships.some(ship => isWarship(ship.type)) && warActive(state, nationId, f.ownerNationId))
    .sort((a, b) => b.ships.length - a.ships.length || a.id.localeCompare(b.id))[0];
  if (!squadron) return undefined;
  return { approach, blockaderId: squadron.ownerNationId, ships: squadron.ships.length,
    chance: escorted(state, nationId) ? ESCORTED_INTERCEPTION_CHANCE : INTERCEPTION_CHANCE };
}

const escorted = (state: GameState, nationId: NationId): boolean =>
  homeFleet(state, nationId)?.ships.some(ship => isWarship(ship.type) && !ship.hullDamage) ?? false;

/**
 * FR-702: with the home approach open, the deals are still exposed to an uncontested squadron of a country at war with
 * the nation patrolling any coast on the same sea (rules 08 section 6: Patrol intercepts all hostile ships). The
 * strongest such patrol (most ships, then fleet id) catches them, with the lower patrol odds.
 */
function patrolExposure(state: GameState, nationId: NationId, approach: Approach): Exposure | undefined {
  const squadron = state.fleets
    .filter(f => f.mission === "patrol" && f.approach?.seaId === approach.seaId && !f.contested &&
      f.ships.some(ship => isWarship(ship.type)) && warActive(state, nationId, f.ownerNationId))
    .sort((a, b) => b.ships.length - a.ships.length || a.id.localeCompare(b.id))[0];
  if (!squadron) return undefined;
  return { approach, blockaderId: squadron.ownerNationId, ships: squadron.ships.length, mission: "patrol",
    chance: escorted(state, nationId) ? ESCORTED_PATROL_INTERCEPTION_CHANCE : PATROL_INTERCEPTION_CHANCE };
}
