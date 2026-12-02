// FR-696 (owner play-test 2026-12-02, "I don't see sea regions"): the map's water is split into named sea regions, the
// original's sea zones as names and places (rules 08 §5, 11 §5.3). A pure view of the land and water: nothing reads it.
// FR-697: `approachTiles`, the water a squadron off a coast is drawn on.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { getAdjacentTiles, isOcean } from '@/engine/map/mapHelpers';
import { MIN_SEA_REGION_TILES, SEA_PARTS, seaRegionAt, seaRegionsOf } from '@/engine/map/seaRegions';
import { approachesOf, approachTile, approachTiles, homeApproach } from '@/engine/navy/approaches';
import type { GameState } from '@/types/GameState';

const WORLDS: [string, GameState][] = [
  ['continent, land edition 2', newGame({ seed: 1, world: 'continent', landEdition: 2 })],
  ['continent, land edition 1', newGame({ seed: 1, world: 'continent' })],
  ['two islands', newGame({ seed: 1 })],
  ['random large', newGame({ seed: 1, world: 'random', randomMapSize: 'large' })],
  ['random standard, seed 7', newGame({ seed: 7, world: 'random', randomMapSize: 'standard' })],
];

describe('FR-696 named sea regions', () => {
  it.each(WORLDS)('%s: every ocean tile lies in one region, each region is connected water of one compass part', (_, game) => {
    const { regions, regionOf } = seaRegionsOf(game.map);
    const ocean = game.map.tiles.flat().filter(isOcean);
    expect(regionOf.size).toBe(ocean.length);
    expect(regions.reduce((n, r) => n + r.tileIds.length, 0)).toBe(ocean.length);
    for (const t of game.map.tiles.flat()) expect(regionOf.has(t.id)).toBe(isOcean(t));
    const byId = new Map(game.map.tiles.flat().map(t => [t.id, t]));
    for (const r of regions) {
      // connected
      const seen = new Set([r.tileIds[0]]);
      const queue = [byId.get(r.tileIds[0])!];
      for (let i = 0; i < queue.length; i++)
        for (const n of getAdjacentTiles(game.map, queue[i].x, queue[i].y))
          if (regionOf.get(n.id) === r.id && !seen.has(n.id)) { seen.add(n.id); queue.push(n); }
      expect(seen.size).toBe(r.tileIds.length);
      expect(r.tileIds).toContain(r.labelTileId);
      expect(SEA_PARTS.map(p => p.key)).toContain(r.id.split(':')[0]);
    }
  });

  it.each(WORLDS)('%s: no region is smaller than the minimum unless it is a lake alone, and no two share a name', (_, game) => {
    const { regions, regionOf } = seaRegionsOf(game.map);
    const byId = new Map(game.map.tiles.flat().map(t => [t.id, t]));
    for (const r of regions.filter(r => r.tileIds.length < MIN_SEA_REGION_TILES)) {
      const touches = r.tileIds.some(id => getAdjacentTiles(game.map, byId.get(id)!.x, byId.get(id)!.y).some(n => regionOf.has(n.id) && regionOf.get(n.id) !== r.id));
      expect(touches).toBe(false);
    }
    expect(new Set(regions.map(r => r.name)).size).toBe(regions.length);
  });

  it('the continent has the nine compass seas, the Middle Sea between the two islands', () => {
    const game = WORLDS[0][1];
    expect(seaRegionsOf(game.map).regions.map(r => r.name).sort()).toEqual(SEA_PARTS.map(p => p.name).slice().sort());
    // Tile 12-6 is water between the Great Powers' islands (the strait), 0-0 the north-west corner
    expect(seaRegionAt(game.map, '12-6')?.name).toBe('Middle Sea');
    expect(seaRegionAt(game.map, '0-0')?.name).toBe('Northwest Gulf');
    expect(seaRegionAt(game.map, '2-9')).toBeUndefined();
  });

  it('is the same for the same land (a rebuilt map, another seed of a hand-made world) and leaves the map as it was', () => {
    const a = newGame({ seed: 1, world: 'continent', landEdition: 2 });
    const b = newGame({ seed: 99, world: 'continent', landEdition: 2 });
    const before = JSON.stringify(a.map);
    const regions = seaRegionsOf(a.map).regions;
    expect(seaRegionsOf(b.map).regions).toEqual(regions);
    expect(JSON.stringify(a.map)).toBe(before);
  });
});

describe('FR-697 the water a squadron off a coast is drawn on', () => {
  const game = WORLDS[0][1];
  it('is ocean of the approach\'s sea touching the province, nearest the seat first', () => {
    for (const province of game.provinces) {
      for (const approach of approachesOf(game, province.id)) {
        const tiles = approachTiles(game, approach);
        expect(tiles.length).toBeGreaterThan(0);
        expect(approachTile(game, approach)).toBe(tiles[0]);
        const seat = game.map.tiles.flat().find(t => t.id === province.seatTileId)!;
        const d = (t: { x: number; y: number }) => Math.hypot(t.x + (t.y % 2) / 2 - seat.x - (seat.y % 2) / 2, t.y - seat.y);
        for (const [i, t] of tiles.entries()) {
          expect(isOcean(t)).toBe(true);
          expect(getAdjacentTiles(game.map, t.x, t.y).some(n => n.provinceId === province.id)).toBe(true);
          if (i > 0) expect(d(t)).toBeGreaterThanOrEqual(d(tiles[i - 1]));
        }
      }
    }
  });

  it('the home berth is drawn on the water by the capital', () => {
    const capital = game.map.tiles.flat().find(t => t.cityId === game.nations[0].cities[0])!;
    const tile = approachTile(game, homeApproach(game, game.nations[0].id)!)!;
    expect(getAdjacentTiles(game.map, tile.x, tile.y).map(t => t.id)).toContain(capital.id);
  });
});
