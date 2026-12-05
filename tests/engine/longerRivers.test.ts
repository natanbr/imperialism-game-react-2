// FR-875 (land edition 4; owner 2026-12-05: "there are not enough rivers and they are too short"). Expected placements on
// the hand-made worlds are written out here, not read from the engine.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { getNeighborCoords, isOcean } from '@/engine/map/mapHelpers';
import { MIN_RIVER_TILES } from '@/engine/world/rivers';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import type { GameMap } from '@/types/Map';
import type { GameState } from '@/types/GameState';
import { TerrainType, type Tile } from '@/types/Tile';

const HALF_WIDTH = 12;
const tiles = (map: GameMap) => map.tiles.flat();
const rivers = (map: GameMap) => tiles(map).filter(t => t.hasRiver).map(t => t.id).sort();
const near = (map: GameMap, t: Tile) => getNeighborCoords(map, t.x, t.y).map(([x, y]) => map.tiles[y][x]);
const highLand = (t: Tile) => [TerrainType.Mountains, TerrainType.BarrenHills, TerrainType.FertileHills].includes(t.terrain);
const twin = (ids: string[]) => ids.flatMap(id => { const [x, y] = id.split('-').map(Number); return [`${x}-${y}`, `${x + HALF_WIDTH}-${y}`]; });

/** Each river group (joined river tiles) of the map. */
function groups(map: GameMap): Tile[][] {
  const seen = new Set<string>();
  const out: Tile[][] = [];
  for (const start of tiles(map).filter(t => t.hasRiver)) {
    if (seen.has(start.id)) continue;
    const group = [start];
    seen.add(start.id);
    for (let i = 0; i < group.length; i++) {
      for (const n of near(map, group[i])) if (n.hasRiver && !seen.has(n.id)) { seen.add(n.id); group.push(n); }
    }
    out.push(group);
  }
  return out;
}

describe('FR-875 longer and more rivers (land edition 4)', () => {
  for (const world of ['two-islands', 'continent'] as const) {
    it(`FR-875 ${world}: each Great Power island has two rivers, 5 and 4 tiles, off its hills, mountains and capital ring; nothing else moves`, () => {
      const three = newGame({ seed: 1, world, landEdition: 3 });
      const four = newGame({ seed: 1, world, landEdition: 4 });
      const added = twin(['7-5', '8-6', '8-7', '4-5', '4-6', '3-7', '2-7']).sort();
      expect(rivers(four.map)).toEqual([...rivers(three.map), ...added].sort());
      // only hasRiver differs from edition 3
      const strip = (g: GameState) => tiles(g.map).map(t => ({ ...t, hasRiver: undefined }));
      expect(strip(four)).toEqual(strip(three));
      for (const id of added) {
        const t = four.map.tiles[Number(id.split('-')[1])][Number(id.split('-')[0])];
        expect(highLand(t), id).toBe(false);
        expect(t.terrain).not.toBe(TerrainType.Capital);
        expect(near(four.map, t).some(n => n.terrain === TerrainType.Capital), `${id} beside the capital`).toBe(false);
      }
      const islandGroups = groups(four.map).filter(g => g.some(t => t.ownerNationId));
      expect(islandGroups.map(g => g.length).sort()).toEqual([4, 4, 5, 5]);
      for (const g of islandGroups) expect(g.some(t => near(four.map, t).some(isOcean))).toBe(true);
    });
  }

  it('FR-875 Random map: each Great Power gets up to two rivers and each minor one, at least 3 tiles, from inland to one mouth; nothing else moves', () => {
    for (const options of [{ seed: 3 }, { seed: 7 }, { seed: 11, randomMapSize: 'large' as const }, { seed: 5, greatPowers: 4 as const }]) {
      const three = newGame({ ...options, world: 'random', landEdition: 3 });
      const four = newGame({ ...options, world: 'random', landEdition: 4 });
      expect(rivers(three.map)).toEqual([]);
      const strip = (g: GameState) => tiles(g.map).map(t => ({ ...t, hasRiver: undefined }));
      expect(strip(four)).toEqual(strip(three));
      expect({ ...four, map: undefined, landEdition: undefined }).toEqual({ ...three, map: undefined, landEdition: undefined });
      const all = groups(four.map);
      expect(all.length).toBeGreaterThanOrEqual(four.nations.length);
      const seats = new Set(four.provinces.map(p => p.seatTileId));
      for (const g of all) {
        expect(g.length).toBeGreaterThanOrEqual(MIN_RIVER_TILES);
        // one country, a simple line, one tile touching the sea
        expect(new Set(g.map(t => t.provinceId && four.provinces.find(p => p.id === t.provinceId)!.ownerId)).size).toBe(1);
        expect(g.filter(t => near(four.map, t).some(isOcean))).toHaveLength(1);
        expect(g.every(t => near(four.map, t).filter(n => n.hasRiver).length <= 2)).toBe(true);
        for (const t of g) {
          expect(highLand(t)).toBe(false);
          expect(t.terrain).not.toBe(TerrainType.Capital);
          expect(seats.has(t.id)).toBe(false);
        }
      }
      const owners = (g: Tile[]) => four.provinces.find(p => p.id === g[0].provinceId)!.ownerId;
      for (const n of four.nations) expect(all.filter(g => owners(g) === n.id).length).toBeLessThanOrEqual(2);
      for (const m of four.minorNations) expect(all.filter(g => owners(g) === m.id).length).toBeLessThanOrEqual(1);
    }
  });

  it('FR-875 a replay rebuilds edition 4 land, also after a turn', () => {
    const store = createGameStore({ seed: 4 });
    expect(store.getState().game.landEdition).toBe(4);
    store.getState().advanceTurn();
    expect(replaySession(store.getState())).toEqual(store.getState().game);
    const random = createGameStore({ seed: 6, world: 'random' });
    expect(rivers(random.getState().game.map).length).toBeGreaterThan(0);
    expect(replaySession(random.getState())).toEqual(random.getState().game);
  });

  it('FR-875 edition 4 keeps FR-691: the human starts without the hill and mountain rail technologies', () => {
    const g = newGame({ seed: 1, world: 'continent', landEdition: 4 });
    expect(g.nations.find(n => n.controller === 'human')!.technologies).not.toContain('compoundSteamEngine');
  });
});
