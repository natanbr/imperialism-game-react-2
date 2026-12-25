// The worlds a new game can start on (FR-144); `engine/world/worlds.ts` builds each one.

export type WorldId = "two-islands" | "continent" | "random";
/** FR-1144: "original" is the original's world, 7 Great Powers of 8 provinces and 16 minor nations of 4 (rules 02 §1). */
export type RandomMapSize = "standard" | "large" | "original";

/**
 * FR-684: which drawing of the hand-made worlds a game starts on. 1 is the original land (every engine baseline and
 * every save made before FR-585); 2 adds the M18d rivers and land (FR-585). On a Random map 2 names the Great Powers'
 * provinces (FR-809). 3 adds hills and mountains apart (FR-690): bare hills and a short mountain range on each Great Power
 * island, mountains among the Random map's mineral hills, and the human starts without the hill and mountain rail
 * technologies (FR-691). 4 adds longer and more rivers (FR-875): a second, longer river on each Great Power island and
 * traced rivers on the Random map. 5 adds the full terrain (FR-930 to FR-932): oil swamps, a gold mountain, a wool pasture,
 * scrub and dry plains on each Great Power island, a gems mountain in Arvelia, and every town seat a Town tile with no
 * resource (the continent's and the Random map's). 6 redraws the original's world (Random size "original") with natural
 * coasts, ranges, plains and every resource (FR-1450 to FR-1455); every other world is the same as on 5. 7 redraws the
 * Standard and Large Random maps the same way (FR-1457 to FR-1459); every other world is the same as on 6.
 */
export type LandEdition = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Every edition a save may record (FR-684); 1 is recorded as nothing. */
export const RECORDED_LAND_EDITIONS: readonly LandEdition[] = [2, 3, 4, 5, 6, 7];

/** The drawing the app starts new games on (FR-684). */
export const CURRENT_LAND_EDITION: LandEdition = 7;

export function normalizeRandomMapSize(size: unknown): RandomMapSize {
  return size === "large" || size === "original" ? size : "standard";
}

/**
 * FR-1144 (J3, FR-1122; rules 02 §1 [M p17] [M p18]): the original's random world, 120 provinces: its Great Powers and
 * minor nations, and the provinces each starts with. The Random size "original" holds exactly these counts.
 */
export const ORIGINAL_WORLD = { greatPowers: 7, minorNations: 16, powerProvinces: 8, minorProvinces: 4 } as const;

/**
 * FR-800, FR-840: how many Great Powers a game has. 2 is every hand-made world and the default; 3 and 4 need the Random
 * map (FR-801); 5 to 7 the Large Random map.
 */
export type GreatPowerCount = 2 | 3 | 4 | 5 | 6 | 7;
export const GREAT_POWER_COUNTS: readonly GreatPowerCount[] = [2, 3, 4, 5, 6, 7];

/** FR-840: the counts each Random size holds. */
export const GREAT_POWER_COUNTS_BY_SIZE: Readonly<Record<RandomMapSize, readonly GreatPowerCount[]>> = {
  standard: [2, 3, 4],
  large: GREAT_POWER_COUNTS,
  // FR-1144
  original: [ORIGINAL_WORLD.greatPowers],
};

/** FR-800, FR-840: anything that is not a whole 2 to 7 is 2, so an old save or a stray value starts the stock game. */
export function normalizeGreatPowers(count: unknown): GreatPowerCount {
  return GREAT_POWER_COUNTS.includes(count as GreatPowerCount) ? count as GreatPowerCount : 2;
}

/** FR-843: how many minor nations a Random game has. 4 is every world's and the default; more need the Large Random map. */
export type MinorNationCount = 4 | 8 | 12 | 16;
export const MINOR_NATION_COUNTS: readonly MinorNationCount[] = [4, 8, 12, 16];

/** FR-843: anything that is not 4, 8, 12 or 16 is 4. */
export function normalizeMinorNations(count: unknown): MinorNationCount {
  return MINOR_NATION_COUNTS.includes(count as MinorNationCount) ? count as MinorNationCount : 4;
}
