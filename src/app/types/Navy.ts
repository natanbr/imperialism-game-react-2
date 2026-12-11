// types/Navy.ts
import type { NationId, ProvinceId, SeaZoneId } from "./Common";
import type { Intent } from "./Intent";

export enum ShipType {
  Frigate = "frigate",
  ShipOfTheLine = "shipOfTheLine",
  Raider = "raider",
  Ironclad = "ironclad",
  ArmouredCruiser = "armouredCruiser",
  AdvancedIronclad = "advancedIronclad",
  BattleCruiser = "battleCruiser",
  Dreadnought = "dreadnought",
}

export interface Ship {
  id: string;
  type: ShipType;
  firepower: number;
  range: number;      // combat range
  armour: number;
  hull: number;       // full hull strength
  /** Hull points lost. Absent on an undamaged ship, including old saves. */
  hullDamage?: number;
  battleMove: number;
  speed: number;      // sea zones per turn
  experience: number; // medals 0..4
  flagship?: boolean;
}

export interface Approach {
  provinceId: ProvinceId;
  /** The lowest ocean tile in this connected sea, in row then column order. */
  seaId: SeaZoneId;
}

export interface FleetMissionIntent extends Intent {
  kind: "fleet-mission";
  fleetId: string;
  /** FR-700: "patrol", "blockade" and "move" are the Task Force Report's standing missions, at `provinceId`'s coast. */
  /** FR-829: "sortie", a relief sortie against the blockade of our port at `provinceId`. */
  mission: "sail" | "station" | "return" | "patrol" | "blockade" | "move" | "sortie";
  provinceId?: ProvinceId;
}

export type FleetAggression = "low" | "normal" | "high";
export const FLEET_AGGRESSIONS: readonly FleetAggression[] = ["low", "normal", "high"];

export interface Fleet {
  id: string;
  name: string;
  ownerNationId: NationId;
  ships: Ship[];
  location: SeaZoneId;
  /** At the home berth when absent. */
  approach?: Approach;
  /** The turn the landing site was established. Embarkation starts on the following turn. */
  siteSinceTurn?: number;
  contested?: boolean;
  /** Opposing fleets still contesting the approach after this turn's battles. */
  contestedWith?: string[];
  admiral?: {
    name: string;
    initiativeBonus: number;
    experience: number; // 0..4
  };
  /**
   * FR-1116, FR-1196 (rules 08 §6): whether its commander accepts a sea battle. "low" avoids it unless cornered, "high"
   * always engages, "normal" engages an enemy no stronger than itself. Every squadron starts "normal"; so the computer's.
   */
  aggression: FleetAggression;
  /**
   * FR-700 (Task Force Report): the standing mission off its coast. Absent means Blockade (every squadron before FR-700
   * and every squadron the computer sails); a landing site is `siteSinceTurn`. "patrol" and "move" never close a port
   * (FR-701); "patrol" exposes enemy merchants on its sea at lower odds than a blockade (FR-702).
   */
  mission?: "patrol" | "blockade" | "landing" | "move";
  targetPortCityId?: string;
  /**
   * FR-781: at sea between coasts, on a voyage longer than one turn. The squadron has no approach (it blockades,
   * patrols, closes and fights nowhere) and is not at the berth. Absent on every squadron in port or off a coast.
   */
  voyage?: Voyage;
}

export interface Voyage {
  /** The coast it is bound for; absent when it is going home to the berth. */
  to?: Approach;
  /** The standing mission it takes up on arrival (FR-700); absent is Blockade. */
  mission?: "patrol" | "move";
  /** Sea region ids from where it set out to where it is bound, both included (FR-780). */
  route: string[];
  /** The index in `route` of the region it is in now. */
  reached: number;
}

export interface NavalBattleSide {
  nationId: NationId;
  /** Firepower still afloat at the end of this engagement. */
  firepower: number;
  /** Pre-battle-report saves contain only the side's firepower. */
  ships?: { id: string; type: ShipType; hullBefore: number; hullAfter: number }[];
}

export interface NavalEngagement extends Approach {
  nationIds: [NationId, NationId];
  rounds: number;
}
