// View geometry of the map's land (FR-1650 to FR-1653, owner 2026-12-28: look 1, "one continuous map"): what stands on each
// tile whatever is built there, as pictures at a place, not one picture boxed in each tile. Pixel geometry only.
import type { GameMap } from "@/types/Map";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import { TILE_PX } from "@/styles/theme";
import { LAND_UNIT as U, landSprite } from "./landSprites";
import { penOf, type RiverDrawing } from "./riverCourse";

/** One picture on the land: its sprite, its box in px, and the tile it belongs to. */
export interface LandPiece {
  sprite: string;
  tileId: string;
  left: number;
  top: number;
  width: number;
  flip: boolean;
}

/** FR-1652: the ploughed earth or mown grass under a farm or an orchard, as SVG paths under the rivers. */
export interface LandParcel {
  tileId: string;
  kind: "farm" | "orchard";
  /** The parcel's outline and its furrows or mown rows. */
  outline: string;
  rows: string;
  /** A farm's one ploughed strip, on two farms of three: its outline and its furrows. */
  plough?: { outline: string; furrows: string };
}

export interface LandDrawing {
  parcels: LandParcel[];
  /** Back to front. */
  pieces: LandPiece[];
}

/** The pictures drawn whole: how far below the tile's centre their foot stands, in tiles. */
const WHOLE: Partial<Record<TerrainType, { sprite: string; foot: number }>> = {
  [TerrainType.Mountains]: { sprite: "mountains", foot: 0.42 },
  [TerrainType.BarrenHills]: { sprite: "barren-hills", foot: 0.34 },
  [TerrainType.FertileHills]: { sprite: "fertile-hills", foot: 0.34 },
  [TerrainType.HardwoodForest]: { sprite: "hardwood-forest", foot: 0.4 },
  [TerrainType.ScrubForest]: { sprite: "scrub-forest", foot: 0.34 },
  [TerrainType.Plantation]: { sprite: "plantation", foot: 0.36 },
  [TerrainType.HorseRanch]: { sprite: "horse-ranch", foot: 0.4 },
  [TerrainType.Swamp]: { sprite: "swamp", foot: 0.34 },
  [TerrainType.Desert]: { sprite: "desert", foot: 0.26 },
  [TerrainType.Tundra]: { sprite: "tundra", foot: 0.32 },
  [TerrainType.DryPlains]: { sprite: "dry-plains", foot: 0.3 },
};

/** FR-1651: the lands that join into one range or wood, and the size of the picture on the seam between two tiles. */
const JOINED: Partial<Record<TerrainType, number>> = {
  [TerrainType.Mountains]: 0.9,
  [TerrainType.HardwoodForest]: 0.86,
  [TerrainType.BarrenHills]: 0.86,
};

/**
 * FR-1653: beside a river the same picture taken apart, each part at its size on the other tiles: the parts, where they
 * stand from the tile's centre, how far from the water they keep and how tall they are, all in 128ths of a tile.
 */
interface Apart {
  sprites: string[];
  at: readonly (readonly [number, number])[];
  clear: number;
  tall: number;
}
const some = (name: string, n: number) => Array.from({ length: n }, (_, i) => `${name}-${i + 1}`);
const APART: Partial<Record<TerrainType, Apart>> = {
  [TerrainType.Plantation]: { sprites: some("cotton", 3), at: [[-26, -4], [24, -10], [4, 30]], clear: 28, tall: 0 },
  [TerrainType.HardwoodForest]: { sprites: some("tree", 5), at: [[-32, 0], [4, -16], [34, 2], [-6, 32]], clear: 34, tall: 42 },
  [TerrainType.ScrubForest]: { sprites: some("bush", 3), at: [[-28, 6], [22, -12], [8, 24]], clear: 26, tall: 0 },
  [TerrainType.HorseRanch]: { sprites: some("horse", 2), at: [[-24, -2], [26, 24]], clear: 32, tall: 0 },
};
/** FR-1659: the herds that get a barn. They graze round its place, kept free from the first turn: where each one's feet are. */
const CATTLE: Apart = { sprites: some("cow", 2), at: [[-40, 32], [18, 10]], clear: 24, tall: 0 };
const FLOCK: Apart = { sprites: some("sheep", 3), at: [[-42, 36], [-16, 2], [36, 10]], clear: 24, tall: 0 };
/** The largest barn's box over the middle of its foot. */
const BARN = { width: 74, height: 42 };
/** The lands on which nothing is ever built. */
const UNBUILT: ReadonlySet<TerrainType> = new Set([TerrainType.Water, TerrainType.River, TerrainType.Coast, TerrainType.DryPlains, TerrainType.HorseRanch]);
/** A river this near a tile's centre is "beside" it. */
const BESIDE = 60;

const isPasture = (t: Tile) => t.terrain === TerrainType.FertileHills && t.resource?.type === ResourceType.Wool;

/** A town seat or a capital: its town is the tile's picture, no land picture stands there. */
const isBuiltOver = (t: Tile, seats: ReadonlySet<string>) =>
  seats.has(t.id) || t.terrain === TerrainType.Town || t.terrain === TerrainType.Capital;

/**
 * FR-1650: what the land drawing reads: each tile's terrain, whether its hills are a wool pasture, and the town seats.
 * Nothing that is built, found or ordered is in it, so the land under a tile never changes.
 */
export const landSignature = (map: GameMap, seats: ReadonlySet<string>): string =>
  map.tiles.map((row) => row.map((t) => (isBuiltOver(t, seats) ? "#" : isPasture(t) ? "pasture" : t.terrain)).join(",")).join("/");

/** The distance from a point (in units) to the nearest river line, by a grid of the lines' points; Infinity far from all. */
function riverDistance(rivers: readonly RiverDrawing[], tile: number): (x: number, y: number) => number {
  const cells = new Map<string, { x: number; y: number }[]>();
  const k = U / tile;
  for (const { lines } of rivers) for (const p of lines.flat()) {
    const at = { x: p.x * k, y: p.y * k };
    const key = `${Math.floor(at.x / U)},${Math.floor(at.y / U)}`;
    const cell = cells.get(key);
    if (cell) cell.push(at);
    else cells.set(key, [at]);
  }
  if (cells.size === 0) return () => Infinity;
  return (x, y) => {
    const [cx, cy] = [Math.floor(x / U), Math.floor(y / U)];
    let d = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const p of cells.get(`${cx + i},${cy + j}`) ?? []) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
    }
    return d;
  };
}

/** The nearest place to (x, y) that stands `clear` units off the water, its top too when it is `tall`. */
function offTheWater(water: (x: number, y: number) => number, x: number, y: number, clear: number, tall: number): [number, number] {
  const dry = (px: number, py: number) => water(px, py - 8) > clear && (tall === 0 || water(px, py - tall) > clear * 0.75);
  if (dry(x, y)) return [x, y];
  for (let r = 6; r < 84; r += 6) for (let a = 0; a < 6.28; a += 0.4) {
    const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8];
    if (dry(px, py)) return [px, py];
  }
  return [x, y];
}

interface Box { left: number; right: number; top: number; bottom: number }
/** The box of a picture standing with the middle of its foot on (x, y). */
const standing = (x: number, y: number, width: number, height: number): Box => ({ left: x - width / 2, right: x + width / 2, top: y - height, bottom: y });
const apartFrom = (a: Box, b: Box) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;

const centre = (t: { x: number; y: number }) => ({ x: (t.x + (t.y % 2) / 2 + 0.5) * U, y: (t.y + 0.5) * U });

// ---- farms and orchards (FR-1652)
/** A parcel's two half sides, lying askew as the pack's own fields do. */
const LONG = [37, -20.5] as const;
const ACROSS = [35, 21] as const;
/** The strips of the three farm patterns: ripe, green or ploughed. */
const FARM_STRIPS = [["ripe", "green", "ripe"], ["green", "ripe", "ploughed"], ["ripe", "ploughed", "green"]] as const;
const farmStrips = (t: Tile) => FARM_STRIPS[(t.x * 2 + t.y) % 3];
/** Where strip `i` of a farm lies from its tile's centre. */
const stripAt = (i: number) => [(i - 1) * 24, 8 + (i - 1) * 14.4] as const;

function parcelOf(t: Tile, tile: number): LandParcel {
  const pen = penOf(`parcel:${t.id}`);
  const k = tile / U;
  const c = centre(t);
  const pt = (x: number, y: number) => `${Math.round(x * k * 100) / 100},${Math.round(y * k * 100) / 100}`;
  type V = readonly [number, number];
  const sides = (x: number, y: number, u: V, v: V) => {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + u[0] * a + v[0] * b, y + u[1] * a + v[1] * b]);
    // Each side drawn by hand, a little off the ruler, and never over the shore of a coast tile
    const inTile = (px: number) => Math.max(c.x - 62, Math.min(c.x + 62, px));
    const points = corners.flatMap((p, i) => {
      const q = corners[(i + 1) % 4];
      return Array.from({ length: 6 }, (_, s) => pt(inTile(p[0] + ((q[0] - p[0]) * s) / 6 + pen() * 1.6), p[1] + ((q[1] - p[1]) * s) / 6 + pen() * 1.6));
    });
    return `M${points.join("L")}Z`;
  };
  const rows = (x: number, y: number, u: V, v: V, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const f = ((i + 0.5) / n) * 2 - 1;
      const [mx, my] = [x + v[0] * f, y + v[1] * f];
      return `M${pt(mx - u[0] * 0.96, my - u[1] * 0.96)}L${pt(mx + u[0] * 0.96, my + u[1] * 0.96)}`;
    }).join("");
  if (t.terrain === TerrainType.Orchard) {
    const [u, v]: [V, V] = [[40, -22], [33, 20]];
    return { tileId: t.id, kind: "orchard", outline: sides(c.x, c.y + 6, u, v), rows: rows(c.x, c.y + 6, u, v, 3) };
  }
  const u: V = [LONG[0] * 1.1, LONG[1] * 1.1];
  const v: V = [ACROSS[0] * 1.1, ACROSS[1] * 1.1];
  const strip = farmStrips(t).indexOf("ploughed" as never);
  const [sx, sy] = stripAt(strip);
  const bed: V = [10.5, 6.3];
  return {
    tileId: t.id,
    kind: "farm",
    outline: sides(c.x, c.y + 8, u, v),
    rows: rows(c.x, c.y + 8, u, v, 7),
    ...(strip >= 0 && { plough: { outline: sides(c.x + sx, c.y + sy, LONG, bed), furrows: rows(c.x + sx, c.y + sy, LONG, bed, 6) } }),
  };
}

/**
 * FR-1650 to FR-1653: the whole land. `seats` are the town seats (their towns are drawn by the tiles). The same map gives
 * the same drawing: every choice is drawn from the tile ids.
 */
export function landDrawing(map: GameMap, rivers: readonly RiverDrawing[], seats: ReadonlySet<string>, tile: number = TILE_PX): LandDrawing {
  const water = riverDistance(rivers, tile);
  const k = tile / U;
  const parcels: LandParcel[] = [];
  const placed: (LandPiece & { foot: number })[] = [];
  const kindOf = (t: Tile) => (isPasture(t) ? "pasture" : t.terrain);

  for (const t of map.tiles.flat()) {
    if (isBuiltOver(t, seats)) continue;
    const c = centre(t);
    /** A picture standing with the middle of its foot on (x, y). */
    const put = (sprite: string, x: number, y: number, size = 1, flip = false) => {
      const s = landSprite(sprite);
      const width = s.width * size;
      placed.push({
        sprite, tileId: t.id, flip, foot: y,
        left: Math.round((x - width / 2) * k * 100) / 100, top: Math.round((y - s.height * size) * k * 100) / 100, width: Math.round(width * k * 100) / 100,
      });
    };
    const pen = penOf(`land:${t.id}`);
    const beside = water(c.x, c.y) < BESIDE;

    if (t.terrain === TerrainType.Farm) {
      parcels.push(parcelOf(t, tile));
      farmStrips(t).forEach((strip, i) => {
        if (strip === "ploughed") return;
        const [dx, dy] = stripAt(i);
        const slide = beside
          // The bed slides along its rows until it is clear of the water; one with no room left is not sown
          ? [0, -14, 14, -26, 26, -38, 38].find((f) => [-1, 0, 1].every((e) => water(c.x + dx + f + e * 24, c.y + dy - f * 0.55 - e * 13) > 17))
          : 0;
        if (slide !== undefined) put(`bed-${strip}-${((t.x + i) % 2) + 1}`, c.x + dx + slide, c.y + dy - slide * 0.55 + 23);
      });
      continue;
    }
    if (t.terrain === TerrainType.Orchard) {
      parcels.push(parcelOf(t, tile));
      [-1, 0, 1].forEach((j) => [-1.5, -0.5, 0.5, 1.5].forEach((i, n) => {
        const [x, y] = [c.x + i * 25 + j * 21, c.y + 13 - i * 13.8 + j * 13.5];
        if (water(x, y - 6) > 17 && water(x, y - 22) > 15) put(`apple-${((n + (j + 1) * 2) % 5) + 1}`, x, y);
      }));
      continue;
    }
    const herd = isPasture(t) ? FLOCK : t.terrain === TerrainType.OpenRange ? CATTLE : undefined;
    if (herd) {
      // Its own barn's place, and those of the tiles around: beside a river a farm's barn may step over to this tile
      const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => map.tiles[t.y + dy]?.[t.x + dx]));
      const taken = around.filter((n) => n && !isBuiltOver(n, seats) && !UNBUILT.has(n.terrain)).map((n) => {
        const { x, y } = buildingPlace(n, water);
        return standing(x, y, BARN.width, BARN.height);
      });
      herd.at.forEach(([dx, dy], i) => {
        const s = landSprite(herd.sprites[i]);
        // The nearest dry place on the tile clear of the barn and the others; an animal with no room left is not drawn
        for (let step = 0; step < 16 * 16; step++) {
          const [far, turn] = [Math.ceil(step / 16) * 6, ((step % 16) / 16) * 2 * Math.PI];
          const [x, y] = [c.x + dx + Math.cos(turn) * far, c.y + dy + Math.sin(turn) * far];
          const box = standing(x, y, s.width, s.height);
          if (Math.abs(x - c.x) > 44 || Math.abs(y - c.y - 14) > 46 || water(x, y - 8) <= herd.clear) continue;
          if (!taken.every((other) => apartFrom(box, other))) continue;
          taken.push(box);
          put(herd.sprites[i], x, y);
          break;
        }
      });
      continue;
    }
    const whole = WHOLE[t.terrain];
    if (!whole) continue;
    const apart = APART[t.terrain];
    const foot = c.y + whole.foot * U;
    if (beside && apart) {
      apart.at.forEach(([dx, dy], i) => {
        const [x, y] = offTheWater(water, c.x + dx, c.y + dy + 12, apart.clear, apart.tall);
        put(apart.sprites[i % apart.sprites.length], x, y);
      });
    } else if (!(beside && t.terrain === TerrainType.DryPlains)) {
      put(whole.sprite, c.x, foot, 1, JOINED[t.terrain] !== undefined && t.terrain !== TerrainType.BarrenHills && pen() < -0.1);
    }
    // FR-1651: one range, one wood: a second picture on the seam to each like neighbour east and below (hills: east only)
    const size = JOINED[t.terrain];
    if (size === undefined) continue;
    const odd = t.y % 2;
    for (const [nx, ny] of [[t.x + 1, t.y], [t.x + odd, t.y + 1], [t.x + odd - 1, t.y + 1]]) {
      const n = map.tiles[ny]?.[nx];
      if (!n || kindOf(n) !== kindOf(t) || isBuiltOver(n, seats) || (t.terrain === TerrainType.BarrenHills && ny !== t.y)) continue;
      const o = centre(n);
      const [mx, my] = [(c.x + o.x) / 2, (c.y + o.y) / 2 + whole.foot * U];
      if (water(mx, my - 0.2 * U) < (t.terrain === TerrainType.HardwoodForest ? 62 : 46)) continue;
      put(whole.sprite, mx, my - (ny === t.y ? 0.07 * U : 0), size, pen() < 0);
    }
  }
  placed.sort((a, b) => a.foot - b.foot || a.left - b.left);
  return { parcels, pieces: placed.map(({ sprite, tileId, left, top, width, flip }) => ({ sprite, tileId, left, top, width, flip })) };
}

/** FR-1654: where a tile's buildings stand: the middle of their foot from the tile's centre, in tiles. */
const BUILDING_FOOT: Partial<Record<TerrainType, readonly [number, number]>> = {
  [TerrainType.Farm]: [0.28, -0.1],
  [TerrainType.Orchard]: [-0.16, -0.1],
  [TerrainType.Mountains]: [0, 0.48],
  [TerrainType.BarrenHills]: [0, 0.44],
  [TerrainType.Desert]: [0, 0.42],
  [TerrainType.Swamp]: [0, 0.42],
  [TerrainType.Tundra]: [0, 0.42],
};
const BUILDING_FOOT_ELSEWHERE = [0.16, 0.44] as const;

/** FR-1654: the middle of a building's foot from its tile's centre, in px, for a tile no river runs by. */
export const buildingFoot = (terrain: TerrainType, tile: number = TILE_PX): { x: number; y: number } => {
  const [x, y] = BUILDING_FOOT[terrain] ?? BUILDING_FOOT_ELSEWHERE;
  return { x: x * tile, y: y * tile };
};

/** Where a tile's building stands on the whole map, off the water, in 128ths of a tile. */
function buildingPlace(t: Tile, water: (x: number, y: number) => number): { x: number; y: number } {
  const c = centre(t);
  const at = buildingFoot(t.terrain, U);
  const [x, y] = offTheWater(water, c.x + at.x, c.y + at.y, 38, 34);
  return { x, y };
}

/**
 * FR-1653, FR-1654: the tiles whose buildings step off a river beside them, with the place of their foot from the tile's
 * centre in px, at their full size. Every other tile's stand at `buildingFoot`.
 */
export function buildingSteps(map: GameMap, rivers: readonly RiverDrawing[], tile: number = TILE_PX): Map<string, { x: number; y: number }> {
  const water = riverDistance(rivers, tile);
  const steps = new Map<string, { x: number; y: number }>();
  if (rivers.length === 0) return steps;
  for (const t of map.tiles.flat()) {
    if (t.terrain === TerrainType.Water) continue;
    const c = centre(t);
    if (water(c.x, c.y) > U) continue;
    const at = buildingFoot(t.terrain, U);
    const { x, y } = buildingPlace(t, water);
    if (x === c.x + at.x && y === c.y + at.y) continue;
    steps.set(t.id, { x: Math.round(((x - c.x) / U) * tile * 100) / 100, y: Math.round(((y - c.y) / U) * tile * 100) / 100 });
  }
  return steps;
}
