// J10 (OC-16; rules 08 §2): militia regrow slowly after a loss (FR-1191) in a game begun with the marker
// `militiaRegrowth` (FR-1199), under rules "j10" (FR-1198).
import { describe, expect, it } from 'vitest';
import { militiaSystem, MILITIA_REGROWTH } from '@/engine/systems/armySystem';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { transferProvince } from '@/engine/world/provinces';
import { newGame } from '@/engine/newGame';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { RULES_REVISIONS, settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import { N1, N2, deepFreeze, setTechnologies } from './fixtures';
import { ARVELIA, ARVELIA_P, NE1, NW2, armyIn } from './armyFixtures';

/** A continent game begun with militia regrowth (FR-1199). */
const continent = (): GameState => newGame({ seed: 1, world: 'continent', militiaRegrowth: true });

/** The owner's militia in the province, by type. */
const militiaIn = (s: GameState, ownerId: string, provinceId: string) =>
  (armyIn(s, ownerId, provinceId)?.regiments ?? []).filter(r => r.type === 'minutemen' || r.type === 'militia').map(r => r.type);

/** Hand-built: the owner's militia in the province cut to `keep`. */
function cutMilitia(s: GameState, ownerId: string, provinceId: string, keep: number): GameState {
  return {
    ...s,
    armies: s.armies.map(a => {
      if (a.ownerId !== ownerId || a.provinceId !== provinceId) return a;
      let left = keep;
      return { ...a, regiments: a.regiments.filter(r => r.type !== 'minutemen' || left-- > 0) };
    }).filter(a => a.regiments.length > 0),
  };
}

function run(s: GameState, turn: number, rulesRevision?: RulesRevision) {
  const events: GameEvent[] = [];
  const ctx = createTurnContext({ turn, seed: 1, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) });
  return { state: militiaSystem(deepFreeze({ ...s, turn }), ctx), events };
}

describe('FR-1191 militia regrow slowly', () => {
  it('FR-1191 the rate: one militia a province short of its start quota every 8 turns (two years, inferred)', () => {
    // T4 (FR-1290): and the start kit's quota of a Great Power province
    expect(MILITIA_REGROWTH).toEqual({ everyTurns: 8, greatPowerQuota: 4, kitGreatPowerQuota: 3, minorQuota: 3 });
  });

  it('FR-1191 on turn 8 a Great Power province with 1 of 4 and a minor with 1 of 3 regain one each; full provinces do not', () => {
    const s = cutMilitia(cutMilitia(continent(), N1, NE1, 1), ARVELIA, ARVELIA_P, 1);
    const { state, events } = run(s, 8);
    expect(militiaIn(state, N1, NE1)).toHaveLength(2);
    expect(militiaIn(state, ARVELIA, ARVELIA_P)).toHaveLength(2);
    expect(militiaIn(state, N2, NW2)).toHaveLength(4);
    expect(state.armies.flatMap(a => a.regiments).length).toBe(s.armies.flatMap(a => a.regiments).length + 2);
    expect(events.filter(e => e.type === 'militia-regrown')).toEqual([
      { type: 'militia-regrown', nationId: N1, provinceIds: [NE1], count: 1 },
      { type: 'militia-regrown', nationId: ARVELIA, provinceIds: [ARVELIA_P], count: 1 },
    ]);
    // the new regiment is named on from the owner's count of the type and is at full health
    const newest = armyIn(state, N1, NE1)!.regiments.at(-1)!;
    expect(newest).toMatchObject({ type: 'minutemen', health: 100 });
    expect(newest.name).toMatch(/Minutemen$/);
  });

  it('FR-1191 not on the turns between: turns 7 and 9 change nothing', () => {
    const s = cutMilitia(continent(), N1, NE1, 1);
    for (const turn of [7, 9]) {
      const { state, events } = run(s, turn);
      expect(state.armies).toBe(s.armies);
      expect(militiaIn(state, N1, NE1)).toHaveLength(1);
      expect(events).toEqual([]);
    }
  });

  it('FR-1191 a province without militia regrows to its quota over four cycles; a province taken keeps the new owner\'s quota', () => {
    let s = transferProvince(continent(), NW2, N1);
    s = { ...s, armies: s.armies.filter(a => a.provinceId !== NW2) };
    for (const [turn, count] of [[8, 1], [16, 2], [24, 3], [32, 4], [40, 4]] as const) {
      s = run(s, turn).state;
      expect(militiaIn(s, N1, NW2)).toHaveLength(count);
      expect(militiaIn(s, N2, NW2)).toHaveLength(0);
    }
  });

  it('FR-1191 the owner\'s best militia type: with Breech-Loading Rifles a Militia regiment', () => {
    const s = setTechnologies(cutMilitia(continent(), N1, NE1, 2), N1, 'breechLoadingRifles');
    expect(militiaIn(run(s, 16).state, N1, NE1)).toEqual(['minutemen', 'minutemen', 'militia']);
  });
});

describe('FR-1290 (T4, BACKLOG T-058) the quota follows the original\'s start kit', () => {
  /** A continent game begun with militia regrowth and the original's start kit (FR-1235: 3 Minutemen a province). */
  const kitted = (): GameState => newGame({ seed: 1, world: 'continent', militiaRegrowth: true, originalStartKit: true });

  it('FR-1290 FR-1236 a kit game\'s Great Power province refills to the kit\'s 3, not 4; a minor\'s quota stays 3', () => {
    let s = transferProvince(kitted(), NW2, N1);
    s = cutMilitia({ ...s, armies: s.armies.filter(a => a.provinceId !== NW2) }, ARVELIA, ARVELIA_P, 0);
    expect(militiaIn(s, N1, NE1)).toHaveLength(3);
    for (const [turn, count] of [[8, 1], [16, 2], [24, 3], [32, 3], [40, 3]] as const) {
      s = run(s, turn).state;
      expect(militiaIn(s, N1, NW2)).toHaveLength(count);
      expect(militiaIn(s, ARVELIA, ARVELIA_P)).toHaveLength(count);
      // a full kit province (3) gains none
      expect(militiaIn(s, N1, NE1)).toHaveLength(3);
    }
  });

  it('FR-1290 FR-1272 a game begun without the kit (every save before T4) still refills a Great Power province to 4', () => {
    const s = cutMilitia(continent(), N1, NE1, 3);
    expect(continent().originalStartKit).toBeUndefined();
    expect(militiaIn(run(s, 8).state, N1, NE1)).toHaveLength(4);
  });
});

describe('FR-1199 the game marker', () => {
  it('FR-1199 a game begun without it (every game begun before T1, FR-1272) never regrows militia', () => {
    const plain = newGame({ seed: 1, world: 'continent' });
    expect(plain.militiaRegrowth).toBeUndefined();
    expect(continent().militiaRegrowth).toBe(true);
    const s = cutMilitia(plain, N1, NE1, 1);
    expect(militiaIn(run(s, 8).state, N1, NE1)).toHaveLength(1);
  });

  it('FR-1199 a save keeps the marker and a replay rebuilds the game with it; a game without it replays without it', () => {
    const store = createGameStore({ seed: 5 });
    store.getState().startNewGame({ seed: 5, world: 'continent', militiaRegrowth: true });
    store.getState().advanceTurn();
    store.getState().advanceTurn();
    expect(store.getState().game.militiaRegrowth).toBe(true);
    const raw = serializeSave(saveOf(store.getState()));
    const slot = readSave({ getItem: () => raw });
    expect(slot.kind).toBe('usable');
    if (slot.kind !== 'usable') return;
    expect(slot.save.game.militiaRegrowth).toBe(true);
    expect(slot.save.game).toEqual(store.getState().game);
    expect(replaySession(slot.save)).toEqual(store.getState().game);
    expect(replaySession(store.getState()).militiaRegrowth).toBe(true);

    // a marker that is not `true` is dropped on reading; a game begun without it replays without it
    const tampered = JSON.parse(raw);
    tampered.game.militiaRegrowth = 'yes';
    const dropped = readSave({ getItem: () => JSON.stringify(tampered) });
    expect(dropped.kind === 'usable' && dropped.save.game.militiaRegrowth).toBeUndefined();
    const plain = createGameStore({ seed: 5 });
    plain.getState().startNewGame({ seed: 5, world: 'continent', militiaRegrowth: false }); // T1 (FR-1270): New game is marked unless asked off
    plain.getState().advanceTurn();
    expect(replaySession(plain.getState()).militiaRegrowth).toBeUndefined();
  });
});

describe('FR-1270 New game regrows militia (T1)', () => {
  it('FR-1270 the store\'s first game and New game are marked; New game\'s settings may turn it off', () => {
    const store = createGameStore({ seed: 5 });
    expect(store.getState().game.militiaRegrowth).toBe(true);
    store.getState().startNewGame();
    expect(store.getState().game.militiaRegrowth).toBe(true);
    store.getState().startNewGame({ seed: 3, world: 'continent' });
    expect(store.getState().game.militiaRegrowth).toBe(true);
    store.getState().startNewGame({ seed: 3, world: 'continent', militiaRegrowth: false });
    expect(store.getState().game.militiaRegrowth).toBeUndefined();
  });

  it('FR-1270 a New game regrows a province short of its quota on turn 8', () => {
    const store = createGameStore({ seed: 5 });
    store.getState().startNewGame({ seed: 5, world: 'continent' });
    const s = cutMilitia(store.getState().game, N1, NE1, 1);
    const { state, events } = run(s, 8);
    expect(militiaIn(state, N1, NE1)).toHaveLength(2);
    expect(events.some(e => e.type === 'militia-regrown' && e.nationId === N1)).toBe(true);
  });
});

describe('FR-1272 older games keep their rules', () => {
  it('FR-1272 a save begun before T1 (no marker) loads, plays to turn 9 and replays without regrowing militia', () => {
    // A game begun before T1: New game had no marker (FR-1199)
    const old = createGameStore({ game: newGame({ seed: 5, world: 'continent', landEdition: 1 }) });
    expect(old.getState().game.militiaRegrowth).toBeUndefined();
    old.getState().advanceTurn();
    const raw = serializeSave(saveOf(old.getState()));
    const slot = readSave({ getItem: () => raw });
    expect(slot.kind).toBe('usable');
    if (slot.kind !== 'usable') return;
    // loading the save (the app's start with a saved slot) keeps it unmarked
    const loaded = createGameStore({ game: slot.save.game });
    expect(loaded.getState().game.militiaRegrowth).toBeUndefined();
    // continue to turn 9 with a province short of its quota: the turn-8 step regrows nothing (marked, it would)
    const playTo9 = (start: GameState) => {
      const regrown: GameEvent[] = [];
      let s = cutMilitia(start, N1, NE1, 1);
      while (s.turn <= 8) {
        const result = resolveTurn(s, {}, s.seed);
        regrown.push(...result.events.filter(e => e.type === 'militia-regrown'));
        s = result.state;
      }
      return { s, regrown };
    };
    const { s, regrown } = playTo9(slot.save.game);
    expect(s.turn).toBe(9);
    expect(s.militiaRegrowth).toBeUndefined();
    expect(regrown).toEqual([]);
    expect(militiaIn(s, N1, NE1)).toHaveLength(1);
    const marked = playTo9({ ...slot.save.game, militiaRegrowth: true });
    expect(marked.regrown.map(e => e.type === 'militia-regrown' && e.nationId)).toContain(N1);
    expect(militiaIn(marked.s, N1, NE1)).toHaveLength(2);
    expect(replaySession(slot.save).militiaRegrowth).toBeUndefined();
    expect(replaySession(slot.save)).toEqual(slot.save.game);
  });
});

describe('FR-1198 rules revision "j10" keeps old turns unchanged', () => {
  it('FR-1198 "j10" is appended last; a province map settles under it, two islands keeps "m18d"', () => {
    expect(RULES_REVISIONS.slice(-6)).toEqual(['j10', 'j4', 'j18', 'j21', 'j25', 'sqn']); // FR-1231: "j4" after it; FR-1245: "j18" after that; FR-1266: "j21"; FR-1273: "j25"
    const s = newGame({ seed: 1, world: 'continent' });
    expect(settlementRevision(s)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(resolveTurn(s, {}, s.seed).state.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(settlementRevision(newGame({ seed: 1, world: 'two-islands' }))).toBe('m18d');
  });

  it('FR-1198 a turn replayed under "j11" regrows nothing; two islands (no provinces) never does', () => {
    const s = cutMilitia(continent(), N1, NE1, 1);
    const old = run(s, 8, 'j11');
    expect(militiaIn(old.state, N1, NE1)).toHaveLength(1);
    expect(old.events).toEqual([]);
    expect(militiaIn(run(s, 8, 'j10').state, N1, NE1)).toHaveLength(2);
    const v1 = newGame({ seed: 1, world: 'two-islands' });
    expect(run(v1, 8).state.armies).toEqual(v1.armies);
  });
});
