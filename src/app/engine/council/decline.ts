// FR-760: declining an early Council election (rules 01 section 4, v1.1 readme: "a solo player elected before 1915 may
// refuse and keep playing"). Only the human may, only a Council win, and never the last meeting, whose vote is forced.
import type { GameState } from "@/types/GameState";
import type { DeclineCouncilOrder, ValidationResult } from "../orders/Order";
import { isLastMeeting } from "./council";
import { turnLimitOf } from "../turn/gameOver";

/** Whether `nationId` may decline the Council's election that ended this game. */
export function canDeclineCouncil(state: GameState, nationId: string): boolean {
  const over = state.gameOver;
  if (over?.reason !== "council" || over.winnerId !== nationId) return false;
  if (state.nations.find(n => n.id === nationId)?.controller !== "human") return false;
  return over.turn < turnLimitOf(state) && !isLastMeeting(state, over.turn);
}

export function validateDeclineCouncil(state: GameState, order: DeclineCouncilOrder): ValidationResult {
  if (!state.gameOver) return { ok: false, reason: "invalid-target" };
  return canDeclineCouncil(state, order.nationId) ? { ok: true } : { ok: false, reason: "game-over" };
}

/** The game goes on from the turn after the meeting; the election is recorded and nothing else changes. */
export function applyDeclineCouncil(state: GameState, order: DeclineCouncilOrder): GameState {
  const { gameOver, ...rest } = state;
  const declined = { turn: gameOver!.turn, nationId: order.nationId };
  return { ...rest, councilDeclined: [...(state.councilDeclined ?? []), declined] };
}
