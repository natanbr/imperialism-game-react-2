// View helpers for the map's border lines: Great Power territory (FR-087), provinces and minor nations
// (FR-153). Pixel geometry, not game rules.
import type { GameMap } from "@/types/Map";
import type { MinorNation } from "@/types/MinorNation";
import type { Nation } from "@/types/Nation";
import type { Province } from "@/types/Province";
import type { Tile } from "@/types/Tile";
import { nationColor, TILE_PX } from "@/styles/theme";

/** One side of a tile on the 42 px grid, and the tile across it (null at the map's edge). */
interface TileSide {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  neighbour: { x: number; y: number } | null;
}

export interface BorderSegment extends TileSide {
  /** The owned tile this side belongs to. */
  tileId: string;
  nationId: string;
  color: string;
}

export interface ProvinceBorderSegment extends TileSide {
  tileId: string;
  /** The country that holds the provinces on both sides. */
  ownerId: string;
  neighbour: { x: number; y: number };
}

export interface MinorBorderSegment extends TileSide {
  tileId: string;
  minorId: string;
}

/**
 * The six sides of a tile. Rows are a brick pattern (odd rows shifted half a tile right), so a tile's
 * six neighbours are its six sides: left, right, and the left and right halves of its top and bottom.
 * The same neighbours as `getNeighborCoords` in engine/map/mapHelpers.ts.
 */
export function sidesOf(map: GameMap, tile: Tile, tilePx: number): TileSide[] {
  const { cols, rows } = map.config;
  const half = tilePx / 2;
  const odd = tile.y % 2 === 1;
  const left = tile.x * tilePx + (odd ? half : 0);
  const top = tile.y * tilePx;
  const right = left + tilePx;
  const bottom = top + tilePx;
  const mid = left + half;
  // Above and below: on an odd row the left half meets column x, on an even row column x - 1.
  const l = odd ? tile.x : tile.x - 1;
  const r = l + 1;
  const sides: [number, number, number, number, number, number][] = [
    [tile.x - 1, tile.y, left, top, left, bottom],
    [tile.x + 1, tile.y, right, top, right, bottom],
    [l, tile.y - 1, left, top, mid, top],
    [r, tile.y - 1, mid, top, right, top],
    [l, tile.y + 1, left, bottom, mid, bottom],
    [r, tile.y + 1, mid, bottom, right, bottom],
  ];
  return sides.map(([nx, ny, x1, y1, x2, y2]) => {
    const onMap = nx >= 0 && nx < cols && ny >= 0 && ny < rows;
    return { x1, y1, x2, y2, neighbour: onMap ? { x: nx, y: ny } : null };
  });
}

/** The sides of each owned tile that face another owner, no owner or the map's edge. */
export function territoryBorderSegments(map: GameMap, nations: readonly Nation[], tilePx = TILE_PX): BorderSegment[] {
  const segments: BorderSegment[] = [];
  for (const row of map.tiles) {
    for (const tile of row) {
      const owner = tile.ownerNationId;
      if (!owner) continue;
      // By the owner's palette slot, not its place in `nations` (FR-097).
      const color = nationColor(nations.find((n) => n.id === owner)?.colorSlot);
      for (const side of sidesOf(map, tile, tilePx)) {
        if (side.neighbour && map.tiles[side.neighbour.y][side.neighbour.x].ownerNationId === owner) continue;
        segments.push({ ...side, tileId: tile.id, nationId: owner, color });
      }
    }
  }
  return segments;
}

/** The owner of each province, for the tiles' `provinceId`. */
const ownersOf = (provinces: readonly Province[]) => new Map(provinces.map((p) => [p.id, p.ownerId]));

/**
 * The sides between two provinces of the same owner (FR-153 b), each side once: drawn from the tile
 * whose province id sorts first. Sides between two owners are the territory and minor borders.
 */
export function provinceBorderSegments(map: GameMap, provinces: readonly Province[], tilePx = TILE_PX): ProvinceBorderSegment[] {
  const owners = ownersOf(provinces);
  const segments: ProvinceBorderSegment[] = [];
  for (const row of map.tiles) {
    for (const tile of row) {
      const province = tile.provinceId;
      const owner = province ? owners.get(province) : undefined;
      if (!province || !owner) continue;
      for (const side of sidesOf(map, tile, tilePx)) {
        if (!side.neighbour) continue;
        const other = map.tiles[side.neighbour.y][side.neighbour.x].provinceId;
        if (!other || other <= province || owners.get(other) !== owner) continue;
        segments.push({ ...side, neighbour: side.neighbour, tileId: tile.id, ownerId: owner });
      }
    }
  }
  return segments;
}

/**
 * The sides of each minor nation's land that face the sea, another country or the map's edge
 * (FR-153 c). A tile belongs to the owner of its province (a minor's tiles have no `ownerNationId`).
 */
export function minorBorderSegments(
  map: GameMap,
  provinces: readonly Province[],
  minorNations: readonly MinorNation[],
  tilePx = TILE_PX
): MinorBorderSegment[] {
  const owners = ownersOf(provinces);
  const minors = new Set(minorNations.map((m) => m.id));
  const countryAt = (tile: Tile) => (tile.provinceId ? owners.get(tile.provinceId) : undefined);
  const segments: MinorBorderSegment[] = [];
  for (const row of map.tiles) {
    for (const tile of row) {
      const minorId = countryAt(tile);
      if (!minorId || !minors.has(minorId)) continue;
      for (const side of sidesOf(map, tile, tilePx)) {
        if (side.neighbour && countryAt(map.tiles[side.neighbour.y][side.neighbour.x]) === minorId) continue;
        segments.push({ ...side, tileId: tile.id, minorId });
      }
    }
  }
  return segments;
}

/** How far from a corner a border line starts to turn, as a part of the shorter side meeting there (FR-1650). */
const TURN = 0.5;

interface Point {
  x: number;
  y: number;
}

/**
 * The sides joined end to end into lines: closed ones, and open ones between two places where not exactly two sides meet.
 * Each side is used once.
 */
function linesOf(segments: readonly TileSide[]): { points: Point[]; closed: boolean }[] {
  const key = (p: Point) => `${p.x},${p.y}`;
  const sides = segments.map((s) => [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }] as const);
  const at = new Map<string, number[]>();
  sides.forEach((ends, i) => ends.forEach((p) => at.set(key(p), [...(at.get(key(p)) ?? []), i])));
  const used = new Set<number>();
  const runsOn = (p: Point) => at.get(key(p))!.length === 2;
  const follow = (first: number, from: Point): Point[] => {
    const points = [from];
    for (let i: number | undefined = first; i !== undefined && !used.has(i); ) {
      used.add(i);
      const last = points[points.length - 1];
      const next: Point = key(sides[i][0]) === key(last) ? sides[i][1] : sides[i][0];
      points.push(next);
      i = runsOn(next) ? at.get(key(next))!.find((j) => !used.has(j)) : undefined;
    }
    return points;
  };
  const lines: { points: Point[]; closed: boolean }[] = [];
  sides.forEach((ends, i) => {
    const open = ends.find((p) => !runsOn(p));
    if (open && !used.has(i)) lines.push({ points: follow(i, open), closed: false });
  });
  sides.forEach((ends, i) => {
    if (!used.has(i)) lines.push({ points: follow(i, ends[0]).slice(0, -1), closed: true });
  });
  return lines;
}

/** FR-1650: the sides as one SVG path of lines that turn round their corners, as the shore under them does. */
function pathOf(segments: readonly TileSide[]): string {
  const straight = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - b.y) === (b.y - a.y) * (c.x - b.x);
  return linesOf(segments).map(({ points, closed }) => {
    const n = points.length;
    const corners = points.filter((p, i) => (!closed && (i === 0 || i === n - 1)) || !straight(points[(i + n - 1) % n], p, points[(i + 1) % n]));
    const m = corners.length;
    /** The point on the way from corner `p` to corner `q` where the line turns. */
    const towards = (p: Point, q: Point, reach: number) => {
      const f = reach / Math.hypot(q.x - p.x, q.y - p.y);
      return `${p.x + (q.x - p.x) * f} ${p.y + (q.y - p.y) * f}`;
    };
    const turns = corners.map((p, i) => {
      if (!closed && (i === 0 || i === m - 1)) return { from: `${p.x} ${p.y}`, d: "" };
      const [before, after] = [corners[(i + m - 1) % m], corners[(i + 1) % m]];
      const reach = TURN * Math.min(Math.hypot(before.x - p.x, before.y - p.y), Math.hypot(after.x - p.x, after.y - p.y), TILE_PX / 2);
      return { from: towards(p, before, reach), d: `Q${p.x} ${p.y} ${towards(p, after, reach)}` };
    });
    return `M${turns[0].from}${turns[0].d}${turns.slice(1).map((t) => `L${t.from}${t.d}`).join("")}${closed ? "Z" : ""}`;
  }).join("");
}

/** Segments grouped by a key, in the order each key first appears. */
function groupBy<T>(segments: readonly T[], key: (s: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const s of segments) {
    const k = key(s);
    const group = groups.get(k);
    if (group) group.push(s);
    else groups.set(k, [s]);
  }
  return [...groups];
}

/** One SVG path per nation, round all its land. */
export function borderPaths(segments: readonly BorderSegment[]): { nationId: string; color: string; d: string }[] {
  return groupBy(segments, (s) => s.nationId).map(([nationId, parts]) => ({ nationId, color: parts[0].color, d: pathOf(parts) }));
}

/** One dotted path per owner of several provinces. */
export function provinceBorderPaths(segments: readonly ProvinceBorderSegment[]): { ownerId: string; d: string }[] {
  return groupBy(segments, (s) => s.ownerId).map(([ownerId, parts]) => ({ ownerId, d: pathOf(parts) }));
}

/** One dashed path per minor nation, in the order of `minorNations`. */
export function minorBorderPaths(segments: readonly MinorBorderSegment[], minorNations: readonly MinorNation[]): { minorId: string; d: string }[] {
  const groups = new Map(groupBy(segments, (s) => s.minorId));
  return minorNations.filter((m) => groups.has(m.id)).map((m) => ({ minorId: m.id, d: pathOf(groups.get(m.id)!) }));
}
