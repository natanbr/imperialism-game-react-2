// FR-880 (owner 2026-12-04, roadmap Q-04; replaces FR-650's exact counts on every level but Demo; rules 08 and 11 section
// 5.3: "2 Regular Infantry, 2 Heavy Artillery, 1 Demolitionist, 3 units of unknown type"): `scoutingEstimate(state,
// viewerId, provinceId)`, what the Scouting Report shows. A pure read: the same save always gives the same report.
//
// The estimate rule these tests pin (the numbers are INFERRED, [?]; the spec has no figures, rules 08 only says a General
// nearby improves the accuracy):
//   - Who may scout is FR-650's `scoutingObserver`, unchanged. Unavailable: nothing named, nothing unknown, no observer.
//   - Quality q = 0, +1 for a consulate we hold in the province's country, +2 for an embassy we hold there (an embassy
//     replaces the consulate: 2, not 3), +1 for our squadron (a ship in it) lying off the province, whichever
//     observer was named, +1 for a General of ours among the scouting regiments: in a province bordering the scouted one
//     where we hold regiments, the observer's or another (review of C2: was the observer's province only, also for a
//     fleet, whose province is the scouted one). q is 0 to 4. A consulate or embassy held by another country, a squadron
//     elsewhere or without ships, a General elsewhere or a rival's add nothing.
//   - The estimate is made TYPE by TYPE: each regiment type present in the province is named with probability
//     min(1, 0.4 + 0.15 q) [?]; the regiments of a type not named are counted "units of unknown type" (exactly).
//     A named type reads its true count moved by a whole number in [-e, +e] (never below 1), e = 2 for q 0 and 1, 1 for
//     q 2, 0 for q 3 and 4 [?]. Never a type that is not there; no unit in an empty province; a province with regiments
//     never reads empty. At q 4 (an embassy, a squadron and a General) the report is exact.
//   - The draws come from the game seed, the turn, the province and the scouting nation only (a stream of the seeded RNG
//     of the context, never Math.random), so a save replays the same report.
//   - On the Demo level (FR-561) the estimate is exact (it names every type with the true count, nothing unknown); every
//     other level estimates.
// `scoutingReport` (FR-650) stays the exact reading it is: tests/engine/scoutingReport.test.ts is unchanged.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newGame, resolveTurn, scoutingEstimate, scoutingReport, type RegimentType } from '@/engine';
import type { Difficulty, GameState } from '@/types/GameState';
import { ShipType, type Fleet } from '@/types/Navy';
import { deepFreeze, N1, N2, setPair } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent, NE1, NW2, SE2, SW1 } from './armyFixtures';
// NW2 (Valdoria North-West) and NE1 (Testland North-East) are the two provinces that border Arvelia.

afterEach(() => vi.restoreAllMocks());

/** Twelve types, two of each: Arvelia's force in the statistical tests (24 regiments). */
const TYPES: RegimentType[] = ['minutemen', 'skirmishers', 'regulars', 'grenadiers', 'hussars', 'cuirassiers', 'lightArtillery', 'artillery', 'sappers', 'militia', 'sharpshooters', 'rifleInfantry'];
const MANY: RegimentType[] = [...TYPES, ...TYPES];
const SEEDS = Array.from({ length: 1000 }, (_, i) => i + 1);

/** Arvelia holds MANY and nothing else; our garrison in Testland North-East is the observer; we hold no consulate there. */
const arvelia = (): GameState => addRegiments(clearArmy(continent(), ARVELIA, ARVELIA_P), ARVELIA, ARVELIA_P, MANY);

const withPair = (s: GameState, other: string, patch: { consulates: string[]; embassies: string[] }): GameState => setPair(s, N1, other, patch);
const withGeneral = (s: GameState, nationId: string, provinceId: string): GameState => ({
  ...s,
  nations: s.nations.map(n => (n.id === nationId ? { ...n, generals: [{ id: `general-${nationId}-1`, name: '1st General', provinceId }], generalsAwarded: 1 } : n)),
});
const squadron = (ownerNationId: string, provinceId: string | undefined, ships = 1): Fleet => ({
  id: `${ownerNationId}-scout`, name: 'Scouting squadron', ownerNationId, location: provinceId ? '0-0' : 'berth', aggression: 'normal',
  ships: Array.from({ length: ships }, (_, i) => ({ id: `${ownerNationId}-frigate-${i}`, type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 })),
  ...(provinceId ? { approach: { provinceId, seaId: '0-0' } } : {}),
});
const withFleet = (s: GameState, fleet: Fleet): GameState => ({
  ...s,
  fleets: [...s.fleets, fleet],
  nations: s.nations.map(n => (n.id === fleet.ownerNationId ? { ...n, fleets: [...n.fleets, fleet.id] } : n)),
});

const estimate = (s: GameState, provinceId = ARVELIA_P, viewerId = N1) => scoutingEstimate(s, viewerId, provinceId)!;
const named = (s: GameState, provinceId = ARVELIA_P, seed?: number) => estimate(seed === undefined ? s : { ...s, seed }, provinceId).named;
const truthOf = (s: GameState, provinceId = ARVELIA_P): Record<string, number> =>
  Object.fromEntries(scoutingReport(s, N1, provinceId)!.forces.map(f => [f.type, f.count]));

/** Mean over the seeds of the unknown count, and of the distance to the truth (named counts against true counts, a type not named reading 0). */
function quality(s: GameState): { unknown: number; distance: number } {
  const truth = truthOf(s);
  let unknown = 0;
  let distance = 0;
  for (const seed of SEEDS) {
    const e = estimate({ ...s, seed });
    unknown += e.unknown;
    const reads = Object.fromEntries(e.named.map(f => [f.type, f.count]));
    distance += Object.keys(truth).reduce((sum, type) => sum + Math.abs((reads[type] ?? 0) - truth[type]), 0);
  }
  return { unknown: unknown / SEEDS.length, distance: distance / SEEDS.length };
}

describe('FR-880 the shape of an estimate', () => {
  it('FR-880 an estimate names types with counts and counts the rest as units of unknown type, in REGIMENT_TYPES order, with the observer of FR-650', () => {
    const e = estimate(arvelia());
    expect(e).toMatchObject({ provinceId: ARVELIA_P, ownerId: ARVELIA, observer: { kind: 'garrison', provinceId: NE1 } });
    expect(Array.isArray(e.named)).toBe(true);
    expect(Number.isInteger(e.unknown) && e.unknown >= 0).toBe(true);
    const order = TYPES.filter(t => e.named.some(f => f.type === t));
    expect(e.named.map(f => f.type)).toEqual(order);
    for (const f of e.named) expect(Number.isInteger(f.count) && f.count >= 1, f.type).toBe(true);
    expect(new Set(e.named.map(f => f.type)).size).toBe(e.named.length);
  });

  it('FR-880 only types that are there are named; the regiments of an unnamed type are counted unknown exactly; at most 2 off', () => {
    const s = arvelia();
    const truth = truthOf(s);
    for (const seed of SEEDS.slice(0, 200)) {
      const e = estimate({ ...s, seed });
      let unknown = 0;
      for (const type of Object.keys(truth)) {
        const read = e.named.find(f => f.type === type);
        if (!read) unknown += truth[type];
        else expect(Math.abs(read.count - truth[type]), `seed ${seed} ${type}`).toBeLessThanOrEqual(2);
      }
      for (const f of e.named) expect(truth[f.type], `seed ${seed} ${f.type}`).toBeGreaterThan(0);
      expect(e.unknown, `seed ${seed}`).toBe(unknown);
    }
  });

  it('FR-880 with no help some regiments are unknown and some counts are off: the report is not the truth', () => {
    const s = arvelia();
    const truth = truthOf(s);
    let withUnknown = 0;
    let withOffCount = 0;
    for (const seed of SEEDS.slice(0, 100)) {
      const e = estimate({ ...s, seed });
      if (e.unknown > 0) withUnknown++;
      if (e.named.some(f => f.count !== truth[f.type])) withOffCount++;
    }
    expect(withUnknown).toBeGreaterThanOrEqual(95);
    expect(withOffCount).toBeGreaterThanOrEqual(95);
  });

  it('FR-880 an empty province reads nothing (no phantom unit); one with regiments never reads empty', () => {
    const empty = clearArmy(continent(), ARVELIA, ARVELIA_P);
    for (const seed of SEEDS.slice(0, 50)) {
      expect(estimate({ ...empty, seed })).toEqual({ provinceId: ARVELIA_P, ownerId: ARVELIA, observer: { kind: 'garrison', provinceId: NE1 }, named: [], unknown: 0 });
    }
    // Arvelia's three Minutemen: a count of 1 moved down by 2 would read 0, which is dropped, but the three are never lost
    for (const seed of SEEDS) {
      const e = estimate({ ...continent(), seed });
      expect(e.named.length + e.unknown, `seed ${seed}`).toBeGreaterThan(0);
      expect(e.named.every(f => f.type === 'minutemen')).toBe(true);
    }
  });

  it('FR-880 an unavailable province reveals nothing, named or unknown; our own, an unknown and an ownerless province have no report (as FR-650)', () => {
    const s = continent();
    expect(scoutingEstimate(s, N1, NW2)).toEqual({ provinceId: NW2, ownerId: N2, named: [], unknown: 0 });
    expect(scoutingEstimate(s, N1, 'province-minor-2')).toEqual({ provinceId: 'province-minor-2', ownerId: 'minor-2', named: [], unknown: 0 });
    expect(scoutingEstimate(s, N1, SW1)).toBeUndefined();
    expect(scoutingEstimate(s, N1, 'province-unknown')).toBeUndefined();
    const ownerless = { ...s, provinces: s.provinces.map(p => (p.id === ARVELIA_P ? { ...p, ownerId: undefined } : p)) } as GameState;
    expect(scoutingEstimate(ownerless, N1, ARVELIA_P)).toBeUndefined();
    const islands = newGame({ seed: 1, world: 'two-islands' });
    expect(scoutingEstimate(islands, N1, SW1)).toBeUndefined();
  });
});

describe('FR-880 the same save gives the same report', () => {
  it('FR-880 the same state read twice, in any order, and a deep copy of it give equal estimates', () => {
    const s = arvelia();
    const first = estimate(s);
    const other = estimate(addRegiments(s, N2, NW2, ['regulars']), ARVELIA_P, N2);
    expect(estimate(s)).toEqual(first);
    expect(estimate(structuredClone(s))).toEqual(first);
    expect(estimate(addRegiments(s, N2, NW2, ['regulars']), ARVELIA_P, N2)).toEqual(other);
  });

  it('FR-880 it draws from the seeded RNG only: Math.random is never called, and a read leaves a deep-frozen state unchanged', () => {
    const random = vi.spyOn(Math, 'random');
    const s = deepFreeze(arvelia());
    const snapshot = structuredClone(s);
    for (const p of s.provinces) scoutingEstimate(s, N1, p.id);
    expect(random).not.toHaveBeenCalled();
    expect(s).toEqual(snapshot);
  });

  it('FR-880 the report depends on the game seed, the turn, the province and the scouting nation (each changes it for some value)', () => {
    const shape = (e: ReturnType<typeof estimate>) => JSON.stringify([e.named, e.unknown]);
    const s = arvelia();
    expect(new Set(SEEDS.slice(0, 40).map(seed => shape(estimate({ ...s, seed })))).size).toBeGreaterThan(5);
    expect(new Set(Array.from({ length: 40 }, (_, i) => shape(estimate({ ...s, turn: i + 1 }))).values()).size).toBeGreaterThan(5);
    // Valdoria's North-West holds the same force, seen from our army in Arvelia, with no treaty either: only the province differs
    const twin = addRegiments(clearArmy(addRegiments(withPair(s, N2, { consulates: [], embassies: [] }), N1, ARVELIA_P, ['regulars']), N2, NW2), N2, NW2, MANY);
    const provinces = SEEDS.slice(0, 40).filter(seed => shape(estimate({ ...twin, seed }, ARVELIA_P)) !== shape(estimate({ ...twin, seed }, NW2)));
    expect(provinces.length).toBeGreaterThan(5);
    expect(estimate(twin, NW2).observer).toEqual({ kind: 'army', provinceId: ARVELIA_P });
    // Valdoria's garrison in its North-West also borders Arvelia: the two nations read the same province differently
    const both = addRegiments(s, N2, NW2, ['regulars']);
    const viewers = SEEDS.slice(0, 40).filter(seed => shape(estimate({ ...both, seed }, ARVELIA_P, N1)) !== shape(estimate({ ...both, seed }, ARVELIA_P, N2)));
    expect(viewers.length).toBeGreaterThan(5);
  });

  it('FR-880 reading the estimate does not change what End Turn does', () => {
    const s = arvelia();
    const before = resolveTurn(s, {}).state;
    scoutingEstimate(s, N1, ARVELIA_P);
    expect(resolveTurn(s, {}).state).toEqual(before);
  });
});

describe('FR-880 what makes the estimate better', () => {
  // Lazy, so a missing export fails each test and not the whole file at collection
  let cached: ReturnType<typeof quality> | undefined;
  const baseline = () => (cached ??= quality(arvelia()));

  it('FR-880 the unhelped quality is the baseline the others beat (24 regiments of 12 types)', () => {
    expect(baseline().unknown).toBeGreaterThan(5);
    expect(baseline().distance).toBeGreaterThan(5);
  });

  it('FR-880 a consulate we hold in that country: fewer unknown and nearer the truth', () => {
    const q = quality(withPair(arvelia(), ARVELIA, { consulates: [N1], embassies: [] }));
    expect(q.unknown).toBeLessThan(baseline().unknown - 0.3);
    expect(q.distance).toBeLessThan(baseline().distance - 0.3);
  });

  it('FR-880 an embassy is better than a consulate, which is better than nothing', () => {
    const consulate = quality(withPair(arvelia(), ARVELIA, { consulates: [N1], embassies: [] }));
    const embassy = quality(withPair(arvelia(), ARVELIA, { consulates: [N1], embassies: [N1] }));
    expect(embassy.unknown).toBeLessThan(consulate.unknown - 0.3);
    expect(embassy.distance).toBeLessThan(consulate.distance - 0.3);
  });

  it('FR-880 our squadron lying off the province improves it, also when our garrison is the named observer', () => {
    const s = withFleet(arvelia(), squadron(N1, ARVELIA_P));
    expect(estimate(s).observer).toEqual({ kind: 'garrison', provinceId: NE1 });
    const q = quality(s);
    expect(q.unknown).toBeLessThan(baseline().unknown - 0.3);
    expect(q.distance).toBeLessThan(baseline().distance - 0.3);
  });

  it('FR-880 a General of ours standing in the observer\'s province (among the scouting regiments) improves it', () => {
    const q = quality(withGeneral(arvelia(), N1, NE1));
    expect(q.unknown).toBeLessThan(baseline().unknown - 0.3);
    expect(q.distance).toBeLessThan(baseline().distance - 0.3);
  });

  it('FR-880 a General with our regiments in another bordering province counts as one in the observer\'s: our army in Valdoria North-West, the garrison in Testland North-East observing', () => {
    // Review of C2: only the observer's province counted, though the row says "a General among the scouting regiments"
    const armyToo = addRegiments(arvelia(), N1, NW2, ['regulars']);
    expect(estimate(armyToo).observer).toEqual({ kind: 'garrison', provinceId: NE1 });
    const atObserver = withGeneral(armyToo, N1, NE1);
    const withArmy = withGeneral(armyToo, N1, NW2);
    SEEDS.slice(0, 40).forEach(seed => expect(estimate({ ...withArmy, seed }), `seed ${seed}`).toEqual(estimate({ ...atObserver, seed })));
    const q = quality(withArmy);
    expect(q.unknown).toBeLessThan(quality(armyToo).unknown - 0.3);
  });

  it('FR-880 a fleet scouting alone has no scouting regiments: a General of ours in the scouted province itself adds nothing', () => {
    // Review of C2: the fleet's observer province is the scouted one, so a General standing there counted
    const fleetOnly = withFleet(clearArmy(arvelia(), N1, NE1), squadron(N1, ARVELIA_P));
    expect(estimate(fleetOnly).observer).toMatchObject({ kind: 'fleet', provinceId: ARVELIA_P });
    const general = withGeneral(fleetOnly, N1, ARVELIA_P);
    SEEDS.slice(0, 40).forEach(seed => expect(estimate({ ...general, seed }), `seed ${seed}`).toEqual(estimate({ ...fleetOnly, seed })));
  });

  it('FR-880 every help adds: consulate, then squadron, then General, each reads better than the one before', () => {
    const consulate = withPair(arvelia(), ARVELIA, { consulates: [N1], embassies: [] });
    const squadronToo = withFleet(consulate, squadron(N1, ARVELIA_P));
    const generalToo = withGeneral(squadronToo, N1, NE1);
    const [a, b, c] = [quality(consulate), quality(squadronToo), quality(generalToo)];
    expect(b.unknown).toBeLessThan(a.unknown - 0.3);
    expect(c.unknown).toBeLessThan(b.unknown - 0.3);
    expect(b.distance).toBeLessThan(a.distance - 0.3);
    expect(c.distance).toBeLessThan(b.distance - 0.3);
  });

  it('FR-880 [?] an embassy, a squadron and a General together make the report exact', () => {
    const all = withGeneral(withFleet(withPair(arvelia(), ARVELIA, { consulates: [N1], embassies: [N1] }), squadron(N1, ARVELIA_P)), N1, NE1);
    const truth = truthOf(all);
    for (const seed of SEEDS.slice(0, 100)) {
      const e = estimate({ ...all, seed });
      expect(Object.fromEntries(e.named.map(f => [f.type, f.count])), `seed ${seed}`).toEqual(truth);
      expect(e.unknown).toBe(0);
    }
  });

  it('FR-880 the start embassy of two Great Powers helps: Valdoria\'s North-West seen from our army in Arvelia, with and without it', () => {
    const big = addRegiments(clearArmy(continent(), N2, NW2), N2, NW2, MANY);
    const seen = addRegiments(big, N1, ARVELIA_P, ['regulars']);
    expect(estimate(seen, NW2).observer).toEqual({ kind: 'army', provinceId: ARVELIA_P });
    const bare = withPair(seen, N2, { consulates: [], embassies: [] });
    const [start, none] = [quality2(seen, NW2), quality2(bare, NW2)];
    expect(start.unknown).toBeLessThan(none.unknown - 0.3);
  });

  it('FR-880 what is not ours or not here adds nothing: the report equals the unhelped one, seed for seed', () => {
    const plain = arvelia();
    const same = (s: GameState) => SEEDS.slice(0, 40).forEach(seed => expect(estimate({ ...s, seed }), `seed ${seed}`).toEqual(estimate({ ...plain, seed })));
    // A consulate and an embassy another country holds in Arvelia, or ours in another country
    same(withPair(plain, ARVELIA, { consulates: [], embassies: [] }));
    same(setPair(plain, N2, ARVELIA, { consulates: [N2], embassies: [N2] }));
    same(setPair(plain, N1, 'minor-2', { consulates: [N1], embassies: [N1] }));
    // A squadron of a rival, one with no ship, one off another province, one at its berth
    same(withFleet(plain, squadron(N2, ARVELIA_P)));
    same(withFleet(plain, squadron(N1, ARVELIA_P, 0)));
    same(withFleet(plain, squadron(N1, SE2)));
    same(withFleet(plain, squadron(N1, undefined)));
    // A General of a rival in our garrison's province, one of ours in another province
    same(withGeneral(plain, N2, NE1));
    same(withGeneral(plain, N1, SW1));
  });
});

/** `quality` for another province: unknown only (the distance of `quality` reads Arvelia). */
function quality2(s: GameState, provinceId: string): { unknown: number } {
  return { unknown: SEEDS.reduce((sum, seed) => sum + estimate({ ...s, seed }, provinceId).unknown, 0) / SEEDS.length };
}

describe('FR-880 the Demo level stays exact, every other level estimates', () => {
  const withLevel = (s: GameState, difficulty: Difficulty): GameState => ({ ...s, difficulty });

  it('FR-880 on Demo every type is named with its true count and nothing is unknown, for every seed', () => {
    const s = withLevel(arvelia(), 'demo');
    const truth = truthOf(s);
    for (const seed of SEEDS.slice(0, 100)) {
      const e = estimate({ ...s, seed });
      expect(e.unknown).toBe(0);
      expect(Object.fromEntries(e.named.map(f => [f.type, f.count])), `seed ${seed}`).toEqual(truth);
      expect(e.named).toEqual(scoutingReport(s, N1, ARVELIA_P)!.forces);
    }
  });

  it('FR-880 a real Demo new game reads Arvelia exactly: 3 Minutemen', () => {
    const demo = newGame({ seed: 5, world: 'continent', difficulty: 'demo' });
    expect(scoutingEstimate(demo, N1, ARVELIA_P)).toMatchObject({ named: [{ type: 'minutemen', count: 3 }], unknown: 0 });
  });

  it.each<Difficulty>(['introductory', 'easy', 'normal', 'hard', 'nighOnImpossible'])('FR-880 on %s the report is an estimate: unknown units and off counts appear', difficulty => {
    const s = withLevel(arvelia(), difficulty);
    const truth = truthOf(s);
    let estimated = 0;
    for (const seed of SEEDS.slice(0, 50)) {
      const e = estimate({ ...s, seed });
      if (e.unknown > 0 || e.named.some(f => f.count !== truth[f.type])) estimated++;
    }
    expect(estimated).toBeGreaterThanOrEqual(45);
  });

  it('FR-880 the level is the only difference: Normal and Demo read the same observer for the same province', () => {
    const s = arvelia();
    expect(estimate(withLevel(s, 'demo')).observer).toEqual(estimate(withLevel(s, 'normal')).observer);
    expect(named(withLevel(s, 'normal'))).not.toEqual(named(withLevel(s, 'demo')));
  });
});
