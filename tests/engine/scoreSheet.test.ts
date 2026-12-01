// FR-723: the original-style score sheet (rules 01 §5: nine categories, subtotal, difficulty multiplier, total), with
// inferred weights (definisions/scoreSheet.ts). It is a pure query and decides nothing: the ranking stays FR-067's.
import { describe, expect, it } from 'vitest';
import { scoreSheet, SCORE_SHEET_CATEGORIES, scoreTable } from '@/engine';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { ShipType } from '@/types/Navy';
import type { GameState } from '@/types/GameState';
import { continent } from './armyFixtures';
import { N1, N2 } from './fixtures';

const frigate = (id: string) => ({ id, type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 });

describe('FR-723 the score sheet', () => {
  it('a new continent game: each category from its measure, in the original\'s order, summed, times Normal x1', () => {
    const sheet = scoreSheet(continent(), N1);
    expect(SCORE_SHEET_CATEGORIES.map(c => c.label)).toEqual([
      'Labor', 'Transport', 'Industry', 'Provinces Controlled or Colonized', 'Year',
      'Military', 'Navy', 'Diplomatic Relations', 'Merchant Marine',
    ]);
    // 12 labour, 15 freight cars and no active hub, capacity 9, 4 provinces, strength 36, no warship,
    // relation levels 12 with the minors, 4 holds
    expect(sheet).toEqual({
      nationId: N1,
      points: { labour: 120, transport: 150, industry: 90, provinces: 200, year: 0, military: 360, navy: 0, diplomacy: 120, merchantMarine: 40 },
      subtotal: 1080, multiplier: 1, total: 1080,
    });
  });

  it('warships count their Armaments, active depots and ports count in Transport, a war or a colony gives no relation points', () => {
    let s = continent();
    const nation = s.nations.find(n => n.id === N1)!;
    s = { ...s, fleets: [...s.fleets, newHomeSquadron(nation, [frigate('f1'), frigate('f2')])] };
    const net = s.transportNetwork.railroadNetworks![N1];
    s = { ...s, transportNetwork: { ...s.transportNetwork, railroadNetworks: { ...s.transportNetwork.railroadNetworks,
      [N1]: { ...net, depots: [{ x: 1, y: 1, isActive: true }, { x: 2, y: 1, isActive: false }], ports: [{ x: 3, y: 1, isActive: true }] } } } };
    const [minor] = s.minorNations;
    const base = scoreSheet(continent(), N1).points.diplomacy;
    const level = (st: GameState) => scoreSheet(st, N1).points.diplomacy;
    const colonised = { ...s, minorNations: s.minorNations.map(m => (m.id === minor.id ? { ...m, colonyOf: N2 } : m)) };

    const sheet = scoreSheet(s, N1);
    expect(sheet.points.navy).toBe(2 * WARSHIPS.frigate.armaments * 10);
    expect(sheet.points.transport).toBe(150 + 2 * 10);
    expect(level(colonised)).toBeLessThan(base);
  });

  it('Year: an early win earns 50 a year left before the turn limit; the loser and a turn-limit end earn none', () => {
    const s = continent();
    const won: GameState = { ...s, gameOver: { turn: 20, year: 1819, scores: scoreTable(s), reason: 'council', winnerId: N1 } };
    expect(scoreSheet(won, N1).points.year).toBe(5 * 50); // 40-turn limit: 20 turns, 5 years left
    expect(scoreSheet(won, N2).points.year).toBe(0);
    const limit: GameState = { ...s, gameOver: { turn: 40, year: 1824, scores: scoreTable(s) } };
    expect(scoreSheet(limit, N1).points.year).toBe(0);
  });

  it('the difficulty multiplier: Hard x1.5, Introductory x0.5, Demo as Normal', () => {
    const s = continent();
    expect(scoreSheet({ ...s, difficulty: 'hard' }, N1)).toMatchObject({ multiplier: 1.5, total: 1620 });
    expect(scoreSheet({ ...s, difficulty: 'introductory' }, N1)).toMatchObject({ multiplier: 0.5, total: 540 });
    expect(scoreSheet({ ...s, difficulty: 'demo' }, N1).multiplier).toBe(1);
  });

  it('does not change the state', () => {
    const s = continent();
    const copy = structuredClone(s);
    scoreSheet(s, N1);
    expect(s).toEqual(copy);
  });
});
