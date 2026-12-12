// The market of one settled trade round (FR-1113, FR-1181, FR-1182; Imp1 Trade Book, rules 11 section 1.2): per
// commodity the offering countries with their units and the bidding countries, as the "partners" trade phase recorded
// them in its public `trade-round` event. Pure: the screens read it from a turn's events.
import type { CountryId, NationId } from "@/types/Common";
import type { TradeCommodity } from "@/types/Market";
import type { GameEvent } from "../turn/context";

/** One seller of the round. */
export interface RoundOffer {
  countryId: CountryId;
  units: number;
  /** A minor's: the Great Powers that bid for the commodity and may trade with it, in the minor's order of preference. */
  prefers?: NationId[];
  /** FR-748: a Great Power's offer of last turn nobody bought, still for sale (the units it still held beyond its use). */
  standing?: true;
}

/** One bidder of the round: a Great Power's bid as ordered, or a minor's demand. */
export interface RoundBid {
  countryId: CountryId;
  units: number;
}

/** One commodity's page: its sellers (minors in id order, then Great Powers) and its bidders (Great Powers, then minors). */
export interface MarketRoundPage {
  commodity: TradeCommodity;
  offers: RoundOffer[];
  bids: RoundBid[];
}

/** FR-1254 (OC-22, the original's "Remaining Merchant Marine"): a Great Power's cargo holds in the round. */
export interface RoundHolds {
  nationId: NationId;
  /** Its holds when the phase began. */
  holds: number;
  /** Those the round's deals left. */
  left: number;
}

/** FR-1182: the round's pages from a turn's events, in Board order; undefined when the turn recorded none ("world", older logs). */
export function marketRound(events: readonly GameEvent[]): MarketRoundPage[] | undefined {
  const event = events.find((e): e is Extract<GameEvent, { type: "trade-round" }> => e.type === "trade-round");
  return event?.pages;
}

/** FR-1254: each Great Power's holds in the turn's round, in id order; undefined for a log recorded before J20 or none. */
export function marketRoundHolds(events: readonly GameEvent[]): RoundHolds[] | undefined {
  const event = events.find((e): e is Extract<GameEvent, { type: "trade-round" }> => e.type === "trade-round");
  return event?.holds;
}

/**
 * FR-1182: the commodities the nation offered or bid for in the round, in its (Board) order. FR-748's standing offer of
 * last turn is not an order of this turn, so it does not count (the book opens only for a turn with an order of ours).
 */
export function marketRoundOf(pages: readonly MarketRoundPage[] | undefined, nationId: NationId): TradeCommodity[] {
  return (pages ?? [])
    .filter((page) => page.offers.some((o) => o.countryId === nationId && !o.standing) || page.bids.some((b) => b.countryId === nationId))
    .map((page) => page.commodity);
}
