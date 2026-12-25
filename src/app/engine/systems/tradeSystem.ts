// Phase 2 of the turn, trade (rules 01 section 1, rules 06). In "world" mode (FR-064, FR-065) every nation's
// deals run at this turn's world price, then the price moves with all nations' volume. The cash of a sale
// comes now; a bid was paid when ordered and its units go on their way to the warehouse, where
// tradeDeliverySystem puts them after transport (usable next turn). In "partners" mode (FR-242 to FR-244)
// every deal has a counterparty (market/settlePartners.ts) and the price moves with the Great Powers' deals. In both, the
// holders of Minor Nation land then receive their overseas profit (FR-636, overseas/profit.ts).
import type { GameState } from "@/types/GameState";
import type { MinorNationId, NationId } from "@/types/Common";
import type { TradeAmounts, TradeOrders } from "@/types/Market";
import { DEALS_AT_CLEARING_PRICE, PRICE_FLOOR, PRICE_FLOOR_J8, TRADE_COMMODITIES } from "@/definisions/marketPrices";
import { marketOf, nextPrices, priceOf, recordHolds, unitsOf } from "../market/market";
import { marketModeOf, minorMarketPressure } from "../market/partners";
import { livesMinors, withMinorGrowth } from "../market/minorMarkets";
import { isMinorNation } from "../world/countries";
import { settlePartnerTrade, type Interception, type Interceptor } from "../market/settlePartners";
import { holdsSpentByDeals } from "../market/holds";
import { exposureOf } from "../navy/interception";
import { CAPTURE_CHANCE, LOOT_SHARE } from "../navy/ports";
import { settlementRevision, settlesUnder } from "@/types/GameState";
import { hasOpenCredit } from "../credit/account";
import { nextCreditAccount } from "../credit/settlement";
import { overseasProfits } from "../overseas/profit";
import type { TurnContext, TurnSystem } from "../turn/context";

/** The deals of either market, then the overseas profits (FR-636), valued on the board the deals started from. */
export const tradeSystem: TurnSystem = (state, ctx) => payOverseasProfits(state, settleTrade(state, ctx), ctx);

const settleTrade: TurnSystem = (state, ctx) => {
  const trade = marketModeOf(state) === "partners" ? partnersTrade : worldTrade;
  if (!state.nations.some(hasOpenCredit)) return trade(state, ctx);

  // Both markets report the actual sale price here, including subsidies. Refunds share the treasury but do not qualify.
  const receipts = new Map<NationId, number>();
  const traded = trade(state, { ...ctx, emit(event, finalize) {
    if (event.type === "goods-sold") receipts.set(event.nationId, (receipts.get(event.nationId) ?? 0) + event.income);
    ctx.emit(event, finalize);
  } });
  const nations = traded.nations.map(nation => hasOpenCredit(nation)
    ? { ...nation, creditAccount: nextCreditAccount(nation.creditAccount, receipts.get(nation.id) ?? 0) }
    : nation);
  return { ...traded, nations };
};

/**
 * FR-636: after the deals, each holder receives its overseas profit from `board` (the phase's input: last turn's prices,
 * the relations the diplomacy phase settled), with an `overseas-profit` event for it alone. Not a sale: no relation
 * points (FR-191), no credit receipt, no hold. Returns `traded` itself when nobody earns any.
 */
function payOverseasProfits(board: GameState, traded: GameState, ctx: TurnContext): GameState {
  const profits = overseasProfits(board);
  if (profits.length === 0) return traded;
  const earned = new Map<NationId, number>();
  for (const profit of profits) {
    ctx.emit({ type: "overseas-profit", ...profit });
    earned.set(profit.nationId, (earned.get(profit.nationId) ?? 0) + profit.amount);
  }
  return { ...traded, nations: traded.nations.map((n) => (earned.has(n.id) ? { ...n, treasury: (n.treasury ?? 0) + earned.get(n.id)! } : n)) };
}

/**
 * FR-243: the deals, then the FR-065 price step (one drift draw from the shared stream per commodity in
 * TRADE_COMMODITIES order) on the units the Great Powers bought minus the units they sold, as in "world": a deal
 * between two Great Powers nets out, and the minors' fixed offers and demand alone move no price. FR-491: the orders
 * the deals start from are kept in `lastOrders` (the settlement clears `orders`); FR-541: last turn's record moves to
 * `ordersTwoTurnsAgo`. FR-747, FR-748 (M18t): the unsold offers are recorded in `unsoldOffers` and are buyable next turn.
 * FR-1006, FR-1009 (D7): in a game begun with living minors the price step adds the minors' market pressure of the board
 * the deals started from (`minorMarketPressure`), and each minor then grows by the turn, the units it dealt with the Great
 * Powers in this phase and the developed land there (`withMinorGrowth`), which its offers and demand read next turn.
 * FR-1126 (rules "j8", OC-11): on a province map a price may fall to PRICE_FLOOR_J8, 10% of its start (was PRICE_FLOOR).
 * FR-1229 (rules "j4", OC-05): the deals spend the holds in the Board's order, and a sale they cut short reports "no-hold".
 * FR-1243 (rules "j18", J18): a buyer's picked sellers fill its picks first.
 * FR-1263, FR-1264 (rules "j21", OC-46): a minor trades with a Great Power without its consulate; only a trade where the
 * Great Power holds one raises relations.
 * FR-1125, FR-1273 (rules "j25", OC-11, while `DEALS_AT_CLEARING_PRICE`): the price step runs first, on the units the Great
 * Powers offered (supply) and bid for (demand) this turn, with the same pressure, floor and draws, and every deal settles at
 * the prices it gives (`dealPrices`), which are next turn's board; a bid's reserve stays at the board price.
 */
function partnersTrade(state: GameState, ctx: TurnContext): GameState {
  const lastOrders = publicOrders(state);
  const ordersTwoTurnsAgo = marketOf(state).lastOrders ?? {};
  // FR-747, FR-748 (M18t): last turn's unsold offers stay buyable this turn, and this turn's are recorded for the next
  const m18t = settlementRevision(state) !== "m18d" && settlesUnder(ctx.rulesRevision, "m18t");
  const standing = m18t ? marketOf(state).unsoldOffers : undefined;
  const living = livesMinors(state);
  const pressure = living ? minorMarketPressure(state) : undefined;
  // FR-1006: the units each minor sold to or bought from a Great Power, from the phase's deals
  const traded = new Map<MinorNationId, number>();
  const emit: TurnContext["emit"] = living
    ? (event, finalize) => {
      if ((event.type === "goods-sold" || event.type === "goods-bought") && event.counterpartyId && isMinorNation(state, event.counterpartyId)) {
        traded.set(event.counterpartyId, (traded.get(event.counterpartyId) ?? 0) + event.amount);
      }
      ctx.emit(event, finalize);
    }
    : ctx.emit;
  // FR-1229 (rules "j4"): a sale the holds cut short says so
  const revision = ctx.rulesRevision ?? settlementRevision(state);
  const holdShortfall = holdsSpentByDeals(state, revision);
  // FR-1243, FR-1244 (rules "j18"): the sellers a buyer picked (`buyFrom`) are served first, a short one said
  const honourPicks = settlementRevision(state) !== "m18d" && settlesUnder(ctx.rulesRevision, "j18");
  // FR-1263, FR-1264 (rules "j21"): minors trade without our consulate; only a consulate's trade raises relations
  const floor = settlementRevision(state) !== "m18d" && settlesUnder(ctx.rulesRevision, "j8") ? PRICE_FLOOR_J8 : PRICE_FLOOR;
  // FR-1125 (rules "j25"): this turn's clearing prices, from the units ordered, before any deal
  const dealPrices = DEALS_AT_CLEARING_PRICE && settlementRevision(state) !== "m18d" && settlesUnder(ctx.rulesRevision, "j25")
    ? nextPrices(marketOf(state).prices, orderedUnits(lastOrders, "sell"), orderedUnits(lastOrders, "buy"), ctx.rng, pressure, floor)
    : undefined;
  const { state: settled, sold, bought, unsold } = settlePartnerTrade(state, ctx.turn, emit, interceptor(state, ctx), standing, { holdShortfall, honourPicks, revision, dealPrices, asking: ctx.asking });
  const market = { ...marketOf(settled) };
  delete market.unsoldOffers;
  delete market.offerAnswers;
  const unsoldOffers = m18t && Object.keys(unsold).length > 0 ? { unsoldOffers: unsold } : {};
  const grown = living ? withMinorGrowth(settled, traded) : settled;
  const prices = dealPrices ?? nextPrices(market.prices, sold, bought, ctx.rng, pressure, floor);
  return { ...grown, market: { ...market, prices, lastOrders, ordersTwoTurnsAgo, ...unsoldOffers } };
}

/**
 * FR-667 to FR-671: on a province map settled under M18r, a deal carried by a Great Power whose home approach an enemy
 * squadron closes is caught with FR-668's chance, one draw of the "interception" stream per carrier, counterparty and
 * commodity, in settlement order. The blockades are the fleet positions the phase starts from. Undefined otherwise.
 */
function interceptor(state: GameState, ctx: TurnContext): Interceptor | undefined {
  if (settlementRevision(state) === "m18d" || !settlesUnder(ctx.rulesRevision, "m18r") || !state.fleets.some((f) => f.approach)) return undefined;
  // FR-823, FR-825, FR-826 (rules "ports"): trade reroutes to an open port; a Blockade loots and captures
  const ports = settlesUnder(ctx.rulesRevision, "ports");
  const exposures = new Map(state.nations.map((n) => [n.id, exposureOf(state, n.id, { reroute: ports })]));
  if (![...exposures.values()].some(Boolean)) return undefined;
  const decided = new Map<string, Interception | undefined>();
  return (carrierId, counterpartyId, commodity) => {
    const exposure = exposures.get(carrierId);
    if (!exposure) return undefined;
    const key = `${carrierId}|${counterpartyId}|${commodity}`;
    if (!decided.has(key)) {
      const hit = ctx.rngFor("interception").next() < exposure.chance;
      // FR-826: the capture is drawn from its own stream, after the catch, so no interception draw moves
      const prize = hit && ports && !exposure.mission
        ? { lootShare: LOOT_SHARE, capture: ctx.rngFor("prize").next() < CAPTURE_CHANCE }
        : {};
      decided.set(key, hit ? { ...exposure, ...prize } : undefined);
    }
    return decided.get(key);
  };
}

/** FR-1125: the units of one side of this turn's orders, all Great Powers together, per commodity. */
function orderedUnits(orders: Record<NationId, TradeOrders>, side: "sell" | "buy"): TradeAmounts {
  const units: TradeAmounts = {};
  for (const order of Object.values(orders)) {
    for (const [commodity, n] of Object.entries(order[side]) as [keyof TradeAmounts, number][]) units[commodity] = (units[commodity] ?? 0) + n;
  }
  return units;
}

/** FR-491: each Great Power's bids and offers of this turn, positive amounts only; a nation with none has no entry. */
function publicOrders(state: GameState): Record<NationId, TradeOrders> {
  const orders = marketOf(state).orders;
  const positive = (amounts: TradeAmounts): TradeAmounts =>
    Object.fromEntries(Object.entries(amounts).filter(([, n]) => (n ?? 0) > 0)) as TradeAmounts;
  const entries = state.nations.flatMap((nation): [NationId, TradeOrders][] => {
    if (!Object.hasOwn(orders, nation.id)) return [];
    const sell = positive(orders[nation.id].sell ?? {});
    const buy = positive(orders[nation.id].buy ?? {});
    return Object.keys(sell).length + Object.keys(buy).length > 0 ? [[nation.id, { sell, buy }]] : [];
  });
  return Object.fromEntries(entries);
}

function worldTrade(state: GameState, ctx: TurnContext): GameState {
  const market = marketOf(state);
  const sold: TradeAmounts = {};
  const bought: TradeAmounts = {};
  const deliveries: Record<NationId, TradeAmounts> = { ...market.deliveries };

  const nations = state.nations.map((nation) => {
    if (!Object.hasOwn(market.orders, nation.id)) return state.provinces?.length ? recordHolds(nation, 0) : nation;
    const { sell, buy } = market.orders[nation.id];

    let income = 0;
    for (const commodity of TRADE_COMMODITIES) {
      const amount = sell[commodity] ?? 0;
      if (amount <= 0) continue;
      const price = priceOf(market, commodity);
      income += amount * price;
      sold[commodity] = (sold[commodity] ?? 0) + amount;
      ctx.emit({ type: "goods-sold", nationId: nation.id, commodity, amount, price, income: amount * price });
    }

    const arriving: TradeAmounts = { ...(deliveries[nation.id] ?? {}) };
    for (const commodity of TRADE_COMMODITIES) {
      const amount = buy[commodity] ?? 0;
      if (amount <= 0) continue;
      const price = priceOf(market, commodity);
      bought[commodity] = (bought[commodity] ?? 0) + amount;
      arriving[commodity] = (arriving[commodity] ?? 0) + amount;
      ctx.emit({ type: "goods-bought", nationId: nation.id, commodity, amount, price, cost: amount * price });
    }
    if (Object.keys(arriving).length > 0) deliveries[nation.id] = arriving;

    const settled = state.provinces?.length ? recordHolds(nation, unitsOf(sell) + unitsOf(buy)) : nation;
    return income > 0 ? { ...settled, treasury: (nation.treasury ?? 0) + income } : settled;
  });

  return {
    ...state,
    nations,
    market: { ...market, prices: nextPrices(market.prices, sold, bought, ctx.rng), orders: {}, deliveries },
  };
}
