// FR-585 (the M18d land drawn into the hand-made worlds) and FR-684 (the land edition a game records). The expected
// placements are written out here, not read from the engine.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { getNeighborCoords, isOcean } from '@/engine/map/mapHelpers';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import type { GameMap } from '@/types/Map';
import { ResourceType } from '@/types/Resource';
import { TerrainType, type Tile } from '@/types/Tile';

const HALF_WIDTH = 12;
const tiles = (map: GameMap) => map.tiles.flat();
const at = (map: GameMap, id: string): Tile => tiles(map).find(t => t.id === id)!;
const rivers = (map: GameMap) => tiles(map).filter(t => t.hasRiver).map(t => t.id).sort();
const isLand = (t: Tile) => t.terrain !== TerrainType.Water;
/** The tile without the river: what edition 1 drew there. */
const shape = (t: Tile) => ({ id: t.id, land: isLand(t), owner: t.ownerNationId, city: t.cityId, province: t.provinceId });

const islands1 = newGame({ seed: 1, world: 'two-islands' });
const islands2 = newGame({ seed: 1, world: 'two-islands', landEdition: 2 });
const continent1 = newGame({ seed: 1, world: 'continent' });
const continent2 = newGame({ seed: 1, world: 'continent', landEdition: 2 });

describe('FR-585 the M18d land in the two hand-made worlds (land edition 2)', () => {
  it('FR-585 each Great Power island has a river on its east shore, the same on both twins', () => {
    expect(rivers(islands2.map)).toEqual(['10-8', '22-8', '21-8', '9-8'].sort());
    for (const id of ['9-8', '10-8']) {
      const [x, y] = id.split('-').map(Number);
      const twin = at(islands2.map, `${x + HALF_WIDTH}-${y}`);
      const tile = at(islands2.map, id);
      expect({ terrain: twin.terrain, resource: twin.resource, river: twin.hasRiver })
        .toEqual({ terrain: tile.terrain, resource: tile.resource, river: tile.hasRiver });
    }
  });

  it('FR-585 every river is contiguous land that reaches a sea mouth', () => {
    for (const map of [islands2.map, continent2.map]) {
      const river = tiles(map).filter(t => t.hasRiver);
      for (const tile of river) {
        expect(isLand(tile)).toBe(true);
        const near = getNeighborCoords(map, tile.x, tile.y).map(([x, y]) => map.tiles[y][x]);
        expect(near.some(t => t.hasRiver), `${tile.id} joins the rest of its river`).toBe(true);
      }
      // Each river group has a tile next to the sea.
      const seen = new Set<string>();
      for (const start of river) {
        if (seen.has(start.id)) continue;
        const group: Tile[] = [];
        const queue = [start];
        seen.add(start.id);
        while (queue.length) {
          const t = queue.shift()!;
          group.push(t);
          for (const [x, y] of getNeighborCoords(map, t.x, t.y)) {
            const n = map.tiles[y][x];
            if (n.hasRiver && !seen.has(n.id)) { seen.add(n.id); queue.push(n); }
          }
        }
        expect(group.some(t => getNeighborCoords(map, t.x, t.y).some(([x, y]) => isOcean(map.tiles[y][x]))),
          `the river at ${start.id} has a mouth`).toBe(true);
      }
    }
  });

  it('FR-585 the continent draws mountains, a wool pasture and Arvelia\'s river on minor land', () => {
    const drawn = (id: string) => ({ terrain: at(continent2.map, id).terrain, resource: at(continent2.map, id).resource?.type });
    expect(drawn('12-3')).toEqual({ terrain: TerrainType.Mountains, resource: ResourceType.Coal });
    expect(drawn('12-10')).toEqual({ terrain: TerrainType.Mountains, resource: ResourceType.Coal });
    expect(drawn('11-14')).toEqual({ terrain: TerrainType.Mountains, resource: ResourceType.Coal });
    expect(drawn('12-14')).toEqual({ terrain: TerrainType.FertileHills, resource: ResourceType.Wool });
    expect(rivers(continent2.map)).toEqual(['10-8', '12-4', '12-5', '21-8', '22-8', '9-8'].sort());
    // Minor land stays unowned and at level 1 like the rest of its kind (FR-145).
    for (const id of ['12-3', '12-14']) {
      expect(at(continent2.map, id).ownerNationId).toBeUndefined();
      expect(at(continent2.map, id).resource?.level).toBe(1);
    }
  });

  it('FR-585 the coastline, capitals, owners and provinces are those of the original land', () => {
    for (const [one, two] of [[islands1, islands2], [continent1, continent2]] as const) {
      expect(tiles(two.map).map(shape)).toEqual(tiles(one.map).map(shape));
      expect(two.nations.map(n => n.cities)).toEqual(one.nations.map(n => n.cities));
      expect(two.provinces).toEqual(one.provinces);
    }
  });

  it('FR-585 only the drawn tiles differ from edition 1', () => {
    const changed = (a: GameMap, b: GameMap) =>
      tiles(b).filter((t, i) => JSON.stringify(t) !== JSON.stringify(tiles(a)[i])).map(t => t.id).sort();
    expect(changed(islands1.map, islands2.map)).toEqual(['10-8', '21-8', '22-8', '9-8'].sort());
    expect(changed(continent1.map, continent2.map))
      .toEqual(['10-8', '11-14', '12-10', '12-14', '12-3', '12-4', '12-5', '21-8', '22-8', '9-8'].sort());
  });
});

describe('FR-684 a game records the land it was drawn on', () => {
  it('FR-684 edition 2 is recorded on the game; the engine default is the original land with nothing recorded', () => {
    expect(islands2.landEdition).toBe(2);
    expect(continent2.landEdition).toBe(2);
    expect(continent1.landEdition).toBeUndefined();
    expect(rivers(continent1.map)).toEqual([]);
  });

  it('FR-684 FR-809 on a random map edition 2 changes only the Great Powers\' province names', () => {
    const plain = newGame({ seed: 3, world: 'random' });
    const named = newGame({ seed: 3, world: 'random', landEdition: 2 });
    expect(named.landEdition).toBe(2);
    expect(named.provinces.map(p => ({ ...p, name: '' }))).toEqual(plain.provinces.map(p => ({ ...p, name: '' })));
    expect({ ...named, landEdition: undefined, provinces: [] }).toEqual({ ...plain, provinces: [] });
  });

  it('FR-684 FR-690 FR-875 FR-1459 the app starts new games on edition 7', () => {
    const store = createGameStore({ seed: 7 });
    expect(store.getState().game.landEdition).toBe(7);
    store.getState().startNewGame({ seed: 8, world: 'two-islands' });
    expect(store.getState().game.landEdition).toBe(7);
  });

  it('FR-684 FR-587 a replay rebuilds the land the save records: edition 2 with the river, an older save without it', () => {
    const store = createGameStore({ seed: 7 });
    const session = store.getState();
    expect(replaySession(session)).toEqual(session.game);

    const older = { ...session.game };
    delete older.landEdition;
    const replayed = replaySession({ ...session, game: older });
    expect(rivers(replayed.map)).toEqual([]);
    expect(replayed.landEdition).toBeUndefined();
  });

  it('FR-684 FR-587 FR-690 FR-875 FR-933 Demo and two-islands games on the current edition replay to the same state, also after a turn with orders', () => {
    for (const world of ['continent', 'two-islands'] as const) {
      for (const difficulty of ['demo', 'normal'] as const) {
        const store = createGameStore({ seed: 9 });
        store.getState().startNewGame({ seed: 9, world, difficulty });
        expect(store.getState().game.landEdition).toBe(7);
        expect(replaySession(store.getState())).toEqual(store.getState().game);
        store.getState().submitOrder({ kind: 'setProduction', nationId: 'nation-1', building: 'lumberMill', amount: 1 });
        store.getState().advanceTurn();
        expect(store.getState().game.turn).toBe(2);
        expect(replaySession(store.getState())).toEqual(store.getState().game);
      }
    }
  });

  it('FR-684 FR-690 FR-875 FR-933 reading a save keeps editions 2 to 7 and drops any other value', () => {
    const store = createGameStore({ seed: 7 });
    const save = saveOf(store.getState());
    const read = (game: object) => readSave({ getItem: () => serializeSave({ ...save, game: game as typeof save.game }) });
    const kept = read(save.game);
    expect(kept.kind === 'usable' && kept.save.game.landEdition).toBe(7);
    for (const edition of [2, 3, 4, 5, 6] as const) {
      const older = read({ ...save.game, landEdition: edition });
      expect(older.kind === 'usable' && older.save.game.landEdition).toBe(edition);
    }
    const odd = read({ ...save.game, landEdition: 8 });
    expect(odd.kind === 'usable' && odd.save.game.landEdition).toBeUndefined();
  });
});
