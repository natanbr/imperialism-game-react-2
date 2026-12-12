// FR-1246 (J18): the Trade Book's "Buy from" steppers: per minor seller of a commodity we bid for, the units of the bid we
// picked from it, why one more would be refused, and the line under the sellers. No React, no store.
import { minorOffers, picksOf, tradeOrdersOf, validateOrder } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import type { NationId } from "@/types/Common";
import { refusalText } from "../gameText";

export interface BuyFromSeller {
  minorId: string;
  /** Units of the bid picked from this seller. */
  picked: number;
  /** Why one more unit from it would be refused: "Sundmark offers 1", "All 2 units are chosen", "No trade with Pellis: no consulate". */
  moreRefusal?: string;
}

export interface BuyFromView {
  sellers: BuyFromSeller[];
  /** "Chosen: 1 of 2 units; the rest from the sellers in their order.", or "No seller chosen: ..." */
  line: string;
}

export function buyFromView(
  state: GameState,
  nationId: NationId,
  commodity: TradeCommodity,
  sellers: readonly { minorId: string; name: string; barrier?: string }[]
): BuyFromView {
  const orders = tradeOrdersOf(state, nationId);
  const picks = picksOf(orders, commodity);
  const bid = orders.buy[commodity] ?? 0;
  const chosen = Object.values(picks).reduce((sum, n) => sum + n, 0);
  const view = sellers.map(({ minorId, name, barrier }): BuyFromSeller => {
    const picked = picks[minorId] ?? 0;
    const order = { kind: "buyFrom", nationId, commodity, sellerId: minorId, amount: picked + 1 } as const;
    const result = validateOrder(state, order);
    if (result.ok) return { minorId, picked };
    const moreRefusal =
      result.reason === "sellers-barred" ? `No trade with ${name}${barrier ? `: ${barrier}` : ""}`
        : result.reason === "limit-reached" && chosen >= bid ? `All ${bid} ${bid === 1 ? "unit is" : "units are"} chosen`
          : result.reason === "limit-reached" ? `${name} offers ${minorOffers(state, minorId)[commodity] ?? 0}`
            : refusalText({ order, ...result });
    return { minorId, picked, moreRefusal };
  });
  const line =
    chosen === 0 ? "No seller chosen: the sellers serve the bid in their order."
      : chosen >= bid ? `Chosen: ${chosen} of ${bid} ${bid === 1 ? "unit" : "units"}.`
        : `Chosen: ${chosen} of ${bid} units; the rest from the sellers in their order.`;
  return { sellers: view, line };
}
