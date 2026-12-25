// FR-1450 to FR-1455 (land edition 6): the original's world as natural land; FR-1457 to FR-1459 (edition 7): Standard and Large too. Measures of the original:
// docs/report/original-comparison-2026-12-11/original (10-diplomacy-information.jpg, 04-map-start-50000.jpg, easy/e02).
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ResourceDevelopmentTable } from '@/definisions/ResourceDevelopment';
import { hasLandRoute } from '@/engine/diplomacy/queries';
import { getAdjacentTiles, isAdjacentToOcean, isOcean } from '@/engine/map/mapHelpers';
import { minorOffers } from '@/engine/market/partners';
import { homeApproach, portApproach } from '@/engine/navy/approaches';
import { newGame } from '@/engine/newGame';
import { isPortSite } from '@/engine/orders/queries';
import { GEM_MINORS, NATURAL_LAND, NATURAL_MAP, SMALLER_SIZES } from '@/engine/world/naturalWorld';
import type { GameState } from '@/types/GameState';
import { ResourceType as R } from '@/types/Resource';
import { TerrainType as T, type Tile } from '@/types/Tile';
import type { GreatPowerCount, LandEdition, MinorNationCount } from '@/types/World';
import { runGame } from './sim/harness';

const natural = (seed: number, landEdition: LandEdition = 6) => newGame({ seed, world: 'random', randomMapSize: 'original', landEdition });
const seeds = [0, ...Array.from({ length: 40 }, (_, i) => i + 1), 1815, 4294967295, 2813929771];
/** The worlds of land editions 1 to 5 as `main` built them before edition 6 (commit bb03ad4). */
const PINS = ['aa82cb01dd21239c', '84d99866d49cc684', 'cd3afc7d38e7632a', 'b557f94597df4a96', 'c8aac907003fd79b'];
/** The original's world on edition 6 for seeds 1, 7 and 9, as `main` built it before edition 7 (commit 5c18e301). */
const EDITION_6_PINS = ['651c6d450fb6ab31', 'cdd37009ddff8f42', 'c9c35c026ed218e3'];
const digest = (g: GameState) => createHash('sha256').update(JSON.stringify([g.map, g.provinces])).digest('hex').slice(0, 16);
const near = (g: GameState, t: Tile) => getAdjacentTiles(g.map, t.x, t.y);
const countriesOf = (g: GameState) => [...g.nations, ...g.minorNations].map(c => c.id);

/** Each country's tiles, by its provinces. */
function landOf(g: GameState): Map<string, Tile[]> {
  const byId = new Map(g.map.tiles.flat().map(t => [t.id, t]));
  const land = new Map(countriesOf(g).map(id => [id, [] as Tile[]]));
  for (const p of g.provinces) land.get(p.ownerId)!.push(...p.tileIds.map(id => byId.get(id)!));
  return land;
}
function reach(g: GameState, from: Tile, open: (t: Tile) => boolean): Set<string> {
  const seen = new Set([from.id]);
  const queue = [from];
  for (const t of queue) for (const n of near(g, t)) if (open(n) && !seen.has(n.id)) { seen.add(n.id); queue.push(n); }
  return seen;
}
/** The share of a country's bounding box that is its land: 1 is a rectangle. */
function boxShare(tiles: readonly Tile[]): number {
  const [xs, ys] = [tiles.map(t => t.x), tiles.map(t => t.y)];
  return tiles.length / ((Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1));
}
const count = (tiles: readonly Tile[], test: (t: Tile) => boolean) => tiles.filter(test).length;
const ALLOWED: Record<string, readonly (R | undefined)[]> = {
  [T.DryPlains]: [R.Grain], [T.Farm]: [R.Grain], [T.Orchard]: [R.Fruit], [T.Plantation]: [R.Cotton], [T.OpenRange]: [R.Livestock],
  [T.FertileHills]: [R.Wool], [T.HorseRanch]: [R.Horses], [T.HardwoodForest]: [R.Timber], [T.ScrubForest]: [R.Timber],
  [T.BarrenHills]: [R.Coal, R.IronOre, undefined], [T.Mountains]: [R.Coal, R.IronOre, R.Gold, R.Gems, undefined],
  [T.Swamp]: [R.Oil, undefined], [T.Desert]: [R.Oil, undefined], [T.Tundra]: [R.Oil, undefined], [T.Town]: [undefined], [T.Capital]: [undefined],
};

/** What a world of one size is made of. `meanBox` and `maxBox` bound `boxShare`; `together` the tiles of a range, wood or plain with their like beside them. */
interface Expected {
  land: { power: number; minor: number }; powerProvinces: number; minorProvinces: number; leastProvince: number;
  gems: number; hills: number; mountains: number; meanBox: number; maxBox: number; together: number;
}
const ORIGINAL: Expected = {
  land: NATURAL_LAND, powerProvinces: 8, minorProvinces: 4, leastProvince: 8, gems: GEM_MINORS, hills: 15, mountains: 8, meanBox: 0.72, maxBox: 0.95, together: 0.7,
};

/** FR-1450 to FR-1454, and FR-1457 and FR-1458 with their own counts. */
function expectNaturalWorld(g: GameState, want: Expected): void {
  const all = g.map.tiles.flat();
  const land = landOf(g);
  const powers = g.nations.map(n => n.id);
  expect(g.provinces).toHaveLength(powers.length * want.powerProvinces + g.minorNations.length * want.minorProvinces);

  // FR-1450: one sea and no lake; no country a block, as edition 5's were (0.8 and more)
  const sea = all.filter(isOcean);
  expect(reach(g, sea[0], isOcean).size).toBe(sea.length);
  for (const [id, tiles] of land) {
    expect(tiles, id).toHaveLength(powers.includes(id) ? want.land.power : want.land.minor);
    const own = new Set(tiles.map(t => t.id));
    expect(reach(g, tiles[0], t => own.has(t.id)).size, `${id} in one piece`).toBe(tiles.length);
  }
  const shares = [...land.values()].map(boxShare);
  expect(shares.reduce((a, b) => a + b, 0) / shares.length).toBeLessThan(want.meanBox);
  expect(Math.max(...shares)).toBeLessThan(want.maxBox);
  expect(all.filter(t => !isOcean(t))).toHaveLength(powers.length * want.land.power + g.minorNations.length * want.land.minor);

  // FR-1452
  const byId = new Map(all.map(t => [t.id, t]));
  const seats = new Set(g.provinces.map(p => p.seatTileId));
  for (const p of g.provinces) {
    const own = new Set(p.tileIds);
    expect(own.has(p.seatTileId), p.id).toBe(true);
    expect(reach(g, byId.get(p.seatTileId)!, t => own.has(t.id)).size, `${p.id} in one piece`).toBe(own.size);
    expect(own.size, p.id).toBeGreaterThanOrEqual(want.leastProvince);
  }

  // FR-1453: rules 02 section 2's pairs, and the same count of each in every country of a kind
  for (const [id, tiles] of land) {
    for (const t of tiles) {
      expect(ALLOWED[t.terrain], `${id} ${t.id} ${t.terrain}`).toContain(t.resource?.type);
      if (t.resource) expect(ResourceDevelopmentTable[t.resource.type][t.resource.level]).toBeDefined();
      expect(t.ownerNationId).toBe(powers.includes(id) ? id : undefined);
      expect(t.terrain === T.Town || t.terrain === T.Capital, t.id).toBe(seats.has(t.id));
    }
  }
  const tally = (tiles: readonly Tile[]) => Object.values(R).map(r => count(tiles, t => t.resource?.type === r && t.terrain !== T.DryPlains));
  const [first, ...others] = powers.map(id => tally(land.get(id)!));
  for (const other of others) expect(other).toEqual(first);
  for (const r of [R.Wool, R.Horses, R.Oil, R.Gold, R.Coal, R.IronOre, R.Timber, R.Cotton, R.Grain, R.Fruit, R.Livestock]) {
    for (const id of powers) expect(count(land.get(id)!, t => t.resource?.type === r), `${id} ${r}`).toBeGreaterThan(0);
  }
  const gems = [...land].filter(([, tiles]) => tiles.some(t => t.resource?.type === R.Gems)).map(([id]) => id);
  expect(gems).toHaveLength(want.gems);
  expect(gems.some(id => powers.includes(id))).toBe(false);
  for (const id of powers) {
    const tiles = land.get(id)!;
    // On the original's world as its Prospector's panel: 14 and 18 barren hills, 6 and 9 mountains
    expect(count(tiles, t => t.terrain === T.BarrenHills)).toBe(want.hills);
    expect(count(tiles, t => t.terrain === T.Mountains)).toBe(want.mountains);
    // A Great Power's seams are the Prospector's to find
    for (const t of tiles) if (t.resource && [R.Coal, R.IronOre, R.Gold, R.Oil].includes(t.resource.type)) expect(t.resource.discovered, t.id).toBe(false);
  }

  // FR-1454: ranges and plains, not single tiles: most of each has its like beside it
  for (const terrain of [T.Mountains, T.BarrenHills, T.HardwoodForest, T.DryPlains]) {
    const tiles = all.filter(t => t.terrain === terrain);
    expect(count(tiles, t => near(g, t).some(n => n.terrain === terrain)) / tiles.length, terrain).toBeGreaterThan(want.together);
  }

  // FR-590 to FR-592 hold: coastal capitals with the same food, land to a minor, land or sea to all of them
  const food = (id: string, r: R) => {
    const capital = all.find(t => t.terrain === T.Capital && land.get(id)!.includes(t))!;
    expect(isAdjacentToOcean(g.map, capital.x, capital.y), id).toBe(true);
    const ring = near(g, capital).filter(t => !isOcean(t));
    expect(ring).toHaveLength(5);
    return count(ring, t => t.resource?.type === r && t.resource.level === 1);
  };
  for (const id of countriesOf(g)) expect([R.Grain, R.Fruit, R.Livestock].map(r => food(id, r)), id).toEqual([2, 1, 1]);
  for (const id of powers) {
    const home = homeApproach(g, id)?.seaId;
    expect(home, id).toBeDefined();
    expect(g.minorNations.some(m => hasLandRoute(g, id, m.id)), `${id} by land`).toBe(true);
    for (const m of g.minorNations) {
      expect(land.get(m.id)!.some(t => t.terrain !== T.Capital && isPortSite(g, t) && portApproach(g, t)?.seaId === home), `${id} to ${m.id}`).toBe(true);
    }
  }
  // Every minor sells what a factory needs
  for (const m of g.minorNations) {
    const offers = minorOffers(g, m.id);
    for (const r of [R.Cotton, R.Wool, R.Timber, R.Coal, R.IronOre, R.Horses] as const) expect(offers[r] ?? 0, `${m.id} ${r}`).toBeGreaterThan(0);
  }
}

describe('FR-1450 to FR-1454 the natural world', () => {
  it.each(seeds)('seed %i: whole countries on one sea, connected provinces, fair and playable starts, every resource', seed => {
    const g = natural(seed);
    expect(g.map.config).toMatchObject(NATURAL_MAP);
    expectNaturalWorld(g, ORIGINAL);
  });

  it('FR-1450 the seed alone fixes it, whoever is played and at every level; another seed is another world', () => {
    const g = natural(9);
    expect(natural(9).map).toEqual(g.map);
    expect(newGame({ seed: 9, world: 'random', randomMapSize: 'original', landEdition: 6, difficulty: 'hard', turnLimit: 400 }).map).toEqual(g.map);
    expect(natural(10).map).not.toEqual(g.map);
  });

  it('FR-1455 editions 1 to 5 of it and edition 6 of every other world are unchanged', () => {
    expect([1, 2, 3, 4, 5].map(e => digest(natural(2813929771, e as LandEdition)))).toEqual(PINS);
    for (const options of [{ world: 'continent' }, { world: 'two-islands' }, { world: 'random', randomMapSize: 'standard' },
      { world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16 }] as const) {
      const [five, six] = ([5, 6] as const).map(landEdition => newGame({ seed: 7, ...options, landEdition }));
      expect(six.landEdition).toBe(6);
      expect({ ...six, landEdition: 5 }).toEqual(five);
    }
  });

  it('FR-1459 edition 7 leaves the original\'s world and the hand-made ones as on edition 6', () => {
    expect([1, 7, 9].map(seed => digest(natural(seed)))).toEqual(EDITION_6_PINS);
    for (const options of [{ world: 'continent' }, { world: 'two-islands' }, { world: 'random', randomMapSize: 'original' }] as const) {
      const [six, seven] = ([6, 7] as const).map(landEdition => newGame({ seed: 7, ...options, landEdition }));
      expect(seven.landEdition).toBe(7);
      expect({ ...seven, landEdition: 6 }).toEqual(six);
    }
  });

  it('FR-1455 an idle human and six computer powers play 12 turns on it: invariants hold, no computer Order refused', () => {
    const g = runGame({ seed: 7, world: 'random', randomMapSize: 'original', human: 'idle', turns: 12 });
    expect(g.final.landEdition).toBe(7);
    expect(g.turns.flatMap(t => t.invariantViolations.map(v => `turn ${t.turn}: ${v}`))).toEqual([]);
    expect(g.turns.flatMap(t => t.ordersRejected)).toEqual([]);
  }, 300_000);
});

const smaller = (seed: number, randomMapSize: 'standard' | 'large', greatPowers: GreatPowerCount = 2, minorNations: MinorNationCount = 4) =>
  newGame({ seed, world: 'random', randomMapSize, greatPowers, minorNations, landEdition: 7 });
const few = Array.from({ length: 12 }, (_, i) => i + 1);

describe('FR-1457 to FR-1459 the Standard and Large random maps', () => {
  it.each([2, 3, 4] as const)('FR-1457 Standard with %i Great Powers: small natural countries that hold every resource', powers => {
    for (const seed of few) {
      expectNaturalWorld(smaller(seed, 'standard', powers), {
        land: SMALLER_SIZES.standard.land, powerProvinces: 4, minorProvinces: 1, leastProvince: 5, gems: 1, hills: 4, mountains: 3, meanBox: 0.78, maxBox: 1, together: 0.33,
      });
    }
  });

  it.each([[2, 4], [4, 4], [5, 4], [6, 4], [7, 4], [2, 16], [4, 8], [3, 12], [7, 16]] as const)('FR-1458 Large with %i Great Powers and %i minor nations', (powers, minors) => {
    for (const seed of few) {
      expectNaturalWorld(smaller(seed, 'large', powers, minors), {
        land: SMALLER_SIZES.large.land, powerProvinces: 4, minorProvinces: 1, leastProvince: 8, gems: minors / 4, hills: 8, mountains: 4, meanBox: 0.75, maxBox: 1, together: 0.6,
      });
    }
  });

  it('FR-1457 the seed alone fixes the map, at every level; another seed is another world', () => {
    const g = smaller(9, 'standard');
    expect(smaller(9, 'standard').map).toEqual(g.map);
    expect(newGame({ seed: 9, world: 'random', randomMapSize: 'standard', landEdition: 7, difficulty: 'hard', turnLimit: 400 }).map).toEqual(g.map);
    expect(smaller(10, 'standard').map).not.toEqual(g.map);
  });
});
