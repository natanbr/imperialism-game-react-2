// J11 (FR-1165 to FR-1167; OC-28, OC-29, OC-31): Promised grants count the standing grants, the peace offer warns of our
// alliances, other countries show an Industry word.
import { describe, expect, it } from 'vitest';
import { diplomacyRows, offerEffectText, promisedGrants } from '@/components/diplomacy/diplomacyView';
import { subjectBand } from '@/components/diplomacy/subjectView';
import { tryApplyOrder, type Order } from '@/engine';
import { newGame } from '@/engine/newGame';
import type { GameState } from '@/types/GameState';
import { N1, N2, setPair } from '../engine/fixtures';

const N3 = 'nation-3';
const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const embassies = (s: GameState) => [ARVELIA, SUNDMARK].reduce((t, m) => setPair(t, N1, m, { consulates: [N1], embassies: [N1] }), s);
function order(s: GameState, o: Order): GameState {
  const { state, result } = tryApplyOrder(s, o);
  expect(result).toEqual({ ok: true });
  return state;
}
const give = (targetId: string, amount: 1000 | 3000 | 5000 | 10000, locked: boolean): Order => ({ kind: 'giveGrant', nationId: N1, targetId, amount, locked });

describe('FR-1165 Promised grants include the standing grants', () => {
  it('FR-1165 a standing $1,000 each turn counts; this turn\'s one-off grant adds to it', () => {
    let s = setPair(embassies(continent()), N1, ARVELIA, { lockedGrants: { [N1]: 1000 } });
    expect(promisedGrants(s, N1)).toBe(1000);
    s = order(s, give(SUNDMARK, 3000, false));
    expect(promisedGrants(s, N1)).toBe(4000);
    // Another Great Power's standing grant is not ours
    expect(promisedGrants(setPair(s, N2, ARVELIA, { lockedGrants: { [N2]: 5000 } }), N1)).toBe(4000);
  });

  it('FR-1165 a new each-turn grant to the same country replaces the standing one; a stop removes it', () => {
    const s = setPair(embassies(continent()), N1, ARVELIA, { lockedGrants: { [N1]: 1000 } });
    expect(promisedGrants(order(s, give(ARVELIA, 5000, true)), N1)).toBe(5000);
    expect(promisedGrants(order(s, give(ARVELIA, 5000, false)), N1)).toBe(6000);
    expect(promisedGrants(order(s, { kind: 'withdrawOverture', nationId: N1, overture: 'grant', targetId: ARVELIA }), N1)).toBe(0);
  });
});

describe('FR-1166 the peace offer warns of our alliances', () => {
  /** A third Great Power at war with Valdoria. */
  const threePowers = (): GameState => {
    const s = continent();
    const carthia = { ...s.nations.find(n => n.id === N2)!, id: N3, name: 'Carthia', colorSlot: 3 };
    const diplomacy = { ...s.diplomacy, [`${N1}|${N3}`]: { ...s.diplomacy[`${N1}|${N2}`] }, [`${N2}|${N3}`]: { ...s.diplomacy[`${N1}|${N2}`] } };
    return { ...s, nations: [...s.nations, carthia], diplomacy };
  };
  const war = { aggressors: [N2], since: 1 };
  const offer = { id: 'proposal-3-1', kind: 'peace' as const, fromId: N2, toId: N1, turn: 3 };

  it('FR-1166 Valdoria offers peace while our ally Carthia fights it: the warning names Carthia', () => {
    let s = setPair(threePowers(), N1, N2, { war, consulates: [], embassies: [] });
    s = setPair(setPair(s, N1, N3, { alliance: true }), N2, N3, { war, consulates: [], embassies: [] });
    expect(offerEffectText(s, offer)).toMatch(/Warning: accepting will break our alliances with their enemies \(Carthia\)\.$/);
  });

  it('FR-1166 no ally at war with them: no warning', () => {
    const s = setPair(setPair(threePowers(), N1, N2, { war, consulates: [], embassies: [] }), N1, N3, { alliance: true });
    expect(offerEffectText(s, offer)).not.toMatch(/Warning/);
  });
});

describe('FR-1167 an Industry word for other countries', () => {
  const bigger = (s: GameState): GameState => ({
    ...s,
    nations: s.nations.map(n => (n.id === N2 ? { ...n, industry: { ...n.industry, buildings: Object.fromEntries(Object.entries(n.industry.buildings).map(([k, b]) => [k, b && { ...b, capacity: b.capacity * 3 }])) } } : n)),
  });

  it('FR-1167 Valdoria\'s own Information band shows its Industry word against ours', () => {
    const s = continent();
    const facts = (t: GameState) => subjectBand(t, N1, N2, 'info').facts;
    expect(facts(s)).toContainEqual({ term: 'Industry', value: 'Good' });
    expect(facts(bigger(s))).toContainEqual({ term: 'Industry', value: 'Awesome' });
    // A minor nation has no industry: no word
    expect(subjectBand(s, N1, ARVELIA, 'info').facts.map(f => f.term)).not.toContain('Industry');
  });

  it('FR-1167 our view of Valdoria: the Industry fact leads with the word', () => {
    const row = diplomacyRows(continent(), N1).find(r => r.id === N2)!;
    expect(row.strength.find(f => f.term === 'Industry')?.value).toMatch(/^Good, capacity \d+$/);
  });
});
