import type { Nation } from "@/types/Nation";
import type { WorldMarket } from "@/types/Market";
import { BOARD_ORDER } from "@/definisions/partnersMarket";
import { marketOf, priceOf } from "../market/market";
import { playsRule, type GameState } from "@/types/GameState";
import type { TurnContext, TurnSystem } from "../turn/context";
import { creditDebt, hasOpenCredit } from "./account";
import {
  BANK_AUCTION_PRICE_SHARE, BANK_BASE_RATE, BANK_LAST_WARNING, BANK_TOP_RATE, CREDIT_FLOOR, CREDIT_HIGH_RATE_PERCENT, CREDIT_INCOME_PERCENT, CREDIT_INCOME_TURNS,
  CREDIT_LOW_BAND_SHARE, CREDIT_LOW_RATE_PERCENT, FORCED_SALE_MIN_PRICE, FORCED_SALE_PRICE_SHARE,
} from "./definitions";

/** FR-1580: whether the game's bank prints a rate, warns twice and then auctions. */
export const warnsFirst = (state: Pick<GameState, "originalRules">): boolean => playsRule(state, "bank-warnings");

type CreditAccount = NonNullable<Nation["creditAccount"]>;

export function postedCreditLimit(saleReceipts: readonly number[]): number {
  const gross = saleReceipts.reduce((sum, income) => sum + income, 0);
  return Math.max(CREDIT_FLOOR, Math.floor(gross * CREDIT_INCOME_PERCENT / 100));
}

export function nextCreditAccount(account: CreditAccount, saleIncome: number): CreditAccount {
  const saleReceipts = [...account.saleReceipts, saleIncome].slice(-CREDIT_INCOME_TURNS);
  return { ...account, limit: postedCreditLimit(saleReceipts), saleReceipts };
}

export function interestOn(debt: number, limit: number): { ratePercent: number; amount: number } {
  const ratePercent = debt <= limit * CREDIT_LOW_BAND_SHARE ? CREDIT_LOW_RATE_PERCENT : CREDIT_HIGH_RATE_PERCENT;
  return { ratePercent, amount: Math.round(debt * ratePercent / 100) };
}

function liquidate(nation: Nation, limit: number, market: WorldMarket, ctx: TurnContext): Nation {
  let treasury = nation.treasury;
  if (-treasury <= limit) return nation;
  const warehouse = { ...nation.warehouse };
  for (const commodity of BOARD_ORDER) {
    const price = Math.max(FORCED_SALE_MIN_PRICE, Math.floor(priceOf(market, commodity) * FORCED_SALE_PRICE_SHARE));
    const stock = warehouse[commodity] ?? 0;
    const amount = Math.min(Math.floor(stock), Math.ceil((-treasury - limit) / price));
    if (amount <= 0) continue;
    const proceeds = amount * price;
    treasury += proceeds;
    warehouse[commodity] = stock - amount;
    ctx.emit({ type: "forced-sale", nationId: nation.id, commodity, amount, price, proceeds });
    if (-treasury <= limit) break;
  }
  return { ...nation, treasury, warehouse };
}

/** FR-1580: half the printed rate each turn, in whole dollars, rounded up. */
export const bankInterest = (debt: number, printedRate: number): number => Math.ceil((debt * printedRate) / 200);

export interface BankStep {
  /** The rate printed this turn. */
  rate: number;
  /** What the bank does about a debt over the limit: its first or last warning, or the auction; nothing within the limit. */
  action?: "first-warning" | "last-warning" | "auction";
}

/**
 * FR-1580, FR-1581: what the bank makes of a debt left after the turn's trade and upkeep. Each turn over the limit puts the
 * rate up a point. Inferred: it comes down a point a turn while the debt is at most half the limit, and holds between.
 */
export function bankStep(account: CreditAccount, debt: number): BankStep {
  const rate = account.rate ?? BANK_BASE_RATE;
  if (debt > account.limit) {
    const action = account.warnings === undefined ? "first-warning" : account.warnings < BANK_LAST_WARNING ? "last-warning" : "auction";
    return { rate: Math.min(BANK_TOP_RATE, rate + 1), action };
  }
  return { rate: debt <= account.limit * CREDIT_LOW_BAND_SHARE ? Math.max(BANK_BASE_RATE, rate - 1) : rate };
}

/** FR-1582: the dearest goods first (ties in the Board's order), a commodity's whole stock at a time, until no debt is left. */
function auction(nation: Nation, debt: number, market: WorldMarket, ctx: TurnContext): Nation {
  const warehouse = { ...nation.warehouse };
  const sales: { type: "forced-sale"; nationId: string; commodity: (typeof BOARD_ORDER)[number]; amount: number; price: number; proceeds: number }[] = [];
  let proceeds = 0;
  for (const commodity of [...BOARD_ORDER].sort((a, b) => priceOf(market, b) - priceOf(market, a))) {
    if (proceeds >= debt) break;
    const amount = Math.floor(warehouse[commodity] ?? 0);
    if (amount <= 0) continue;
    const price = Math.max(FORCED_SALE_MIN_PRICE, Math.floor(priceOf(market, commodity) * BANK_AUCTION_PRICE_SHARE));
    sales.push({ type: "forced-sale", nationId: nation.id, commodity, amount, price, proceeds: amount * price });
    warehouse[commodity] = (warehouse[commodity] ?? 0) - amount;
    proceeds += amount * price;
  }
  ctx.emit({ type: "bank-auction", nationId: nation.id, debt, proceeds, sold: sales.map(({ commodity, amount }) => ({ commodity, amount })) });
  for (const sale of sales) ctx.emit(sale);
  return { ...nation, treasury: nation.treasury + proceeds, warehouse };
}

/** The bank's turn under "bank-warnings": its warning or auction, then the interest on the debt that is left. */
function settleWithBank(nation: Nation & { creditAccount: CreditAccount }, market: WorldMarket, ctx: TurnContext): Nation {
  const { rate, action } = bankStep(nation.creditAccount, creditDebt(nation));
  const { limit, saleReceipts } = nation.creditAccount;
  let settled: Nation = nation;
  if (action === "auction") settled = auction(nation, creditDebt(nation), market, ctx);
  const debt = Math.max(0, -settled.treasury);
  const amount = bankInterest(debt, rate);
  if (debt > 0) ctx.emit({ type: "credit-interest", nationId: nation.id, debt, limit, ratePercent: rate / 2, amount, printedRate: rate });
  // The warning names the debt with its interest, as the treasury then shows it
  if (action && action !== "auction") ctx.emit({ type: "bank-warning", nationId: nation.id, last: action === "last-warning", debt: debt + amount, limit });
  // An auction that leaves the debt over the limit is held again next turn, with no new warning
  const warnings = action === "first-warning" ? 1 : action && debt > limit ? BANK_LAST_WARNING : undefined;
  return { ...settled, treasury: settled.treasury - amount,
    creditAccount: { limit, saleReceipts, ...(rate > BANK_BASE_RATE && { rate }), ...(warnings && { warnings: warnings as 1 | 2 }) } };
}

/** The trade phase has posted the limit and upkeep has debited the surviving army. Production has not taken inputs yet. */
export const creditSettlementSystem: TurnSystem = (state, ctx) => {
  if (!state.nations.some(hasOpenCredit)) return state;
  const market = marketOf(state);
  const nations = state.nations.map(nation => {
    if (!hasOpenCredit(nation)) return nation;
    if (warnsFirst(state)) return settleWithBank(nation, market, ctx);
    const { limit } = nation.creditAccount;
    const debt = creditDebt(nation);
    let settled = nation;
    if (debt > 0) {
      const interest = interestOn(debt, limit);
      ctx.emit({ type: "credit-interest", nationId: nation.id, debt, limit, ...interest });
      settled = { ...nation, treasury: nation.treasury - interest.amount };
    }
    return liquidate(settled, limit, market, ctx);
  });
  return { ...state, nations };
};

/** Later refunds and logistics receipts affect the closing balance after interest has been charged. */
export const reportClosingCredit: TurnSystem = (state, ctx) => {
  for (const nation of state.nations) {
    if (hasOpenCredit(nation)) {
      ctx.emit({ type: "credit-settled", nationId: nation.id, limit: nation.creditAccount.limit, closingDebt: creditDebt(nation) });
    }
  }
  return state;
};
