// What the map shows while the player chooses the capital's site (FR-1575): our land with no capital on it yet. The engine's
// state already holds one on the suggested site, so only these views leave it out.
import { createSelector } from "reselect";
import { capitalSiteRefusal, capitalTileOf, isChoosingCapital } from "@/engine";
import type { GameMap } from "@/types/Map";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import type { GameStore } from "./rootStore";

export const selectIsChoosingCapital = (s: GameStore): boolean => isChoosingCapital(s.game, s.activeNationId);

/** FR-1222, FR-1577: whether the tactical map covers the terrain; never while the site is chosen on the terrain. */
export const selectShowsProvinces = (s: GameStore): boolean => s.mapLayer === "provinces" && !selectIsChoosingCapital(s);

/** The site the map suggests, while the choice is open. */
export const selectSuggestedSite = createSelector(
  [(s: GameStore) => s.game, (s: GameStore) => s.activeNationId],
  (game, nationId): Tile | undefined => (isChoosingCapital(game, nationId) ? capitalTileOf(game, nationId) : undefined)
);

/** The land before its capital: the suggested site is the farm it was. */
const withoutCity = ({ cityId, fortLevel, ...tile }: Tile): Tile => {
  void cityId;
  void fortLevel;
  return { ...tile, terrain: TerrainType.Farm, resource: { type: ResourceType.Grain, level: 0, discovered: true }, workers: [] };
};

/** The map as drawn: the game's own; while the choice is open our land has no city, and none of it is worked for one yet. */
export const selectShownMap = createSelector(
  [(s: GameStore) => s.game.map, selectSuggestedSite],
  (map, site): GameMap => {
    if (!site) return map;
    const before = (t: Tile): Tile =>
      t.id === site.id ? withoutCity(t) : t.ownerNationId === site.ownerNationId && t.resource && t.resource.level > 0 ? { ...t, resource: { ...t.resource, level: 0 } } : t;
    return { ...map, tiles: map.tiles.map((row) => row.map(before)) };
  }
);

/** The tiles our capital may stand on, in map order; none once it is chosen. */
export const selectCapitalSites = createSelector(
  [(s: GameStore) => s.game, (s: GameStore) => s.activeNationId],
  (game, nationId): readonly Tile[] => (isChoosingCapital(game, nationId) ? game.map.tiles.flat().filter((t) => capitalSiteRefusal(game, nationId, t) === undefined) : [])
);
