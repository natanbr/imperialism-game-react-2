// J3 (FR-1122, FR-1144 to FR-1151; OC-01, OC-02; rules 02 §1, 07 §3): the original's world, a Random size of 7 Great
// Powers of 8 provinces and 16 minor nations of 4, the minors' capitals fortified and garrisoned. Every other world is
// unchanged (tests/engine/randomWorld.test.ts keeps the FR-845 pins and the Brete digests).
import { describe, expect, it } from 'vitest';
import { computerOrders } from '@/engine/ai/players';
import { fortLevelOf } from '@/engine/army/combat';
import { councilCell, councilVote } from '@/engine/council/council';
import { newGame } from '@/engine/newGame';
import { provinceOf, transferProvince } from '@/engine/world/provinces';
import type { GameState } from '@/types/GameState';
import { normalizeRandomMapSize, ORIGINAL_WORLD, type LandEdition } from '@/types/World';
import { runGame } from './sim/harness';

const original = (seed = 2813929771, landEdition: LandEdition = 5) =>
  newGame({ seed, world: 'random', randomMapSize: 'original', landEdition });
const POWERS = ['Testland', 'Valdoria', 'Corvenia', 'Estmoor', 'Rosvenia', 'Aldmere', 'Kalderon'];
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const landOf = (g: GameState, id: string) => g.provinces.filter(p => p.ownerId === id).reduce((sum, p) => sum + p.tileIds.length, 0);
/** The regiment types a country has in a province, counted. */
function forces(g: GameState, ownerId: string, provinceId: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const army of g.armies) {
    if (army.ownerId !== ownerId || army.provinceId !== provinceId) continue;
    for (const r of army.regiments) counts[r.type] = (counts[r.type] ?? 0) + 1;
  }
  return counts;
}

describe('FR-1144 the original\'s world', () => {
  it('FR-1144 7 Great Powers of 8 provinces and 16 minors of 4: 120 provinces on a 68 x 48 map, the capital\'s province first', () => {
    expect(ORIGINAL_WORLD).toEqual({ greatPowers: 7, minorNations: 16, powerProvinces: 8, minorProvinces: 4 });
    const g = original();
    expect(g.randomMapSize).toBe('original');
    expect(g.map.config).toMatchObject({ cols: 68, rows: 48 });
    expect(g.nations.map(n => n.name)).toEqual(POWERS);
    expect(g.minorNations).toHaveLength(16);
    expect(g.provinces).toHaveLength(7 * 8 + 16 * 4);
    for (const n of g.nations) {
      const own = g.provinces.filter(p => p.ownerId === n.id);
      expect(own.map(p => p.id)).toEqual(range(8).map(i => `province-${n.id}-${i}`));
      const capital = g.map.tiles.flat().find(t => t.cityId === n.cities[0])!;
      expect(own[0].seatTileId, n.id).toBe(capital.id);
      expect(landOf(g, n.id), n.id).toBe(96);
    }
    for (const m of g.minorNations) {
      const own = g.provinces.filter(p => p.ownerId === m.id);
      expect(own.map(p => p.id)).toEqual(range(4).map(i => `province-${m.id}-${i}`));
      expect(own[0].seatTileId, m.id).toBe(m.capitalTileId);
      expect(landOf(g, m.id), m.id).toBe(48);
    }
    // "a dozen or more" tiles a province (rules 02 §1), on average
    expect(g.provinces.reduce((sum, p) => sum + p.tileIds.length, 0) / g.provinces.length).toBe(12);
  });

  it('FR-1144 the size has its own counts: none given is 7 and 16, any other is an error naming it; other maps ignore the size', () => {
    expect(newGame({ seed: 3, world: 'random', randomMapSize: 'original', greatPowers: 7, minorNations: 16 }))
      .toEqual(newGame({ seed: 3, world: 'random', randomMapSize: 'original' }));
    expect(() => newGame({ seed: 3, world: 'random', randomMapSize: 'original', greatPowers: 4 })).toThrow(/original's world/);
    expect(() => newGame({ seed: 3, world: 'random', randomMapSize: 'original', minorNations: 8 })).toThrow(/original's world/);
    expect(newGame({ seed: 7, world: 'continent', randomMapSize: 'original' })).toStrictEqual(newGame({ seed: 7, world: 'continent' }));
    expect(['original', 'large', 'standard', 'huge', undefined].map(normalizeRandomMapSize)).toEqual(['original', 'large', 'standard', 'standard', 'standard']);
  });

  it('FR-1144 the same seed gives the same world; another seed another one', () => {
    expect(original(9).map).toEqual(original(9).map);
    expect(original(9).provinces).toEqual(original(9).provinces);
    expect(original(9).map).not.toEqual(original(10).map);
  });
});

describe('FR-1146 its place names', () => {
  it('FR-1146 a power\'s 8 provinces: its four names and four more, the capital first; a minor\'s: its name, then Province 2 to 4', () => {
    const g = original();
    const names = (id: string) => g.provinces.filter(p => p.ownerId === id).map(p => p.name);
    expect(names('nation-1')).toEqual(['Crownmere', 'Ashford', 'Holloway', 'Brackenfield', 'Wexmoor', 'Lindenvale', 'Harrowgate', 'Eldermouth']
      .map(n => `Testland ${n}`));
    expect(names('nation-7')).toEqual(['Kaldermark', 'Ironvale', 'Duskmoor', 'Westerholm', 'Skarnholm', 'Glimmerdal', 'Varnstad', 'Frostvik']
      .map(n => `Kalderon ${n}`));
    for (const m of g.minorNations) expect(names(m.id)).toEqual([m.name, `${m.name} Province 2`, `${m.name} Province 3`, `${m.name} Province 4`]);
    const places = [...g.nations.flatMap(n => names(n.id).map(name => name.slice(n.name.length + 1))), ...g.minorNations.map(m => m.name),
      ...g.nations.map(n => n.name)];
    expect(places).toHaveLength(56 + 16 + 7);
    expect(new Set(places).size).toBe(places.length);
    // FR-809: the first land edition keeps "Province n"
    expect(original(2813929771, 1).provinces.filter(p => p.ownerId === 'nation-2').map(p => p.name))
      .toEqual(range(8).map(i => `Valdoria Province ${i}`));
  });
});

describe('FR-1147 minor garrisons and the fortified capital', () => {
  it('FR-1147 a minor\'s capital: a level-1 fort, 3 Minutemen, 4 Regulars, 1 Artillery; its other provinces 3 Minutemen', () => {
    const g = original();
    for (const m of g.minorNations) {
      const capital = provinceOf(g, m.capitalTileId)!;
      expect(forces(g, m.id, capital.id), m.name).toEqual({ minutemen: 3, regulars: 4, artillery: 1 });
      expect(fortLevelOf(g, capital.id), m.name).toBe(1);
      for (const p of g.provinces.filter(p => p.ownerId === m.id && p.id !== capital.id)) {
        expect(forces(g, m.id, p.id), p.name).toEqual({ minutemen: 3 });
        expect(fortLevelOf(g, p.id), p.name).toBe(0);
      }
    }
    // FR-203 unchanged for the Great Powers
    for (const n of g.nations) {
      const capital = g.provinces.find(p => p.ownerId === n.id)!;
      expect(forces(g, n.id, capital.id), n.name).toEqual({ regulars: 2, artillery: 1, minutemen: 4 });
      expect(fortLevelOf(g, capital.id), n.name).toBe(1);
      for (const p of g.provinces.filter(p => p.ownerId === n.id).slice(1)) expect(forces(g, n.id, p.id), p.name).toEqual({ minutemen: 4 });
    }
  });

  it('FR-1147 every other world keeps 3 Minutemen and no fort a minor', () => {
    for (const g of [newGame({ seed: 7, world: 'continent', landEdition: 5 }),
      newGame({ seed: 7, world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16, landEdition: 5 })]) {
      for (const m of g.minorNations) {
        const [province] = g.provinces.filter(p => p.ownerId === m.id);
        expect(forces(g, m.id, province.id), `${g.worldId} ${m.name}`).toEqual({ minutemen: 3 });
        expect(fortLevelOf(g, province.id), `${g.worldId} ${m.name}`).toBe(0);
      }
    }
  });
});

describe('FR-1148 the Council on the original\'s world', () => {
  it('FR-1148 one vote a province: 120 votes, 81 needed with 7 Great Powers', () => {
    const vote = councilVote(original(), 10)!;
    expect([vote.totalVotes, vote.needed, vote.ballots.length]).toEqual([120, 81, 120]);
  });

  it('FR-1148 a colonised minor\'s 4 provinces held by its colonist vote as Colonies', () => {
    const g = original();
    const [minor] = g.minorNations;
    let s: GameState = g;
    for (const p of g.provinces.filter(p => p.ownerId === minor.id)) s = transferProvince(s, p.id, 'nation-1');
    s = { ...s, minorNations: s.minorNations.map(m => (m.id === minor.id ? { ...m, colonyOf: 'nation-1' } : m)) };
    const vote = councilVote(s, 10)!;
    expect(vote.nominees.map(n => n.nationId)).toContain('nation-1');
    expect(councilCell(vote, 'nation-1', 'colonies')).toEqual(g.provinces.filter(p => p.ownerId === minor.id).map(p => p.id));
    expect(councilCell(vote, 'nation-1', 'controlled')).toHaveLength(8);
  });
});

describe('FR-1151 it plays', () => {
  it('FR-1151 every computer power gives Orders on the first turn', () => {
    const plan = computerOrders(original(7));
    const ids = range(6).map(i => `nation-${i + 1}`);
    expect(Object.keys(plan).sort()).toEqual(ids);
    for (const id of ids) expect(plan[id]!.length, id).toBeGreaterThan(0);
  });

  it('FR-1151 an idle human and six computer powers play 5 turns: invariants hold, no computer Order refused', () => {
    const g = runGame({ seed: 7, world: 'random', randomMapSize: 'original', human: 'idle', turns: 5 });
    expect(g.turns).toHaveLength(5);
    expect(g.turns.flatMap(t => t.invariantViolations.map(v => `turn ${t.turn}: ${v}`))).toEqual([]);
    expect(g.turns.flatMap(t => t.ordersRejected)).toEqual([]);
    expect([g.final.nations.length, g.final.minorNations.length, g.final.provinces.length]).toEqual([7, 16, 120]);
  }, 300_000);
});
