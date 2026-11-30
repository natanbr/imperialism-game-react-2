// FR-681: the Demo level's testing switches (FR-561). They change nothing on any other level (NR-037).
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import type { SetDebugOptionOrder, ValidationResult } from "./Order";

/** Only the human, only on Demo. */
export function validateDebugOption(state: GameState, nation: Nation): ValidationResult {
  if (state.difficulty !== "demo") return { ok: false, reason: "invalid-target" };
  return nation.controller === "human" ? { ok: true } : { ok: false, reason: "not-owner" };
}

export function applyDebugOption(state: GameState, order: SetDebugOptionOrder): GameState {
  const others = (state.debug?.freeDevelopment ?? []).filter(id => id !== order.nationId);
  const freeDevelopment = order.on ? [...others, order.nationId] : others;
  return { ...state, debug: { ...state.debug, freeDevelopment } };
}

/** Whether the nation's developments skip the invention and the price (FR-681): Demo only, switched on. */
export const developsFree = (state: GameState, nationId: string): boolean =>
  state.difficulty === "demo" && (state.debug?.freeDevelopment ?? []).includes(nationId);
