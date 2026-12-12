// M13 lane B (T-07): FR-490 grants before a Council (card Q117 (a)). On a world with provinces, on the 4 turns before each
// meeting (6-9, 16-19, 26-29, 36-39), the scripted Great Power gives at most one $1,000 grant (2 points) a turn, to the
// free minor it is not at war with whose points with it are 40 to 49 and at least the rival nominee's, lowest id first,
// while its treasury after the grant stays at or above both `cashReserve` and `upkeepReserve`.
// A grant needs an embassy (FR-162), which no Great Power holds in a minor at the start (FR-151). So the rule also orders
// one, while it holds no embassy in a free minor.
// M13 close round (FR-542, card Q117 (b), default taken running alone): the embassy from 25 points (was 35), the most points
// first, never in a minor that borders the nation, with the upkeep reserve as its floor (was `cashReserve`); while it is
// wanted the campaign recruits and the training keep its price; the turn after, a pact (free, +10 points); the campaign
// takes no minor it holds a pact with; no embassy for the first meeting (turn 10). Each re-recorded case names its old number.
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { scriptedPlayer, upkeepReserve } from '@/engine/ai/scriptedPlayer';
import { councilTradeInputs, embassySaving, planInfluence } from '@/engine/ai/scriptedInfluence';
import { campaignSaving, wantedRegiment } from '@/engine/ai/scriptedArmy';
import { computerSettings } from '@/engine/ai/computerSettings';
import { computerOrders } from '@/engine/ai/players';
import { councilCell, councilVote } from '@/engine/council/council';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { cashReserve } from '@/engine/ai/economy';
import { campaignTarget } from '@/engine/ai/scriptedWar';
import { SCRIPTED_INFLUENCE, OVERTURE_COST, PACT_POINTS } from '@/definisions/diplomacyRules';
import { COUNCIL } from '@/definisions/council';
import { REGIMENTS } from '@/definisions/regiments';
import { validateOrder } from '@/engine/orders/validate';
import { applyOrder } from '@/engine/orders/apply';
import { pairKey } from '@/engine/diplomacy/relations';
import { settlePartnerTrade } from '@/engine/market/settlePartners';
import type { GameEvent } from '@/engine/turn/context';
import type { Order } from '@/engine/orders/Order';
import type { Difficulty, GameState } from '@/types/GameState';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { N1, N2, setIndustry, setPair, setTile, setTreasury, setWarehouse, tileAt } from './fixtures';
import { addRegiments, NE2, SUNDMARK } from './armyFixtures';

const ARVELIA = 'minor-1';
const LORRAN = 'minor-3';
const PELLIS = 'minor-4';
const MINORS = [ARVELIA, SUNDMARK, LORRAN, PELLIS];

const continent = (): GameState => newGame({ seed: 1, world: 'continent' });

/**
 * Test setup on turn `turn`: Valdoria with $10,000 and a consulate in every minor (so the economy orders none and every
 * dollar before the grant is accounted for), an embassy in Sundmark, Sundmark at `points` with Valdoria and `rival`
 * with Testland; the other minors stay at the start's 30 with both.
 */
function before(turn: number, points: number, rival: number, embassy = true): GameState {
  let s: GameState = { ...continent(), turn };
  s = setTreasury(s, N2, 10_000);
  for (const m of MINORS) s = setPair(s, N2, m, { consulates: [N2] });
  s = setPair(s, N2, SUNDMARK, { points, consulates: [N2], embassies: embassy ? [N2] : [] });
  return setPair(s, N1, SUNDMARK, { points: rival });
}

const withSecondIndiaman = (s: GameState): GameState => ({
  ...s, nations: s.nations.map(n => n.id === N2
    ? { ...n, merchantMarine: { ...n.merchantMarine, ships: { indiaman: 2 }, holds: 8 } } : n),
});

it.each([39, 40])('FR-245 Council support cannot add a raw bid on turn %i with an expanded fleet', turn => {
  const s = withSecondIndiaman(before(turn, 45, 30));
  const orders = scriptedPlayer(s, N2);
  const raws = ['timber', 'coal', 'ironOre', 'cotton'];
  expect(orders.filter(o => o.kind === 'buyCommodity' && o.amount > 0 && raws.includes(o.commodity))).toEqual([]);
});

it('FR-245 Council raw bids leave the ordinary cash reserve after earlier orders', () => {
  let s = withSecondIndiaman({ ...continent(), turn: 31 });
  s = setPair(s, N2, SUNDMARK, { points: 45, consulates: [N2], embassies: [N2], pact: true });
  s = setPair(s, N1, SUNDMARK, { points: 30 });
  for (const minor of [ARVELIA, LORRAN, PELLIS]) s = setPair(s, N2, minor, { boycotts: [N2] });
  const rawBalances = (cash: number) => {
    let view = setTreasury(s, N2, cash);
    const balances: number[] = [];
    for (const order of scriptedPlayer(view, N2)) {
      view = applyOrder(view, order);
      if (order.kind === 'buyCommodity' && order.amount && ['timber', 'coal', 'ironOre', 'cotton'].includes(order.commodity)) {
        balances.push(view.nations.find(n => n.id === N2)!.treasury);
      }
    }
    return balances;
  };
  expect(cashReserve(s, N2)).toBe(2500);
  expect(rawBalances(2800)).toEqual([]);
  expect(rawBalances(2899)).toEqual([]);
  expect(rawBalances(2900)).toEqual([2500]);
  expect(rawBalances(3000)).toEqual([2600]); // The remaining $100 has no additional qualifying mill input.
});

it('FR-245 Council raw bids require productive prices and a mill shortfall', () => {
  let s = withSecondIndiaman(setTreasury({ ...continent(), turn: 31 }, N2, 6000));
  s = setPair(s, N2, SUNDMARK, { points: 45, consulates: [N2], embassies: [N2], pact: true });
  for (const minor of [ARVELIA, LORRAN, PELLIS]) s = setPair(s, N2, minor, { boycotts: [N2] });
  const rawOrders = (start: GameState) => scriptedPlayer(start, N2).filter(o =>
    o.kind === 'buyCommodity' && o.amount > 0 && ['timber', 'coal', 'ironOre', 'cotton'].includes(o.commodity));
  const prices = { ...s.market!.prices, coal: 250, timber: 250, ironOre: 250, cotton: 250, clothing: 450 };
  expect.soft(rawOrders({ ...s, market: { ...s.market!, prices } })).toEqual([]);
  expect.soft(rawOrders(setWarehouse(s, N2, { coal: 15, timber: 15, ironOre: 15, cotton: 15 }))).toEqual([]);
});

it('FR-497 FR-542 Council support skips shared supply and buys from Sundmark when it alone can sell coal', () => {
  let s = withSecondIndiaman(before(31, 49, 30));
  for (const minor of [LORRAN, PELLIS]) s = setPair(s, N2, minor, { consulates: [] });
  const stocks = { cotton: 0, coal: 1, ironOre: 2, timber: 20 };
  expect(councilTradeInputs(s, N2, stocks)).toEqual([]);
  for (const province of s.provinces.filter(p => p.ownerId === ARVELIA)) {
    for (const id of province.tileIds) {
      if (tileAt(s, id).resource?.type === 'coal') s = setTile(s, id, { resource: undefined });
    }
  }
  const [commodity] = councilTradeInputs(s, N2, stocks);
  expect(commodity).toBe('coal');
  const order: Order = { kind: 'buyCommodity', nationId: N2, commodity, amount: 1 };
  expect(validateOrder(s, order).ok).toBe(true);
  const events: GameEvent[] = [];
  const { state } = settlePartnerTrade(applyOrder(s, order), s.turn, e => events.push(e));
  expect(events.filter(e => e.type === 'goods-bought')).toMatchObject([{ counterpartyId: SUNDMARK }]);
  expect(state.diplomacy[pairKey(N2, SUNDMARK)].points).toBe(50);

  // Both timber and coal are productive here, and the cash above reserve covers one unit.
  // With only Sundmark offering coal, the actual scripted plan gives its bid to Sundmark.
  let limited = setTreasury(setWarehouse(s, N2, { coal: 0, timber: 0 }), N2, 2900);
  limited = setPair(limited, N2, SUNDMARK, { points: 45, pact: true });
  for (const minor of [LORRAN, PELLIS]) limited = setPair(limited, N2, minor, { boycotts: [N2] });
  const rawBuys = (start: GameState) => scriptedPlayer(start, N2).filter(o =>
    o.kind === 'buyCommodity' && o.amount > 0 && ['timber', 'coal', 'ironOre', 'cotton'].includes(o.commodity));
  expect(rawBuys(limited)).toEqual([{ kind: 'buyCommodity', nationId: N2, commodity: 'coal', amount: 1 }]);
  expect(rawBuys(setPair(limited, N2, SUNDMARK, { embassies: [], pact: false }))).toEqual([
    { kind: 'buyCommodity', nationId: N2, commodity: 'timber', amount: 1 },
  ]);

  const preferredRival = setPair(s, N1, SUNDMARK, { points: 60 });
  expect(councilTradeInputs(preferredRival, N2, stocks)).toEqual(['coal']);
  const openRival = setPair(preferredRival, N1, SUNDMARK, { consulates: [N1] });
  const privateOrder: Order = { ...order, nationId: N1 };
  expect(validateOrder(openRival, privateOrder).ok).toBe(true);
  expect(councilTradeInputs(openRival, N2, stocks)).toEqual([]);
  expect(councilTradeInputs(applyOrder(openRival, privateOrder), N2, stocks)).toEqual([]);
});

it('FR-516 FR-542 spare fleet holds can support an embassy with scarce industrial inputs before the final Council', () => {
  const start = setPair(before(31, 45, 30), N2, ARVELIA, { consulates: [] });
  const expanded = withSecondIndiaman(start);
  const stocks = { cotton: 0, coal: 2, ironOre: 3, timber: 20 };
  expect(councilTradeInputs(expanded, N2, stocks)).toEqual(['cotton', 'coal', 'ironOre']);
  expect(councilTradeInputs(start, N2, stocks)).toEqual([]);
  // Q141 moves the opening from the turn after the preceding meeting to that meeting itself.
  for (const [turnLimit, opening] of [[40, 30], [37, 20]]) {
    expect(councilTradeInputs({ ...expanded, turnLimit, turn: opening - 1 }, N2, stocks)).toEqual([]);
    expect(councilTradeInputs({ ...expanded, turnLimit, turn: opening }, N2, stocks)).toEqual(['cotton', 'coal', 'ironOre']);
  }
  expect(councilTradeInputs({ ...expanded, turnLimit: 37, turn: 31 }, N2, stocks)).toEqual([]); // final meeting already held
  expect(councilTradeInputs(setPair(expanded, N2, SUNDMARK, { points: 50 }), N2, stocks)).toEqual([]);
  expect(councilTradeInputs(setPair(expanded, N2, SUNDMARK, { boycotts: [N2] }), N2, stocks)).toEqual([]);
});

it('FR-516 FR-542 a second embassy can trade when the first already supports the nation or is barred', () => {
  // Lorran alone supplies these two inputs. Its other embassy may be open and supportive or barred.
  const start = setPair(before(31, 55, 30), N2, ARVELIA, { consulates: [] });
  let expanded = withSecondIndiaman(start);
  for (const province of start.provinces.filter(p => p.ownerId === SUNDMARK)) {
    for (const id of province.tileIds) {
      const resource = tileAt(start, id).resource?.type;
      if (resource === 'timber' || resource === 'ironOre') expanded = setTile(expanded, id, { resource: undefined });
    }
  }
  const both = setPair(expanded, N2, LORRAN, { points: 48, consulates: [N2], embassies: [N2] });
  expect(councilTradeInputs(both, N2, {})).toEqual(['timber', 'ironOre']);
  expect(councilTradeInputs(setPair(both, N2, SUNDMARK, { points: 45, boycotts: [N2] }), N2, {})).toEqual(['timber', 'ironOre']);
});

/** FR-542: `before` with no embassy, the other three minors at 20 points with Valdoria (below the embassy's 25). */
function courting(turn: number, points: number, rival: number): GameState {
  let s = before(turn, points, rival, false);
  for (const m of [ARVELIA, LORRAN, PELLIS]) s = setPair(s, N2, m, { points: 20 });
  return s;
}

/** FR-542: Valdoria at war with Testland, which it declared on turn `turn - 1`: its campaign targets Testland, not Arvelia. */
const atWarWithTestland = (s: GameState): GameState => setPair(s, N2, N1, { war: { aggressors: [N2], since: s.turn - 1 } });

/** planInfluence alone, with a propose that keeps the orders that validate in sequence (as the scripted player's). */
function influence(s: GameState, reserve = cashReserve(s, N2)): Order[] {
  const orders: Order[] = [];
  let view = s;
  planInfluence(() => view, N2, reserve, order => {
    if (!validateOrder(view, order).ok) return false;
    view = applyOrder(view, order);
    orders.push(order);
    return true;
  });
  return orders;
}

const grants = (orders: Order[]) => orders.filter(o => o.kind === 'giveGrant');
const embassies = (orders: Order[]) => orders.filter(o => o.kind === 'proposeOverture' && o.overture === 'embassy');
const pacts = (orders: Order[]) => orders.filter(o => o.kind === 'proposeOverture' && o.overture === 'pact');
const grantTo = (targetId: string): Order => ({ kind: 'giveGrant', nationId: N2, targetId, amount: 1000, locked: false });
const embassyIn = (targetId: string): Order => ({ kind: 'proposeOverture', nationId: N2, overture: 'embassy', targetId });
const pactWith = (targetId: string): Order => ({ kind: 'proposeOverture', nationId: N2, overture: 'pact', targetId });

describe('FR-490 the numbers', () => {
  // Re-recorded by FR-542 (M13 close round, card Q117 (b)): embassyFromPoints 35 -> 25. From 35 the embassy came only on
  // turns 26 to 30, when the war on the player keeps the treasury at its upkeep reserve: 0 of 24 idle games had one.
  it('FR-490 FR-542 one $1,000 grant, on the 4 turns before each meeting, to a minor at 40 to 49 points; the embassy from 25; a pact adds 10', () => {
    expect(SCRIPTED_INFLUENCE).toMatchObject({ grant: 1000, grantTurns: 4, fromPoints: 40, toPoints: 49, embassyFromPoints: 25 });
    expect(COUNCIL).toMatchObject({ firstTurn: 10, interval: 10, minRelationPoints: 50 });
    expect(PACT_POINTS).toBe(10);
  });
});

describe('FR-490 grants before a Council', () => {
  it('FR-490 Sundmark at 44 with Valdoria and 30 with Testland on turn 26: the scripted player gives it a $1,000 grant', () => {
    expect(grants(scriptedPlayer(before(26, 44, 30), N2))).toEqual([grantTo(SUNDMARK)]);
  });

  it('FR-490 none at 39 points (below 40), nor at 44 against Testland\'s 46', () => {
    expect(grants(scriptedPlayer(before(26, 39, 30), N2))).toEqual([]);
    expect(grants(scriptedPlayer(before(26, 44, 46), N2))).toEqual([]);
  });

  it('FR-490 at 49 a grant; at 50 none (it already votes for Valdoria); a tie with the rival still gets one', () => {
    expect(grants(influence(before(26, 49, 30)))).toEqual([grantTo(SUNDMARK)]);
    expect(grants(influence(before(26, 50, 30)))).toEqual([]);
    expect(grants(influence(before(26, 44, 44)))).toEqual([grantTo(SUNDMARK)]);
  });

  it('FR-490 only on the 4 turns before a meeting: 6-9, 16-19, 26-29 and 36-39, read from COUNCIL', () => {
    const given = (turn: number) => grants(influence(before(turn, 44, 30))).length;
    const turns = Array.from({ length: 40 }, (_, i) => i + 1).filter(t => given(t) > 0);
    expect(turns).toEqual([6, 7, 8, 9, 16, 17, 18, 19, 26, 27, 28, 29, 36, 37, 38, 39]);
  });

  it('FR-490 at most one grant a turn, lowest id first: Sundmark and Lorran both at 44 with an embassy, Sundmark gets it', () => {
    const s = setPair(before(26, 44, 30), N2, LORRAN, { points: 44, consulates: [N2], embassies: [N2] });
    expect(grants(influence(s))).toEqual([grantTo(SUNDMARK)]);
  });

  it('FR-490 not to a minor it is at war with: Sundmark at war, Lorran at 44 with an embassy gets it', () => {
    let s = setPair(before(26, 44, 30), N2, LORRAN, { points: 44, consulates: [N2], embassies: [N2] });
    s = setPair(s, N2, SUNDMARK, { war: { aggressors: [N2], since: 20 } });
    expect(grants(influence(s))).toEqual([grantTo(LORRAN)]);
  });

  it('FR-490 not to a colony (a minor that is not free)', () => {
    const s = before(26, 44, 30);
    const colonised = { ...s, minorNations: s.minorNations.map(m => (m.id === SUNDMARK ? { ...m, colonyOf: N2 } : m)) };
    expect(grants(influence(colonised))).toEqual([]);
  });

  it('FR-490 not to the minor its own campaign targets (it would be at war with it soon)', () => {
    const s = setPair(setPair(before(26, 30, 30), N2, ARVELIA, { points: 44, embassies: [N2] }), N1, ARVELIA, { points: 30 });
    expect(campaignTarget(s, N2)).toBe(ARVELIA);
    expect(grants(influence(s))).toEqual([]);
  });

  it('FR-490 only while the treasury after the grant stays at the cash reserve or more', () => {
    const s = before(26, 44, 30);
    const reserve = cashReserve(s, N2);
    expect(grants(influence(setTreasury(s, N2, reserve + 1000)))).toEqual([grantTo(SUNDMARK)]);
    expect(grants(influence(setTreasury(s, N2, reserve + 999)))).toEqual([]);
  });

  it('FR-490 nor below the upkeep reserve: with a large army on turn 36, $1,000 above it is not enough when the grant would cut into it', () => {
    let s = addRegiments(before(36, 44, 30), N2, NE2, Array(30).fill('regulars'));
    const keep = upkeepReserve(s, N2);
    expect(keep).toBeGreaterThan(cashReserve(s, N2) + 1000);
    s = setTreasury(s, N2, keep + 999);
    expect(grants(scriptedPlayer(s, N2))).toEqual([]);
  });

  it('FR-498 on two-islands (no provinces, no Council) it gives no grant and orders no embassy on any turn', () => {
    for (const turn of [6, 26, 36]) {
      const orders = scriptedPlayer(setTreasury({ ...newGame({ seed: 1 }), turn }, N2, 20_000), N2);
      expect(grants(orders)).toEqual([]);
      expect(embassies(orders)).toEqual([]);
    }
  });
});

describe('FR-490 the embassy a grant needs (FR-162)', () => {
  it('FR-490 on a grant turn with no embassy in Sundmark (44 against 30) it orders the embassy, and no grant', () => {
    const orders = influence(before(26, 44, 30, false));
    expect(embassies(orders)).toEqual([embassyIn(SUNDMARK)]);
    expect(grants(orders)).toEqual([]);
  });

  // Re-recorded by FR-542: was "from 35 points: Sundmark at 36 gets the embassy, at 34 none". The other minors now go to
  // 20 points, since from 25 the start's 30 would court them.
  it('FR-490 FR-542 before the grant turns, from 25 points: Sundmark at 26 on turn 22 gets the embassy, at 24 none', () => {
    expect(embassies(influence(courting(22, 26, 20)))).toEqual([embassyIn(SUNDMARK)]);
    expect(embassies(influence(courting(22, 24, 20)))).toEqual([]);
  });

  // Re-recorded by FR-542: the same two cases, with the other minors at 20 points (see above).
  it('FR-490 none without a consulate there (an embassy needs one), and none when the rival has more points', () => {
    expect(embassies(influence(setPair(courting(22, 36, 30), N2, SUNDMARK, { consulates: [] })))).toEqual([]);
    expect(embassies(influence(courting(22, 36, 40)))).toEqual([]);
  });

  it('FR-490 only one embassy for the grants: with one in Sundmark, Lorran at 36 gets none', () => {
    const s = setPair(before(22, 36, 30), N2, LORRAN, { points: 36 });
    expect(embassies(influence(s))).toEqual([]);
  });

  // Re-recorded by FR-542: was "only while the treasury after the $5,000 stays at the cash reserve ($2,500) or more".
  // The floor is now the upkeep reserve the scripted player keeps for every order (FR-213 (a)); with the start's army on
  // turn 22 it is below the cash reserve. Through `scriptedPlayer`, since its `propose` holds that floor; no paper, so no
  // training spends first.
  it('FR-490 FR-542 only while the treasury after the $5,000 stays at the upkeep reserve or more (no longer the cash reserve)', () => {
    const s = setWarehouse(courting(22, 36, 30), N2, { paper: 0 });
    const keep = upkeepReserve(s, N2);
    expect(keep).toBeGreaterThan(0);
    expect(keep).toBeLessThan(cashReserve(s, N2));
    expect(embassies(scriptedPlayer(setTreasury(s, N2, keep + OVERTURE_COST.embassy), N2))).toEqual([embassyIn(SUNDMARK)]);
    expect(embassies(scriptedPlayer(setTreasury(s, N2, keep + OVERTURE_COST.embassy - 1), N2))).toEqual([]);
  });

  it('FR-490 none once the last meeting\'s grant turns are over (turn 40), nor on a meeting turn', () => {
    expect(influence(before(40, 44, 30, false))).toEqual([]);
    expect(influence(before(30, 44, 30, false))).toEqual([]);
  });

  it('FR-490 the embassy order reaches the scripted player\'s turn (economy, after the consulate step)', () => {
    expect(embassies(scriptedPlayer(before(22, 36, 30, false), N2))).toEqual([embassyIn(SUNDMARK)]);
  });

  // Re-recorded by FR-542: was "it never spends on Pellis or Lorran at the start's 30 points (below 35)" -> no order. From
  // 25 the start's 30 is courted: the embassy goes to Sundmark, the lowest id of the tied minors that do not border
  // Valdoria (Arvelia does); with every minor at 24 nothing is spent.
  it('FR-490 FR-542 at the start\'s 30 points everywhere the embassy goes to Sundmark (Arvelia borders Valdoria); at 24 everywhere nothing is spent', () => {
    expect(influence(before(22, 30, 30, false))).toEqual([embassyIn(SUNDMARK)]);
    let low = courting(22, 24, 20);
    for (const m of MINORS) low = setPair(low, N2, m, { points: 24 });
    expect(influence(low)).toEqual([]);
    expect(MINORS).toContain(PELLIS);
  });
});

describe('FR-542 the embassy and the pact before a Council (card Q117 (b))', () => {
  it('FR-542 the most points first: Lorran at 40 gets the embassy before Sundmark at 36 (was the lowest id)', () => {
    const s = setPair(courting(22, 36, 30), N2, LORRAN, { points: 40 });
    expect(embassies(influence(s))).toEqual([embassyIn(LORRAN)]);
  });

  it('FR-542 no embassy for the first meeting (turn 10): a minor at the start\'s 30 cannot reach 50 by then (30 + a pact\'s 10 + 4 grants\' 8 = 48); from turn 11 it is ordered', () => {
    for (const turn of [1, 6, 9, 10]) {
      expect(embassies(influence(courting(turn, 36, 30)))).toEqual([]);
      expect(embassySaving(courting(turn, 36, 30), N2)).toBe(0);
    }
    expect(embassies(influence(courting(11, 36, 30)))).toEqual([embassyIn(SUNDMARK)]);
  });

  it('FR-542 never in a minor that borders Valdoria: at war with Testland (so Arvelia is not the campaign target), Arvelia at 45 gets none, Sundmark at 26 gets it', () => {
    const s = atWarWithTestland(setPair(courting(12, 26, 20), N2, ARVELIA, { points: 45 }));
    expect(campaignTarget(s, N2)).toBe(N1);
    expect(embassies(influence(s))).toEqual([embassyIn(SUNDMARK)]);
    // at peace Arvelia is the minor the campaign takes from turn 10 (FR-274): the bordering one
    expect(campaignTarget({ ...continent(), turn: 12 }, N2)).toBe(ARVELIA);
  });

  it('FR-542 one embassy at a time: with one in Pellis (at 55, above the grants\' 49), Sundmark at 36 gets none', () => {
    const s = setPair(courting(22, 36, 30), N2, PELLIS, { points: 55, embassies: [N2] });
    expect(embassies(influence(s))).toEqual([]);
  });

  it('FR-542 the pact the turn after the embassy (free, +10): with the embassy in Sundmark it proposes one; none without it, none twice', () => {
    expect(OVERTURE_COST.pact).toBe(0);
    expect(pacts(influence(before(22, 36, 30)))).toEqual([pactWith(SUNDMARK)]);
    expect(pacts(influence(before(22, 36, 30, false)))).toEqual([]);
    expect(pacts(influence(setPair(before(22, 36, 30), N2, SUNDMARK, { pact: true })))).toEqual([]);
  });

  it('FR-542 an existing embassy cannot trigger a pact for the first meeting; the FR-490 grant window still applies', () => {
    const orders = influence(before(6, 44, 30));
    expect(pacts(orders)).toEqual([]);
    expect(grants(orders)).toEqual([grantTo(SUNDMARK)]);
  });

  it('FR-542 a pact requires an eligible minor even when the embassy is already held', () => {
    for (const [points, rival] of [[24, 20], [50, 30], [35, 36]]) {
      expect(pacts(influence(before(22, points, rival)))).toEqual([]);
    }
    expect(pacts(influence(before(22, 25, 25)))).toEqual([pactWith(SUNDMARK)]);
  });

  it('FR-542 no pact with a minor that borders Valdoria (at war with Testland, so not for being the target), nor on a meeting turn', () => {
    const s = atWarWithTestland(setPair(before(22, 36, 30, false), N2, ARVELIA, { points: 45, embassies: [N2] }));
    expect(campaignTarget(s, N2)).toBe(N1);
    expect(pacts(influence(s))).toEqual([]);
    expect(pacts(influence(setPair(s, N2, SUNDMARK, { embassies: [N2] })))).toEqual([pactWith(SUNDMARK)]);
    expect(pacts(influence(before(30, 36, 30)))).toEqual([]);
  });

  it('FR-542 the campaign takes no minor Valdoria holds a pact with (war on it would cost 20 points with every country)', () => {
    const s = { ...continent(), turn: 12 };
    expect(campaignTarget(s, N2)).toBe(ARVELIA);
    expect(campaignTarget(setPair(s, N2, ARVELIA, { pact: true }), N2)).not.toBe(ARVELIA);
  });

  it('FR-542 the saving: $5,000 while an embassy is wanted; nothing once one is held, without a consulate, or on two-islands', () => {
    expect(embassySaving(courting(22, 36, 30), N2)).toBe(OVERTURE_COST.embassy);
    expect(embassySaving(before(22, 36, 30), N2)).toBe(0);
    expect(embassySaving(setPair(courting(22, 36, 30), N2, SUNDMARK, { consulates: [] }), N2)).toBe(0);
    expect(embassySaving(setTreasury({ ...newGame({ seed: 1 }), turn: 22 }, N2, 20_000), N2)).toBe(0);
  });

  describe('FR-542 while the embassy is wanted, the campaign keeps its price', () => {
    /** FR-458's fixture on turn 12 (Arvelia the target, no field army): 3 trained, 3 experts, paper, `horses`, 1 armament. */
    const campaign = (horses: number, consulate: boolean): GameState => {
      const s = setIndustry(setWarehouse({ ...continent(), turn: 12 }, N2, { paper: 20, horses, armaments: 1 }), N2, { workers: { untrained: 0, trained: 3, expert: 3 } });
      return setPair(s, N2, SUNDMARK, { consulates: consulate ? [N2] : [] });
    };
    const training = (s: GameState) => scriptedPlayer(s, N2).filter(o => o.kind === 'trainWorkers');

    // Tuning 2 (FR-993): the floor is the level's; Normal's $2,500 (`SCRIPTED_GARRISON`, BEFORE_TUNING's) -> $2,000, so the price $3,000 -> $2,500.
    // T2 (FR-1275): Normal's floor $2,000 -> $1,500, so the price $2,500 -> $2,000.
    it('FR-542 FR-1275 the recruit: Cuirassiers at its price + Normal\'s $1,500 floor without a consulate in Sundmark; with one it waits for $5,000 more', () => {
      const price = computerSettings(campaign(2, false), N2).garrison.treasuryFloor + REGIMENTS.cuirassiers.cash;
      expect(price).toBe(2000);
      expect(embassySaving(campaign(2, true), N2)).toBe(OVERTURE_COST.embassy);
      expect(wantedRegiment(setTreasury(campaign(2, false), N2, price), N2)).toBe('cuirassiers');
      expect(wantedRegiment(setTreasury(campaign(2, true), N2, price + OVERTURE_COST.embassy - 1), N2)).toBeUndefined();
      expect(wantedRegiment(setTreasury(campaign(2, true), N2, price + OVERTURE_COST.embassy), N2)).toBe('cuirassiers');
    });

    // Tuning 2 (FR-988, FR-993): Normal's training also leaves the campaign's next recruit (its $2,000 floor + $500
    // Cuirassiers), and above that floor the campaign recruits Grenadiers ($1,000, no horse) first. FR-460's $1,500 ->
    // $4,500: $1,000 Grenadiers + $2,500 kept + $1,000 for one worker to expert.
    // T2 (FR-1275): the floor $2,000 -> $1,500, so $2,000 kept and $4,500 -> $4,000.
    it('FR-542 FR-988 FR-1275 the training ($4,000 recruits Grenadiers and trains 1 worker): with the embassy wanted it trains none', () => {
      const at = (cash: number, consulate: boolean) => setTreasury(campaign(0, consulate), N2, cash);
      expect(campaignSaving(campaign(0, false), N2)).toBe(2000);
      expect(wantedRegiment(at(4000, false), N2)).toBe('grenadiers');
      expect(training(at(3999, false))).toEqual([]);
      expect(training(at(4000, false)).length).toBe(1);
      expect(training(at(4000, true))).toEqual([]);
    });
  });
});

/**
 * FR-542 real games: the continent from `newGame`, Testland idle (End Turn only), no embassy preset; the turns on which
 * Valdoria's embassy and pact were made and its grants paid, and its Other Minor Nations votes at each meeting.
 * Tuning 2 (FR-992): the app's game, land `CURRENT_LAND_EDITION` with the level's start (was land 1, no `levelStart`).
 */
function idleGame(seed: number, turns: number, originalCouncil = false) {
  // T1 (FR-1271): militia regrowth; T5 (FR-1292): `originalCouncil` for the app's 41-turn game, else the old calendar
  let s: GameState = newGame({ seed, world: 'continent', landEdition: CURRENT_LAND_EDITION, levelStart: true, militiaRegrowth: true, originalCouncil });
  const done: string[] = [];
  const votes: Record<number, number> = {};
  const startEmbassies = s.minorNations.filter(m => s.diplomacy[pairKey(N2, m.id)]?.embassies.includes(N2)).length;
  for (let played = 0; played < turns && !s.gameOver; played++) {
    const turn = s.turn;
    const { state, events } = resolveTurn(s, computerOrders(s), s.seed);
    for (const e of events as GameEvent[]) {
      if (e.type === 'overture-done' && e.nationId === N2 && (e.overture === 'embassy' || e.overture === 'pact')) done.push(`${e.overture} ${e.targetId} ${turn}`);
      if (e.type === 'grant-paid' && e.nationId === N2) done.push(`grant ${e.targetId} $${e.amount} ${turn}`);
      if (e.type === 'council-met') votes[turn] = e.nominees.find(n => n.nationId === N2)?.otherMinorNations ?? 0;
    }
    s = state;
  }
  return { state: s, startEmbassies, done, votes, points: (minor: string) => s.diplomacy[pairKey(N2, minor)]?.points };
}

describe('FR-490 FR-542 real games from the start, no embassy preset (the row\'s example)', () => {
  // FR-516/517: funding the ship and collecting horses changes available cash and the campaign.
  // The pre-meeting grant example moves seed 11 -> 13: embassy 25 -> 17, pact 26 -> 18, grant 27 -> 28, points 48 -> 45.
  // FR-688 / FR-689 (rules "conquest"): Valdoria's conquered land changes its trade with Sundmark; points 45 -> 44.
  // Tuning 2 (FR-992, the app's game): seed 13 pays no grant before turn 30 (its first, $1,000, on turn 39), so the
  // example moves seed 13 -> 1: embassy 17, pact 18 and grant 28 as before, points 44 -> 45.
  // T2 (FR-1125, FR-1274, FR-1275): seed 1 pays no grant before turn 30 (its first, $1,000, on turn 38; points 44), so the
  // example moves seed 1 -> 12: embassy 17 and pact 18 as before, grant 28 -> 29, points 45 -> 47.
  // T5 (FR-1292): these games keep the old calendar (no `originalCouncil`), as an older save does; FR-1294 (Normal keeps
  // every worker its army wants, sells in a crunch from 17 turns before the end) moves the grant 29 -> 26 and Sundmark's
  // points at turn 30 47 -> 46.
  it('FR-542 seed 12 (old calendar): a funded grant to Sundmark before the turn-30 meeting still leaves it below the vote threshold', () => {
    const g = idleGame(12, 30);
    expect(g.startEmbassies).toBe(0);
    expect(g.done).toEqual([`embassy ${SUNDMARK} 17`, `pact ${SUNDMARK} 18`, `grant ${SUNDMARK} $1000 26`]);
    expect(g.votes[30]).toBe(0);
    expect(g.points(SUNDMARK)).toBe(46);
  }, 60_000);

  // FR-516/517: spare cargo supports the embassy; embassy 23 -> 17, pact 24 -> 18, grants [36,37] -> [29].
  // FR-245 review: buying only productive inputs changes Sundmark's trade on turns 33-35.
  // It enters turn 36 at 49 points instead of 52, so Valdoria pays a second grant: [29] -> [29,36].
  // FR-616: fishing changes trade and campaign spending. Grant turns [29,36] -> []; turn-40 minor votes 2 -> 1.
  // FR-516/517: the earlier pact gives a turn-20 vote, 0 -> 1.
  // FR-627 under FR-628: delivered town goods change Valdoria's minor trade; turn-40 free-minor votes 1 -> 2.
  // Tuning 2 (FR-992, the app's game): seed 1 now pays a grant on turn 28 (the example above), so this one moves
  // seed 1 -> 7: embassy 17 -> 18, pact 18 -> 19, votes {10:0, 20:1, 30:0, 40:2} -> {10:0, 20:1, 30:1, 40:2}.
  // T2 (FR-1125, FR-1274, FR-1275): embassy and pact as before, votes {10:0, 20:1, 30:1, 40:2} -> {10:0, 20:0, 30:1, 40:3}.
  it('FR-542 FR-510 seed 7 (old calendar): commerce and a pact earn Sundmark without a grant', () => {
    const g = idleGame(7, 40);
    expect(g.startEmbassies).toBe(0);
    expect(g.done).toEqual([`embassy ${SUNDMARK} 18`, `pact ${SUNDMARK} 19`]);
    expect(g.votes).toEqual({ 10: 0, 20: 0, 30: 1, 40: 3 });
    expect(councilCell(councilVote(g.state, COUNCIL.firstTurn)!, N2, 'otherMinorNations')).toEqual(['province-minor-2']);
  }, 60_000);

  // T5 (FR-1292, FR-1293): the app's game, 41 turns with the original Council, courted from turn 11
  it('FR-542 FR-1293 seed 2 (the app\'s 41-turn game): the embassy and the pact on turns 17 and 18, no grant, 2 Other Minor Nations votes at the turn-41 meeting', () => {
    const g = idleGame(2, 41, true);
    expect(g.startEmbassies).toBe(0);
    expect(g.done).toEqual([`embassy ${SUNDMARK} 17`, `pact ${SUNDMARK} 18`]);
    expect(g.votes).toEqual({ 41: 2 });
    expect(g.state.gameOver).toMatchObject({ turn: 41, reason: 'council', winnerId: N2 });
  }, 60_000);
});

// FR-1159 (J5 review): the computer's Council plans read the game's schedule. Under `originalCouncil` the first meeting is
// turn 41 and the next 81 (every 40); the grants run on the 4 turns before each, and the pact (free, +10 points) comes
// only before a meeting after the first (FR-542), so turns 77 to 80 here, not 37 to 40 — until T5 (FR-1293): every scripted
// nation courts the original Council's first meeting too, from turn 11.
describe('FR-1159 planInfluence under the original Council calendar', () => {
  const original = (s: GameState): GameState => ({ ...s, originalCouncil: true, turnLimit: 130 });

  it('FR-1159 a grant on turns 37-40, 77-80 and 117-120 only; an unmarked game keeps 6-9, 16-19, 26-29 and 36-39', () => {
    const given = (turn: number, mark: boolean) => grants(influence(mark ? original(before(turn, 44, 30)) : before(turn, 44, 30))).length;
    const turns = (mark: boolean) => Array.from({ length: 120 }, (_, i) => i + 1).filter(t => given(t, mark) > 0);
    expect(turns(true)).toEqual([37, 38, 39, 40, 77, 78, 79, 80, 117, 118, 119, 120]);
    expect(turns(false).slice(0, 8)).toEqual([6, 7, 8, 9, 16, 17, 18, 19]);
  });

  // Re-recorded by T5 (FR-1293): was "before the second meeting (turn 78), not the first (turn 38)"; the first meeting is
  // now courted from turn 11 (the turn after the old calendar's first meeting) on every level and by the yardstick
  it('FR-1159 FR-1293 the pact with an embassy minor comes before the first meeting from turn 11 (turn 38, turn 11; not turn 10) and before the second (turn 78)', () => {
    const embassyHeld = (turn: number, difficulty: Difficulty = 'normal') => ({ ...original(before(turn, 30, 20)), difficulty });
    expect(pacts(influence(embassyHeld(38)))).toEqual([pactWith(SUNDMARK)]);
    expect(pacts(influence(embassyHeld(11)))).toEqual([pactWith(SUNDMARK)]);
    expect(pacts(influence(embassyHeld(10)))).toEqual([]);
    expect(pacts(influence(embassyHeld(38, 'hard')))).toEqual([pactWith(SUNDMARK)]);
    expect(pacts(influence(embassyHeld(78)))).toEqual([pactWith(SUNDMARK)]);
    // an unmarked game never courts its first meeting (turn 10), whatever the level
    expect(pacts(influence({ ...before(8, 30, 20), difficulty: 'normal' }))).toEqual([]);
    // the unmarked game's second meeting is turn 20: turn 18 proposes the pact
    expect(pacts(influence(before(18, 30, 20)))).toEqual([pactWith(SUNDMARK)]);
  });

  it('FR-1159 the trade inputs open one interval before the last meeting: turn 81 for a turn-121 last meeting, not turn 80', () => {
    const expanded = withSecondIndiaman(setPair(before(31, 45, 30), N2, ARVELIA, { consulates: [] }));
    const stocks = { cotton: 0, coal: 2, ironOre: 3, timber: 20 };
    const at = (turn: number) => councilTradeInputs({ ...original(expanded), turnLimit: 121, turn }, N2, stocks);
    expect(at(80)).toEqual([]);
    expect(at(81)).toEqual(['cotton', 'coal', 'ironOre']);
  });
});
