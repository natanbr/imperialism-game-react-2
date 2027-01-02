// FR-1692 (owner 2027-01-02: "you will have to show the ocean lines of division on that map"): the main map's named sea
// regions (FR-696) as a chart prints them on the Military map: the tiles' steps drawn out to quiet lines, each name on
// open water. A drawing only; no rule reads it.
import { seaRegionsOf } from "@/engine/map/seaRegions";
import { TILE_PX } from "@/styles/theme";
import type { GameMap } from "@/types/Map";
import type { LandGroups, Point } from "../market/tradePolicyMapView";
import { seaRegionBorderPath, tileCentrePx } from "../navy/squadronView";

export interface SeaChart {
  /** One SVG path in view units. */
  lines: string;
  /** A region whose water has no room for its name has none here. */
  names: { id: string; name: string; at: Point }[];
}

/** How often a line's corners are averaged away: the half-tile steps are gone, a real bend stays. */
const SMOOTHING = 6;
/** A line that leaves the world runs on to the sheet's edge, in map pixels. */
const BEYOND = TILE_PX * 60;
/** A letter of .seaName in view units, and the room a name keeps to the sheet's edge. */
const LETTER = 10.5;
const EDGE = 10;

/** The tile sides of `path` (each "M..L..") joined end to end, a new line at every fork and end. */
function joined(path: string): Point[][] {
  const next = new Map<string, { to: string; side: number }[]>();
  const sides = [...path.matchAll(/M(\S+) ([^L]+)L(\S+) ([^M]+)/g)].map((m) => [`${+m[1]},${+m[2]}`, `${+m[3]},${+m[4]}`]);
  sides.forEach(([a, b], side) => {
    next.set(a, [...(next.get(a) ?? []), { to: b, side }]);
    next.set(b, [...(next.get(b) ?? []), { to: a, side }]);
  });
  const used = new Set<number>();
  const point = (key: string): Point => {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  };
  const walk = (from: string, first: { to: string; side: number }): Point[] => {
    const line = [point(from)];
    for (let step: { to: string; side: number } | undefined = first; step; ) {
      used.add(step.side);
      line.push(point(step.to));
      const on: { to: string; side: number }[] = next.get(step.to)!;
      step = on.length === 2 ? on.find((s) => !used.has(s.side)) : undefined;
    }
    return line;
  };
  const lines: Point[][] = [];
  const from = (keep: (count: number) => boolean) => {
    for (const [key, steps] of next) if (keep(steps.length)) for (const step of steps) if (!used.has(step.side)) lines.push(walk(key, step));
  };
  from((count) => count !== 2);
  from(() => true); // closed rings
  return lines;
}

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function smooth(line: Point[]): Point[] {
  let points = line;
  for (let i = 0; i < SMOOTHING; i++) points = [points[0], ...points.slice(1).map((p, n) => middle(points[n], p)), points[points.length - 1]];
  return points;
}

export function seaChart(map: GameMap, { project, width }: LandGroups): SeaChart {
  const right = map.config.cols * TILE_PX;
  const bottom = map.config.rows * TILE_PX;
  const beyond = (p: Point): Point[] => {
    if (p.y <= 0) return [{ x: p.x, y: -BEYOND }];
    if (p.y >= bottom) return [{ x: p.x, y: bottom + BEYOND }];
    if (p.x <= TILE_PX / 2) return [{ x: -BEYOND, y: p.y }];
    return p.x >= right ? [{ x: right + BEYOND, y: p.y }] : [];
  };
  const lines = joined(seaRegionBorderPath(map))
    .map((line) => [...beyond(line[0]), ...smooth(line), ...beyond(line[line.length - 1])])
    .map((line) => "M" + line.map(project).map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L"))
    .join("");

  const { regions, regionOf } = seaRegionsOf(map);
  const scale = project({ x: TILE_PX, y: 0 }).x - project({ x: 0, y: 0 }).x;
  const names = regions.flatMap((region) => {
    const half = (region.name.length * LETTER) / 2;
    const reach = Math.ceil(half / scale);
    const tiles = region.tileIds.map((id) => id.split("-").map(Number));
    const open = (x: number, y: number) => {
      for (let n = -reach; n <= reach; n++) {
        const at = regionOf.get(`${x + n}-${y}`);
        if (at !== region.id && x + n >= 0 && x + n < map.config.cols) return false;
      }
      return true;
    };
    const mid = tiles.reduce((sum, [x, y]) => ({ x: sum.x + x / tiles.length, y: sum.y + y / tiles.length }), { x: 0, y: 0 });
    // Water on the rows above and below first, then the nearest to the region's middle
    const spot = tiles
      .map(([x, y]) => ({ x, y, at: project(tileCentrePx({ x, y })) }))
      .filter((t) => t.at.x - half >= EDGE && t.at.x + half <= width - EDGE && open(t.x, t.y))
      .map((t) => ({ ...t, cost: Math.hypot(t.x - mid.x, t.y - mid.y) + (t.y > 0 && !open(t.x, t.y - 1) ? 20 : 0) + (t.y < map.config.rows - 1 && !open(t.x, t.y + 1) ? 20 : 0) }))
      .sort((a, b) => a.cost - b.cost)[0];
    return spot ? [{ id: region.id, name: region.name, at: spot.at }] : [];
  });
  return { lines, names };
}
