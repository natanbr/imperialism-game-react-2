// View helper for the map's rivers (FR-732): which river picture each river tile draws and how it is turned. Pixel
// geometry only, no game rule: the engine keeps one `hasRiver` flag per tile.
import type { GameMap } from "@/types/Map";
import { TerrainType, type Tile } from "@/types/Tile";

/** The four river pictures of the art pack (terrain/river-*.png). */
export type RiverPiece = "straight" | "bend" | "source" | "mouth";

/**
 * One picture on a river tile: the pack picture and the 2D linear map (CSS `matrix(a, b, c, d, 0, 0)`, about the tile's
 * centre) that lays it on the tile's links.
 */
export interface RiverPieceDrawing {
  piece: RiverPiece;
  matrix: readonly [number, number, number, number];
}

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

const round = (n: number) => Math.round(n * 1000) / 1000 + 0; // + 0 turns -0 into 0

/** A unit vector at right angles to step `d`: the picture's width runs along it. */
function across(d: number): [number, number] {
  const [x, y] = STEP[d];
  const length = Math.hypot(x, y);
  return [-y / length, x / length];
}

/**
 * Each picture's arms run from the box centre to edge middles: in the box's own units (half its side) the straight
 * piece's to (0, -1) and (0, 1), the bend's to (0, -1) and (1, 0), the source's and the mouth's (narrow end up, delta
 * down) along the y axis. A linear map that sends an arm to `STEP[d]` ends it on the middle of the edge to neighbour d
 * (half a centre-to-centre step, also in half-tile units), so two neighbours' pieces meet on their shared edge.
 */
const matrix = (x: readonly [number, number], y: readonly [number, number]): RiverPieceDrawing["matrix"] =>
  [round(x[0]), round(x[1]), round(y[0]), round(y[1])];

/** The straight piece through a tile along direction d (and its opposite). */
const straight = (d: number): RiverPieceDrawing => ({ piece: "straight", matrix: matrix(across(d), STEP[d]) });
/** The bend from direction a to direction b (not opposite): its east arm to a, its north arm to b. */
const bend = (a: number, b: number): RiverPieceDrawing => {
  const [bx, by] = STEP[b];
  return { piece: "bend", matrix: matrix(STEP[a], [-bx, -by]) };
};
/** Two links: straight when opposite, else a bend. */
const join = (a: number, b: number): RiverPieceDrawing => (b === opposite(a) ? straight(a) : bend(a, b));

/**
 * FR-732: the pictures a river tile draws, from its river neighbours (links) and the water beside it:
 * - two links: the straight piece when they are opposite, else the bend, stretched onto the two directions;
 * - three or more: the links in clockwise order, each joined to the next, so every link has an arm;
 * - one link with water straight across from it: the mouth, its delta on the water; with water elsewhere, a bend into
 *   that water; with no water, the source, its stream leaving through the link;
 * - no link: the mouth into the water beside it, else a lone spring.
 * Land with no river, and a river drawn as water, draw nothing.
 */
export function riverPieces(map: GameMap, tile: Tile): RiverPieceDrawing[] {
  if (!isRiverLand(tile)) return [];
  const at = (d: number): Tile | undefined => {
    const [x, y] = neighbourAt(tile.x, tile.y, d);
    return map.tiles[y]?.[x];
  };
  const links: number[] = [];
  const outlets: number[] = [];
  for (let d = 0; d < 6; d++) {
    const next = at(d);
    if (!next) continue;
    if (isOutlet(next)) outlets.push(d);
    else if (next.hasRiver) links.push(d);
  }
  if (links.length >= 2) {
    // Links in clockwise order, each joined to the next: n links, n - 1 pictures, every link an arm
    return links.slice(0, -1).map((a, i) => join(a, links[i + 1]));
  }
  if (links.length === 1) {
    const [link] = links;
    if (outlets.includes(opposite(link))) {
      const [lx, ly] = STEP[link];
      return [{ piece: "mouth", matrix: matrix(across(link), [-lx, -ly]) }];
    }
    if (outlets.length > 0) {
      // The water furthest round from the link, so the river turns as little as it can
      const spread = (d: number) => Math.min((d - link + 6) % 6, (link - d + 6) % 6);
      const into = outlets.reduce((best, d) => (spread(d) > spread(best) ? d : best));
      return [bend(link, into)];
    }
    return [{ piece: "source", matrix: matrix(across(link), STEP[link]) }];
  }
  if (outlets.length > 0) {
    const into = outlets[0];
    return [{ piece: "mouth", matrix: matrix(across(into), STEP[into]) }];
  }
  return [{ piece: "source", matrix: [1, 0, 0, 1] }];
}

/**
 * The CSS transform of a piece drawn in a box `boxPx` wide on tiles `pitchPx` apart (the 40 px content box inside a 42 px
 * tile): the arms are lengthened by pitch / box, so they reach the shared edge across the tile's 1 px border.
 */
export const riverTransform = ({ matrix: [a, b, c, d] }: RiverPieceDrawing, boxPx: number, pitchPx: number): string => {
  const k = pitchPx / boxPx;
  return `matrix(${round(a * k)}, ${round(b * k)}, ${round(c * k)}, ${round(d * k)}, 0, 0)`;
};
