// View geometry for the map's ground (FR-321): a TypeScript port of the art pack demo's `renderShoreline`
// (terrain-renderer.js, kept as supplied and never imported). Pure: no React, no DOM.
import { TILE_PX } from "@/styles/theme";
import { TerrainType, type Tile } from "@/types/Tile";
import { penOf } from "./riverCourse";

const round = (n: number) => Math.round(n * 100) / 100;

/** Land is every terrain but open water, river and coast; the ground draws those as water. */
export const isLandTerrain = (terrain: TerrainType): boolean =>
  terrain !== TerrainType.Water && terrain !== TerrainType.River && terrain !== TerrainType.Coast;

/** One letter per tile, as in the demo's rows: sea, land, the two with a ground of their own (desert, tundra) and the three that tint it. */
const SEA = "~";
const LAND = "g";
const DESERT = "e";
const TUNDRA = "u";
const LETTER: Partial<Record<TerrainType, string>> = {
  [TerrainType.Desert]: DESERT,
  [TerrainType.Tundra]: TUNDRA,
  [TerrainType.Mountains]: "m",
  [TerrainType.BarrenHills]: "h",
  [TerrainType.HardwoodForest]: "f",
};
const TINT: Readonly<Record<string, GroundTint["kind"]>> = { m: "rock", h: "hills", f: "wood" };

/**
 * The map's land and water pattern as a string, rows joined by "/". The ground is built from this alone, so it is
 * the same after any change that does not change a tile's land (an End Turn makes a new
 * `game.map` every turn).
 */
export function groundSignature(tiles: readonly (readonly Pick<Tile, "terrain">[])[]): string {
  return tiles
    .map((row) =>
      row
        .map(({ terrain }) => LETTER[terrain] ?? (isLandTerrain(terrain) ? LAND : SEA))
        .join("")
    )
    .join("/");
}

export interface GroundBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** FR-1650: all the sand (or snow) of the map as one area, drawn through one mask. */
export interface GroundArea {
  kind: "desert" | "tundra";
  /** The tiles' own squares, and small lobes over their edges, so the area's outline follows no tile. */
  cells: GroundBox[];
  lobes: { x: number; y: number; r: number }[];
}

/** FR-1650: a tile whose ground is tinted by what stands on it; the tints melt into each other and the grass. */
export interface GroundTint extends GroundBox {
  kind: "rock" | "hills" | "wood";
}

export interface GroundMask {
  name: "shallows" | "sand" | "land";
  /** How far the land is dilated before the blur, in px (0: the land itself). */
  expansion: number;
}

export interface GroundLayout {
  width: number;
  height: number;
  /** One square per land tile on the brick grid; the masks are drawn from these. */
  cells: GroundBox[];
  /** The desert and the tundra, each one area of its base texture; only those the map has. */
  areas: GroundArea[];
  tints: GroundTint[];
  masks: readonly GroundMask[];
  /** The masks' blur (feGaussianBlur stdDeviation), then a steep alpha ramp rounds the blurred edge. */
  blur: number;
  alphaSlope: number;
  alphaIntercept: number;
  /** The filters' and masks' region: the map plus two tiles each side, so the blur is not cut at the edge. */
  region: GroundBox;
}

/**
 * The shoreline's geometry for a `groundSignature`: the demo's formulas (tile origin col * 42 + (row % 2) * 21, masks
 * dilated by 0.16 and 0.075 of a tile, blurred by a 6.5th of a tile, alpha ramp 7x - 3), without the demo's edge
 * extension: the demo is a crop of a larger map, the game's map is whole.
 */
export function shorelineLayout(signature: string, tileSize: number = TILE_PX): GroundLayout {
  const rows = signature.split("/");
  const columns = rows[0]?.length ?? 0;
  const origin = (column: number, row: number) => ({ x: column * tileSize + (row % 2) * (tileSize / 2), y: row * tileSize });
  const cells: GroundBox[] = [];
  const areas = new Map<string, GroundArea>();
  const tints: GroundTint[] = [];
  rows.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === SEA) return;
      const { x: left, y: top } = origin(x, y);
      cells.push({ x: left, y: top, width: tileSize, height: tileSize });
      if (cell === DESERT || cell === TUNDRA) {
        const area = areas.get(cell) ?? { kind: cell === DESERT ? "desert" : "tundra", cells: [], lobes: [] };
        areas.set(cell, area);
        area.cells.push({ x: left, y: top, width: tileSize, height: tileSize });
        const pen = penOf(`ground:${x}-${y}`);
        // Eight lobes round the tile, each a different size and a different way out
        for (let i = 0; i < 8; i++) {
          const angle = ((i + pen() * 0.4) / 8) * 2 * Math.PI;
          const reach = tileSize * (0.5 + pen() * 0.09);
          area.lobes.push({
            x: round(left + tileSize / 2 + Math.cos(angle) * reach),
            y: round(top + tileSize / 2 + Math.sin(angle) * reach),
            r: round(tileSize * (0.17 + pen() * 0.09)),
          });
        }
      }
      const kind = TINT[cell];
      if (kind) tints.push({ kind, x: left, y: top, width: tileSize, height: tileSize });
    });
  });
  const width = columns * tileSize + tileSize / 2;
  const height = rows.length * tileSize;
  const padding = tileSize * 2;
  return {
    width,
    height,
    cells,
    areas: [...areas.values()],
    tints,
    masks: [
      { name: "shallows", expansion: tileSize * 0.16 },
      { name: "sand", expansion: tileSize * 0.075 },
      { name: "land", expansion: 0 },
    ],
    blur: tileSize / 6.5,
    alphaSlope: 7,
    alphaIntercept: -3,
    region: { x: -padding, y: -padding, width: width + padding * 2, height: height + padding * 2 },
  };
}
