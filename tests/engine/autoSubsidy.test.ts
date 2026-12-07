// Roadmap C8 (owner decision Q-14, "Auto-subsidy only"): the Foreign Minister's auto-subsidy (rules 06 section 5,
// rules 11 section 3.4). FR-914: the smallest subsidy step that puts a Great Power first in a minor's partnerRanking,
// or 100% when none does. FR-915: read on the record this End Turn's trade phase will find, as the viewer knows it.
// Seed 1 continent: the FR-401 tie order puts Valdoria (nation-2) first at Arvelia (minor-1), Testland (nation-1) first
// at Pellis (minor-4). partnerRanking weighs points + subsidy / 2.
import { describe, it, expect } from 'vitest';
import * as engine from '@/engine';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { autoSubsidyStep, favouritePartner, favouriteSubsidyStep, partnerTieOrder } from '@/engine/market/partners';
import { pairKey } from '@/engine/diplomacy/relations';
import { SUBSIDY_PERCENTS } from '@/definisions/diplomacyRules';
import type { GameState } from '@/types/GameState';
import type { SubsidyPercent } from '@/types/Diplomacy';
import { deepFreeze, N1, N2, setPair, setTreasury } from './fixtures';

const ARVELIA = 'minor-1';
const PELLIS = 'minor-4';

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const withConsulate = (s: GameState, nationId: string, minorId: string): GameState =>
  setPair(s, nationId, minorId, { consulates: [...s.diplomacy[pairKey(nationId, minorId)].consulates, nationId].sort() });
/** Our points and subsidy toward the minor, and Valdoria's. */
const standing = (minorId: string, ours: number, theirs: number, ourSubsidy?: SubsidyPercent, theirSubsidy?: SubsidyPercent): GameState => {
  let s = setPair(continent(), N1, minorId, { points: ours, subsidies: ourSubsidy ? { [N1]: ourSubsidy } : {} });
  s = setPair(s, N2, minorId, { points: theirs, subsidies: theirSubsidy ? { [N2]: theirSubsidy } : {} });
  return s;
};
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
