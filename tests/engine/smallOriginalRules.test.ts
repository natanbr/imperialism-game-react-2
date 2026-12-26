// Roadmap R1 and R2 (gaps OC-12, 13, 20, 21, 23, 24, 25, 35, 36): the small rules of the original (FR-1560 to FR-1569).
// A rule on a switch is tested in a game begun with it and in one begun without; the levels measured with each rule are in
// docs/ai-tuning/BACKLOG.md (T-076 to T-080).
import { describe, expect, it } from 'vitest';
import { NEW_GAME_ORIGINAL_RULES, newGame } from '@/engine/newGame';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { accidentsOf, afterAccident, peasantsSystem } from '@/engine/systems/randomEventsSystem';
import { logisticsSystem } from '@/engine/systems/logisticsSystem';
import { capitalRingSystem } from '@/engine/systems/capitalRingSystem';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import { workSites } from '@/engine/orders/workSites';
import { largestOrder } from '@/engine/orders/industryOrders';
import { planProduction } from '@/engine/industry/productionPlan';
import { migrantCap } from '@/engine/industry/industryState';
import { minorOffers } from '@/engine/market/partners';
import { minorNationAt } from '@/engine/world/countries';
import { transferProvince } from '@/engine/world/provinces';
import { getAdjacentTiles } from '@/engine/map/mapHelpers';
import { pairKey } from '@/engine/diplomacy/relations';
import { hasOpenCredit } from '@/engine/credit/account';
import { START_PRICES } from '@/definisions/marketPrices';
import { foodForecast } from '@/engine/industry/foodForecast';
import { recipeEquations, equationText } from '@/components/city/buildingPopup';
import { productionCards } from '@/components/capital/capitalView';
import { clickCursors } from '@/hooks/tileClickOrders';
import { newsLines } from '@/components/gameText';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import type { GameSession } from '@/store/gameSlice';
import type { Order } from '@/engine/orders/Order';
import { ORIGINAL_RULES, type GameState, type OriginalRule } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { deepFreeze, emptyWarehouse, N1, N2, nationOf, setPair, setTechnologies, setTile, setTreasury, stockOf, tileAt, treasury } from './fixtures';
import { ARVELIA, SW2 } from './armyFixtures';

const begun = (...originalRules: OriginalRule[]): GameState => newGame({ seed: 1, world: 'continent', originalRules });
const order = (state: GameState, o: Order): GameState => {
  const { state: next, result } = tryApplyOrder(state, o);
  if (!result.ok) throw new Error(`${o.kind} refused: ${result.reason}`);
  return next;
};
const eventsOf = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const slotOf = (session: GameSession) => {
  const raw = serializeSave(saveOf(session, new Date('2026-12-26T00:00:00.000Z')));
  return readSave({ getItem: () => raw });
};
const PROSPECTOR = `worker-${N1}-1`;
const COAL = '12-3'; // Arvelia's coal hills (continent, seed 1)

describe('FR-1560 each small rule is a switch the game records', () => {
  it('FR-1560 a game begun without them has no marker and starts as before; the marker keeps the list\'s order', () => {
    expect(begun()).not.toHaveProperty('originalRules');
    expect(begun('minor-mines', 'open-credit').originalRules).toEqual(['open-credit', 'minor-mines']);
  });

  it('FR-1560 New game and the first game begin with the three rules that keep the levels and floors', () => {
    expect(NEW_GAME_ORIGINAL_RULES).toEqual(['open-credit', 'colony-prices', 'minor-mines', 'bank-warnings']);
    const store = createGameStore({ seed: 1 });
    expect(store.getState().game.originalRules).toEqual(NEW_GAME_ORIGINAL_RULES);
    store.getState().startNewGame({ seed: 2 });
    expect(store.getState().game.originalRules).toEqual(NEW_GAME_ORIGINAL_RULES);
  });

  it('FR-1560 the save replays with every rule; an unknown rule is dropped, a malformed list leaves no marker', () => {
    const store = createGameStore({ game: newGame({ seed: 5, world: 'continent', landEdition: CURRENT_LAND_EDITION, originalRules: ORIGINAL_RULES }) });
    for (let turn = 0; turn < 6; turn++) store.getState().advanceTurn();
    const session = store.getState();
    expect(session.game.turn).toBe(7);
    expect(replaySession(session)).toEqual(session.game);

    const plain = createGameStore({ game: newGame({ seed: 5, world: 'continent', landEdition: CURRENT_LAND_EDITION }) }).getState();
    const read = (originalRules: unknown) => {
      const slot = slotOf({ ...plain, game: { ...plain.game, originalRules: originalRules as never } });
      return slot.kind === 'usable' ? slot.save.game.originalRules : slot.kind;
    };
    expect(read(['minor-mines', 'no-such-rule'])).toEqual(['minor-mines']);
    expect(read([])).toBeUndefined();
    expect(read(7)).toBeUndefined();

    // The position an imported campaign replays from is cleaned the same way
    const slot = slotOf({ ...plain, replayBoundary: { turn: 1, appliedOrders: 0, checkpoint: { ...plain.game, originalRules: 7 as never } } });
    expect(slot.kind).toBe('usable');
    expect(slot.kind === 'usable' && slot.save.replayBoundary!.checkpoint).not.toHaveProperty('originalRules');
  });
});

describe('FR-1561 (OC-21) credit from the start', () => {
  it('FR-1561 the human\'s account is open at $200 on turn 1, the computer\'s is not; the save is valid', () => {
    const s = begun('open-credit');
    expect(nationOf(s, N1).creditAccount).toEqual({ limit: 200, saleReceipts: [] });
    expect(hasOpenCredit(nationOf(s, N2))).toBe(false);
    expect(nationOf(order(s, { kind: 'openCredit', nationId: N1 }), N1)).toEqual(nationOf(s, N1)); // nothing left to open
    const store = createGameStore({ game: newGame({ seed: 5, world: 'continent', landEdition: CURRENT_LAND_EDITION, originalRules: ['open-credit'] }) });
    const saved = () => slotOf(store.getState()).kind;
    expect(saved()).toBe('usable');
    for (let turn = 2; turn <= 8; turn++) {
      store.getState().advanceTurn();
      expect({ turn, saved: saved() }).toEqual({ turn, saved: 'usable' });
    }
  });
});

describe('FR-1562 (OC-23) a colony\'s price to its ruler', () => {
  /** Arvelia is Testland's colony; its coal is at `price` on the board, and Testland bids for one. */
  const buyFromColony = (price: number, rule?: OriginalRule, subsidised?: 'subsidised') => {
    let s = begun(...(rule ? [rule] : []));
    if (subsidised) s = setPair(s, N1, ARVELIA, { subsidies: { [N1]: 50 } });
    s = { ...setTreasury(s, N1, 50_000), minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
    s = { ...s, market: { ...s.market!, prices: { ...s.market!.prices, [ResourceType.Coal]: price } } };
    const { events } = resolveTurn(order(s, { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 1 }), {});
    return eventsOf(events, 'goods-bought').filter(e => e.nationId === N1 && e.commodity === ResourceType.Coal);
  };

  it('FR-1562 the ruler pays the start price where the board is dearer, the board\'s price where it is cheaper', () => {
    const start = START_PRICES[ResourceType.Coal];
    const [dear] = buyFromColony(start * 3, 'colony-prices');
    expect(dear).toMatchObject({ amount: 1, cost: start });
    const [before] = buyFromColony(start * 3);
    expect(before.cost).toBeGreaterThan(start * 2);
    const [cheap] = buyFromColony(Math.round(start / 2), 'colony-prices');
    expect(cheap.cost).toBeLessThan(start);
    // Whatever the subsidy: it changes neither price
    expect(buyFromColony(start * 3, 'colony-prices', 'subsidised')[0].cost).toBe(start);
    expect(buyFromColony(Math.round(start / 2), 'colony-prices', 'subsidised')[0].cost).toBe(cheap.cost);
  });
});

describe('FR-1563 (OC-35) the minors mine by hand', () => {
  const minorOre = (s: GameState) => s.map.tiles.flat().filter(t => minorNationAt(s, t) && (t.resource?.type === ResourceType.Coal || t.resource?.type === ResourceType.IronOre));

  it('FR-1563 their coal and iron start at level 0, nothing else changes, and they offer as many units as before', () => {
    const [before, after] = [begun(), begun('minor-mines')];
    expect(minorOre(before).some(t => t.resource!.level > 0)).toBe(true);
    expect(minorOre(after).map(t => t.resource!.level).filter(level => level > 0)).toEqual([]);
    expect(minorOre(after)).toHaveLength(minorOre(before).length);
    for (const minor of after.minorNations) expect(minorOffers(after, minor.id)).toEqual(minorOffers(before, minor.id));
    const others = (s: GameState) => s.map.tiles.flat().filter(t => !minorOre(s).includes(t));
    expect(others(after)).toEqual(others(before));
  });
});

describe('FR-1564 (OC-13) the capital\'s land rises with the inventions', () => {
  /** Testland's capital has a level 1 grain field beside it. */
  function grainBesideCapital(...rules: OriginalRule[]) {
    const s = begun(...rules);
    const capital = s.map.tiles.flat().find(t => t.cityId === nationOf(s, N1).cities[0])!;
    const field = getAdjacentTiles(s.map, capital.x, capital.y).find(t => t.ownerNationId === N1)!;
    return { fieldId: field.id, state: setTile(s, field.id, { resource: { type: ResourceType.Grain, level: 1, discovered: true } }) };
  }
  const run = (state: GameState) => {
    const events: GameEvent[] = [];
    return { state: capitalRingSystem(deepFreeze(state), createTurnContext({ turn: 1, emit: e => events.push(e) })), events };
  };

  it('FR-1564 steel plows raise the field to level 2 with no civilian; without the rule nothing rises', () => {
    const { state, fieldId } = grainBesideCapital('capital-ring');
    expect(tileAt(run(setTechnologies(state, N1, 'seedDrill')).state, fieldId).resource!.level).toBe(1);
    const ploughed = run(setTechnologies(state, N1, 'seedDrill', 'steelAndIronPlows'));
    expect(tileAt(ploughed.state, fieldId).resource!.level).toBe(2);
    expect(eventsOf(ploughed.events, 'development-completed')).toContainEqual({ type: 'development-completed', tileId: fieldId, nationId: N1, level: 2 });
    const off = setTechnologies(grainBesideCapital().state, N1, 'seedDrill', 'steelAndIronPlows');
    expect(run(off).state).toBe(off);
  });

  it('FR-1564 it never lowers a level, skips a level whose lower one lacks its invention, and leaves mines alone', () => {
    const { state, fieldId } = grainBesideCapital('capital-ring');
    const level = (s: GameState) => tileAt(run(s).state, fieldId).resource!.level;
    expect(level(setTechnologies(setTile(state, fieldId, { resource: { type: ResourceType.Grain, level: 3, discovered: true } }), N1, 'seedDrill'))).toBe(3);
    expect(level(setTechnologies(state, N1, 'steelAndIronPlows', 'mechanicalReaper'))).toBe(1);
    expect(level(setTechnologies(setTile(state, fieldId, { resource: { type: ResourceType.Coal, level: 0, discovered: true } }), N1, 'squareSetTimbering', 'dynamite'))).toBe(0);
  });
});

describe('FR-1565 (OC-20) slower relations', () => {
  it('FR-1565 a point takes three trades, counted over the turns; without the rule each trade is a point', () => {
    const points = (...rules: OriginalRule[]) => {
      let s = setTreasury(setPair(begun(...rules), N1, ARVELIA, { consulates: [N1], points: 10 }), N1, 50_000);
      const seen: number[] = [];
      for (let turn = 0; turn < 4; turn++) {
        s = resolveTurn(order(setTreasury(s, N1, 50_000), { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Coal, amount: 1 }), {}).state;
        seen.push(s.diplomacy[pairKey(N1, ARVELIA)].points);
      }
      return seen;
    };
    expect(points()).toEqual([11, 12, 13, 14]);
    expect(points('slow-relations')).toEqual([10, 10, 11, 11]);
  });
});

describe('FR-1566 (OC-36) random events', () => {
  /** The first turn on which `strikes` holds, of a thousand. */
  const firstTurn = (strikes: (turn: number) => boolean) => {
    for (let turn = 1; turn <= 1000; turn++) if (strikes(turn)) return turn;
    throw new Error('no such turn');
  };

  it('FR-1566 an accident costs one unit of each resource shipped, never a town\'s goods, and only that nation hears of it', () => {
    expect(afterAccident({ grain: 3, coal: 1, timber: 0, lumber: 2 })).toEqual({ shipments: { grain: 2, coal: 0, timber: 0, lumber: 2 }, lost: expect.arrayContaining(['grain', 'coal']) });
    const s = begun('random-events');
    const turn = firstTurn(t => accidentsOf(s, createTurnContext({ turn: t, seed: s.seed })).has(N1));
    const total = (state: GameState) => {
      const events: GameEvent[] = [];
      const after = logisticsSystem(deepFreeze(state), createTurnContext({ turn, seed: s.seed, emit: e => events.push(e) }));
      return { stock: (type: ResourceType) => stockOf(after, N1, type), events };
    };
    const [hit, clear] = [total(s), total(begun())];
    const [accident] = eventsOf(hit.events, 'transport-accident').filter(e => e.nationId === N1);
    expect(accident.lost.length).toBeGreaterThan(0);
    for (const type of accident.lost) expect(hit.stock(type)).toBe(clear.stock(type) - 1);
    expect(eventsOf(clear.events, 'transport-accident')).toEqual([]);
    const lines = (player: string) => JSON.stringify(newsLines([accident], player, (id) => id));
    expect(lines(N1)).toContain('A transport accident lost 1 unit each of');
    expect(lines(N2)).not.toContain('transport accident');
  });

  it('FR-1566 two untrained workers join for free, in id order whatever the nations\' order; none without the rule', () => {
    const s = begun('random-events');
    const run = (state: GameState, turn: number) => {
      const events: GameEvent[] = [];
      return { state: peasantsSystem(deepFreeze(state), createTurnContext({ turn, seed: s.seed, emit: e => events.push(e) })), events };
    };
    const turn = firstTurn(t => run(s, t).events.some(e => e.type === 'peasants-joined' && e.nationId === N1));
    const { state, events } = run(s, turn);
    expect(nationOf(state, N1).industry.workers.untrained).toBe(nationOf(s, N1).industry.workers.untrained + 2);
    expect(treasury(state, N1)).toBe(treasury(s, N1));
    expect(events).toContainEqual({ type: 'peasants-joined', nationId: N1, count: 2 });
    const reversed = run({ ...s, nations: [...s.nations].reverse() }, turn);
    expect(nationOf(reversed.state, N1).industry.workers).toEqual(nationOf(state, N1).industry.workers);
    expect(run(begun(), turn).events).toEqual([]);
  });

  it('FR-1566 each comes about once a nation in 40 turns', () => {
    const s = begun('random-events');
    let accidents = 0;
    let peasants = 0;
    for (let turn = 1; turn <= 4000; turn++) {
      accidents += accidentsOf(s, createTurnContext({ turn, seed: 9 })).size;
      peasantsSystem(s, createTurnContext({ turn, seed: 9, emit: () => peasants++ }));
    }
    for (const count of [accidents, peasants]) {
      expect(count / (4000 * s.nations.length)).toBeGreaterThan(0.02);
      expect(count / (4000 * s.nations.length)).toBeLessThan(0.03);
    }
  });

  it('FR-1566 the food forecast does not give an accident away before it happens', () => {
    const hungry = (...rules: OriginalRule[]) => emptyWarehouse(begun(...rules), N1);
    for (let seed = 1; seed <= 200; seed++) {
      expect(foodForecast({ ...hungry('random-events'), seed }, N1)).toEqual(foodForecast({ ...hungry(), seed }, N1));
    }
  });
});

describe('FR-1567 (OC-24) the Capitol upgrade', () => {
  it('FR-1567 the ruler of another Great Power\'s capital draws a migrant for every 3 provinces, not 4', () => {
    let s = begun();
    for (const p of s.provinces.filter(p => p.ownerId !== N1 && p.id !== SW2).slice(0, 5)) s = transferProvince(s, p.id, N1);
    expect(s.provinces.filter(p => p.ownerId === N1)).toHaveLength(9);
    expect(migrantCap(s, N1)).toBe(2);
    expect(migrantCap(transferProvince(transferProvince(s, SW2, N1), 'province-nation-1-ne', N2), N1)).toBe(3);
  });
});

describe('FR-1568 (OC-12) prospecting in a Minor Nation', () => {
  const embassy = (s: GameState) => setPair(s, N1, ARVELIA, { consulates: [N1], embassies: [N1] });
  /** Arvelia's coal hidden again, as on a random map. */
  const hidden = (s: GameState) => setTile(s, COAL, { resource: { type: ResourceType.Coal, level: 0, discovered: false }, prospected: undefined });
  const go: Order = { kind: 'moveAndStartProspecting', nationId: N1, workerId: PROSPECTOR, toTileId: COAL };

  it('FR-1568 an embassy lets the Prospector in and search; no embassy or a boycott keeps it out', () => {
    const s = setTreasury(hidden(begun()), N1, 50_000);
    expect(validateOrder(s, go)).toEqual({ ok: false, reason: 'needs-embassy' });
    expect(validateOrder(embassy(s), go)).toEqual({ ok: true });
    expect(validateOrder(setPair(embassy(s), N1, ARVELIA, { boycotts: [ARVELIA] }), go).ok).toBe(false);
  });

  it('FR-1568 one click on the map sends it to search; without the embassy the click still views the tile', () => {
    const s = setTreasury(hidden(begun()), N1, 50_000);
    const cursor = (state: GameState) => clickCursors(state, N1, PROSPECTOR).get(COAL);
    expect(cursor(embassy(s))).toEqual({ type: 'prospect' });
    expect(cursor(s)).toBeUndefined();
  });

  it('FR-1568 the find is reported to the Prospector\'s nation, and its work list names the tile', () => {
    const s = setTreasury(embassy(hidden(begun())), N1, 50_000);
    const sites = JSON.stringify(workSites(s, N1, PROSPECTOR));
    expect(sites).toContain(`"${COAL}"`);
    const { state, events } = resolveTurn(order(s, go), {});
    expect(tileAt(state, COAL).resource).toMatchObject({ type: ResourceType.Coal, discovered: true });
    expect(eventsOf(events, 'resource-discovered')).toEqual([{ type: 'resource-discovered', tileId: COAL, nationId: N1, resource: ResourceType.Coal }]);
  });
});

describe('FR-1569 (OC-25) one can for one labour', () => {
  const kitchen = (stock: Record<string, number>, cans: number) => {
    const s = emptyWarehouse(begun(), N1, stock);
    const can: Order = { kind: 'setProduction', nationId: N1, building: 'foodProcessing', output: 'cannedFood' as never, amount: cans };
    return { s, can, made: () => planProduction(nationOf(order(s, can), N1), { refinesOil: false }) };
  };

  it('FR-1569 one can takes 1 labour, 1 grain and 1 of the other raw food there is most of', () => {
    const plan = kitchen({ grain: 1, fruit: 1, fish: 2 }, 1).made();
    expect(plan.made).toEqual({ cannedFood: 1 });
    expect(plan.labourUsed).toBe(1);
    expect(plan.stock).toMatchObject({ grain: 0, fruit: 1, fish: 1 });
  });

  it('FR-1569 three cans are a batch of two and one more; two are made as before', () => {
    const three = kitchen({ grain: 3, fruit: 2, fish: 1 }, 3).made();
    expect(three.made).toEqual({ cannedFood: 3 });
    expect(three.stock).toMatchObject({ grain: 0, fruit: 0, fish: 0 });
    expect(kitchen({ grain: 3, fruit: 2, fish: 1 }, 2).made().stock).toMatchObject({ grain: 1, fruit: 1, fish: 0 });
  });

  it('FR-1569 the Food Processing popup shows the single can and what it lacks', () => {
    expect(recipeEquations('foodProcessing').map(equationText)).toEqual([
      '2 labour + 2 Grain + 1 Fruit + 1 Livestock or Fish makes 2 Canned Food',
      '1 labour + 1 Grain + 1 Fruit or Livestock or Fish makes Canned Food',
    ]);
    const { s } = kitchen({ grain: 1, fish: 1 }, 0);
    const [food] = productionCards(s, nationOf(s, N1)).find(c => c.building === 'foodProcessing')!.outputs;
    expect(food.max).toBe(1);
    expect(food.inputs.map(i => i.missing)).toEqual([true, true, false]);
    expect(food.singleInputs!.map(i => i.missing)).toEqual([false, false]);
  });

  it('FR-1569 the largest order counts the odd can; without grain there is none', () => {
    const { s } = kitchen({ grain: 3, fruit: 2, fish: 1 }, 0);
    expect(largestOrder(nationOf(s, N1), 'foodProcessing', 'cannedFood' as never, false)).toBe(3);
    const { s: hungry, can } = kitchen({ fruit: 4, fish: 4 }, 1);
    expect(validateOrder(hungry, can)).toEqual({ ok: false, reason: 'insufficient-resources' });
  });
});
