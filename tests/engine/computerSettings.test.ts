// D1 (roadmap "Difficulty levels that change the computer", FR-918 to FR-925): one table of computer settings per
// difficulty level (engine/ai/computerSettings.ts), read by every computer system from the game's own level
// (`GameState.difficulty`). Normal is the computer as it was, so no protected result moves; Easy and Hard are untuned
// first cuts (docs/ai-tuning/BACKLOG.md T-020). The measured games per level are in tests/engine/sim/difficultyLevels.test.ts.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { COMPUTER_SETTINGS, computerSettings, type ComputerSettings } from '@/engine/ai/computerSettings';
import { computerOrders } from '@/engine/ai/players';
import { campaignTarget } from '@/engine/ai/scriptedWar';
import { cashReserve } from '@/engine/ai/economy';
import { scriptedDiplomacyOrders } from '@/engine/ai/diplomacy';
import { coastalDefenceOrder } from '@/engine/ai/navalDefence';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { acceptsAlliance, acceptsPeace } from '@/engine/diplomacy/scriptedAnswers';
import { battleEstimate } from '@/engine/army/combat';
import { fallCapital, takeProvince } from '@/engine/army/conquest';
import { homeApproach } from '@/engine/navy/fleets';
import { SCRIPTED_WAR } from '@/definisions/combatRules';
import { SCRIPTED_GARRISON } from '@/definisions/regiments';
import { SCRIPTED_DIPLOMACY, SCRIPTED_INFLUENCE } from '@/definisions/diplomacyRules';
import { ShipType, type Fleet } from '@/types/Navy';
import type { Difficulty, GameState } from '@/types/GameState';
import type { Order } from '@/engine/orders/Order';
import { N1, N2, setPair, setWarehouse } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent } from './armyFixtures';
import { runGame } from './sim/harness';

const LEVELS: readonly Difficulty[] = ['introductory', 'easy', 'normal', 'hard', 'nighOnImpossible', 'demo'];
const at = (s: GameState, difficulty: Difficulty): GameState => ({ ...s, difficulty });
const noop = (): void => undefined;

describe('FR-918 one table of computer settings, a row for every level', () => {
  it('FR-918 Normal is the computer before D1, number for number', () => {
    expect(COMPUTER_SETTINGS.normal).toEqual({
      war: { fromTurn: 10, strengthFactor: 2, attackRatio: 1.5, greatPowerFromTurn: 20, greatPowerPeaceTurns: 10, minorWarUpkeepTurns: 4 },
      garrison: { treasuryFloor: 2500, armaments: 2, upkeepTurns: 2, disruptedTradeUpkeepTurns: 6, endgameTurns: 8, capitalArms: 4 },
      navy: { defensiveFrigates: 1 },
      diplomacy: { allianceLevel: 6, peaceAfterTurns: 6, quietTurns: 3, offerAgainTurns: 6 },
      influence: { grant: 1000, grantTurns: 4, fromPoints: 40, toPoints: 49, embassyFromPoints: 25 },
      trade: { rivalPairBid: 2, rivalStandingBid: 1, rivalStandingFromTurn: 7 },
      build: { minDepotGain: 2 },
      workforce: { migrantIdleCapacity: 4 },
    } satisfies ComputerSettings);
    // The rule constants the screens and older tests quote are Normal's row
    const { threatRegiments, campaignRegiments, ...warNumbers } = SCRIPTED_WAR;
    expect([threatRegiments.length, campaignRegiments.length]).toEqual([7, 7]);
    expect(COMPUTER_SETTINGS.normal.war).toEqual(warNumbers);
    expect(COMPUTER_SETTINGS.normal.garrison).toBe(SCRIPTED_GARRISON);
    expect(COMPUTER_SETTINGS.normal.diplomacy).toBe(SCRIPTED_DIPLOMACY);
    expect(COMPUTER_SETTINGS.normal.influence).toBe(SCRIPTED_INFLUENCE);
  });

  it('FR-918 every level has every knob of Normal', () => {
    const shape = (row: ComputerSettings) => Object.entries(row).map(([group, knobs]) => `${group}: ${Object.keys(knobs).sort().join(',')}`).sort();
    expect(Object.keys(COMPUTER_SETTINGS).sort()).toEqual([...LEVELS].sort());
    for (const level of LEVELS) expect(shape(COMPUTER_SETTINGS[level]), level).toEqual(shape(COMPUTER_SETTINGS.normal));
  });

  it('FR-921 FR-922 Easy and Hard differ from Normal only in these knobs (the untuned first cut, T-020)', () => {
    const changes = (level: Difficulty) => {
      const out: Record<string, unknown> = {};
      for (const [group, knobs] of Object.entries(COMPUTER_SETTINGS[level]) as [keyof ComputerSettings, Record<string, unknown>][]) {
        for (const [knob, value] of Object.entries(knobs)) {
          if ((COMPUTER_SETTINGS.normal[group] as Record<string, unknown>)[knob] !== value) out[`${group}.${knob}`] = value;
        }
      }
      return out;
    };
    expect(changes('easy')).toEqual({
      'war.fromTurn': 12, 'war.attackRatio': 1.75, 'war.greatPowerFromTurn': 25, 'war.greatPowerPeaceTurns': 12,
      'garrison.treasuryFloor': 2750,
      'diplomacy.allianceLevel': 5, 'diplomacy.peaceAfterTurns': 4, 'diplomacy.offerAgainTurns': 4,
    });
    expect(changes('hard')).toEqual({
      'war.greatPowerFromTurn': 16, 'war.greatPowerPeaceTurns': 8,
      'navy.defensiveFrigates': 2,
      'diplomacy.allianceLevel': 7, 'diplomacy.peaceAfterTurns': 8, 'diplomacy.offerAgainTurns': 8,
    });
  });

  it('FR-922 no level declares war below twice the defence, so the border warning (FR-495, more than twice) comes first', () => {
    for (const level of LEVELS) expect(COMPUTER_SETTINGS[level].war.strengthFactor, level).toBeGreaterThanOrEqual(2);
  });

  it('FR-923 the dormant levels play their neighbours\' rows: Introductory Easy\'s, Nigh on Impossible Hard\'s, Demo Normal\'s', () => {
    expect(COMPUTER_SETTINGS.introductory).toBe(COMPUTER_SETTINGS.easy);
    expect(COMPUTER_SETTINGS.nighOnImpossible).toBe(COMPUTER_SETTINGS.hard);
    expect(COMPUTER_SETTINGS.demo).toBe(COMPUTER_SETTINGS.normal);
  });
});

describe('FR-919 the level is the saved game\'s own', () => {
  it('FR-919 computerSettings reads GameState.difficulty; a save without it, or with an unknown word, plays Normal', () => {
    for (const level of LEVELS) expect(computerSettings({ difficulty: level })).toBe(COMPUTER_SETTINGS[level]);
    expect(computerSettings({} as GameState)).toBe(COMPUTER_SETTINGS.normal);
    expect(computerSettings({ difficulty: 'toString' as Difficulty })).toBe(COMPUTER_SETTINGS.normal);
  });

  it('FR-919 FR-497 a played game\'s computer orders are the same on Normal, on Demo and with no level saved (old saves)', () => {
    const played = runGame({ seed: 1, human: 'idle', turns: 12, checkInvariants: false }).final;
    const orders = computerOrders(played);
    expect(Object.values(orders).flat().length).toBeGreaterThan(0);
    expect(computerOrders(at(played, 'demo'))).toEqual(orders);
    const { difficulty: _dropped, ...unmarked } = played;
    expect(_dropped).toBe('normal');
    expect(computerOrders(unmarked as GameState)).toEqual(orders);
  });

  it('FR-924 Easy and Hard start exactly as Normal (only the level is saved); Demo keeps its kit of at least 100 of everything', () => {
    const normal = newGame({ seed: 1, world: 'continent' });
    for (const level of ['easy', 'hard'] as const) expect(newGame({ seed: 1, world: 'continent', difficulty: level })).toEqual(at(normal, level));
    const demo = newGame({ seed: 1, world: 'continent', difficulty: 'demo' });
    const warehouse = demo.nations.find(n => n.controller === 'human')!.warehouse as Record<string, number>;
    expect(Object.values(warehouse).every(n => n >= 100)).toBe(true);
  });
});

/** Valdoria took Arvelia on turn 17 (FR-274): with no minor left, another Great Power may be the campaign's target. */
const colonised = (turn: number, difficulty: Difficulty): GameState => {
  const s = continent('world');
  const taken = fallCapital(takeProvince(clearArmy(s, ARVELIA, ARVELIA_P), ARVELIA_P, N2, 17, noop), ARVELIA, N2, 17, noop);
  return at(setWarehouse({ ...taken, turn }, N2, { armaments: 1 }), difficulty);
};

describe('FR-920 every computer system reads its knobs from the game\'s level', () => {
  it('FR-920 war.fromTurn: the campaign on a minor starts on turn 10 on Normal and Hard, 12 on Easy', () => {
    const turn = (t: number, level: Difficulty) => campaignTarget(at({ ...continent('world'), turn: t }, level), N2);
    expect([turn(9, 'normal'), turn(10, 'normal'), turn(10, 'hard')]).toEqual([undefined, ARVELIA, ARVELIA]);
    expect([turn(11, 'easy'), turn(12, 'easy')]).toEqual([undefined, ARVELIA]);
  });

  it('FR-920 war.greatPowerFromTurn: with Arvelia taken, Testland is the target from turn 20 on Normal, 16 on Hard, 25 on Easy', () => {
    const target = (t: number, level: Difficulty) => campaignTarget(colonised(t, level), N2);
    expect([target(19, 'normal'), target(20, 'normal')]).toEqual([undefined, N1]);
    expect([target(15, 'hard'), target(16, 'hard')]).toEqual([undefined, N1]);
    expect([target(24, 'easy'), target(25, 'easy')]).toEqual([undefined, N1]);
  });

  it('FR-920 war.greatPowerPeaceTurns: after a peace on turn 11, no new campaign for 10 turns on Normal, 8 on Hard, 12 on Easy', () => {
    const target = (t: number, level: Difficulty) => campaignTarget(setPair(colonised(t, level), N1, N2, { peaceTurn: 11 }), N2);
    expect([target(20, 'normal'), target(21, 'normal')]).toEqual([undefined, N1]);
    expect([target(18, 'hard'), target(19, 'hard')]).toEqual([undefined, N1]);
    const peaceOn14 = (level: Difficulty) => campaignTarget(setPair(colonised(25, level), N1, N2, { peaceTurn: 14 }), N2);
    expect([peaceOn14('easy'), peaceOn14('normal')]).toEqual([undefined, N1]);
  });

  it('FR-920 war.attackRatio: a force at 1.5 to 1.75 times the defence attacks on Normal and Hard, not on Easy', () => {
    // Valdoria at war with Arvelia; Regulars beside Arvelia until the estimate first reaches 1.5
    const base = setPair(continent('world'), N2, ARVELIA, { war: { aggressors: [N2], since: 1 } });
    let s = base;
    let ratio = 0;
    for (let n = 1; n <= 30 && ratio < 1.5; n++) {
      s = addRegiments(base, N2, 'province-nation-2-nw', Array(n).fill('regulars'));
      const field = s.armies.find(a => a.ownerId === N2 && a.provinceId === 'province-nation-2-nw')!.regiments.map(r => r.id);
      ratio = battleEstimate(s, field, ARVELIA_P).ratio;
    }
    expect(ratio).toBeGreaterThanOrEqual(1.5);
    expect(ratio).toBeLessThan(1.75);
    const attacks = (level: Difficulty) => scriptedPlayer({ ...at(s, level), turn: 12 }, N2)
      .some((o: Order) => o.kind === 'moveArmy' && o.toProvinceId === ARVELIA_P);
    expect(['normal', 'hard', 'easy'].map(level => attacks(level as Difficulty))).toEqual([true, true, false]);
  });

  it('FR-920 garrison.treasuryFloor: a nation with an army keeps $2,500 on Normal and Hard, $2,750 on Easy (cashReserve, FR-213)', () => {
    expect((['normal', 'hard', 'easy'] as const).map(level => cashReserve(at(continent('world'), level), N2))).toEqual([2500, 2500, 2750]);
  });

  it('FR-920 navy.defensiveFrigates: a threatened port funds 1 Frigate on Normal and Easy, 2 on Hard while the stock builds 2', () => {
    const start = setWarehouse(continent(), N2, { lumber: 50, fabric: 50, armaments: 50 });
    const war = { ...setPair(start, N1, N2, { war: { aggressors: [N1], since: 1 } }), turn: 4 };
    const hostile: Fleet = { id: 'squadron-' + N1, name: 'Frigates', ownerNationId: N1, location: 'berth', aggression: 'normal',
      approach: homeApproach(war, N2)!,
      ships: [{ id: 'test-' + N1, type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 }] };
    const threatened = { ...war, fleets: [hostile] };
    const frigates = (s: GameState, level: Difficulty) => coastalDefenceOrder(at(s, level), N2);
    const order = (count: number): Order => ({ kind: 'setShipyard', nationId: N2, ship: 'frigate', count });
    expect(['normal', 'easy', 'hard'].map(level => frigates(threatened, level as Difficulty))).toEqual([order(1), order(1), order(2)]);
    // Stock for one hull only: Hard funds the one it can build
    expect(frigates(setWarehouse(threatened, N2, { lumber: 9 }), 'hard')).toEqual(order(1));
  });

  it('FR-920 diplomacy.allianceLevel: it accepts an alliance from level 5 on Easy, 6 on Normal, 7 on Hard (scriptedAnswers)', () => {
    const accepts = (points: number, level: Difficulty) => acceptsAlliance(at(setPair(continent('world'), N1, N2, { points }), level), N2, N1);
    expect([55, 65, 75].map(points => (['easy', 'normal', 'hard'] as const).map(level => accepts(points, level)))).toEqual([
      [true, false, false],
      [true, true, false],
      [true, true, true],
    ]);
  });

  it('FR-920 diplomacy.peaceAfterTurns: a quiet war of equal armies ends after 4 turns on Easy, 6 on Normal, 8 on Hard', () => {
    const war = setPair(continent('world'), N1, N2, { war: { aggressors: [N1], since: 1 } });
    const accepts = (turn: number, level: Difficulty) => acceptsPeace(at(war, level), N2, N1, turn);
    expect([4, 5, 6, 7, 8, 9].map(turn => (['easy', 'normal', 'hard'] as const).map(level => accepts(turn, level)))).toEqual([
      [false, false, false],
      [true, false, false],
      [true, false, false],
      [true, true, false],
      [true, true, false],
      [true, true, true],
    ]);
  });

  it('FR-920 diplomacy.offerAgainTurns: beaten, it offers peace again 4 turns after its last offer on Easy, 6 on Normal, 8 on Hard', () => {
    const war = setPair(continent('world'), N1, N2, { war: { aggressors: [N1], since: 1, lastPeaceOffer: { [N2]: 10 },
      battles: [{ provinceId: 'province-nation-2-nw', turn: 8, winnerId: N1, loserId: N2 }] } });
    const offers = (turn: number, level: Difficulty) => scriptedDiplomacyOrders(at({ ...war, turn }, level), N2).length > 0;
    expect([13, 14, 16, 18].map(turn => (['easy', 'normal', 'hard'] as const).map(level => offers(turn, level)))).toEqual([
      [false, false, false],
      [true, false, false],
      [true, true, false],
      [true, true, true],
    ]);
  });
});

describe('FR-920 no computer system keeps a copy of a moved knob', () => {
  it('only computerSettings.ts reads SCRIPTED_GARRISON, SCRIPTED_DIPLOMACY, SCRIPTED_INFLUENCE; SCRIPTED_WAR only for its regiment lists', async () => {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
    });
    const root = process.cwd();
    const files = [...walk(join(root, 'src/app/engine/ai')), join(root, 'src/app/engine/diplomacy/scriptedAnswers.ts')]
      .filter((p) => !p.endsWith('computerSettings.ts'));
    const offenders = files.filter((p) => {
      const src = readFileSync(p, 'utf8');
      if (/\bSCRIPTED_(GARRISON|DIPLOMACY|INFLUENCE)\b/.test(src)) return true;
      return [...src.matchAll(/SCRIPTED_WAR\.(\w+)/g)].some((m) => m[1] !== 'campaignRegiments' && m[1] !== 'threatRegiments');
    });
    expect(offenders).toEqual([]);
  });
});
