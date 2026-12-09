// D7 (roadmap "Living minor markets", decision Q-02, card Q128): the numbers of a Minor Nation's market that grows and
// answers the price, in a game begun with living minors (`GameState.livingMinors`). Source: rules 06 section 4 (demand
// above supply raises a price, supply above demand lowers it; Minor Nations offer more when last turn's price was high,
// which later pushes it down), rules 07 section 3 (offers follow their land), gaps A1, A2 and C5 (no formula is known).
// Every number here is inferred (gaps.md C6); FR-1006 to FR-1009.

/**
 * FR-1006: the growth points a Minor Nation gains in each trade phase: `perTurn` for the turn, `perTradedUnit` for each
 * unit it sold to or bought from a Great Power in it, `perDevelopedUnit` for each unit a turn of the land Great Powers
 * developed there (FR-635's `yieldOf` at the held level). Its market is `1 + min(growth, full) / full` times its 1815
 * size: at most twice as large, reached at `full` points.
 */
export const MINOR_GROWTH = {
  perTurn: 1,
  perTradedUnit: 1,
  perDevelopedUnit: 1,
  full: 200,
} as const;

/**
 * FR-1007, FR-1008: how a Minor Nation's offers and demand answer the board price P against the start price P0: it offers
 * P / P0 times as much (`supply`) and wants P0 / P times as much (`demand`), each kept between its `low` and `high`.
 */
export const MINOR_PRICE_RESPONSE = {
  supply: { low: 0.5, high: 1.5 },
  demand: { low: 0.5, high: 1.5 },
} as const;
