// FR-663, FR-664 (M18r): merchants intercepted at sea. Rules 06 sections 3 and 7.5, rules 08 section 6: merchant ships
// never show on the map but can be caught; a blockade gives better odds against ships using that port; home-port
// warships at full strength escort merchants. The odds are inferred (the original's speeds and escorts are undocumented).
import { isWarship } from "@/definisions/ships";
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { Approach } from "@/types/Navy";
import { warActive } from "../diplomacy/queries";
import { homeApproach, homeFleet, isPortClosed } from "./fleets";

/** FR-664: the chance an exposed deal is caught, and with an escort at the home berth. */
export const INTERCEPTION_CHANCE = 1 / 2;
export const ESCORTED_INTERCEPTION_CHANCE = 1 / 4;

export interface Exposure {
  approach: Approach;
  blockaderId: NationId;
  /** The ships of the blockading squadron. */
  ships: number;
  chance: number;
}

/**
 * FR-663: whether the deals the nation's own holds carry are exposed: its home approach is closed by a squadron of a
 * country at war with it (FR-554). The blockader is the strongest such squadron there (most ships, then fleet id).
 * Public: fleet positions as settled.
 */
export function exposureOf(state: GameState, nationId: NationId): Exposure | undefined {
  const approach = homeApproach(state, nationId);
  if (!approach || !isPortClosed(state, nationId, approach.provinceId, approach.seaId)) return undefined;
  const squadron = state.fleets
    .filter(f => f.approach?.provinceId === approach.provinceId && f.approach.seaId === approach.seaId && !f.contested &&
      f.ships.some(ship => isWarship(ship.type)) && warActive(state, nationId, f.ownerNationId))
    .sort((a, b) => b.ships.length - a.ships.length || a.id.localeCompare(b.id))[0];
  if (!squadron) return undefined;
  const escort = homeFleet(state, nationId)?.ships.some(ship => isWarship(ship.type) && !ship.hullDamage);
  return { approach, blockaderId: squadron.ownerNationId, ships: squadron.ships.length,
    chance: escort ? ESCORTED_INTERCEPTION_CHANCE : INTERCEPTION_CHANCE };
}
