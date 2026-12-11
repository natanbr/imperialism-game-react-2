import type { Nation } from "@/types/Nation";
import { ShipType, type Fleet, type Ship } from "@/types/Navy";
import { GoodsType, MaterialType, ResourceType } from "@/types/Resource";

/**
 * Military rules §6. Armaments are both the construction cost and the landing allowance. Stats are the manual's; costs are
 * documented for the Frigate, Ship-of-the-Line and Raider only, the rest are inferred [?] (FR-1174, gaps D2): steam ships
 * take 10 coal and no fabric as the Raider, armour is steel, armaments rise with firepower as Frigate 2 -> Ship-of-the-Line 5.
 */
export const WARSHIPS = {
  frigate: { type: ShipType.Frigate, name: "Frigate", plural: "Frigates", armaments: 2, lumber: 5, fabric: 2, steel: 0, coal: 0,
    firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, requiredTechnology: null },
  shipOfTheLine: { type: ShipType.ShipOfTheLine, name: "Ship-of-the-Line", plural: "Ships-of-the-Line",
    armaments: 5, lumber: 8, fabric: 3, steel: 0, coal: 0, firepower: 6, range: 6, armour: 20, hull: 65, battleMove: 3, speed: 2,
    requiredTechnology: null },
  /** FR-1173: cost documented (rules 08 §6). */
  raider: { type: ShipType.Raider, name: "Raider", plural: "Raiders", armaments: 3, lumber: 6, fabric: 0, steel: 0, coal: 10,
    firepower: 3, range: 7, armour: 20, hull: 30, battleMove: 7, speed: 5, requiredTechnology: "paddlewheels" },
  /** FR-1174: cost inferred [?]. */
  ironclad: { type: ShipType.Ironclad, name: "Ironclad", plural: "Ironclads", armaments: 5, lumber: 4, fabric: 0, steel: 4, coal: 10,
    firepower: 5, range: 8, armour: 55, hull: 50, battleMove: 5, speed: 3, requiredTechnology: "advancedIronWorking" },
  /** FR-1174: cost inferred [?]. */
  armouredCruiser: { type: ShipType.ArmouredCruiser, name: "Armoured Cruiser", plural: "Armoured Cruisers", armaments: 6, lumber: 0,
    fabric: 0, steel: 6, coal: 10, firepower: 6, range: 9, armour: 50, hull: 40, battleMove: 8, speed: 6,
    requiredTechnology: "marineEngineering" },
  /** FR-1174: cost inferred [?]. */
  advancedIronclad: { type: ShipType.AdvancedIronclad, name: "Advanced Ironclad", plural: "Advanced Ironclads", armaments: 8, lumber: 0,
    fabric: 0, steel: 8, coal: 10, firepower: 10, range: 10, armour: 60, hull: 70, battleMove: 6, speed: 4,
    requiredTechnology: "steelArmourPlate" },
  /** FR-1174: cost inferred [?]. */
  battleCruiser: { type: ShipType.BattleCruiser, name: "Battle Cruiser", plural: "Battle Cruisers", armaments: 10, lumber: 0,
    fabric: 0, steel: 10, coal: 10, firepower: 18, range: 13, armour: 55, hull: 90, battleMove: 9, speed: 6,
    requiredTechnology: "improvedRangeFinding" },
  /** FR-1174: cost inferred [?]. */
  dreadnought: { type: ShipType.Dreadnought, name: "Dreadnought", plural: "Dreadnoughts", armaments: 12, lumber: 0, fabric: 0,
    steel: 12, coal: 10, firepower: 20, range: 13, armour: 70, hull: 115, battleMove: 7, speed: 5,
    requiredTechnology: "improvedRangeFinding" },
} as const;
export type WarshipType = keyof typeof WARSHIPS;
export const WARSHIP_TYPES = Object.keys(WARSHIPS) as WarshipType[];
export const isWarship = (key: string): key is WarshipType => Object.hasOwn(WARSHIPS, key);
export type WarshipCounts = Partial<Record<WarshipType, number>>;

/** New commissioned ships form a home squadron with the identity of its first hull. */
export function newHomeSquadron(nation: Pick<Nation, "id" | "name">, ships: Ship[]): Fleet {
  return { id: "fleet-" + ships[0].id, ownerNationId: nation.id, name: nation.name + " squadron",
    location: "berth", aggression: "normal", ships };
}

/** Rules 06 §3. The Paddlewheeler's card was seen (FR-1171); the Freighter's holds and cost are inferred [?] (FR-1172, gaps H7). */
export const SHIPS = {
  trader: { name: "Trader", plural: "Traders", lumber: 4, fabric: 2, steel: 0, coal: 0, holds: 2, requiredTechnology: null },
  indiaman: { name: "Indiaman", plural: "Indiamen", lumber: 7, fabric: 3, steel: 0, coal: 0, holds: 4, requiredTechnology: null },
  clipper: { name: "Clipper", plural: "Clippers", lumber: 6, fabric: 2, steel: 0, coal: 0, holds: 4, requiredTechnology: "streamlinedHulls" },
  paddlewheeler: { name: "Paddlewheeler", plural: "Paddlewheelers", lumber: 6, fabric: 0, steel: 2, coal: 10, holds: 8,
    requiredTechnology: "paddlewheels" },
  freighter: { name: "Freighter", plural: "Freighters", lumber: 0, fabric: 0, steel: 8, coal: 10, holds: 12,
    requiredTechnology: "marineEngineering" },
} as const;

export type MerchantShipType = keyof typeof SHIPS;
export type ShipCounts = Partial<Record<MerchantShipType, number>>;
export const SHIP_TYPES = Object.keys(SHIPS) as MerchantShipType[];

/** Pre-Shipyard v1 saves record only the four holds per starting Indiaman. */
export const shipsOf = (marine: Nation["merchantMarine"]): ShipCounts =>
  marine.ships ?? { indiaman: marine.holds / SHIPS.indiaman.holds };

export const fleetHolds = (ships: ShipCounts): number =>
  SHIP_TYPES.reduce((sum, type) => sum + (ships[type] ?? 0) * SHIPS[type].holds, 0);

export const cargoHolds = (marine: Nation["merchantMarine"] | undefined): number =>
  Math.max(0, Math.floor(marine?.ships ? fleetHolds(marine.ships) : marine?.holds ?? 0));

/** FR-1175: what a ship takes from the warehouse when ordered, in the order the Shipyard lists it. */
export const SHIP_MATERIALS = [GoodsType.Armaments, MaterialType.Lumber, MaterialType.Fabric, MaterialType.Steel, ResourceType.Coal] as const;
export type ShipMaterial = (typeof SHIP_MATERIALS)[number];

/** FR-1175: a ship's cost, only the materials it needs (no zero entries). */
export function shipCost(ship: MerchantShipType | WarshipType): Partial<Record<ShipMaterial, number>> {
  const def: Partial<Record<ShipMaterial, number>> = isWarship(ship) ? WARSHIPS[ship] : SHIPS[ship];
  return Object.fromEntries(SHIP_MATERIALS.flatMap(m => (def[m] ?? 0) > 0 ? [[m, def[m]!]] : []));
}

/** FR-1177: the invention a ship needs, or null for the ships every nation builds from the start. */
export const shipTechnology = (ship: MerchantShipType | WarshipType): string | null =>
  isWarship(ship) ? WARSHIPS[ship].requiredTechnology : SHIPS[ship].requiredTechnology;
