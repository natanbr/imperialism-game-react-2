// FR-690 (land edition 3: hills and mountains apart on the map) and FR-691 (the human researches hill and mountain rail).
// Owner 2026-12-04: "original game has hills and mountains, our game only mountains (the main difference is the train
// tech - it requires different updates to be able to build rails on hills or mountains)". Expected placements are
// written out here, not read from the engine.
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { requiredDevelopmentTechnology } from '@/definisions/developmentTechnology';
import { newGame } from '@/engine/newGame';
import { isDepotSite, railTerrainAllowed } from '@/engine/orders/queries';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import type { GameMap } from '@/types/Map';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { TerrainType, type Tile } from '@/types/Tile';

const HALF_WIDTH = 12;
/** Recorded on main before FR-690 (930d320). */
const RANDOM_EDITION_2_SEED_3 = 'f64459fb0e6d9391ed0b5cff418484e5f1e0a831b879dc49c400221d8b9b808e';
const at = (map: GameMap, id: string): Tile => map.tiles.flat().find(t => t.id === id)!;
const land = (t: Tile) => ({ terrain: t.terrain, resource: t.resource });
const changed = (a: GameMap, b: GameMap) => a.tiles.flat().filter((t, i) => JSON.stringify(t) !== JSON.stringify(b.tiles.flat()[i])).map(t => t.id).sort();

/** Island (column,row) -> what edition 3 draws there; the same on both twins. */
const EXPECTED: Record<string, { terrain: TerrainType; resource?: ResourceType }> = {
  '6,2': { terrain: TerrainType.Mountains, resource: ResourceType.IronOre },
  '6,3': { terrain: TerrainType.Mountains, resource: ResourceType.Coal },
  '7,2': { terrain: TerrainType.Mountains },
  '4,4': { terrain: TerrainType.BarrenHills },
  '7,4': { terrain: TerrainType.BarrenHills },
};
const expectedIds = Object.keys(EXPECTED).flatMap(k => {
  const [x, y] = k.split(',').map(Number);
  return [`${x}-${y}`, `${x + HALF_WIDTH}-${y}`];
}).sort();

describe('FR-690 hills and mountains apart (land edition 3)', () => {
  for (const world of ['two-islands', 'continent'] as const) {
    it(`FR-690 ${world}: each Great Power island has a three-mountain range among its hills and two bare hills; nothing else moves`, () => {
      const two = newGame({ seed: 1, world, landEdition: 2 });
      const three = newGame({ seed: 1, world, landEdition: 3 });
      expect(changed(three.map, two.map)).toEqual(expectedIds);
      for (const [key, want] of Object.entries(EXPECTED)) {
        const [x, y] = key.split(',').map(Number);
        for (const id of [`${x}-${y}`, `${x + HALF_WIDTH}-${y}`]) {
          const tile = at(three.map, id);
          expect({ terrain: tile.terrain, resource: tile.resource?.type }, id).toEqual(want);
          // a kept mineral stays hidden until prospected, as on the hills it came from
          if (want.resource) expect(tile.resource).toEqual({ ...at(two.map, id).resource });
          expect(tile.ownerNationId).toBe(at(two.map, id).ownerNationId);
        }
      }
      expect(three.landEdition).toBe(3);
    });
  }

  it('FR-690 the original land and edition 2 stay as they were (engine baselines)', () => {
    expect(newGame({ seed: 1, world: 'continent' }).map.tiles.flat().filter(t => t.terrain === TerrainType.Mountains)).toHaveLength(0);
    const two = newGame({ seed: 1, world: 'continent', landEdition: 2 });
    expect(two.map.tiles.flat().filter(t => t.terrain === TerrainType.Mountains).map(t => t.id).sort()).toEqual(['11-14', '12-10', '12-3']);
  });

  it('FR-690 Random map: every second mineral hill of a province, in map order, stands in mountains with its mineral; nothing else moves', () => {
    for (const options of [{ seed: 3 }, { seed: 11, randomMapSize: 'large' as const }, { seed: 5, greatPowers: 4 as const }]) {
      const two = newGame({ ...options, world: 'random', landEdition: 2 });
      const three = newGame({ ...options, world: 'random', landEdition: 3 });
      const moved = changed(three.map, two.map);
      expect(moved.length).toBeGreaterThan(0);
      for (const id of moved) {
        expect(at(two.map, id).terrain).toBe(TerrainType.BarrenHills);
        expect(land(at(three.map, id))).toEqual({ ...land(at(two.map, id)), terrain: TerrainType.Mountains });
      }
      for (const province of two.provinces) {
        const hills = province.tileIds.map(id => at(two.map, id)).filter(t => t.terrain === TerrainType.BarrenHills)
          .sort((a, b) => a.y - b.y || a.x - b.x);
        const raised = hills.filter((_, i) => i % 2 === 1).map(t => t.id);
        expect(hills.filter(t => at(three.map, t.id).terrain === TerrainType.Mountains).map(t => t.id)).toEqual(raised);
      }
      expect({ ...three, map: undefined, landEdition: undefined, nations: undefined })
        .toEqual({ ...two, map: undefined, landEdition: undefined, nations: undefined });
    }
  });

  it('FR-690 the Random map on edition 2 is the same bytes as before edition 3 existed', () => {
    const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
    expect(digest(newGame({ seed: 3, world: 'random', landEdition: 2 }))).toBe(RANDOM_EDITION_2_SEED_3);
  });

  it('FR-690 a replay rebuilds edition 3 land, also after a turn', () => {
    const store = createGameStore({ game: newGame({ seed: 4, world: 'continent', landEdition: 3 }) });
    expect(store.getState().game.landEdition).toBe(3);
    store.getState().advanceTurn();
    expect(replaySession(store.getState())).toEqual(store.getState().game);
  });
});

const humanOf = (g: GameState) => g.nations.find(n => n.controller === 'human')!;
const computerOf = (g: GameState) => g.nations.find(n => n.controller !== 'human')!;
const withTechs = (g: GameState, nationId: string, techs: string[]): GameState =>
  ({ ...g, nations: g.nations.map(n => n.id === nationId ? { ...n, technologies: [...(n.technologies ?? []), ...techs] } : n) });

describe('FR-691 the human researches hill and mountain rail on edition 3', () => {
  it('FR-691 the human starts without Compound Steam Engine and Dynamite; the computer keeps them; edition 2 gives both to all', () => {
    const three = newGame({ seed: 1, world: 'continent', landEdition: 3 });
    expect(humanOf(three).technologies).toEqual(['highPressureSteamEngine', 'seedDrill', 'ironRailroadBridge']);
    expect(computerOf(three).technologies).toContain('compoundSteamEngine');
    expect(computerOf(three).technologies).toContain('dynamite');
    for (const n of newGame({ seed: 1, world: 'continent', landEdition: 2 }).nations) {
      expect(n.technologies).toEqual(expect.arrayContaining(['compoundSteamEngine', 'dynamite']));
    }
  });

  it('FR-691 "You play" another Great Power: that one starts without them, Testland (now the computer) keeps them', () => {
    const g = newGame({ seed: 2, world: 'continent', landEdition: 3, playAs: 'nation-2' });
    expect(g.nations.find(n => n.id === 'nation-2')!.technologies).not.toContain('compoundSteamEngine');
    expect(g.nations.find(n => n.id === 'nation-1')!.technologies).toContain('compoundSteamEngine');
  });

  it('FR-691 hills take rail and a depot only after Compound Steam Engine, mountains rail only after Dynamite', () => {
    const g = newGame({ seed: 1, world: 'continent', landEdition: 3 });
    const human = humanOf(g).id;
    const hill = at(g.map, '7-4'); // a bare barren hill of the human's island
    const mountain = at(g.map, '6-3');
    expect(hill.ownerNationId).toBe(human);
    expect(mountain.ownerNationId).toBe(human);
    expect(railTerrainAllowed(g, hill)).toBe(false);
    expect(isDepotSite(g, hill)).toBe(false);
    expect(railTerrainAllowed(g, mountain)).toBe(false);
    const steam = withTechs(g, human, ['compoundSteamEngine']);
    expect(railTerrainAllowed(steam, hill)).toBe(true);
    expect(isDepotSite(steam, hill)).toBe(true);
    expect(railTerrainAllowed(steam, mountain)).toBe(false);
    expect(railTerrainAllowed(withTechs(steam, human, ['dynamite']), mountain)).toBe(true);
    // Dynamite also gates a mountain mine's level 3 (rules 02 section 3), so the human's starts there too
    expect(requiredDevelopmentTechnology({ ...mountain, resource: { type: ResourceType.Coal, level: 2 } }, 3)).toBe('dynamite');
    expect(humanOf(g).technologies).not.toContain('dynamite');
    // the computer's twin hills take rail from the start
    const twin = at(g.map, '19-4');
    expect(railTerrainAllowed(g, twin)).toBe(true);
  });
});
