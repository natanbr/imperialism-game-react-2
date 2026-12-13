// View helper for the map's rivers (FR-871 to FR-873, replaces FR-732's pack pieces): each river as one thin, curving
// ink line on the ground. Pixel geometry only, no game rule: the engine keeps one `hasRiver` flag per tile.
import type { GameMap } from "@/types/Map";
import { TerrainType, type Tile } from "@/types/Tile";
import { TILE_PX } from "@/styles/theme";

interface P {
  x: number;
  y: number;
}

/**
 * One river as drawn: its course from the spring (or the foot of a mountain) to the shore, and the mouth that widens and
 * fades into the water beyond the shore.
 */
export interface RiverDrawing {
  /** The tile where the river meets the water (or, inland, the tile it was traced from): the drawing's key. */
  id: string;
  /** The river tiles the course runs through, downstream first; a tile past a mountain is not among them (FR-873). */
  tileIds: string[];
  /** The filled outline of the river's channels, spring to shore: a thin line that widens downstream (FR-871). */
  body: string;
  /** Each bank of the channels as an open line (the ink edge), no line across the shore or the spring. */
  banks: string;
  /** The mouth (FR-872): the channel widening from the shore into the water, and the line its fade runs along. */
  mouth?: { d: string; from: P; to: P };
  /** The tile ids, upstream end of each channel, that stop at a mountain's foot (FR-873). */
  stoppedAt: string[];
  /** FR-874: each channel's middle line, spring to shore, for the pack's white current strokes. */
  currents: string;
  /** FR-1313: each channel's middle line as points, spring to shore (the pictures beside it step aside). */
  lines: P[][];
  /** FR-874: each channel's spring, where the pack's spring picture stands, and the way the water leaves it (degrees, 0 = down). */
  springs: { x: number; y: number; angle: number }[];
}

/**
 * The pen's measures in px at 100% zoom (a tile is 42 px). FR-1313 (owner 2026-12-13 picked option A: "the pack river,
 * objects step aside"): the pack's river widening downstream, drawn under the tile pictures, which step off it.
 */
export const RIVER_PEN = {
  /** The water's width at the spring and at the shore (FR-874: the pack's river, inside its sand banks and ink edge). */
  springWidth: 4,
  shoreWidth: 9,
  /** A tributary's width where it joins. */
  branchWidth: 6.5,
  /** The mouth's width at its far end, and how far it reaches into the water, in tiles past the shore. */
  mouthWidth: 16,
  mouthReach: 0.6,
  /** The meander: its sideways swing and its wavelength along the course, in px. */
  meander: 1.5,
  wavelength: 17,
  /** How far a course bends off a hill's centre, in tiles (FR-873), and how far it stops into a mountain tile. */
  hillOffset: 0.42,
  mountainFoot: 0.12,
  /** The wander of each point inside a tile and along an edge, in tiles. */
  jitter: 0.1,
} as const;

/**
 * The six directions from a tile to its neighbours on the offset rows (odd rows shifted right half a tile), 0 east and
 * then clockwise, as the centre-to-centre step in tiles (the rail's, FR-570).
 */
const STEP: readonly (readonly [number, number])[] = [
  [1, 0], // E
  [0.5, 1], // SE
  [-0.5, 1], // SW
  [-1, 0], // W
  [-0.5, -1], // NW
  [0.5, -1], // NE
];
const opposite = (d: number) => (d + 3) % 6;

/** The neighbour's coordinates in direction `d` (the engine's brick adjacency, `getNeighborCoords`). */
function neighbourAt(x: number, y: number, d: number): [number, number] {
  const odd = y % 2 === 1;
  switch (d) {
    case 0: return [x + 1, y];
    case 1: return odd ? [x + 1, y + 1] : [x, y + 1];
    case 2: return odd ? [x, y + 1] : [x - 1, y + 1];
    case 3: return [x - 1, y];
    case 4: return odd ? [x, y - 1] : [x - 1, y - 1];
    default: return odd ? [x + 1, y - 1] : [x, y - 1];
  }
}

/** Water a river can run into: the sea, its coast, or a river drawn as water. */
const isOutlet = (tile: Tile): boolean =>
  tile.terrain === TerrainType.Water || tile.terrain === TerrainType.Coast || tile.terrain === TerrainType.River;
/** A land tile with a river: the tiles this helper draws. */
export const isRiverLand = (tile: Pick<Tile, "hasRiver" | "terrain">): boolean => !!tile.hasRiver && !isOutlet(tile as Tile);
const isMountain = (tile: Tile) => tile.terrain === TerrainType.Mountains;
const isHill = (tile: Tile) => tile.terrain === TerrainType.BarrenHills || tile.terrain === TerrainType.FertileHills;

/** A small seeded random source from a string (FNV-1a hash, then mulberry32): -1 to 1. Never Math.random. */
function penOf(id: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: P, k: number): P => ({ x: a.x * k, y: a.y * k });
const len = (a: P) => Math.hypot(a.x, a.y);
const unit = (a: P): P => {
  const l = len(a);
  return l === 0 ? { x: 0, y: 0 } : mul(a, 1 / l);
};
const perp = (a: P): P => ({ x: -a.y, y: a.x });
const round = (n: number) => Math.round(n * 100) / 100 + 0; // + 0 turns -0 into 0
const pt = (p: P) => `${round(p.x)},${round(p.y)}`;
const stepOf = (d: number, tile: number): P => ({ x: STEP[d][0] * tile, y: STEP[d][1] * tile });

/** Catmull-Rom through the points, sampled about every 1.5 px: a smooth curve that passes through each of them. */
function smooth(points: P[]): P[] {
  if (points.length < 2) return points.slice();
  const out: P[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const [p1, p2] = [points[i], points[i + 1]];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const steps = Math.max(2, Math.ceil(len(sub(p2, p1)) / 1.5));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const [t2, t3] = [t * t, t * t * t];
      const c = (a: number, b: number, e: number, f: number) =>
        0.5 * (2 * b + (-a + e) * t + (2 * a - 5 * b + 4 * e - f) * t2 + (-a + 3 * b - 3 * e + f) * t3);
      out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

/** The unit tangent at each sample. */
const tangents = (line: P[]): P[] =>
  line.map((_, i) => unit(sub(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)])));

/** The arc length at each sample. */
function arcLengths(line: P[]): number[] {
  const s = [0];
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + len(sub(line[i], line[i - 1])));
  return s;
}

/** A gentle meander: a sideways swing along the course, none at its two ends, so joins and the shore stay put. */
function meander(line: P[], pen: () => number): P[] {
  const s = arcLengths(line);
  const total = s[s.length - 1];
  if (total === 0) return line;
  const n = tangents(line).map(perp);
  const phase = pen() * Math.PI;
  const wave = RIVER_PEN.wavelength * (1 + pen() * 0.15);
  return line.map((p, i) => {
    const ease = Math.sin(Math.PI * (s[i] / total));
    return add(p, mul(n[i], RIVER_PEN.meander * ease * Math.sin(phase + (2 * Math.PI * s[i]) / wave)));
  });
}

/** The two banks of a line whose width runs from `w0` at its start to `w1` at its end. */
function banksOf(line: P[], w0: number, w1: number): { left: P[]; right: P[] } {
  const s = arcLengths(line);
  const total = s[s.length - 1] || 1;
  const n = tangents(line).map(perp);
  const left: P[] = [];
  const right: P[] = [];
  line.forEach((p, i) => {
    const half = (w0 + (w1 - w0) * (s[i] / total)) / 2;
    left.push(add(p, mul(n[i], half)));
    right.push(add(p, mul(n[i], -half)));
  });
  return { left, right };
}

const polyline = (ps: P[]) => ps.map((p, i) => `${i === 0 ? "M" : "L"}${pt(p)}`).join("");
const polygon = (left: P[], right: P[]) => `${polyline(left)}${right.reverse().map((p) => `L${pt(p)}`).join("")}Z`;

/** The tile's centre in px. */
const centreOf = (t: { x: number; y: number }, tile: number): P => ({
  x: t.x * tile + (t.y % 2 === 1 ? tile / 2 : 0) + tile / 2,
  y: t.y * tile + tile / 2,
});

/**
 * FR-871 to FR-873: every river on the map, from its river land tiles (`hasRiver`, not water):
 * - each set of joined river tiles is one river, traced up from the tile beside the water (its mouth), else from an end;
 * - the course runs through a point near each tile's centre and the middle of each shared edge, smoothed into one curve
 *   with a gentle meander, thin at the spring and widening to the shore (FR-871);
 * - on a hill (barren or fertile) the point bends off the centre, so the line runs round the hill picture (FR-873);
 * - the course stops at the first mountain upstream, at the mountain's foot, and the tiles beyond are not drawn; a spring
 *   beside a mountain rises at that mountain's foot (FR-873);
 * - from the shore the mouth widens into the water and fades out over the shallows (FR-872), in the water most nearly
 *   straight on from the course.
 * Every wander is drawn from the tile ids, so a river looks the same on every render.
 */
export function riverDrawing(map: GameMap, tile: number = TILE_PX): RiverDrawing[] {
  const at = (x: number, y: number): Tile | undefined => map.tiles[y]?.[x];
  const near = (t: Tile, d: number) => at(...neighbourAt(t.x, t.y, d));
  const river = map.tiles.flat().filter(isRiverLand);
  const seen = new Set<string>();
  const drawings: RiverDrawing[] = [];

  for (const start of river) {
    if (seen.has(start.id)) continue;
    // The joined river tiles
    const group: Tile[] = [];
    const queue = [start];
    seen.add(start.id);
    while (queue.length > 0) {
      const t = queue.shift()!;
      group.push(t);
      for (let d = 0; d < 6; d++) {
        const n = near(t, d);
        if (n && isRiverLand(n) && !seen.has(n.id)) {
          seen.add(n.id);
          queue.push(n);
        }
      }
    }
    const outletsOf = (t: Tile) => [0, 1, 2, 3, 4, 5].filter((d) => {
      const n = near(t, d);
      return !!n && isOutlet(n);
    });
    const linksOf = (t: Tile) => [0, 1, 2, 3, 4, 5].filter((d) => {
      const n = near(t, d);
      return !!n && isRiverLand(n);
    });
    // The mouth: an end of the river beside the water, else any tile beside the water (a river along the coast), not a
    // mountain; else an end of the river, else any; the first by id
    const byId = [...group].sort((a, b) => (a.y - b.y) || (a.x - b.x));
    const root =
      byId.find((t) => outletsOf(t).length > 0 && linksOf(t).length <= 1 && !isMountain(t)) ??
      byId.find((t) => outletsOf(t).length > 0 && !isMountain(t)) ??
      byId.find((t) => linksOf(t).length <= 1 && !isMountain(t)) ??
      byId.find((t) => !isMountain(t));
    if (!root) continue; // a river all in mountains draws nothing

    // The tree up from the mouth; a mountain ends its branch (FR-873)
    const parent = new Map<string, { from: Tile; dir: number }>();
    const depth = new Map<string, number>([[root.id, 0]]);
    const stopped = new Set<string>();
    const order: Tile[] = [root];
    for (let i = 0; i < order.length; i++) {
      const t = order[i];
      if (t !== root && isMountain(t)) {
        stopped.add(t.id);
        continue;
      }
      for (const d of linksOf(t)) {
        const n = near(t, d)!;
        if (depth.has(n.id)) continue;
        depth.set(n.id, depth.get(t.id)! + 1);
        parent.set(n.id, { from: t, dir: d });
        order.push(n);
      }
    }
    const children = (t: Tile) => order.filter((c) => parent.get(c.id)?.from === t);
    const leaves = order.filter((t) => children(t).length === 0);
    // Longest branch first: the main stem
    leaves.sort((a, b) => depth.get(b.id)! - depth.get(a.id)! || (a.y - b.y) || (a.x - b.x));

    const pen = penOf(`river:${root.id}`);
    // The mouth's water: the one most nearly straight on from the main stem's last link (FR-872)
    let stemChild: Tile | undefined;
    for (let t: Tile | undefined = leaves[0]; t && t !== root; t = parent.get(t.id)?.from) stemChild = t;
    const outs = outletsOf(root);
    const flowOut = stemChild ? opposite(parent.get(stemChild.id)!.dir) : outs[0];
    const turn = (d: number) => Math.min((d - flowOut + 6) % 6, (flowOut - d + 6) % 6);
    const into = outs.length > 0 ? outs.reduce((a, b) => (turn(b) < turn(a) ? b : a)) : undefined;
    // Every hill of one river is passed on the same hand, so two hills in a row make no zigzag
    const hillSide = penOf(`river-side:${root.id}`)() >= 0 ? 1 : -1;
    const inner = new Map<string, P>();
    /** The point near a tile's centre the course runs through, turned off a hill's centre. */
    const innerOf = (t: Tile): P => {
      const known = inner.get(t.id);
      if (known) return known;
      const tp = penOf(`river-tile:${t.id}`);
      const c = centreOf(t, tile);
      let p = add(c, { x: tp() * RIVER_PEN.jitter * tile, y: tp() * RIVER_PEN.jitter * tile });
      if (isHill(t)) {
        // Across the way the water flows here, to the side the tile's pen picks
        const up = parent.get(t.id);
        const downDir = up ? opposite(up.dir) : into;
        const ups = children(t).map((c2) => parent.get(c2.id)!.dir);
        const flow = unit(add(downDir === undefined ? { x: 0, y: 0 } : stepOf(downDir, 1), ups.reduce((acc, d) => sub(acc, stepOf(d, 1)), { x: 0, y: 0 })));
        const off = len(flow) === 0 ? { x: hillSide, y: 0 } : mul(perp(flow), hillSide);
        p = add(c, mul(off, RIVER_PEN.hillOffset * tile));
      }
      inner.set(t.id, p);
      return p;
    };
    const edgePoint = (a: Tile, d: number): P => {
      const ep = penOf(`river-edge:${[a.id, near(a, d)?.id ?? ""].sort().join("|")}`);
      const mid = add(centreOf(a, tile), stepOf(d, tile / 2));
      return add(mid, mul(unit(perp(stepOf(d, 1))), ep() * RIVER_PEN.jitter * tile));
    };

    const drawn = new Set<string>();
    const channels: { line: P[]; w0: number; w1: number; spring: boolean }[] = [];
    let mouth: RiverDrawing["mouth"];

    leaves.forEach((leaf, k) => {
      // Up the branch from the leaf to the mouth or to the first tile already drawn
      const path: Tile[] = [leaf];
      let cur = leaf;
      while (cur !== root && !drawn.has(cur.id)) {
        cur = parent.get(cur.id)!.from;
        path.push(cur);
      }
      const main = k === 0;
      const points: P[] = [];
      path.forEach((t, i) => {
        if (i === 0) {
          if (stopped.has(t.id)) {
            // The mountain's foot: just inside its edge toward the water
            const down = opposite(parent.get(t.id)!.dir);
            points.push(add(centreOf(t, tile), stepOf(down, tile * (0.5 - RIVER_PEN.mountainFoot))));
            return;
          }
          // A spring beside a mountain rises at that mountain's foot
          const peaks = [0, 1, 2, 3, 4, 5].filter((d) => {
            const n = near(t, d);
            return !!n && isMountain(n) && !linksOf(t).includes(d);
          });
          if (t !== root && peaks.length > 0) {
            const flowUp = parent.get(t.id)!.dir; // from the parent to this tile, so upstream
            const best = peaks.reduce((a, b) => (Math.abs(((b - flowUp + 9) % 6) - 3) > Math.abs(((a - flowUp + 9) % 6) - 3) ? a : b));
            points.push(add(centreOf(t, tile), stepOf(best, tile * (0.5 - RIVER_PEN.mountainFoot * 1.5))));
            points.push(innerOf(t));
            return;
          }
          points.push(innerOf(t));
          return;
        }
        const below = path[i - 1];
        points.push(edgePoint(t, parent.get(below.id)!.dir));
        if (stopped.has(t.id)) return; // never through a mountain
        // A tributary ends on the stem's own line: the point it joins at is the stem's
        points.push(innerOf(t));
      });
      if (main) {
        // From the mouth tile on to the shore, in the water chosen above
        if (into !== undefined) {
          const shore = add(centreOf(root, tile), stepOf(into, tile * 0.5));
          const end = add(centreOf(root, tile), stepOf(into, tile * (0.5 + RIVER_PEN.mouthReach)));
          const dir = unit(stepOf(into, 1));
          points.push(shore);
          // A guide point past the shore, so the course reaches it heading the mouth's way (no kink); cut off below
          points.push(add(shore, mul(dir, tile * 0.25)));
          const tail = smooth([sub(shore, mul(dir, 3)), shore, add(shore, mul(dir, (len(sub(end, shore))) / 2)), end]).slice(1);
          const { left, right } = banksOf(tail, RIVER_PEN.shoreWidth, RIVER_PEN.mouthWidth);
          mouth = { d: polygon(left, right), from: shore, to: end };
        }
      }
      let course = smooth(points);
      if (main && into !== undefined) {
        const shore = points[points.length - 2];
        const cut = course.reduce((best, p, i) => (len(sub(p, shore)) < len(sub(course[best], shore)) ? i : best), 0);
        course = course.slice(0, cut + 1);
      }
      const line = meander(course, pen);
      const w1 = main ? RIVER_PEN.shoreWidth : RIVER_PEN.branchWidth;
      // FR-874: a spring picture where the channel rises, not where it stops at a mountain's foot
      channels.push({ line, w0: RIVER_PEN.springWidth, w1, spring: !stopped.has(leaf.id) });
      for (const t of path) if (!stopped.has(t.id)) drawn.add(t.id);
    });

    let body = "";
    let banks = "";
    let currents = "";
    const lines: P[][] = [];
    const springs: RiverDrawing["springs"] = [];
    for (const c of channels) {
      const { left, right } = banksOf(c.line, c.w0, c.w1);
      banks += polyline(left) + polyline(right);
      body += polygon(left, right);
      currents += polyline(c.line);
      lines.push(c.line.map((p) => ({ x: round(p.x), y: round(p.y) })));
      if (c.spring && c.line.length > 1) {
        const away = sub(c.line[Math.min(3, c.line.length - 1)], c.line[0]);
        // 0 degrees: the picture's stem points down (+y); positive turns it clockwise
        springs.push({ x: round(c.line[0].x), y: round(c.line[0].y), angle: round((Math.atan2(-away.x, away.y) * 180) / Math.PI) });
      }
    }
    drawings.push({
      id: root.id,
      tileIds: order.filter((t) => drawn.has(t.id)).map((t) => t.id),
      body,
      banks,
      ...(mouth && { mouth }),
      stoppedAt: [...stopped],
      currents,
      lines,
      springs,
    });
  }
  return drawings;
}

/** FR-1313: how a tile's picture steps off the river: moved by (dx, dy) px and drawn at `scale` of its size. */
export interface RiverStep {
  dx: number;
  dy: number;
  scale: number;
}

/**
 * FR-1313: the step measures in tiles. A picture whose centre lies within `reach` of a river's middle line shrinks to
 * `scale` and moves `push` away from the line's nearest point (a little less the farther it already is), so no cow or tree
 * stands in the water.
 */
export const RIVER_STEP = { reach: 0.58, push: 0.22, scale: 0.62 } as const;

/**
 * FR-1313: each tile whose picture must step off a river (by id), from the rivers' middle lines; tiles far from every
 * river are absent. `skip` tiles (town seats and capitals, whose pictures players look for) keep theirs.
 */
export function riverSteps(map: GameMap, rivers: readonly RiverDrawing[], skip: (tile: Tile) => boolean = () => false, tile: number = TILE_PX): Map<string, RiverStep> {
  const steps = new Map<string, RiverStep>();
  const points = rivers.flatMap((r) => r.lines.flat());
  if (points.length === 0) return steps;
  const reach = RIVER_STEP.reach * tile;
  // Only tiles inside the rivers' box, grown by the reach, can be near one
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const box = { x0: Math.min(...xs) - reach, x1: Math.max(...xs) + reach, y0: Math.min(...ys) - reach, y1: Math.max(...ys) + reach };
  for (const t of map.tiles.flat()) {
    if (t.terrain === TerrainType.Water || skip(t)) continue;
    const c = centreOf(t, tile);
    if (c.x < box.x0 || c.x > box.x1 || c.y < box.y0 || c.y > box.y1) continue;
    let best = points[0];
    let d = Infinity;
    for (const p of points) {
      const e = Math.hypot(p.x - c.x, p.y - c.y);
      if (e < d) {
        d = e;
        best = p;
      }
    }
    if (d > reach) continue;
    const away = d > 0.01 ? unit(sub(c, best)) : { x: 0, y: -1 };
    const k = RIVER_STEP.push * tile * (1 - (d / reach) * 0.4);
    steps.set(t.id, { dx: round(away.x * k), dy: round(away.y * k), scale: RIVER_STEP.scale });
  }
  return steps;
}
