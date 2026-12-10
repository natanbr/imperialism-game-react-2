// FR-1096 (roadmap H1, owner's list 2026-12-10 "a mini map in the game hud for quick navigation"): the HUD's mini map as
// pure reads: the land by owner in the Diplomacy map's flag colours (FR-1068), the main map's visible area as a frame, and
// the camera a point of the mini map asks for. Map pixels are the main map's at 100% (camera.ts `mapSizePx`).
import type { GameState } from "@/types/GameState";
import { THEME } from "@/styles/theme";
import { clampCamera, mapSizePx, TILE_PX, type Camera, type MapArea, type MapSize } from "../camera";
import { isLandTerrain } from "../map/shoreline";
import { flagFill } from "../diplomacy/worldMapView";

/** One colour of the mini map: an SVG path of whole tiles in map pixels. */
export interface MiniMapLayer {
  fill: string;
  path: string;
  /** The country (a Great Power or a minor nation) whose land it is; none for land no country holds. */
  countryId?: string;
}

/** The land no country holds (a province without an owner): the minors' parchment would read as a country. */
const UNHELD = THEME.inkMuted;

/**
 * The land tiles grouped by owner, each group one path of tile squares where MapView draws them (odd rows half a tile to
 * the right, FR-088). The sea is the frame's background, so it has no layer. Great Powers first, in nation order.
 */
export function miniMapLayers(game: Pick<GameState, "map" | "provinces" | "nations" | "minorNations">): MiniMapLayer[] {
  const owner = new Map(game.provinces.map((p) => [p.id, p.ownerId] as const));
  const paths = new Map<string, string[]>();
  for (const row of game.map.tiles) {
    for (const tile of row) {
      if (!isLandTerrain(tile.terrain)) continue;
      const key = (tile.provinceId && owner.get(tile.provinceId)) || "";
      const x = tile.x * TILE_PX + (tile.y % 2 === 1 ? TILE_PX / 2 : 0);
      const cell = `M${x} ${tile.y * TILE_PX}h${TILE_PX}v${TILE_PX}h-${TILE_PX}z`;
      paths.set(key, [...(paths.get(key) ?? []), cell]);
    }
  }
  const order = [...game.nations.map((n) => n.id), ...game.minorNations.map((m) => m.id)];
  const rank = (id: string) => (id === "" ? -1 : order.indexOf(id) === -1 ? order.length : order.indexOf(id));
  return [...paths.entries()]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([id, cells]) => (id === "" ? { fill: UNHELD, path: cells.join("") } : { fill: flagFill(game as GameState, id), path: cells.join(""), countryId: id }));
}

/** The main map's visible area in map pixels at 100%, kept inside the map: the mini map's frame. */
export function viewportFrame(camera: Camera, zoom: number, area: MapArea, map: MapSize): { x: number; y: number; width: number; height: number } {
  const size = mapSizePx(map);
  const width = Math.min(size.width, area.width / zoom);
  const height = Math.min(size.height, area.height / zoom);
  const x = Math.min(Math.max(camera.x / zoom, 0), size.width - width);
  const y = Math.min(Math.max(camera.y / zoom, 0), size.height - height);
  return { x, y, width, height };
}

/** The camera that centres the main map on a point of the map (map pixels at 100%), as its edges allow. */
export function cameraOnMapPoint(point: { x: number; y: number }, zoom: number, area: MapArea, map: MapSize): Camera {
  return clampCamera({ x: point.x * zoom - area.width / 2, y: point.y * zoom - area.height / 2 }, area, map, zoom);
}

/** Exploration (mini map looks, 2026-12-10): the extra shapes the alternative looks draw. */
export interface MiniMapExtras {
  /** Every land tile in one path. */
  land: string;
  /** Land tiles grouped by a terrain look: forest, hills, mountains, desert, tundra, farm, plain. */
  terrain: { kind: string; path: string }[];
  /** Capitals and towns: their centres in map pixels and their owner's fill. */
  cities: { x: number; y: number; capital: boolean; fill: string; human: boolean }[];
}

const TERRAIN_KIND: Partial<Record<string, string>> = {
  hardwoodForest: "forest",
  scrubForest: "forest",
  fertileHills: "hills",
  barrenHills: "hills",
  mountains: "mountains",
  desert: "desert",
  tundra: "tundra",
  swamp: "swamp",
  farm: "farm",
  orchard: "farm",
  plantation: "farm",
};

export function miniMapExtras(game: Pick<GameState, "map" | "provinces" | "nations" | "minorNations">): MiniMapExtras {
  const owner = new Map(game.provinces.map((p) => [p.id, p.ownerId] as const));
  const human = game.nations.find((n) => n.controller === "human")?.id;
  const land: string[] = [];
  const terrain = new Map<string, string[]>();
  const cities: MiniMapExtras["cities"] = [];
  for (const row of game.map.tiles) {
    for (const tile of row) {
      if (!isLandTerrain(tile.terrain)) continue;
      const x = tile.x * TILE_PX + (tile.y % 2 === 1 ? TILE_PX / 2 : 0);
      const y = tile.y * TILE_PX;
      const cell = `M${x} ${y}h${TILE_PX}v${TILE_PX}h-${TILE_PX}z`;
      land.push(cell);
      const kind = TERRAIN_KIND[tile.terrain] ?? "plain";
      terrain.set(kind, [...(terrain.get(kind) ?? []), cell]);
      if (tile.terrain === "capital" || tile.terrain === "town") {
        const id = (tile.provinceId && owner.get(tile.provinceId)) || "";
        cities.push({
          x: x + TILE_PX / 2,
          y: y + TILE_PX / 2,
          capital: tile.terrain === "capital",
          fill: id ? flagFill(game as GameState, id) : UNHELD,
          human: id !== "" && id === human,
        });
      }
    }
  }
  return { land: land.join(""), terrain: [...terrain.entries()].map(([kind, cells]) => ({ kind, path: cells.join("") })), cities };
}
