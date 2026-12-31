// FR-1693 (rules 06 section 1, "Orders persist" [M p68]): what the player last set to buy or sell of each good stands until
// changed. The engine still settles one turn's orders: the store orders them again as each turn opens, through `submitOrder`,
// so they are logged, saved and replayed as the player's own, and the computer players never see them early.
import { marketModeOf } from "@/engine/market/partners";
import { tryApplyOrder, type Order } from "@/engine";
import { isTradeCommodity, tradeOrdersOf } from "@/engine/market/market";
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import { isRecord } from "../isRecord";

export interface StandingTrade {
  side: "buy" | "sell";
  commodity: TradeCommodity;
  /** What the player asked for; a turn may place less of it. */
  amount: number;
}

/** The standing trades after one order of the player: its good's one trade is set, or gone at 0 (a good is bought or sold, FR-062). */
export function afterOrder(standing: readonly StandingTrade[], order: Order): readonly StandingTrade[] {
  if (order.kind !== "buyCommodity" && order.kind !== "sellCommodity") return standing;
  const { commodity, amount } = order;
  const side = order.kind === "buyCommodity" ? "buy" : "sell";
  if (amount <= 0) return standing.filter((t) => t.commodity !== commodity || t.side !== side);
  const next: StandingTrade = { side, commodity, amount };
  return standing.some((t) => t.commodity === commodity) ? standing.map((t) => (t.commodity === commodity ? next : t)) : [...standing, next];
}

/**
 * The orders that place the standing trades on a turn just opened, in the order first given: of each, as much as the stock,
 * the holds and the money allow. A purchase never borrows: only the player's own press goes into debt (FR-1583).
 */
export function standingOrders(state: GameState, nationId: NationId, standing: readonly StandingTrade[]): Order[] {
  if (marketModeOf(state) !== "partners") return [];
  const orders: Order[] = [];
  let view = state;
  for (const { side, commodity, amount: wanted } of standing) {
    for (let amount = wanted; amount > 0; amount--) {
      const order: Order = { kind: side === "buy" ? "buyCommodity" : "sellCommodity", nationId, commodity, amount };
      const { state: next, result } = tryApplyOrder(view, order);
      if (!result.ok || (side === "buy" && (next.nations.find((n) => n.id === nationId)?.treasury ?? 0) < 0)) continue;
      orders.push(order);
      view = next;
      break;
    }
  }
  return orders;
}

/** A save's standing trades; a save from before them, or a malformed list, starts with this turn's orders. */
export function readStandingTrades(value: unknown, game: GameState, nationId: NationId): StandingTrade[] {
  const isTrade = (t: unknown): t is StandingTrade =>
    isRecord(t) && (t.side === "buy" || t.side === "sell") && typeof t.commodity === "string" && isTradeCommodity(t.commodity) && Number.isInteger(t.amount) && (t.amount as number) > 0;
  if (Array.isArray(value) && value.every(isTrade)) return value;
  const now = tradeOrdersOf(game, nationId);
  return (["buy", "sell"] as const).flatMap((side) =>
    Object.entries(now[side]).map(([commodity, amount]) => ({ side, commodity, amount })).filter(isTrade));
}
