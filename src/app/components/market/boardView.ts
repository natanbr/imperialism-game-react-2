// What the Board of Trade shows (FR-194, FR-248, FR-251 to FR-254, FR-257; M12 FR-394, FR-397, FR-398, FR-400, FR-434;
// M18c FR-573 to FR-575),
// derived from the engine's `boardOfTrade`.
// No React, no store: the dialog renders this view and sends orders; the engine stays the judge of every order.
import {
  boardOfTrade,
  buyersOf,
  countryName,
  dealPrice,
  marketModeOf,
  OVERTURE_COST,
  tradeBarrier,
  tradeCapacityOf,
  tradeOrdersOf,
  validateOrder,
  type BoardBuyer,
  type BoardRow,
  type BoardSeller,
  type Order,
  type TradeBarrier,
  type TradeCapacity,
  type ValidationResult,
} from "@/engine";
import { bidSellersOf, partnerRefusal, lastTradeOrdersOf, unsoldOffersOf } from "@/engine/market/partners";
import { livesMinors, marketPercentOf } from "@/engine/market/minorMarkets";
import { withoutTradeOrder } from "@/engine/orders/tradeOrders";
import { buyingPower, hasOpenCredit } from "@/engine/credit/account";
import { bidHoldsOf, holdsSpentByDeals } from "@/engine/market/holds";
import { MAX_BUY_BIDS } from "@/definisions/marketPrices";
import { technologyTurn } from "@/engine/technology";
import { MaterialType, ResourceType } from "@/types/Resource";
import { RECIPES } from "@/definisions/ResourceConversions";
import { SHIPS, SHIP_TYPES, shipsOf } from "@/definisions/ships";
import type { Recipe } from "@/definisions/RecipeTypes";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import type { Nation } from "@/types/Nation";
import { BUILDING_TEXT, commodityName, fundsNeededText, money, REFUSAL_TEXT } from "../gameText";
import { namesText } from "./dealBookView";
import { purchaseWarnings } from "./marketView";
import { barredText, goodsSourceNotes } from "../goodsSources";

/** Why the player cannot trade with a minor this turn (FR-185), as the board marks it. */
export const BARRIER_TEXT: Record<TradeBarrier, string> = {
  "no-consulate": "no consulate",
  "at-war": "at war",
  boycott: "boycott",
  "not-a-partner": "no trade",
};

/**
 * Why "+" is disabled (FR-248, FR-252, FR-253): the market's reason first (nobody to trade with), then the limit the
 * header counts ("Holds", "Bids"), then the warehouse and the money. "limit-reached" is either limit, so the view tells
 * them apart by the counters; "sellers-barred" and "buyers-barred" name the barrier ("bars" texts below).
 */
/** FR-1124: the Available column's tooltip (FR-1123's sellable stock). */
export const AVAILABLE_COLUMN_TITLE = "In the warehouse, less what this turn's industry uses";

export const MORE_REFUSAL_TEXT = {
  noSeller: "No minor nation sells this",
  noBuyer: "No one buys this",
  holds: "No free hold this turn",
  /** FR-1230 (rules "j4"): one offer is larger than every hold the merchant marine has. */
  offerHolds: "No sale can be larger than the holds",
  bids: `Already buying ${MAX_BUY_BIDS} commodities this turn, the most`,
  stock: "None left in the warehouse",
  /** FR-1124: the warehouse holds more, but this turn's production orders use it (FR-1123). */
  industry: "This turn's industry uses the rest",
  cash: "Not enough money",
} as const;

/**
 * FR-494 (card Q118 (a)): the line beside an enabled Bid "+" of a row no minor sells, where the bid goes to the other Great
 * Powers we may trade with (FR-492). In full, "No minor nation sells this; money back if Valdoria does not sell." (FR-563; was "a bid is refunded"),
 * on a row minors buy (clothing, furniture, hardware), whose minors column lists those buyers (M13 review UTH-2). On a row
 * no minor trades, the column says "No minor trades this", so the line drops its first clause: "Money back if Valdoria
 * does not sell." In full on all 13 such rows of a new game it took 3 lines of the 104 px note and made the board
 * scroll by 109 px at 1280x720 (FR-257, e2e/m7-trade.spec.ts).
 */
export const rivalSellerText = (names: readonly string[], minorsBuy: boolean): string => {
  const refund = `back if ${namesText(names)} ${names.length > 1 ? "do" : "does"} not sell.`;
  return minorsBuy ? `${MORE_REFUSAL_TEXT.noSeller}; money ${refund}` : `Money ${refund}`;
};

/**
 * Why the engine refuses one more unit of a bid or an offer, in the Board's words (FR-248, FR-252, FR-253): the market's
 * reason, the limit the header counts ("Holds", "Bids"), the warehouse, the money. Also what a repeated unit was refused
 * for (FR-398). "limit-reached" is either limit, told apart by the free holds.
 */
export function moreRefusalText(
  state: GameState,
  nationId: string,
  commodity: TradeCommodity,
  result: Extract<ValidationResult, { ok: false }>,
  side?: "bid" | "offer"
): string {
  const { reason } = result;
  switch (reason) {
    case "no-seller":
      return MORE_REFUSAL_TEXT.noSeller;
    case "no-buyer":
      return MORE_REFUSAL_TEXT.noBuyer;
    case "sellers-barred":
      // The minors that sell it, else the other Great Powers a bid would go to (FR-492)
      return barredText(state, nationId, bidSellersOf(state, nationId, commodity), "seller");
    case "buyers-barred":
      return barredText(state, nationId, buyersOf(state, nationId, commodity), "buyer");
    case "limit-reached":
      // FR-1230 (rules "j4"): an offer is refused only above the holds; a bid when the bids take every hold
      if (holdsSpentByDeals(state)) return side === "offer" ? MORE_REFUSAL_TEXT.offerHolds : bidHoldsOf(state, nationId).free === 0 ? MORE_REFUSAL_TEXT.holds : MORE_REFUSAL_TEXT.bids;
      return tradeCapacityOf(state, nationId).free === 0 ? MORE_REFUSAL_TEXT.holds : MORE_REFUSAL_TEXT.bids;
    case "insufficient-resources": {
      const held = (state.nations.find((n) => n.id === nationId)?.warehouse as Record<string, number> | undefined)?.[commodity] ?? 0;
      return held > 0 ? MORE_REFUSAL_TEXT.industry : MORE_REFUSAL_TEXT.stock;
    }
    case "insufficient-funds":
      return "cost" in result ? fundsNeededText(result.cost, result.buyingPower) : MORE_REFUSAL_TEXT.cash;
    default:
      return REFUSAL_TEXT[reason];
  }
}

/** One of last turn's bids or offers (FR-397): the total the player left on that side of the commodity. */
export interface RepeatTrade {
  side: "bid" | "offer";
  commodity: TradeCommodity;
  amount: number;
}

/** A nation's orders of one turn, as the store's order log keeps them (FR-100). */
export interface LoggedOrders {
  turn: number;
  nationId: string;
  orders: readonly Order[];
}

/**
 * FR-397: the bids and offers the nation left at the end of the turn before `turn` (the one just resolved), read from the
 * order log: each order sets the turn's total, so the last one of a commodity's side counts; in the order first given;
 * none at 0.
 */
export function lastTurnTrades(log: readonly LoggedOrders[], nationId: string, turn: number): RepeatTrade[] {
  const entry = log.findLast((e) => e.turn === turn - 1 && e.nationId === nationId);
  const totals = new Map<string, RepeatTrade>();
  for (const order of entry?.orders ?? []) {
    if (order.kind !== "buyCommodity" && order.kind !== "sellCommodity") continue;
    const side = order.kind === "buyCommodity" ? "bid" : "offer";
    totals.set(`${side}|${order.commodity}`, { side, commodity: order.commodity, amount: order.amount });
  }
  return [...totals.values()].filter((t) => t.amount > 0);
}

/** What "Repeat last turn's trades" did (FR-397, FR-398): the units in place of last turn's and the one line that says so. */
export interface RepeatOutcome {
  repeated: number;
  total: number;
  /** "Repeated 3 of 4 units. Coal purchase: not enough money." */
  text: string;
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** FR-563: a repeated trade's side in the player's words, never the engine's "bid" or "offer". */
const SIDE_TEXT = { bid: "purchase", offer: "sale" } as const;

/**
 * FR-397, FR-398: orders `trades` again unit by unit through `submit` (the store's `submitOrder`; NR-018 kept: nothing
 * stands in the engine), each unit one above this turn's total, so what is already ordered is kept. A unit the engine
 * would refuse is not sent (so no alert); it stops its trade and the line names it with the Board's reason.
 */
export function repeatTrades(
  trades: readonly RepeatTrade[],
  nationId: string,
  getState: () => GameState,
  submit: (order: Order) => ValidationResult
): RepeatOutcome {
  let repeated = 0;
  const refused: string[] = [];
  for (const trade of trades) {
    const kind = trade.side === "bid" ? "buyCommodity" : "sellCommodity";
    const now = tradeOrdersOf(getState(), nationId);
    let amount = Math.min(trade.amount, (trade.side === "bid" ? now.buy : now.sell)[trade.commodity] ?? 0);
    repeated += amount;
    while (amount < trade.amount) {
      const order: Order = { kind, nationId, commodity: trade.commodity, amount: amount + 1 };
      const state = getState();
      const check = validateOrder(state, order);
      const result = check.ok ? submit(order) : check;
      if (!result.ok) {
        const why = lowerFirst(moreRefusalText(state, nationId, trade.commodity, result, trade.side));
        refused.push(`${commodityName(trade.commodity)} ${SIDE_TEXT[trade.side]}: ${why}.`);
        break;
      }
      amount += 1;
      repeated += 1;
    }
  }
  const total = trades.reduce((sum, t) => sum + t.amount, 0);
  return { repeated, total, text: [`Repeated ${repeated} of ${total} ${total === 1 ? "unit" : "units"}.`, ...refused].join(" ") };
}

/** One minor on a row: a seller of the commodity or, for goods, a buyer. */
export interface PartnerView {
  minorId: string;
  /** "Arvelia": its flag's name on the Board tab (FR-574). */
  name: string;
  /** "Arvelia: 3 units" (FR-251) */
  text: string;
  /** "no consulate", "at war", "boycott": the player cannot trade with it this turn; absent when it can. */
  barrier?: string;
}

/**
 * The visible line beside a stepper (FR-252, FR-253, FR-257): why "+" is disabled ("refusal"), or, while it is enabled,
 * who may be served first or who alone may buy ("info").
 */
export interface StepNote {
  text: string;
  tone: "refusal" | "info";
}

export interface BoardRowView {
  commodity: TradeCommodity;
  name: string;
  sourceNote?: string;
  /** The board price: last turn's world price, the base of every deal this turn (FR-189). */
  price: number;
  /**
   * FR-394: under the board price, the deal price with each minor on the row we may trade with and subsidise (sellers,
   * then buyers): "Arvelia charges $114 with our 10%", "Sundmark pays $0 with our 100% subsidy". Absent when none.
   */
  dealPrices?: string[];
  /** What we may still offer (FR-1124): the warehouse now less this turn's industry inputs, the "Available" column (FR-251). */
  available: number;
  /** This turn's bid and offer in units; a row never has both (FR-062). */
  bid: number;
  offer: number;
  /** Why one more unit of bid, or of offer, would be refused; absent when it would not (FR-248). */
  bidMoreRefusal?: string;
  purchaseWarning?: string;
  offerMoreRefusal?: string;
  /**
   * FR-1670, FR-1674: why pressing Buy, or Sell, on this row would order nothing; judged as if the row had no order, since
   * a press on the other side takes the row's order back first. Absent when the press would order.
   */
  buyRefusal?: string;
  sellRefusal?: string;
  /**
   * FR-1672: the most units the row's slider reaches. A purchase: what the holds and the buying power leave (never on past
   * the credit limit, which "+" may pass after its warning, FR-1583). A sale: the stock and
   * the holds (rules 06 section 2).
   */
  bidMax: number;
  offerMax: number;
  /** FR-1671: the units Sell starts with: the most, but not more than the open minors want when they want some. */
  offerStart: number;
  /** FR-1678: for a row with an order, why it may come back unfilled; absent when a minor may fill it. */
  orderNote?: string;
  /** FR-1679: who trades it in one line, the tooltip of the button that opens Diplomacy. */
  partnersText: string;
  /** The line beside the Bid and the Offer stepper (FR-257); absent when there is nothing to say. */
  bidNote?: StepNote;
  offerNote?: StepNote;
  sellers: PartnerView[];
  buyers: PartnerView[];
  /** "No minor trades this": no minor sells or buys the commodity (FR-254). */
  noMinorText?: string;
  /**
   * FR-494, FR-905: "Valdoria sought 2 last turn.", "Valdoria had 1 for sale last turn.": what each other Great Power we may
   * trade with bid or offered for it in the last trade phase (FR-491); absent when none did.
   */
  rivalLastTurn?: string;
}

/** "Sellers: Arvelia; 3 more we cannot trade with now. Buyers: none." */
function partnersText(sellers: readonly PartnerView[], buyers: readonly PartnerView[]): string {
  const line = (label: string, partners: readonly PartnerView[]) => {
    const open = partners.filter((p) => !p.barrier).map((p) => p.name);
    const barred = partners.length - open.length;
    return `${label}: ${partners.length === 0 ? "none now" : [open.join(", "), barred > 0 ? `${barred} we cannot trade with yet` : ""].filter(Boolean).join("; ")}.`;
  };
  return `${line("Sellers", sellers)} ${line("Buyers", buyers)}`;
}

/** FR-574: the side of a row's one order, as the Order column chooses it (rules 06 section 2: never both). */
export type TradeSide = "buy" | "sell";

/** FR-1670: the side of the row's order this turn; none while nothing is ordered. */
export const orderedSide = (row: Pick<BoardRowView, "bid" | "offer">): TradeSide | undefined => (row.bid > 0 ? "buy" : row.offer > 0 ? "sell" : undefined);

/** FR-1670: the line over the table: how to order, or, once a limit on buying is reached, why Buy went faint everywhere else. */
export function orderHint(view: Pick<BoardView, "bidHoldsFree" | "bids">): string {
  if (view.bids.used >= view.bids.max) return `We buy ${view.bids.max} goods already, the most in one turn. Cancel one to buy another.`;
  if (view.bidHoldsFree <= 0 && view.bids.used > 0) return "Every hold is taken by our purchases. Lower one to buy something else.";
  return "Press Buy or Sell to order a good, and press it again to cancel.";
}

export interface BoardView {
  rows: BoardRowView[];
  /** Signed cash after this turn's purchases. */
  treasury: number;
  buyingPower: number;
  creditLimit?: number;
  /** FR-573: paid for this turn's purchases, each unit at the board price as the engine took it (`applyBuyCommodity`). */
  committed: number;
  /** FR-573: the cash before this turn's purchases: the treasury with `committed` added back. */
  cash: number;
  /** FR-1673: what this turn's sales bring at the board price if every unit finds a buyer. */
  sales: number;
  capacity: TradeCapacity;
  /** FR-1230: the holds left for more bids (`bidHoldsOf`); under FR-063 (two islands) what offers and bids leave. */
  bidHoldsFree: number;
  /**
   * FR-1673 (was FR-573's "Holds: 1 of 4 used (1 Indiaman)", FR-1230's "Holds: 1 of 4 for buying; ..."): the figure "1 of 4"
   * under its name, "Holds for buying" (rules "j4") or "Holds used".
   */
  holdsLabel: string;
  holdsText: string;
  /** FR-1230: the holds figure's tooltip: the ships, then the rule it counts by. */
  holdsTitle: string;
  /** Commodities bid on this turn, of the most the engine accepts (FR-062). */
  bids: { used: number; max: number };
  /** "Arvelia favours Valdoria; Sundmark, Lorran and Pellis favour Testland." (FR-251), empty without a trading minor. */
  favouritesText: string;
  /**
   * FR-434: with nothing we may offer, how to make the first sale: "Minor nations buy Clothing, Furniture and Hardware.
   * Make them in the Capital (Clothing factory, Furniture factory, Metal works) and open a consulate in Diplomacy
   * ($500)."; the consulate step only while no minor that buys them may trade with us. Absent when something may be offered.
   */
  firstSaleText?: string;
  /**
   * FR-1010 (D7): in a game begun with living minor markets, each minor's market against its 1815 size, in id order:
   * "Minor markets against 1815 (they grow with time, trade and developed land): Arvelia 120%, Sundmark 100%, Lorran 100%
   * and Pellis 100%." Absent in a game begun before D7 and without minors.
   */
  minorMarketsText?: string;
}

/** The deal price lines of one row (FR-394): `dealPrice` with our subsidy, a seller's price up and a buyer's down (FR-189). */
function dealPriceLines(row: BoardRow, nameOf: (countryId: string) => string): string[] {
  const open = (p: BoardSeller | BoardBuyer): p is (BoardSeller | BoardBuyer) & { subsidy: number } => !p.barrier && (p.subsidy ?? 0) > 0;
  return [
    ...row.sellers.filter(open).map((s) => `${nameOf(s.minorId)} charges ${money(dealPrice(row.price, s.subsidy))} with our ${s.subsidy}%`),
    ...row.buyers.filter(open).map((b) => `${nameOf(b.minorId)} pays ${money(dealPrice(row.price, -b.subsidy))} with our ${b.subsidy}% subsidy`),
  ];
}

/** FR-434: the line for a player with nothing to offer, from the goods the minors want and the recipes that make them. */
function firstSaleLine(state: GameState, nationId: string, board: readonly BoardRow[], rows: readonly BoardRowView[]): string | undefined {
  if (rows.some((r) => r.offer > 0 || (r.offerMoreRefusal === undefined && !partnerRefusal(state, nationId, "sell", r.commodity)))) return undefined;
  const wanted = board.filter((r) => r.buyers.length > 0);
  if (wanted.length === 0) return undefined;
  const recipes = RECIPES as Readonly<Partial<Record<TradeCommodity, Recipe>>>;
  const buildings = [...new Set(wanted.flatMap((r) => recipes[r.commodity]?.building ?? []))].map((b) => BUILDING_TEXT[b]);
  const buyers = wanted.flatMap((r) => r.buyers);
  const consulate = !buyers.some((b) => !b.barrier) && buyers.some((b) => b.barrier === "no-consulate");
  return (
    `Minor nations buy ${namesText(wanted.map((r) => commodityName(r.commodity)))}. Make them in the Capital (${buildings.join(", ")})` +
    (consulate ? ` and open a consulate in Diplomacy (${money(OVERTURE_COST.consulate)}).` : ".")
  );
}

/**
 * FR-494 (FR-491): the other Great Powers' bids and offers of the last trade phase for the commodity, each one we may trade
 * with (FR-185, as this turn's diplomacy will leave it, like the minors' marks, FR-246), in id order; one line. FR-905
 * words it as a ledger does, short and plain: "Valdoria sought 2 last turn.", "Valdoria had 1 for sale last turn." (a
 * sale it took back unsold, FR-749: "Valdoria had 3 for sale last turn; up to 2 unsold.").
 */
function rivalLastTurnText(state: GameState, nationId: string, commodity: TradeCommodity, nameOf: (id: string) => string): string | undefined {
  const lines = state.nations
    .map((n) => n.id)
    .filter((id) => id !== nationId && tradeBarrier(state, nationId, id) === undefined)
    .sort()
    .flatMap((id) => {
      const last = lastTradeOrdersOf(state, id);
      const bid = last.buy[commodity] ?? 0;
      const offer = last.sell[commodity] ?? 0;
      // FR-749: the units it took back unsold stay buyable this turn (FR-748); "up to": its production or a new offer may
      // keep some home, and its warehouse is not ours to see
      const unsold = unsoldOffersOf(state, id)[commodity] ?? 0;
      const sell = offer > 0 ? [`${nameOf(id)} had ${offer} for sale last turn${unsold > 0 ? `; up to ${unsold} unsold` : ""}.`] : [];
      return [...(bid > 0 ? [`${nameOf(id)} sought ${bid} last turn.`] : []), ...sell];
    });
  return lines.length > 0 ? lines.join(" ") : undefined;
}

/** "Arvelia: 3 units", "Sundmark: 1 unit" (FR-251). */
export function partnerText(partner: BoardSeller | BoardBuyer, nameOf: (countryId: string) => string): string {
  return `${nameOf(partner.minorId)}: ${partner.units} ${partner.units === 1 ? "unit" : "units"}`;
}

/** "Arvelia favours Valdoria; Sundmark and Pellis favour Testland": the minors grouped by favourite, in id order. */
export function favouritesSentence(pairs: readonly { minorId: string; favouriteId: string }[], nameOf: (countryId: string) => string): string {
  const groups = new Map<string, string[]>();
  for (const { minorId, favouriteId } of pairs) groups.set(favouriteId, [...(groups.get(favouriteId) ?? []), nameOf(minorId)]);
  return [...groups].map(([favouriteId, minors]) => `${namesText(minors)} ${minors.length > 1 ? "favour" : "favours"} ${nameOf(favouriteId)}`).join("; ");
}

export function boardView(state: GameState, nation: Nation): BoardView {
  const nameOf = (id: string) => countryName(state, id) ?? id;
  const partner = (p: BoardSeller | BoardBuyer): PartnerView => ({
    minorId: p.minorId,
    name: nameOf(p.minorId),
    text: partnerText(p, nameOf),
    ...(p.barrier ? { barrier: BARRIER_TEXT[p.barrier] } : {}),
  });
  const capacity = tradeCapacityOf(state, nation.id);
  const bidHolds = bidHoldsOf(state, nation.id);
  const ships = shipsOf(nation.merchantMarine);
  const fleet = SHIP_TYPES.flatMap(type => {
    const count = ships[type] ?? 0;
    return count ? [`${count} ${count === 1 ? SHIPS[type].name : SHIPS[type].plural}`] : [];
  });
  const board = boardOfTrade(state, nation.id);
  const power = buyingPower(nation);
  const sources = goodsSourceNotes(state, nation, "market");
  const warningFor = purchaseWarnings(state, nation);
  /** The refusal of one more unit on that side, as validateOrder judges it now. */
  const moreRefusal = (kind: "buyCommodity" | "sellCommodity", row: (typeof board)[number], current: number, at = state): string | undefined => {
    const result = validateOrder(at, { kind, nationId: nation.id, commodity: row.commodity, amount: current + 1 });
    return result.ok ? undefined : moreRefusalText(at, nation.id, row.commodity, result, kind === "buyCommodity" ? "bid" : "offer");
  };
  /** "Arvelia favours Valdoria": the open counterparties that serve another Great Power first (FR-252). */
  const rivalFavourites = (partners: readonly (BoardSeller | BoardBuyer)[]): string | undefined => {
    const elsewhere = partners
      .filter((p) => !p.barrier && p.favouriteId && p.favouriteId !== nation.id)
      .map((p) => ({ minorId: p.minorId, favouriteId: p.favouriteId! }));
    return elsewhere.length > 0 ? favouritesSentence(elsewhere, nameOf) : undefined;
  };
  const refusal = (text: string | undefined): StepNote | undefined => (text ? { text, tone: "refusal" } : undefined);
  const info = (text: string | undefined): StepNote | undefined => (text ? { text, tone: "info" } : undefined);

  const rows = board.map((row): BoardRowView => {
    const bidMore = moreRefusal("buyCommodity", row, row.bid);
    // An offer no minor we may trade with wants is still allowed after another Great Power bid for it last turn (FR-540)
    const openBuyers = row.buyers.filter((b) => !b.barrier);
    const wanted = openBuyers.reduce((sum, b) => sum + b.units, 0);
    // FR-1678 (was FR-400's stop of "+"): more than the open minors want may be offered; the row says what they want
    const overDemand = openBuyers.length > 0 && row.offer > wanted ? `Minor nations want ${wanted}; the rest comes back unsold` : undefined;
    // FR-1678: nobody could fill the order now; it may be given, and the row says why it may come back
    const nobody = (side: "buy" | "sell") => {
      const reason = partnerRefusal(state, nation.id, side, row.commodity);
      return reason && moreRefusalText(state, nation.id, row.commodity, { ok: false, reason });
    };
    const nobodySells = nobody("buy");
    const nobodyBuys = nobody("sell");
    const offerMore = moreRefusal("sellCommodity", row, row.offer);
    // FR-1670: what a press on the row's other side meets, once the order that stands is taken back
    const cleared = withoutTradeOrder(state, nation.id, row.commodity);
    const buyRefusal = row.bid > 0 ? undefined : row.offer > 0 ? moreRefusal("buyCommodity", row, 0, cleared) : bidMore;
    const sellRefusal = row.offer > 0 ? undefined : row.bid > 0 ? moreRefusal("sellCommodity", row, 0, cleared) : offerMore;
    const affordable = row.price > 0 ? Math.max(0, Math.floor(power / row.price)) : bidHolds.free;
    const bidMax = bidMore && row.bid > 0 ? row.bid : row.bid + Math.min(bidHolds.free, Math.max(1, affordable));
    const offerRoom = Math.min(row.available, holdsSpentByDeals(state) ? capacity.holds - row.offer : capacity.free + row.bid);
    const offerMax = row.offer > 0 && offerMore ? row.offer : row.offer + offerRoom;
    const offerStart = openBuyers.length > 0 && wanted > 0 ? Math.min(offerMax, wanted) : offerMax;
    const onlyPowers = openBuyers.length > 0
      ? []
      : buyersOf(state, nation.id, row.commodity).filter((id) => !row.buyers.some((b) => b.minorId === id) && tradeBarrier(state, nation.id, id) === undefined);
    // FR-494: no minor sells it, so a bid goes to the other Great Powers we may trade with (FR-492), refunded if unfilled
    const rivalSellers =
      row.sellers.length > 0 ? [] : bidSellersOf(state, nation.id, row.commodity).filter((id) => tradeBarrier(state, nation.id, id) === undefined);
    const bidNote =
      refusal(bidMore) ?? info(nobodySells ? `${nobodySells}; money back if no one sells` : rivalSellers.length > 0 ? rivalSellerText(rivalSellers.map(nameOf), row.buyers.length > 0) : rivalFavourites(row.sellers));
    const rivalLastTurn = rivalLastTurnText(state, nation.id, row.commodity, nameOf);
    const offerNote =
      refusal(offerMore) ?? info(nobodyBuys ? `${nobodyBuys}; unsold units come back` : onlyPowers.length > 0 ? `Only ${namesText(onlyPowers.map(nameOf))} may buy this` : rivalFavourites(row.buyers));
    // The same in short for the row of an order (the Details name the powers)
    const orderNote = row.bid > 0
      ? nobodySells ? `${nobodySells}; money back if no one sells` : rivalSellers.length > 0 ? "No minor nation sells this; money back if no one does" : undefined
      : row.offer > 0 ? (nobodyBuys ? `${nobodyBuys}; unsold units come back` : overDemand) : undefined;
    const dealPrices = dealPriceLines(row, nameOf);
    return {
      commodity: row.commodity,
      name: commodityName(row.commodity),
      sourceNote: sources.get(row.commodity),
      price: row.price,
      ...(dealPrices.length > 0 ? { dealPrices } : {}),
      available: row.available,
      bid: row.bid,
      offer: row.offer,
      ...(bidMore ? { bidMoreRefusal: bidMore } : {}),
      ...(!bidMore && { purchaseWarning: warningFor(row.commodity, row.price) }),
      ...(offerMore ? { offerMoreRefusal: offerMore } : {}),
      ...(buyRefusal ? { buyRefusal } : {}),
      ...(sellRefusal ? { sellRefusal } : {}),
      bidMax,
      offerMax,
      offerStart,
      ...(orderNote ? { orderNote } : {}),
      partnersText: partnersText(row.sellers.map(partner), row.buyers.map(partner)),
      ...(bidNote ? { bidNote } : {}),
      ...(offerNote ? { offerNote } : {}),
      sellers: row.sellers.map(partner),
      buyers: row.buyers.map(partner),
      ...(row.sellers.length === 0 && row.buyers.length === 0 ? { noMinorText: "No minor trades this" } : {}),
      ...(rivalLastTurn ? { rivalLastTurn } : {}),
    };
  });
  // Each minor that trades this turn, with its favourite as the rows give it (this turn's diplomacy forecast, FR-246)
  const favouriteOf = new Map<string, string>();
  for (const p of board.flatMap((r) => [...r.sellers, ...r.buyers])) if (p.favouriteId && !favouriteOf.has(p.minorId)) favouriteOf.set(p.minorId, p.favouriteId);
  const favourites = [...favouriteOf].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([minorId, favouriteId]) => ({ minorId, favouriteId }));
  const firstSaleText = firstSaleLine(state, nation.id, board, rows);
  const minorMarketsText = minorMarketsLine(state, nameOf);
  const committed = rows.reduce((sum, r) => sum + r.bid * r.price, 0);
  const bids = { used: rows.filter((r) => r.bid > 0).length, max: MAX_BUY_BIDS };
  const shownRows = rowsOfTheEra(state, nation, rows);
  return {
    rows: shownRows,
    treasury: nation.treasury,
    buyingPower: power,
    ...(hasOpenCredit(nation) && { creditLimit: nation.creditAccount.limit }),
    committed,
    cash: nation.treasury + committed,
    sales: rows.reduce((sum, r) => sum + r.offer * r.price, 0),
    capacity,
    bidHoldsFree: bidHolds.free,
    ...holdsLine(state, capacity, bidHolds.bid, fleet.join(", ") || "no ships", shownRows.some((r) => r.commodity === MaterialType.Fuel)),
    bids,
    favouritesText: favourites.length > 0 ? `${favouritesSentence(favourites, nameOf)}.` : "",
    ...(firstSaleText ? { firstSaleText } : {}),
    ...(minorMarketsText ? { minorMarketsText } : {}),
  };
}

/** FR-1259: the two rows the original's Board adds in the oil era. */
const OIL_ERA_ROWS: readonly TradeCommodity[] = [MaterialType.Fuel, ResourceType.Oil];

/**
 * FR-1259 (J20, OC-26; rules 06 section 7.1, gaps B5 and H6): the original's Board has 15 rows to 1855 and 17 by 1875, an
 * extra row between Steel and Cotton (Fuel, a [?] reading) and Oil last; the oil era here is the turn Oil Drilling comes
 * (`technologyTurn`, 1856; inferred from those boards and the oil tab of Fall 1860). Before it Fuel and Oil show only
 * when we hold, bid for or offer them or a minor trades them, so no stock or order hides. Display only: the trade phase
 * still settles in BOARD_ORDER (Fuel after Horses), which decides who gets scarce holds.
 */
function rowsOfTheEra(state: GameState, nation: Nation, rows: BoardRowView[]): BoardRowView[] {
  const oilEra = state.turn >= technologyTurn(state, "oilDrilling");
  const shown = rows.filter((r) => oilEra || !OIL_ERA_ROWS.includes(r.commodity) || r.bid > 0 || r.offer > 0
    || ((nation.warehouse as Record<string, number>)[r.commodity] ?? 0) > 0 || r.sellers.length > 0 || r.buyers.length > 0);
  const fuel = shown.find((r) => r.commodity === MaterialType.Fuel);
  if (!fuel) return shown;
  const rest = shown.filter((r) => r !== fuel);
  const at = rest.findIndex((r) => r.commodity === MaterialType.Steel);
  return [...rest.slice(0, at + 1), fuel, ...rest.slice(at + 1)];
}

/** FR-1230: the holds title of the rules before J4 (FR-063, two islands). */
export const HOLDS_SHARED_TITLE = "Every unit traded takes one hold this turn";
/** FR-1230 (rules "j4", rules 06 sections 2 and 3): how the holds are spent. */
export const HOLDS_SPENT_TITLE =
  "Your purchases together take at most the holds; each row's sale may use all of them. At End Turn the deals that happen spend the holds row by row in the Board's order, top row first; a deal that finds no hold left fails and its goods or money come back.";
/** FR-1259: with a Fuel row shown it sits after Steel, but its deals settle after Horses, so the order of the holds differs there. */
export const HOLDS_SPENT_FUEL_NOTE = " (Fuel settles after Horses, not where its row stands.)";

/** FR-1673, FR-1230: the holds figure, its name and its tooltip, by the rule the nation trades under. */
function holdsLine(state: GameState, capacity: TradeCapacity, bid: number, fleet: string, fuelRow: boolean): Pick<BoardView, "holdsLabel" | "holdsText" | "holdsTitle"> {
  const ships = `Our merchant ships: ${fleet}. `;
  if (!holdsSpentByDeals(state)) return { holdsLabel: "Holds used", holdsText: `${capacity.used} of ${capacity.holds}`, holdsTitle: `${ships}${HOLDS_SHARED_TITLE}` };
  return { holdsLabel: "Holds for buying", holdsText: `${bid} of ${capacity.holds}`, holdsTitle: `${ships}${HOLDS_SPENT_TITLE}${fuelRow ? HOLDS_SPENT_FUEL_NOTE : ""}` };
}

/** FR-1010: the minors' market sizes against 1815, in id order; undefined without living minors, without minors or outside the "partners" market. */
function minorMarketsLine(state: GameState, nameOf: (countryId: string) => string): string | undefined {
  if (!livesMinors(state) || marketModeOf(state) !== "partners" || state.minorNations.length === 0) return undefined;
  const minors = [...state.minorNations].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const sizes = minors.map((m) => `${nameOf(m.id)} ${marketPercentOf(m)}%`);
  return `Minor markets against 1815 (they grow with time, trade and developed land): ${namesText(sizes)}.`;
}

/** FR-735: a board price's move since the turn before, for the Board's rise and fall mark. */
export interface PriceMove {
  direction: "up" | "down";
  /** "Up $5 from $100 last turn": the mark's tooltip and accessible name. */
  text: string;
}

/**
 * FR-735 (A3, Imp1's Board of Trade marks a price that moved): up or down against last turn's board price; undefined when
 * the price held or there is no last turn to compare (a new game's first turn, a save from before the marks).
 */
export function priceMoveOf(price: number, previous: number | undefined): PriceMove | undefined {
  if (previous === undefined || previous === price) return undefined;
  const direction = price > previous ? "up" : "down";
  return { direction, text: `${direction === "up" ? "Up" : "Down"} ${money(Math.abs(price - previous))} from ${money(previous)} last turn` };
}
