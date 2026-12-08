// Provinces (FR-147, FR-148, decision 6): pure queries, and the one helper that moves land between
// countries. After newGame only transferProvince writes a tile's `ownerNationId`, so its read sites
// keep meaning "owned by this Great Power" (a minor's land has none).
import type { CountryId, ProvinceId, TileId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { GameMap } from "@/types/Map";
import type { Province } from "@/types/Province";
import { TerrainType, type Tile } from "@/types/Tile";
import { parseTileIdToArray } from "@/utils/tileIdUtils";
import { getNeighborCoords } from "../map/mapHelpers";

export const provinceById = (state: GameState, provinceId: ProvinceId): Province | undefined =>
  state.provinces.find((p) => p.id === provinceId);

/**
 * FR-932 (land edition 5; BACKLOG T-001, owner 2026-11-30: "a city tile shouldn't have any resource"; rules 02: "only an
 * Engineer may work a capital or town tile"): every province seat that is not a capital becomes a Town tile with no
 * resource, so no farmer, rancher, forester, prospector, miner or driller has work there (their terrains leave Town out)
 * and only the Engineer builds on it. Everything else on the tile (owner, province, river) is kept. Returns a new map.
 */
export function withTownSeats(map: GameMap, provinces: readonly Province[]): GameMap {
  const seats = new Set(provinces.map((p) => p.seatTileId));
  const tiles = map.tiles.map((row) =>
    row.map((t) => {
      if (!seats.has(t.id) || t.terrain === TerrainType.Capital) return t;
      const town: Tile = { ...t, terrain: TerrainType.Town };
      delete town.resource;
      return town;
    })
  );
  return { ...map, tiles };
}

/** The province of the tile; undefined for a sea tile, an unknown id or a world without provinces. */
export function provinceOf(state: GameState, tileId: TileId): Province | undefined {
  const [x, y] = parseTileIdToArray(tileId);
  const tile = state.map.tiles[y]?.[x];
  return tile?.id === tileId && tile.provinceId ? provinceById(state, tile.provinceId) : undefined;
}

/** The provinces a Great Power or a minor nation holds, in state order. */
export const provincesOf = (state: GameState, countryId: CountryId): Province[] =>
  state.provinces.filter((p) => p.ownerId === countryId);

/** The provinces with a tile that is a hex neighbour of a tile of this one, in state order (FR-147). */
export function adjacentProvinces(state: GameState, provinceId: ProvinceId): Province[] {
  const province = provinceById(state, provinceId);
  if (!province) return [];
  const around = new Set<ProvinceId>();
  for (const tileId of province.tileIds) {
    const [x, y] = parseTileIdToArray(tileId);
    for (const [nx, ny] of getNeighborCoords(state.map, x, y)) {
      const other = state.map.tiles[ny][nx].provinceId;
      if (other && other !== provinceId) around.add(other);
    }
  }
  return state.provinces.filter((p) => around.has(p.id));
}

/** Version-1 continent saves predate startOwnerId. Their province IDs come from continentWorld. */
export function startOwnerOf(province: Province): CountryId {
  if (province.startOwnerId !== undefined) return province.startOwnerId;
  return /^province-(nation-\d+)-(?:nw|ne|sw|se)$/.exec(province.id)?.[1]
    ?? /^province-(minor-\d+)$/.exec(province.id)?.[1]
    ?? province.ownerId;
}

export const isConqueredProvince = (province: Province): boolean => province.ownerId !== startOwnerOf(province);

/** The tile owned by `nationId`, or by no Great Power when it is undefined. */
export function withOwner(tile: Tile, nationId: string | undefined): Tile {
  if (nationId) return { ...tile, ownerNationId: nationId };
  const copy = { ...tile };
  delete copy.ownerNationId;
  return copy;
}

/**
 * Gives a province to another country (FR-148): its `ownerId` and the `ownerNationId` of each of its
 * tiles (the new owner's id when it is a Great Power, none when it is a minor). Returns a new state;
 * the input is unchanged. An unknown province or country throws. What else moves with the land (its
 * rail, civilians and jobs) is M9's.
 */
export function transferProvince(state: GameState, provinceId: ProvinceId, newOwnerId: CountryId): GameState {
  const province = provinceById(state, provinceId);
  if (!province) throw new Error(`Unknown province "${provinceId}"`);
  const greatPower = state.nations.some((n) => n.id === newOwnerId);
  if (!greatPower && !state.minorNations.some((m) => m.id === newOwnerId)) throw new Error(`Unknown country "${newOwnerId}"`);

  const moving = new Set(province.tileIds);
  const tiles = state.map.tiles.map((row) =>
    row.some((t) => moving.has(t.id)) ? row.map((t) => (moving.has(t.id) ? withOwner(t, greatPower ? newOwnerId : undefined) : t)) : row
  );
  const next: GameState = {
    ...state,
    provinces: state.provinces.map((p) => (p.id === provinceId ? { ...p, ownerId: newOwnerId, startOwnerId: startOwnerOf(p) } : p)),
    map: { ...state.map, tiles },
  };
  // A province can change hands twice before the next settlement.
  if (province.ownerId !== newOwnerId && state.townProgress?.[provinceId]) {
    const remaining = { ...state.townProgress };
    delete remaining[provinceId];
    if (Object.keys(remaining).length) next.townProgress = remaining;
    else delete next.townProgress;
  }
  // FR-637: a holding lies on its Minor Nation's land only, so it ends when the province changes hands
  if (province.ownerId !== newOwnerId && state.overseasLand && province.tileIds.some((id) => state.overseasLand![id])) {
    const remaining = { ...state.overseasLand };
    for (const id of province.tileIds) delete remaining[id];
    if (Object.keys(remaining).length) next.overseasLand = remaining;
    else delete next.overseasLand;
  }
  return next;
}
