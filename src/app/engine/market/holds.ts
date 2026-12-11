// FR-1228 to FR-1231 (J4, OC-05, card Q-26 "Original rule"; rules 06 sections 2 and 3): merchant holds are spent by the
// deals that happen. Each offer may use every hold on its own [M p69]; the bids (purchases) together still fit the holds
// when placed (owner, 2026-12-11: what you can buy in a turn is capped by your holds); at End Turn the deals spend the
// holds commodity by commodity in the Board's order (`settlePartnerTrade`), and a deal that finds none left fails.
// Pure reads shared by the trade-order check, the Board of Trade, the Market book and the City HUD.
import { settlementRevision, settlesUnder, type GameState, type RulesRevision } from "@/types/GameState";
import { tradeCapacityOf, tradeOrdersOf, unitsOf } from "./market";
import { marketModeOf } from "./partners";

/**
 * FR-1228, FR-1231: whether holds are spent by the deals: on a province map in the partners market from rules "j4" on (orders
 * and views ask under this build's rules; the trade phase under the turn's). A province map in the "world" market settles
 * through `worldTrade`, which spends no holds; two islands keeps FR-063: offers and bids share the holds when placed.
 */
export const holdsSpentByDeals = (state: GameState, revision: RulesRevision = settlementRevision(state)): boolean =>
  settlementRevision(state) !== "m18d" && marketModeOf(state) === "partners" && settlesUnder(revision, "j4");

/** The holds as the bids see them this turn. */
export interface BidHolds {
  holds: number;
  /** Units bid for this turn. */
  bid: number;
  /** Holds left for more bids: the holds less the bids (FR-1228); where `holdsSpentByDeals` fails, less the offers too (FR-063). */
  free: number;
}

export function bidHoldsOf(state: GameState, nationId: string): BidHolds {
  const capacity = tradeCapacityOf(state, nationId);
  const bid = unitsOf(tradeOrdersOf(state, nationId).buy);
  const free = holdsSpentByDeals(state) ? Math.max(0, capacity.holds - bid) : capacity.free;
  return { holds: capacity.holds, bid, free };
}
