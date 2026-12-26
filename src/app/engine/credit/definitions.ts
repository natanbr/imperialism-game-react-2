// M18f inferred defaults (docs/specs/m18f-credit.md). All amounts are whole dollars and rates are per turn.
export const CREDIT_FLOOR = 200;
export const CREDIT_INCOME_TURNS = 4;
export const CREDIT_INCOME_PERCENT = 10;
export const CREDIT_LOW_BAND_SHARE = 0.5;
export const CREDIT_LOW_RATE_PERCENT = 3;
export const CREDIT_HIGH_RATE_PERCENT = 6;
/**
 * FR-1580 to FR-1582 ("bank-warnings", measured in the original on Normal, 2026-12-26). The rate the bank prints; a turn's
 * interest is half of it: "13%" on $698 took $46, "14%" on $844 took $60, "12%" on $625 took $38.
 */
export const BANK_BASE_RATE = 12;
/** Inferred: the measured debt was sold off at 15. */
export const BANK_TOP_RATE = 20;
/** The second warning is the last: the turn after it the bank sells. */
export const BANK_LAST_WARNING = 2;
/** Measured once: 5 Furniture at a market price of $916 went for $1,261, 27.5% of it. */
export const BANK_AUCTION_PRICE_SHARE = 0.275;
export const FORCED_SALE_PRICE_SHARE = 0.5;
export const FORCED_SALE_MIN_PRICE = 1;
