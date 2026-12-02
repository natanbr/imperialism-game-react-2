// The worlds a new game can start on (FR-144, decision 1). "two-islands" is the v1 world, kept as the
// engine's default so every v1 baseline and fixture is unchanged; the store and app start "continent".
import type { GameMap } from "@/types/Map";
import type { MinorNation } from "@/types/MinorNation";
import type { Nation } from "@/types/Nation";
import type { Province } from "@/types/Province";
import type { LandEdition, RandomMapSize, WorldId } from "@/types/World";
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

/** Fixed builders ignore the seed and size, the random one the land edition (FR-684). All return fresh game data. */
export const WORLDS: Readonly<Record<WorldId, (seed?: number, size?: RandomMapSize, edition?: LandEdition) => World>> = {
  "two-islands": (_seed, _size, edition) => ({ ...startWorld(edition), minorNations: [], provinces: [] }),
  continent: (_seed, _size, edition) => continentWorld(edition),
  random: (seed, size) => randomWorld(seed, size),
};

/** The market mode of a new game on each world (FR-242): the v1 world market on two-islands, partners on the continent. */
export const WORLD_MARKET: Readonly<Record<WorldId, MarketMode>> = { "two-islands": "world", continent: "partners", random: "partners" };

/** The world of that key; an unknown key throws an error naming the known keys (FR-144). */
export function buildWorld(id: WorldId, seed = 0, size?: RandomMapSize, edition: LandEdition = 1): World {
  if (!Object.hasOwn(WORLDS, id)) throw new Error(`Unknown world "${id}"; the worlds are: ${Object.keys(WORLDS).join(", ")}`);
  return WORLDS[id](seed, size, edition);
}
