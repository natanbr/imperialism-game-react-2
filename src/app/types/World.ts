// The worlds a new game can start on (FR-144); `engine/world/worlds.ts` builds each one.

export type WorldId = "two-islands" | "continent" | "random";
export type RandomMapSize = "standard" | "large";

/**
 * FR-684: which drawing of the hand-made worlds a game starts on. 1 is the original land (every engine baseline and
 * every save made before FR-585); 2 adds the M18d rivers and land (FR-585). Random maps ignore it.
 */
export type LandEdition = 1 | 2;

/** The drawing the app starts new games on (FR-684). */
export const CURRENT_LAND_EDITION: LandEdition = 2;

export function normalizeRandomMapSize(size: unknown): RandomMapSize {
  return size === "large" ? "large" : "standard";
}
