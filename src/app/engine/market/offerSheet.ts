// The Offer Sheet of the trade phase (FR-1520 to FR-1525; rules 06 sections 2 and 7.4, 11 section 1.1): when a seller's
// units reach the bid of a nation that answers its own offers, the phase asks how many it takes. The answers are Orders
// (`answerOffer`), recorded in the market for the phase to read, so a turn with its answers settles in one pure call and
// replays without asking. Pure data and queries: the settlement (settlePartners.ts) asks and reads.
import type { CountryId, NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { OfferAnswer, TradeCommodity } from "@/types/Market";
import { transportNeeds } from "../industry/transportNeeds";
import { marketOf } from "./market";

/** What keeps a buyer from taking every unit offered: nothing, its free holds, or its money. */
export type OfferLimit = "units" | "holds" | "cash";

/** FR-1521: one seller's offer that reached the nation, with everything as it stands at that moment of the phase. */
export interface OfferSheet {
  nationId: NationId;
  commodity: TradeCommodity;
  sellerId: CountryId;
  /** The units the seller still has for sale. */
  units: number;
  /** What one unit costs us (the subsidy counted). */
  unitPrice: number;
  /** The units our bid would take: the number the sheet opens with. */
  suggested: number;
  /** The most we can take, and what sets it. */
  most: number;
  limit: OfferLimit;
  /** Our cash, the money of bids not settled yet included, and our free holds. */
  cash: number;
  holds: number;
  /** Units of the commodity bought in this phase already. */
  bought: number;
  /** Whether a first deal in the commodity with this seller would raise relations (FR-191, FR-1264). */
  raisesRelations: boolean;
  /** A minor's favourite trade partner; absent for a Great Power. */
  favouriteId?: NationId;
}

/** The nation the turn asks, and the first offer without an answer once the trade phase met one. */
export interface OfferQuestion {
  readonly nationId: NationId;
  sheet?: OfferSheet;
}

/** The nation's recorded answers of this turn, in the order given. */
export const offerAnswersOf = (state: GameState, nationId: NationId): readonly OfferAnswer[] => marketOf(state).offerAnswers?.[nationId] ?? [];

/** The Foreign Minister's word: our industry lacks the good, a deal would please the seller, or neither. */
export type OfferVerdict = "needed" | "good-will" | "not-recommended";

export interface OfferAdvice {
  verdict: OfferVerdict;
  /** Units our industry uses a turn at the current orders. */
  need: number;
  warehouse: number;
  /** Units our transport brings in a turn. */
  transport: number;
  bought: number;
}

/**
 * FR-1525: the minister's advice on a sheet, from our own figures alone. The original's exact rule is unknown; from its
 * screens (rules 06 section 7.4): a need of our industry is shown as figures, a deal that raises relations is recommended,
 * any other is not. "needed" while a turn's use is above the haul, the stock and what this phase already bought.
 */
export function offerAdvice(state: GameState, sheet: OfferSheet, shipments: Readonly<Record<string, number>>): OfferAdvice {
  const row = transportNeeds(state, sheet.nationId, shipments)[sheet.commodity] ?? { stock: 0, use: 0, haul: 0 };
  const lacking = row.use - row.haul - row.stock - sheet.bought > 0;
  return {
    verdict: lacking ? "needed" : sheet.raisesRelations ? "good-will" : "not-recommended",
    need: row.use, warehouse: row.stock, transport: row.haul, bought: sheet.bought,
  };
}
