// D7 (roadmap "Living minor markets"; decision Q-02, card Q128 "Build with the tuning"): a Minor Nation's market grows and
// answers the price, in a game begun with living minors (`GameState.livingMinors`). FR-1005 the marker is the game's own,
// kept by saves and replays; FR-1006 each minor grows with the turn, its trade with the Great Powers and their developed
// land there; FR-1007 its offers and FR-1008 its demand grow with it and answer the board price; FR-1009 its supply and
// demand move the price step; FR-1011 the switch (off: BACKLOG T-031); FR-1013 the levels' start with it. The numbers
// are written out here, not read from the engine's tables (gaps.md C6).
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tradeSystem } from '@/engine/systems/tradeSystem';
import { createTurnContext } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { createTurnRng } from '@/engine/rng';
import { marketOf, nextPrices } from '@/engine/market/market';
import { minorDemand, minorMarketPressure, minorOffers } from '@/engine/market/partners';
import { growthFactor, withMinorGrowth } from '@/engine/market/minorMarkets';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { pairKey, relationOf } from '@/engine/diplomacy/relations';
import { yieldOf } from '@/engine/map/mapHelpers';
import { START_PRICES } from '@/definisions/marketPrices';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import type { GameState } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { ResourceType } from '@/types/Resource';
import { deepFreeze, N1, N2, setPair, tileAt } from './fixtures';
import { runGame } from './sim/harness';

const ARVELIA = 'minor-1';
const MINORS = ['minor-1', 'minor-2', 'minor-3', 'minor-4'];
/** Arvelia's coal in the mountains beside its capital (land edition 1). */
const ARVELIA_COAL = '12-3';

/** The continent of FR-183's list (land edition 1), begun with living minors or before D7. */
const continent = (livingMinors = true): GameState => newGame({ seed: 1, world: 'continent', livingMinors });
const grown = (s: GameState, minorId: string, growth: number): GameState =>
  ({ ...s, minorNations: s.minorNations.map(m => (m.id === minorId ? { ...m, growth } : m)) });
const priced = (s: GameState, prices: Partial<Record<TradeCommodity, number>>): GameState =>
  ({ ...s, market: { ...marketOf(s), prices: { ...marketOf(s).prices, ...prices } } });
const growthOfAll = (s: GameState) => s.minorNations.map(m => m.growth);
/** The trade phase alone. */
const trade = (s: GameState): GameState => tradeSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: () => {} }));
/** FR-634: `holderId` holds the minor's tile at `level` (as a purchase settled on turn 1 leaves it). */
function hold(state: GameState, tileId: string, holderId: string, level: number, minorId = ARVELIA): GameState {
  const tile = tileAt(state, tileId);
  const s: GameState = { ...state, map: { ...state.map, tiles: state.map.tiles.map(row => row.map(t => (t.id === tileId ? { ...t, resource: { ...tile.resource!, level } } : t))) } };
  return { ...s, overseasLand: { ...s.overseasLand, [tileId]: { tileId, holderId, minorId, turn: 1, price: 2000 } } };
}
const ordered = (state: GameState, ...orders: Order[]): GameState =>
  orders.reduce((s, order) => {
    const { state: next, result } = tryApplyOrder(s, order);
    expect({ order, result }).toEqual({ order, result: { ok: true } });
    return next;
  }, state);

describe('FR-1005 living minors are the game\'s own marker', () => {
  it('FR-1005 newGame marks a game begun with living minors; otherwise the state has no marker, and the marker changes nothing else of the start', () => {
    expect(continent().livingMinors).toBe(true);
    expect('livingMinors' in continent(false)).toBe(false);
    expect({ ...newGame({ seed: 1, world: 'continent', landEdition: 5, livingMinors: true }), livingMinors: undefined })
      .toEqual({ ...newGame({ seed: 1, world: 'continent', landEdition: 5 }), livingMinors: undefined });
    // a new game's minors carry no growth: it is 0 until the first trade phase
    expect(growthOfAll(continent())).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('FR-1005 a game begun with living minors replays with them (the minors grown alike); one begun before D7 without them', () => {
    for (const livingMinors of [true, false]) {
      const store = createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5, livingMinors }) });
      store.getState().advanceTurn();
      store.getState().advanceTurn();
      const { game } = store.getState();
      expect(game.livingMinors).toBe(livingMinors ? true : undefined);
      expect(growthOfAll(game).every(g => (livingMinors ? (g ?? 0) >= 2 : g === undefined))).toBe(true);
      expect(replaySession(store.getState())).toEqual(game);
    }
  });

  it('FR-1005 reading a save keeps livingMinors only when it is true', () => {
    const store = createGameStore({ game: newGame({ seed: 3, world: 'continent', landEdition: 5, livingMinors: true }) });
    store.getState().advanceTurn();
    const save = saveOf(store.getState());
    const read = (livingMinors: unknown) => {
      const slot = readSave({ getItem: () => serializeSave({ ...save, game: { ...save.game, livingMinors } as typeof save.game }) });
      if (slot.kind !== 'usable') throw new Error('the save must load');
      return slot.save;
    };
    for (const odd of [false, 'yes', 1]) expect(read(odd).game.livingMinors, String(odd)).toBeUndefined();
    expect(read(true).game.livingMinors).toBe(true);
  });

  // FR-1011: the switch stays off while a protected floor misses with it on (FR-247's no-pay bound; BACKLOG T-031)
  it('FR-1011 the app\'s New game and the sim harness leave living minors off until the switch; a New game may ask for them', () => {
    const app = createGameStore({});
    expect(app.getState().game.livingMinors).toBeUndefined();
    app.getState().startNewGame({ difficulty: 'hard', world: 'continent', seed: 3 });
    expect(app.getState().game.livingMinors).toBeUndefined();
    app.getState().startNewGame({ world: 'continent', seed: 3, livingMinors: true });
    expect(app.getState().game.livingMinors).toBe(true);
    expect(runGame({ seed: 1, human: 'idle', turns: 1 }).final.livingMinors).toBeUndefined();
    expect(runGame({ seed: 1, human: 'idle', turns: 1, livingMinors: true }).final.livingMinors).toBe(true);
  });
});

describe('FR-1006 each minor grows with the turn, its trade and the land developed there', () => {
  it('FR-1006 the growth factor is 1 + min(growth, 200) / 200: 1 at the start, 1.5 at 100 points, at most 2', () => {
    expect([undefined, 0, 50, 100, 200, 350].map(growth => growthFactor({ growth }))).toEqual([1, 1, 1.25, 1.5, 2, 2]);
  });

  it('FR-1006 a trade phase with no deal adds 1 point to every minor; a game begun before D7 adds none', () => {
    expect(growthOfAll(trade(continent()))).toEqual([1, 1, 1, 1]);
    expect(trade(continent(false)).minorNations).toEqual(continent(false).minorNations);
    // pure: the input is not changed
    expect(() => trade(deepFreeze(continent()))).not.toThrow();
  });

  it('FR-1006 a unit sold to or bought from a Great Power adds a point: Testland buys 3 coal of Arvelia, Arvelia grows by 4', () => {
    const s = ordered(setPair(continent(), N1, ARVELIA, { consulates: [N1] }), { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 3 });
    const after = trade(s);
    expect(growthOfAll(after)).toEqual([4, 1, 1, 1]);
  });

  it('FR-1006 a unit a turn of land a Great Power developed there adds a point: Arvelia\'s coal held at level 2', () => {
    const s = hold(continent(), ARVELIA_COAL, N1, 2);
    const units = yieldOf(tileAt(s, ARVELIA_COAL));
    expect(units).toBeGreaterThan(0);
    expect(growthOfAll(withMinorGrowth(s, new Map()))).toEqual([1 + units, 1, 1, 1]);
    // the land counts only while it is the minor's: a holding on another country's tile adds nothing
    expect(growthOfAll(withMinorGrowth(hold(continent(), ARVELIA_COAL, N1, 2, 'minor-2'), new Map()))).toEqual([1, 1, 1, 1]);
  });

  it('FR-1006 over 5 turns without trade every minor reaches 5 points (End Turn, no order)', () => {
    let s = continent();
    for (let turn = 0; turn < 5; turn++) s = resolveTurn(s, {}, s.seed).state;
    expect(growthOfAll(s)).toEqual([5, 5, 5, 5]);
  });
});

describe('FR-1007 FR-1008 the minors\' offers and demand grow and answer the board price', () => {
  it('FR-1007 at the start the offers are FR-183\'s; at 100 points Arvelia offers 1.5 times as much, rounded', () => {
    expect(MINORS.map(m => minorOffers(continent(), m))).toEqual(MINORS.map(m => minorOffers(continent(false), m)));
    expect(minorOffers(continent(), ARVELIA)).toEqual({ timber: 4, coal: 3, ironOre: 2, cotton: 1, horses: 1 });
    expect(minorOffers(grown(continent(), ARVELIA, 100), ARVELIA)).toEqual({ timber: 6, coal: 5, ironOre: 3, cotton: 2, horses: 2 });
    expect(minorOffers(grown(continent(), ARVELIA, 200), ARVELIA)).toEqual({ timber: 8, coal: 6, ironOre: 4, cotton: 2, horses: 2 });
    // a game begun before D7 keeps FR-183's offer whatever its state holds
    expect(minorOffers(grown(continent(false), ARVELIA, 200), ARVELIA)).toEqual({ timber: 4, coal: 3, ironOre: 2, cotton: 1, horses: 1 });
  });

  it('FR-1007 a minor offers P / P0 times as much, between 0.5 and 1.5: coal at 1.5x, 2x and 0.5x its start price', () => {
    const coalAt = (ratio: number) => minorOffers(priced(continent(), { coal: START_PRICES.coal * ratio }), ARVELIA).coal;
    expect([coalAt(1.5), coalAt(2), coalAt(0.5), coalAt(0.4)]).toEqual([5, 5, 2, 2]);
    expect(minorOffers(priced(continent(false), { coal: START_PRICES.coal * 2 }), ARVELIA).coal).toBe(3);
  });

  it('FR-1007 the units of land a Great Power developed there join the offer as they are, not grown', () => {
    const s = hold(grown(continent(), ARVELIA, 200), ARVELIA_COAL, N1, 2);
    const developed = yieldOf(tileAt(s, ARVELIA_COAL));
    // Arvelia's other 2 coal tiles at twice the size, and the held tile's units
    expect(minorOffers(s, ARVELIA).coal).toBe(2 * 2 + developed);
  });

  it('FR-1008 at the start every minor wants 2 clothing, furniture and hardware; at 200 points 4; P0 / P times as much at another price', () => {
    for (const m of MINORS) expect(minorDemand(continent(), m)).toEqual({ clothing: 2, furniture: 2, hardware: 2 });
    expect(minorDemand(grown(continent(), ARVELIA, 200), ARVELIA)).toEqual({ clothing: 4, furniture: 4, hardware: 4 });
    expect(minorDemand(priced(continent(), { clothing: START_PRICES.clothing * 2 }), ARVELIA).clothing).toBe(1);
    expect(minorDemand(priced(continent(), { clothing: START_PRICES.clothing / 2 }), ARVELIA).clothing).toBe(3);
    expect(minorDemand(grown(continent(false), ARVELIA, 200), ARVELIA)).toEqual({ clothing: 2, furniture: 2, hardware: 2 });
    expect(minorDemand(continent(), 'minor-9')).toEqual({});
  });
});

describe('FR-1009 the minors\' supply and demand move the price step', () => {
  it('FR-1009 the pressure is none at the start; at 100 points Arvelia wants 1 more of each good and offers half its land count more', () => {
    expect(minorMarketPressure(continent())).toEqual({});
    expect(minorMarketPressure(grown(continent(false), ARVELIA, 100))).toEqual({});
    expect(minorMarketPressure(grown(continent(), ARVELIA, 100))).toEqual({
      timber: -2, coal: -1.5, ironOre: -1, cotton: -0.5, horses: -0.5, clothing: 1, furniture: 1, hardware: 1,
    });
  });

  it('FR-1009 a unit of pressure moves the price as a unit bought (FR-243), with the same draws', () => {
    const rng = () => createTurnRng(1, 2);
    expect(nextPrices(START_PRICES, {}, {}, rng(), { clothing: 1, timber: -2 }))
      .toEqual(nextPrices(START_PRICES, { timber: 2 }, { clothing: 1 }, rng()));
    expect(nextPrices(START_PRICES, {}, {}, rng(), {})).toEqual(nextPrices(START_PRICES, {}, {}, rng()));
  });

  it('FR-1009 a trade phase at the start gives the prices of a game begun before D7; grown, goods rise and timber falls against them', () => {
    expect(marketOf(trade(continent())).prices).toEqual(marketOf(trade(continent(false))).prices);
    const living = marketOf(trade(grown(continent(), ARVELIA, 200))).prices;
    const fixed = marketOf(trade(grown(continent(false), ARVELIA, 200))).prices;
    expect(living.clothing).toBeGreaterThan(fixed.clothing);
    expect(living.hardware).toBeGreaterThan(fixed.hardware);
    expect(living.timber).toBeLessThan(fixed.timber);
  });
});

describe('FR-1013 the levels\' start with living minors', () => {
  const points = (s: GameState) => s.minorNations.map(m => relationOf(s, N2, m.id)?.points);
  const start = (difficulty: 'easy' | 'normal' | 'hard', options: { livingMinors?: boolean; researchGates?: boolean } = {}) =>
    newGame({ seed: 1, world: 'continent', landEdition: 5, difficulty, levelStart: true, ...options });
  it('FR-1013 the computer begins with Easy 4 and Hard 17 more points with every minor; Normal none; the research rules keep theirs', () => {
    expect(points(start('easy', { livingMinors: true }))).toEqual([34, 34, 34, 34]);
    expect(points(start('hard', { livingMinors: true }))).toEqual([47, 47, 47, 47]);
    expect(points(start('normal', { livingMinors: true }))).toEqual([30, 30, 30, 30]);
    expect(start('normal', { livingMinors: true }).levelStart).toBeUndefined();
    // without living minors as before D7 (FR-944: Hard 12, Easy none); under the research rules FR-1004's 8
    expect(points(start('hard'))).toEqual([42, 42, 42, 42]);
    expect(points(start('easy'))).toEqual([30, 30, 30, 30]);
    expect(points(start('hard', { livingMinors: true, researchGates: true }))).toEqual([38, 38, 38, 38]);
    // the human's own relations are the plain start's
    const pair = (s: GameState) => s.diplomacy[pairKey(N1, ARVELIA)].points;
    expect(pair(start('hard', { livingMinors: true }))).toBe(pair(start('hard')));
  });
});
