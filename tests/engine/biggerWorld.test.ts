// FR-840 to FR-848: a Large Random map with up to 7 Great Powers and 16 minor nations. The default stays 2 powers and 4
// minors, so every protected result is unchanged; the extra countries are computer players or one-province minors.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { computerOrders } from '@/engine/ai/players';
import { pairKey } from '@/engine/diplomacy/relations';
import { EXTRA_MINOR_FOUNDINGS } from '@/engine/world/randomWorld';
import { normalizeGreatPowers, normalizeMinorNations, type GreatPowerCount, type MinorNationCount } from '@/types/World';
import { runGame } from './sim/harness';

const big = (greatPowers: GreatPowerCount, minorNations: MinorNationCount, seed = 2813929771) =>
  newGame({ seed, world: 'random', randomMapSize: 'large', greatPowers, minorNations, landEdition: 2 });

describe('FR-840 up to seven Great Powers', () => {
  it('FR-840 5, 6 and 7 add Rosvenia, Aldmere and Kalderon, computer players with the stock start kit', () => {
    const g = big(7, 4);
    expect(g.nations.map(n => [n.id, n.name, n.controller, n.colorSlot, n.cities[0]]).slice(4)).toEqual([
      ['nation-5', 'Rosvenia', 'scripted', 5, 'capital-5'],
      ['nation-6', 'Aldmere', 'scripted', 6, 'capital-6'],
      ['nation-7', 'Kalderon', 'scripted', 7, 'capital-7'],
    ]);
    expect(g.nations.map(n => n.name).slice(0, 4)).toEqual(['Testland', 'Valdoria', 'Corvenia', 'Estmoor']);
    const [first, ...rest] = g.nations.map(({ treasury, warehouse, industry, transportCapacity, technologies }) =>
      ({ treasury, warehouse, industry, transportCapacity, technologies }));
    for (const other of rest) expect(other).toEqual(first);
    for (const count of [5, 6] as const) expect(big(count, 4).nations).toHaveLength(count);
  });

  it('FR-840 2 to 7 are read as given; anything else is the stock 2', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 1, 0, 4.5, '5', undefined, null].map(normalizeGreatPowers)).toEqual([2, 3, 4, 5, 6, 7, 2, 2, 2, 2, 2, 2, 2]);
  });

  it('FR-840 FR-151 every power pair starts at 40 with consulates and embassies, every power and minor pair at 30', () => {
    const g = big(7, 16);
    const ids = g.nations.map(n => n.id);
    for (const [i, a] of ids.entries()) for (const b of ids.slice(i + 1)) {
      expect(g.diplomacy[pairKey(a, b)]).toMatchObject({ points: 40 });
      expect([...g.diplomacy[pairKey(a, b)].embassies].sort()).toEqual([a, b].sort());
    }
    for (const id of ids) for (const m of g.minorNations) expect(g.diplomacy[pairKey(id, m.id)]).toMatchObject({ points: 30 });
    expect(Object.keys(g.diplomacy)).toHaveLength(21 + 7 * 16);
  });

  it('FR-840 5 to 7 need the Large Random map: anywhere else it is an error naming it', () => {
    for (const greatPowers of [5, 6, 7] as const) {
      expect(() => newGame({ seed: 1, world: 'random', greatPowers })).toThrow(/Large Random map/);
      expect(() => newGame({ seed: 1, world: 'random', randomMapSize: 'standard', greatPowers })).toThrow(/Large Random map/);
      expect(() => newGame({ seed: 1, world: 'continent', greatPowers })).toThrow(/Large Random map/);
    }
    // FR-801 unchanged: 3 and 4 on Standard
    expect(newGame({ seed: 1, world: 'random', greatPowers: 4 }).nations).toHaveLength(4);
  });
});

describe('FR-841 the new powers have place names', () => {
  it('FR-841 their four provinces carry the fixed lists, the capital first; no name twice among powers and minors', () => {
    const g = big(7, 16);
    const names = (id: string) => g.provinces.filter(p => p.ownerId === id).map(p => p.name);
    expect(names('nation-5')).toEqual(['Rosvenia Rosvane', 'Rosvenia Larkmoor', 'Rosvenia Easthollow', 'Rosvenia Brightwater']);
    expect(names('nation-6')).toEqual(['Aldmere Aldwick', 'Aldmere Stonereach', 'Aldmere Marrowfield', 'Aldmere Kingsfell']);
    expect(names('nation-7')).toEqual(['Kalderon Kaldermark', 'Kalderon Ironvale', 'Kalderon Duskmoor', 'Kalderon Westerholm']);
    for (const n of g.nations) {
      const capital = g.map.tiles.flat().find(t => t.cityId === n.cities[0])!;
      expect(g.provinces.find(p => p.id === capital.provinceId)!.name, n.id).toBe(names(n.id)[0]);
    }
    const places = [...g.provinces.filter(p => g.nations.some(n => n.id === p.ownerId)).map(p => p.name.split(' ').slice(1).join(' ')),
      ...g.minorNations.map(m => m.name), ...g.nations.map(n => n.name)];
    expect(new Set(places).size).toBe(places.length);
  });
});

describe('FR-843 up to sixteen minor nations', () => {
  it('FR-843 8, 12 and 16 add the extra minors in order after the stock four, each one province', () => {
    expect(EXTRA_MINOR_FOUNDINGS.map(m => m.name)).toEqual(['Halvane', 'Kestria', 'Mirovel', 'Tarrenmark', 'Velsland', 'Dorvania',
      'Carethia', 'Norrholm', 'Selvaine', 'Brastovia', 'Ystrel', 'Gallmora']);
    for (const count of [8, 12, 16] as const) {
      const g = big(2, count);
      expect(g.minorNations.map(m => m.id)).toEqual(Array.from({ length: count }, (_, i) => `minor-${i + 1}`));
      for (const m of g.minorNations) {
        expect(g.provinces.filter(p => p.ownerId === m.id).map(p => [p.id, p.name, p.seatTileId])).toEqual([[`province-${m.id}`, m.name, m.capitalTileId]]);
      }
    }
  });

  it('FR-843 4, 8, 12 and 16 are read as given; anything else is the stock 4', () => {
    expect([4, 8, 12, 16, 5, 20, 0, '8', undefined, null].map(normalizeMinorNations)).toEqual([4, 8, 12, 16, 4, 4, 4, 4, 4, 4]);
    expect(newGame({ seed: 9, world: 'random', randomMapSize: 'large', minorNations: 4 })).toEqual(newGame({ seed: 9, world: 'random', randomMapSize: 'large' }));
  });

  it('FR-843 more than 4 need the Large Random map: anywhere else it is an error naming it', () => {
    for (const minorNations of [8, 12, 16] as const) {
      expect(() => newGame({ seed: 1, world: 'random', minorNations })).toThrow(/Large Random map/);
      expect(() => newGame({ seed: 1, world: 'two-islands', minorNations })).toThrow(/Large Random map/);
    }
  });
});

describe('FR-848 a 7-power, 16-minor game plays', () => {
  it('FR-848 every computer power gives Orders on the first turn', () => {
    const plan = computerOrders(big(7, 16, 7));
    const ids = ['nation-2', 'nation-3', 'nation-4', 'nation-5', 'nation-6', 'nation-7'];
    expect(Object.keys(plan).sort()).toEqual(ids);
    for (const id of ids) expect(plan[id]!.length, id).toBeGreaterThan(0);
  });

  it('FR-848 an idle human and six computer powers play 30 turns: invariants hold, no computer Order refused', () => {
    const g = runGame({ seed: 7, world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16, human: 'idle', turns: 30 });
    expect(g.turns).toHaveLength(30);
    expect(g.turns.flatMap(t => t.invariantViolations.map(v => `turn ${t.turn}: ${v}`))).toEqual([]);
    expect(g.turns.flatMap(t => t.ordersRejected)).toEqual([]);
    expect(g.final.nations).toHaveLength(7);
    expect(g.final.minorNations).toHaveLength(16);
  }, 600_000);
});
