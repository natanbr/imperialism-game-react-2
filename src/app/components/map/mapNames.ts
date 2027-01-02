// FR-1416 (roadmap P3): the country names on the Diplomacy world map, the Military map and the tactical map, kept clear of
// each other. No React, no store.

/** A country's name and the point it is centred on, in the map's view units. */
export interface MapName {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface PlacedName {
  x: number;
  y: number;
  size: number;
}

/** Bold Georgia, about 0.6 em a letter. */
export const nameWidth = (name: string, size: number): number => name.length * 0.6 * size;
/** The height kept for a line: its capitals, descenders and halo. */
const LINE = 1.05;
/** Room between two names, for their dark halo. */
const GAP = 6;
/** How far a name may stand from its place, in letter heights of the full size: up, and less down, where its badges are. */
const SHIFT = { side: 1.3, up: 1.3, down: 0.6 };
const ROUNDS = 40;
/** A crowded pair is lettered this much smaller a step, down to `MIN_SHARE` of the full size. */
const SHRINK = 0.92;
const MIN_SHARE = 0.4;

const within = (v: number, low: number, high: number): number => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, v)));

/**
 * Each name's place and lettering. Names that would run together are first pushed apart, the shorter way, each half; those
 * that still touch at the end of their room are lettered smaller and pushed again. A name with room keeps its place and the
 * full size. Same input, same result.
 */
export function placeNames(names: readonly MapName[], full: number, map: { width: number; height: number }, edge: number): Map<string, PlacedName> {
  const placed = names.map((n) => ({ ...n, homeX: n.x, homeY: n.y, size: full }));
  const keep = (n: (typeof placed)[number]) => {
    const half = nameWidth(n.name, n.size) / 2;
    const line = (n.size * LINE) / 2;
    n.x = within(within(n.x, n.homeX - SHIFT.side * full, n.homeX + SHIFT.side * full), edge + half, map.width - edge - half);
    n.y = within(within(n.y, n.homeY - SHIFT.up * full, n.homeY + SHIFT.down * full), line, map.height - line);
  };
  /** Pushes every touching pair apart once; the names still touching before the push. */
  const push = (): Set<(typeof placed)[number]> => {
    const touching = new Set<(typeof placed)[number]>();
    placed.forEach((a, i) => {
      for (const b of placed.slice(i + 1)) {
        const overX = (nameWidth(a.name, a.size) + nameWidth(b.name, b.size)) / 2 + GAP - Math.abs(a.x - b.x);
        const overY = ((a.size + b.size) * LINE) / 2 - Math.abs(a.y - b.y);
        if (overX <= 0.01 || overY <= 0.01) continue;
        touching.add(a).add(b);
        const axis = overX < overY ? "x" : "y";
        const by = Math.min(overX, overY) / 2 + 0.05;
        const sign = a[axis] < b[axis] || (a[axis] === b[axis] && i % 2 === 0) ? -1 : 1;
        a[axis] += sign * by;
        b[axis] -= sign * by;
        keep(a);
        keep(b);
      }
    });
    return touching;
  };
  placed.forEach(keep);
  for (;;) {
    let touching = push();
    for (let round = 0; touching.size > 0 && round < ROUNDS; round++) touching = push();
    const crowded = [...touching].filter((n) => n.size > MIN_SHARE * full);
    if (crowded.length === 0) break;
    for (const n of crowded) {
      n.size = Math.max(MIN_SHARE * full, n.size * SHRINK);
      n.x = n.homeX;
      n.y = n.homeY;
      keep(n);
    }
  }
  return new Map(placed.map(({ id, x, y, size }) => [id, { x, y, size }]));
}
