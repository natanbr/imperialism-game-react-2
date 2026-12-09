// D2 (FR-1031 to FR-1035; BACKLOG T-009, T-012, T-002): the computer's economy and trade. A computer offers another
// Great Power the lumber, steel and raw inputs it holds beyond next turn's use when that Great Power bid for them last
// turn (FR-1031) and buys the raw inputs another Great Power offered last turn (FR-1032); its plan counts its Power Plant's
// labour (FR-1033) and fuels a plant it has (FR-1034); its trade bids keep the price of a food rail (FR-1035, tested in
// tests/engine/mealReservationCascade.test.ts on Codex task 73's Steel case). Every knob is off for a person's nation the
// script plans (BEFORE_TUNING, FR-943), so the sims' yardstick does not move.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { greatPowerTradeCaps } from '@/engine/ai/scriptedGreatPowerTrade';
import { planLabour, stockAfterCommitments } from '@/engine/ai/economy';
import { BEFORE_TUNING, COMPUTER_SETTINGS, computerSettings } from '@/engine/ai/computerSettings';
import { labourTotal } from '@/engine/industry/labour';
import type { Order } from '@/engine/orders/Order';
import type { GameState } from '@/types/GameState';
import type { TradeOrders } from '@/types/Market';
import { MaterialType, ResourceType } from '@/types/Resource';
import { deepFreeze, emptyWarehouse, N1, N2, nationOf, setBuilding, setIndustry, setPair, setTile, setTreasury } from './fixtures';

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
/** Last turn's public trade orders (FR-491) of `nationId`. */
const withLastOrders = (state: GameState, nationId: string, orders: Partial<TradeOrders>): GameState => ({
  ...state,
  market: { ...state.market!, lastOrders: { ...(state.market!.lastOrders ?? {}), [nationId]: { buy: {}, sell: {}, ...orders } } },
});
/** Three Indiamen (12 holds), so the holds are not all taken by its mills' bids. */
const withHolds = (state: GameState, nationId: string): GameState => ({
  ...state,
  nations: state.nations.map(n => (n.id === nationId ? { ...n, merchantMarine: { ...n.merchantMarine, ships: { indiaman: 3 }, holds: 12 } } : n)),
});
/** A person plays the nation: the script plans it on BEFORE_TUNING (FR-943). */
const asPerson = (state: GameState, nationId: string): GameState => ({
  ...state, nations: state.nations.map(n => (n.id === nationId ? { ...n, controller: 'human' as const } : n)),
});
const offers = (orders: Order[], commodity: string): number =>
  orders.filter((o): o is Extract<Order, { kind: 'sellCommodity' }> => o.kind === 'sellCommodity' && o.commodity === commodity).at(-1)?.amount ?? 0;
const bids = (orders: Order[], commodity: string): number =>
  orders.filter((o): o is Extract<Order, { kind: 'buyCommodity' }> => o.kind === 'buyCommodity' && o.commodity === commodity).at(-1)?.amount ?? 0;

/** Runs `body` with a group of the Normal row swapped in place (FR-996's in-process measure), then restores it. */
function withNormal<K extends keyof typeof COMPUTER_SETTINGS.normal>(group: K, value: (typeof COMPUTER_SETTINGS.normal)[K], body: () => void): void {
  const row = COMPUTER_SETTINGS.normal as { -readonly [G in K]: (typeof COMPUTER_SETTINGS.normal)[G] };
  const saved = row[group];
  row[group] = value;
  try { body(); } finally { row[group] = saved; }
}

/** Valdoria (the computer) with 12 lumber and no steel, coal, iron or timber: its lumber has no pair next turn. */
const lumberRich = (): GameState => withHolds(setTreasury(emptyWarehouse(continent(), N2, { lumber: 12, timber: 20, grain: 8, fruit: 4, livestock: 4 }), N2, 6000), N2);

describe('FR-1031 the computer offers its surplus to a Great Power that bid for it last turn', () => {
  it('FR-1031 Testland bid for 2 lumber last turn: Valdoria, holding lumber with no steel to pair, offers lumber, at most 2', () => {
    const state = withLastOrders(lumberRich(), N1, { buy: { [MaterialType.Lumber]: 2 } });
    const sold = offers(scriptedPlayer(deepFreeze(state), N2), MaterialType.Lumber);
    expect(sold).toBeGreaterThan(0);
    expect(sold).toBeLessThanOrEqual(2);
  });

  it('FR-1031 with no bid for lumber last turn it offers no lumber', () => {
    expect(offers(scriptedPlayer(deepFreeze(lumberRich()), N2), MaterialType.Lumber)).toBe(0);
  });

  /**
   * D2 review: Valdoria with `lumber` lumber and the coal and iron ore for `steel` steel made this turn (a steel mill of
   * `steel`), so next turn's warehouse holds both and the run spends none of the lumber (expansion takes only pairs in
   * stock); no furniture factory, and the pair priced at $1,000 (PAIR_VALUE), so no pair bid and the offer reaches the
   * pairing rule. Before the review the 4 + 4 case passed only because a pair bid skipped the offer. Testland bid for 5
   * lumber last turn.
   */
  const pairedStock = (lumber: number, steel: number): GameState => {
    let s = emptyWarehouse(continent(), N2, { lumber, coal: steel, ironOre: steel, grain: 8, fruit: 4, livestock: 4 });
    s = setBuilding(setBuilding(s, N2, 'steelMill', { capacity: steel }), N2, 'furnitureFactory', { capacity: 0 });
    s = withHolds(setTreasury(s, N2, 6000), N2);
    const priced = { ...s, market: { ...s.market!, prices: { ...s.market!.prices, [MaterialType.Lumber]: 500, [MaterialType.Steel]: 500 } } };
    return withLastOrders(priced, N1, { buy: { [MaterialType.Lumber]: 5 } });
  };

  it('FR-1031 lumber that pairs with next turn\'s steel is never offered (4 lumber, 4 steel made, no pair bid)', () => {
    const orders = scriptedPlayer(deepFreeze(pairedStock(4, 4)), N2);
    expect(bids(orders, MaterialType.Lumber) + bids(orders, MaterialType.Steel)).toBe(0);
    expect(offers(orders, MaterialType.Lumber)).toBe(0);
  });

  it('FR-1031 lumber beyond next turn\'s steel is offered, at most lumber less steel (6 lumber, 4 steel made)', () => {
    const orders = scriptedPlayer(deepFreeze(pairedStock(6, 4)), N2);
    expect(bids(orders, MaterialType.Lumber) + bids(orders, MaterialType.Steel)).toBe(0);
    expect(offers(orders, MaterialType.Lumber)).toBeGreaterThan(0);
    expect(offers(orders, MaterialType.Lumber)).toBeLessThanOrEqual(6 - 4);
  });

  it('FR-1031 D2 review: the lumber next turn\'s furniture uses (2 a capacity point) is kept, not offered', () => {
    // A furniture factory of 6 runs on 12 lumber next turn; before the review all but the hull's lumber was surplus
    const state = withLastOrders(setBuilding(lumberRich(), N2, 'furnitureFactory', { capacity: 6 }), N1, { buy: { [MaterialType.Lumber]: 2 } });
    expect(offers(scriptedPlayer(deepFreeze(state), N2), MaterialType.Lumber)).toBe(0);
    // the cap: what the plan's commitments leave (`stockAfterCommitments`), less that furniture lumber
    const small = withLastOrders(lumberRich(), N1, { buy: { [MaterialType.Lumber]: 12 } });
    expect(offers(scriptedPlayer(deepFreeze(small), N2), MaterialType.Lumber)).toBeLessThanOrEqual(stockAfterCommitments(small, N2).lumber - 2);
  });

  it('FR-1031 FR-943 a person\'s nation the script plans (BEFORE_TUNING) offers no lumber', () => {
    const state = asPerson(withLastOrders(lumberRich(), N1, { buy: { [MaterialType.Lumber]: 2 } }), N2);
    expect(computerSettings(state, N2)).toBe(BEFORE_TUNING);
    expect(offers(scriptedPlayer(deepFreeze(state), N2), MaterialType.Lumber)).toBe(0);
  });

  it('FR-1031 the offer comes last: every other order is the plan with the knob off', () => {
    const state = deepFreeze(withLastOrders(lumberRich(), N1, { buy: { [MaterialType.Lumber]: 2 } }));
    const on = scriptedPlayer(state, N2);
    let off: Order[] = [];
    withNormal('trade', { ...COMPUTER_SETTINGS.normal.trade, surplusOffers: false }, () => { off = scriptedPlayer(state, N2); });
    const surplus = on.filter(o => o.kind === 'sellCommodity' && o.commodity === MaterialType.Lumber);
    expect(surplus.length).toBeGreaterThan(0);
    expect(on.filter(o => !surplus.includes(o))).toEqual(off);
  });

  it('FR-1031 raw inputs beyond next turn\'s run: Testland bid for coal; Valdoria with 20 coal, no iron ore and a steel mill of 4 offers coal', () => {
    const state = withLastOrders(withHolds(setTreasury(emptyWarehouse(continent(), N2, { coal: 20, timber: 20, grain: 8, fruit: 4, livestock: 4 }), N2, 6000), N2), N1,
      { buy: { [ResourceType.Coal]: 3 } });
    const sold = offers(scriptedPlayer(deepFreeze(state), N2), ResourceType.Coal);
    expect(sold).toBeGreaterThan(0);
    expect(sold).toBeLessThanOrEqual(3);
  });

  it('FR-1031 D2 review: coal for the iron ore it bids for this turn is kept (4 coal, a steel mill of 4)', () => {
    const state = withLastOrders(setBuilding(withHolds(setTreasury(emptyWarehouse(continent(), N2, { coal: 4, timber: 20, grain: 8, fruit: 4, livestock: 4 }), N2, 6000), N2), N2, 'steelMill', { capacity: 4 }), N1,
      { buy: { [ResourceType.Coal]: 3 } });
    const orders = scriptedPlayer(deepFreeze(state), N2);
    const ore = bids(orders, ResourceType.IronOre);
    expect(ore).toBeGreaterThan(0);
    expect(offers(orders, ResourceType.Coal)).toBeLessThanOrEqual(4 - ore);
  });
});

describe('FR-1032 the computer buys the raw inputs another Great Power offered last turn', () => {
  /** Testland's offers of last turn that nobody bought (FR-747's `market.unsoldOffers`), buyable this turn (FR-748). */
  const withUnsold = (state: GameState, nationId: string, unsold: Record<string, number>): GameState => ({
    ...state, market: { ...state.market!, unsoldOffers: { ...(state.market!.unsoldOffers ?? {}), [nationId]: unsold } },
  });
  /** Valdoria's steel mill of 8 has iron ore and no coal; Testland offered 5 coal last turn and none of it sold. */
  const coalShort = (): GameState => {
    const s = setBuilding(emptyWarehouse(continent(), N2, { ironOre: 8, timber: 20, grain: 8, fruit: 4, livestock: 4 }), N2, 'steelMill', { capacity: 8 });
    return withUnsold(withLastOrders(withHolds(setTreasury(s, N2, 8000), N2), N1, { sell: { [ResourceType.Coal]: 5 } }), N1, { [ResourceType.Coal]: 5 });
  };

  it('FR-1032 the caps count Testland\'s unsold offer of last turn as supply; BEFORE_TUNING\'s do not', () => {
    const state = coalShort();
    expect(greatPowerTradeCaps(state, N2, {}).supply).toEqual({ [ResourceType.Coal]: 5 });
    expect(greatPowerTradeCaps(asPerson(state, N2), N2, {}).supply).toEqual({});
  });

  it('FR-1032 D2 review: an offer that sold last turn is not supply, only the unsold units are', () => {
    const sold = withLastOrders(coalShort(), N1, { sell: { [ResourceType.Coal]: 5 } });
    expect(greatPowerTradeCaps(withUnsold(sold, N1, {}), N2, {}).supply).toEqual({});
    expect(greatPowerTradeCaps(withUnsold(sold, N1, { [ResourceType.Coal]: 2 }), N2, {}).supply).toEqual({ [ResourceType.Coal]: 2 });
  });

  it('FR-1032 D2 review: the caps a world market gets are frozen, so no caller can change the next one', () => {
    const caps = greatPowerTradeCaps(newGame({ seed: 1, world: 'continent', market: 'world' }), N2, {});
    expect(caps.supply).toEqual({});
    for (const part of [caps, ...Object.values(caps)]) expect(Object.isFrozen(part)).toBe(true);
  });

  it('FR-1032 Valdoria bids for more coal than with the knob off (the minors\' offer alone), at most Testland\'s 5 more', () => {
    const state = deepFreeze(coalShort());
    const on = bids(scriptedPlayer(state, N2), ResourceType.Coal);
    let off = 0;
    withNormal('trade', { ...COMPUTER_SETTINGS.normal.trade, rivalSupply: false }, () => { off = bids(scriptedPlayer(state, N2), ResourceType.Coal); });
    expect(on).toBeGreaterThan(off);
    expect(on - off).toBeLessThanOrEqual(5);
  });
});

describe('FR-1033 FR-1034 the computer counts and fuels its Power Plant', () => {
  /** Valdoria with a plant of 4 in service burning `fuel`, `stock` Fuel, and lumber and steel mills fed for more than its labour. */
  const withPlant = (fuel: number, stock: number, extra: Record<string, number> = {}): GameState => {
    let s = emptyWarehouse(continent(), N2, { fuel: stock, grain: 8, fruit: 4, livestock: 4, ...extra });
    s = setIndustry(s, N2, { powerPlant: { capacity: 4, pendingCapacity: 0, fuel } });
    s = setBuilding(setBuilding(s, N2, 'lumberMill', { capacity: 8 }), N2, 'steelMill', { capacity: 8 });
    return setTreasury(s, N2, 6000);
  };

  it('FR-1033 the plan\'s labour is the workers\' plus 1 per Fuel the plant burns (capacity 4, order 4, 3 in stock: +3)', () => {
    const state = withPlant(4, 3);
    expect(planLabour(state, N2)).toBe(labourTotal(nationOf(state, N2).industry) + 3);
  });

  it('FR-1033 FR-943 BEFORE_TUNING plans on the workers\' labour alone', () => {
    const state = asPerson(withPlant(4, 3), N2);
    expect(planLabour(state, N2)).toBe(labourTotal(nationOf(state, N2).industry));
  });

  it('FR-1034 short of labour for its mills, it burns the Fuel in stock up to the plant\'s capacity', () => {
    const state = withPlant(0, 6, { timber: 40, coal: 20, ironOre: 20 });
    const set = scriptedPlayer(deepFreeze(state), N2).filter(o => o.kind === 'setPowerPlant');
    expect(set).toEqual([{ kind: 'setPowerPlant', nationId: N2, fuel: 4 }]);
  });

  it('FR-1034 with nothing for the labour to make it burns no Fuel; BEFORE_TUNING never orders the plant', () => {
    expect(scriptedPlayer(deepFreeze(withPlant(0, 6)), N2).filter(o => o.kind === 'setPowerPlant')).toEqual([]);
    const short = asPerson(withPlant(0, 6, { timber: 40, coal: 20, ironOre: 20 }), N2);
    expect(scriptedPlayer(deepFreeze(short), N2).filter(o => o.kind === 'setPowerPlant')).toEqual([]);
  });
});

describe('FR-1035 D2 review: the world market\'s pair bids keep the food rail\'s floor', () => {
  /**
   * Continent in the world market, Valdoria at war with Testland by its own choice (its upkeep reserve the whole game's,
   * $4,000), an empty warehouse (the meal short) and a depot on 14-5's grain off the rail (the section $100): its bids keep
   * $4,100 against a recruit floor of $2,500.
   */
  const railShort = (treasury: number): GameState => {
    let s = setTile(newGame({ seed: 1, world: 'continent', market: 'world' }), '14-5', { depot: true });
    s = setPair(s, N1, N2, { war: { since: 1, aggressors: [N2] } });
    return setTreasury(emptyWarehouse(s, N2, {}), N2, treasury);
  };

  it('FR-1035 every lumber it bids for has its steel: no half pair at any treasury from $4,000 to $6,000', () => {
    for (let treasury = 4000; treasury <= 6000; treasury += 100) {
      const orders = scriptedPlayer(deepFreeze(railShort(treasury)), N2);
      expect({ treasury, lumber: bids(orders, MaterialType.Lumber) }).toEqual({ treasury, lumber: bids(orders, MaterialType.Steel) });
    }
  });
});
