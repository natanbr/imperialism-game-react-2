// The worlds a new game can start on (FR-144); `engine/world/worlds.ts` builds each one.

export type WorldId = "two-islands" | "continent" | "random";
export type RandomMapSize = "standard" | "large";

/**
 * FR-684: which drawing of the hand-made worlds a game starts on. 1 is the original land (every engine baseline and
 * every save made before FR-585); 2 adds the M18d rivers and land (FR-585). On a Random map 2 names the Great Powers'
 * provinces (FR-809).
 */
export type LandEdition = 1 | 2;

/** The drawing the app starts new games on (FR-684). */
export const CURRENT_LAND_EDITION: LandEdition = 2;

export function normalizeRandomMapSize(size: unknown): RandomMapSize {
  return size === "large" ? "large" : "standard";
}

/** FR-800: how many Great Powers a game has. 2 is every hand-made world and the default; 3 and 4 need the Random map (FR-801). */
export type GreatPowerCount = 2 | 3 | 4;
export const GREAT_POWER_COUNTS: readonly GreatPowerCount[] = [2, 3, 4];

/** FR-800: anything that is not 3 or 4 is 2, so an old save or a stray value starts the stock game. */
export function normalizeGreatPowers(count: unknown): GreatPowerCount {
  return count === 3 || count === 4 ? count : 2;
}
