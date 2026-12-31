import type { CountryId, NationId, ProvinceId, RegimentId, TileId } from "@/types/Common";
import type { GrantAmount, Overture, SubsidyPercent, WithdrawableOverture } from "@/types/Diplomacy";
import type { ConstructionKind } from "@/types/jobs/ConstructionJob";
import type { BuildingType, ProductionOutput, WorkerGrade } from "@/types/Industry";
import type { TradeCommodity } from "@/types/Market";
import type { RegimentType } from "@/types/Unit";
import type { FleetAggression } from "@/types/Navy";
import type { MerchantShipType, WarshipType } from "@/definisions/ships";
import type { UniversityCivilian } from "@/definisions/universityFees";

/**
 * Everything a player (human UI or AI) can do is an Order. Each order names its nation and the
 * exact worker and tile it acts on, so no order can touch more than one worker (FR-003).
 */
interface OrderBase {
  nationId: NationId;
}

export interface OpenCreditOrder extends OrderBase {
  kind: "openCredit";
}

/** FR-1571: the site of the capital, chosen once before anything else on Normal and above. */
export interface ChooseCapitalSiteOrder extends OrderBase {
  kind: "chooseCapitalSite";
  tileId: TileId;
}

/** Plain move to any owned land tile. */
export interface MoveWorkerOrder extends OrderBase {
  kind: "moveWorker";
  workerId: string;
  toTileId: TileId;
}

/**
 * Engineer moves onto an adjacent tile without rail and builds the rail section from the tile he
 * leaves, when that is a rail node (the map's rail-on-move); else from the target's first rail
 * neighbour (FR-137).
 */
export interface MoveAndBuildRailOrder extends OrderBase {
  kind: "moveAndBuildRail";
  workerId: string;
  toTileId: TileId;
}

/** Prospector starts prospecting the tile it stands on. */
export interface StartProspectingOrder extends OrderBase {
  kind: "startProspecting";
  workerId: string;
  tileId: TileId;
}

/** Farmer, rancher, forester, miner or driller raises the tile's resource one level (FR-630: never the Developer). */
export interface StartDevelopmentOrder extends OrderBase {
  kind: "startDevelopment";
  workerId: string;
  tileId: TileId;
}

/**
 * FR-681: a Demo-only testing switch (FR-561). "freeDevelopment" lets the human's Farmer, Rancher, Forester, Miner and
 * Driller raise a level with no invention and no price while on. Refused on every other level (NR-037).
 */
export interface SetDebugOptionOrder extends OrderBase {
  kind: "setDebugOption";
  option: DebugOption;
  on: boolean;
}

export type DebugOption = "freeDevelopment";

/**
 * FR-760: the human elected by the Council before the last meeting declines and plays on (rules 01 section 4, v1.1 readme:
 * "a solo player elected before 1915 may refuse and keep playing"). The one order accepted after game over.
 */
export interface DeclineCouncilOrder extends OrderBase {
  kind: "declineCouncil";
}

/** Engineer builds the named structure on the tile it stands on. */
export interface StartConstructionOrder extends OrderBase {
  kind: "startConstruction";
  workerId: string;
  tileId: TileId;
  structure: ConstructionKind;
  /**
   * Rail only: the neighbouring rail node the section starts from; the tile may then already have
   * rail (FR-137). Without it, the tile's first rail neighbour, onto a tile without rail.
   */
  fromTileId?: TileId;
}

/** Move, then start prospecting on the target; all or nothing (FR-007). */
export interface MoveAndStartProspectingOrder extends OrderBase {
  kind: "moveAndStartProspecting";
  workerId: string;
  toTileId: TileId;
}

/** Move, then start development on the target; all or nothing (FR-007). */
export interface MoveAndStartDevelopmentOrder extends OrderBase {
  kind: "moveAndStartDevelopment";
  workerId: string;
  toTileId: TileId;
}

/** Move, then build the named structure on the target; all or nothing (FR-007). */
export interface MoveAndStartConstructionOrder extends OrderBase {
  kind: "moveAndStartConstruction";
  workerId: string;
  toTileId: TileId;
  structure: ConstructionKind;
  /** Rail only: as on `startConstruction` (FR-137). */
  fromTileId?: TileId;
}

/**
 * FR-632: the Developer moves to the Minor Nation tile if needed and buys it, all or nothing (FR-007). The price, 20 x the
 * board price, is paid now; the purchase is an intent the End Turn settles (FR-633), refunded by `cancelWorkerAction`.
 */
export interface BuyLandOrder extends OrderBase {
  kind: "buyLand";
  workerId: string;
  tileId: TileId;
}

/** Undo this turn's move, or stop the worker's job, for the worker on `tileId`. */
export interface CancelWorkerActionOrder extends OrderBase {
  kind: "cancelWorkerAction";
  workerId: string;
  tileId: TileId;
}

/** Replace the nation's per-commodity transport plan for the coming turns. */
export interface SetTransportAllocationsOrder extends OrderBase {
  kind: "setTransportAllocations";
  allocations: Record<string, number>;
  /**
   * FR-652: the raw food the logistics phase tops up to, from any raw food left, before it serves the first set amount
   * that is not raw food. The computer's meal reservation sets it, and the human's 'Feed workers first' tick (C7,
   * FR-910: `workersMealFloor`, 0 kept as the tick on); an Order without it (an unticked human Order, every recorded one
   * before FR-652) ships as FR-389 says.
   */
  mealFloor?: number;
}

/**
 * Order (`delta` > 0) freight cars in the railyard: 1 lumber + 1 steel each now, 2 labour each in
 * the production phase. A negative `delta` gives back part of this turn's order for a refund (FR-039).
 */
export interface ChangeTransportCapacityOrder extends OrderBase {
  kind: "changeTransportCapacity";
  delta: number;
}

/** Set a building's standing production order for one of its outputs (FR-036). */
export interface SetProductionOrder extends OrderBase {
  kind: "setProduction";
  building: BuildingType;
  /** Defaults to the building's first output (lumber, hardware). */
  output?: ProductionOutput;
  amount: number;
}

/**
 * Raise a capped building `delta` capacity steps (default 1), paid with lumber and steel now
 * (FR-038). A negative delta cancels that many of this turn's steps, the last first, with a
 * refund (FR-057).
 */
export interface ExpandBuildingOrder extends OrderBase {
  kind: "expandBuilding";
  building: BuildingType;
  delta?: number;
}

/**
 * FR-685: build or enlarge the Power Plant `delta` capacity steps (default 1), paid with lumber and steel now; a
 * negative delta cancels this turn's steps with a refund. Needs Oil Drilling.
 */
export interface ExpandPowerPlantOrder extends OrderBase {
  kind: "expandPowerPlant";
  delta?: number;
}

/** FR-686: the fuel the Power Plant burns each turn, a standing order up to its capacity. */
export interface SetPowerPlantOrder extends OrderBase {
  kind: "setPowerPlant";
  fuel: number;
}

/** Train `delta` workers one grade up this turn; a negative delta cancels with a refund (FR-041). */
export interface TrainWorkersOrder extends OrderBase {
  kind: "trainWorkers";
  from: WorkerGrade;
  delta: number;
}

/** Recruit `delta` migrants for canned food, clothing and furniture (FR-042). */
export interface RecruitWorkersOrder extends OrderBase {
  kind: "recruitWorkers";
  delta: number;
}

/**
 * Set this turn's world-market offer of a commodity to `amount` units: they leave the warehouse
 * now and are paid in the trade phase; a lower amount gives the difference back (FR-061).
 */
export interface SellCommodityOrder extends OrderBase {
  kind: "sellCommodity";
  commodity: TradeCommodity;
  amount: number;
}

/**
 * Set this turn's world-market bid for a commodity to `amount` units, paid now at the world price;
 * they reach the warehouse at the end of the turn. A lower amount is refunded (FR-062).
 */
export interface BuyCommodityOrder extends OrderBase {
  kind: "buyCommodity";
  commodity: TradeCommodity;
  amount: number;
}

/**
 * FR-1241 (J18; rules 06 section 2, 11 section 1.1): of this turn's bid for `commodity`, buy `amount` units from `sellerId`
 * (a minor that offers it, or another Great Power that offered it last turn or still has it unsold); 0 removes the pick.
 * The trade phase keeps those units for that seller, and seeks what it does not have from the others (FR-1243, FR-1244).
 */
export interface BuyFromOrder extends OrderBase {
  kind: "buyFrom";
  commodity: TradeCommodity;
  sellerId: CountryId;
  amount: number;
}

/**
 * FR-1520 (rules 11 section 1.1): the answer to one Offer Sheet of this turn's trade phase: take `units` of the commodity
 * from `sellerId` (0: reject), and with `noMore` no further offer of the commodity this turn. Several for one seller answer
 * its sheets in order. Given while End Turn asks; the trade phase caps it by what reached the nation, its holds and money.
 */
export interface AnswerOfferOrder extends OrderBase {
  kind: "answerOffer";
  commodity: TradeCommodity;
  sellerId: CountryId;
  units: number;
  noMore?: true;
}

/**
 * Diplomacy (FR-161, decision 5): each of these stores an intent that the diplomacy phase resolves at End
 * Turn; nothing of the target changes when it is applied. A consulate ($500), an embassy ($5,000) and a
 * grant are paid when ordered; every one can be taken back until End Turn (`withdrawOverture`).
 */
export interface ProposeOvertureOrder extends OrderBase {
  kind: "proposeOverture";
  overture: Overture;
  targetId: CountryId;
}

/** A grant of one of the four Imp1 sizes, once or locked (repeated each turn, FR-170). A second one this turn for the target replaces it. */
export interface GiveGrantOrder extends OrderBase {
  kind: "giveGrant";
  targetId: CountryId;
  amount: GrantAmount;
  locked: boolean;
}

/** The nation's subsidy toward the target (0 removes it) and whether it boycotts it (FR-171). A second one this turn replaces it. */
export interface SetTradePolicyOrder extends OrderBase {
  kind: "setTradePolicy";
  targetId: CountryId;
  subsidyPercent: 0 | SubsidyPercent;
  boycott: boolean;
  /** FR-750: toward another Great Power only, start (true) or lift (false) our colony boycott; absent keeps it as it stands. */
  colonyBoycott?: boolean;
}

/** Takes back this turn's overture, grant or trade policy with its cost; "grant" with none this turn ends a standing locked grant. */
export interface WithdrawOvertureOrder extends OrderBase {
  kind: "withdrawOverture";
  overture: WithdrawableOverture;
  targetId: CountryId;
}

/** Answers a proposal made to the nation last turn (FR-166, FR-175); a second answer this turn replaces the first. */
export interface AnswerProposalOrder extends OrderBase {
  kind: "answerProposal";
  proposalId: string;
  accept: boolean;
}

/**
 * How many regiments of the type the nation recruits this turn (FR-200), like `setProduction`: raising it takes the
 * difference's cash, armaments, horses and workers (one of the regiment's grade each) at once, lowering it gives them
 * back. The regiments join the army in the capital province at End Turn (FR-201).
 */
export interface SetRecruitmentOrder extends OrderBase {
  kind: "setRecruitment";
  regiment: RegimentType;
  count: number;
}

/**
 * FR-710: order (`upgrade` true) or withdraw the upgrade of one regiment to its category's best type. Paid when ordered
 * (the new type's cash and armaments; no worker, no horse); the regiment changes type after End Turn.
 */
export interface SetUpgradeOrder extends OrderBase {
  kind: "setUpgrade";
  regimentId: RegimentId;
  upgrade: boolean;
}

/**
 * FR-715: moves one of the nation's Generals to a province it holds, at once (staff travel is not modelled). He
 * commands the army there from the next battle on.
 */
export interface MoveGeneralOrder extends OrderBase {
  kind: "moveGeneral";
  generalId: string;
  provinceId: ProvinceId;
}

/**
 * FR-717: sets regiments of the nation's army in the province to defend (on guard there: no march, no disband, not in
 * the Defense Minister's deployment) or back to active, at once. Not militia; a regiment set to defend has no march,
 * attack or disband ordered this turn.
 */
export interface SetStanceOrder extends OrderBase {
  kind: "setStance";
  provinceId: ProvinceId;
  regimentIds: RegimentId[];
  stance: "active" | "defend";
}

/**
 * Marches regiments of the nation's army in `fromProvinceId` into a bordering province (FR-205): stores a move intent
 * that the combat phase resolves (FR-206). A later order for a regiment replaces its earlier one.
 */
export interface MoveArmyOrder extends OrderBase {
  kind: "moveArmy";
  /** Omitted for the ordinary adjacent march or attack, including historical orders. */
  via?: "rail" | "sea";
  fromProvinceId: ProvinceId;
  regimentIds: RegimentId[];
  toProvinceId: ProvinceId;
}

/** Takes the regiments out of this turn's move intents (FR-205). */
export interface CancelArmyMoveOrder extends OrderBase {
  kind: "cancelArmyMove";
  regimentIds: RegimentId[];
}

/**
 * Disbands regiments of the nation's army in the province; nothing comes back (FR-207). `atOnce` (FR-1662): they leave as
 * the order is given. Without it, as in the order logs of older games, they leave at End Turn, before the upkeep step.
 */
export interface DisbandRegimentsOrder extends OrderBase {
  kind: "disbandRegiments";
  provinceId: ProvinceId;
  regimentIds: RegimentId[];
  atOnce?: true;
}

/** Takes the regiments out of this turn's disband intents, so they stay (FR-207; M8 review F4). */
export interface CancelDisbandOrder extends OrderBase {
  kind: "cancelDisband";
  regimentIds: RegimentId[];
}

export interface SetUniversityOrder extends OrderBase {
  kind: "setUniversity";
  civilianType: UniversityCivilian;
  count: number;
}

/** The civilian becomes an expert worker again (FR-512): with `atOnce` as the order is given (FR-1662), without it at End Turn. */
export interface DisbandCivilianOrder extends OrderBase {
  kind: "disbandCivilian";
  workerId: string;
  atOnce?: true;
}

export interface CancelDisbandCivilianOrder extends OrderBase {
  kind: "cancelDisbandCivilian";
  workerId: string;
}

export interface SetShipyardOrder extends OrderBase {
  kind: "setShipyard";
  ship: MerchantShipType | WarshipType;
  count: number;
}

export interface SetFleetMissionOrder extends OrderBase {
  kind: "setFleetMission";
  fleetId: string;
  /**
   * FR-700: "patrol", "blockade" and "move" set the standing mission at `provinceId`, sailing there first when it is
   * another coast. FR-829: "sortie" sends the home squadron against the blockade of our port at `provinceId`.
   */
  mission: "sail" | "station" | "return" | "cancel" | "patrol" | "blockade" | "move" | "sortie";
  provinceId?: ProvinceId;
  /** FR-1666: only these ships of the squadron take the order, as a squadron of their own; absent: all of them. */
  shipIds?: string[];
}

/**
 * FR-1197 (FR-1116, rules 08 §6): sets the squadron's aggression at once: whether its commander accepts a sea battle
 * (FR-1196). The computer never sends it, so its squadrons stay "normal".
 */
export interface SetFleetAggressionOrder extends OrderBase {
  kind: "setFleetAggression";
  fleetId: string;
  aggression: FleetAggression;
}

export type CivilianOrder = SetUniversityOrder | DisbandCivilianOrder | CancelDisbandCivilianOrder;

export interface BuyTechnologyOrder extends OrderBase {
  kind: "buyTechnology";
  techId: string;
}

export interface WithdrawTechnologyOrder extends OrderBase {
  kind: "withdrawTechnology";
  techId: string;
}

export type TechnologyOrder = BuyTechnologyOrder | WithdrawTechnologyOrder;

export type Order =
  | OpenCreditOrder
  | SetFleetMissionOrder
  | SetFleetAggressionOrder
  | TechnologyOrder
  | CivilianOrder
  | SetShipyardOrder
  | MoveWorkerOrder
  | MoveAndBuildRailOrder
  | StartProspectingOrder
  | StartDevelopmentOrder
  | StartConstructionOrder
  | MoveAndStartProspectingOrder
  | MoveAndStartDevelopmentOrder
  | MoveAndStartConstructionOrder
  | BuyLandOrder
  | CancelWorkerActionOrder
  | SetTransportAllocationsOrder
  | ChangeTransportCapacityOrder
  | SetProductionOrder
  | ExpandBuildingOrder
  | ExpandPowerPlantOrder
  | SetPowerPlantOrder
  | TrainWorkersOrder
  | RecruitWorkersOrder
  | SellCommodityOrder
  | BuyCommodityOrder
  | BuyFromOrder
  | AnswerOfferOrder
  | ProposeOvertureOrder
  | GiveGrantOrder
  | SetTradePolicyOrder
  | WithdrawOvertureOrder
  | AnswerProposalOrder
  | SetRecruitmentOrder
  | SetUpgradeOrder
  | MoveGeneralOrder
  | SetStanceOrder
  | MoveArmyOrder
  | CancelArmyMoveOrder
  | DisbandRegimentsOrder
  | CancelDisbandOrder
  | SetDebugOptionOrder
  | DeclineCouncilOrder
  | ChooseCapitalSiteOrder;

export type OrderKind = Order["kind"];

/** The diplomacy orders (FR-161). */
export type DiplomacyOrder = ProposeOvertureOrder | GiveGrantOrder | SetTradePolicyOrder | WithdrawOvertureOrder | AnswerProposalOrder;

/** The army orders (FR-200, FR-205, FR-207). */
export type ArmyOrder = SetRecruitmentOrder | SetUpgradeOrder | MoveGeneralOrder | SetStanceOrder | MoveArmyOrder | CancelArmyMoveOrder | DisbandRegimentsOrder | CancelDisbandOrder;

export const ORDER_KINDS = [
  "openCredit",
  "moveWorker",
  "moveAndBuildRail",
  "startProspecting",
  "startDevelopment",
  "startConstruction",
  "moveAndStartProspecting",
  "moveAndStartDevelopment",
  "moveAndStartConstruction",
  "buyLand",
  "cancelWorkerAction",
  "setTransportAllocations",
  "changeTransportCapacity",
  "setProduction",
  "expandBuilding",
  "trainWorkers",
  "recruitWorkers",
  "sellCommodity",
  "buyCommodity",
  "buyFrom",
  "answerOffer",
  "proposeOverture",
  "giveGrant",
  "setTradePolicy",
  "withdrawOverture",
  "answerProposal",
  "setRecruitment",
  "setUpgrade",
  "moveGeneral",
  "setStance",
  "moveArmy",
  "cancelArmyMove",
  "disbandRegiments",
  "cancelDisband",
  "setUniversity",
  "disbandCivilian",
  "cancelDisbandCivilian",
  "setShipyard",
  "setFleetMission",
  "buyTechnology",
  "withdrawTechnology",
  "setDebugOption",
  "expandPowerPlant",
  "setPowerPlant",
  "declineCouncil",
  "chooseCapitalSite",
] as const satisfies readonly OrderKind[];

/** Why an order was refused. A fixed list so UIs and AI players can switch on it (FR-004). */
export type RejectReason =
  | "missing-technology"
  | "not-available"
  | "missing-prerequisite"
  | "already-owned"
  | "unknown-nation"
  | "unknown-worker"
  | "not-owner"
  | "wrong-worker-type"
  | "worker-busy"
  | "worker-moved"
  | "invalid-target"
  /** The tile already has a job (prospecting, development or construction): one job per tile (FR-113). */
  | "tile-has-job"
  | "invalid-site"
  | "insufficient-funds"
  | "insufficient-resources"
  | "insufficient-labour"
  | "no-expert"
  | "limit-reached"
  | "invalid-amount"
  /** The last turn has resolved; nothing more can be ordered (FR-069). */
  | "game-over"
  /** FR-1571: the capital's site comes before every other order; it is chosen once. */
  | "capital-first"
  | "capital-chosen"
  /** FR-1572: a capital stands on flat land, by the sea or a river, in a province with a coast. */
  | "site-not-flat"
  | "site-no-water"
  | "site-no-coast"
  /** Diplomacy (FR-162): an embassy or a subsidy needs a consulate established before this turn. */
  | "needs-consulate"
  /** Diplomacy (FR-162): a pact or a grant needs an embassy. */
  | "needs-embassy"
  /** Diplomacy (FR-162): held already, or already ordered this turn. */
  | "already-in-place"
  /** Diplomacy (FR-162): not while at war with the target. */
  | "at-war"
  /** FR-631: the Developer may not enter or buy where either country boycotts the other. */
  | "boycott"
  /** Diplomacy (FR-162): peace while not at war. */
  | "not-at-war"
  /** Diplomacy (FR-740): Join the Empire below dark green (EMPIRE_MIN_POINTS). */
  | "relations-too-low"
  /** Diplomacy (FR-224, M9 review F2): an overture, grant or trade policy toward a colony, which its owner rules. */
  | "colony"
  /** "Partners" market (FR-252): no minor nation offers the commodity this turn. */
  | "no-seller"
  /** "Partners" market (FR-252): every minor that offers it is barred to the nation (no consulate, war, boycott). */
  | "sellers-barred"
  /** "Partners" market (FR-253): no minor nation wants it and no other Great Power can bid for it this turn. */
  | "no-buyer"
  /** "Partners" market (FR-253): every country that could buy it is barred to the nation. */
  | "buyers-barred"
  /** Armies (FR-205): the province does not border the army's province. */
  | "not-adjacent"
  | "no-landing-site"
  | "no-port-route"
  | "port-closed"
  | "insufficient-naval-support"
  /** Diplomacy (FR-406): war on a country no chain of land-adjacent provinces joins to ours (that needs ships). */
  | "no-land-route";

export type OrdinaryRejectReason = Exclude<RejectReason, "missing-technology">;
export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: OrdinaryRejectReason }
  | { ok: false; reason: "insufficient-funds"; cost: number; buyingPower: number }
  | { ok: false; reason: "missing-technology"; techId: string };

export interface OrderRejection {
  order: Order;
  reason: RejectReason;
  cost?: number;
  buyingPower?: number;
}

export function rejectedOrder(order: Order, result: Extract<ValidationResult, { ok: false }>): OrderRejection {
  const rejection = { order, reason: result.reason };
  return "cost" in result ? { ...rejection, cost: result.cost, buyingPower: result.buyingPower } : rejection;
}
