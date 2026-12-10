// Roadmap C8 (the owner's Q-14 answer of 2026-12-04, "Both follow the original game for now"; the Offer Sheet half is C9,
// FR-1109): the Foreign Minister's auto-subsidy (rules 06 section 5,
// rules 11 section 3.4). FR-914: the smallest subsidy step that puts a Great Power first in a minor's partnerRanking,
// or 100% when none does. FR-915: read on the record this End Turn's trade phase will find, as the viewer knows it.
// Seed 1 continent: the FR-401 tie order puts Valdoria (nation-2) first at Arvelia (minor-1), Testland (nation-1) first
// at Pellis (minor-4). partnerRanking weighs points + subsidy / 2.
// FR-1108: a rival that may not trade with the minor (FR-185: no consulate, at war, a boycott) does not count, as the
// trade phase passes over it (`settlePartnerTrade`); so Valdoria holds a consulate in the minor here unless a test says
// not (no Great Power holds one in a minor at the start).
import { describe, it, expect } from 'vitest';
import * as engine from '@/engine';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { autoSubsidyStep, favouritePartner, favouriteSubsidyStep, partnerRanking, partnerTieOrder, settledTradeBarrier } from '@/engine/market/partners';
import { pairKey } from '@/engine/diplomacy/relations';
import { SUBSIDY_PERCENTS } from '@/definisions/diplomacyRules';
import type { GameState } from '@/types/GameState';
import type { SubsidyPercent } from '@/types/Diplomacy';
import { deepFreeze, N1, N2, setPair, setTreasury } from './fixtures';
import { N3 } from './armyFixtures';

const ARVELIA = 'minor-1';
const PELLIS = 'minor-4';

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const withConsulate = (s: GameState, nationId: string, minorId: string): GameState => {
  const held = s.diplomacy[pairKey(nationId, minorId)].consulates;
  return held.includes(nationId) ? s : setPair(s, nationId, minorId, { consulates: [...held, nationId].sort() });
};
/** Our points and subsidy toward the minor, and Valdoria's; Valdoria holds a consulate there (FR-1108). */
const standing = (minorId: string, ours: number, theirs: number, ourSubsidy?: SubsidyPercent, theirSubsidy?: SubsidyPercent): GameState => {
  let s = setPair(continent(), N1, minorId, { points: ours, subsidies: ourSubsidy ? { [N1]: ourSubsidy } : {} });
  s = setPair(s, N2, minorId, { points: theirs, subsidies: theirSubsidy ? { [N2]: theirSubsidy } : {} });
  return withConsulate(s, N2, minorId);
};
/** The Great Power the trade phase deals with first: the first in the minor's ranking that may trade with it (FR-185). */
const dealsFirst = (s: GameState, minorId: string) => partnerRanking(s, minorId).find(id => settledTradeBarrier(s, id, minorId) === undefined);
const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);

describe('FR-914 the smallest subsidy step that makes us the favoured trading partner', () => {
  it('FR-914 the seed-1 tie orders the tests rely on', () => {
    expect(partnerTieOrder(continent(), ARVELIA)).toEqual([N2, N1]);
    expect(partnerTieOrder(continent(), PELLIS)).toEqual([N1, N2]);
  });

  it('FR-914 a tie lost in the tie order is not enough: at Arvelia 30 + 10% = 35 ties Valdoria\'s 30 + 10%, so 25%', () => {
    expect(favouriteSubsidyStep(standing(ARVELIA, 30, 30, undefined, 10), N1, ARVELIA)).toBe(25);
  });

  it('FR-914 a tie won in the tie order is enough: at Pellis the same figures give 10%', () => {
    expect(favouriteSubsidyStep(standing(PELLIS, 30, 30, undefined, 10), N1, PELLIS)).toBe(10);
  });

  it('FR-914 already favoured without a subsidy: None (0)', () => {
    expect(favouriteSubsidyStep(standing(ARVELIA, 40, 30), N1, ARVELIA)).toBe(0);
    // a 50% subsidy in force is more than needed: the step is still None
    expect(favouriteSubsidyStep(standing(ARVELIA, 40, 30, 50), N1, ARVELIA)).toBe(0);
  });

  it('FR-914 a subsidy larger than needed is lowered: 30 against 33 needs 10% (5% gives 32.5), even with 50% in force', () => {
    expect(favouriteSubsidyStep(standing(ARVELIA, 30, 33, 50), N1, ARVELIA)).toBe(10);
  });

  it('FR-914 none suffices: 100%; a minor with no relation entry: 100%', () => {
    expect(favouriteSubsidyStep(standing(ARVELIA, 0, 89, undefined, 100), N1, ARVELIA)).toBe(100);
    expect(favouriteSubsidyStep(continent(), N1, 'minor-99')).toBe(100);
  });

  it('FR-914 the step returned makes us favoured and the step below it does not, for every gap from -60 to 60 at both minors', () => {
    for (const minorId of [ARVELIA, PELLIS]) {
      for (let gap = -60; gap <= 60; gap += 1) {
        const s = standing(minorId, 20, 20 + gap / 2, undefined, undefined);
        const step = favouriteSubsidyStep(s, N1, minorId);
        const at = (percent: 0 | SubsidyPercent) =>
          favouritePartner(setPair(s, N1, minorId, { subsidies: percent ? { [N1]: percent } : {} }), minorId);
        const index = SUBSIDY_PERCENTS.indexOf(step);
        if (at(100) === N1) expect({ minorId, gap, favoured: at(step) }).toEqual({ minorId, gap, favoured: N1 });
        else expect({ minorId, gap, step }).toEqual({ minorId, gap, step: 100 });
        if (index > 0 && at(step) === N1) expect({ minorId, gap, below: at(SUBSIDY_PERCENTS[index - 1]) }).toEqual({ minorId, gap, below: N2 });
      }
    }
  });

  it('FR-914 never changes its input (frozen state)', () => {
    const s = deepFreeze(standing(ARVELIA, 30, 33, 50));
    expect(() => favouriteSubsidyStep(s, N1, ARVELIA)).not.toThrow();
    expect(s.diplomacy[pairKey(N1, ARVELIA)].subsidies).toEqual({ [N1]: 50 });
  });

  it('FR-914 FR-915 the engine index exports both', () => {
    expect(typeof (engine as Record<string, unknown>).favouriteSubsidyStep).toBe('function');
    expect(typeof (engine as Record<string, unknown>).autoSubsidyStep).toBe('function');
  });
});

describe('FR-915 read as this End Turn\'s trade phase will find it', () => {
  const base = () => setTreasury(withConsulate(standing(ARVELIA, 30, 31), N1, ARVELIA), N1, 50_000);

  it('FR-915 without orders this turn it is FR-914 on the record: 30 against 31 needs 5%', () => {
    expect(favouriteSubsidyStep(base(), N1, ARVELIA)).toBe(5);
    expect(autoSubsidyStep(base(), N1, ARVELIA)).toBe(5);
  });

  it('FR-915 a grant we queued this turn counts (with an embassy): $10,000 (+8 points) makes us favoured without a subsidy', () => {
    const embassy = setPair(base(), N1, ARVELIA, { embassies: [N1] });
    const s = ordered(embassy, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 10000, locked: false });
    expect(favouriteSubsidyStep(s, N1, ARVELIA)).toBe(5);
    expect(autoSubsidyStep(s, N1, ARVELIA)).toBe(0);
  });

  it('FR-915 FR-497 a rival\'s subsidy ordered this turn is not seen', () => {
    let s = setTreasury(withConsulate(base(), N2, ARVELIA), N2, 50_000);
    s = ordered(s, { kind: 'setTradePolicy', nationId: N2, targetId: ARVELIA, subsidyPercent: 100, boycott: false });
    expect(autoSubsidyStep(s, N1, ARVELIA)).toBe(5);
  });
});

describe('FR-1108 a rival that may not trade with the minor does not count', () => {
  /** Testland at 0 points with a consulate in Arvelia, Valdoria at 30 with one: 75% makes us favoured (50% gives 25). */
  const open = () => withConsulate(standing(ARVELIA, 0, 30), N1, ARVELIA);

  it('FR-1108 FR-185 Valdoria with no consulate, at war or boycotted: first in the ranking, but the trade phase deals with us first, so None, not 75%', () => {
    expect(favouriteSubsidyStep(open(), N1, ARVELIA)).toBe(75);
    const barred = [
      ['no-consulate', setPair(open(), N2, ARVELIA, { consulates: [] })],
      ['at-war', setPair(open(), N2, ARVELIA, { war: { aggressors: [N2], since: 1 } })],
      ['boycott', setPair(open(), N2, ARVELIA, { boycotts: [N2] })],
    ] as const;
    for (const [barrier, s] of barred) {
      expect({ barrier, actual: settledTradeBarrier(s, N2, ARVELIA), favourite: favouritePartner(s, ARVELIA), dealsFirst: dealsFirst(s, ARVELIA) })
        .toEqual({ barrier, actual: barrier, favourite: N2, dealsFirst: N1 });
      expect({ barrier, step: favouriteSubsidyStep(s, N1, ARVELIA) }).toEqual({ barrier, step: 0 });
    }
  });

  it('FR-1108 a barred rival is passed over but an open one still counts: Valdoria at 45 barred, Corvenia at 24 open, needs 50%', () => {
    let s = newGame({ seed: 3, world: 'random', greatPowers: 3 });
    const minorId = s.minorNations[0].id;
    s = setPair(s, N1, minorId, { points: 0, consulates: [N1], subsidies: {} });
    s = setPair(s, N2, minorId, { points: 45, consulates: [], subsidies: {} });
    s = setPair(s, N3, minorId, { points: 24, consulates: [N3], subsidies: {} });
    expect(favouriteSubsidyStep(s, N1, minorId)).toBe(50);
    expect(dealsFirst(setPair(s, N1, minorId, { subsidies: { [N1]: 25 } }), minorId)).toBe(N3);
    expect(dealsFirst(setPair(s, N1, minorId, { subsidies: { [N1]: 50 } }), minorId)).toBe(N1);
  });

  it('FR-1108 on every seed and minor of the continent, a rival with no consulate (the start state) at 60 points leaves the step at None, at which the trade phase deals with us first', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const start = newGame({ seed, world: 'continent' });
      for (const minorId of start.minorNations.map(m => m.id)) {
        let s = setPair(start, N1, minorId, { points: 0, subsidies: {} });
        s = withConsulate(setPair(s, N2, minorId, { points: 60, subsidies: {} }), N1, minorId);
        expect(s.diplomacy[pairKey(N2, minorId)].consulates).toEqual([]);
        expect({ seed, minorId, step: favouriteSubsidyStep(s, N1, minorId), first: dealsFirst(s, minorId) }).toEqual({ seed, minorId, step: 0, first: N1 });
      }
    }
  });

  it('FR-1108 FR-915 a consulate Valdoria has not yet got does not count; our own barrier is the policy\'s refusal (FR-162), not the ranking\'s', () => {
    const s = setTreasury(setPair(open(), N2, ARVELIA, { consulates: [] }), N1, 50_000);
    expect(autoSubsidyStep(s, N1, ARVELIA)).toBe(0);
    // Without our consulate we still rank as if we could trade: the step is the one we would need (the button is disabled)
    const ours = setPair(open(), N1, ARVELIA, { consulates: [] });
    expect(favouriteSubsidyStep(ours, N1, ARVELIA)).toBe(75);
  });
});
