import { WARSHIPS, isWarship } from "@/definisions/ships";
import type { GameState } from "@/types/GameState";
import type { Approach, Fleet, FleetMissionIntent } from "@/types/Navy";
import { warActive } from "../diplomacy/queries";
import { provinceById } from "../world/provinces";
import { homeApproach, portApproach, portMouths } from "./approaches";

export { approachesOf, homeApproach, portApproach } from "./approaches";
export type { Approach } from "@/types/Navy";

/** A sail and a station order each occupy one fleet phase. Troops can embark from the turn after station resolution. */
const LANDING_DELAY_TURNS = 1;
export const firstLandingTurn = (stationTurn: number) => stationTurn + LANDING_DELAY_TURNS;

export const homeFleet = (state: GameState, nationId: string) =>
  state.fleets.find(f => f.ownerNationId === nationId && !f.approach && !f.voyage && f.ships.length > 0);

/** FR-781: the nation's squadron at sea between coasts, if any. */
export const fleetUnderway = (state: GameState, nationId: string) =>
  state.fleets.find(f => f.ownerNationId === nationId && f.voyage && f.ships.length > 0);

export const deployedFleet = (state: GameState, nationId: string) =>
  state.fleets.find(f => f.ownerNationId === nationId && f.approach && f.ships.length > 0);

export const fleetArms = (fleet?: Fleet): number =>
  fleet?.ships.reduce((sum, s) => sum + (isWarship(s.type) ? WARSHIPS[s.type].armaments : 0), 0) ?? 0;

/** FR-1665: every squadron of the nation holding a coast (there may be several). */
export const deployedFleets = (state: GameState, nationId: string): Fleet[] =>
  state.fleets.filter(f => f.ownerNationId === nationId && f.approach && f.ships.length > 0);

export const fleetFirepower = (fleet?: Fleet): number =>
  fleet?.ships.reduce((sum, s) => sum + s.firepower, 0) ?? 0;

export const fleetApproach = (state: GameState, fleet: Fleet) => fleet.approach ?? homeApproach(state, fleet.ownerNationId);

/**
 * FR-700: the squadron's standing mission off its coast: "landing" with a landing site, otherwise its `mission`, and
 * Blockade when none is set (every squadron before FR-700 and every one the computer sails). At the berth: undefined.
 */
export function standingMission(fleet: Fleet): "patrol" | "blockade" | "landing" | "move" | undefined {
  if (!fleet.approach) return undefined;
  if (fleet.siteSinceTurn !== undefined) return "landing";
  return fleet.mission ?? "blockade";
}

/** FR-701: Patrol and Move hold a coast without closing its ports. */
export const closesPorts = (fleet: Fleet): boolean => fleet.mission !== "patrol" && fleet.mission !== "move";

export const pendingFleetMission = (state: GameState, nationId: string) =>
  state.intents.find((i): i is FleetMissionIntent => i.kind === "fleet-mission" && i.nationId === nationId && i.turn === state.turn);

/** FR-1665: this turn's order of one squadron (each has its own). */
export const fleetMissionOf = (state: GameState, fleetId: string) =>
  state.intents.find((i): i is FleetMissionIntent => i.kind === "fleet-mission" && (i as FleetMissionIntent).fleetId === fleetId && i.turn === state.turn);

const sameApproach = (a: Approach | undefined, b: Approach) => a?.provinceId === b.provinceId && a.seaId === b.seaId;

/** Outlets of ports in the origin province, or all of the nation's ports when locating a threat. */
export function portApproaches(state: GameState, nationId: string, provinceId?: string): Approach[] {
  if (provinceId && provinceById(state, provinceId)?.ownerId !== nationId) return [];
  const home = homeApproach(state, nationId);
  const result = home && (!provinceId || home.provinceId === provinceId) ? [home] : [];
  for (const tile of state.map.tiles.flat()) {
    if (!tile.port || tile.ownerNationId !== nationId || (provinceId && tile.provinceId !== provinceId)) continue;
    for (const mouth of portMouths(state.map, nationId, tile)) {
      const approach = portApproach(state, mouth);
      if (approach && !result.some(p => sameApproach(p, approach))) result.push(approach);
    }
  }
  return result;
}

export function isPortClosed(state: GameState, nationId: string, provinceId: string, seaId: string): boolean {
  const at = { provinceId, seaId };
  const onApproach = state.fleets.filter(f => sameApproach(f.approach, at) && f.ships.some(ship => isWarship(ship.type)));
  return !onApproach.some(f => f.ownerNationId === nationId) &&
    onApproach.some(f => !f.contested && closesPorts(f) && warActive(state, nationId, f.ownerNationId));
}

export const approachIsOpen = (state: GameState, nationId: string, approach: Approach) =>
  !isPortClosed(state, nationId, approach.provinceId, approach.seaId);

export const openPortApproaches = (state: GameState, nationId: string, provinceId: string) =>
  portApproaches(state, nationId, provinceId).filter(p => approachIsOpen(state, nationId, p));

/** Public resolved positions only; a blockaded home berth still permits a relief sortie. */
export function threatenedPorts(state: GameState, nationId: string): Approach[] {
  const threats: Approach[] = [];
  let outlets: Approach[] | undefined;
  for (const fleet of state.fleets) {
    const at = fleet.approach;
    if (!at || !fleet.ships.length || !warActive(state, nationId, fleet.ownerNationId)) continue;
    outlets ??= portApproaches(state, nationId);
    if (outlets.some(p => sameApproach(p, at)) && !threats.some(p => sameApproach(p, at))) threats.push(at);
  }
  if (threats.length > 1) {
    const capital = homeApproach(state, nationId)?.provinceId;
    threats.sort((a,b) => Number(b.provinceId === capital) - Number(a.provinceId === capital) || a.provinceId.localeCompare(b.provinceId));
  }
  return threats;
}

const samePlace = (a: Fleet, b: Fleet) => a.ownerNationId === b.ownerNationId && !a.voyage && !b.voyage &&
  (a.approach ? !!b.approach && sameApproach(a.approach, b.approach) : !b.approach);

/** `into` with the other's ships; the Admiral stays with his ships (FR-1194). */
export const joined = (into: Fleet, other: Fleet): Fleet =>
  ({ ...into, ships: [...into.ships, ...other.ships], ...(!into.admiral && other.admiral && { admiral: other.admiral }) });

/** FR-1665: two squadrons of one nation off one coast on one mission are one: neither contested, and landing sites equally old. */
export const joinsAtSea = (a: Fleet, b: Fleet): boolean => !!a.approach && samePlace(a, b) && !a.contested && !b.contested &&
  standingMission(a) === standingMission(b) && a.siteSinceTurn === b.siteSinceTurn;

/**
 * FR-1666: the ships `shipIds` leave their squadron as one of their own, in the same place with the same standing orders;
 * the Admiral goes with the flagship. The new squadron is last, so the one at the berth stays the home squadron.
 */
export function detachShips(state: GameState, fleetId: string, shipIds: readonly string[]): { state: GameState; fleetId: string } {
  const fleet = state.fleets.find(f => f.id === fleetId)!;
  const going = fleet.ships.filter(s => shipIds.includes(s.id));
  if (going.length === fleet.ships.length) return { state, fleetId };
  let id = "fleet-" + going[0].id;
  while (state.fleets.some(f => f.id === id)) id += "-b";
  const stay: Fleet = { ...fleet, ships: fleet.ships.filter(s => !shipIds.includes(s.id)) };
  const detached: Fleet = { ...fleet, id, ships: going };
  if (fleet.admiral) delete (going.some(s => s.flagship) ? stay : detached).admiral;
  return { state: withFleets(state, [...state.fleets.map(f => (f.id === fleetId ? stay : f)), detached]), fleetId: id };
}

/** FR-1666: a squadron whose order was taken back joins one of ours without an order where it lies, if there is one. */
export function rejoin(state: GameState, fleetId: string): GameState {
  const fleet = state.fleets.find(f => f.id === fleetId);
  if (!fleet) return state;
  const other = state.fleets.find(f => f.id !== fleetId && f.ships.length > 0 && samePlace(f, fleet) && !fleetMissionOf(state, f.id) &&
    (!f.approach || joinsAtSea(f, fleet)));
  if (!other) return state;
  return withFleets(state, state.fleets.flatMap(f => (f.id === fleetId ? [] : f.id === other.id ? [joined(f, fleet)] : [f])));
}

/** Keep the nation's fleet index synchronized after deployment, consolidation or defeat. */
export function withFleets(state: GameState, fleets: Fleet[]): GameState {
  const nations = state.nations.map(n => {
    const ids = fleets.filter(f => f.ownerNationId === n.id).map(f => f.id);
    return ids.length === n.fleets.length && ids.every((id,i) => n.fleets[i] === id) ? n : { ...n, fleets: ids };
  });
  return { ...state, fleets, nations };
}
