// D1 (roadmap "Difficulty levels that change the computer", FR-918 to FR-925): one table of computer settings per
// difficulty level (engine/ai/computerSettings.ts), read by every computer system from the game's own level
// (`GameState.difficulty`). Tuning 1 (FR-940 to FR-944) builds each level on the computer before tuning
// (`BEFORE_TUNING`), which a person's nation planned by the script keeps reading (FR-943); tuning 2 (FR-985 to FR-993)
// tunes Normal. The measured games per level are in tests/engine/sim/difficultyLevels.test.ts.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { relationOf } from '@/engine/diplomacy/relations';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { BEFORE_TUNING, COMPUTER_SETTINGS, computerSettings, type ComputerSettings } from '@/engine/ai/computerSettings';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { computerOrders } from '@/engine/ai/players';
import { campaignTarget } from '@/engine/ai/scriptedWar';
import { cashCrunch, cashReserve, planRun } from '@/engine/ai/economy';
import { candidates, embassySaving, planInfluence, pushSaving } from '@/engine/ai/scriptedInfluence';
import { campaignSaving, wantedRegiment } from '@/engine/ai/scriptedArmy';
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
import type { GrantAmount } from '@/types/Diplomacy';
import { N1, N2, setBuilding, setIndustry, setPair, setTreasury, setWarehouse } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent } from './armyFixtures';
import { runGame } from './sim/harness';

const LEVELS: readonly Difficulty[] = ['introductory', 'easy', 'normal', 'hard', 'nighOnImpossible', 'demo'];
const at = (s: GameState, difficulty: Difficulty): GameState => ({ ...s, difficulty });
const noop = (): void => undefined;
/** The knobs of `level`'s row that differ from `base`, as "group.knob": value. */
const changesFrom = (base: ComputerSettings, level: Difficulty): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [group, knobs] of Object.entries(COMPUTER_SETTINGS[level]) as [keyof ComputerSettings, Record<string, unknown>][]) {
    for (const [knob, value] of Object.entries(knobs)) {
      if ((base[group] as Record<string, unknown>)[knob] !== value) out[`${group}.${knob}`] = value;
    }
  }
  return out;
};

describe('FR-918 one table of computer settings, a row for every level', () => {
  it('FR-918 FR-943 the computer before tuning 1 is the computer before D1, number for number, with the new knobs off', () => {
    expect(BEFORE_TUNING).toEqual({
      war: {
        fromTurn: 10, strengthFactor: 2, minorStrengthFactor: 2, attackRatio: 1.5, greatPowerFromTurn: 20, greatPowerPeaceTurns: 10,
        greatPowerDeclareFromTurn: 0, minorWarUpkeepTurns: 4, campaignFirstFromTurn: Infinity, keepRecruits: 0, keepNeededOnly: false,
        campaignSaving: false,
        // D4 (FR-1020): no General is sent anywhere
        generalToFront: false,
      },
      garrison: {
        treasuryFloor: 2500, armaments: 2, upkeepTurns: 2, disruptedTradeUpkeepTurns: 6, endgameTurns: 8, capitalArms: 4, crunchSales: false,
        endgameCrunchTurns: 0,
        // D4 (FR-1019): no regiment is set to defend
        guardCapital: false,
      },
      // D4 (FR-1014, FR-1015, FR-1017): no war fleet, and a worn blockader stays
      navy: { defensiveFrigates: 1, warFrigates: 0, contestFrigates: 0, repairBelowHull: 0 },
      diplomacy: { allianceLevel: 6, peaceAfterTurns: 6, quietTurns: 3, offerAgainTurns: 6 },
      // D3 (FR-1024 to FR-1029): no alliance offer, no Join the Empire, every intervention declined
      overtures: { threatAllianceLevel: Infinity, personAllianceLevel: Infinity, joinEmpire: false, interveneStrength: Infinity },
      influence: { grant: 1000, grantTurns: 4, fromPoints: 40, toPoints: 49, embassyFromPoints: 25, rivalLead: 0, outbid: 0, embassies: 1, finalTurns: 0, finalGrant: 1000 },
      // D2 (FR-1031, FR-1032, FR-1035): no surplus offer, no rival supply, no food rail kept from the bids; T2 (FR-1274): the
      // late standing bid only with living minors (FR-1012)
      trade: { rivalPairBid: 2, rivalStandingBid: 1, rivalStandingFromTurn: 7, surplusOffers: false, rivalSupply: false, keepFoodRail: false, lateStanding: false },
      build: { minDepotGain: 2 },
      start: { minorRelations: 0, cash: 0 },
      // D5 (FR-1001, FR-1004): read only in a game begun under the research rules
      researchStart: { minorRelations: 0, cash: 0 },
      // D7 (FR-1013): read only in a game begun with living minor markets
      livingStart: { minorRelations: 0, cash: 0 },
      technology: { paybackTurns: 10, cashKept: 1000, saving: true, councilFirst: true },
      // D2 (FR-1033, FR-1034): the Power Plant's labour left out of the plan
      workforce: { migrantIdleCapacity: 4, powerPlant: false },
    } satisfies ComputerSettings);
    // The rule constants the screens and older tests quote are that row's
    const { threatRegiments, campaignRegiments, ...warNumbers } = SCRIPTED_WAR;
    expect([threatRegiments.length, campaignRegiments.length]).toEqual([7, 7]);
    // Tuning 2's knobs (FR-985 to FR-991) are off in it: the minor's factor is the Great Power's, no wait, no keeping
    expect(BEFORE_TUNING.war).toEqual({
      ...warNumbers, minorStrengthFactor: 2, greatPowerDeclareFromTurn: 0, campaignFirstFromTurn: Infinity, keepRecruits: 0,
      keepNeededOnly: false, campaignSaving: false, generalToFront: false,
    });
    expect(BEFORE_TUNING.garrison).toEqual({ ...SCRIPTED_GARRISON, crunchSales: false, endgameCrunchTurns: 0, guardCapital: false });
    expect(BEFORE_TUNING.diplomacy).toBe(SCRIPTED_DIPLOMACY);
    expect(BEFORE_TUNING.influence).toBe(SCRIPTED_INFLUENCE);
  });

  // Re-recorded by tuning 2 (FR-993, T-023 resolved): was "Normal is the computer before tuning 1" (toBe BEFORE_TUNING)
  // T2 (FR-1274, FR-1275): the floor $2,000 -> $1,500 and the late standing bid in every game
  // T5 (FR-1294): FR-991's keepNeededOnly off again (BEFORE_TUNING's), the crunch sales 16 -> 17 turns before the end
  it('FR-918 FR-985 to FR-991 FR-993 FR-1274 FR-1275 FR-1294 Normal differs from the computer before tuning only in these knobs (tuning 2, T2)', () => {
    expect(changesFrom(BEFORE_TUNING, 'normal')).toEqual({
      'war.minorStrengthFactor': 1.5, 'war.greatPowerDeclareFromTurn': 30, 'war.campaignFirstFromTurn': 18, 'war.keepRecruits': 1,
      'war.campaignSaving': true,
      'garrison.treasuryFloor': 1500, 'garrison.endgameCrunchTurns': 17, 'trade.lateStanding': true,
      // D5 (FR-1001): the computer's buyer neither saves for an invention nor keeps the grants from it
      'technology.saving': false, 'technology.councilFirst': false,
      // D4 (FR-1014 to FR-1021): a war fleet of 1 at war, up to 2 against a squadron on its approach, a worn blockader
      // home below half its hull, a General to the front, the capital keep on guard
      'navy.warFrigates': 1, 'navy.contestFrigates': 2, 'navy.repairBelowHull': 0.5, 'war.generalToFront': true,
      'garrison.guardCapital': true,
      // D3 (FR-1029): an alliance against a common threat from level 4, Join the Empire, an intervention when as strong
      'overtures.threatAllianceLevel': 4, 'overtures.personAllianceLevel': 4, 'overtures.joinEmpire': true, 'overtures.interveneStrength': 1,
      // D2 (FR-1036): surplus offers, rival supply, the food rail kept, the Power Plant counted and fuelled
      'trade.surplusOffers': true, 'trade.rivalSupply': true, 'trade.keepFoodRail': true, 'workforce.powerPlant': true,
    });
    // Its start gives nothing, so a Normal game is not marked levelStart (FR-944), and its answers are as before (FR-996)
    expect(COMPUTER_SETTINGS.normal.start).toBe(BEFORE_TUNING.start);
    expect(COMPUTER_SETTINGS.normal.diplomacy).toBe(BEFORE_TUNING.diplomacy);
  });

  it('FR-918 every level has every knob of Normal', () => {
    const shape = (row: ComputerSettings) => Object.entries(row).map(([group, knobs]) => `${group}: ${Object.keys(knobs).sort().join(',')}`).sort();
    expect(Object.keys(COMPUTER_SETTINGS).sort()).toEqual([...LEVELS].sort());
    for (const level of LEVELS) expect(shape(COMPUTER_SETTINGS[level]), level).toEqual(shape(COMPUTER_SETTINGS.normal));
  });

  // T2 (FR-1275, FR-1276): Easy's rivalLead 0 -> 5, Hard's floor $2,000 -> $1,500; T5 (FR-1295): Hard's push 14 -> 18 turns
  it('FR-921 FR-922 FR-940 to FR-942 FR-944 FR-946 FR-1094 FR-1275 FR-1276 FR-1295 Easy and Hard differ from the computer before tuning only in these knobs', () => {
    expect(changesFrom(BEFORE_TUNING, 'easy')).toEqual({
      'war.fromTurn': 12, 'war.attackRatio': 1.75, 'war.greatPowerFromTurn': 25, 'war.greatPowerPeaceTurns': 12,
      'garrison.treasuryFloor': 2750, 'garrison.crunchSales': true,
      'diplomacy.allianceLevel': 5, 'diplomacy.peaceAfterTurns': 4, 'diplomacy.offerAgainTurns': 4,
      'technology.paybackTurns': 8, 'technology.cashKept': 0, 'technology.saving': false, 'technology.councilFirst': false,
      'livingStart.minorRelations': 4,
      // D4 (FR-1021): no war fleet (with one Easy's diplomat won 21 of 24); a worn blockader home, a General, a guard
      'navy.repairBelowHull': 0.5, 'war.generalToFront': true, 'garrison.guardCapital': true,
      // D2 (FR-1036): surplus offers, rival supply, the food rail kept, the Power Plant counted and fuelled
      'trade.surplusOffers': true, 'trade.rivalSupply': true, 'trade.keepFoodRail': true, 'workforce.powerPlant': true,
      // FR-1094 (card Q-23): it asks a person for an alliance from level 4, and no other computer
      'overtures.personAllianceLevel': 4,
      // T2 (FR-1276): a grant where a rival leads it by 5 points or more
      'influence.rivalLead': 5,
    });
    expect(changesFrom(BEFORE_TUNING, 'hard')).toEqual({
      'war.greatPowerFromTurn': 16, 'war.greatPowerPeaceTurns': 8,
      'garrison.treasuryFloor': 1500, 'garrison.crunchSales': true,
      'navy.defensiveFrigates': 2,
      'diplomacy.allianceLevel': 7, 'diplomacy.peaceAfterTurns': 8, 'diplomacy.offerAgainTurns': 8,
      'influence.fromPoints': 25, 'influence.rivalLead': 15, 'influence.outbid': 3, 'influence.embassies': 3, 'influence.finalTurns': 18, 'influence.finalGrant': 10000,
      'start.minorRelations': 12,
      'researchStart.minorRelations': 8,
      'livingStart.minorRelations': 17,
      'technology.saving': false, 'technology.councilFirst': false,
      // D4 (FR-1021): a war fleet of 1 at war, up to 3 against a squadron on its approach, a worn blockader home, a
      // General to the front, the capital keep on guard
      'navy.warFrigates': 1, 'navy.contestFrigates': 3, 'navy.repairBelowHull': 0.5, 'war.generalToFront': true,
      'garrison.guardCapital': true,
      // D3 (FR-1029): an alliance against a common threat from level 3, Join the Empire, an intervention when as strong
      'overtures.threatAllianceLevel': 3, 'overtures.personAllianceLevel': 3, 'overtures.joinEmpire': true, 'overtures.interveneStrength': 1,
      // D2 (FR-1036): surplus offers, rival supply, the food rail kept, the Power Plant counted and fuelled
      'trade.surplusOffers': true, 'trade.rivalSupply': true, 'trade.keepFoodRail': true, 'workforce.powerPlant': true,
    });
  });

  it('FR-922 no level declares war below twice the defence, so the border warning (FR-495, more than twice) comes first', () => {
    for (const level of LEVELS) expect(COMPUTER_SETTINGS[level].war.strengthFactor, level).toBeGreaterThanOrEqual(2);
    // FR-989: a minor has no warning, so its factor may be lower, never below the attack ratio
    for (const level of LEVELS) expect(COMPUTER_SETTINGS[level].war.minorStrengthFactor, level).toBeGreaterThanOrEqual(COMPUTER_SETTINGS[level].war.attackRatio);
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

  it('FR-944 with levelStart the computer begins with its level\'s start: Hard 12 more points with every minor, Easy, Normal and Demo none', () => {
    const start = (difficulty: Difficulty, levelStart: boolean) => newGame({ seed: 1, world: 'continent', landEdition: 5, difficulty, levelStart });
    const points = (s: GameState, nationId: string) => s.minorNations.map(m => relationOf(s, nationId, m.id)?.points);
    const [hard, plain] = [start('hard', true), start('hard', false)];
    expect(points(plain, N2)).toEqual([30, 30, 30, 30]);
    expect(points(hard, N2)).toEqual([42, 42, 42, 42]);
    expect(points(hard, N1)).toEqual(points(plain, N1));
    expect(hard.nations.map(n => n.treasury)).toEqual(plain.nations.map(n => n.treasury));
    expect([hard.levelStart, plain.levelStart]).toEqual([true, undefined]);
    // The others give none, so they begin as before, unmarked
    for (const level of ['easy', 'normal', 'demo'] as const) expect(start(level, true)).toEqual(start(level, false));
  });

  it('FR-944 a game begun with the start advantages replays with them; one begun before tuning 1 without them', () => {
    for (const levelStart of [true, false]) {
      const store = createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5, difficulty: 'hard', levelStart }) });
      store.getState().advanceTurn();
      expect(store.getState().game.levelStart).toBe(levelStart ? true : undefined);
      expect(replaySession(store.getState())).toEqual(store.getState().game);
    }
    // The app's New game marks it
    const app = createGameStore({});
    app.getState().startNewGame({ difficulty: 'hard', world: 'continent', seed: 3 });
    expect(app.getState().game.levelStart).toBe(true);
    expect(relationOf(app.getState().game, N2, app.getState().game.minorNations[0].id)?.points).toBe(42);
  });
  it('FR-944 reading a save keeps levelStart only when it is true, and such a save replays with the advantage', () => {
    const store = createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5, difficulty: 'hard', levelStart: true }) });
    store.getState().advanceTurn();
    const save = saveOf(store.getState());
    const read = (levelStart: unknown) => {
      const slot = readSave({ getItem: () => serializeSave({ ...save, game: { ...save.game, levelStart } as typeof save.game }) });
      if (slot.kind !== 'usable') throw new Error('the save must load');
      return slot.save;
    };
    for (const odd of [false, 'yes', 1]) expect(read(odd).game.levelStart, String(odd)).toBeUndefined();
    const kept = read(true);
    expect(kept.game.levelStart).toBe(true);
    const replayed = replaySession(kept);
    expect(replayed).toEqual(store.getState().game);
    expect(relationOf(replayed, N2, 'minor-2')?.points).toBeGreaterThanOrEqual(42);
    // Dropped, the same orders replay without it: 12 points fewer
    const without = replaySession(read('yes'));
    expect(relationOf(without, N2, 'minor-2')?.points).toBe(relationOf(replayed, N2, 'minor-2')!.points - 12);
  });
});

describe('FR-996 a save made before tuning 2 replays unchanged', () => {
  /** `turns` End Turns of an idle person on Normal, the app's land, with the computer playing `row` as Normal. */
  const played = (row: ComputerSettings, turns: number) => {
    // The table is read-only in its type; the test swaps Normal's row in place so the whole game plays the old row, and
    // restores it in `finally`. Vitest isolates test files, so no other file sees the swap.
    const table = COMPUTER_SETTINGS as Record<Difficulty, ComputerSettings>;
    const tuned = table.normal;
    table.normal = row;
    try {
      const store = createGameStore({ game: newGame({ seed: 2, world: 'continent', landEdition: CURRENT_LAND_EDITION }) });
      for (let i = 0; i < turns; i++) store.getState().advanceTurn();
      return store.getState();
    } finally {
      table.normal = tuned;
    }
  };

  it('FR-996 a Normal game whose computer played the row before tuning 2 replays from its order log to the same state under the tuned row', () => {
    const old = played(BEFORE_TUNING, 20);
    const now = played(COMPUTER_SETTINGS.normal, 20);
    // The tuned row plays this game differently (so the replay below is not of the same history)
    expect(now.game).not.toEqual(old.game);
    // The computer's orders are logged and replayed, not planned again; the answers a turn reads while it resolves
    // (scriptedAnswers: Normal's diplomacy row) and the start (no level start on Normal, FR-944) are unchanged
    expect(COMPUTER_SETTINGS.normal.diplomacy).toBe(BEFORE_TUNING.diplomacy);
    expect(old.game.levelStart).toBeUndefined();
    const slot = readSave({ getItem: () => serializeSave(saveOf(old)) });
    if (slot.kind !== 'usable') throw new Error('the save must load');
    expect(replaySession(slot.save)).toEqual(old.game);
  }, 20_000);
});

describe('FR-943 a person\'s nation planned by the script plays the computer before tuning 1', () => {
  it('FR-943 computerSettings with a nation: the level\'s row for a computer nation, BEFORE_TUNING for a person\'s', () => {
    const s = at(newGame({ seed: 1, world: 'continent' }), 'hard');
    expect(s.nations.map(n => [n.id, n.controller])).toEqual([[N1, 'human'], [N2, 'scripted']]);
    expect(computerSettings(s, N2)).toBe(COMPUTER_SETTINGS.hard);
    expect(computerSettings(s, N1)).toBe(BEFORE_TUNING);
    expect(computerSettings(s)).toBe(COMPUTER_SETTINGS.hard);
    expect(computerSettings(s, 'nation-9')).toBe(COMPUTER_SETTINGS.hard);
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

  it('FR-920 garrison.treasuryFloor: a nation with an army keeps $2,500 on Normal, CASH_RESERVE\'s $2,500 on Hard (its floor is $2,000), $2,750 on Easy (cashReserve, FR-213)', () => {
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

/** Valdoria (an army: $100 upkeep a turn) on turn 20 of 40 with $1,000, 6 lumber, 4 steel and room for every good. */
const crunched = (difficulty: Difficulty): GameState => {
  let s = setWarehouse(setTreasury({ ...continent('world'), turn: 20, difficulty }, N2, 1000), N2, { lumber: 6, steel: 4, armaments: 2 });
  for (const building of ['furnitureFactory', 'metalWorks'] as const) s = setBuilding(s, N2, building, { capacity: 10 });
  return s;
};

describe('FR-940 the computer sells its way out of a cash crunch (Easy and Hard)', () => {
  it('FR-940 cashCrunch: an army\'s pay for every turn left, this one included, not in the treasury (21 x $100 on turn 20)', () => {
    const at = (cash: number, difficulty: Difficulty) => cashCrunch(setTreasury(crunched(difficulty), N2, cash), N2);
    expect([2099, 2100].map(cash => at(cash, 'hard'))).toEqual([true, false]);
    expect(at(2099, 'easy')).toBe(true);
    // Not on Normal before its last 16 turns (FR-987, below), not for a person's nation (FR-943), not without an army
    expect(at(2099, 'normal')).toBe(false);
    expect(cashCrunch(setTreasury({ ...crunched('hard'), turn: 20 }, N1, 0), N1)).toBe(false);
    const disbanded = { ...crunched('hard'), armies: crunched('hard').armies.filter(a => a.ownerId !== N2) };
    expect(cashCrunch(disbanded, N2)).toBe(false);
  });

  it('FR-940 planRun in a crunch makes all its lumber furniture and all its steel hardware; on Normal the pairs keep it', () => {
    const made = (difficulty: Difficulty) => {
      const { furniture, hardware, armaments } = planRun(crunched(difficulty), N2, 100).made;
      return { furniture: furniture ?? 0, hardware: hardware ?? 0, armaments: armaments ?? 0 };
    };
    expect(made('hard')).toEqual({ furniture: 3, hardware: 2, armaments: 0 });
    expect(made('easy')).toEqual({ furniture: 3, hardware: 2, armaments: 0 });
    // Only the lumber with no steel to pair with (6 - 4 = 2 lumber, 1 furniture)
    expect(made('normal')).toEqual({ furniture: 1, hardware: 0, armaments: 0 });
  });
});

/** Valdoria's points and the rival Testland's with minors 2 to 4 (minor 1, Arvelia, is its campaign's target). */
const courted = (turn: number, difficulty: Difficulty, points: Record<string, [number, number]>): GameState => {
  let s: GameState = { ...continent('world'), turn, difficulty };
  for (const [minor, [ours, rival]] of Object.entries(points)) s = setPair(setPair(s, N2, minor, { points: ours }), N1, minor, { points: rival });
  return s;
};
const ids = (s: GameState) => candidates(s, N2, N1, 25).map(c => c.id);

describe('FR-941 FR-948 the minors the computer courts for a meeting', () => {
  const points = { 'minor-2': [45, 30], 'minor-3': [40, 50], 'minor-4': [30, 20] } as Record<string, [number, number]>;

  it('FR-941 Normal courts a minor only while it is not behind the rival there and at 49 points or fewer, in id order', () => {
    expect(ids(courted(25, 'normal', points))).toEqual(['minor-2', 'minor-4']);
    expect(ids(courted(25, 'normal', { ...points, 'minor-2': [52, 50] }))).toEqual(['minor-4']);
  });

  it('FR-941 Hard courts a minor where the rival leads by up to 15 and past 49 points until it leads there by 3', () => {
    expect(ids(courted(25, 'hard', points))).toContain('minor-3');
    expect(ids(courted(25, 'hard', { ...points, 'minor-3': [40, 56] }))).not.toContain('minor-3');
    expect(ids(courted(25, 'hard', { ...points, 'minor-2': [52, 50] }))).toContain('minor-2');
    expect(ids(courted(25, 'hard', { ...points, 'minor-2': [53, 50] }))).not.toContain('minor-2');
  });

  // T2 (FR-1276): Easy keeps its grants where the rival leads by up to 5, in id order, never past 49 points (no outbid)
  it('FR-941 FR-1276 Easy courts a minor where the rival leads by up to 5, and at 49 points or fewer, in id order; Normal not behind', () => {
    const close = { ...points, 'minor-3': [45, 50] } as Record<string, [number, number]>;
    expect(ids(courted(25, 'easy', close))).toEqual(['minor-2', 'minor-3', 'minor-4']);
    expect(ids(courted(25, 'easy', { ...close, 'minor-3': [45, 51] }))).toEqual(['minor-2', 'minor-4']);
    expect(ids(courted(25, 'easy', { ...close, 'minor-2': [50, 30] }))).toEqual(['minor-3', 'minor-4']);
    expect(ids(courted(25, 'normal', close))).toEqual(['minor-2', 'minor-4']);
  });

  it('FR-941 FR-948 Hard\'s order: before an earlier meeting by points short of a 3-point lead (widest lead first); for the last meeting a minor it already leads by 3 comes last', () => {
    // Short of the lead: minor-2 30 + 3 - 45 = -12, minor-3 13, minor-4 -7
    expect(ids(courted(25, 'hard', points))).toEqual(['minor-2', 'minor-4', 'minor-3']);
    expect(ids(courted(31, 'hard', points))).toEqual(['minor-3', 'minor-2', 'minor-4']);
    // Ties by id
    const even = { 'minor-2': [30, 30], 'minor-3': [30, 30], 'minor-4': [30, 30] } as Record<string, [number, number]>;
    expect(ids(courted(31, 'hard', even))).toEqual(['minor-2', 'minor-3', 'minor-4']);
  });
});

/** Turn `turn` on Hard or Normal: embassies in `embassies`, a consulate in each of `consulates`, every pact made. */
const envoys = (turn: number, difficulty: Difficulty, embassies: string[], consulates: string[] = [], cash = 20000): GameState => {
  let s = setTreasury({ ...continent('world'), turn, difficulty }, N2, cash);
  for (const minor of ['minor-2', 'minor-3', 'minor-4']) {
    s = setPair(s, N2, minor, { embassies: embassies.includes(minor) ? [N2] : [], consulates: consulates.includes(minor) ? [N2] : [], pact: true });
  }
  return s;
};
const influence = (s: GameState, accept: (o: Order) => boolean = () => true): Order[] => {
  const proposed: Order[] = [];
  planInfluence(() => s, N2, cashReserve(s, N2), (o) => { proposed.push(o); return accept(o); });
  return proposed;
};
const grant = (targetId: string, amount: GrantAmount): Order => ({ kind: 'giveGrant', nationId: N2, targetId, amount, locked: false });
const embassy = (targetId: string): Order => ({ kind: 'proposeOverture', nationId: N2, overture: 'embassy', targetId });

describe('FR-942 FR-947 Hard\'s push for the last meeting (turn 40)', () => {
  // T5 (FR-1295): Hard's push from 18 turns before the last meeting (was 14)
  it('FR-942 FR-1295 from 18 turns before it: the embassy it wants first; when that is refused, the largest grant up to $10,000', () => {
    const wants = envoys(31, 'hard', ['minor-2'], ['minor-3']);
    expect(influence(wants)).toEqual([embassy('minor-3')]);
    expect(influence(wants, o => o.kind !== 'proposeOverture')).toEqual([embassy('minor-3'), grant('minor-2', 10000)]);
    // Three embassies held: none wanted, so the grant, to the first candidate it holds an embassy in
    expect(influence(envoys(31, 'hard', ['minor-2', 'minor-3', 'minor-4']))).toEqual([grant('minor-2', 10000)]);
    // A refused grant tries the next amount down
    expect(influence(envoys(31, 'hard', ['minor-4']), o => o.kind !== 'giveGrant' || o.amount < 5000))
      .toEqual([grant('minor-4', 10000), grant('minor-4', 5000), grant('minor-4', 3000)]);
  });

  it('FR-942 the embassy comes first from turn 26 also before the turn-30 meeting; the push\'s grants only for the last one; Normal none', () => {
    expect(influence(envoys(26, 'hard', ['minor-2'], ['minor-3']))).toEqual([embassy('minor-3')]);
    // Turn 25 is before the push: the meeting's ordinary grants ($1,000, 4 turns before it) do not start until turn 26
    expect(influence(envoys(25, 'hard', ['minor-2', 'minor-3', 'minor-4']))).toEqual([]);
    expect(influence(envoys(31, 'normal', ['minor-2']))).toEqual([]);
  });

  it('FR-947 a push grant leaves the army\'s pay for every turn left, this one included ($100 x 10 on turn 31)', () => {
    const held = ['minor-2', 'minor-3', 'minor-4'];
    expect(influence(envoys(31, 'hard', held, [], 11000))).toEqual([grant('minor-2', 10000)]);
    expect(influence(envoys(31, 'hard', held, [], 10999))).toEqual([grant('minor-2', 5000)]);
    expect(influence(envoys(31, 'hard', held, [], 1999))).toEqual([]);
  });

  // T5 (FR-1295): the push from turn 22 (18 turns before turn 40), so the saving from turn 19 (was 23)
  it('FR-942 FR-947 FR-1295 pushSaving: the embassy\'s $5,000 from 3 turns before the push (turn 19) to its end, while one is wanted, in cashReserve', () => {
    const saving = (turn: number, difficulty: Difficulty = 'hard', consulates = ['minor-3']) =>
      pushSaving(envoys(turn, difficulty, ['minor-2'], consulates), N2);
    // None on a meeting's own turn (30): no meeting is ahead to want an embassy for
    expect([18, 19, 29, 30, 31, 39, 40].map(turn => saving(turn))).toEqual([0, 5000, 5000, 0, 5000, 5000, 0]);
    expect(saving(29, 'hard', [])).toBe(0);
    expect(saving(29, 'normal')).toBe(0);
    expect(cashReserve(envoys(29, 'hard', ['minor-2'], ['minor-3']), N2)).toBe(7500);
  });
});

describe('FR-946 FR-993 FR-1275 Hard and Normal recruit above a $1,500 floor', () => {
  /** A campaign on Arvelia at peace on turn 10 (FR-274): Cuirassiers ($500) can be raised. */
  const campaign = (cash: number, difficulty: Difficulty): GameState => setTreasury(setWarehouse(
    setIndustry({ ...continent(), turn: 10, difficulty }, N2, { workers: { untrained: 0, trained: 4, expert: 1 } }),
    N2, { horses: 4, armaments: 1 }), N2, cash);

  // Re-recorded by tuning 2 (FR-993): Normal's floor $2,500 -> $2,000, so "Normal does not at $2,500" -> it does; Easy keeps $2,750
  // Re-recorded by T2 (FR-1275): Hard's and Normal's floor $2,000 -> $1,500: was "$2,500 raise ($2,000 left), $2,499 nothing"
  it('FR-946 FR-993 FR-1275 with $2,000 Hard and Normal raise Cuirassiers ($1,500 left), Easy does not (its floor is $2,750); $1,999 nothing on either', () => {
    for (const level of ['hard', 'normal'] as const) {
      expect(wantedRegiment(campaign(2000, level), N2), level).toBe('cuirassiers');
      expect(wantedRegiment(campaign(1999, level), N2), level).toBeUndefined();
    }
    expect(wantedRegiment({ ...campaign(2500, 'easy'), turn: 12 }, N2)).toBeUndefined();
    expect(wantedRegiment({ ...campaign(3250, 'easy'), turn: 12 }, N2)).toBe('cuirassiers');
  });
});

// FR-986, FR-989, FR-990 and FR-991 act in the scripted war: tests/engine/scriptedWar.test.ts
describe('FR-985 FR-987 FR-988 tuning 2: Normal\'s own knobs', () => {
  /** A campaign on Arvelia at peace on `turn` (FR-274), a consulate in minor-3 at 30 points, so the first embassy ($5,000) is wanted (FR-542). */
  const saving = (turn: number, difficulty: Difficulty, cash: number): GameState => setPair(setTreasury(setWarehouse(
    setIndustry({ ...continent(), turn, difficulty }, N2, { workers: { untrained: 0, trained: 4, expert: 1 } }),
    N2, { horses: 4, armaments: 1 }), N2, cash), N2, 'minor-3', { consulates: [N2], points: 30 });

  // T2 (FR-1275): the floor $2,000 -> $1,500, so Hard's bound $7,500 -> $7,000 (and Normal's on turn 17)
  it('FR-985 FR-1275 from turn 18 Normal\'s campaign leaves nothing for the first embassy: $2,500 raises Cuirassiers on turn 18, not 17; Hard still keeps the $5,000', () => {
    expect(embassySaving(saving(17, 'normal', 2500), N2)).toBe(5000);
    expect(wantedRegiment(saving(17, 'normal', 2500), N2)).toBeUndefined();
    expect(wantedRegiment(saving(17, 'normal', 6999), N2)).toBeUndefined();
    expect(wantedRegiment(saving(17, 'normal', 7000), N2)).toBe('cuirassiers');
    expect(wantedRegiment(saving(18, 'normal', 2500), N2)).toBe('cuirassiers');
    expect(wantedRegiment(saving(18, 'hard', 6999), N2)).toBeUndefined();
    expect(wantedRegiment(saving(18, 'hard', 7000), N2)).toBe('cuirassiers');
  });

  // Re-recorded by T5 (FR-1294): the last 17 turns (was 16, so in a 41-turn game the sales start on turn 25 as they did
  // in a 40-turn one); this fixture lasts 40 turns: was "$1,599 for 16 turns of $100 is a crunch on turn 25, not 24"
  it('FR-987 FR-1294 Normal sells its way out of a cash crunch only in its last 17 turns: $1,699 for 17 turns of $100 is a crunch on turn 24, not 23 (Hard both); in a 41-turn game from turn 25', () => {
    const crunch = (turn: number, cash: number, difficulty: Difficulty, turnLimit = 40) =>
      cashCrunch(setTreasury({ ...continent('world'), turn, difficulty, turnLimit }, N2, cash), N2);
    expect([crunch(23, 1699, 'normal'), crunch(24, 1699, 'normal'), crunch(24, 1700, 'normal')]).toEqual([false, true, false]);
    expect([crunch(23, 1699, 'hard'), crunch(24, 1699, 'hard')]).toEqual([true, true]);
    expect([crunch(24, 1699, 'normal', 41), crunch(25, 1699, 'normal', 41)]).toEqual([false, true]);
  });

  // T2 (FR-1275): the floor $2,000 -> $1,500, so the saving 2500 -> 2000
  it('FR-988 FR-1275 campaignSaving: while the campaign wants a regiment, Normal keeps the $1,500 floor and the Cuirassiers\' $500 from training; Hard none, nor before the campaign', () => {
    expect(campaignSaving(saving(17, 'normal', 2500), N2)).toBe(2000);
    expect(campaignSaving(saving(17, 'hard', 2500), N2)).toBe(0);
    // Before the campaign (turn 9) nothing is wanted
    expect(campaignSaving(saving(9, 'normal', 2500), N2)).toBe(0);
  });
});
