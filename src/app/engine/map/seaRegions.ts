import type { GameMap } from "@/types/Map";
import type { Tile } from "@/types/Tile";
import { getAdjacentTiles, isOcean } from "./mapHelpers";

/**
 * FR-696: the named sea regions of a map, the original's "sea zones" as a name and a place on the map (rules 08 §5,
 * 11 §5.3: "Force currently located in [sea zone]"). A view of the water only: no rule reads them. Squadrons still
 * sail to a coast's approach (one per connected sea, engine/navy/approaches.ts), so no saved game, digest or protected
 * result changes. The split is a pure function of the land and water pattern, the same for every viewer and turn.
 */
export interface SeaRegion {
  /** The compass part's key and the region's first tile in row then column order: "n:3-0". */
  id: string;
  name: string;
  /** Row then column order. */
  tileIds: string[];
  /** Where the name is written: the tile nearest the region's middle, preferring one with water left and right. */
  labelTileId: string;
}

export interface SeaRegions {
  regions: SeaRegion[];
  /** Every ocean tile's region id. */
  regionOf: ReadonlyMap<string, string>;
}

/** A region smaller than this joins the neighbouring region it shares the most sides with. */
export const MIN_SEA_REGION_TILES = 6;

/**
 * The nine compass parts of the map, each with its anchor (a fraction of the map's width and height) and name. Names are
 * the remake's own (assumed: the original's real-world sea names do not fit generated land).
 */
export const SEA_PARTS = [
  { key: "nw", at: [0, 0], name: "Northwest Gulf" },
  { key: "n", at: [0.5, 0], name: "Northern Sea" },
  { key: "ne", at: [1, 0], name: "Northeast Gulf" },
  { key: "w", at: [0, 0.5], name: "Western Ocean" },
  { key: "c", at: [0.5, 0.5], name: "Middle Sea" },
  { key: "e", at: [1, 0.5], name: "Eastern Ocean" },
  { key: "sw", at: [0, 1], name: "Southwest Gulf" },
  { key: "s", at: [0.5, 1], name: "Southern Sea" },
  { key: "se", at: [1, 1], name: "Southeast Gulf" },
] as const;

/** A tile's centre in tile units, odd rows shifted half a tile as the map draws them. */
const centreOf = (t: Tile) => ({ x: t.x + (t.y % 2 === 1 ? 1 : 0.5), y: t.y + 0.5 });
const rowThenColumn = (a: Tile, b: Tile) => a.y - b.y || a.x - b.x;

function nearestPart(map: GameMap, tile: Tile): number {
  const { cols, rows } = map.config;
  const c = centreOf(tile);
  let best = 0;
  let bestDistance = Infinity;
  SEA_PARTS.forEach((part, i) => {
    const d = Math.hypot(c.x - part.at[0] * (cols + 0.5), c.y - part.at[1] * rows);
    if (d < bestDistance - 1e-9) [best, bestDistance] = [i, d];
  });
  return best;
}

interface Piece {
  part: number;
  tiles: Tile[];
}

const cache = new WeakMap<GameMap, SeaRegions>();

export function seaRegionsOf(map: GameMap): SeaRegions {
  const cached = cache.get(map);
  if (cached) return cached;
  const ocean = map.tiles.flat().filter(isOcean).sort(rowThenColumn);
  const part = new Map(ocean.map((t) => [t.id, nearestPart(map, t)]));

  // Connected pieces of one compass part (water joins water only, so a piece never crosses land)
  const pieceOf = new Map<string, Piece>();
  const pieces: Piece[] = [];
  for (const first of ocean) {
    if (pieceOf.has(first.id)) continue;
    const piece: Piece = { part: part.get(first.id)!, tiles: [first] };
    pieceOf.set(first.id, piece);
    for (let i = 0; i < piece.tiles.length; i++) {
      const t = piece.tiles[i];
      for (const n of getAdjacentTiles(map, t.x, t.y)) {
        if (isOcean(n) && !pieceOf.has(n.id) && part.get(n.id) === piece.part) {
          pieceOf.set(n.id, piece);
          piece.tiles.push(n);
        }
      }
    }
    pieces.push(piece);
  }

  // Small pieces join the neighbour they share the most sides with, smallest first; an isolated small lake stays
  for (;;) {
    const small = pieces
      .filter((p) => p.tiles.length < MIN_SEA_REGION_TILES)
      .map((p) => {
        const shared = new Map<Piece, number>();
        for (const t of p.tiles) {
          for (const n of getAdjacentTiles(map, t.x, t.y)) {
            const other = pieceOf.get(n.id);
            if (other && other !== p) shared.set(other, (shared.get(other) ?? 0) + 1);
          }
        }
        const into = [...shared].sort(([a, x], [b, y]) => y - x || b.tiles.length - a.tiles.length || rowThenColumn(a.tiles[0], b.tiles[0]))[0]?.[0];
        return { p, into };
      })
      .filter((s) => s.into)
      .sort((a, b) => a.p.tiles.length - b.p.tiles.length || rowThenColumn(a.p.tiles[0], b.p.tiles[0]));
    if (small.length === 0) break;
    const { p, into } = small[0];
    for (const t of p.tiles) pieceOf.set(t.id, into!);
    into!.tiles.push(...p.tiles);
    into!.tiles.sort(rowThenColumn);
    pieces.splice(pieces.indexOf(p), 1);
  }

  // A name used twice: the largest keeps it, the others are "Lesser", numbered from the third
  const ordered = [...pieces].sort((a, b) => b.tiles.length - a.tiles.length || rowThenColumn(a.tiles[0], b.tiles[0]));
  const uses = new Map<string, number>();
  const nameOf = new Map<Piece, string>();
  const ROMAN = ["", "", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  for (const p of ordered) {
    const base = SEA_PARTS[p.part].name;
    const n = uses.get(base) ?? 0;
    uses.set(base, n + 1);
    // The second is "Lesser", the third "Lesser … II" and so on, so no two regions share a name
    nameOf.set(p, n === 0 ? base : `Lesser ${base}${n > 1 ? ` ${ROMAN[n] ?? n}` : ""}`);
  }

  const regions = pieces
    .sort((a, b) => rowThenColumn(a.tiles[0], b.tiles[0]))
    .map((p): SeaRegion => {
      const ids = new Set(p.tiles.map((t) => t.id));
      const mid = p.tiles.reduce((s, t) => ({ x: s.x + centreOf(t).x / p.tiles.length, y: s.y + centreOf(t).y / p.tiles.length }), { x: 0, y: 0 });
      const roomy = (t: Tile) => ids.has(`${t.x - 1}-${t.y}`) && ids.has(`${t.x + 1}-${t.y}`);
      const label = [...p.tiles].sort((a, b) =>
        Number(roomy(b)) - Number(roomy(a)) ||
        Math.hypot(centreOf(a).x - mid.x, centreOf(a).y - mid.y) - Math.hypot(centreOf(b).x - mid.x, centreOf(b).y - mid.y) ||
        rowThenColumn(a, b))[0];
      return { id: `${SEA_PARTS[p.part].key}:${p.tiles[0].id}`, name: nameOf.get(p)!, tileIds: p.tiles.map((t) => t.id), labelTileId: label.id };
    });
  const regionOf = new Map<string, string>();
  for (const r of regions) for (const id of r.tileIds) regionOf.set(id, r.id);
  const result = { regions, regionOf };
  cache.set(map, result);
  return result;
}

/** The sea region of an ocean tile; undefined on land. */
export function seaRegionAt(map: GameMap, tileId: string): SeaRegion | undefined {
  const { regions, regionOf } = seaRegionsOf(map);
  const id = regionOf.get(tileId);
  return id === undefined ? undefined : regions.find((r) => r.id === id);
}
