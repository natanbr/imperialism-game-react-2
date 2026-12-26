import type { GameState, RulesRevision } from "@/types/GameState";
import type { CountryId, MinorNationId, NationId, ProvinceId, TileId } from "@/types/Common";
import type { BattleReport } from "@/types/Battle";
import type { NavalBattleSide, NavalEngagement } from "@/types/Navy";
import type { RegimentType } from "@/types/Unit";
import type { TroopOutcome } from "@/types/Army";
import type { GrantAmount, Overture, ProposalKind, WithdrawableOverture } from "@/types/Diplomacy";
import type { ResourceType } from "@/types/Resource";
import type { ConstructionKind } from "@/types/jobs/ConstructionJob";
import type { BuildingType, ProductionOutput } from "@/types/Industry";
import type { TradeCommodity } from "@/types/Market";
import type { GameOver } from "@/types/Score";
import type { CouncilVote } from "@/types/Council";
import type { MerchantShipType } from "@/definisions/ships";
import type { Order, OrderRejection, RejectReason } from "../orders/Order";
import type { TradeBarrier } from "../market/partners";
import type { MarketRoundPage, RoundHolds } from "../market/marketRound";
import type { OfferQuestion } from "../market/offerSheet";
import type { TownCommodity } from "../world/towns";
import type { HoldingLoss, LandRefusal } from "../overseas/holdings";
import type { OverseasProfit } from "../overseas/profit";
import { createStreamRng, createTurnRng, RNG_STREAMS, type Rng, type RngStream } from "../rng";

/** What happened during a turn, for news, UI feedback and AI players. */
export type GameEvent =
  | { type: "naval-engagement"; provinceId: ProvinceId; seaId: string;
      sides: [NavalBattleSide, NavalBattleSide]; rounds?: number;
      winnerId?: NationId; winnerContested?: true; winnerDisplaced?: true; laterHolderId?: NationId; landing: "held" | "blocked" | "none" }
  | { type: "new-invention"; techId: string }
  | ({ type: "order-rejected"; nationId: NationId } & OrderRejection)
  | { type: "resource-discovered"; tileId: TileId; nationId?: NationId; resource?: ResourceType }
  | { type: "development-completed"; tileId: TileId; nationId?: NationId; level: number }
  | { type: "construction-completed"; tileId: TileId; nationId?: NationId; structure: ConstructionKind }
  | { type: "goods-produced"; nationId: NationId; output: ProductionOutput; amount: number }
  | { type: "town-receipt"; turn: number; nationId: NationId; provinceId: ProvinceId; seatTileId: TileId;
      lines: { commodity: TownCommodity; offered: number; delivered: number }[] }
  /** FR-1566 ("random-events"): a transport accident lost one unit of each resource shipped. Private to the nation. */
  | { type: "transport-accident"; nationId: NationId; lost: ResourceType[] }
  /** FR-1566: `count` peasants joined the nation's untrained workers for free. Private to the nation. */
  | { type: "peasants-joined"; nationId: NationId; count: number }
  | { type: "freight-cars-built"; nationId: NationId; count: number }
  | { type: "building-expanded"; nationId: NationId; building: BuildingType; capacity: number }
  /** FR-686: the Power Plant burned `fuel` for `labour` this turn. */
  | { type: "power-generated"; nationId: NationId; fuel: number; labour: number }
  /** FR-685: the Power Plant's new steps are in service. */
  | { type: "power-plant-expanded"; nationId: NationId; capacity: number }
  | { type: "workers-trained"; nationId: NationId; to: "trained" | "expert"; count: number }
  | { type: "workers-fed"; nationId: NationId; fed: number; sick: number; starved: number }
  | { type: "workers-recruited"; nationId: NationId; count: number }
  /** `price` is the deal price of one unit. `counterpartyId`: who bought them, in "partners" only (FR-244). */
  | { type: "goods-sold"; nationId: NationId; commodity: TradeCommodity; amount: number; price: number; income: number; counterpartyId?: CountryId }
  /** `price` is the deal price of one unit. `counterpartyId`: who sold them, in "partners" only (FR-244). */
  | { type: "goods-bought"; nationId: NationId; commodity: TradeCommodity; amount: number; price: number; cost: number; counterpartyId?: CountryId }
  /**
   * FR-244: units `counterpartyId` offered that reached `nationId` for a bid it had, and that it could not take
   * (no free hold, or not enough money) or did not want (FR-1523: "declined" on its Offer Sheet); they passed on to the next in order.
   */
  | { type: "offer-missed"; nationId: NationId; counterpartyId: CountryId; commodity: TradeCommodity; amount: number; reason: OfferMissedReason }
  /**
   * FR-669: a deal the nation's own holds carried was intercepted by `blockaderId`'s squadron of `ships` vessels holding
   * its home approach (FR-667); the deal did not happen. `side`: the nation bought or sold the units.
   */
  | { type: "merchants-intercepted"; nationId: NationId; blockaderId: NationId; ships: number; provinceId: string; seaId: string;
      side: "bought" | "sold"; commodity: TradeCommodity; amount: number; counterpartyId: CountryId;
      /** FR-702: set when a patrol on the sea caught the deal; a blockade's event has none. */
      mission?: "patrol";
      /** FR-825 (rules "ports"): units of a caught sale the blockader took as prize (delivered to it next turn). */
      looted?: number;
      /** FR-826 (rules "ports"): the merchant ship type the blockader captured with the deal. */
      captured?: MerchantShipType }
  /**
   * FR-1244 (J18): the seller the nation picked (`buyFrom`) had `amount` fewer units of the commodity for it than the
   * `picked` units (offered fewer, served a bidder it prefers, barred); they were sought from the other sellers.
   */
  | { type: "pick-short"; nationId: NationId; commodity: TradeCommodity; sellerId: CountryId; picked: number; amount: number }
  /** FR-244: units of the nation's offer nobody bought; they are back in its warehouse. `cause`: why (FR-255). */
  | { type: "offer-unsold"; nationId: NationId; commodity: TradeCommodity; amount: number; cause?: TradeMissCause }
  /**
   * FR-244, "partners" only: units of the nation's bid that no seller let it have (none it may trade with offered
   * them, or they went to others first) and that are not in an `offer-missed`; their reserve is back. `cause`: why (FR-255).
   */
  | { type: "bid-unfilled"; nationId: NationId; commodity: TradeCommodity; amount: number; cause?: TradeMissCause }
  /**
   * FR-1181, "partners" only: the round the trade phase settled, who offered and who bid, per commodity (market/marketRound.ts).
   * Public, so no `nationId`, and no news line: the Market book reads it (FR-1183). One per phase, after its deals.
   */
  | { type: "trade-round"; pages: MarketRoundPage[]; /** FR-1254: each Great Power's holds, at the start and left (absent before J20). */ holds?: RoundHolds[] }
  | { type: "turn-ended"; turn: number; year: number }
  /**
   * The game ended (FR-068): the fields of `state.gameOver`: the last turn played, its year and the final scores; with
   * `reason` "conquest" and `winnerId` when one Great Power was left standing (FR-223), or `reason` "council", `winnerId`
   * and the `council` vote when the Council of Governors elected one (FR-295).
   */
  | ({ type: "game-over" } & GameOver)
  /**
   * FR-296: the Council of Governors met when `turn` resolved (`year` its year): the whole vote (FR-294). No `nationId`:
   * it concerns every nation, so the news shows it as a general line (FR-107). After `turn-ended`, before any `game-over`.
   */
  | ({ type: "council-met"; turn: number; year: number } & CouncilVote)
  // Diplomacy (FR-176). `nationId` is the acting Great Power, so another nation's lines get its name (FR-107).
  /** An overture took effect; for an alliance or a peace between two Great Powers each of them gets one. */
  | { type: "overture-done"; nationId: NationId; overture: Exclude<Overture, "war">; targetId: CountryId }
  /** The target Great Power said no (or did not answer in time) to `nationId`'s alliance or peace. */
  | { type: "overture-refused"; nationId: NationId; overture: "alliance" | "peace"; targetId: CountryId }
  /** Checked again when resolved, the intent was no longer valid (FR-173); its cost came back. */
  | { type: "overture-failed"; nationId: NationId; overture: WithdrawableOverture; targetId: CountryId; reason: RejectReason; refund: number }
  | { type: "war-declared"; nationId: NationId; targetId: CountryId; startsTurn: number }
  /** Peace dropped `count` attacks of `nationId` on `targetId` ordered this turn (FR-169). */
  | { type: "attacks-cancelled"; nationId: NationId; targetId: CountryId; count: number }
  /**
   * The pair's level moved in this phase (FR-172); one event for each Great Power of the pair. `wars`: the declarations
   * of this phase that moved the pair's points, in the order resolved (FR-239); absent when no war did.
   */
  | { type: "relation-changed"; nationId: NationId; otherId: CountryId; from: number; to: number; wars?: WarCause[] }
  | { type: "grant-paid"; nationId: NationId; targetId: CountryId; amount: GrantAmount }
  | { type: "grant-stopped"; nationId: NationId; targetId: CountryId; amount: GrantAmount; reason: GrantStopReason }
  /** A proposal to `nationId`, a human Great Power, to answer next turn (FR-166, FR-175). */
  | { type: "proposal-received"; nationId: NationId; fromId: CountryId; proposalId: string; kind: ProposalKind; aggressorId?: NationId }
  /**
   * FR-743: the alliance of `nationId` and `allyId` ended because `refuserId` did not defend the other when it was attacked
   * ("refused-defence"), or made a separate peace with a common enemy ("separate-peace"). One for each of the two.
   */
  | { type: "alliance-broken"; nationId: NationId; allyId: NationId; refuserId: NationId; reason: "refused-defence" | "separate-peace" }
  // Armies (FR-209). `nationId` is the Great Power.
  /** This turn's recruits of one type joined the army in the capital province (FR-201). */
  | { type: "regiments-recruited"; nationId: NationId; regiment: RegimentType; count: number }
  /** This turn's recruits of one type were not raised, the nation no longer holding its capital province; their cost came back (FR-201). */
  | { type: "recruits-refunded"; nationId: NationId; regiment: RegimentType; count: number }
  /** FR-710, FR-711: `count` regiments of type `from` became `to` (paid upgrades, or free militia). */
  | { type: "regiments-upgraded"; nationId: NationId; from: RegimentType; to: RegimentType; count: number }
  /** FR-714: a General joined the nation's army in `provinceId` (its capital province), the army having grown. */
  | { type: "general-awarded"; nationId: NationId; generalId: string; name: string; provinceId: ProvinceId }
  /**
   * FR-1191: militia regrew in `provinceIds` (state order), one regiment each; `nationId` is the owner, a Great Power or
   * a minor nation. Private to the owner, like its Generals.
   */
  | { type: "militia-regrown"; nationId: CountryId; provinceIds: ProvinceId[]; count: number }
  /** FR-1194: five Ships-of-the-Line earned the nation an Admiral, now in squadron `fleetId` with a free flagship. */
  | { type: "admiral-awarded"; nationId: NationId; fleetId: string; name: string }
  /**
   * FR-1196: two squadrons at war met off a coast and did not fight: `withdrawnId`'s refused battle and returned to its
   * berth, or (none) neither commander accepted battle and both stay. `nationIds` in id order.
   */
  | { type: "naval-battle-avoided"; provinceId: ProvinceId; seaId: string; nationIds: [NationId, NationId]; withdrawnId?: NationId }
  /** FR-714: a General whose province fell went to the capital province, or was lost with no capital province left. */
  | { type: "general-withdrawn"; nationId: NationId; name: string; provinceId?: ProvinceId }
  /** FR-710: an upgraded regiment was lost before it changed type; its cost is back. */
  | { type: "upgrade-refunded"; nationId: NationId; regiment: RegimentType }
  /** The upkeep paid this turn (FR-202); none when it is 0. */
  | { type: "army-upkeep"; nationId: NationId; amount: number }
  | { type: "credit-interest"; nationId: NationId; debt: number; limit: number; ratePercent: number; amount: number;
      /** FR-1580: the rate the bank prints; a turn takes half of it. */ printedRate?: number }
  /** FR-1581: the debt is over the limit: the first warning, then the last. */
  | { type: "bank-warning"; nationId: NationId; last: boolean; debt: number; limit: number }
  /** FR-1582: after both, what the bank sold against the debt; each sale also has its `forced-sale`. */
  | { type: "bank-auction"; nationId: NationId; debt: number; proceeds: number; sold: { commodity: TradeCommodity; amount: number }[] }
  | { type: "forced-sale"; nationId: NationId; commodity: TradeCommodity; amount: number; price: number; proceeds: number }
  /** The limit used for this settlement and debt after all later receipts and refunds. */
  | { type: "credit-settled"; nationId: NationId; limit: number; closingDebt: number }
  /** Regiments of the nation marched along one route this turn (FR-206). */
  | { type: "army-moved"; nationId: NationId; fromProvinceId: ProvinceId; toProvinceId: ProvinceId; count: number; via?: "rail" | "sea" }
  | { type: "attack-cancelled"; nationId: NationId; capturedById: CountryId; provinceId: ProvinceId; fromProvinceId: ProvinceId;
      troops?: TroopOutcome }
  | { type: "sea-deployment-failed"; nationId: NationId; fromProvinceId: ProvinceId; toProvinceId: ProvinceId; reason: RejectReason; troops?: TroopOutcome }
  /** Regiments left the army: by order (FR-207) or for want of upkeep money (FR-202). */
  | { type: "regiments-disbanded"; nationId: NationId; reason: DisbandReason; count: number }
  // War (M9). `nationId` is the attacking or conquering Great Power.
  /** One battle, the whole report (FR-225). */
  | ({ type: "battle-resolved" } & BattleReport)
  /** A province passed to `nationId` from `fromId` (FR-222). */
  | { type: "province-taken"; nationId: NationId; provinceId: ProvinceId; fromId: CountryId }
  /** `fallenId` lost its capital province to `nationId`: all its land passed, its regiments are gone (FR-223). */
  | { type: "nation-fallen"; nationId: NationId; fallenId: NationId }
  /**
   * The minor lost its capital province to `nationId` and is now its colony (FR-224); with `how` it became one keeping its
   * land: it joined the empire (FR-740) or accepted `nationId`'s protection when invaded (FR-742).
   */
  | { type: "minor-colonised"; nationId: NationId; minorId: MinorNationId; how?: "joined" | "intervention" }
  /** FR-629: `minorId`'s relation brought `nationId` its Developer, now on `tileId`, the capital. The owner's news only (FR-640). */
  | { type: "developer-arrived"; nationId: NationId; workerId: string; tileId: TileId; minorId: MinorNationId }
  /** FR-633: `minorId` sold `tileId` to `nationId` for `cost`, paid when ordered. The buyer's news only (FR-640). */
  | { type: "land-purchased"; nationId: NationId; workerId: string; tileId: TileId; minorId: MinorNationId; cost: number }
  /** FR-633: the purchase was refused at settlement and `cost` refunded. The buyer's news only (FR-640). */
  | { type: "land-purchase-refused"; nationId: NationId; workerId: string; tileId: TileId; minorId: MinorNationId; cost: number; reason: LandRefusal }
  /** FR-636: the trade phase paid `nationId` its share of `minorId`'s sales of its developed units. The holder's alone (FR-640). */
  | ({ type: "overseas-profit" } & OverseasProfit)
  /**
   * FR-637: `nationId`'s holding on `tileId` ended with no refund: its province was conquered or colonised by `byId`, the
   * holder fell, or the colony's owner boycotts it. The holder's news only (FR-640).
   */
  | { type: "overseas-land-lost"; nationId: NationId; tileId: TileId; minorId: MinorNationId; cause: HoldingLoss; byId?: NationId };

/** Why regiments were disbanded (FR-202, FR-207). */
export type DisbandReason = "order" | "no-pay";

/** A declaration of war named as the reason for a relation change (FR-239). */
export interface WarCause {
  aggressorId: NationId;
  targetId: CountryId;
}

/** Why units offered to a nation for its bid passed on (FR-244). */
export type OfferMissedReason = "no-hold" | "no-cash" | "declined";

/** A counterparty the nation may not trade with this turn, and why (FR-185). */
export interface BarredCounterparty {
  countryId: CountryId;
  barrier: TradeBarrier;
}

/**
 * Why units of a bid (`bid-unfilled`) or an offer (`offer-unsold`) found no counterparty in the trade phase (FR-255):
 * "nobody": no country offered (for a bid) or wanted (for an offer) the commodity this turn; "barred": every one that
 * did was barred to the nation (FR-185), each with its barrier; "served-first": those it may trade with dealt in it
 * with these other Great Powers first (a minor serves its favourite first, FR-187); "used-up": they had no more to
 * sell, or wanted no more; "no-hold" (an offer only): a buyer still wanted it, but the nation had no free hold left.
 * On "served-first" and "used-up", `barred` (FR-259) names the barred ones that still had units nobody took, those
 * a consulate, a peace or a lifted boycott would have opened; absent when there are none.
 */
export type TradeMissCause =
  | { kind: "nobody" }
  | { kind: "barred"; barred: BarredCounterparty[] }
  | { kind: "served-first"; rivalIds: NationId[]; barred?: BarredCounterparty[] }
  | { kind: "used-up"; barred?: BarredCounterparty[] }
  | { kind: "no-hold" }
  /** FR-669: the nation's merchants carrying them were intercepted by `blockaderId`'s blockade. */
  | { kind: "intercepted"; blockaderId: NationId };

/** Why a locked grant ended (FR-170); "colony": the minor became another Great Power's colony (FR-224). */
export type GrantStopReason = "insufficient-funds" | "withdrawn" | "war" | "colony";

/** Everything a system may use besides the state itself (FR-012). */
export interface TurnContext {
  /** The turn being resolved. */
  readonly turn: number;
  /** The turn number after resolution; jobs count elapsed turns against it. */
  readonly nextTurn: number;
  /**
   * The shared turn stream: only the development draws (prospecting) and the price draws read it,
   * in that order, as before M5 (FR-150; a scan in tests/engine/purity.test.ts enforces it).
   */
  readonly rng: Rng;
  /**
   * A system's own stream for this turn (FR-150): createTurnRng((seed ^ fnv1a32(name)) >>> 0, turn).
   * Each name is one stream per context, so a second call goes on where the first stopped.
   */
  readonly rngFor: (name: RngStream) => Rng;
  /** The orders accepted this turn, in the order they were applied. */
  readonly orders: readonly Order[];
  /** Finalize a report against the resolved state when a later phase can change its outcome. */
  readonly emit: (event: GameEvent, finalize?: (end: GameState) => GameEvent) => void;
  readonly onNavalEngagement?: (engagement: NavalEngagement) => void;
  /**
   * FR-641: the rules a replayed historical turn settled under, which select its phases and the marker it saves;
   * undefined for a live settlement, which runs today's rules.
   */
  readonly rulesRevision?: RulesRevision;
  /** FR-1521: the nation asked about each offer that reaches it; once `sheet` is set the turn stops after the trade phase. */
  readonly asking?: OfferQuestion;
}

export type TurnSystem = (state: GameState, ctx: TurnContext) => GameState;

export interface TurnContextOptions {
  turn: number;
  seed?: number;
  /** Overrides the (seed, turn) RNG; only the pre-M1 adapters pass one. */
  rng?: Rng;
  orders?: readonly Order[];
  emit?: TurnContext["emit"];
  onNavalEngagement?: TurnContext["onNavalEngagement"];
  rulesRevision?: RulesRevision;
  asking?: OfferQuestion;
}

export function createTurnContext(opts: TurnContextOptions): TurnContext {
  const nextTurn = opts.turn + 1;
  const seed = opts.seed ?? 0;
  const streams = new Map<RngStream, Rng>();
  const rngFor = (name: RngStream): Rng => {
    if (!RNG_STREAMS.includes(name)) throw new Error(`Unknown random stream "${name}"; the streams are: ${RNG_STREAMS.join(", ")}`);
    let stream = streams.get(name);
    if (!stream) {
      stream = createStreamRng(seed, opts.turn, name);
      streams.set(name, stream);
    }
    return stream;
  };
  return {
    turn: opts.turn,
    nextTurn,
    rng: opts.rng ?? createTurnRng(seed, nextTurn),
    rngFor,
    orders: opts.orders ?? [],
    onNavalEngagement: opts.onNavalEngagement,
    emit: opts.emit ?? (() => {}),
    ...(opts.rulesRevision && { rulesRevision: opts.rulesRevision }),
    ...(opts.asking && { asking: opts.asking }),
  };
}
