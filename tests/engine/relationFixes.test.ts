// J11 (FR-1162 to FR-1164; OC-43, OC-45): a war on a minor moves only the victim's family under rules "j11"; the Empire
// invitation may be placed at any relation and the minor refuses it at End Turn.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { pairKey } from '@/engine/diplomacy/relations';
import { minorFamily } from '@/engine/diplomacy/queries';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameEvent } from '@/engine/turn/context';
import { eventText } from '@/components/gameText';
import { countryName } from '@/engine';
import type { GameState } from '@/types/GameState';
import { N1, N2, setPair } from './fixtures';

const ARVELIA = 'minor-1';
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
/** The Large Random map with 4 Great Powers and 8 minors: Testland borders minor-2. */
const large = (): GameState => newGame({ seed: 3, world: 'random', randomMapSize: 'large', greatPowers: 4, minorNations: 8 });
const points = (s: GameState, a: string, b: string): number => s.diplomacy[pairKey(a, b)].points;
const propose = (overture: 'war' | 'empire', targetId: string): Order => ({ kind: 'proposeOverture', nationId: N1, overture, targetId });
function order(s: GameState, o: Order): GameState {
  const { state, result } = tryApplyOrder(s, o);
  expect(result).toEqual({ ok: true });
  return state;
}

describe('FR-1163 a war on a minor moves only its family (rules "j11")', () => {
  it('FR-1163 on the Large map: only the 3 nearest minors lose 5 with the aggressor; under "j9" all 7 others do', () => {
    const s = order(large(), propose('war', 'minor-2'));
    const others = s.minorNations.map(m => m.id).filter(id => id !== 'minor-2');
    const near = minorFamily(s, 'minor-2');
    expect(near).toEqual(['minor-5', 'minor-1', 'minor-7']);
    const now = resolveTurn(s, {}, s.seed).state;
    for (const id of others) expect(points(now, N1, id), id).toBe(points(s, N1, id) - (near.includes(id) ? 5 : 0));
    const old = resolveTurn(s, {}, s.seed, { rulesRevision: 'j9' }).state;
    for (const id of others) expect(points(old, N1, id), id).toBe(points(s, N1, id) - 5);
  });

  // Pinned by hand from the capitals' straight-line distances (not by the production comparator): from minor-2 the others lie at
  // 10.05 (minor-5), 20.59 (minor-1), 22 (minor-7), 29.7 (minor-6), 32, 39, 41.2.
  it('FR-1163 the family is the 3 nearest capitals, nearest first: Large seed 3 pins every minor, the continent likewise', () => {
    const l = large();
    expect(l.minorNations.map(m => minorFamily(l, m.id))).toEqual([
      ['minor-6', 'minor-7', 'minor-5'], ['minor-5', 'minor-1', 'minor-7'], ['minor-4', 'minor-6', 'minor-8'], ['minor-8', 'minor-3', 'minor-6'],
      ['minor-2', 'minor-1', 'minor-7'], ['minor-1', 'minor-8', 'minor-7'], ['minor-8', 'minor-1', 'minor-6'], ['minor-4', 'minor-7', 'minor-6'],
    ]);
    const c = continent();
    expect(minorFamily(c, ARVELIA)).toEqual(['minor-3', 'minor-2', 'minor-4']);
    expect(minorFamily(c, 'minor-2')).toEqual(['minor-4', 'minor-1', 'minor-3']);
  });

  it('FR-1163 equal distances go to the lower id, whatever the list\'s order: minor-8 beside minor-6 at 10 from minor-1 puts minor-6 first', () => {
    const l = large();
    const tied = { ...l, minorNations: l.minorNations.map(m => (m.id === 'minor-8' ? { ...m, capitalTileId: l.minorNations.find(n => n.id === 'minor-6')!.capitalTileId } : m)).reverse() };
    expect(minorFamily(tied, 'minor-1')).toEqual(['minor-6', 'minor-8', 'minor-7']);
  });

  it('FR-1163 a world of 4 minors keeps its old result: the 3 others are the family', () => {
    const s = order(continent(), propose('war', ARVELIA));
    const { state } = resolveTurn(s, {}, s.seed);
    expect(['minor-2', 'minor-3', 'minor-4'].map(m => points(state, N1, m))).toEqual([25, 25, 25]);
  });
});

describe('FR-1164 the Empire invitation at any relation', () => {
  const embassyAt = (s: GameState, p: number) => setPair(s, N1, ARVELIA, { consulates: [N1], embassies: [N1], points: p });

  it('FR-1164 the order is placed below dark green; it still needs our embassy, a minor and peace', () => {
    const s = continent();
    expect(validateOrder(embassyAt(s, 20), propose('empire', ARVELIA))).toEqual({ ok: true });
    expect(validateOrder(setPair(s, N1, ARVELIA, { points: 20 }), propose('empire', ARVELIA))).toEqual({ ok: false, reason: 'needs-embassy' });
    expect(validateOrder(s, { kind: 'proposeOverture', nationId: N1, overture: 'empire', targetId: N2 })).toEqual({ ok: false, reason: 'invalid-target' });
  });

  it('FR-1164 at End Turn a minor below dark green remains independent, and the news says so', () => {
    const s = order(embassyAt(continent(), 25), propose('empire', ARVELIA));
    const { state, events } = resolveTurn(s, {}, s.seed);
    expect(state.minorNations.find(m => m.id === ARVELIA)!.colonyOf).toBeUndefined();
    const failed = events.find((e): e is Extract<GameEvent, { type: 'overture-failed' }> => e.type === 'overture-failed')!;
    expect(failed).toMatchObject({ nationId: N1, overture: 'empire', targetId: ARVELIA, reason: 'relations-too-low' });
    expect(eventText(failed, id => countryName(state, id) ?? id)).toBe('Arvelia remains independent: our relations are not yet dark green.');
  });
});
