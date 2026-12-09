// D7 (roadmap "Living minor markets", decision Q-02, card Q128; FR-1005 to FR-1009): a Minor Nation's market that grows
// and answers the price, in a game begun with living minors (`GameState.livingMinors`). Pure reads, and the growth the
// trade phase adds (tradeSystem.ts). Without the marker every read gives the fixed minors of FR-183 and FR-184 (factor 1,
// no answer to the price) and the trade phase adds no growth, so a game begun before D7 replays unchanged. No random draw.
import { MINOR_GROWTH, MINOR_PRICE_RESPONSE } from "@/definisions/minorMarkets";
import type { MinorNationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { MinorNation } from "@/types/MinorNation";
import type { Tile } from "@/types/Tile";
import { yieldOf } from "../map/mapHelpers";
import { minorNationAt } from "../world/countries";

/** FR-1005: whether the game was begun with living minor markets. */
export const livesMinors = (state: Pick<GameState, "livingMinors">): boolean => state.livingMinors === true;

/** FR-1006: the minor's growth points (absent is 0). */
export const growthOf = (minor: Pick<MinorNation, "growth"> | undefined): number => Math.max(0, minor?.growth ?? 0);

/** FR-1006: how many times its 1815 size the minor's market is: 1 + min(growth, full) / full (1 to 2). */
export const growthFactor = (minor: Pick<MinorNation, "growth"> | undefined): number =>
  1 + Math.min(growthOf(minor), MINOR_GROWTH.full) / MINOR_GROWTH.full;

const clampResponse = (ratio: number, { low, high }: { readonly low: number; readonly high: number }): number => Math.min(high, Math.max(low, ratio));

/** FR-1007: how much more a minor offers at board price `price` than at the start price `start` (P / P0, kept within bounds). */
export const supplyResponse = (price: number, start: number): number => clampResponse(start > 0 ? price / start : 1, MINOR_PRICE_RESPONSE.supply);

/** FR-1008: how much more a minor wants at board price `price` than at the start price `start` (P0 / P, kept within bounds). */
export const demandResponse = (price: number, start: number): number =>
  clampResponse(price > 0 ? start / price : MINOR_PRICE_RESPONSE.demand.high, MINOR_PRICE_RESPONSE.demand);

/** FR-1007, FR-1008: a living amount: the 1815 amount times the growth factor and the price's answer, rounded. */
export const livingUnits = (base: number, factor: number, response: number): number => Math.round(base * factor * response);

/**
 * FR-1006: per minor, the units a turn of the land Great Powers hold and developed there (FR-634, FR-635: `yieldOf` at the
 * held level, while the tile is still the minor's land).
 */
export function developedUnitsByMinor(state: GameState): Map<MinorNationId, number> {
  const units = new Map<MinorNationId, number>();
  const holdings = Object.values(state.overseasLand ?? {});
  if (holdings.length === 0) return units;
  const tiles = new Map<string, Tile>();
  for (const row of state.map.tiles) for (const tile of row) tiles.set(tile.id, tile);
  for (const holding of holdings) {
    const tile = tiles.get(holding.tileId);
    if (!tile || tile.ownerNationId !== undefined || minorNationAt(state, tile)?.id !== holding.minorId) continue;
    const yielded = yieldOf(tile);
    if (yielded > 0) units.set(holding.minorId, (units.get(holding.minorId) ?? 0) + yielded);
  }
  return units;
}

/**
 * FR-1006: the minors after a trade phase of a game begun with living minors: each gains `perTurn`, `perTradedUnit` for
 * each unit it dealt with a Great Power in the phase (`traded`, by minor) and `perDevelopedUnit` for each developed unit a
 * turn of the held land there (`developedUnitsByMinor`). The state itself without the marker.
 */
export function withMinorGrowth(state: GameState, traded: ReadonlyMap<MinorNationId, number>): GameState {
  if (!livesMinors(state) || state.minorNations.length === 0) return state;
  const developed = developedUnitsByMinor(state);
  const minorNations = state.minorNations.map((minor): MinorNation => {
    const gained = MINOR_GROWTH.perTurn
      + MINOR_GROWTH.perTradedUnit * (traded.get(minor.id) ?? 0)
      + MINOR_GROWTH.perDevelopedUnit * (developed.get(minor.id) ?? 0);
    return { ...minor, growth: growthOf(minor) + gained };
  });
  return { ...state, minorNations };
}

/** FR-1010: the minor's market against its 1815 size, in whole percent (100 at the start; 200 at most). */
export const marketPercentOf = (minor: Pick<MinorNation, "growth"> | undefined): number => Math.round(growthFactor(minor) * 100);
