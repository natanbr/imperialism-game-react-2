// Market orders (FR-061 to FR-063; in "partners" also FR-252, FR-253; on a province map FR-1228). Validation reads the state; apply returns a new one.
// An order sets this turn's amount for one commodity: goods offered leave the warehouse and bids
// are paid at once, and a lower amount gives the difference back, as for every other order.
import { settlementRevision, type GameState } from "@/types/GameState";
import type { CountryId } from "@/types/Common";
import { buyingPower, canAfford, hasOpenCredit } from "../credit/account";
import { warnsFirst } from "../credit/settlement";
import type { Nation } from "@/types/Nation";
import type { TradeCommodity, TradeOrders } from "@/types/Market";
import { MAX_BUY_BIDS } from "@/definisions/marketPrices";
import { isTradeCommodity, marketOf, priceOf, tradeCapacityOf, tradeOrdersOf, unitsOf, worldMarketSupplies } from "../market/market";
import { holdsSpentByDeals } from "../market/holds";
import { lastTradeOrdersOf, marketModeOf, minorOffers, partnerRefusal, tradeBarrier, unsoldOffersOf } from "../market/partners";
import { isGreatPower, isMinorNation } from "../world/countries";
import { offerAnswersOf } from "../market/offerSheet";
import { sellableStock } from "../market/sellable";
import type { AnswerOfferOrder, BuyCommodityOrder, BuyFromOrder, OrdinaryRejectReason, SellCommodityOrder, ValidationResult } from "./Order";

const OK: ValidationResult = { ok: true };
const reject = (reason: OrdinaryRejectReason): ValidationResult => ({ ok: false, reason });

type Side = "sell" | "buy";
type TradeOrder = SellCommodityOrder | BuyCommodityOrder;

const sideOf = (order: TradeOrder): Side => (order.kind === "sellCommodity" ? "sell" : "buy");
const stockOf = (nation: Nation, commodity: TradeCommodity): number =>
  (nation.warehouse as Record<string, number>)[commodity] ?? 0;
const bidCount = (orders: TradeOrders): number => Object.values(orders.buy).filter((n) => (n ?? 0) > 0).length;

export function validateTradeOrder(state: GameState, nation: Nation, order: TradeOrder): ValidationResult {
  const { commodity, amount } = order;
  if (!isTradeCommodity(commodity)) return reject("invalid-target");
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) return reject("invalid-amount");

  const side = sideOf(order);
  const orders = tradeOrdersOf(state, nation.id);
  const current = orders[side][commodity] ?? 0;
  if (amount <= current) return OK; // lowering an offer or a bid is always allowed
  if (side === "buy" && marketModeOf(state) === "world" && !worldMarketSupplies(nation, commodity)) return reject("no-seller");

  // Rules 06 section 2: no offer and bid on the same commodity, at most 4 bids a turn.
  const otherSide = side === "sell" ? orders.buy : orders.sell;
  if ((otherSide[commodity] ?? 0) > 0) return reject("invalid-target");
  // FR-252, FR-253: in "partners" a bid or offer nobody this nation may trade with could take is refused before
  // the nation's own limits, so the Board of Trade names the market's reason first.
  const nobody = partnerRefusal(state, nation.id, side, commodity);
  if (nobody) return reject(nobody);
  if (side === "buy" && current === 0 && bidCount(orders) >= MAX_BUY_BIDS) return reject("limit-reached");

  const added = amount - current;
  const { holds, used } = tradeCapacityOf(state, nation.id);
  if (holdsSpentByDeals(state)) {
    // FR-1228 (J4): an offer may use every hold on its own; the bids together fit the holds (the deals spend them)
    if (side === "sell" ? amount > holds : unitsOf(orders.buy) + added > holds) return reject("limit-reached");
  } else if (used + added > holds) return reject("limit-reached");

  // FR-1123 (J8): on a province map an offer may not take this turn's industry inputs (rules 06 section 2)
  if (side === "sell") return sellableStock(state, nation, commodity) >= added ? OK : reject("insufficient-resources");
  const price = priceOf(marketOf(state), commodity);
  // FR-1583: the original lets a purchase itself pass the credit limit, while any buying power is left without it; the bank
  // then warns. The bid's own reserve is counted back, so units added one by one go as far as one order for them all.
  if (added <= 0 || (warnsFirst(state) && hasOpenCredit(nation) && buyingPower(nation, nation.treasury + current * price) > 0)) return OK;
  return canAfford(nation, added * price);
}

/** FR-1241: whether `buyFrom` may be ordered: a province map in the partners market (rules "j18" on); never two islands. */
export const sellerPicksAllowed = (state: GameState): boolean => settlementRevision(state) !== "m18d" && marketModeOf(state) === "partners";

/** FR-1241: the units of the commodity's bid picked from each seller; empty without a pick. */
export const picksOf = (orders: TradeOrders, commodity: TradeCommodity): Readonly<Record<CountryId, number>> => orders.from?.[commodity] ?? {};
const pickedUnits = (picks: Readonly<Record<CountryId, number>>): number => Object.values(picks).reduce((sum, n) => sum + n, 0);

/**
 * FR-1241: who may be picked as a seller of the commodity: a minor that offers it this turn (the most its offer), or another
 * Great Power that offered it last turn (FR-491) or still has it unsold (FR-747), with no limit (its offer of this turn is private).
 */
function pickableUnits(state: GameState, nationId: string, sellerId: CountryId, commodity: TradeCommodity): number {
  if (isMinorNation(state, sellerId)) return minorOffers(state, sellerId)[commodity] ?? 0;
  const offered = (lastTradeOrdersOf(state, sellerId).sell[commodity] ?? 0) > 0 || (unsoldOffersOf(state, sellerId)[commodity] ?? 0) > 0;
  return sellerId !== nationId && offered ? Infinity : 0;
}

export function validateBuyFrom(state: GameState, nation: Nation, order: BuyFromOrder): ValidationResult {
  const { commodity, sellerId, amount } = order;
  if (!sellerPicksAllowed(state) || !isTradeCommodity(commodity)) return reject("invalid-target");
  if (typeof sellerId !== "string" || sellerId === nation.id || !(isMinorNation(state, sellerId) || isGreatPower(state, sellerId))) return reject("invalid-target");
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) return reject("invalid-amount");
  const orders = tradeOrdersOf(state, nation.id);
  const picks = picksOf(orders, commodity);
  const current = picks[sellerId] ?? 0;
  if (amount <= current) return OK; // lowering a pick is always allowed
  const offered = pickableUnits(state, nation.id, sellerId, commodity);
  if (offered <= 0) return reject("no-seller");
  if (tradeBarrier(state, nation.id, sellerId) !== undefined) return reject("sellers-barred");
  // the picks are units of the bid: together at most the bid, and never more than a minor offers
  if (pickedUnits(picks) - current + amount > (orders.buy[commodity] ?? 0) || amount > offered) return reject("limit-reached");
  return OK;
}

/** FR-1241: sets the seller's picked units of the commodity; 0 removes the pick. Nothing is paid: the bid was (FR-062). */
export function applyBuyFrom(state: GameState, order: BuyFromOrder): GameState {
  const current = tradeOrdersOf(state, order.nationId);
  const picks = { ...picksOf(current, order.commodity) };
  if (order.amount > 0) picks[order.sellerId] = order.amount;
  else delete picks[order.sellerId];
  return withOrders(state, order.nationId, withPicks(current, order.commodity, picks));
}

/** FR-1520: an answer needs a bid for the commodity this turn and another country as its seller; what it may take is settled in the phase. */
export function validateAnswerOffer(state: GameState, nation: Nation, order: AnswerOfferOrder): ValidationResult {
  const { commodity, sellerId, units } = order;
  if (marketModeOf(state) !== "partners" || !isTradeCommodity(commodity)) return reject("invalid-target");
  if (typeof sellerId !== "string" || sellerId === nation.id || !(isMinorNation(state, sellerId) || isGreatPower(state, sellerId))) return reject("invalid-target");
  if (typeof units !== "number" || !Number.isInteger(units) || units < 0) return reject("invalid-amount");
  return (tradeOrdersOf(state, nation.id).buy[commodity] ?? 0) > 0 ? OK : reject("invalid-target");
}

/** FR-1520: records the answer for the trade phase; nothing is paid now. */
export function applyAnswerOffer(state: GameState, { nationId, commodity, sellerId, units, noMore }: AnswerOfferOrder): GameState {
  const market = marketOf(state);
  const answers = [...offerAnswersOf(state, nationId), { commodity, sellerId, units, ...(noMore && { noMore }) }];
  return { ...state, market: { ...market, offerAnswers: { ...market.offerAnswers, [nationId]: answers } } };
}

/** The orders with the commodity's picks replaced; no `from` key without a pick. */
function withPicks(orders: TradeOrders, commodity: TradeCommodity, picks: Record<CountryId, number>): TradeOrders {
  const from = { ...(orders.from ?? {}) };
  if (Object.keys(picks).length > 0) from[commodity] = picks;
  else delete from[commodity];
  const next: TradeOrders = { ...orders, from };
  if (Object.keys(from).length === 0) delete next.from;
  return next;
}

/** FR-1242: the commodity's picks trimmed to the bid, the highest seller id first. */
function trimmedPicks(orders: TradeOrders, commodity: TradeCommodity): TradeOrders {
  const picks = { ...picksOf(orders, commodity) };
  let over = pickedUnits(picks) - (orders.buy[commodity] ?? 0);
  if (over <= 0) return orders;
  for (const sellerId of Object.keys(picks).sort().reverse()) {
    if (over <= 0) break;
    const cut = Math.min(over, picks[sellerId]);
    over -= cut;
    if (picks[sellerId] === cut) delete picks[sellerId];
    else picks[sellerId] -= cut;
  }
  return withPicks(orders, commodity, picks);
}

/** The nation's orders replaced; an empty entry is dropped. */
function withOrders(state: GameState, nationId: string, next: TradeOrders): GameState {
  const market = marketOf(state);
  const orders = { ...market.orders };
  if (Object.keys(next.sell).length === 0 && next.from === undefined && Object.keys(next.buy).length === 0) delete orders[nationId];
  else orders[nationId] = next;
  return { ...state, market: { ...market, orders } };
}

/** Sets the nation's amount for the commodity on one side; empty entries are dropped; a lower bid trims its picks (FR-1242). */
function withTradeOrder(state: GameState, nationId: string, side: Side, commodity: TradeCommodity, amount: number): GameState {
  const current = tradeOrdersOf(state, nationId);
  const amounts = { ...current[side] };
  if (amount > 0) amounts[commodity] = amount;
  else delete amounts[commodity];
  const next: TradeOrders = { ...current, [side]: amounts };
  return withOrders(state, nationId, side === "buy" ? trimmedPicks(next, commodity) : next);
}

function updateNation(state: GameState, nationId: string, fn: (nation: Nation) => Nation): GameState {
  return { ...state, nations: state.nations.map((n) => (n.id === nationId ? fn(n) : n)) };
}

/** Offered units leave the warehouse now; a lower offer returns the difference (FR-061). */
export function applySellCommodity(state: GameState, order: SellCommodityOrder): GameState {
  const added = order.amount - (tradeOrdersOf(state, order.nationId).sell[order.commodity] ?? 0);
  const paid = updateNation(state, order.nationId, (nation) => ({
    ...nation,
    warehouse: { ...nation.warehouse, [order.commodity]: stockOf(nation, order.commodity) - added },
  }));
  return withTradeOrder(paid, order.nationId, "sell", order.commodity, order.amount);
}

/** A bid is paid now at this turn's world price; a lower bid is refunded at the same price (FR-062). */
export function applyBuyCommodity(state: GameState, order: BuyCommodityOrder): GameState {
  const added = order.amount - (tradeOrdersOf(state, order.nationId).buy[order.commodity] ?? 0);
  const cost = added * priceOf(marketOf(state), order.commodity);
  const paid = updateNation(state, order.nationId, (nation) => ({ ...nation, treasury: nation.treasury - cost }));
  return withTradeOrder(paid, order.nationId, "buy", order.commodity, order.amount);
}

/** FR-1670: the state as if the nation had no order for the commodity, for asking what its other side would meet; changes nothing. */
export function withoutTradeOrder(state: GameState, nationId: string, commodity: TradeCommodity): GameState {
  const { sell, buy } = tradeOrdersOf(state, nationId);
  if ((sell[commodity] ?? 0) > 0) return applySellCommodity(state, { kind: "sellCommodity", nationId, commodity, amount: 0 });
  if ((buy[commodity] ?? 0) > 0) return applyBuyCommodity(state, { kind: "buyCommodity", nationId, commodity, amount: 0 });
  return state;
}
