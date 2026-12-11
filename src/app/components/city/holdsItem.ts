// FR-1210, FR-1230: the City HUD's cargo holds item, as text. No React, no store.
import type { GameState } from "@/types/GameState";
import { tradeCapacityOf } from "@/engine/market/market";
import { bidHoldsOf, holdsSpentByDeals } from "@/engine/market/holds";

/**
 * FR-1210, FR-1230: the holds item: under FR-063 (two islands) what offers and bids leave together; under rules "j4" what
 * the bids leave, each offer using them all and the deals spending them at End Turn.
 */
export function holdsItem(game: GameState, nationId: string): { holds: number; free: number; sentence: string } {
  if (!holdsSpentByDeals(game)) {
    const { holds, free } = tradeCapacityOf(game, nationId);
    return { holds, free, sentence: `Holds ${holds} (${free} left): units the merchant marine can carry this turn, sales and purchases together` };
  }
  const { holds, free } = bidHoldsOf(game, nationId);
  return {
    holds,
    free,
    sentence: `Holds ${holds} (${free} left for buying): each sale may use them all; at End Turn the deals that happen spend them in the Board's order`,
  };
}
