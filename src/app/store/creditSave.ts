import { BANK_BASE_RATE, BANK_LAST_WARNING, BANK_TOP_RATE, CREDIT_INCOME_TURNS } from "@/engine/credit/definitions";
import { postedCreditLimit } from "@/engine/credit/settlement";
import type { Order } from "@/engine/orders/Order";
import { playsRule, type GameState } from "@/types/GameState";
import type { GameSession } from "./gameSlice";

/** Both the position offered to Continue and any older replay checkpoint need the owner's logged authorization. */
export function validSavedCredit(session: GameSession): boolean {
  const { activeNationId, game, orderLog, ordersThisTurn, replayBoundary } = session;
  // FR-1561: a game begun with open credit needs no Order: the account is there before the first one of turn 1
  let opening: { turn: number; index: number } | undefined = playsRule(game, "open-credit") ? { turn: 1, index: -1 } : undefined;
  function inspect(orders: readonly Order[], submitter: string, turn: number, pending: boolean): boolean {
    for (const [index, order] of orders.entries()) {
      if (order.kind !== "openCredit") continue;
      if (submitter !== activeNationId || order.nationId !== submitter || !Number.isInteger(turn) ||
          turn < 1 || (!pending && turn >= game.turn)) return false;
      if (!opening || turn < opening.turn) opening = { turn, index };
    }
    return true;
  }
  for (const entry of orderLog) {
    if (!inspect(entry.orders, entry.nationId, entry.turn, false)) return false;
  }
  if (!inspect(ordersThisTurn, activeNationId, game.turn, true)) return false;

  function validPosition(state: GameState, appliedOrders: number): boolean {
    const authorized = opening && (opening.turn < state.turn || (opening.turn === state.turn && opening.index < appliedOrders));
    if (authorized && !state.nations.some(n => n.id === activeNationId && n.controller === "human")) return false;
    return state.nations.every(nation => {
      if (!Number.isFinite(nation.treasury)) return false;
      const account = nation.creditAccount;
      if (!authorized || nation.id !== activeNationId) return account === undefined && nation.treasury >= 0;
      if (!account || !Array.isArray(account.saleReceipts)) return false;
      // FR-1580, FR-1581: the bank's rate and warnings only in a game begun with them
      const { rate, warnings } = account;
      const warned = playsRule(state, "bank-warnings");
      if (rate !== undefined && !(warned && Number.isInteger(rate) && rate > BANK_BASE_RATE && rate <= BANK_TOP_RATE)) return false;
      if (warnings !== undefined && !(warned && (warnings === 1 || warnings === BANK_LAST_WARNING))) return false;
      const history = account.saleReceipts;
      return history.length === Math.min(CREDIT_INCOME_TURNS, state.turn - opening!.turn) &&
        history.every(value => Number.isSafeInteger(value) && value >= 0) &&
        Number.isSafeInteger(account.limit) && account.limit === postedCreditLimit(history);
    });
  }
  return validPosition(game, ordersThisTurn.length) &&
    (!replayBoundary?.checkpoint || validPosition(replayBoundary.checkpoint, replayBoundary.appliedOrders));
}
