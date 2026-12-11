import { fleetHolds, newHomeSquadron, SHIP_TYPES, shipsOf, WARSHIP_TYPES, WARSHIPS } from "@/definisions/ships";
import type { Nation } from "@/types/Nation";
import type { Ship } from "@/types/Navy";
import { withFleets } from "../navy/fleets";
import type { TurnSystem } from "../turn/context";
import { settlementRevision, settlesUnder } from "@/types/GameState";
import { ShipType } from "@/types/Navy";

function commissionedShips(nation: Nation, turn: number): Ship[] {
  return WARSHIP_TYPES.flatMap(type => {
    const { firepower, range, armour, hull, battleMove, speed } = WARSHIPS[type];
    return Array.from({ length: nation.pendingWarships?.[type] ?? 0 }, (_, i) => ({
      id: `${nation.id}-${turn}-${type}-${i+1}`, type: WARSHIPS[type].type, firepower, range, armour, hull, battleMove, speed, experience: 0,
    }));
  });
}

export const shipyardSystem: TurnSystem = state => {
  const buildWarships = state.nations.some(n => WARSHIP_TYPES.some(t => n.pendingWarships?.[t]));
  if (!buildWarships && !state.nations.some(n => SHIP_TYPES.some(type => n.merchantMarine.pendingShips?.[type]))) return state;
  const fleets = [...state.fleets];
  const nations = state.nations.map(nation => {
    let updated = nation;
    if (buildWarships && nation.pendingWarships) {
      const built = commissionedShips(nation, state.turn);
      if (built.length) {
        const berth = fleets.findIndex(f => f.ownerNationId === nation.id && !f.approach && !f.voyage);
        if (berth >= 0) fleets[berth] = { ...fleets[berth], ships: [...fleets[berth].ships, ...built] };
        else fleets.push(newHomeSquadron(nation, built));
        updated = { ...nation, pendingWarships: {} };
      }
    }
    const marine = nation.merchantMarine;
    if (!marine.pendingShips || !Object.keys(marine.pendingShips).length) return updated;
    const ships = { ...shipsOf(marine) };
    for (const type of SHIP_TYPES) {
      const built = marine.pendingShips[type] ?? 0;
      if (built) ships[type] = (ships[type] ?? 0) + built;
    }
    return { ...updated, merchantMarine: { ...marine, ships, holds: fleetHolds(ships), pendingShips: {}, lastShipOrderTurn: state.turn } };
  });
  const built = { ...state, nations };
  return buildWarships ? withFleets(built, fleets) : built;
};

/**
 * FR-1194 (rules 08 §3, §6 [M p47]: "5 Ships of the Line give an Admiral and a free SoL; the flagship is the best ship
 * available"). The Admiral's initiative (FR-1195) is inferred `[?]`: a General adds initiative (rules 08 §7.2).
 */
export const ADMIRAL = { shipsOfTheLine: 5, name: "1st Admiral", initiativeBonus: 1 } as const;

/**
 * FR-1194: after the shipyard, each Great Power (state order) whose Ships-of-the-Line afloat, at the berth and at sea,
 * first number `ADMIRAL.shipsOfTheLine` earns the Admiral, once a game (`admiralAwarded`): a free flagship, the best
 * battleship it can build (era 1: a Ship-of-the-Line), joins its squadron at the home berth (made when it has none), which
 * takes the Admiral; `admiral-awarded`. Province maps from rules "j10" only (FR-1198).
 */
export const admiralSystem: TurnSystem = (state, ctx) => {
  if (settlementRevision(state) === "m18d" || !settlesUnder(ctx.rulesRevision, "j10")) return state;
  const count = (nationId: string) => state.fleets.filter(f => f.ownerNationId === nationId)
    .reduce((sum, f) => sum + f.ships.filter(ship => ship.type === ShipType.ShipOfTheLine).length, 0);
  const earning = state.nations.filter(n => !n.admiralAwarded && count(n.id) >= ADMIRAL.shipsOfTheLine);
  if (!earning.length) return state;
  const fleets = [...state.fleets];
  for (const nation of earning) {
    const { firepower, range, armour, hull, battleMove, speed } = WARSHIPS.shipOfTheLine;
    const flagship: Ship = { id: `${nation.id}-${state.turn}-flagship`, type: ShipType.ShipOfTheLine, firepower, range, armour, hull,
      battleMove, speed, experience: 0, flagship: true };
    const admiral = { name: ADMIRAL.name, initiativeBonus: ADMIRAL.initiativeBonus, experience: 0 };
    const berth = fleets.findIndex(f => f.ownerNationId === nation.id && !f.approach && !f.voyage);
    if (berth >= 0) fleets[berth] = { ...fleets[berth], ships: [...fleets[berth].ships, flagship], admiral };
    else fleets.push({ ...newHomeSquadron(nation, [flagship]), admiral });
    const home = fleets[berth >= 0 ? berth : fleets.length - 1];
    ctx.emit({ type: "admiral-awarded", nationId: nation.id, fleetId: home.id, name: ADMIRAL.name });
  }
  const ids = new Set(earning.map(n => n.id));
  const awarded = { ...state, nations: state.nations.map(n => (ids.has(n.id) ? { ...n, admiralAwarded: true as const } : n)) };
  return withFleets(awarded, fleets);
};
