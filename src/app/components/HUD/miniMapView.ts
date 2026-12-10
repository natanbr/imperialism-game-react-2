// FR-1096 (roadmap H1, owner's list 2026-12-10 "a mini map in the game hud for quick navigation"): the HUD's mini map as
// pure reads: the land by owner in the Diplomacy map's flag colours (FR-1068), the main map's visible area as a frame, and
// the camera a point of the mini map asks for. Map pixels are the main map's at 100% (camera.ts `mapSizePx`).
import type { GameState } from "@/types/GameState";
import { THEME } from "@/styles/theme";
import { clampCamera, mapSizePx, TILE_PX, type Camera, type MapArea, type MapSize } from "../camera";
import { isLandTerrain } from "../map/shoreline";
import { TerrainType } from "@/types/Tile";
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

/**
 * FR-1098: the cartouche look's extra shapes: every land tile in one path (the ink coast under the countries) and each
 * capital's centre in map pixels, the human player's marked.
 */
export interface MiniMapExtras {
  land: string;
  capitals: { x: number; y: number; human: boolean }[];
}

export function miniMapExtras(game: Pick<GameState, "map" | "provinces" | "nations">): MiniMapExtras {
  const owner = new Map(game.provinces.map((p) => [p.id, p.ownerId] as const));
  const human = game.nations.find((n) => n.controller === "human")?.id;
  const land: string[] = [];
  const capitals: MiniMapExtras["capitals"] = [];
  for (const row of game.map.tiles) {
    for (const tile of row) {
      if (!isLandTerrain(tile.terrain)) continue;
      const x = tile.x * TILE_PX + (tile.y % 2 === 1 ? TILE_PX / 2 : 0);
      const y = tile.y * TILE_PX;
      land.push(`M${x} ${y}h${TILE_PX}v${TILE_PX}h-${TILE_PX}z`);
      if (tile.terrain === TerrainType.Capital) {
        const id = tile.provinceId ? owner.get(tile.provinceId) : undefined;
        capitals.push({ x: x + TILE_PX / 2, y: y + TILE_PX / 2, human: id !== undefined && id === human });
      }
    }
  }
  return { land: land.join(""), capitals };
}

/** A five-pointed star of outer radius r round (cx, cy), as SVG polygon points. */
export function starPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

/** The four L-shaped brass corners of the frame, each arm a fifth of its shorter side, as one SVG path. */
export function frameCorners(f: { x: number; y: number; width: number; height: number }): string {
  const arm = Math.min(f.width, f.height) * 0.22;
  const r = f.x + f.width;
  const b = f.y + f.height;
  return `M${f.x} ${f.y + arm}V${f.y}H${f.x + arm}M${r - arm} ${f.y}H${r}V${f.y + arm}M${r} ${b - arm}V${b}H${r - arm}M${f.x + arm} ${b}H${f.x}V${b - arm}`;
}
