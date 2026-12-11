// The Scouting Report's estimate (FR-900, FR-901; roadmap C2, the owner's Q-04 answer of 2026-12-04 "Estimates, for real
// game, keep for debug mode", so exact on the Demo level, FR-1120; rules 08 section 8 and 11 section 5.3: "2 Regular
// Infantry, 2 Heavy Artillery, 1 Demolitionist, 3 units of unknown type").
// Every number here is INFERRED (gaps.md D9): the original prints an estimate but no source gives its odds.

/** Percent chance that our scouts make out one foreign regiment's type; the parts that apply are summed, capped at 100. */
export const SCOUTING_ACCURACY = {
  /** Our garrison or army in a bordering province, with nothing else to help it. */
  base: 40,
  /** A consulate of ours in the owner country (no embassy). */
  consulate: 20,
  /** An embassy of ours in the owner country (it holds the consulate too; not added to it). */
  embassy: 30,
  /** A squadron of ours lying off the province (FR-650's fleet scout), with or without a land scout. */
  squadron: 30,
} as const;

/** At or above this percent the estimate is "good" (unknown range one wide); below it "rough" (two wide); 100 is exact. */
export const GOOD_SCOUTING_PERCENT = 60;

/** How many more units than its low end the "unknown type" range spans, by the estimate's grade. */
export const UNKNOWN_RANGE_WIDTH = { rough: 2, good: 1, exact: 0 } as const;
