// D5 (roadmap "Research gates and computer technology"; decision Q-08): the research rules. FR-997 every development
// level needs the invention rules 02 section 3 names, in a game begun under them (`GameState.researchGates`); FR-998 no
// Great Power starts with the hill and mountain rail inventions there (BACKLOG T-019); FR-999 Demo develops for free;
// FR-1002 the marker is the game's own, kept by saves and replays; FR-1004 Hard's start under them. The tables are
// written out here, not read from the engine.
import { describe, expect, it } from 'vitest';
import { requiredDevelopmentTechnology } from '@/definisions/developmentTechnology';
import { newGame } from '@/engine/newGame';
import { validateOrder } from '@/engine/orders/validate';
import { developsFree } from '@/engine/orders/debugOrders';
import { relationOf } from '@/engine/diplomacy/relations';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import type { GameState } from '@/types/GameState';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { TerrainType, type Tile } from '@/types/Tile';
import { WorkerType } from '@/types/Workers';
import { game, N1, N2, put, setTechnologies, setTile, T, workerId } from './fixtures';

const tile = (terrain: TerrainType, type: ResourceType): Tile =>
  ({ id: 't', x: 0, y: 0, terrain, resource: { type, level: 0, discovered: true }, workers: [] }) as unknown as Tile;
/** The inventions for levels 1, 2 and 3: under the research rules, and in a game begun before them. */
const levels = (t: Tile, everyLevel: boolean) => [1, 2, 3].map(level => requiredDevelopmentTechnology(t, level, everyLevel));
const FARMER = workerId(N1, WorkerType.Farmer);
const marked = (s: GameState): GameState => ({ ...s, researchGates: true });

describe('FR-997 every development level needs its invention under the research rules', () => {
  it('FR-997 the table of rules 02 section 3, level by level; a game begun before D5 keeps FR-523\'s parked checks', () => {
    const cases: [TerrainType, ResourceType, (string | null)[], (string | null)[]][] = [
      [TerrainType.Farm, ResourceType.Grain, ['seedDrill', 'steelAndIronPlows', 'mechanicalReaper'], [null, null, null]],
      [TerrainType.Orchard, ResourceType.Fruit, ['seedDrill', 'steelAndIronPlows', 'commercialFertiliser'], [null, null, null]],
      [TerrainType.Plantation, ResourceType.Cotton, ['cottonGin', 'spinningJenny', 'powerLoom'], [null, null, null]],
      [TerrainType.OpenRange, ResourceType.Livestock, ['feedGrasses', 'barbedWire', 'chemistry'], [null, null, null]],
      [TerrainType.FertileHills, ResourceType.Wool, ['feedGrasses', 'spinningJenny', 'powerLoom'], ['feedGrasses', 'spinningJenny', 'powerLoom']],
      [TerrainType.HardwoodForest, ResourceType.Timber, ['ironRailroadBridge', 'compoundSteamEngine', 'dynamite'], [null, null, null]],
      [TerrainType.BarrenHills, ResourceType.Coal, [null, 'squareSetTimbering', 'dynamite'], [null, null, null]],
      [TerrainType.Mountains, ResourceType.IronOre, [null, 'squareSetTimbering', 'dynamite'], [null, 'squareSetTimbering', 'dynamite']],
    ];
    for (const [terrain, type, research, before] of cases) {
      expect(levels(tile(terrain, type), true), `${type} research rules`).toEqual(research);
      expect(levels(tile(terrain, type), false), `${type} before D5`).toEqual(before);
    }
  });

  it('FR-997 a farm\'s level 2 is refused without Steel and Iron Plows in a marked game, accepted with them or unmarked', () => {
    const atL1 = put(setTile(game(), T.farm1, { resource: { type: ResourceType.Grain, level: 1, discovered: true } }), FARMER, T.farm1);
    const order = { kind: 'startDevelopment', nationId: N1, workerId: FARMER, tileId: T.farm1 } as const;
    expect(validateOrder(marked(atL1), order)).toEqual({ ok: false, reason: 'missing-technology', techId: 'steelAndIronPlows' });
    expect(validateOrder(atL1, order)).toEqual({ ok: true });
    const withPlows = setTechnologies(atL1, N1, 'seedDrill', 'steelAndIronPlows');
    expect(validateOrder(marked(withPlows), order)).toEqual({ ok: true });
    // Level 1 needs Seed Drill, which every Great Power starts with (rules 09)
    const atL0 = put(setTile(game(), T.farm1, { resource: { type: ResourceType.Grain, level: 0, discovered: true } }), FARMER, T.farm1);
    expect(validateOrder(marked(setTechnologies(atL0, N1)), order)).toEqual({ ok: false, reason: 'missing-technology', techId: 'seedDrill' });
    expect(validateOrder(marked(setTechnologies(atL0, N1, 'seedDrill')), order)).toEqual({ ok: true });
  });

  it('FR-997 FR-1002 newGame marks a game begun under the research rules; otherwise the state has no marker', () => {
    expect(newGame({ seed: 1, world: 'continent', landEdition: 5, researchGates: true }).researchGates).toBe(true);
    expect('researchGates' in newGame({ seed: 1, world: 'continent', landEdition: 5 })).toBe(false);
    // The marker changes nothing else of the start on Normal at edition 2 (no hill rail to take away there)
    const marked2 = newGame({ seed: 1, world: 'continent', landEdition: 2, researchGates: true });
    expect({ ...marked2, researchGates: undefined }).toEqual({ ...newGame({ seed: 1, world: 'continent', landEdition: 2 }), researchGates: undefined });
  });
});

describe('FR-998 under the research rules no Great Power starts with the hill and mountain rail inventions (T-019)', () => {
  const START = ['highPressureSteamEngine', 'seedDrill', 'ironRailroadBridge'];
  it('FR-998 edition 3 and later: every nation starts with the three start inventions only; unmarked, the computer keeps its gifts', () => {
    for (const landEdition of [3, 5] as const) {
      const g = newGame({ seed: 1, world: 'continent', landEdition, researchGates: true });
      for (const n of g.nations) expect(n.technologies, `${n.id} edition ${landEdition}`).toEqual(START);
      const old = newGame({ seed: 1, world: 'continent', landEdition });
      expect(old.nations.find(n => n.controller === 'scripted')!.technologies).toEqual(expect.arrayContaining(['compoundSteamEngine', 'dynamite']));
    }
    // "You play" another Great Power: still none for anyone
    const seat = newGame({ seed: 2, world: 'continent', landEdition: 5, playAs: N2, researchGates: true });
    for (const n of seat.nations) expect(n.technologies, n.id).toEqual(START);
  });
});

describe('FR-999 Demo is not slowed by the research rules', () => {
  it('FR-999 a Demo game begun under them starts with free development on for the human; other levels and unmarked Demo do not', () => {
    const demo = newGame({ seed: 1, world: 'continent', landEdition: 5, difficulty: 'demo', researchGates: true });
    expect(demo.debug).toEqual({ freeDevelopment: [N1] });
    expect(developsFree(demo, N1)).toBe(true);
    expect(developsFree(demo, N2)).toBe(false);
    // FR-679: the marked Demo start still holds 100 of every commodity
    const warehouse = demo.nations.find(n => n.id === N1)!.warehouse;
    for (const key of [...Object.values(ResourceType), ...Object.values(MaterialType), ...Object.values(GoodsType)]) {
      expect(warehouse[key], key).toBeGreaterThanOrEqual(100);
    }
    expect(newGame({ seed: 1, world: 'continent', landEdition: 5, difficulty: 'normal', researchGates: true }).debug).toBeUndefined();
    expect(newGame({ seed: 1, world: 'continent', landEdition: 5, difficulty: 'demo' }).debug).toBeUndefined();
  });

  it('FR-999 so the Demo human\'s farm takes level 2 without Steel and Iron Plows', () => {
    const demo = newGame({ seed: 1, world: 'continent', landEdition: 5, difficulty: 'demo', researchGates: true });
    const farmer = demo.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === N1 && w.type === WorkerType.Farmer)!;
    const atL1 = put(setTile(demo, '2-5', { resource: { type: ResourceType.Grain, level: 1, discovered: true } }), farmer.id, '2-5');
    const order = { kind: 'startDevelopment', nationId: N1, workerId: farmer.id, tileId: '2-5' } as const;
    expect(validateOrder(atL1, order)).toEqual({ ok: true });
    expect(validateOrder({ ...atL1, debug: { freeDevelopment: [] } }, order)).toMatchObject({ ok: false, techId: 'steelAndIronPlows' });
  });
});

describe('FR-1002 the marker is the game\'s own', () => {
  it('FR-1002 a game begun under the research rules replays under them; one begun before D5 without them', () => {
    for (const researchGates of [true, false]) {
      const store = createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5, difficulty: 'hard', levelStart: true, researchGates }) });
      store.getState().advanceTurn();
      store.getState().advanceTurn();
      expect(store.getState().game.researchGates).toBe(researchGates ? true : undefined);
      expect(replaySession(store.getState())).toEqual(store.getState().game);
    }
  });

  it('FR-1002 reading a save keeps the marker only when it is true', () => {
    const store = createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5, researchGates: true }) });
    store.getState().advanceTurn();
    const save = saveOf(store.getState());
    const read = (researchGates: unknown) => {
      const slot = readSave({ getItem: () => serializeSave({ ...save, game: { ...save.game, researchGates } as typeof save.game }) });
      if (slot.kind !== 'usable') throw new Error('the save must load');
      return slot.save;
    };
    for (const odd of [false, 'yes', 1]) expect(read(odd).game.researchGates, String(odd)).toBeUndefined();
    const kept = read(true);
    expect(kept.game.researchGates).toBe(true);
    expect(replaySession(kept)).toEqual(store.getState().game);
  });
});

describe('FR-1004 a level\'s start under the research rules', () => {
  it('FR-1004 Hard begins with 8 more points with every minor under them (12 in a game begun before D5); Normal with none', () => {
    const start = (difficulty: 'hard' | 'normal', researchGates: boolean, levelStart = true) =>
      newGame({ seed: 1, world: 'continent', landEdition: 5, difficulty, levelStart, researchGates });
    const points = (s: GameState) => s.minorNations.map(m => relationOf(s, N2, m.id)?.points);
    expect(points(start('hard', false, false))).toEqual([30, 30, 30, 30]);
    expect(points(start('hard', true))).toEqual([38, 38, 38, 38]);
    expect(points(start('hard', false))).toEqual([42, 42, 42, 42]);
    expect(start('hard', true).levelStart).toBe(true);
    expect(points(start('normal', true))).toEqual([30, 30, 30, 30]);
    expect(start('normal', true).levelStart).toBeUndefined();
  });
});
