import type { CountryId, TileId } from "@/types/Common";
import { MapStyle, type GameMap } from "@/types/Map";
import type { Province } from "@/types/Province";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";
import { normalizeGreatPowers, normalizeMinorNations, normalizeRandomMapSize, ORIGINAL_WORLD, type GreatPowerCount, type LandEdition, type MinorNationCount, type RandomMapSize } from "@/types/World";
import { createTileId, parseTileIdToArray } from "@/utils/tileIdUtils";
import { getAdjacentTiles } from "../map/mapHelpers";
import { createMulberry32, type Rng } from "../rng";
import { MINOR_FOUNDINGS } from "./continent";
import { naturalWorldPlan } from "./naturalWorld";
import { withOwner } from "./provinces";
import { traceRivers } from "./rivers";
import { placeStartCivilians, powerFoundings, startNation, START_FOUNDINGS, type PowerFounding } from "./startWorld";
import type { World } from "./worlds";

/** Every country's land is `width` x `depth` tiles. FR-802: with 3 or 4 Great Powers the map has a third band of land, so it is taller (`tallRows`); the width is the same. */
const dimensions = {
  standard: { cols: 24, rows: 16, tallRows: 24, width: 6, depth: 4 },
  large: { cols: 32, rows: 20, tallRows: 30, width: 9, depth: 6 },
} as const;

/**
 * FR-1144 (inferred: "a dozen or more" tiles a province, rules 02 §1): on the original's world a Great Power's land is
 * 12 x 8 tiles (8 provinces of 12) and a minor's 8 x 6 (4 of 12), laid out by FR-845's groups in cells of 34 x 12.
 */
const ORIGINAL_LAND = { power: { width: 12, depth: 8 }, minor: { width: 8, depth: 6 } } as const;
const ORIGINAL_CELL = { cols: 34, rows: 12 } as const;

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
 * islands are reached by sea. FR-1144: the original's world, its countries `widthOf` wide, in cells of 34 x 12.
 */
function biggerWorldLayout(powerList: readonly PowerFounding[], minorList: readonly MinorPlace[], widthOf: (country: { id: CountryId }) => number,
  cell: { cols: number; rows: number }, rng: Rng) {
  const powers = shuffled(powerList, rng);
  const minors = shuffled(minorList, rng);
  const groups: { countries: { id: CountryId }[]; gap: number }[] = [];
  let minor = 0;
  for (let i = 0; i < powers.length; i += 2) {
    groups.push({ countries: [powers[i], minors[minor++], ...powers.slice(i + 1, i + 2)], gap: 0 });
  }
  for (; minor < minors.length; minor += 3) groups.push({ countries: minors.slice(minor, minor + 3), gap: 1 });
  const across = groups.length >= 4 ? 2 : 1;
  const cols = cell.cols * across;
  const rows = cell.rows * Math.ceil(groups.length / across);
  const origins = new Map<CountryId, { x: number; y: number }>();
  shuffled(groups, rng).forEach(({ countries, gap }, index) => {
    const cellX = (index % across) * cell.cols;
    const cellY = Math.floor(index / across) * cell.rows;
    const span = countries.reduce((sum, country) => sum + widthOf(country), 0) + (countries.length - 1) * gap;
    let x = cellX + 1 + draw(rng, cell.cols - span - 1);
    for (const country of countries) {
      origins.set(country.id, { x, y: cellY + 1 });
      x += widthOf(country) + gap;
    }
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

/** Spread `count` seats over the footprint, the capital first; the shuffled candidates break distance ties by seed. */
function seatsOf({ capital, ring, land }: Footprint, count: number, rng: Rng): Tile[] {
  const seats = [capital];
  if (count === 1) return seats;
  const candidates = shuffled([...land].filter(t => t !== capital && !ring.includes(t)), rng);
  while (seats.length < count) {
    const distance = (t: Tile) => Math.min(...seats.map(s => (s.x - t.x) ** 2 + (s.y - t.y) ** 2));
    seats.push(candidates.reduce((best, t) => distance(t) > distance(best) ? t : best));
  }
  return seats;
}

/**
 * FR-809: a Great Power's four provinces on the Random map have place names (the capital's region first), read as town
 * names on the map, on land edition 2 (FR-684; older saves and engine baselines keep "Province n"); a country without a
 * list keeps "Province n" too. Fixed by country, so no RNG draw moves. FR-1146: the last four of each list name the
 * provinces 5 to 8 of the original's world.
 */
const PROVINCE_NAMES: Readonly<Record<string, readonly string[]>> = {
  "nation-1": ["Crownmere", "Ashford", "Holloway", "Brackenfield", "Wexmoor", "Lindenvale", "Harrowgate", "Eldermouth"],
  "nation-2": ["Valcourt", "Dunmarsh", "Orvenne", "Saltreach", "Belmaris", "Corlaine", "Vintremont", "Sablecourt"],
  "nation-3": ["Corvane", "Highmoor", "Ravensholt", "Merrowdale", "Thistlemere", "Gorsebrook", "Wyrmford", "Ottervale"],
  "nation-4": ["Eastwold", "Fenwick", "Greyhaven", "Thornby", "Coldbeck", "Ashenby", "Redmarsh", "Kettleby"],
  // FR-841
  "nation-5": ["Rosvane", "Larkmoor", "Easthollow", "Brightwater", "Silverbrook", "Dawnmere", "Amberleigh", "Willowfen"],
  "nation-6": ["Aldwick", "Stonereach", "Marrowfield", "Kingsfell", "Oakhurst", "Fallowby", "Quarrydale", "Hearthwood"],
  "nation-7": ["Kaldermark", "Ironvale", "Duskmoor", "Westerholm", "Skarnholm", "Glimmerdal", "Varnstad", "Frostvik"],
};

/** A province's name: a Great Power's from its list (FR-809), a minor's its own name, and on the original's world (FR-1146) "<minor> Province n" after the capital's. */
function provinceName(country: { id: CountryId; name: string }, i: number, minor: boolean, named: boolean): string {
  if (minor) return i === 0 ? country.name : `${country.name} Province ${i + 1}`;
  return `${country.name} ${(named && PROVINCE_NAMES[country.id]?.[i]) || `Province ${i + 1}`}`;
}

function partition(map: GameMap, country: { id: CountryId; name: string }, area: Footprint, seats: readonly Tile[], minor: boolean,
  named: boolean): Province[] {
  const provinces = seats.map((seat, i): Province => ({
    // A country of one province (a minor of the stock worlds) has no number
    id: seats.length === 1 ? `province-${country.id}` : `province-${country.id}-${i + 1}`,
    name: provinceName(country, i, minor, named),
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

/** FR-1144: the Great Powers and minors of a Random world of this size; the original's world has its own (7 and 16). */
function countsOf(size: RandomMapSize, greatPowers: unknown, minorNations: unknown): { count: GreatPowerCount; minorCount: MinorNationCount } {
  return normalizeRandomMapSize(size) === "original"
    ? { count: ORIGINAL_WORLD.greatPowers, minorCount: ORIGINAL_WORLD.minorNations }
    : { count: normalizeGreatPowers(greatPowers), minorCount: normalizeMinorNations(minorNations) };
}

/**
 * FR-588–592. This is the map immediately before the selected coastal Farms become capitals. FR-802: 3 or 4 Great Powers.
 * FR-845: on Large, up to 7 Great Powers and 16 minors. FR-932 (`townSeats`, land edition 5): each country's seats are
 * chosen from the footprint before its resources, those that are not the capital are Town tiles with no resource, and one
 * order of the seven resources serves every country; without it every draw is as before edition 5. FR-1144: the original's
 * world, 7 Great Powers of 8 provinces and 16 minors of 4, whatever counts are given.
 */
export function randomWorldPlan(seed: number, size: RandomMapSize = "standard", greatPowers: GreatPowerCount = 2, named = false,
  minorNations: MinorNationCount = 4, townSeats = false) {
  const rng = createMulberry32(seed);
  const { count, minorCount } = countsOf(size, greatPowers, minorNations);
  const mapSize = normalizeRandomMapSize(size);
  const stock = mapSize === "original" ? undefined : dimensions[mapSize];
  const landOf = (minor: boolean) => stock ?? (minor ? ORIGINAL_LAND.minor : ORIGINAL_LAND.power);
  const provinceCount = (minor: boolean) =>
    stock ? (minor ? 1 : 4) : minor ? ORIGINAL_WORLD.minorProvinces : ORIGINAL_WORLD.powerProvinces;
  const powers = count === 2 ? START_FOUNDINGS : powerFoundings(count);
  const minors = minorFoundings(minorCount);
  const powerIds = new Set(powers.map(p => p.id));
  // The stock game keeps its own draw order, so every 2-power world is the same as before FR-802, and every world of at
  // most 4 powers and 4 minors the same as before FR-845.
  const layout = !stock || count > 4 || minorCount > 4
    ? biggerWorldLayout(powers, minors, country => landOf(!powerIds.has(country.id)).width, stock ? CELL : ORIGINAL_CELL, rng)
    : undefined;
  // Only a stock size goes without the groups' layout
  const cols = layout?.cols ?? stock!.cols;
  const rows = layout?.rows ?? (count === 2 ? stock!.rows : stock!.tallRows);
  const map: GameMap = {
    config: { cols, rows, style: MapStyle.HexGrid },
    tiles: Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => ({
      id: createTileId(x, y), x, y, terrain: TerrainType.Water, workers: [], explored: true, visible: true,
    }))),
  };
  const origins = layout?.origins ??
    (count === 2 ? countryOrigins(cols, rows, stock!.width, rng) : manyPowerOrigins(powers, cols, rows, stock!.width, rng));
  const capitals: Record<CountryId, TileId> = {};
  const order = townSeats ? shuffled(palette, rng) : undefined;
  const provinces = [...powers, ...minors].flatMap(country => {
    const minor = !powerIds.has(country.id);
    const { width, depth } = landOf(minor);
    const area = footprint(map, origins.get(country.id)!, width, depth, rng);
    let seats: Tile[];
    if (townSeats) {
      seats = seatsOf(area, provinceCount(minor), rng);
      placeResources(area, minor, rng, seats.slice(1), order);
    } else {
      // Before edition 5 the seats are drawn after the resources, and a seat keeps its resource
      placeResources(area, minor, rng);
      seats = seatsOf(area, provinceCount(minor), rng);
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
  const { count, minorCount } = countsOf(size, greatPowers, minorNations);
  const foundings = count === 2 ? START_FOUNDINGS : powerFoundings(count);
  // FR-1450: from land edition 6 the original's world is drawn as natural land, its mountains with it; FR-1459: from 7 every size
  const mapSize = normalizeRandomMapSize(size);
  const natural = edition >= (mapSize === "original" ? 6 : 7);
  const { map, capitals, provinces } = natural
    ? naturalWorldPlan(seed, mapSize, foundings, minorFoundings(minorCount), (country, i, minor) => provinceName(country, i, minor, true))
    : randomWorldPlan(seed, size, count, edition >= 2, minorCount, edition >= 5);
  if (edition >= 3 && !natural) raiseMountains(map, provinces);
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
