// Roadmap C2, owner decision Q-04 ("Fog it like the original, and keep 'a squadron must lie off the province' for
// ships"); Imp1 rules 08 section 8 and 11 section 5.3: the Scouting Report is an estimate ("2 Regular Infantry, ...,
// 3 units of unknown type"). `scoutingEstimate(state, viewerId, provinceId)`:
// FR-900 each foreign regiment's type is made out at a percent chance: 40 from a garrison or army alone, +20 for our
//        consulate (or +30 for our embassy) in the owner country, +30 for our squadron lying off the province, capped at
//        100 (all inferred, gaps.md D9). Below 60 it is rough, at 60 or more good, at 100 exact.
// FR-901 the regiments not made out are a range of "unknown type" two wide (rough), one wide (good), none (exact); the
//        true number always lies in it.
// FR-902 deterministic per (seed, turn, viewer, province) from the seeded RNG helpers (no Math.random); a sharper estimate
//        on the same turn makes out every regiment the rougher one did.
// FR-904 a read: no state change, no Order, no draw from the game's streams; the Attack preview and `scoutingReport` stay
//        exact (card Q32).
// FR-1104 the owner's answer to Q-04 (2026-12-04): "Estimates, for real game, keep for debug mode". On the Demo level the
//        estimate is exact (100 percent, the true counts, no unknown unit) whatever helps; `demo` marks the case where
//        the helpers alone fall short of 100. Every other level reads as FR-900 to FR-903 say.
import { afterEach, describe, it, expect, vi } from 'vitest';
import { defendersOf, resolveTurn, scoutingEstimate, scoutingReport, type ScoutingEstimate } from '@/engine';
import { tryApplyOrder } from '@/engine/orders/apply';
import { pairKey } from '@/engine/diplomacy/relations';
import type { Order } from '@/engine/orders/Order';
import type { GameState } from '@/types/GameState';
import type { RegimentType } from '@/types/Unit';
import { ShipType, type Fleet } from '@/types/Navy';
import { deepFreeze, N1, N2, setWarehouse } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent, idOf, NE1, NE2, NW2, SW2 } from './armyFixtures';

const SUNDMARK_P = 'province-minor-2';

const squadronOff = (s: GameState, provinceId: string, ownerNationId = N1): GameState => {
  const fleet: Fleet = {
    id: `${ownerNationId}-scout`, name: 'Scouting squadron', ownerNationId, location: '0-0', aggression: 'normal',
    approach: { provinceId, seaId: '0-0' },
    ships: [{ id: `${ownerNationId}-frigate`, type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 }],
  };
  return { ...s, fleets: [...s.fleets, fleet], nations: s.nations.map(n => (n.id === ownerNationId ? { ...n, fleets: [...n.fleets, fleet.id] } : n)) };
};

/** Our consulate (and, with `embassy`, our embassy) in `countryId`. */
function mission(s: GameState, countryId: string, embassy = false): GameState {
  const key = pairKey(N1, countryId);
  const pair = s.diplomacy[key];
  return {
    ...s,
    diplomacy: { ...s.diplomacy, [key]: { ...pair, consulates: [...pair.consulates, N1], embassies: embassy ? [...pair.embassies, N1] : pair.embassies } },
  };
}

/** Without our embassy and consulate in Valdoria (the Great Powers start with both). */
function noMission(s: GameState): GameState {
  const key = pairKey(N1, N2);
  const pair = s.diplomacy[key];
  return { ...s, diplomacy: { ...s.diplomacy, [key]: { ...pair, consulates: [N2], embassies: [N2] } } };
}

const MANY = ['regulars', 'regulars', 'hussars', 'artillery', 'regulars', 'hussars', 'lightArtillery', 'regulars'] as RegimentType[];
/** Arvelia with its 3 Minutemen and 8 more regiments, seen from our garrison in Testland North-East. */
const crowded = (s: GameState = continent()): GameState => addRegiments(s, ARVELIA, ARVELIA_P, MANY);

const truth = (s: GameState, provinceId: string): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const d of defendersOf(s, provinceId)) counts.set(d.regiment.type, (counts.get(d.regiment.type) ?? 0) + 1);
  return counts;
};
const identifiedTotal = (e: ScoutingEstimate) => e.identified.reduce((n, f) => n + f.count, 0);
const atSeed = (s: GameState, seed: number, turn = s.turn): GameState => ({ ...s, seed, turn });

describe('FR-900 the chance to make out a regiment', () => {
  it('FR-900 our garrison alone sees a minor roughly: 40 percent, no helper', () => {
    const e = scoutingEstimate(continent(), N1, ARVELIA_P)!;
    expect([e.percent, e.grade, e.helpers, e.observer]).toEqual([40, 'rough', { squadron: false }, { kind: 'garrison', provinceId: NE1 }]);
  });

  it('FR-900 a consulate adds 20, an embassy 30, a squadron lying off the province 30; capped at 100 (exact)', () => {
    const s = continent();
    const read = (state: GameState) => {
      const e = scoutingEstimate(state, N1, ARVELIA_P)!;
      return [e.percent, e.grade, e.helpers];
    };
    expect(read(mission(s, ARVELIA))).toEqual([60, 'good', { mission: 'consulate', squadron: false }]);
    expect(read(mission(s, ARVELIA, true))).toEqual([70, 'good', { mission: 'embassy', squadron: false }]);
    expect(read(squadronOff(s, ARVELIA_P))).toEqual([70, 'good', { squadron: true }]);
    expect(read(squadronOff(mission(s, ARVELIA), ARVELIA_P))).toEqual([90, 'good', { mission: 'consulate', squadron: true }]);
    expect(read(squadronOff(mission(s, ARVELIA, true), ARVELIA_P))).toEqual([100, 'exact', { mission: 'embassy', squadron: true }]);
    // A squadron off another province, a rival's squadron or the rival's own consulate do not help
    expect(read(squadronOff(s, SUNDMARK_P))).toEqual([40, 'rough', { squadron: false }]);
    expect(read(squadronOff(s, ARVELIA_P, N2))).toEqual([40, 'rough', { squadron: false }]);
  });

  it('FR-900 a Great Power province: the start embassies give 70; without them 40; by ship alone 70', () => {
    const s = addRegiments(continent(), N1, NW2, ['regulars']);
    expect(scoutingEstimate(s, N1, SW2)!.percent).toBe(70);
    expect(scoutingEstimate(noMission(s), N1, SW2)!.percent).toBe(40);
    const byShip = squadronOff(continent(), SUNDMARK_P);
    expect(scoutingEstimate(byShip, N1, SUNDMARK_P)).toMatchObject({ percent: 70, grade: 'good', observer: { kind: 'fleet' } });
  });

  it('FR-900 FR-901 what is made out never exceeds the truth, and made out plus unknown accounts for every regiment', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = atSeed(crowded(), seed);
      const real = truth(s, ARVELIA_P);
      const e = scoutingEstimate(s, N1, ARVELIA_P)!;
      for (const f of e.identified) expect(f.count, `seed ${seed} ${f.type}`).toBeLessThanOrEqual(real.get(f.type) ?? 0);
      const hidden = 11 - identifiedTotal(e);
      expect(hidden).toBeGreaterThanOrEqual(e.unknown.low);
      expect(hidden).toBeLessThanOrEqual(e.unknown.high);
    }
  });

  it('FR-900 over many turns the share made out is near the chance (40 rough, 70 good)', () => {
    const share = (state: GameState) => {
      let seen = 0;
      for (let turn = 1; turn <= 200; turn++) seen += identifiedTotal(scoutingEstimate({ ...state, turn }, N1, ARVELIA_P)!);
      return seen / (200 * 11);
    };
    const rough = share(crowded());
    const good = share(crowded(mission(continent(), ARVELIA, true)));
    expect(rough).toBeGreaterThan(0.34);
    expect(rough).toBeLessThan(0.46);
    expect(good).toBeGreaterThan(0.64);
    expect(good).toBeLessThan(0.76);
  });

  it('FR-900 exact (embassy and squadron off the province): the true counts by type, no unknown units', () => {
    const s = squadronOff(mission(crowded(), ARVELIA, true), ARVELIA_P);
    const e = scoutingEstimate(s, N1, ARVELIA_P)!;
    expect(e.identified).toEqual(scoutingReport(s, N1, ARVELIA_P)!.forces);
    expect(e.unknown).toEqual({ low: 0, high: 0 });
  });
});

describe('FR-901 the range of unknown units', () => {
  it('FR-901 rough is two wide, good one wide, and the hidden number is inside, never below zero', () => {
    const widths = new Set<number>();
    for (let seed = 1; seed <= 80; seed++) {
      for (const [state, width] of [[crowded(), 2], [crowded(mission(continent(), ARVELIA)), 1]] as const) {
        const e = scoutingEstimate(atSeed(state, seed), N1, ARVELIA_P)!;
        expect(e.unknown.high - e.unknown.low, `seed ${seed}`).toBe(width);
        expect(e.unknown.low).toBeGreaterThanOrEqual(0);
        const hidden = 11 - identifiedTotal(e);
        expect([hidden >= e.unknown.low, hidden <= e.unknown.high]).toEqual([true, true]);
        widths.add(hidden - e.unknown.low);
      }
    }
    // The true number is not always at the same end of the range
    expect([...widths].sort()).toEqual([0, 1, 2]);
  });

  it('FR-901 an empty province reads as up to two unknown units when rough; nothing at all when exact', () => {
    const empty = clearArmy(continent(), ARVELIA, ARVELIA_P);
    expect(scoutingEstimate(empty, N1, ARVELIA_P)).toMatchObject({ identified: [], unknown: { low: 0, high: 2 } });
    const exact = squadronOff(mission(empty, ARVELIA, true), ARVELIA_P);
    expect(scoutingEstimate(exact, N1, ARVELIA_P)).toMatchObject({ identified: [], unknown: { low: 0, high: 0 } });
  });

  it('FR-901 no estimate where FR-650 gives none: a far province, our own, an unknown one', () => {
    const s = continent();
    expect(scoutingEstimate(s, N1, SW2)).toBeUndefined();
    expect(scoutingEstimate(s, N1, NE1)).toBeUndefined();
    expect(scoutingEstimate(s, N1, 'province-unknown')).toBeUndefined();
  });
});

describe('FR-902 deterministic per seed, turn and target', () => {
  afterEach(() => vi.restoreAllMocks());

  it('FR-902 the same seed, turn, viewer and province give the same estimate, without Math.random', () => {
    const random = vi.spyOn(Math, 'random');
    const s = crowded();
    const first = scoutingEstimate(s, N1, ARVELIA_P);
    expect(scoutingEstimate(structuredClone(s), N1, ARVELIA_P)).toEqual(first);
    // Every level but Demo reads the same; Demo reads the exact count (FR-1104), also the same on every read
    for (const difficulty of ['easy', 'normal', 'hard'] as const) expect(scoutingEstimate({ ...s, difficulty }, N1, ARVELIA_P)).toEqual(first);
    const demo: GameState = { ...s, difficulty: 'demo' };
    expect(scoutingEstimate(structuredClone(demo), N1, ARVELIA_P)).toEqual(scoutingEstimate(demo, N1, ARVELIA_P));
    expect(random).not.toHaveBeenCalled();
  });

  it('FR-902 another seed or another turn draws again', () => {
    const s = crowded();
    const read = (state: GameState) => JSON.stringify(scoutingEstimate(state, N1, ARVELIA_P));
    const bySeed = new Set(Array.from({ length: 12 }, (_, i) => read(atSeed(s, 100 + i))));
    const byTurn = new Set(Array.from({ length: 12 }, (_, i) => read({ ...s, turn: 1 + i })));
    expect(bySeed.size).toBeGreaterThan(3);
    expect(byTurn.size).toBeGreaterThan(3);
  });

  it('FR-902 a sharper estimate the same turn makes out at least every regiment the rougher one did', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rough = scoutingEstimate(atSeed(crowded(), seed), N1, ARVELIA_P)!;
      const good = scoutingEstimate(atSeed(crowded(mission(continent(), ARVELIA)), seed), N1, ARVELIA_P)!;
      const goodCount = new Map(good.identified.map(f => [f.type, f.count]));
      for (const f of rough.identified) expect(goodCount.get(f.type) ?? 0, `seed ${seed} ${f.type}`).toBeGreaterThanOrEqual(f.count);
    }
  });

  it('FR-902 FR-497 a rival\'s march and recruit queued this turn leave the estimate as it was', () => {
    const watched = setWarehouse(addRegiments(continent(), N1, NW2, ['regulars']), N2, { armaments: 4 });
    const orders: Order[] = [
      { kind: 'moveArmy', nationId: N2, fromProvinceId: SW2, regimentIds: [idOf(watched, N2, '1st Regulars')], toProvinceId: NE2 },
      { kind: 'setRecruitment', nationId: N2, regiment: 'regulars', count: 1 },
    ];
    const queued = orders.reduce((state, order) => {
      const { state: next, result } = tryApplyOrder(state, order);
      expect(result).toEqual({ ok: true });
      return next;
    }, watched);
    for (const p of [SW2, NE2]) expect(scoutingEstimate(queued, N1, p)).toEqual(scoutingEstimate(watched, N1, p));
  });
});

describe('FR-904 a read only; the Attack preview stays exact', () => {
  it('FR-904 it leaves a deep-frozen state unchanged, and the exact report still equals the defenders', () => {
    const s = deepFreeze(squadronOff(crowded(), SUNDMARK_P));
    const snapshot = structuredClone(s);
    for (const p of s.provinces) scoutingEstimate(s, N1, p.id);
    expect(s).toEqual(snapshot);
    const exact = Object.fromEntries(scoutingReport(s, N1, ARVELIA_P)!.forces.map(f => [f.type, f.count]));
    expect(exact).toEqual(Object.fromEntries(truth(s, ARVELIA_P)));
  });

  it('FR-904 reading the estimate does not change the next turn', () => {
    const s = crowded();
    const plain = resolveTurn(s, {}).state;
    scoutingEstimate(s, N1, ARVELIA_P);
    expect(resolveTurn(s, {}).state).toEqual(plain);
  });
});

describe('FR-904 the computer reads no estimate', () => {
  it('no computer-player file imports the scouting estimate', async () => {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
    });
    const users = walk(join(process.cwd(), 'src/app/engine/ai')).filter((p) => readFileSync(p, 'utf8').includes('scoutingEstimate'));
    expect(users).toEqual([]);
  });
});

describe('FR-1104 exact on the Demo level', () => {
  const onDemo = (s: GameState): GameState => ({ ...s, difficulty: 'demo' });

  it('FR-1104 our garrison alone on Demo: 100 percent, exact, the true counts by type, no unknown unit', () => {
    const s = onDemo(crowded());
    const e = scoutingEstimate(s, N1, ARVELIA_P)!;
    expect([e.percent, e.grade, e.helpers, e.demo, e.observer]).toEqual([100, 'exact', { squadron: false }, true, { kind: 'garrison', provinceId: NE1 }]);
    expect(e.identified).toEqual(scoutingReport(s, N1, ARVELIA_P)!.forces);
    expect(e.unknown).toEqual({ low: 0, high: 0 });
    // The same state on Normal is the rough estimate of FR-900
    expect(scoutingEstimate(crowded(), N1, ARVELIA_P)).toMatchObject({ percent: 40, grade: 'rough' });
    expect(scoutingEstimate(crowded(), N1, ARVELIA_P)!.demo).toBeUndefined();
  });

  it('FR-1104 on every seed and turn, every province we can scout on Demo reads what scoutingReport counts', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = onDemo(atSeed(addRegiments(crowded(), N1, NW2, ['regulars']), seed, 1 + (seed % 5)));
      let read = 0;
      for (const p of s.provinces) {
        const report = scoutingReport(s, N1, p.id);
        const e = scoutingEstimate(s, N1, p.id);
        if (!report?.observer) {
          expect({ seed, province: p.id, estimate: e }).toEqual({ seed, province: p.id, estimate: undefined });
          continue;
        }
        read++;
        expect({ seed, province: p.id, identified: e!.identified, unknown: e!.unknown, grade: e!.grade })
          .toEqual({ seed, province: p.id, identified: report.forces, unknown: { low: 0, high: 0 }, grade: 'exact' });
      }
      expect(read).toBeGreaterThanOrEqual(3);
    }
  });

  it('FR-1104 the helpers are still named on Demo; when they reach 100 anyway the estimate is Normal\'s, with no demo mark', () => {
    const consulate = scoutingEstimate(onDemo(mission(crowded(), ARVELIA)), N1, ARVELIA_P)!;
    expect([consulate.percent, consulate.grade, consulate.helpers, consulate.demo]).toEqual([100, 'exact', { mission: 'consulate', squadron: false }, true]);
    const sharp = squadronOff(mission(crowded(), ARVELIA, true), ARVELIA_P);
    expect(scoutingEstimate(onDemo(sharp), N1, ARVELIA_P)).toEqual(scoutingEstimate(sharp, N1, ARVELIA_P));
    expect(scoutingEstimate(onDemo(sharp), N1, ARVELIA_P)!.demo).toBeUndefined();
  });

  it('FR-1104 an empty province on Demo reads no regiment and no unknown unit', () => {
    const empty = onDemo(clearArmy(continent(), ARVELIA, ARVELIA_P));
    expect(scoutingEstimate(empty, N1, ARVELIA_P)).toMatchObject({ identified: [], unknown: { low: 0, high: 0 }, grade: 'exact', demo: true });
  });

  it('FR-1104 FR-650 no estimate on Demo where FR-650 gives none: a far province, our own, an unknown one', () => {
    const s = onDemo(continent());
    expect(scoutingEstimate(s, N1, SW2)).toBeUndefined();
    expect(scoutingEstimate(s, N1, NE1)).toBeUndefined();
    expect(scoutingEstimate(s, N1, 'province-unknown')).toBeUndefined();
  });

  it('FR-1104 FR-904 still a read on Demo: a deep-frozen state is unchanged, no Math.random, the next turn is the same', () => {
    const random = vi.spyOn(Math, 'random');
    const s = deepFreeze(onDemo(squadronOff(crowded(), SUNDMARK_P)));
    const snapshot = structuredClone(s);
    for (const p of s.provinces) scoutingEstimate(s, N1, p.id);
    expect(s).toEqual(snapshot);
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
    const plain = onDemo(crowded());
    const next = resolveTurn(plain, {}).state;
    scoutingEstimate(plain, N1, ARVELIA_P);
    expect(resolveTurn(plain, {}).state).toEqual(next);
  });
});
