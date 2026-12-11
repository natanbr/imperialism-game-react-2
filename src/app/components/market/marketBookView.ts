// What the Market book shows (FR-1184; Imp1 Trade Book, rules 11 section 1.2), from the round's pages (FR-1181). No
// React, no store: the book renders this view.
import type { CountryId, NationId } from "@/types/Common";
import type { TradeCommodity } from "@/types/Market";
import type { MarketRoundPage } from "@/engine/market/marketRound";
import { commodityName } from "../gameText";

export interface MarketBookLine {
  countryId: CountryId;
  /** "Arvelia: 4 units", "Testland (us): 1 unit". */
  text: string;
  ours: boolean;
  /** A seller's preferred bidders, in its order (a minor's), with their names. */
  prefers: { id: NationId; name: string }[];
}

export interface MarketBookPage {
  commodity: TradeCommodity;
  name: string;
  offers: MarketBookLine[];
  bids: MarketBookLine[];
}

const units = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;

/** FR-1184: the book's pages, one per commodity of the round, in its (Board) order; our lines say "(us)". */
export function marketBookView(pages: readonly MarketRoundPage[], nationId: NationId, nameOf: (id: CountryId) => string): MarketBookPage[] {
  const who = (id: CountryId) => (id === nationId ? `${nameOf(id)} (us)` : nameOf(id));
  return pages.map((page) => ({
    commodity: page.commodity,
    name: commodityName(page.commodity),
    offers: page.offers.map((offer) => ({
      countryId: offer.countryId,
      text: `${who(offer.countryId)}: ${units(offer.units)}${offer.standing ? " left from last turn" : ""}`,
      ours: offer.countryId === nationId,
      prefers: (offer.prefers ?? []).map((id) => ({ id, name: nameOf(id) })),
    })),
    bids: page.bids.map((bid) => ({
      countryId: bid.countryId,
      text: `${who(bid.countryId)}: ${units(bid.units)}`,
      ours: bid.countryId === nationId,
      prefers: [],
    })),
  }));
}
