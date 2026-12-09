// D3 (roadmap "Computer alliances and diplomacy", FR-1024 to FR-1030; BACKLOG T-008, T-014): the scripted Great Power
// offers an alliance against a common threat (rules 07 section 7.2, rules 10 section 1: "the AI offers one when it feels
// threatened"), asks a minor at dark green where it holds an embassy to join its empire (FR-740) and takes an invaded
// pact partner under its protection when at peace and as strong as the aggressor (FR-742). Each is a knob of the
// level's row (computerSettings.ts `overtures`); the computer before tuning (`BEFORE_TUNING`, a person's nation planned
// by the script, FR-943) has them all off. The intervention is an answer read while a turn resolves, so it needs a game
// begun with D3's answers (`computerDiplomacy`, FR-1028); an older save replays as it was played (FR-1030).
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { allianceOffer, commonThreat, joinEmpireOrders } from '@/engine/ai/scriptedAlliances';
import { BEFORE_TUNING, COMPUTER_SETTINGS, computerSettings } from '@/engine/ai/computerSettings';
import { acceptsIntervention } from '@/engine/diplomacy/scriptedAnswers';
import { militaryStrength } from '@/engine/diplomacy/queries';
import { pairKey } from '@/engine/diplomacy/relations';
import { diplomacySystem } from '@/engine/systems/diplomacySystem';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { addIntent } from '@/engine/turn/intents';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { tryApplyOrder } from '@/engine/orders/apply';
import { transferProvince } from '@/engine/world/provinces';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { CURRENT_LAND_EDITION } from '@/types/World';
import type { Order } from '@/engine/orders/Order';
import type { Difficulty, GameState } from '@/types/GameState';
import type { PairDiplomacy } from '@/types/Diplomacy';
import { deepFreeze, N1, N2, setPair } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, NE2, NW1, SE2, SW1 } from './armyFixtures';

const N3 = 'nation-3';
const N4 = 'nation-4';
const at = (s: GameState, difficulty: Difficulty): GameState => ({ ...s, difficulty });
const pair = (s: GameState, a: string, b: string): PairDiplomacy => s.diplomacy[pairKey(a, b)];
const marked = (s: GameState): GameState => ({ ...s, computerDiplomacy: true });

/**
 * The continent with a third Great Power, Carthia (scripted, a copy of Valdoria), holding Valdoria North-East, with the
 * start relations of the other two (40 points, level 4) and Valdoria's with the minors. Testland (the person's) holds
 * Arvelia's province, on Valdoria's border, and is the strongest: 6 more Regulars in its South-West.
 */
function threePowers(difficulty: Difficulty = 'normal', controller: 'human' | 'scripted' = 'scripted'): GameState {
  const s = newGame({ seed: 1, world: 'continent' });
  const valdoria = s.nations.find(n => n.id === N2)!;
  const diplomacy = { ...s.diplomacy };
  const gp = s.diplomacy[pairKey(N1, N2)];
  diplomacy[pairKey(N1, N3)] = { ...gp };
  diplomacy[pairKey(N2, N3)] = { ...gp };
  for (const m of s.minorNations) diplomacy[pairKey(N3, m.id)] = { ...s.diplomacy[pairKey(N2, m.id)] };
  const three = transferProvince(transferProvince({ ...s, nations: [...s.nations, { ...valdoria, id: N3, name: 'Carthia', colorSlot: 3, controller }], diplomacy }, NE2, N3), ARVELIA_P, N1);
  const armies = three.armies.map(a => (a.provinceId === NE2 && a.ownerId === N2 ? { ...a, ownerId: N3 } : a));
  return at(addRegiments({ ...three, armies }, N1, SW1, Array(6).fill('regulars')), difficulty);
}

const alliance = (nationId: string, targetId: string): Order => ({ kind: 'proposeOverture', nationId, overture: 'alliance', targetId });

function phase(s: GameState): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const state = diplomacySystem(deepFreeze(s), createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e) }));
  return { state, events };
}

describe('FR-1024 FR-1025 an alliance offered against a common threat', () => {
  it('FR-1024 Testland outguns Valdoria and Carthia and borders Valdoria: each scripted power offers the other an alliance at level 4 (Normal)', () => {
    const s = threePowers();
    expect(militaryStrength(s, N1)).toBeGreaterThan(militaryStrength(s, N2));
    expect(commonThreat(s, N2, N3)).toBe(N1);
    expect(allianceOffer(s, N2)).toEqual(alliance(N2, N3));
    expect(allianceOffer(s, N3)).toEqual(alliance(N3, N2));
    // Planned by the scripted player, and both offers meet in one End Turn (FR-166: two offers agree at once)
    expect(scriptedPlayer(s, N2)).toContainEqual(alliance(N2, N3));
    const { state } = resolveTurn(s, { [N2]: scriptedPlayer(s, N2), [N3]: scriptedPlayer(s, N3) }, s.seed);
    expect(pair(state, N2, N3).alliance).toBe(true);
  });

  it('FR-1024 no offer once the allies outweigh the threat, without a stronger rival, or below the level\'s relation', () => {
    const allied = setPair(threePowers(), N2, N3, { alliance: true });
    expect(allianceOffer(allied, N2)).toBeUndefined();
    // One alliance each: none while it has an ally, none to a power that has one (Carthia allied with Testland)
    const taken = setPair(threePowers(), N1, N3, { alliance: true });
    expect(allianceOffer(taken, N2)).toBeUndefined();
    const balanced = addRegiments(threePowers(), N2, 'province-nation-2-sw', Array(12).fill('regulars'));
    expect(commonThreat(balanced, N2, N3)).toBeUndefined();
    expect(allianceOffer(balanced, N3)).toBeUndefined();
    const cool = setPair(threePowers(), N2, N3, { points: 39 });
    expect(allianceOffer(cool, N2)).toBeUndefined();
    // Hard offers from level 3
    expect(allianceOffer(at(cool, 'hard'), N2)).toEqual(alliance(N2, N3));
  });

  it('FR-1024 offers between computers are mutual: with a fourth scripted power Valdoria and Carthia pair up, Ruthia waits', () => {
    const three = threePowers();
    const diplomacy = { ...three.diplomacy };
    for (const n of three.nations) diplomacy[pairKey(n.id, N4)] = { ...three.diplomacy[pairKey(N2, N3)] };
    for (const m of three.minorNations) diplomacy[pairKey(N4, m.id)] = { ...three.diplomacy[pairKey(N3, m.id)] };
    const carthia = three.nations.find(n => n.id === N3)!;
    const s = transferProvince({ ...three, nations: [...three.nations, { ...carthia, id: N4, name: 'Ruthia', colorSlot: 4 }], diplomacy }, SE2, N4);
    expect(commonThreat(s, N4, N2)).toBe(N1);
    expect([allianceOffer(s, N2), allianceOffer(s, N3), allianceOffer(s, N4)]).toEqual([alliance(N2, N3), alliance(N3, N2), undefined]);
    const orders = Object.fromEntries([N2, N3, N4].map(id => [id, scriptedPlayer(s, id)]));
    const { state, events } = resolveTurn(s, orders, s.seed);
    expect([pair(state, N2, N3).alliance, pair(state, N2, N4).alliance, pair(state, N3, N4).alliance]).toEqual([true, false, false]);
    expect(events.filter(e => e.type === 'overture-refused')).toEqual([]);
  });

  it('FR-1024 a stronger Great Power on the border of neither is no threat', () => {
    const s = threePowers();
    const away = transferProvince(s, ARVELIA_P, ARVELIA);
    expect(commonThreat(away, N2, N3)).toBeUndefined();
    expect(allianceOffer(away, N2)).toBeUndefined();
  });

  it('FR-1024 a Great Power at war with both of them is their common threat whatever its strength', () => {
    const s = setPair(setPair(threePowers(), N1, N2, { war: { aggressors: [N1], since: 1 } }), N1, N3, { war: { aggressors: [N1], since: 1 } });
    const weak = { ...s, armies: s.armies.filter(a => a.ownerId !== N1) };
    expect(commonThreat(weak, N2, N3)).toBe(N1);
  });

  it('FR-1029 Easy offers no alliance, nor does a person\'s nation the script plans (BEFORE_TUNING)', () => {
    expect(allianceOffer(threePowers('easy'), N2)).toBeUndefined();
    expect(allianceOffer({ ...threePowers('normal', 'human'), turn: 6 }, N2)).toEqual(alliance(N2, N3));
    expect(computerSettings(threePowers('normal', 'human'), N3)).toBe(BEFORE_TUNING);
    expect(allianceOffer(threePowers('normal', 'human'), N3)).toBeUndefined();
  });

  it('FR-1025 to a person\'s Great Power the offer is a proposal, made once every `diplomacy.offerAgainTurns` turns (Normal 6)', () => {
    // Carthia (scripted) is now the strongest; Testland is a person's
    let s = addRegiments(threePowers(), N3, NE2, Array(12).fill('regulars'));
    s = { ...s, armies: s.armies.filter(a => !(a.ownerId === N1 && a.provinceId === SW1)) };
    expect(commonThreat(s, N2, N1)).toBe(N3);
    expect(allianceOffer({ ...s, turn: 5 }, N2)).toBeUndefined();
    expect(allianceOffer({ ...s, turn: 6 }, N2)).toEqual(alliance(N2, N1));
    const { state, events } = phase(addIntent({ ...s, turn: 6 }, { kind: 'alliance', nationId: N2, targetId: N1, cost: 0 }));
    expect(state.proposals).toContainEqual(expect.objectContaining({ fromId: N2, toId: N1, kind: 'alliance' }));
    expect(events).toContainEqual(expect.objectContaining({ type: 'proposal-received', nationId: N1, fromId: N2, kind: 'alliance' }));
  });

  it('FR-1024 a scripted power it would not be wanted by gets no offer: none while that power is not threatened by the same rival', () => {
    // Carthia is now stronger than Testland: Testland threatens Valdoria only
    const s = addRegiments(threePowers(), N3, NE2, Array(12).fill('regulars'));
    expect(commonThreat(s, N2, N3)).toBeUndefined();
    expect(allianceOffer(s, N2)).not.toEqual(alliance(N2, N3));
  });
});

describe('FR-1026 Join the Empire asked of a minor at dark green', () => {
  const embassyAt = (s: GameState, points: number) => setPair(s, N2, ARVELIA, { consulates: [N2], embassies: [N2], points });
  const empire: Order = { kind: 'proposeOverture', nationId: N2, overture: 'empire', targetId: ARVELIA };

  it('FR-1026 Normal and Hard ask a free minor where they hold an embassy at 80 points; the End Turn makes it their colony', () => {
    const s = embassyAt(newGame({ seed: 1, world: 'continent' }), 80);
    expect(joinEmpireOrders(s, N2)).toEqual([empire]);
    expect(joinEmpireOrders(at(s, 'hard'), N2)).toEqual([empire]);
    expect(scriptedPlayer(s, N2)).toContainEqual(empire);
    const { state, events } = resolveTurn(s, { [N2]: scriptedPlayer(s, N2) }, s.seed);
    expect(state.minorNations.find(m => m.id === ARVELIA)!.colonyOf).toBe(N2);
    expect(events).toContainEqual({ type: 'minor-colonised', nationId: N2, minorId: ARVELIA, how: 'joined' });
  });

  it('FR-1026 none below dark green, without its embassy, at war, on Easy or for a person\'s nation', () => {
    const s = newGame({ seed: 1, world: 'continent' });
    expect(joinEmpireOrders(embassyAt(s, 79), N2)).toEqual([]);
    expect(joinEmpireOrders(setPair(s, N2, ARVELIA, { points: 85 }), N2)).toEqual([]);
    expect(joinEmpireOrders(setPair(embassyAt(s, 85), N2, ARVELIA, { war: { aggressors: [N2], since: 1 } }), N2)).toEqual([]);
    expect(joinEmpireOrders(at(embassyAt(s, 85), 'easy'), N2)).toEqual([]);
    expect(joinEmpireOrders(setPair(s, N1, ARVELIA, { consulates: [N1], embassies: [N1], points: 85 }), N1)).toEqual([]);
  });
});

describe('FR-1027 FR-1028 the intervention for an invaded pact partner', () => {
  /** Valdoria's pact with Arvelia; Testland (the person's) declares war on Arvelia. */
  const invaded = (s: GameState) => addIntent(setPair(s, N2, ARVELIA, { consulates: [N2], embassies: [N2], pact: true, points: 50 }),
    { kind: 'war', nationId: N1, targetId: ARVELIA, cost: 0 });
  const plain = () => newGame({ seed: 1, world: 'continent' });

  it('FR-1027 in a game begun with D3\'s answers Normal intervenes at peace and at least as strong: Arvelia its colony, at war with Testland', () => {
    const s = marked(plain());
    expect(militaryStrength(s, N2)).toBe(militaryStrength(s, N1));
    expect(acceptsIntervention(s, N2, ARVELIA, N1)).toBe(true);
    const { state, events } = phase(invaded(s));
    expect(state.minorNations.find(m => m.id === ARVELIA)!.colonyOf).toBe(N2);
    expect(pair(state, N1, N2).war).toEqual({ aggressors: [N2], since: 2 });
    expect(events).toContainEqual({ type: 'minor-colonised', nationId: N2, minorId: ARVELIA, how: 'intervention' });
  });

  it('FR-1027 it declines when weaker than the aggressor, at war with anyone, allied with the aggressor, or on Easy', () => {
    const s = marked(plain());
    expect(acceptsIntervention(addRegiments(s, N1, NW1, ['regulars']), N2, ARVELIA, N1)).toBe(false);
    expect(acceptsIntervention(setPair(s, N2, 'minor-3', { war: { aggressors: [N2], since: 1 } }), N2, ARVELIA, N1)).toBe(false);
    expect(acceptsIntervention(setPair(s, N1, N2, { alliance: true }), N2, ARVELIA, N1)).toBe(false);
    expect(acceptsIntervention(at(s, 'easy'), N2, ARVELIA, N1)).toBe(false);
    expect(acceptsIntervention(at(s, 'hard'), N2, ARVELIA, N1)).toBe(true);
  });

  it('FR-1028 FR-742 a game begun before D3 (no marker) keeps declining, so its turns resolve as they did', () => {
    const s = plain();
    expect(s.computerDiplomacy).toBeUndefined();
    expect(acceptsIntervention(s, N2, ARVELIA, N1)).toBe(false);
    const { state } = phase(invaded(s));
    expect(state.minorNations.find(m => m.id === ARVELIA)!.colonyOf).toBeUndefined();
    expect(pair(state, N1, N2).war).toBeUndefined();
  });

  it('FR-1028 newGame marks a game begun with D3\'s answers; a save keeps the mark only when true and replays with it', () => {
    expect(newGame({ seed: 1, world: 'continent', computerDiplomacy: true }).computerDiplomacy).toBe(true);
    expect(newGame({ seed: 1, world: 'continent', computerDiplomacy: false })).toEqual(newGame({ seed: 1, world: 'continent' }));
    const store = createGameStore();
    store.getState().startNewGame({ seed: 3, world: 'continent' });
    expect(store.getState().game.computerDiplomacy).toBe(true);
    store.getState().advanceTurn();
    const slot = readSave({ getItem: () => serializeSave(saveOf(store.getState())) });
    if (slot.kind !== 'usable') throw new Error('the save must load');
    expect(slot.save.game.computerDiplomacy).toBe(true);
    expect(replaySession(slot.save)).toEqual(store.getState().game);
    const odd = JSON.parse(serializeSave(saveOf(store.getState())));
    odd.game.computerDiplomacy = 'yes';
    const read = readSave({ getItem: () => JSON.stringify(odd) });
    if (read.kind !== 'usable') throw new Error('the save must load');
    expect(read.save.game.computerDiplomacy).toBeUndefined();
  });
});

describe('FR-1029 D3\'s knobs per level', () => {
  it('FR-1029 BEFORE_TUNING and Easy never; Normal level 4, Join, intervention at equal strength; Hard level 3, Join, at equal strength', () => {
    expect(BEFORE_TUNING.overtures).toEqual({ threatAllianceLevel: Infinity, joinEmpire: false, interveneStrength: Infinity });
    expect(COMPUTER_SETTINGS.easy.overtures).toEqual(BEFORE_TUNING.overtures);
    expect(COMPUTER_SETTINGS.normal.overtures).toEqual({ threatAllianceLevel: 4, joinEmpire: true, interveneStrength: 1 });
    expect(COMPUTER_SETTINGS.hard.overtures).toEqual({ threatAllianceLevel: 3, joinEmpire: true, interveneStrength: 1 });
  });
});

describe('FR-1030 a save made before D3 replays unchanged', () => {
  it('FR-1030 a Normal game begun before D3 (no marker) replays from its order log to the same state under D3\'s row', () => {
    const store = createGameStore({ game: newGame({ seed: 2, world: 'continent', landEdition: CURRENT_LAND_EDITION }) });
    for (let i = 0; i < 12; i++) store.getState().advanceTurn();
    const old = store.getState();
    expect(old.game.computerDiplomacy).toBeUndefined();
    const slot = readSave({ getItem: () => serializeSave(saveOf(old)) });
    if (slot.kind !== 'usable') throw new Error('the save must load');
    expect(replaySession(slot.save)).toEqual(old.game);
  }, 20_000);
});

// Keeps the helper honest: an order the planner returns is valid in sequence (FR-016)
it('FR-1024 FR-1026 every overture the planner returns is accepted when applied', () => {
  const s = threePowers();
  for (const order of scriptedPlayer(s, N2)) expect(tryApplyOrder(s, order).result.ok || order.kind !== 'proposeOverture').toBe(true);
});
