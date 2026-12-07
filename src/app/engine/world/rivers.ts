// FR-875 (land edition 4; owner 2026-12-05: "there are not enough rivers and they are too short"): rivers traced on the
// Random map. Pure tile data, no RNG draw, so the rest of the map is the same as edition 3's.
import type { CountryId, TileId } from "@/types/Common";
import type { GameMap } from "@/types/Map";
import type { Province } from "@/types/Province";
import { TerrainType, type Tile } from "@/types/Tile";
import { parseTileIdToArray } from "@/utils/tileIdUtils";
import { getAdjacentTiles, isOcean } from "../map/mapHelpers";

/** The shortest river worth drawing, in tiles. */
export const MIN_RIVER_TILES = 3;
/** Rivers per country: a Great Power's land is big enough for two, a minor's for one. */
export const RIVERS_PER_POWER = 2;
export const RIVERS_PER_MINOR = 1;

const isHighLand = (t: Tile) =>
  t.terrain === TerrainType.Mountains || t.terrain === TerrainType.BarrenHills || t.terrain === TerrainType.FertileHills;

/**
 * Each country's rivers, as in the original's land: each runs from a spring inland to one mouth on the coast, its course
 * never touching the sea before the mouth (so a river runs along the land, not straight out), never through hills,
 * mountains, a capital, a province's seat or beside another river. Of every mouth and spring the pair farthest apart by
 * the shortest course goes first, a spring at the foot of hills or mountains winning a tie, then the first by row and
 * column; a river shorter than `MIN_RIVER_TILES` is not drawn. Sets `hasRiver` on the map's tiles in place.
 */
export function traceRivers(map: GameMap, provinces: readonly Province[], capitals: Readonly<Record<CountryId, TileId>>,
  powers: ReadonlySet<CountryId>): void {
  const tileOf = (id: TileId): Tile => { const [x, y] = parseTileIdToArray(id); return map.tiles[y][x]; };
  const near = (t: Tile) => getAdjacentTiles(map, t.x, t.y);
  const seats = new Set(provinces.map((p) => p.seatTileId));
  const capitalIds = new Set(Object.values(capitals));
  const countries = [...new Set(provinces.map((p) => p.ownerId))];
  for (const country of countries) {
    const land = new Set(provinces.filter((p) => p.ownerId === country).flatMap((p) => p.tileIds));
    const wanted = powers.has(country) ? RIVERS_PER_POWER : RIVERS_PER_MINOR;
    for (let n = 0; n < wanted; n++) {
      const open = (t: Tile) => land.has(t.id) && !isHighLand(t) && !capitalIds.has(t.id) && !seats.has(t.id)
        && !t.hasRiver && !near(t).some((o) => o.hasRiver);
      const sorted = [...land].map(tileOf).sort((a, b) => a.y - b.y || a.x - b.x).filter(open);
      const coastal = (t: Tile) => near(t).some(isOcean);
      let best: { length: number; foot: boolean; course: Tile[] } | undefined;
      for (const mouth of sorted.filter(coastal)) {
        // The shortest course from each inland tile down to this mouth, over inland tiles only
        const next = new Map<TileId, Tile | undefined>([[mouth.id, undefined]]);
        const queue = [mouth];
        const length = new Map<TileId, number>([[mouth.id, 1]]);
        for (let i = 0; i < queue.length; i++) {
          const t = queue[i];
          for (const o of near(t)) {
            if (next.has(o.id) || !open(o) || coastal(o)) continue;
            next.set(o.id, t);
            length.set(o.id, length.get(t.id)! + 1);
            queue.push(o);
          }
        }
        for (const spring of queue) {
          const l = length.get(spring.id)!;
          const foot = near(spring).some(isHighLand);
          if (best && (l < best.length || (l === best.length && (!foot || best.foot)))) continue;
          const course: Tile[] = [];
          for (let t: Tile | undefined = spring; t; t = next.get(t.id)) course.push(t);
          best = { length: l, foot, course };
        }
      }
      if (!best || best.length < MIN_RIVER_TILES) break;
      for (const t of best.course) map.tiles[t.y][t.x] = { ...t, hasRiver: true };
    }
  }
}
