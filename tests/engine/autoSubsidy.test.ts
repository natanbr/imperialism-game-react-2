// FR-883: the Foreign Minister's auto-subsidy (owner 2026-12-04, roadmap Q-14; rules 06 section 5). `autoSubsidy` answers
// the smallest subsidy step that makes the nation a minor's favourite partner by the remake's own ranking (FR-187: relation
// points plus half the subsidy percent, ties in FR-401's order), or 100 when no step does. Pure: it changes no state.
// Testland is nation-1, Valdoria nation-2, Arvelia minor-1. The steps are the engine's SUBSIDY_PERCENTS (5, 10, 25, 50,
// 75, 100: the six Imp1 steps, rules 06 section 7.3; FR-883's row lists five and leaves 75 out), so a rival at 30 points
// needs 75%. A rival counts only when it may trade with the minor (FR-185: a consulate, no war, no boycott), as the trade
// phase skips a barred Great Power (`settlePartnerTrade`), so every rival here holds a consulate unless a test says not.
import { describe, expect, it } from 'vitest';
import * as engine from '@/engine';
import { newGame } from '@/engine/newGame';
import { SUBSIDY_PERCENTS } from '@/definisions/diplomacyRules';
import { autoSubsidy, favouritePartner, partnerRanking, settledTradeBarrier } from '@/engine/market/partners';
import type { SubsidyPercent } from '@/types/Diplomacy';
import type { GameState } from '@/types/GameState';
import { deepFreeze, N1, N2, setPair } from './fixtures';

const N3 = 'nation-3';
const ARVELIA = 'minor-1';
const STEPS = SUBSIDY_PERCENTS.filter((p): p is SubsidyPercent => p > 0);

const continent = (seed = 1) => newGame({ seed, world: 'continent' });

interface Setup {
  /** Our relation points with the minor. */
  ours: number;
  /** The rival's relation points with the minor. */
  rival: number;
  /** The subsidy the rival already sets toward the minor. */
  rivalSubsidy?: SubsidyPercent;
  /** The subsidy we already set toward the minor (the answer replaces it). */
  ourSubsidy?: SubsidyPercent;
}

/** Testland and the rival each have a consulate in the minor; both Great Powers' points and subsidies as given. */
function arrange(state: GameState, { ours, rival, rivalSubsidy, ourSubsidy }: Setup, minorId = ARVELIA): GameState {
  const withOurs = setPair(state, N1, minorId, { points: ours, consulates: [N1], subsidies: ourSubsidy ? { [N1]: ourSubsidy } : {} });
  return setPair(withOurs, N2, minorId, { points: rival, consulates: [N2], subsidies: rivalSubsidy ? { [N2]: rivalSubsidy } : {} });
}

/** The Great Power the trade phase deals with first: the first in the minor's ranking that may trade with it (FR-185). */
const dealsFirst = (state: GameState, minorId = ARVELIA) =>
  partnerRanking(state, minorId).find(id => settledTradeBarrier(state, id, minorId) === undefined);

/** The state with our subsidy toward the minor set to `percent`, as the trade phase would then rank it. */
const withOurSubsidy = (state: GameState, percent: SubsidyPercent, minorId = ARVELIA): GameState =>
  setPair(state, N1, minorId, { subsidies: { [N1]: percent } });

describe('FR-883 the smallest subsidy that makes us the favourite', () => {
  it('FR-883 already the favourite without help: the lowest step, 5%, is the answer', () => {
    const state = arrange(continent(), { ours: 20, rival: 10 });
    expect(favouritePartner(state, ARVELIA)).toBe(N1);
    expect(autoSubsidy(state, N1, ARVELIA)).toEqual({ percent: 5, favourite: true });
  });

  it('FR-883 behind by 12 points: 10% (5 points) is not enough, 25% (12.5) is', () => {
    const state = arrange(continent(), { ours: 0, rival: 12 });
    expect(favouritePartner(state, ARVELIA)).toBe(N2);
    expect(autoSubsidy(state, N1, ARVELIA)).toEqual({ percent: 25, favourite: true });
    expect(favouritePartner(withOurSubsidy(state, 10), ARVELIA)).toBe(N2);
    expect(favouritePartner(withOurSubsidy(state, 25), ARVELIA)).toBe(N1);
  });

  it('FR-883 the larger steps: 50% for a rival at 20, 75% for 30, 100% for 45 (it still makes us the favourite)', () => {
    for (const [rival, percent] of [[20, 50], [30, 75], [45, 100]] as const) {
      const state = arrange(continent(), { ours: 0, rival });
      expect({ rival, ...autoSubsidy(state, N1, ARVELIA) }).toEqual({ rival, percent, favourite: true });
      expect(favouritePartner(withOurSubsidy(state, percent), ARVELIA)).toBe(N1);
    }
  });

  it('FR-883 impossible: a rival 80 points ahead, or 51 (100% is 50 points), gives 100% and says it does not make us the favourite', () => {
    for (const rival of [51, 80]) {
      const state = arrange(continent(), { ours: 0, rival });
      expect({ rival, ...autoSubsidy(state, N1, ARVELIA) }).toEqual({ rival, percent: 100, favourite: false });
      expect(favouritePartner(withOurSubsidy(state, 100), ARVELIA)).toBe(N2);
    }
  });

  it('FR-883 the rival\'s own subsidy counts toward its rank (10 points plus half of 50% is 35, so 75%, not 25%)', () => {
    const state = arrange(continent(), { ours: 0, rival: 10, rivalSubsidy: 50 });
    expect(autoSubsidy(state, N1, ARVELIA)).toEqual({ percent: 75, favourite: true });
  });

  it('FR-883 the subsidy we already set is replaced, not added: a 100% subsidy standing, favourite at 5% alone, still answers 5%', () => {
    const state = arrange(continent(), { ours: 20, rival: 10, ourSubsidy: 100 });
    expect(autoSubsidy(state, N1, ARVELIA)).toEqual({ percent: 5, favourite: true });
  });

  it('FR-883 FR-401 a tie goes to the minor\'s tie order: seed 1 Arvelia favours Valdoria on a tie (needs 10%), seed 4 Testland (5%)', () => {
    // ours 10 points, rival 10 points plus half of its 5%: 12.5 against 12.5 at our 5%
    expect(autoSubsidy(arrange(continent(1), { ours: 10, rival: 10, rivalSubsidy: 5 }), N1, ARVELIA)).toEqual({ percent: 10, favourite: true });
    expect(autoSubsidy(arrange(continent(4), { ours: 10, rival: 10, rivalSubsidy: 5 }), N1, ARVELIA)).toEqual({ percent: 5, favourite: true });
  });

  it('FR-883 it agrees with favouritePartner on every seed and minor: the answer makes us the favourite, the step below does not', () => {
    const cases: Setup[] = [
      { ours: 0, rival: 0 }, { ours: 0, rival: 3 }, { ours: 7, rival: 13, rivalSubsidy: 10 }, { ours: 0, rival: 24 },
      { ours: 15, rival: 45, rivalSubsidy: 25 }, { ours: 0, rival: 60 }, { ours: 30, rival: 5, ourSubsidy: 50 }, { ours: 40, rival: 41 },
    ];
    let favourites = 0;
    let hopeless = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const minorId of continent(seed).minorNations.map(m => m.id)) {
        for (const setup of cases) {
          const state = arrange(continent(seed), setup, minorId);
          const answer = autoSubsidy(state, N1, minorId);
          const label = { seed, minorId, setup, answer };
          expect({ ...label, ranked: favouritePartner(withOurSubsidy(state, answer.percent, minorId), minorId) === N1 })
            .toEqual({ ...label, ranked: answer.favourite });
          if (answer.favourite) {
            favourites += 1;
            const below = STEPS[STEPS.indexOf(answer.percent) - 1];
            if (below !== undefined) expect({ ...label, belowRanksFirst: favouritePartner(withOurSubsidy(state, below, minorId), minorId) === N1 }).toEqual({ ...label, belowRanksFirst: false });
          } else {
            hopeless += 1;
            expect(answer.percent).toBe(100);
          }
        }
      }
    }
    // the cases cover both outcomes
    expect(favourites).toBeGreaterThan(0);
    expect(hopeless).toBeGreaterThan(0);
  });

  it('FR-883 with three Great Powers it must beat each rival: Valdoria at 10 and Corvenia at 24 need 50%, not 25%', () => {
    let state = newGame({ seed: 2813929771, world: 'random', greatPowers: 3 });
    const minorId = state.minorNations[0].id;
    state = setPair(state, N1, minorId, { points: 0, consulates: [N1], subsidies: {} });
    state = setPair(state, N2, minorId, { points: 10, consulates: [N2], subsidies: {} });
    state = setPair(state, N3, minorId, { points: 24, consulates: [N3], subsidies: {} });
    expect(autoSubsidy(state, N1, minorId)).toEqual({ percent: 50, favourite: true });
    expect(favouritePartner(withOurSubsidy(state, 50, minorId), minorId)).toBe(N1);
  });

  it('FR-883 FR-185 a rival that may not trade with the minor does not count: Valdoria at 45 points with no consulate, at war or boycotted leaves us first at 5%, not 100%', () => {
    // Review of C8: the ranking alone put Valdoria first, so the answer was 100%, a sale at $0 and a purchase at double
    // the price, though the trade phase already deals with Testland first at no subsidy
    const open = arrange(continent(), { ours: 0, rival: 45 });
    const barred = [
      ['no-consulate', setPair(open, N2, ARVELIA, { consulates: [] })],
      ['at-war', setPair(open, N2, ARVELIA, { war: { aggressors: [N2], since: 1 } })],
      ['boycott', setPair(open, N2, ARVELIA, { boycotts: [N2] })],
    ] as const;
    for (const [barrier, state] of barred) {
      expect({ barrier, actual: settledTradeBarrier(state, N2, ARVELIA), favourite: favouritePartner(state, ARVELIA), dealsFirst: dealsFirst(state) })
        .toEqual({ barrier, actual: barrier, favourite: N2, dealsFirst: N1 });
      expect({ barrier, ...autoSubsidy(state, N1, ARVELIA) }).toEqual({ barrier, percent: 5, favourite: true });
    }
  });

  it('FR-883 FR-185 a barred rival is passed over but an open one still counts: Valdoria at 45 with no consulate, Corvenia at 24 with one, needs 50%', () => {
    let state = newGame({ seed: 2813929771, world: 'random', greatPowers: 3 });
    const minorId = state.minorNations[0].id;
    state = setPair(state, N1, minorId, { points: 0, consulates: [N1], subsidies: {} });
    state = setPair(state, N2, minorId, { points: 45, consulates: [], subsidies: {} });
    state = setPair(state, N3, minorId, { points: 24, consulates: [N3], subsidies: {} });
    expect(autoSubsidy(state, N1, minorId)).toEqual({ percent: 50, favourite: true });
    expect(dealsFirst(withOurSubsidy(state, 25, minorId), minorId)).toBe(N3);
    expect(dealsFirst(withOurSubsidy(state, 50, minorId), minorId)).toBe(N1);
  });

  it('FR-883 FR-185 on every seed and minor a rival with no consulate (the start state) leaves the answer at 5%, at which the trade phase deals with us first', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const minorId of continent(seed).minorNations.map(m => m.id)) {
        const state = setPair(arrange(continent(seed), { ours: 0, rival: 60 }, minorId), N2, minorId, { consulates: [] });
        expect({ seed, minorId, ...autoSubsidy(state, N1, minorId) }).toEqual({ seed, minorId, percent: 5, favourite: true });
        expect({ seed, minorId, first: dealsFirst(withOurSubsidy(state, 5, minorId), minorId) }).toEqual({ seed, minorId, first: N1 });
      }
    }
  });

  it('FR-883 it is a pure read: a frozen state is not changed and the same question gets the same answer', () => {
    const state = deepFreeze(arrange(continent(), { ours: 0, rival: 12 }));
    const before = JSON.stringify(state);
    expect(autoSubsidy(state, N1, ARVELIA)).toEqual(autoSubsidy(state, N1, ARVELIA));
    expect(JSON.stringify(state)).toBe(before);
  });

  it('FR-883 the engine index exports autoSubsidy for the Trade policies screen', () => {
    expect(typeof (engine as Record<string, unknown>).autoSubsidy).toBe('function');
  });
});
