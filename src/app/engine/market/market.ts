// The world market (FR-060 to FR-065): the lookups the trade orders, the trade phase and the UI
// share, and the price step. One market per game; every nation trades on it.
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { ResourceType } from "@/types/Resource";
import { cargoHolds } from "@/definisions/ships";
import type { MarketMode, TradeAmounts, TradeCommodity, TradeOrders, WorldMarket } from "@/types/Market";
import {
  PRICE_CEILING,
  PRICE_DRIFT,
  PRICE_FLOOR,
  PRICE_PUSH_CAP,
  PRICE_PUSH_PER_UNIT,
  START_PRICES,
  TRADE_COMMODITIES,
} from "@/definisions/marketPrices";
import type { Rng } from "../rng";
import { nationById } from "../orders/queries";

/** A tradeable commodity, checked against own keys only (FR-026: names come from untrusted orders). */
export const isTradeCommodity = (key: unknown): key is TradeCommodity =>
  typeof key === "string" && Object.hasOwn(START_PRICES, key);

/** FR-525: the world market has no oil supplier until oil production is introduced. */
export const worldMarketSupplies = (nation: Nation, commodity: TradeCommodity): boolean =>
  commodity !== ResourceType.Oil || nation.legacyOilSupply === true;

/**
 * The market of a new game: start prices, no orders, nothing on its way. A new object each call. A "world"
 * market has no `mode` key, the v1 shape (FR-242).
 */
export const startMarket = (mode: MarketMode = "world"): WorldMarket => ({
  ...(mode === "partners" ? { mode } : {}),
  prices: { ...START_PRICES },
  orders: {},
  deliveries: {},
});

/** The game's market; a hand-built state without one trades on the start market. */
export const marketOf = (state: GameState): WorldMarket => state.market ?? startMarket();

/** This turn's world price of the commodity. */
export const priceOf = (market: WorldMarket, commodity: TradeCommodity): number =>
  market.prices[commodity] ?? START_PRICES[commodity];

/** The nation's offers and bids this turn; none when it has not traded. */
export function tradeOrdersOf(state: GameState, nationId: string): TradeOrders {
  const { orders } = marketOf(state);
  return Object.hasOwn(orders, nationId) ? orders[nationId] : { sell: {}, buy: {} };
}

export const unitsOf = (amounts: TradeAmounts): number =>
  Object.values(amounts).reduce<number>((sum, n) => sum + (n ?? 0), 0);

/** Keep each phase's actual consumption and the capacity available when it settled, before new ships join. */
export function recordHolds(nation: Nation, used: number): Nation {
  const marine = nation.merchantMarine;
  const tradeHistory = [...(marine.tradeHistory ?? []).slice(-3), { holds: cargoHolds(marine), used }];
  return { ...nation, merchantMarine: { ...marine, tradeHistory } };
}

export interface TradeCapacity {
  /**
   * Cargo holds: units the nation may trade this turn, sales and purchases together (FR-063). Under rules "j4" (FR-1228) this
   * is only the computer's planning budget (FR-1232) and the two-islands check; the Board's bid room is `bidHoldsOf` (holds.ts).
   */
  holds: number;
  /** Units offered or bid for this turn. */
  used: number;
  free: number;
}

export function tradeCapacityOf(state: GameState, nationId: string): TradeCapacity {
  const holds = cargoHolds(nationById(state, nationId)?.merchantMarine);
  const { sell, buy } = tradeOrdersOf(state, nationId);
  const used = unitsOf(sell) + unitsOf(buy);
  return { holds, used, free: Math.max(0, holds - used) };
}

const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

/**
 * The prices after a turn's deals (FR-065): for each commodity in TRADE_COMMODITIES order, one
 * draw from the turn RNG gives a drift of at most PRICE_DRIFT either way; the net units bought by
 * all nations push the price by PRICE_PUSH_PER_UNIT each, at most PRICE_PUSH_CAP; the result is
 * rounded to whole dollars and kept between PRICE_FLOOR and PRICE_CEILING times the start price.
 * Every commodity draws every turn, so the same seed gives the same prices whoever traded.
 * FR-1009 (D7): `pressure` (the minors' market in a game begun with living minors, `minorMarketPressure`) adds its units,
 * not rounded, to the net units before the push; absent, as in every game begun before D7, it adds none.
 * FR-1126: `floor` replaces PRICE_FLOOR (the "partners" market under rules "j8" passes PRICE_FLOOR_J8).
 */
export function nextPrices(
  prices: Readonly<Partial<Record<TradeCommodity, number>>>,
  sold: TradeAmounts,
  bought: TradeAmounts,
  rng: Rng,
  pressure: TradeAmounts = {},
  floor: number = PRICE_FLOOR
): Record<TradeCommodity, number> {
  const next = {} as Record<TradeCommodity, number>;
  for (const commodity of TRADE_COMMODITIES) {
    const drift = (rng.next() * 2 - 1) * PRICE_DRIFT;
    const net = (bought[commodity] ?? 0) - (sold[commodity] ?? 0) + (pressure[commodity] ?? 0);
    const push = clamp(net * PRICE_PUSH_PER_UNIT, -PRICE_PUSH_CAP, PRICE_PUSH_CAP);
    const start = START_PRICES[commodity];
    const price = prices[commodity] ?? start;
    next[commodity] = clamp(Math.round(price * (1 + drift + push)), Math.ceil(start * floor), Math.floor(start * PRICE_CEILING));
  }
  return next;
}
