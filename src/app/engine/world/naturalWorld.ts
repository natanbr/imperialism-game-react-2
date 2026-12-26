// FR-1450 to FR-1455 (land edition 6; owner 2026-12-25: follow the original more closely): the original's world drawn as
// land instead of blocks. Landmasses grow from noise, so coasts and borders are irregular; hills and mountains lie in
// ranges, forests and fields in patches, with open plains between; every resource of rules 02 section 2 has a source.
// FR-1457 to FR-1459 (land edition 7): the Standard and Large random maps are drawn the same way, on smaller countries.
// The measures come from the original's captures (docs/report/original-comparison-2026-12-11/original): the Diplomacy map
// draws a tile as 5 px, which gives a Great Power about 110 tiles and a minor nation about 48; the Prospector's panel
// counts 14 and 18 barren hills and 6 and 9 mountains in a Great Power.
import type { CountryId, TileId } from "@/types/Common";
import { MapStyle, type GameMap } from "@/types/Map";
import type { Province } from "@/types/Province";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import { ORIGINAL_WORLD, type RandomMapSize } from "@/types/World";
import { createTileId } from "@/utils/tileIdUtils";
import { getAdjacentTiles, getNeighborCoords, isOcean } from "../map/mapHelpers";
import { createMulberry32, type Rng } from "../rng";
import { withOwner } from "./provinces";

/** The map of the natural world, in tiles. The original's is 108 x 60 with the same land; ours keeps less open sea. */
export const NATURAL_MAP = { cols: 84, rows: 52 } as const;
/** FR-1451: tiles of land per country: 14 and 12 a province. */
export const NATURAL_LAND = { power: 112, minor: 48 } as const;
/** Sea tiles at least between two landmasses. */
export const SEA_GAP = 2;

/** One kind of ground and what lies in it: `sites` tiles of the terrain, the first ones holding `holds` in order, the rest nothing. */
interface GroundQuota {
  terrain: TerrainType;
  sites: number;
  holds: readonly (readonly [ResourceType, number])[];
}

const every = (terrain: TerrainType, type: ResourceType, sites: number): GroundQuota => ({ terrain, sites, holds: [[type, sites]] });

/** Oil land is drawn as swamp, desert or tundra by its latitude (`oilTerrain`). */
const OIL_LAND = TerrainType.Swamp;

/**
 * FR-1453: what each country's land holds beside its capital and towns; the tiles left over are dry plains. The same for
 * every Great Power, and for every minor nation but for the gems (`GEM_MINORS`), so FR-592's fairness holds among each.
 * The hills and mountains are the original's counts; the other shares are read from its captures by eye.
 */
export const NATURAL_QUOTAS: Readonly<Record<"power" | "minor", readonly GroundQuota[]>> = {
  power: [
    { terrain: TerrainType.Mountains, sites: 8, holds: [[ResourceType.Coal, 2], [ResourceType.IronOre, 2], [ResourceType.Gold, 1]] },
    { terrain: TerrainType.BarrenHills, sites: 15, holds: [[ResourceType.Coal, 5], [ResourceType.IronOre, 5]] },
    every(TerrainType.FertileHills, ResourceType.Wool, 5),
    every(TerrainType.HardwoodForest, ResourceType.Timber, 10),
    every(TerrainType.ScrubForest, ResourceType.Timber, 4),
    { terrain: OIL_LAND, sites: 5, holds: [[ResourceType.Oil, 3]] },
    every(TerrainType.Farm, ResourceType.Grain, 10),
    every(TerrainType.Orchard, ResourceType.Fruit, 7),
    every(TerrainType.Plantation, ResourceType.Cotton, 6),
    every(TerrainType.OpenRange, ResourceType.Livestock, 7),
    every(TerrainType.HorseRanch, ResourceType.Horses, 2),
  ],
  // No scrub: its timber is not offered to other nations (rules 02 section 2), and a minor offers every timber tile
  minor: [
    { terrain: TerrainType.Mountains, sites: 3, holds: [[ResourceType.Coal, 1], [ResourceType.IronOre, 1]] },
    { terrain: TerrainType.BarrenHills, sites: 6, holds: [[ResourceType.Coal, 2], [ResourceType.IronOre, 2]] },
    every(TerrainType.FertileHills, ResourceType.Wool, 3),
    every(TerrainType.HardwoodForest, ResourceType.Timber, 5),
    { terrain: OIL_LAND, sites: 2, holds: [[ResourceType.Oil, 1]] },
    every(TerrainType.Farm, ResourceType.Grain, 4),
    every(TerrainType.Orchard, ResourceType.Fruit, 3),
    every(TerrainType.Plantation, ResourceType.Cotton, 4),
    every(TerrainType.OpenRange, ResourceType.Livestock, 3),
    every(TerrainType.HorseRanch, ResourceType.Horses, 1),
  ],
};

/** FR-1453: how many minor nations hold a gems mine (rules 02: gems only in Minor Nations). */
export const GEM_MINORS = 4;

/** What a natural world is made of; the size of its map and the number of its countries are the plan's. */
interface NaturalSize {
  land: Readonly<Record<"power" | "minor", number>>;
  provinces: Readonly<Record<"power" | "minor", number>>;
  /** FR-1452: a province has at least this many tiles where the country's shape allows it. */
  provinceTiles: number;
  /** FR-1458: sites of cotton (or timber, when the capital's ring holds the cotton) on the free land nearest a Great Power's capital. */
  nearIndustry: number;
  quotas: Readonly<Record<"power" | "minor", readonly GroundQuota[]>>;
}

/** FR-1450 to FR-1454: the original's world; its provinces average 12 to 14 tiles. */
const ORIGINAL_SIZE: NaturalSize = {
  land: NATURAL_LAND,
  provinces: { power: ORIGINAL_WORLD.powerProvinces, minor: ORIGINAL_WORLD.minorProvinces },
  provinceTiles: 8,
  nearIndustry: 0,
  quotas: NATURAL_QUOTAS,
};

/**
 * FR-1457, FR-1458: the other two Random sizes. A Great Power keeps its four provinces and a minor nation its one. Large
 * has provinces of the original's size (15 tiles) and its minor nations; Standard is the small, quick map: every resource still
 * has a source, with one or two sites of each. The counts are ours, not the original's, which has no such sizes.
 */
export const SMALLER_SIZES: Readonly<Record<"standard" | "large", NaturalSize>> = {
  standard: {
    land: { power: 40, minor: 24 },
    provinces: { power: 4, minor: 1 },
    provinceTiles: 5,
    nearIndustry: 2,
    quotas: {
      power: [
        { terrain: TerrainType.Mountains, sites: 3, holds: [[ResourceType.Coal, 1], [ResourceType.IronOre, 1], [ResourceType.Gold, 1]] },
        { terrain: TerrainType.BarrenHills, sites: 4, holds: [[ResourceType.Coal, 2], [ResourceType.IronOre, 2]] },
        every(TerrainType.FertileHills, ResourceType.Wool, 2),
        every(TerrainType.HardwoodForest, ResourceType.Timber, 4),
        every(TerrainType.ScrubForest, ResourceType.Timber, 1),
        every(OIL_LAND, ResourceType.Oil, 1),
        every(TerrainType.Farm, ResourceType.Grain, 4),
        every(TerrainType.Orchard, ResourceType.Fruit, 3),
        every(TerrainType.Plantation, ResourceType.Cotton, 4),
        every(TerrainType.OpenRange, ResourceType.Livestock, 3),
        every(TerrainType.HorseRanch, ResourceType.Horses, 1),
      ],
      minor: [
        // The second mountain is empty, or the gems mine
        { terrain: TerrainType.Mountains, sites: 2, holds: [[ResourceType.Coal, 1]] },
        { terrain: TerrainType.BarrenHills, sites: 3, holds: [[ResourceType.IronOre, 2], [ResourceType.Coal, 1]] },
        every(TerrainType.FertileHills, ResourceType.Wool, 1),
        every(TerrainType.HardwoodForest, ResourceType.Timber, 3),
        every(OIL_LAND, ResourceType.Oil, 1),
        every(TerrainType.Farm, ResourceType.Grain, 3),
        every(TerrainType.Orchard, ResourceType.Fruit, 2),
        every(TerrainType.Plantation, ResourceType.Cotton, 3),
        every(TerrainType.OpenRange, ResourceType.Livestock, 2),
        every(TerrainType.HorseRanch, ResourceType.Horses, 1),
      ],
    },
  },
  large: {
    land: { power: 60, minor: 48 },
    provinces: { power: 4, minor: 1 },
    provinceTiles: 8,
    nearIndustry: 3,
    quotas: {
      power: [
        { terrain: TerrainType.Mountains, sites: 4, holds: [[ResourceType.Coal, 1], [ResourceType.IronOre, 1], [ResourceType.Gold, 1]] },
        { terrain: TerrainType.BarrenHills, sites: 8, holds: [[ResourceType.Coal, 3], [ResourceType.IronOre, 3]] },
        every(TerrainType.FertileHills, ResourceType.Wool, 3),
        every(TerrainType.HardwoodForest, ResourceType.Timber, 7),
        every(TerrainType.ScrubForest, ResourceType.Timber, 2),
        { terrain: OIL_LAND, sites: 3, holds: [[ResourceType.Oil, 2]] },
        every(TerrainType.Farm, ResourceType.Grain, 6),
        every(TerrainType.Orchard, ResourceType.Fruit, 4),
        every(TerrainType.Plantation, ResourceType.Cotton, 7),
        every(TerrainType.OpenRange, ResourceType.Livestock, 4),
        every(TerrainType.HorseRanch, ResourceType.Horses, 1),
      ],
      minor: NATURAL_QUOTAS.minor,
    },
  },
};

/** FR-1457: the map of a smaller size: a third of it land, as the original's world, 8 wide by 5 deep, in even rows. */
function mapFor(size: NaturalSize, powers: number, minors: number): { cols: number; rows: number } {
  const tiles = (powers * size.land.power + minors * size.land.minor) / 0.33;
  const cols = 2 * Math.ceil(Math.sqrt(tiles * 1.6) / 2);
  return { cols, rows: 2 * Math.ceil(tiles / cols / 2) };
}

const HIDDEN: readonly ResourceType[] = [ResourceType.Coal, ResourceType.IronOre, ResourceType.Gold, ResourceType.Gems, ResourceType.Oil];
/** Level 0 is all these ever give (`FIXED_OUTPUT_TERRAINS`). */
const FIXED: readonly TerrainType[] = [TerrainType.DryPlains, TerrainType.ScrubForest, TerrainType.HorseRanch];

interface Country { id: CountryId; name: string }
interface Placed extends Country { minor: boolean }

const draw = (rng: Rng, count: number) => Math.floor(rng.next() * count);

function shuffled<T>(values: readonly T[], rng: Rng): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = draw(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** A tile's middle across, in tiles: odd rows are drawn half a tile to the right. */
const across = (x: number, y: number) => x + (y % 2) / 2;

/** Smooth noise from 0 to 1 over the grid: random values every `cell` tiles, blended between them. */
function noise(cols: number, rows: number, cell: number, rng: Rng): (x: number, y: number) => number {
  const width = Math.ceil((cols + 1) / cell) + 2;
  const values = Array.from({ length: width * (Math.ceil(rows / cell) + 2) }, () => rng.next());
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = across(x, y) / cell;
    const fy = y / cell;
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const [tx, ty] = [ease(fx - ix), ease(fy - iy)];
    const at = (dx: number, dy: number) => values[(iy + dy) * width + ix + dx];
    return (at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty;
  };
}

/** A tile grid numbered row by row, with each tile's neighbours. */
interface Grid { cols: number; rows: number; near: readonly (readonly number[])[] }
function gridOf(cols: number, rows: number): Grid {
  const shape = { config: { cols, rows, style: MapStyle.HexGrid }, tiles: [] };
  return { cols, rows, near: Array.from({ length: cols * rows }, (_, i) =>
    getNeighborCoords(shape, i % cols, Math.floor(i / cols)).map(([x, y]) => y * cols + x)) };
}

/** The Great Powers of each mainland, by how many the world has. */
const MAINLANDS: Readonly<Record<number, readonly (readonly number[])[]>> = {
  2: [[2], [1, 1]],
  3: [[2, 1], [3], [1, 1, 1]],
  4: [[2, 2], [2, 1, 1], [3, 1]],
  5: [[2, 2, 1], [3, 2], [2, 1, 1, 1]],
  6: [[2, 2, 2], [2, 2, 1, 1], [3, 2, 1]],
  7: [[2, 2, 2, 1], [3, 2, 1, 1], [2, 2, 1, 1, 1], [3, 2, 2]],
};

/**
 * The world's landmasses as groups of countries, like the original's: mainlands of one to three Great Powers with about
 * as many minor nations between and beside them, and the other minors as islands of one to three.
 */
function landmasses(powers: readonly Placed[], minors: readonly Placed[], rng: Rng): Placed[][] {
  const least = (count: number) => Math.max(1, count - 1);
  // The shapes with a minor nation for every mainland, and two for one of three Great Powers
  const shapes = MAINLANDS[powers.length].filter((s) => s.reduce((sum, count) => sum + least(count), 0) <= minors.length);
  const shape = shapes[draw(rng, shapes.length)];
  const [p, m] = [shuffled(powers, rng), shuffled(minors, rng)];
  const mainlands = shape.map((count, i) => {
    const kept = shape.slice(i + 1).reduce((sum, other) => sum + least(other), 0);
    return [...p.splice(0, count), ...m.splice(0, Math.min(m.length - kept, Math.max(1, count - 1 + draw(rng, 2))))];
  });
  const islands: Placed[][] = [];
  while (m.length) islands.push(m.splice(0, 1 + draw(rng, 3)));
  return [...mainlands, ...islands];
}

/** The scratch grid a landmass grows on; its rows keep their parity when it is placed. */
const SCRATCH = gridOf(48, 40);
const CENTRE = { x: SCRATCH.cols / 2, y: SCRATCH.rows / 2 };

interface Landmass { countries: Placed[]; tiles: number[][] }

/** Whether water is shut in by the landmass: a port on a lake would reach no sea. */
function hasLake(owner: readonly (number | undefined)[], grid: Grid): boolean {
  const sea = new Set([0]);
  for (const i of sea) for (const n of grid.near[i]) if (owner[n] === undefined) sea.add(n);
  return sea.size + owner.filter((o) => o !== undefined).length < owner.length;
}

/** A capital's place: on the coast by one sea tile, its other five neighbours in its own country (FR-590's ring). */
const isCapitalSite = (owner: readonly (CountryId | number | undefined)[], grid: Grid, i: number) =>
  grid.near[i].length === 6 && grid.near[i].filter((n) => owner[n] === owner[i]).length === 5 && grid.near[i].some((n) => owner[n] === undefined);

/**
 * One try at growing a landmass: every country starts at its own spot and takes, in turn, the free tile beside it that
 * lies best by distance, noise and how much land is around it, until each has exactly its tiles. Undefined when a country
 * is shut in, a lake is left, a country has no place for a capital, or a Great Power touches no minor nation.
 */
function growLandmass(countries: Placed[], size: NaturalSize, rng: Rng): Landmass | undefined {
  const { cols, rows, near } = SCRATCH;
  const owner = new Array<number | undefined>(cols * rows).fill(undefined);
  const [broad, fine] = [noise(cols, rows, 5, rng), noise(cols, rows, 2, rng)];
  const target = countries.map((c) => (c.minor ? size.land.minor : size.land.power));
  const total = target.reduce((a, b) => a + b, 0);
  const spread = Math.sqrt(total) * 0.36;
  // Each country's spot: apart from the others, within the landmass
  const spots: { x: number; y: number }[] = [];
  while (spots.length < countries.length) {
    let best = CENTRE;
    let bestGap = -1;
    for (let tries = 0; tries < (countries.length === 1 ? 0 : 8); tries++) {
      const spot = { x: CENTRE.x + (rng.next() * 2 - 1) * spread * 1.25, y: CENTRE.y + (rng.next() * 2 - 1) * spread };
      const gap = Math.min(...spots.map((s) => (s.x - spot.x) ** 2 + (s.y - spot.y) ** 2), Infinity);
      if (gap > bestGap) [best, bestGap] = [spot, gap];
    }
    spots.push(best);
  }
  // A lean, so no two countries are the same blob: along a direction the distance counts less
  const leans = countries.map(() => ({ x: rng.next() * 2 - 1, y: rng.next() * 2 - 1, pull: rng.next() * 0.5 }));
  const cost = (c: number, i: number) => {
    const [x, y] = [i % cols, Math.floor(i / cols)];
    const [dx, dy] = [across(x, y) - spots[c].x, y - spots[c].y];
    const { x: lx, y: ly, pull } = leans[c];
    const along = (dx * lx + dy * ly) ** 2 / (lx * lx + ly * ly + 0.01);
    const distance = Math.sqrt(Math.max(0, dx * dx + dy * dy - along * pull)) / Math.sqrt(target[c]);
    const land = near[i].filter((n) => owner[n] !== undefined).length;
    return distance + broad(x, y) * 0.75 + fine(x, y) * 0.5 - land * 0.07;
  };
  const tiles: number[][] = countries.map(() => []);
  const frontier = countries.map(() => new Set<number>());
  const take = (c: number, i: number) => {
    owner[i] = c;
    tiles[c].push(i);
    for (const f of frontier) f.delete(i);
    for (const n of near[i]) if (owner[n] === undefined) frontier[c].add(n);
  };
  for (const [c, s] of spots.entries()) {
    const start = Math.round(s.y) * cols + Math.round(s.x);
    if (owner[start] !== undefined) return undefined;
    take(c, start);
  }
  for (let grown = countries.length; grown < total; grown++) {
    let c = 0;
    for (let o = 1; o < countries.length; o++) if (tiles[o].length * target[c] < tiles[c].length * target[o]) c = o;
    let best = -1;
    let bestCost = Infinity;
    for (const i of frontier[c]) {
      const x = i % cols;
      // The scratch's rim stays sea
      if (x === 0 || x === cols - 1 || i < cols || i >= cols * (rows - 1)) continue;
      const k = cost(c, i);
      if (k < bestCost) [best, bestCost] = [i, k];
    }
    if (best < 0) return undefined;
    take(c, best);
  }
  if (hasLake(owner, SCRATCH)) return undefined;
  const beside = (c: number) => new Set(tiles[c].flatMap((i) => near[i].map((n) => owner[n])));
  for (const [c, country] of countries.entries()) {
    if (!tiles[c].some((i) => isCapitalSite(owner, SCRATCH, i))) return undefined;
    if (!country.minor && ![...beside(c)].some((o) => o !== undefined && countries[o].minor)) return undefined;
  }
  return { countries, tiles };
}

/** Puts the landmasses on the map, the largest first, each where the sea around it is widest of a few places; undefined when one finds no room. */
function placeLandmasses(masses: readonly Landmass[], grid: Grid, rng: Rng): (CountryId | undefined)[] | undefined {
  const { cols, rows, near } = grid;
  const owner = new Array<CountryId | undefined>(cols * rows).fill(undefined);
  for (const { countries, tiles } of masses) {
    // How far each tile is from the land already there
    const far = new Array<number>(cols * rows).fill(Infinity);
    const queue = owner.flatMap((o, i) => (o === undefined ? [] : [i]));
    for (const i of queue) far[i] = 0;
    for (let q = 0; q < queue.length; q++) {
      for (const n of near[queue[q]]) if (far[n] === Infinity) { far[n] = far[queue[q]] + 1; queue.push(n); }
    }
    const all = tiles.flat().map((i) => ({ x: i % SCRATCH.cols, y: Math.floor(i / SCRATCH.cols) }));
    const [left, right] = [Math.min(...all.map((t) => t.x)), Math.max(...all.map((t) => t.x))];
    const [top, bottom] = [Math.min(...all.map((t) => t.y)), Math.max(...all.map((t) => t.y))];
    const places: { dx: number; dy: number }[] = [];
    // A sea tile round the edge; an even step down, so the rows keep their shift
    for (let dy = 1 - top; bottom + dy <= rows - 2; dy++) {
      if (dy % 2 !== 0) continue;
      for (let dx = 1 - left; right + dx <= cols - 2; dx++) {
        if (all.every((t) => far[(t.y + dy) * cols + t.x + dx] > SEA_GAP)) places.push({ dx, dy });
      }
    }
    if (places.length === 0) return undefined;
    let best = places[0];
    let bestRoom = -1;
    for (let tries = 0; tries < 3; tries++) {
      const place = places[draw(rng, places.length)];
      const room = Math.min(8, ...all.map((t) => far[(t.y + place.dy) * cols + t.x + place.dx]));
      if (room > bestRoom) [best, bestRoom] = [place, room];
    }
    tiles.forEach((own, c) => {
      for (const i of own) owner[(Math.floor(i / SCRATCH.cols) + best.dy) * cols + (i % SCRATCH.cols) + best.dx] = countries[c].id;
    });
  }
  return owner;
}

/** Every country's land on the map (FR-1450, FR-1451), tried again until the landmasses fit. */
function drawLand(countries: readonly Placed[], size: NaturalSize, grid: Grid, rng: Rng): (CountryId | undefined)[] {
  const [powers, minors] = [countries.filter((c) => !c.minor), countries.filter((c) => c.minor)];
  for (;;) {
    const masses = landmasses(powers, minors, rng).map((group) => {
      for (;;) {
        const mass = growLandmass(group, size, rng);
        if (mass) return mass;
      }
    });
    const area = (m: Landmass) => m.tiles.reduce((sum, t) => sum + t.length, 0);
    masses.sort((a, b) => area(b) - area(a));
    for (let tries = 0; tries < 12; tries++) {
      const owner = placeLandmasses(masses, grid, rng);
      if (owner) return owner;
    }
  }
}

const squared = (a: Tile, b: Tile) => (across(a.x, a.y) - across(b.x, b.y)) ** 2 + (a.y - b.y) ** 2;

/** FR-1452: of a few ways to part the country, the first without a small province, else the one whose smallest is largest. */
function provincesOf(map: GameMap, land: readonly Tile[], capital: Tile, ring: readonly Tile[], count: number, least: number, rng: Rng): Area[] {
  const smallest = (areas: readonly Area[]) => Math.min(...areas.map((a) => a.tiles.length));
  let best = partition(map, land, capital, ring, count, true, rng);
  for (let tries = 0; tries < 12 && smallest(best) < least; tries++) {
    const other = partition(map, land, capital, ring, count, false, rng);
    if (smallest(other) > smallest(best)) best = other;
  }
  return best;
}

interface Area { seat: Tile; tiles: Tile[] }

/**
 * One way to part a country into `count` provinces: the seats, spread out from the capital or (`spread` false) anywhere,
 * are moved to the middle of the land nearest them, then every province takes tiles in turn, the smallest first, nearest its seat, so they come out alike in size.
 */
function partition(map: GameMap, land: readonly Tile[], capital: Tile, ring: readonly Tile[], count: number, spread: boolean, rng: Rng): Area[] {
  const free = shuffled(land.filter((t) => t !== capital && !ring.includes(t)), rng);
  const seats = spread ? [capital] : [capital, ...free.slice(0, count - 1)];
  const gap = (t: Tile) => Math.min(...seats.map((s) => squared(s, t)));
  while (seats.length < count) seats.push(free.reduce((best, t) => (gap(t) > gap(best) ? t : best)));
  for (let pass = 0; pass < 4; pass++) {
    const near = seats.map((): Tile[] => []);
    for (const t of land) near[seats.reduce((best, s, i) => (squared(s, t) < squared(seats[best], t) ? i : best), 0)].push(t);
    for (let i = 1; i < count; i++) {
      if (near[i].length === 0) continue;
      const x = near[i].reduce((sum, t) => sum + across(t.x, t.y), 0) / near[i].length;
      const y = near[i].reduce((sum, t) => sum + t.y, 0) / near[i].length;
      const off = (t: Tile) => (across(t.x, t.y) - x) ** 2 + (t.y - y) ** 2;
      const open = free.filter((t) => t === seats[i] || !seats.includes(t));
      seats[i] = open.reduce((best, t) => (off(t) < off(best) ? t : best));
    }
  }
  const provinces = seats.map((seat): Area => ({ seat, tiles: [seat] }));
  const taken = new Set(seats);
  const inLand = new Set(land);
  while (taken.size < land.length) {
    let best: { province: Area; tile: Tile } | undefined;
    for (const province of [...provinces].sort((a, b) => a.tiles.length - b.tiles.length)) {
      for (const t of province.tiles) {
        for (const n of getAdjacentTiles(map, t.x, t.y)) {
          if (!inLand.has(n) || taken.has(n)) continue;
          if (!best || squared(n, province.seat) < squared(best.tile, province.seat)) best = { province, tile: n };
        }
      }
      if (best) break;
    }
    best!.province.tiles.push(best!.tile);
    taken.add(best!.tile);
  }
  return provinces;
}

/** FR-1453: oil land by its latitude: tundra by the poles, desert along the middle, swamp between. */
function oilTerrain(y: number, rows: number): TerrainType {
  const latitude = Math.abs((y + 0.5) / rows - 0.5) * 2;
  return latitude > 0.72 ? TerrainType.Tundra : latitude < 0.24 ? TerrainType.Desert : OIL_LAND;
}

/**
 * FR-1453, FR-1454: a country's ground. Hills and mountains take its highest land, forest its wettest, so both run on
 * across borders; the driest of the rest is open plains, and fields and oil land lie in patches of two to four between.
 */
function layGround(map: GameMap, land: readonly Tile[], capital: Tile, ring: readonly Tile[], towns: readonly Tile[], size: NaturalSize, minor: boolean, gems: boolean,
  height: (t: Tile) => number, wet: (t: Tile) => number, dry: (t: Tile) => number, rng: Rng): void {
  const plant = (tile: Tile, terrain: TerrainType, type: ResourceType | undefined, level: number, discovered = true) => {
    tile.terrain = terrain;
    if (type !== undefined) tile.resource = { type, level, discovered };
  };
  plant(capital, TerrainType.Farm, ResourceType.Grain, 0);
  for (const town of towns) town.terrain = TerrainType.Town;

  const quotas = size.quotas[minor ? "minor" : "power"];
  const left = new Map(quotas.map((q) => [q.terrain, q.sites]));
  const industry = draw(rng, 2) === 0 ? TerrainType.HardwoodForest : TerrainType.Plantation;
  // FR-590, FR-592: the same food beside every capital
  shuffled([TerrainType.Farm, TerrainType.Farm, TerrainType.Orchard, TerrainType.OpenRange, industry], rng).forEach((terrain, i) => {
    plant(ring[i], terrain, quotas.find((q) => q.terrain === terrain)!.holds[0][0], 1);
    left.set(terrain, left.get(terrain)! - 1);
  });

  const free = new Set(shuffled(land.filter((t) => t !== capital && !ring.includes(t) && !towns.includes(t)), rng));
  const sites = new Map<TerrainType, Tile[]>();
  const claim = (terrain: TerrainType, tiles: readonly Tile[]) => {
    for (const t of tiles) free.delete(t);
    sites.set(terrain, [...(sites.get(terrain) ?? []), ...tiles]);
  };
  const top = (terrain: TerrainType, rank: (t: Tile) => number) => {
    const wanted = left.get(terrain) ?? 0;
    if (wanted > 0) claim(terrain, [...free].sort((a, b) => rank(b) - rank(a)).slice(0, wanted));
  };
  if (!minor && size.nearIndustry > 0) {
    const other = industry === TerrainType.HardwoodForest ? TerrainType.Plantation : TerrainType.HardwoodForest;
    claim(other, [...free].sort((a, b) => squared(a, capital) - squared(b, capital)).slice(0, size.nearIndustry));
    left.set(other, left.get(other)! - size.nearIndustry);
  }
  for (const terrain of [TerrainType.Mountains, TerrainType.BarrenHills, TerrainType.FertileHills]) top(terrain, height);
  for (const terrain of [TerrainType.HardwoodForest, TerrainType.ScrubForest]) top(terrain, wet);
  // The plains lie together where it is driest, so the fields that fill the rest lie together too
  const fields = [OIL_LAND, TerrainType.Farm, TerrainType.Orchard, TerrainType.Plantation, TerrainType.OpenRange, TerrainType.HorseRanch];
  left.set(TerrainType.DryPlains, free.size - fields.reduce((sum, terrain) => sum + left.get(terrain)!, 0));
  top(TerrainType.DryPlains, dry);
  for (const terrain of fields) {
    let wanted = left.get(terrain) ?? 0;
    while (wanted > 0) {
      const patch = [[...free][draw(rng, free.size)]];
      const size = Math.min(wanted, terrain === TerrainType.HorseRanch ? 1 : 2 + draw(rng, 3));
      while (patch.length < size) {
        const beside = patch.flatMap((t) => getAdjacentTiles(map, t.x, t.y)).filter((t) => free.has(t) && !patch.includes(t));
        if (beside.length === 0) break;
        patch.push(beside[draw(rng, beside.length)]);
      }
      claim(terrain, patch);
      wanted -= patch.length;
    }
  }

  const shown = new Set<ResourceType>();
  for (const { terrain, holds } of quotas) {
    const own = shuffled(sites.get(terrain) ?? [], rng);
    // The capital's ring took its share of the fields first, so `own` can be shorter than this
    const resources = holds.flatMap(([type, n]) => new Array<ResourceType>(n).fill(type));
    if (gems && terrain === TerrainType.Mountains) resources.push(ResourceType.Gems);
    own.forEach((tile, i) => {
      const type = resources[i];
      const kind = terrain === OIL_LAND ? oilTerrain(tile.y, map.config.rows) : terrain;
      // As before edition 6: a minor's land is worked, one seam of each metal and fuel open and the others hidden; its
      // gems mine is open too (FR-931), its oil is not
      const hidden = type !== undefined && HIDDEN.includes(type);
      const open = !hidden || (minor && type !== ResourceType.Oil && !shown.has(type));
      if (hidden && open) shown.add(type);
      plant(tile, kind, type, minor && open && !FIXED.includes(kind) ? 1 : 0, open);
    });
  }
  for (const tile of sites.get(TerrainType.DryPlains)!) plant(tile, TerrainType.DryPlains, ResourceType.Grain, 0);
}

/** What the plan hands back, as `randomWorldPlan` does: the land before its capitals are founded. */
export interface NaturalPlan { map: GameMap; capitals: Record<CountryId, TileId>; provinces: Province[] }

/**
 * FR-1450 to FR-1454: the original's world on land edition 6, and FR-1457, FR-1458: Standard and Large on edition 7, fixed
 * by the seed and the countries alone. `nameOf` gives a country's n-th province its name.
 */
export function naturalWorldPlan(seed: number, mapSize: RandomMapSize, powers: readonly Country[], minors: readonly Country[],
  nameOf: (country: Country, i: number, minor: boolean) => string): NaturalPlan {
  const rng = createMulberry32(seed);
  const size = mapSize === "original" ? ORIGINAL_SIZE : SMALLER_SIZES[mapSize];
  const { cols, rows } = mapSize === "original" ? NATURAL_MAP : mapFor(size, powers.length, minors.length);
  const grid = gridOf(cols, rows);
  const countries: Placed[] = [...powers.map((c) => ({ ...c, minor: false })), ...minors.map((c) => ({ ...c, minor: true }))];
  const owner = drawLand(countries, size, grid, rng);
  const map: GameMap = {
    config: { cols, rows, style: MapStyle.HexGrid },
    tiles: Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x): Tile => ({
      id: createTileId(x, y), x, y, terrain: owner[y * cols + x] === undefined ? TerrainType.Water : TerrainType.DryPlains,
      workers: [], explored: true, visible: true,
    }))),
  };
  const ownerOf = (t: Tile) => owner[t.y * cols + t.x];
  // 0 by the sea, 1 a tile in, 2 farther: ranges keep off the shore where the land has room
  const byTheSea = (t: Tile) => getAdjacentTiles(map, t.x, t.y).some(isOcean);
  const inland = (t: Tile) => (byTheSea(t) ? 0 : getAdjacentTiles(map, t.x, t.y).some(byTheSea) ? 1 : 2);
  // Ridges: highest where broad noise crosses its middle, so high land lies in lines rather than spots
  const [ridge, rough, damp, dampFine, open] = [noise(cols, rows, 9, rng), noise(cols, rows, 3, rng), noise(cols, rows, 5, rng), noise(cols, rows, 2, rng), noise(cols, rows, 4, rng)];
  const height = (t: Tile) => inland(t) * 0.12 + 1 - Math.abs(ridge(t.x, t.y) * 2 - 1) * 1.6 + rough(t.x, t.y) * 0.3;
  const dry = (t: Tile) => open(t.x, t.y);
  const wet = (t: Tile) => damp(t.x, t.y) + dampFine(t.x, t.y) * 0.35;
  const withGems = new Set(shuffled(minors, rng).slice(0, Math.ceil(minors.length * GEM_MINORS / ORIGINAL_WORLD.minorNations)).map((m) => m.id));
  const capitals: Record<CountryId, TileId> = {};
  const provinces: Province[] = [];
  for (const country of countries) {
    const land = map.tiles.flat().filter((t) => ownerOf(t) === country.id);
    const coastal = shuffled(land.filter((t) => isCapitalSite(owner, grid, t.y * cols + t.x)), rng);
    // The capital lies as near the middle of its country as the coast allows, of a few places
    const middle = (t: Tile) => land.reduce((sum, o) => sum + squared(t, o), 0);
    const capital = coastal.slice(0, 4).reduce((best, t) => (middle(t) < middle(best) ? t : best));
    capitals[country.id] = capital.id;
    const ring = getAdjacentTiles(map, capital.x, capital.y).filter((t) => !isOcean(t));
    const kind = country.minor ? "minor" : "power";
    const areas = provincesOf(map, land, capital, ring, size.provinces[kind], size.provinceTiles, rng);
    layGround(map, land, capital, ring, areas.slice(1).map((a) => a.seat), size, country.minor, withGems.has(country.id), height, wet, dry, rng);
    areas.forEach(({ seat, tiles }, i) => {
      // As on the block maps: a country of one province has no number
      const id = areas.length === 1 ? `province-${country.id}` : `province-${country.id}-${i + 1}`;
      provinces.push({ id, name: nameOf(country, i, country.minor), ownerId: country.id, startOwnerId: country.id, seatTileId: seat.id, tileIds: tiles.map((t) => t.id) });
      for (const t of tiles) t.provinceId = id;
    });
    if (!country.minor) for (const t of land) map.tiles[t.y][t.x] = withOwner(t, country.id);
  }
  return { map, capitals, provinces };
}
