import type { CountryId, TileId } from "@/types/Common";
import { MapStyle, type GameMap } from "@/types/Map";
import type { Province } from "@/types/Province";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import { normalizeGreatPowers, normalizeMinorNations, normalizeRandomMapSize, type GreatPowerCount, type LandEdition, type MinorNationCount, type RandomMapSize } from "@/types/World";
import { createTileId, parseTileIdToArray } from "@/utils/tileIdUtils";
import { getAdjacentTiles } from "../map/mapHelpers";
import { createMulberry32, type Rng } from "../rng";
import { MINOR_FOUNDINGS } from "./continent";
import { withOwner } from "./provinces";
import { traceRivers } from "./rivers";
import { placeStartCivilians, powerFoundings, startNation, START_FOUNDINGS, type PowerFounding } from "./startWorld";
import type { World } from "./worlds";

const dimensions = {
  standard: { cols: 24, rows: 16, width: 6, depth: 4 },
  large: { cols: 32, rows: 20, width: 9, depth: 6 },
} as const;

/** FR-802: with 3 or 4 Great Powers the map has a third band of land, so it is taller; the width is the same. */
const tallRows = { standard: 24, large: 30 } as const;

const terrain = {
  [ResourceType.Grain]: TerrainType.Farm,
  [ResourceType.Fruit]: TerrainType.Orchard,
  [ResourceType.Livestock]: TerrainType.OpenRange,
  [ResourceType.Cotton]: TerrainType.Plantation,
  [ResourceType.Timber]: TerrainType.HardwoodForest,
  [ResourceType.Coal]: TerrainType.BarrenHills,
  [ResourceType.IronOre]: TerrainType.BarrenHills,
};
type SiteResource = keyof typeof terrain;
const palette = Object.keys(terrain) as SiteResource[];

const draw = (rng: Rng, count: number) => Math.floor(rng.next() * count);

function shuffled<T>(values: readonly T[], rng: Rng): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = draw(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** A landmass joining both powers to one minor, and three minor islands sharing its sea. */
function countryOrigins(cols: number, rows: number, width: number, rng: Rng) {
  const powers = shuffled(START_FOUNDINGS, rng);
  const minors = shuffled(MINOR_FOUNDINGS, rng);
  const mainland = [powers[0], minors[0], powers[1]];
  const bands = shuffled([mainland, minors.slice(1)], rng);
  const origins = new Map<CountryId, { x: number; y: number }>();
  bands.forEach((countries, band) => {
    const gap = countries === mainland ? 0 : 1;
    const span = 3 * width + 2 * gap;
    const left = 1 + draw(rng, cols - span - 1);
    countries.forEach((country, i) => origins.set(country.id, { x: left + i * (width + gap), y: 1 + band * rows / 2 }));
  });
  return origins;
}

/**
 * FR-802: 3 or 4 Great Powers. Three bands of land, in a shuffled order down the map: the stock mainland (two powers and a
 * minor between them), a second mainland (the third power, a minor, and the fourth power if there is one) and the two
 * remaining minors as islands. Every power borders a minor by land; the islands are reached by sea.
 */
function manyPowerOrigins(powerList: readonly PowerFounding[], cols: number, rows: number, width: number, rng: Rng) {
  const powers = shuffled(powerList, rng);
  const minors = shuffled(MINOR_FOUNDINGS, rng);
  const first = [powers[0], minors[0], powers[1]];
  const second = powers.length > 3 ? [powers[2], minors[1], powers[3]] : [powers[2], minors[1]];
  const islands = minors.slice(2);
  const bands = shuffled([first, second, islands], rng);
  const origins = new Map<CountryId, { x: number; y: number }>();
  bands.forEach((countries, band) => {
    const gap = countries === islands ? 1 : 0;
    const span = countries.length * width + (countries.length - 1) * gap;
    const left = 1 + draw(rng, cols - span - 1);
    countries.forEach((country, i) => origins.set(country.id, { x: left + i * (width + gap), y: 1 + band * Math.floor(rows / 3) }));
  });
  return origins;
}

/**
 * FR-843: the fifth to sixteenth minor nations of a Large Random game with 8, 12 or 16, after the stock four, in this
 * order. One-province countries placed by the plan like the stock minors. The remake's own names, none from the original.
 */
export const EXTRA_MINOR_FOUNDINGS: readonly { id: string; name: string }[] = [
  "Halvane", "Kestria", "Mirovel", "Tarrenmark", "Velsland", "Dorvania",
  "Carethia", "Norrholm", "Selvaine", "Brastovia", "Ystrel", "Gallmora",
].map((name, i) => ({ id: `minor-${i + 5}`, name }));

type MinorPlace = { id: string; name: string };

/** FR-843: the minors of a game with `count` of them, the stock four first. */
const minorFoundings = (count: MinorNationCount): readonly MinorPlace[] =>
  count === 4 ? MINOR_FOUNDINGS : [...MINOR_FOUNDINGS, ...EXTRA_MINOR_FOUNDINGS].slice(0, count);

/** FR-845: the cells of a bigger Large map: 32 columns (the Large width) by 10 rows (a band of the taller map, FR-802). */
const CELL = { cols: 32, rows: 10 } as const;

/**
 * FR-845: more than 4 Great Powers or 4 minors on Large. Groups of land: each two powers with a minor between them on one
 * mainland (an odd last power with its minor), the other minors as islands in threes one column apart. The groups go in a
 * shuffled order into cells of 32 x 10, two across from 4 groups on, so every power borders a minor by land and the
 * islands are reached by sea.
 */
function biggerWorldLayout(powerList: readonly PowerFounding[], minorList: readonly MinorPlace[], width: number, rng: Rng) {
  const powers = shuffled(powerList, rng);
  const minors = shuffled(minorList, rng);
  const groups: { countries: { id: CountryId }[]; gap: number }[] = [];
  let minor = 0;
  for (let i = 0; i < powers.length; i += 2) {
    groups.push({ countries: [powers[i], minors[minor++], ...powers.slice(i + 1, i + 2)], gap: 0 });
  }
  for (; minor < minors.length; minor += 3) groups.push({ countries: minors.slice(minor, minor + 3), gap: 1 });
  const across = groups.length >= 4 ? 2 : 1;
  const cols = CELL.cols * across;
  const rows = CELL.rows * Math.ceil(groups.length / across);
  const origins = new Map<CountryId, { x: number; y: number }>();
  shuffled(groups, rng).forEach(({ countries, gap }, cell) => {
    const cellX = (cell % across) * CELL.cols;
    const cellY = Math.floor(cell / across) * CELL.rows;
    const span = countries.length * width + (countries.length - 1) * gap;
    const left = cellX + 1 + draw(rng, CELL.cols - span - 1);
    countries.forEach((country, i) => origins.set(country.id, { x: left + i * (width + gap), y: cellY + 1 }));
  });
  return { cols, rows, origins };
}

interface Footprint {
  land: Set<Tile>;
  capital: Tile;
  ring: Tile[];
}

/** Shuffling the same offsets onto the far shore keeps the area exactly width × depth.
 * Every column contains the middle two rows, including at the two mainland borders. */
function footprint(map: GameMap, origin: { x: number; y: number }, width: number, depth: number, rng: Rng): Footprint {
  const column = 1 + draw(rng, width - 2);
  const capitalY = origin.y + 1;
  const coast = Array.from({ length: width }, () => draw(rng, 3));
  coast[column - 1] = coast[column] = coast[column + 1] = 1;
  // The diagonal above the Farm is land; the hex directly above it stays open to the sea.
  coast[column + (capitalY % 2 === 0 ? -1 : 1)] = 0;
  const farCoast = shuffled(coast, rng);
  const land = new Set<Tile>();
  for (let dx = 0; dx < width; dx++) {
    for (let dy = coast[dx]; dy < depth + farCoast[dx]; dy++) {
      land.add(map.tiles[origin.y + dy][origin.x + dx]);
    }
  }
  const capital = map.tiles[capitalY][origin.x + column];
  return { land, capital, ring: getAdjacentTiles(map, capital.x, capital.y).filter(t => land.has(t)) };
}

function plant(tile: Tile, type: SiteResource, level: number, discovered: boolean): void {
  tile.terrain = terrain[type];
  tile.resource = { type, level, discovered };
}

/**
 * The country's sites: the capital's grain, its ring, then a shuffled budget of the seven resources over the rest of its
 * land. FR-932 (land edition 5): the seats that are not the capital (`towns`) are Town tiles with no resource and are left
 * out of the budget, and every country cycles the same game-wide `order` of the seven, so each resource's count still
 * differs by at most one site between countries (FR-592) though a Great Power has three tiles fewer to fill than a minor.
 */
function placeResources({ land, capital, ring }: Footprint, minor: boolean, rng: Rng, towns: readonly Tile[] = [],
  order?: readonly SiteResource[]): void {
  const types = order ?? shuffled(palette, rng);
  const budget = Array.from({ length: land.size - 1 - towns.length }, (_, i) => types[i % types.length]);
  const industry = draw(rng, 2) === 0 ? ResourceType.Timber : ResourceType.Cotton;
  const ringTypes = shuffled([ResourceType.Grain, ResourceType.Grain, ResourceType.Fruit, ResourceType.Livestock, industry] as const, rng);
  plant(capital, ResourceType.Grain, 0, true);
  ring.forEach((tile, i) => {
    plant(tile, ringTypes[i], 1, true);
    budget.splice(budget.indexOf(ringTypes[i]), 1);
  });
  for (const town of towns) {
    town.terrain = TerrainType.Town;
    delete town.resource;
  }
  const remaining = shuffled(budget, rng);
  const exposed = new Set<SiteResource>();
  for (const tile of land) {
    if (tile === capital || ring.includes(tile) || towns.includes(tile)) continue;
    const type = remaining.pop()!;
    const seam = type === ResourceType.Coal || type === ResourceType.IronOre;
    // A minor can sell one working seam of each metal/fuel; the others await prospecting.
    const discovered = !seam || (minor && !exposed.has(type));
    plant(tile, type, minor && discovered ? 1 : 0, discovered);
    exposed.add(type);
  }
}

/** Spread seats over the footprint; the shuffled candidates break distance ties by seed. */
function seatsOf({ capital, ring, land }: Footprint, minor: boolean, rng: Rng): Tile[] {
  const seats = [capital];
  if (minor) return seats;
  const candidates = shuffled([...land].filter(t => t !== capital && !ring.includes(t)), rng);
  while (seats.length < 4) {
    const distance = (t: Tile) => Math.min(...seats.map(s => (s.x - t.x) ** 2 + (s.y - t.y) ** 2));
    seats.push(candidates.reduce((best, t) => distance(t) > distance(best) ? t : best));
  }
  return seats;
}

/**
 * FR-809: a Great Power's four provinces on the Random map have place names (the capital's region first), read as town
 * names on the map, on land edition 2 (FR-684; older saves and engine baselines keep "Province n"); a country without a
 * list keeps "Province n" too. Fixed by country, so no RNG draw moves.
 */
const PROVINCE_NAMES: Readonly<Record<string, readonly [string, string, string, string]>> = {
  "nation-1": ["Crownmere", "Ashford", "Holloway", "Brackenfield"],
  "nation-2": ["Valcourt", "Dunmarsh", "Orvenne", "Saltreach"],
  "nation-3": ["Corvane", "Highmoor", "Ravensholt", "Merrowdale"],
  "nation-4": ["Eastwold", "Fenwick", "Greyhaven", "Thornby"],
  // FR-841
  "nation-5": ["Rosvane", "Larkmoor", "Easthollow", "Brightwater"],
  "nation-6": ["Aldwick", "Stonereach", "Marrowfield", "Kingsfell"],
  "nation-7": ["Kaldermark", "Ironvale", "Duskmoor", "Westerholm"],
};

function partition(map: GameMap, country: { id: CountryId; name: string }, area: Footprint, seats: readonly Tile[], minor: boolean,
  named: boolean): Province[] {
  const provinces = seats.map((seat, i): Province => ({
    id: minor ? `province-${country.id}` : `province-${country.id}-${i + 1}`,
    name: minor ? country.name : `${country.name} ${(named && PROVINCE_NAMES[country.id]?.[i]) || `Province ${i + 1}`}`,
    ownerId: country.id, startOwnerId: country.id, seatTileId: seat.id, tileIds: [],
  }));
  // Each tile enters the queue once, via a neighbour already in its province.
  const queue = seats.map((tile, i) => ({ tile, province: provinces[i] }));
  for (const { tile, province } of queue) tile.provinceId = province.id;
  for (let i = 0; i < queue.length; i++) {
    const { tile, province } = queue[i];
    province.tileIds.push(tile.id);
    for (const next of getAdjacentTiles(map, tile.x, tile.y)) {
      if (!area.land.has(next) || next.provinceId) continue;
      next.provinceId = province.id;
      queue.push({ tile: next, province });
    }
  }
  // Keep tile identities stable while the flood-fill uses the footprint set.
  if (!minor) {
    for (const tile of area.land) map.tiles[tile.y][tile.x] = withOwner(tile, country.id);
  }
  return provinces;
}

/**
 * FR-588–592. This is the map immediately before the selected coastal Farms become capitals. FR-802: 3 or 4 Great Powers.
 * FR-845: on Large, up to 7 Great Powers and 16 minors. FR-932 (`townSeats`, land edition 5): each country's seats are
 * chosen from the footprint before its resources, those that are not the capital are Town tiles with no resource, and one
 * order of the seven resources serves every country; without it every draw is as before edition 5.
 */
export function randomWorldPlan(seed: number, size: RandomMapSize = "standard", greatPowers: GreatPowerCount = 2, named = false,
  minorNations: MinorNationCount = 4, townSeats = false) {
  const rng = createMulberry32(seed);
  const count = normalizeGreatPowers(greatPowers);
  const minorCount = normalizeMinorNations(minorNations);
  const mapSize = normalizeRandomMapSize(size);
  const { width, depth } = dimensions[mapSize];
  const powers = count === 2 ? START_FOUNDINGS : powerFoundings(count);
  const minors = minorFoundings(minorCount);
  // The stock game keeps its own draw order, so every 2-power world is the same as before FR-802, and every world of at
  // most 4 powers and 4 minors the same as before FR-845.
  const bigger = count > 4 || minorCount > 4;
  const layout = bigger ? biggerWorldLayout(powers, minors, width, rng) : undefined;
  const cols = layout?.cols ?? dimensions[mapSize].cols;
  const rows = layout?.rows ?? (count === 2 ? dimensions[mapSize].rows : tallRows[mapSize]);
  const map: GameMap = {
    config: { cols, rows, style: MapStyle.HexGrid },
    tiles: Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => ({
      id: createTileId(x, y), x, y, terrain: TerrainType.Water, workers: [], explored: true, visible: true,
    }))),
  };
  const origins = layout?.origins ??
    (count === 2 ? countryOrigins(cols, rows, width, rng) : manyPowerOrigins(powers, cols, rows, width, rng));
  const capitals: Record<CountryId, TileId> = {};
  const powerIds = new Set(powers.map(p => p.id));
  const order = townSeats ? shuffled(palette, rng) : undefined;
  const provinces = [...powers, ...minors].flatMap(country => {
    const minor = !powerIds.has(country.id);
    const area = footprint(map, origins.get(country.id)!, width, depth, rng);
    let seats: Tile[];
    if (townSeats) {
      seats = seatsOf(area, minor, rng);
      placeResources(area, minor, rng, seats.slice(1), order);
    } else {
      // Before edition 5 the seats are drawn after the resources, and a seat keeps its resource
      placeResources(area, minor, rng);
      seats = seatsOf(area, minor, rng);
    }
    capitals[country.id] = area.capital.id;
    return partition(map, country, area, seats, minor, named);
  });
  return { map, capitals, provinces };
}

/**
 * FR-690 (land edition 3): mountains among the mineral hills. In each province (minor nations' too), its barren hills (the
 * coal and iron) in map order, every second one stands in mountains and keeps its mineral; the rest stay barren hills. No
 * RNG draw, so the rest of the map is the same as edition 2's.
 */
export function raiseMountains(map: GameMap, provinces: readonly Province[]): void {
  for (const province of provinces) {
    const seams = province.tileIds
      .map((id) => { const [x, y] = parseTileIdToArray(id); return map.tiles[y][x]; })
      .filter((t) => t.terrain === TerrainType.BarrenHills)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    seams.forEach((tile, i) => {
      if (i % 2 === 1) map.tiles[tile.y][tile.x] = { ...tile, terrain: TerrainType.Mountains };
    });
  }
}

export function randomWorld(seed = 0, size: RandomMapSize = "standard", greatPowers: GreatPowerCount = 2, edition: LandEdition = 1,
  minorNations: MinorNationCount = 4): World {
  const count = normalizeGreatPowers(greatPowers);
  const minorCount = normalizeMinorNations(minorNations);
  const { map, capitals, provinces } = randomWorldPlan(seed, size, count, edition >= 2, minorCount, edition >= 5);
  if (edition >= 3) raiseMountains(map, provinces);
  const foundings = count === 2 ? START_FOUNDINGS : powerFoundings(count);
  if (edition >= 4) traceRivers(map, provinces, capitals, new Set(foundings.map((f) => f.id)));
  const nations = foundings.map(startNation);
  const minors = minorFoundings(minorCount).map(({ id, name }) => ({ id, name, capitalTileId: capitals[id] }));
  for (const [countryId, site] of Object.entries(capitals)) {
    const [x, y] = parseTileIdToArray(site);
    const tile = map.tiles[y][x];
    tile.terrain = TerrainType.Capital;
    delete tile.resource;
    const power = nations.find(n => n.id === countryId);
    if (power) tile.cityId = power.cities[0];
  }
  return { map: placeStartCivilians(map, nations), nations, minorNations: minors, provinces };
}
