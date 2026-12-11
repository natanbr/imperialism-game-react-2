// J7 (OC-09, OC-44; rules 01 §3 [L1]; card Q-27): the original's Easy start kit, as measured live on 2026-12-11, behind
// the game marker `originalStartKit` (FR-1238) that New game leaves off while Q-27 is open (FR-1239, BACKLOG T-064).
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { ORIGINAL_START_KIT } from '@/engine/world/originalStartKit';
import { warehouseWith } from '@/engine/world/startWorld';
import { pairKey } from '@/engine/diplomacy/relations';
import { createGameStore } from '@/store/rootStore';
import { NEW_GAME_ORIGINAL_START_KIT, NEW_GAME_WORLD } from '@/store/gameSlice';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { replaySession } from '@/store/sessionReplay';
import type { GameState } from '@/types/GameState';
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from '@/types/Resource';
import { WorkerType } from '@/types/Workers';
import { runGame } from './sim/harness';

const SEED = 2813929771;
/** The original's world (New game's default, FR-1149), with or without the kit. */
const original = (originalStartKit?: boolean) =>
  newGame({ seed: SEED, world: 'random', randomMapSize: 'original', landEdition: 5, ...(originalStartKit !== undefined && { originalStartKit }) });

/** The civilians of a nation on the map: type, id and tile. */
const civiliansOf = (g: GameState, nationId: string) =>
  g.map.tiles.flat().flatMap(t => t.workers.filter(w => w.nationId === nationId).map(w => ({ type: w.type, id: w.id, tileId: t.id })));
const capitalTileId = (g: GameState, nationId: string) =>
  g.map.tiles.flat().find(t => t.cityId === g.nations.find(n => n.id === nationId)!.cities[0])!.id;
/** The regiment types a country has in a province, counted. */
function forces(g: GameState, ownerId: string, provinceId: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const army of g.armies) {
    if (army.ownerId !== ownerId || army.provinceId !== provinceId) continue;
    for (const r of army.regiments) counts[r.type] = (counts[r.type] ?? 0) + 1;
  }
  return counts;
}

describe('FR-1235 the Easy kit', () => {
  it('FR-1235 the kit is the original\'s Easy start as seen live: a Prospector and an Engineer, the small stock with paper and fabric, 3 Minutemen', () => {
    expect(ORIGINAL_START_KIT).toEqual({
      civilians: [WorkerType.Prospector, WorkerType.Engineer],
      stock: {
        [GoodsType.Clothing]: 5, [GoodsType.Furniture]: 5, [MaterialType.CannedFood]: 20, [MaterialType.Fabric]: 10,
        [MaterialType.Lumber]: 15, [MaterialType.Paper]: 8, [MaterialType.Steel]: 10, [ResourceType.Cotton]: 5,
        [ResourceType.Wool]: 5, [ResourceType.Timber]: 10, [ResourceType.Coal]: 5, [ResourceType.IronOre]: 5, [ResourceType.Horses]: 2,
      },
      militiaPerGreatPowerProvince: 3,
    });
  });

  it('FR-1235 every Great Power, the person\'s and the computer\'s, starts with the kit; cash, holds, mills unchanged; no consulate', () => {
    const plain = original();
    const kit = original(true);
    expect(kit.nations).toHaveLength(7);
    for (const n of kit.nations) {
      const before = plain.nations.find(p => p.id === n.id)!;
      expect(n.warehouse).toEqual(warehouseWith(ORIGINAL_START_KIT.stock as Partial<Record<WarehouseCommodities, number>>));
      expect(n.warehouse[ResourceType.Horses]).toBe(2);
      expect(n.treasury).toBe(10000);
      expect(n.merchantMarine.holds).toBe(4);
      expect(n.industry).toEqual(before.industry);
      expect(Object.values(n.industry.buildings).filter(b => b.capacity > 0).length).toBeGreaterThanOrEqual(6);
      const capital = capitalTileId(kit, n.id);
      expect(civiliansOf(kit, n.id)).toEqual([
        { type: WorkerType.Prospector, id: `worker-${n.id}-1`, tileId: capital },
        { type: WorkerType.Engineer, id: `worker-${n.id}-2`, tileId: capital },
      ]);
      for (const minor of kit.minorNations) expect(kit.diplomacy[pairKey(n.id, minor.id)]?.consulates ?? []).not.toContain(n.id);
    }
    expect(kit.intents).toEqual([]);
    // the map is otherwise the same: only the civilians moved
    const strip = (g: GameState) => g.map.tiles.flat().map(t => ({ ...t, workers: [] }));
    expect(strip(kit)).toEqual(strip(plain));
  });

  it('FR-1235 the kit applies on two islands too (no provinces: stock and civilians only)', () => {
    const kit = newGame({ seed: 1, originalStartKit: true });
    for (const n of kit.nations) {
      expect(n.warehouse).toEqual(warehouseWith(ORIGINAL_START_KIT.stock as Partial<Record<WarehouseCommodities, number>>));
      expect(civiliansOf(kit, n.id).map(c => c.type)).toEqual([WorkerType.Prospector, WorkerType.Engineer]);
    }
    expect(kit.armies).toEqual([]);
  });
});

describe('FR-1236 3 Minutemen a province', () => {
  it('FR-1236 each Great Power province holds 3 Minutemen; the field army, forts and every minor\'s forces are unchanged', () => {
    const plain = original();
    const kit = original(true);
    for (const n of kit.nations) {
      const own = kit.provinces.filter(p => p.ownerId === n.id);
      expect(own).toHaveLength(8);
      for (const [i, p] of own.entries()) {
        const field = i === 0 ? { regulars: 2, artillery: 1 } : {};
        expect(forces(kit, n.id, p.id)).toEqual({ minutemen: 3, ...field });
        expect(forces(plain, n.id, p.id)).toEqual({ minutemen: 4, ...field });
      }
    }
    for (const minor of kit.minorNations) {
      for (const p of kit.provinces.filter(q => q.ownerId === minor.id)) expect(forces(kit, minor.id, p.id)).toEqual(forces(plain, minor.id, p.id));
    }
    const forts = (g: GameState) => g.map.tiles.flat().filter(t => t.fortLevel).map(t => [t.id, t.fortLevel]);
    expect(forts(kit)).toEqual(forts(plain));
    const regiments = (g: GameState) => g.armies.flatMap(a => a.regiments).length;
    expect(regiments(plain) - regiments(kit)).toBe(7 * 8);
  });
});

describe('FR-1237 Demo keeps its kit', () => {
  it('FR-1237 a Demo game ignores the option: the same start, every commodity of the person\'s at 100 or more, no marker', () => {
    const demo = newGame({ seed: SEED, world: 'random', randomMapSize: 'original', landEdition: 5, difficulty: 'demo' });
    const withKit = newGame({ seed: SEED, world: 'random', randomMapSize: 'original', landEdition: 5, difficulty: 'demo', originalStartKit: true });
    expect(withKit).toEqual(demo);
    expect(withKit.originalStartKit).toBeUndefined();
    const person = withKit.nations.find(n => n.controller === 'human')!;
    for (const amount of Object.values(person.warehouse)) expect(amount).toBeGreaterThanOrEqual(100);
    expect(civiliansOf(withKit, person.id)).toHaveLength(7);
  });
});

describe('FR-1238 the game marker', () => {
  it('FR-1238 off by default: no marker, 7 civilians, the old stock and 4 Minutemen; on: the marker', () => {
    const plain = original();
    expect(plain.originalStartKit).toBeUndefined();
    expect(civiliansOf(plain, 'nation-1')).toHaveLength(7);
    expect(plain.nations[0].warehouse[ResourceType.Grain]).toBe(20);
    expect(original(false)).toEqual(plain);
    expect(original(true).originalStartKit).toBe(true);
  });

  it('FR-1238 a save keeps the marker and a replay rebuilds the kit; another value is dropped; a game without it replays without it', () => {
    const store = createGameStore({ seed: 5 });
    store.getState().startNewGame({ seed: 5, world: 'continent', originalStartKit: true });
    store.getState().advanceTurn();
    expect(store.getState().game.originalStartKit).toBe(true);
    const raw = serializeSave(saveOf(store.getState()));
    const slot = readSave({ getItem: () => raw });
    expect(slot.kind).toBe('usable');
    if (slot.kind !== 'usable') return;
    expect(slot.save.game.originalStartKit).toBe(true);
    expect(replaySession(slot.save)).toEqual(store.getState().game);

    const tampered = JSON.parse(raw);
    tampered.game.originalStartKit = 'yes';
    const dropped = readSave({ getItem: () => JSON.stringify(tampered) });
    expect(dropped.kind === 'usable' && dropped.save.game.originalStartKit).toBeUndefined();
    const plain = createGameStore({ seed: 5 });
    plain.getState().startNewGame({ seed: 5, world: 'continent' });
    plain.getState().advanceTurn();
    expect(replaySession(plain.getState()).originalStartKit).toBeUndefined();
  });
});

describe('FR-1239 New game\'s switch', () => {
  it('FR-1239 New game passes NEW_GAME_ORIGINAL_START_KIT, off while Q-27 is open; its settings may turn the kit on', () => {
    expect(NEW_GAME_ORIGINAL_START_KIT).toBe(false);
    const store = createGameStore({ seed: 3 });
    expect(store.getState().game.originalStartKit).toBeUndefined();
    store.getState().startNewGame({ ...NEW_GAME_WORLD, seed: 3 });
    expect(store.getState().game.originalStartKit).toBeUndefined();
    store.getState().startNewGame({ seed: 3, world: 'continent', originalStartKit: true });
    expect(store.getState().game.originalStartKit).toBe(true);
  });

  it('FR-1239 the sim harness plays a game begun with the kit when asked, and without it by default', () => {
    expect(runGame({ seed: 1, turns: 1, human: 'idle', originalStartKit: true }).final.originalStartKit).toBe(true);
    expect(runGame({ seed: 1, turns: 1, human: 'idle' }).final.originalStartKit).toBeUndefined();
  });
});
