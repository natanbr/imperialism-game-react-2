// The worlds a new game can start on (FR-144, decision 1). "two-islands" is the v1 world, kept as the
// engine's default so every v1 baseline and fixture is unchanged; the store and app start "continent".
import type { GameMap } from "@/types/Map";
import type { MinorNation } from "@/types/MinorNation";
import type { Nation } from "@/types/Nation";
import type { Province } from "@/types/Province";
import type { GameState } from "@/types/GameState";
import { normalizeRandomMapSize, ORIGINAL_WORLD, type GreatPowerCount, type LandEdition, type MinorNationCount, type RandomMapSize, type WorldId } from "@/types/World";
import type { MarketMode } from "@/types/Market";
import { continentWorld } from "./continent";
import { randomWorld } from "./randomWorld";
import { startWorld } from "./startWorld";

/** What a world puts on the board; newGame adds the clock, the market, the rail and the diplomacy. */
export interface World {
  map: GameMap;
  /** The Great Powers in founding order. */
  nations: Nation[];
  minorNations: MinorNation[];
  provinces: Province[];
}

/** The engine's world when `newGame` is given none. */
export const DEFAULT_WORLD: WorldId = "two-islands";

/** Fixed builders ignore the seed and size; the random one reads edition 2 as named provinces (FR-809) and 3 as mountains (FR-690). All return fresh game data. */
export const WORLDS: Readonly<Record<WorldId, (seed?: number, size?: RandomMapSize, edition?: LandEdition, greatPowers?: GreatPowerCount,
  minorNations?: MinorNationCount) => World>> = {
  "two-islands": (_seed, _size, edition) => ({ ...startWorld(edition), minorNations: [], provinces: [] }),
  continent: (_seed, _size, edition) => continentWorld(edition),
  random: (seed, size, edition, greatPowers, minorNations) => randomWorld(seed, size, greatPowers, edition, minorNations),
};

/** The market mode of a new game on each world (FR-242): the v1 world market on two-islands, partners on the continent. */
export const WORLD_MARKET: Readonly<Record<WorldId, MarketMode>> = { "two-islands": "world", continent: "partners", random: "partners" };

/** FR-801: the worlds that can hold 3 or 4 Great Powers. The hand-made ones have an island for each of two. */
export const MANY_POWER_WORLDS: readonly WorldId[] = ["random"];

/** FR-1144: the Random size "original", the original's world of 7 Great Powers of 8 provinces and 16 minors of 4. */
export const isOriginalWorld = (state: Pick<GameState, "worldId" | "randomMapSize">): boolean =>
  state.worldId === "random" && state.randomMapSize === "original";

/**
 * The world of that key; an unknown key throws an error naming the known keys (FR-144). FR-801: 3 or 4 Great Powers on a
 * hand-made world throws an error too, so a game never starts with fewer powers than it was asked for. FR-1144: the
 * original's world holds 7 Great Powers and 16 minors, and any other count is an error naming it.
 */
export function buildWorld(id: WorldId, seed = 0, size?: RandomMapSize, edition: LandEdition = 1, greatPowers: GreatPowerCount = 2,
  minorNations: MinorNationCount = 4): World {
  if (!Object.hasOwn(WORLDS, id)) throw new Error(`Unknown world "${id}"; the worlds are: ${Object.keys(WORLDS).join(", ")}`);
  if (id === "random" && normalizeRandomMapSize(size) === "original") {
    if (greatPowers !== ORIGINAL_WORLD.greatPowers || minorNations !== ORIGINAL_WORLD.minorNations) {
      throw new Error(`The original's world has ${ORIGINAL_WORLD.greatPowers} Great Powers and ${ORIGINAL_WORLD.minorNations} minor nations, not ${greatPowers} and ${minorNations}`);
    }
    return WORLDS[id](seed, size, edition, greatPowers, minorNations);
  }
  // FR-840, FR-843: 5 to 7 Great Powers or more than 4 minors need the Large Random map
  if ((greatPowers > 4 || minorNations !== 4) && !(id === "random" && size === "large")) {
    throw new Error(`${greatPowers} Great Powers and ${minorNations} minor nations need the Large Random map`);
  }
  if (greatPowers !== 2 && !MANY_POWER_WORLDS.includes(id)) {
    throw new Error(`${greatPowers} Great Powers need the ${MANY_POWER_WORLDS.join(" or ")} map; "${id}" has 2`);
  }
  return WORLDS[id](seed, size, edition, greatPowers, minorNations);
}
