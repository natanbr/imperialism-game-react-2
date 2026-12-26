// types/Nation.ts
import { CityId, NationId, FleetId } from "./Common";
import { IndustryState } from './Industry';
import { WarehouseCommodities } from './Resource';
import type { RegimentId } from "./Common";
import type { RegimentType } from "./Unit";
import type { General } from "./Army";
import type { ShipCounts, WarshipCounts } from "@/definisions/ships";
import type { UniversityCivilian } from "@/definisions/universityFees";

/** Who gives a nation its orders (FR-099): the person at this client, or a scripted player. */
export type NationController = "human" | "scripted";

export interface Nation {
  id: NationId;
  name: string;
  /** Palette slot, 1 for the first nation founded: the map draws it in --color-nation-<slot> (FR-097). */
  colorSlot: number;
  /** At End Turn the store asks the player of every non-human nation for its orders (FR-099). */
  controller: NationController;
  treasury: number;
  /** Purchased technologies (FR-520). Orders paid this turn take effect after End Turn. */
  technologies?: string[];
  /**
   * FR-1257 (J20, OC-33): the turn each technology was bought (its order paid), recorded when it became the nation's.
   * Display only ("Purchased in"); none for a starting technology or one bought in a save from before J20.
   */
  technologyTurns?: Record<string, number>;
  /** Set only during replay of the old rules that allowed imported oil to feed a refinery. */
  legacyOilSupply?: true;
  pendingTechnologies?: string[];
  /** Inert fields in earlier v1 games. Only the openCredit Order creates an account. */
  debt?: number;
  creditLimit?: number;
  creditAccount?: {
    limit: number;
    saleReceipts: number[];
    /** FR-1580: the printed interest rate above its lowest, and FR-1581: the bank's warnings given; absent at the lowest and at none. */
    rate?: number;
    warnings?: 1 | 2;
  };

  // Relations, treaties, trade policies and grants live in state.diplomacy (FR-151); the provinces
  // a nation holds are the state.provinces it owns (FR-148, provincesOf); its colonies are the minor
  // nations whose `colonyOf` names it (FR-146).

  cities: CityId[];
  // Its regiments are the state.armies it owns (FR-204, armiesOf).
  fleets: FleetId[];
  pendingWarships?: WarshipCounts;

  merchantMarine: {
    holds: number;       // total cargo holds
    avgSpeed: number;    // affects interception odds
    ships?: ShipCounts;
    pendingShips?: ShipCounts;
    tradeHistory?: { used: number; holds: number }[];
    lastShipOrderTurn?: number;
  };

  /** Freight cars in service: units of goods shipped to the warehouse per turn. */
  transportCapacity: number;
  /**
   * Freight cars ordered this turn, paid when ordered. The production phase builds the ones the
   * labour covers and leaves that count here; the turn housekeeping then adds them to
   * transportCapacity, so they carry goods from the next turn (NR-016, FR-101).
   */
  transportCapacityPendingIncrease?: number;

  warehouse: Record<WarehouseCommodities, number>;
  industry: IndustryState;
  /**
   * The regiments ordered this turn by type (FR-200, `setRecruitment`), paid when ordered; they join the army in the
   * capital province at End Turn (FR-201). Absent or empty when none.
   */
  recruiting?: Partial<Record<RegimentType, number>>;
  /** FR-710: this turn's paid upgrades, regiment id to the type it becomes after End Turn; absent when none. */
  upgrading?: Record<RegimentId, RegimentType>;
  /** FR-714: its Generals, in award order; absent when none. */
  generals?: General[];
  /** FR-714: how many Generals it was ever awarded (one per `GENERALS.armsThresholds` entry reached); absent when none. */
  generalsAwarded?: number;
  /** FR-1194: set once its Ships-of-the-Line first reached five and earned the Admiral and his flagship; absent before. */
  admiralAwarded?: true;
  /** Civilians paid for this turn. An older save has no pending University orders. */
  university?: Partial<Record<UniversityCivilian, number>>;
}
