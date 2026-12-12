// FR-1219 (J12, OC-42): whether the player gave orders of each kind this turn, for the City HUD's tooltips (the original's
// "Give Transport Orders (no new orders yet)"). No React, no store: CityHud reads the store's `ordersThisTurn`.
import type { Order } from "@/engine";

export interface OrdersGiven {
  transport: boolean;
  trade: boolean;
  diplomacy: boolean;
}

const TRANSPORT: ReadonlySet<Order["kind"]> = new Set(["setTransportAllocations"]);
const TRADE: ReadonlySet<Order["kind"]> = new Set(["sellCommodity", "buyCommodity", "buyFrom"]);
const DIPLOMACY: ReadonlySet<Order["kind"]> = new Set(["proposeOverture", "giveGrant", "setTradePolicy", "withdrawOverture", "answerProposal"]);

/** FR-1219: which kinds of orders `nationId` gave among `orders` (this turn's, as the store keeps them). */
export function ordersGiven(orders: readonly Order[], nationId: string): OrdersGiven {
  const own = orders.filter((o) => o.nationId === nationId);
  return {
    transport: own.some((o) => TRANSPORT.has(o.kind)),
    trade: own.some((o) => TRADE.has(o.kind)),
    diplomacy: own.some((o) => DIPLOMACY.has(o.kind)),
  };
}

/** FR-1219: the tooltip's ending. */
export const orderStatusText = (given: boolean): string => (given ? "(orders given this turn)" : "(no new orders yet)");
