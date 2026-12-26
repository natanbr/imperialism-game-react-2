// The deals of the "partners" trade phase (FR-185 to FR-189, FR-191, FR-244): every unit has a counterparty, a
// minor nation or another Great Power. Commodities settle in BOARD_ORDER, each in three steps: (1) each minor's
// offer goes to the Great Powers that bid for it, in the minor's order (FR-187); (2) each minor's demand is filled
// from the Great Powers that offer it, in the same order; (3) what is left of one Great Power's offer goes to what
// is left of another's bid, sellers and buyers in `intentOrder`. A unit a country cannot take passes on. Under rules "j18"
// (FR-1243, FR-1244) a buyer's picked units (`buyFrom`) wait for the seller it chose, and a pick that seller cannot fill
// is then sought from the others by the same steps (`pick-short`). Pure: no
// random draw (the price step is tradeSystem's; FR-668's interception draws are the `Interceptor`'s) and the input is
// never changed.
import type { CountryId, MinorNationId, NationId } from "@/types/Common";
import type { DiplomacyState } from "@/types/Diplomacy";
import { playsRule, type GameState, type RulesRevision } from "@/types/GameState";
import { buyingPower, hasOpenCredit } from "../credit/account";
import { warnsFirst } from "../credit/settlement";
import type { OfferAnswer, TradeAmounts, TradeCommodity, TradeOrders } from "@/types/Market";
import type { Nation } from "@/types/Nation";
import { BOARD_ORDER, TRADE_RELATION_POINTS, TRADES_PER_RELATION_POINT } from "@/definisions/partnersMarket";
import { START_PRICES } from "@/definisions/marketPrices";
import { cargoHolds, fleetHolds, shipsOf, type MerchantShipType } from "@/definisions/ships";
import { levelOfPoints, MAX_RELATION_POINTS, pairKey, relationOf } from "../diplomacy/relations";
import type { GameEvent, OfferMissedReason, TradeMissCause } from "../turn/context";
import { intentOrder } from "../turn/intents";
import { isGreatPower } from "../world/countries";
import { marketOf, priceOf, recordHolds, tradeOrdersOf } from "./market";
import { minorDemand, minorOffers, partnerRanking, settledTradeBarrier, tradesWithoutConsulate } from "./partners";
import type { Exposure } from "../navy/interception";
import { planProduction, refinesOil } from "../industry/productionPlan";
import type { MarketRoundPage, RoundOffer } from "./marketRound";
import { offerAnswersOf, type OfferQuestion } from "./offerSheet";

/**
 * FR-667 to FR-669: decides whether the deal a carrier's own holds take to or from a counterparty is intercepted; at
 * most one decision per carrier, counterparty and commodity a turn. Undefined: the deal goes ahead.
 */
export type Interceptor = (carrierId: NationId, counterpartyId: CountryId, commodity: TradeCommodity) => Interception | undefined;

/**
 * FR-825, FR-826 (rules "ports"): a Blockade's catch: `lootShare` of a caught sale's units goes to the blockader, and
 * `capture` takes one of the carrier's merchant ships (at most one a carrier per phase). Absent: the deal is only cancelled.
 */
export type Interception = Exposure & { lootShare?: number; capture?: boolean };

/** FR-826: the ship a blockader captures, by this order: Indiaman, Clipper, Trader; FR-1178: then the steamers, so a marine of sail is taken as before. */
const CAPTURE_ORDER: readonly MerchantShipType[] = ["indiaman", "clipper", "trader", "paddlewheeler", "freighter"];

export interface PartnerSettlement {
  /** The state after the deals: treasuries, warehouses (unsold offers back), relations, deliveries; orders cleared. */
  state: GameState;
  /** Per commodity: the units the Great Powers sold, to anyone (FR-243: the price step's supply). */
  sold: TradeAmounts;
  /** Per commodity: the units the Great Powers bought, from anyone (FR-243: the price step's demand). */
  bought: TradeAmounts;
  /** FR-747: per Great Power, the offered units nobody bought (taken back); a nation with none has no entry. */
  unsold: Record<NationId, TradeAmounts>;
}

/** FR-1243: of the `wanted` bid units of `buyerId`, how many `sellerId` may fill in this pass. */
type Want = (buyerId: NationId, sellerId: CountryId, wanted: number) => number;
/** FR-1244: `sellerId` offered `buyerId` `reach` units in this pass. */
type Offered = (buyerId: NationId, sellerId: CountryId, reach: number) => void;

/** One Great Power during the phase: what it still has to spend, carry, buy and sell. */
interface Account {
  nation: Nation;
  treasury: number;
  holds: number;
  bid: TradeAmounts;
  offer: TradeAmounts;
  /** FR-1243 (rules "j18"): the units of each bid picked from each seller (`buyFrom`); absent without a pick or before "j18". */
  picks?: TradeOrders["from"];
}

const add = (amounts: TradeAmounts, commodity: TradeCommodity, n: number): void => {
  if (n > 0) amounts[commodity] = (amounts[commodity] ?? 0) + n;
};

/**
 * The deal price from the board price P and a subsidy percent, rounded down (FR-189; Imp1 ledgers [06:W35]): a buyer
 * pays floor(P x (1 + s)) to a seller it subsidises, a seller gets floor(P x (1 - s)) from a buyer it subsidises (pass
 * -s). The Board of Trade (FR-394) and the upkeep forecast (FR-392) read the same rule.
 */
export const dealPrice = (price: number, percent: number): number => Math.max(0, Math.floor((price * (100 + percent)) / 100));
const subsidyOf = (state: GameState, nationId: NationId, otherId: CountryId): number => relationOf(state, nationId, otherId)?.subsidies[nationId] ?? 0;

/**
 * `standing` (FR-748, M18t): the other Great Powers' unsold offers of the last trade phase, still buyable this turn
 * (absent: none, as under older rules). `holdShortfall` (FR-1229, rules "j4"): an offer whose sale to a minor its holds
 * cut short reports the rest unsold for "no-hold", whoever else bid or served that minor (absent: FR-255's causes as before).
 * `honourPicks` (FR-1243, FR-1244, rules "j18"): a buyer's picked units (`buyFrom`) are kept for the seller it chose, and
 * what that seller does not have for it is then sought from the others, with a `pick-short` event (absent: picks ignored).
 * `revision` (FR-1263, FR-1264): the turn's rules; from "j21" on a minor trades with a Great Power that holds no consulate
 * there, and only a pair with the Great Power's consulate gains relations (absent: this build's rules).
 * `dealPrices` (FR-1125, FR-1273, rules "j25"): this turn's clearing prices; every deal of a commodity settles at its price
 * (subsidy and colony rules on it) while each bid's reserve stays at the board price it was paid at (absent: the board's).
 * `asking` (FR-1521): the first offer that reaches this nation without a recorded answer (`offerAnswers`) goes into its
 * `sheet`; the rest then settles by the bids, for a result the caller drops (absent: nobody is asked).
 */
export function settlePartnerTrade(
  state: GameState,
  turn: number,
  emit: (event: GameEvent) => void,
  intercept?: Interceptor,
  standing?: Readonly<Record<NationId, TradeAmounts>>,
  { holdShortfall = false, honourPicks = false, revision, dealPrices, asking }: {
    holdShortfall?: boolean; honourPicks?: boolean; revision?: RulesRevision; dealPrices?: Readonly<Partial<Record<TradeCommodity, number>>>;
    asking?: OfferQuestion;
  } = {}
): PartnerSettlement {
  const market = marketOf(state);
  const order = intentOrder(state, turn);
  const minors: MinorNationId[] = state.minorNations.map((m) => m.id).sort();
  const ranking = new Map(minors.map((m) => [m, partnerRanking(state, m)]));
  const offersOf = new Map(minors.map((m) => [m, minorOffers(state, m)]));
  const demandOf = new Map(minors.map((m) => [m, minorDemand(state, m)]));
  const colonies = new Set(state.minorNations.filter((m) => m.colonyOf !== undefined).map((m) => m.id));
  const colonyPrices = playsRule(state, "colony-prices");
  const barriers = new Map<string, boolean>();
  const blocked = (nationId: NationId, otherId: CountryId): boolean => {
    const key = `${nationId}>${otherId}`;
    // The diplomacy phase ran before this one: the record is this turn's, its intents already settled (FR-163)
    if (!barriers.has(key)) barriers.set(key, settledTradeBarrier(state, nationId, otherId, revision) !== undefined);
    return barriers.get(key)!;
  };

  const accounts = new Map<NationId, Account>(
    order.map((id) => {
      const nation = state.nations.find((n) => n.id === id)!;
      const { sell, buy, from } = tradeOrdersOf(state, id);
      return [id, { nation, treasury: nation.treasury ?? 0, holds: cargoHolds(nation.merchantMarine), bid: { ...buy }, offer: { ...sell }, ...(honourPicks && from && { picks: from }) }];
    })
  );
  const deliveries: Record<NationId, TradeAmounts> = { ...market.deliveries };
  const returned = new Map<NationId, TradeAmounts>();
  /** FR-748: per seller, the units of its standing offers bought this phase (they leave its warehouse). */
  const takenFromStock = new Map<NationId, TradeAmounts>();
  /** By pair key: the commodity types the pair dealt in (FR-191). */
  const dealt = new Map<string, Set<TradeCommodity>>();
  const sold: TradeAmounts = {};
  const bought: TradeAmounts = {};
  /** FR-1181: the round's pages, for the public `trade-round` event; the orders as they stood when the phase began. */
  const pages: MarketRoundPage[] = [];
  // in id order, as the minors: the order of state.nations changes nothing (FR-173)
  const powersById = [...accounts.keys()].sort();
  const orderedBids = new Map(powersById.map((id) => [id, { ...accounts.get(id)!.bid }]));
  const orderedOffers = new Map(powersById.map((id) => [id, { ...accounts.get(id)!.offer }]));

  /** FR-748: what a seller's warehouse holds of the commodity beyond what this turn's production will use. */
  const afterProduction = new Map<NationId, Record<string, number>>();
  const freeStock = (sellerId: NationId, commodity: TradeCommodity): number => {
    const nation = accounts.get(sellerId)!.nation;
    if (!afterProduction.has(sellerId)) afterProduction.set(sellerId, planProduction(nation, { refinesOil: refinesOil(state) }).stock);
    const held = (nation.warehouse as Record<string, number>)[commodity] ?? 0;
    return Math.max(0, Math.min(held, afterProduction.get(sellerId)![commodity] ?? 0));
  };

  /** FR-826: per carrier, the ship a blockader took this phase and who took it (at most one a carrier). */
  const captures = new Map<NationId, { type: MerchantShipType; byId: NationId }>();
  const captureShip = (carrierId: NationId, blockaderId: NationId): MerchantShipType | undefined => {
    if (captures.has(carrierId)) return undefined;
    const ships = shipsOf(accounts.get(carrierId)!.nation.merchantMarine);
    const type = CAPTURE_ORDER.find((t) => (ships[t] ?? 0) > 0);
    if (type) captures.set(carrierId, { type, byId: blockaderId });
    return type;
  };

  const consulateCounts = tradesWithoutConsulate(state, revision);
  /** FR-1522: per Great Power that answered Offer Sheets, its answers still to read, in order. */
  const answersLeft = new Map<NationId, OfferAnswer[]>(
    order.filter((id) => offerAnswersOf(state, id).length > 0).map((id) => [id, [...offerAnswersOf(state, id)]])
  );

  for (const [boardIndex, commodity] of BOARD_ORDER.entries()) {
    const boardPrice = priceOf(market, commodity);
    // FR-1125 (rules "j25"): the deals settle at this turn's clearing price
    const price = dealPrices?.[commodity] ?? boardPrice;
    // FR-1181: who offered and who bid, before any deal; a minor's bidders are those that bid and may trade with it, in its order
    const bidders = powersById.filter((id) => (orderedBids.get(id)![commodity] ?? 0) > 0);
    const roundOffers: RoundOffer[] = [
      ...minors.filter((m) => (offersOf.get(m)![commodity] ?? 0) > 0).map((m): RoundOffer => ({
        countryId: m, units: offersOf.get(m)![commodity]!, prefers: ranking.get(m)!.filter((id) => bidders.includes(id) && !blocked(id, m)),
      })),
      ...powersById.filter((id) => (orderedOffers.get(id)![commodity] ?? 0) > 0).map((id) => ({ countryId: id, units: orderedOffers.get(id)![commodity]! })),
    ];
    const roundBids = [
      ...bidders.map((id) => ({ countryId: id, units: orderedBids.get(id)![commodity]! })),
      ...minors.filter((m) => (demandOf.get(m)![commodity] ?? 0) > 0).map((m) => ({ countryId: m, units: demandOf.get(m)![commodity]! })),
    ];
    // A bid reserved amount x P when ordered (FR-062), P the board price; each deal is paid from it first (FR-189).
    const reserve = new Map(order.map((id) => [id, (accounts.get(id)!.bid[commodity] ?? 0) * boardPrice]));
    const deals = new Map<string, Extract<GameEvent, { type: "goods-sold" | "goods-bought" }>>();
    const missed = new Map<string, Extract<GameEvent, { type: "offer-missed" }>>();
    const intercepted: Extract<GameEvent, { type: "merchants-intercepted" }>[] = [];
    /** FR-1229: the sellers whose holds ran out while a minor still wanted their offer of this commodity. */
    const shortOfHolds = new Set<NationId>();
    /**
     * FR-669: whether the carrier's deal of `units` with the counterparty was intercepted (reported once). FR-825: a
     * caught sale's prize leaves the carrier's offer for the blockader's deliveries; FR-826: a captured ship is recorded.
     */
    const caught = (carrierId: NationId, counterpartyId: CountryId, side: "bought" | "sold", units: number): boolean => {
      if (!intercept || units <= 0) return false;
      const exposure = intercept(carrierId, counterpartyId, commodity);
      if (!exposure) return false;
      const { approach, blockaderId, ships, mission, lootShare, capture } = exposure;
      const looted = side === "sold" && lootShare ? Math.floor(units * lootShare) : 0;
      if (looted > 0) {
        const carrier = accounts.get(carrierId)!;
        carrier.offer[commodity] = (carrier.offer[commodity] ?? 0) - looted;
        deliveries[blockaderId] = { ...(deliveries[blockaderId] ?? {}) };
        add(deliveries[blockaderId], commodity, looted);
      }
      const captured = capture ? captureShip(carrierId, blockaderId) : undefined;
      intercepted.push({ type: "merchants-intercepted", nationId: carrierId, blockaderId, ships, ...approach, side, commodity, amount: units, counterpartyId,
        ...(mission && { mission }), ...(looted > 0 && { looted }), ...(captured && { captured }) });
      return true;
    };

    /** FR-1244: a buyer whose merchants this seller already caught is not caught twice when the fallback seeks the units again. */
    const caughtBy = (buyerId: NationId, sellerId: CountryId): boolean =>
      intercepted.some((e) => e.nationId === buyerId && e.counterpartyId === sellerId && e.side === "bought");

    const deal = (type: "goods-sold" | "goods-bought", nationId: NationId, counterpartyId: CountryId, unitPrice: number, amount: number) => {
      const key = `${type}|${nationId}|${counterpartyId}`;
      const total = (deals.get(key)?.amount ?? 0) + amount;
      const money = total * unitPrice;
      deals.set(
        key,
        type === "goods-sold"
          ? { type, nationId, commodity, amount: total, price: unitPrice, income: money, counterpartyId }
          : { type, nationId, commodity, amount: total, price: unitPrice, cost: money, counterpartyId }
      );
      add(type === "goods-sold" ? sold : bought, commodity, amount);
      const pair = pairKey(nationId, counterpartyId);
      dealt.set(pair, (dealt.get(pair) ?? new Set()).add(commodity));
    };
    const miss = (nationId: NationId, counterpartyId: CountryId, amount: number, reason: OfferMissedReason) => {
      const key = `${nationId}|${counterpartyId}|${reason}`;
      missed.set(key, { type: "offer-missed", nationId, counterpartyId, commodity, amount: (missed.get(key)?.amount ?? 0) + amount, reason });
    };
    /**
     * `reach` units at `unitPrice` reach the buyer for its bid: it takes those its holds and money allow (the
     * reserve first, then the buyer's remaining buying power) and the rest pass on (`offer-missed`). Returns the units it took. With
     * the order-time hold check (FR-188) and holds that never change in v2, "no-hold" needs holds lowered after
     * ordering (the tests do it; M8's ships may); the branch stays for that.
     */
    const affordableUnits = (buyerId: NationId, unitPrice: number): number => {
      const buyer = accounts.get(buyerId)!;
      if (unitPrice <= 0) return Infinity;
      const paid = Math.floor((reserve.get(buyerId)! + buyingPower(buyer.nation, buyer.treasury)) / unitPrice);
      // FR-1583: the bank lends for a bid it let past the limit, also when the price has gone up since
      return warnsFirst(state) && hasOpenCredit(buyer.nation) ? Math.max(paid, buyer.bid[commodity] ?? 0) : paid;
    };
    /** The units a buyer's merchants would carry: what its holds and money allow (FR-669 intercepts only those). */
    const carried = (buyerId: NationId, unitPrice: number, reach: number) =>
      Math.min(reach, accounts.get(buyerId)!.holds, affordableUnits(buyerId, unitPrice));
    const take = (buyerId: NationId, sellerId: CountryId, unitPrice: number, reach: number): number => {
      const buyer = accounts.get(buyerId)!;
      const reserved = reserve.get(buyerId)!;
      const affordable = affordableUnits(buyerId, unitPrice);
      const units = Math.min(reach, buyer.holds, affordable);
      if (units < reach) miss(buyerId, sellerId, reach - units, buyer.holds <= affordable ? "no-hold" : "no-cash");
      if (units <= 0) return 0;
      const cost = units * unitPrice;
      const fromReserve = Math.min(reserved, cost);
      reserve.set(buyerId, reserved - fromReserve);
      buyer.treasury -= cost - fromReserve;
      buyer.holds -= units;
      // an Offer Sheet may take more than the bid (FR-1522)
      buyer.bid[commodity] = Math.max(0, (buyer.bid[commodity] ?? 0) - units);
      deliveries[buyerId] = { ...(deliveries[buyerId] ?? {}) };
      add(deliveries[buyerId], commodity, units);
      return units;
    };

    /** FR-1243: per buyer that picked sellers of this commodity, the units still kept for each (seller id order). */
    const pickLeft = new Map<NationId, Map<CountryId, number>>();
    for (const id of order) {
      const picks = accounts.get(id)!.picks?.[commodity];
      if (picks && Object.keys(picks).length > 0) pickLeft.set(id, new Map(Object.entries(picks).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))));
    }
    /**
     * The `Want` of the first pass (FR-1243): of the bid units a buyer still wants (`wanted`), what `sellerId` may fill: all of
     * them without a pick; with picks, its pick there and the units picked from nobody.
     */
    const wantedFrom: Want = (buyerId, sellerId, wanted) => {
      const picks = pickLeft.get(buyerId);
      if (!picks) return wanted;
      let kept = 0;
      for (const n of picks.values()) kept += n;
      const open = Math.max(0, (accounts.get(buyerId)!.bid[commodity] ?? 0) - kept);
      return Math.min(wanted, (picks.get(sellerId) ?? 0) + open);
    };
    /** FR-1244: the seller offered the buyer `reach` units: its pick there is served, whether or not the buyer's holds or money took them. */
    const offeredTo: Offered = (buyerId, sellerId, reach) => {
      const picks = pickLeft.get(buyerId);
      const n = picks?.get(sellerId) ?? 0;
      if (n > 0) picks!.set(sellerId, Math.max(0, n - reach));
    };

    /** FR-1523: the buyers that said "No more offers", the sellers a buyer cut short, and the bid units each buyer declined. */
    const closed = new Set<NationId>();
    const cutShort = new Set<string>();
    const declined = new Map<NationId, number>();
    /** The units that reached the buyer and passed on for want of a hold or money (not those it declined: its bid still seeks them). */
    const passedOn = (buyerId: NationId): number =>
      [...missed.values()].filter((m) => m.nationId === buyerId && m.reason !== "declined").reduce((sum, m) => sum + m.amount, 0);
    /**
     * FR-1522: the units of the seller's `left` that reach the buyer when its bid seeks `wanted`: as many as its Offer Sheet
     * says, or by the bid for a buyer that is not asked. It asks before any interception is drawn, and not about an offer
     * the buyer could take no unit of. A seller whose offer the buyer cut short does not ask again.
     */
    const answeredReach = (buyerId: NationId, sellerId: CountryId, unitPrice: number, left: number, wanted: number): number => {
      const due = Math.min(left, wanted);
      const answers = answersLeft.get(buyerId);
      const asked = asking?.nationId === buyerId;
      if (!answers && !asked) return due;
      if (closed.has(buyerId) || cutShort.has(`${buyerId}|${sellerId}`)) return 0;
      const buyer = accounts.get(buyerId)!;
      const affordable = affordableUnits(buyerId, unitPrice);
      const most = Math.min(left, buyer.holds, affordable);
      if (most <= 0) return due;
      const suggested = Math.min(due, most);
      const at = answers?.findIndex((a) => a.commodity === commodity && a.sellerId === sellerId) ?? -1;
      if (at < 0) {
        if (asked && !asking.sheet) {
          const laterBids = BOARD_ORDER.slice(boardIndex + 1).reduce((sum, c) => sum + (buyer.bid[c] ?? 0) * priceOf(market, c), 0);
          asking.sheet = {
            nationId: buyerId, commodity, sellerId, units: left, unitPrice, suggested, most,
            limit: most === left ? "units" : buyer.holds <= affordable ? "holds" : "cash",
            cash: buyer.treasury + reserve.get(buyerId)! + laterBids, holds: buyer.holds,
            bought: [...deals.values()].filter((d) => d.type === "goods-bought" && d.nationId === buyerId).reduce((sum, d) => sum + d.amount, 0),
            raisesRelations: !dealt.get(pairKey(buyerId, sellerId))?.has(commodity) && raisesRelations(state, pairKey(buyerId, sellerId), consulateCounts),
            ...(ranking.has(sellerId) && { favouriteId: ranking.get(sellerId)!.find((id) => !blocked(id, sellerId)) }),
          };
        }
        return due;
      }
      const [{ units, noMore }] = answers!.splice(at, 1);
      if (noMore) closed.add(buyerId);
      if (units >= suggested) return Math.max(due, Math.min(units, most));
      cutShort.add(`${buyerId}|${sellerId}`);
      declined.set(buyerId, (declined.get(buyerId) ?? 0) + suggested - units);
      miss(buyerId, sellerId, suggested - units, "declined");
      // what its holds or money kept from it anyway is said as `take` says it, not as unfilled (FR-1523)
      if (suggested < due) miss(buyerId, sellerId, due - suggested, buyer.holds <= affordable ? "no-hold" : "no-cash");
      return units;
    };

    /** Step (1) for one minor: its `left` units go to the Great Powers in its order, each as `want` allows; returns what is left. */
    const serveMinor = (minorId: MinorNationId, left: number, want: Want, offered: Offered): number => {
      for (const nationId of ranking.get(minorId)!) {
        const wanted = want(nationId, minorId, accounts.get(nationId)!.bid[commodity] ?? 0);
        if (left <= 0) break;
        if (wanted <= 0 || blocked(nationId, minorId) || caughtBy(nationId, minorId)) continue;
        // FR-1562: a colony sells to its ruler at no more than the start price; the bid's reserve above it comes back
        const unitPrice = colonyPrices && colonies.has(minorId)
          ? Math.min(START_PRICES[commodity], price)
          : dealPrice(price, subsidyOf(state, nationId, minorId));
        offered(nationId, minorId, Math.min(left, wanted));
        const reach = answeredReach(nationId, minorId, unitPrice, left, wanted);
        if (caught(nationId, minorId, "bought", carried(nationId, unitPrice, reach))) continue;
        const units = take(nationId, minorId, unitPrice, reach);
        if (units > 0) deal("goods-bought", nationId, minorId, unitPrice, units);
        left -= units;
      }
      return left;
    };

    // (1) The minors' offers, minors in id order, each unit to the Great Powers in the minor's order.
    const offerLeft = new Map<MinorNationId, number>();
    for (const minorId of minors) offerLeft.set(minorId, serveMinor(minorId, offersOf.get(minorId)![commodity] ?? 0, wantedFrom, offeredTo));

    // (2) The minors' demand, filled from the Great Powers in the minor's order; each unit a hold of the seller.
    const demandLeft = new Map<MinorNationId, number>();
    for (const minorId of minors) {
      let left = demandOf.get(minorId)![commodity] ?? 0;
      for (const nationId of ranking.get(minorId)!) {
        if (left <= 0) break;
        const seller = accounts.get(nationId)!;
        if ((seller.offer[commodity] ?? 0) <= 0 || blocked(nationId, minorId)) continue;
        const units = Math.min(left, seller.offer[commodity]!, seller.holds);
        if (units < Math.min(left, seller.offer[commodity]!)) shortOfHolds.add(nationId);
        if (units <= 0 || caught(nationId, minorId, "sold", units)) continue;
        // FR-224: a colony pays its owner max(start price, P) a unit (Imp1 ledger reading [06:W37] [?], gaps H2)
        const unitPrice = colonies.has(minorId)
          ? Math.max(START_PRICES[commodity], price)
          : dealPrice(price, -subsidyOf(state, nationId, minorId));
        seller.offer[commodity] = seller.offer[commodity]! - units;
        seller.holds -= units;
        seller.treasury += units * unitPrice;
        left -= units;
        deal("goods-sold", nationId, minorId, unitPrice, units);
      }
      demandLeft.set(minorId, left);
    }

    // (3) Great Power to Great Power: the buyer pays P less the seller's subsidy toward it, with its own holds.
    const serveGreatPowerOffers = (want: Want, offered: Offered) => {
      for (const sellerId of order) {
        for (const buyerId of order) {
          const seller = accounts.get(sellerId)!;
          if ((seller.offer[commodity] ?? 0) <= 0) break;
          const wanted = want(buyerId, sellerId, accounts.get(buyerId)!.bid[commodity] ?? 0);
          if (buyerId === sellerId || wanted <= 0 || blocked(sellerId, buyerId) || caughtBy(buyerId, sellerId)) continue;
          // The buyer's holds carry a deal between two Great Powers (rules 06 section 3)
          const unitPrice = dealPrice(price, -subsidyOf(state, sellerId, buyerId));
          offered(buyerId, sellerId, Math.min(seller.offer[commodity]!, wanted));
          const reach = answeredReach(buyerId, sellerId, unitPrice, seller.offer[commodity]!, wanted);
          if (caught(buyerId, sellerId, "bought", carried(buyerId, unitPrice, reach))) continue;
          const units = take(buyerId, sellerId, unitPrice, reach);
          if (units <= 0) continue;
          seller.offer[commodity] = seller.offer[commodity]! - units;
          seller.treasury += units * unitPrice;
          deal("goods-sold", sellerId, buyerId, unitPrice, units);
          deal("goods-bought", buyerId, sellerId, unitPrice, units);
        }
      }
    };
    serveGreatPowerOffers(wantedFrom, offeredTo);

    // (3b) FR-748: what is left of a bid goes to another Great Power's unsold offer of last turn, while the seller still
    // holds the units (its offers of this turn already left the warehouse); sellers and buyers in `intentOrder`, at P less
    // the seller's subsidy, carried in the buyer's holds, as step 3.
    // Review of PR 86: an offer of this turn replaces the record (no more than it offers now is for sale), and the units
    // this turn's production will use stay home (the trade phase runs before production; `freeStock`).
    /** FR-748: per Great Power with a standing offer of the commodity (in `intentOrder`), the units still for sale. */
    const standingLeft = new Map<NationId, number>();
    if (standing) {
      for (const sellerId of order) {
        const offered = standing[sellerId]?.[commodity] ?? 0;
        if (offered <= 0 || (tradeOrdersOf(state, sellerId).sell[commodity] ?? 0) > 0) continue;
        const left = Math.min(offered, freeStock(sellerId, commodity));
        standingLeft.set(sellerId, left);
        if (left > 0) roundOffers.push({ countryId: sellerId, units: left, standing: true });
      }
    }
    const serveStanding = (want: Want, offered: Offered) => {
      for (const [sellerId, start] of standingLeft) {
        let left = start;
        for (const buyerId of order) {
          if (left <= 0) break;
          // a bid's units that already reached the buyer and passed on (offer-missed) are not wanted again
          const wanted = want(buyerId, sellerId, (accounts.get(buyerId)!.bid[commodity] ?? 0) - passedOn(buyerId));
          if (buyerId === sellerId || wanted <= 0 || blocked(sellerId, buyerId)) continue;
          // a buyer whose merchants were caught on the way to this seller (step 3) is not caught twice
          if (caughtBy(buyerId, sellerId)) continue;
          const unitPrice = dealPrice(price, -subsidyOf(state, sellerId, buyerId));
          offered(buyerId, sellerId, Math.min(left, wanted));
          const reach = answeredReach(buyerId, sellerId, unitPrice, left, wanted);
          if (caught(buyerId, sellerId, "bought", carried(buyerId, unitPrice, reach))) continue;
          const units = take(buyerId, sellerId, unitPrice, reach);
          if (units <= 0) continue;
          left -= units;
          accounts.get(sellerId)!.treasury += units * unitPrice;
          const taken = takenFromStock.get(sellerId) ?? {};
          add(taken, commodity, units);
          takenFromStock.set(sellerId, taken);
          deal("goods-sold", sellerId, buyerId, unitPrice, units);
          deal("goods-bought", buyerId, sellerId, unitPrice, units);
        }
        standingLeft.set(sellerId, left);
      }
    };
    serveStanding(wantedFrom, offeredTo);

    // FR-1244 (rules "j18"): a pick the chosen seller could not fill is released, said (`pick-short`), and sought by the
    // automatic rule from what the sellers have left: the minors' offers, the Great Powers' offers, the standing offers.
    const shortEvents: GameEvent[] = [];
    const fallback = new Map<NationId, number>();
    for (const [buyerId, picks] of pickLeft) {
      // an Offer Sheet that took more than its pick may have filled the bid: only units still bid for are short
      let open = accounts.get(buyerId)!.bid[commodity] ?? 0;
      for (const [sellerId, kept] of picks) {
        const n = Math.min(kept, open);
        if (n <= 0) continue;
        open -= n;
        shortEvents.push({ type: "pick-short", nationId: buyerId, commodity, sellerId, picked: accounts.get(buyerId)!.picks![commodity]![sellerId], amount: n });
        fallback.set(buyerId, (fallback.get(buyerId) ?? 0) + n);
        picks.set(sellerId, 0);
      }
    }
    if (fallback.size > 0) {
      const sought: Want = (buyerId, _sellerId, wanted) => Math.min(wanted, fallback.get(buyerId) ?? 0);
      const reached: Offered = (buyerId, _sellerId, reach) => {
        if (fallback.has(buyerId)) fallback.set(buyerId, Math.max(0, fallback.get(buyerId)! - reach));
      };
      for (const minorId of minors) offerLeft.set(minorId, serveMinor(minorId, offerLeft.get(minorId)!, sought, reached));
      serveGreatPowerOffers(sought, reached);
      serveStanding(sought, reached);
    }

    /** What a counterparty still had after the deals: a minor's offer or demand left, a Great Power's offer or bid. */
    const unitsLeft = (countryId: CountryId, side: "bid" | "offer"): number =>
      side === "bid"
        ? (offerLeft.get(countryId) ?? accounts.get(countryId)?.offer[commodity] ?? 0)
        : (demandLeft.get(countryId) ?? accounts.get(countryId)?.bid[commodity] ?? 0);

    /**
     * FR-255: why the nation's units found no counterparty, from the countries on the other side this turn (for a
     * bid the minors that offered the commodity and the Great Powers that offered it; for an offer the minors that
     * wanted it and the Great Powers that bid for it), the barriers, and who else dealt with the open ones. Unknown
     * (undefined) when an open Great Power still bids for the units: it could not take them (its own `offer-missed`).
     * FR-259: beside "served-first" and "used-up", the barred ones that still had units nobody took.
     */
    const causeOf = (nationId: NationId, side: "bid" | "offer"): TradeMissCause | undefined => {
      const lost = intercepted.find((e) => e.nationId === nationId && e.side === (side === "bid" ? "bought" : "sold"));
      if (lost) return { kind: "intercepted", blockaderId: lost.blockaderId };
      // FR-1229 (rules "j4"): a minor still wanted the units, but the deals before had spent the seller's holds
      if (holdShortfall && side === "offer" && shortOfHolds.has(nationId)) return { kind: "no-hold" };
      const others = order.filter((id) => id !== nationId);
      const counterparties: CountryId[] =
        side === "bid"
          ? [...minors.filter((m) => (offersOf.get(m)![commodity] ?? 0) > 0),
            ...others.filter((id) => (tradeOrdersOf(state, id).sell[commodity] ?? 0) > 0 || (standing?.[id]?.[commodity] ?? 0) > 0)]
          : [...minors.filter((m) => (demandOf.get(m)![commodity] ?? 0) > 0), ...others.filter((id) => (tradeOrdersOf(state, id).buy[commodity] ?? 0) > 0)];
      if (counterparties.length === 0) return { kind: "nobody" };
      const withBarrier = (countryId: CountryId) => ({ countryId, barrier: settledTradeBarrier(state, nationId, countryId, revision)! });
      const open = counterparties.filter((id) => !blocked(nationId, id));
      if (open.length === 0) return { kind: "barred", barred: counterparties.map(withBarrier) };
      if (side === "offer" && open.some((id) => (accounts.get(id)?.bid[commodity] ?? 0) > 0)) return undefined;
      if (side === "offer" && accounts.get(nationId)!.holds <= 0 && open.some((id) => (demandLeft.get(id) ?? 0) > 0)) return { kind: "no-hold" };
      const barred = counterparties.filter((id) => blocked(nationId, id) && unitsLeft(id, side) > 0).map(withBarrier);
      const alsoBarred = barred.length > 0 ? { barred } : {};
      // A rival dealt with an open counterparty on the same side as the nation: it was served first
      const type = side === "bid" ? "goods-bought" : "goods-sold";
      const rivalIds = others.filter((id) => [...deals.values()].some((d) => d.type === type && d.nationId === id && open.includes(d.counterpartyId!)));
      return rivalIds.length > 0 ? { kind: "served-first", rivalIds, ...alsoBarred } : { kind: "used-up", ...alsoBarred };
    };
    const withCause = (cause: TradeMissCause | undefined) => (cause ? { cause } : {});

    // What is left: unfilled bids (their reserve refunded) and unsold offers (back in the warehouse).
    const leftEvents: GameEvent[] = [];
    for (const nationId of order) {
      const account = accounts.get(nationId)!;
      account.treasury += reserve.get(nationId)!;
      // FR-244: the bid units no seller let the nation have; those that reached it and passed on are offer-missed
      // FR-1523: nor those it declined, or any after "No more offers"
      const unfilled = closed.has(nationId) ? 0 : (account.bid[commodity] ?? 0) - passedOn(nationId) - (declined.get(nationId) ?? 0);
      if (unfilled > 0) leftEvents.push({ type: "bid-unfilled", nationId, commodity, amount: unfilled, ...withCause(causeOf(nationId, "bid")) });
      const back = account.offer[commodity] ?? 0;
      if (back <= 0) continue;
      const home = returned.get(nationId) ?? {};
      add(home, commodity, back);
      returned.set(nationId, home);
      leftEvents.push({ type: "offer-unsold", nationId, commodity, amount: back, ...withCause(causeOf(nationId, "offer")) });
    }
    for (const event of [...deals.values(), ...intercepted, ...missed.values(), ...shortEvents, ...leftEvents]) emit(event);
    if (roundOffers.length + roundBids.length > 0) pages.push({ commodity, offers: roundOffers, bids: roundBids });
  }
  // FR-1254: the holds each Great Power had and those its deals left (the original's "Remaining Merchant Marine")
  const holds = powersById.map((nationId) => ({ nationId, holds: cargoHolds(accounts.get(nationId)!.nation.merchantMarine), left: accounts.get(nationId)!.holds }));
  emit({ type: "trade-round", pages, holds });

  const diplomacy = raiseRelations(state, dealt, emit, consulateCounts);
  const nations = state.nations.map((nation): Nation => {
    const account = accounts.get(nation.id);
    const home = returned.get(nation.id);
    const taken = takenFromStock.get(nation.id);
    if (!account) return nation;
    const settled = state.provinces?.length ? recordHolds(nation, cargoHolds(nation.merchantMarine) - account.holds) : nation;
    if (account.treasury === (nation.treasury ?? 0) && !home && !taken) return settled;
    const warehouse = { ...nation.warehouse } as Record<string, number>;
    for (const [commodity, n] of Object.entries(home ?? {})) warehouse[commodity] = (warehouse[commodity] ?? 0) + (n ?? 0);
    for (const [commodity, n] of Object.entries(taken ?? {})) warehouse[commodity] = (warehouse[commodity] ?? 0) - (n ?? 0);
    return { ...settled, treasury: account.treasury, warehouse: warehouse as Nation["warehouse"] };
  });

  return {
    state: { ...state, nations: withCaptures(nations, captures), diplomacy, market: { ...market, orders: {}, deliveries } },
    sold,
    bought,
    unsold: Object.fromEntries([...returned].filter(([, amounts]) => Object.keys(amounts).length > 0)),
  };
}

/** FR-826: each captured ship leaves its carrier's merchant marine and joins its captor's (holds count from next turn). */
function withCaptures(nations: Nation[], captures: ReadonlyMap<NationId, { type: MerchantShipType; byId: NationId }>): Nation[] {
  if (captures.size === 0) return nations;
  const change = new Map<NationId, Partial<Record<MerchantShipType, number>>>();
  for (const [carrierId, { type, byId }] of captures) {
    for (const [id, n] of [[carrierId, -1], [byId, 1]] as const) {
      const delta = change.get(id) ?? {};
      delta[type] = (delta[type] ?? 0) + n;
      change.set(id, delta);
    }
  }
  return nations.map((nation) => {
    const delta = change.get(nation.id);
    if (!delta) return nation;
    const ships = { ...shipsOf(nation.merchantMarine) };
    for (const [type, n] of Object.entries(delta) as [MerchantShipType, number][]) ships[type] = Math.max(0, (ships[type] ?? 0) + n);
    return { ...nation, merchantMarine: { ...nation.merchantMarine, ships, holds: fleetHolds(ships) } };
  });
}

/**
 * FR-191, FR-172: each pair that dealt gains TRADE_RELATION_POINTS per commodity type, a Great Power pair only
 * while one of them holds an embassy with the other; within 0 to 89. A level that moved gives each Great Power
 * of the pair a `relation-changed` event, pairs in key order. FR-1264 (`consulateCounts`, rules "j21"; rules 06 section
 * 2, 07 section 2): a Great Power and a free minor gain only while the Great Power holds a consulate there (a colony with
 * its owner as before).
 */
function raiseRelations(
  state: GameState,
  dealt: ReadonlyMap<string, ReadonlySet<TradeCommodity>>,
  emit: (event: GameEvent) => void,
  consulateCounts: boolean
): DiplomacyState {
  if (dealt.size === 0) return state.diplomacy;
  const diplomacy: DiplomacyState = { ...state.diplomacy };
  const slow = playsRule(state, "slow-relations");
  for (const key of [...dealt.keys()].sort()) {
    const entry = diplomacy[key];
    if (!entry || !raisesRelations(state, key, consulateCounts)) continue;
    const [a, b] = key.split("|");
    // FR-1565: under "slow-relations" the trades add up over the turns, and every TRADES_PER_RELATION_POINT give the points of one
    const trades = (slow ? entry.tradesCounted ?? 0 : 0) + dealt.get(key)!.size;
    const worth = slow ? Math.floor(trades / TRADES_PER_RELATION_POINT) : trades;
    const points = Math.min(MAX_RELATION_POINTS, Math.max(0, entry.points + worth * TRADE_RELATION_POINTS));
    if (points === entry.points && !slow) continue;
    diplomacy[key] = { ...entry, points, ...(slow && { tradesCounted: trades % TRADES_PER_RELATION_POINT }) };
    const from = levelOfPoints(entry.points);
    const to = levelOfPoints(points);
    if (from === to) continue;
    for (const nationId of [a, b].filter((id) => isGreatPower(state, id))) {
      emit({ type: "relation-changed", nationId, otherId: nationId === a ? b : a, from, to });
    }
  }
  return diplomacy;
}

/** Whether a deal of the pair raises its relations, not at their top yet: two Great Powers with an embassy, or FR-1264's consulate rule. */
function raisesRelations(state: GameState, key: string, consulateCounts: boolean): boolean {
  const entry = state.diplomacy[key];
  if (!entry || entry.points >= MAX_RELATION_POINTS) return false;
  const [a, b] = key.split("|");
  if (isGreatPower(state, a) && isGreatPower(state, b) && entry.embassies.length === 0) return false;
  return !consulateCounts || consulateTrade(state, a, b, entry.consulates);
}

/** FR-1264: a pair's trade counts for relations: two Great Powers, a colony and its owner, or a minor where the Great Power holds a consulate. */
function consulateTrade(state: GameState, a: CountryId, b: CountryId, consulates: readonly CountryId[]): boolean {
  const powerA = isGreatPower(state, a);
  if (powerA && isGreatPower(state, b)) return true;
  const [powerId, minorId] = powerA ? [a, b] : [b, a];
  if (state.minorNations.find((m) => m.id === minorId)?.colonyOf !== undefined) return true;
  return consulates.includes(powerId);
}
