// FR-688, FR-689 (play-test 2026-12-02, Arvelia): what a Minor Nation's land is worth to the Great Power that takes its
// capital. Rules 08 §4 and 03 §5 [M p18, p35]: conquered land works like home land, its resources enter the
// conqueror's network and its depots link to the former capital (rules 04 §3); the minor's own land is undeveloped
// (it works level 0 and mines by hand, rules 02), while tiles a Great Power developed there stay at their level.
import { describe, it, expect } from 'vitest';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import { combatSystem } from '@/engine/systems/combatSystem';
import { transportConnectivitySystem } from '@/engine/systems/transportConnectivitySystem';
import { collectingHub, fishingGroundsOf, rawFreightSupply } from '@/engine/systems/logisticsSystem';
import { transferProvince } from '@/engine/world/provinces';
import { addDepot, addRailroad } from '@/engine/systems/railroadSystem';
import { canBuildRailAt, getNeighborCoords } from '@/engine/map/mapHelpers';
import { makeColony } from '@/engine/army/conquest';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { N1, N2, setPair, tileAt } from './fixtures';
import { ARVELIA, ARVELIA_P, clearArmy, continent, NE1, relocate } from './armyFixtures';

const R1 = 'regiment-1';
const CAPITAL = '11-4';

function ordered(s: GameState, ...orders: Order[]): GameState {
  return orders.reduce((state, order) => {
    const { state: next, result } = tryApplyOrder(state, order);
    if (!result.ok) throw new Error(`${order.kind} refused: ${result.reason}`);
    return next;
  }, s);
}

/** Testland's 1st Regulars march on Arvelia, undefended and at war with Testland. */
function attackOnArvelia(start = continent('partners')): GameState {
  let s = setPair(relocate(clearArmy(start, ARVELIA, ARVELIA_P), [R1], NE1), N1, ARVELIA,
    { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
  s = ordered(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: [R1], toProvinceId: ARVELIA_P });
  return s;
}

function combat(s: GameState): GameState {
  const events: GameEvent[] = [];
  return combatSystem(s, createTurnContext({ turn: s.turn, seed: s.seed, emit: e => events.push(e) }));
}

const arveliaTiles = (s: GameState) => s.provinces.find(p => p.id === ARVELIA_P)!.tileIds.map(id => tileAt(s, id));
const ring = (s: GameState) => {
  const { x, y } = tileAt(s, CAPITAL);
  return getNeighborCoords(s.map, x, y).map(([nx, ny]) => s.map.tiles[ny][nx]).filter(t => t.provinceId === ARVELIA_P);
};

/** Arvelia taken, and the settlement's connectivity phase run. */
const conquered = (start?: GameState) => transportConnectivitySystem(combat(attackOnArvelia(start)), createTurnContext({ turn: 1, seed: 1 }));

describe('FR-688 the conquered capital collects for its conqueror', () => {
  it('FR-688 the former capital is a hub of the conqueror: every Arvelia tile next to it is collected by it', () => {
    const s = conquered();
    expect(s.transportNetwork.railroadNetworks![N1].formerCapitals).toEqual([{ x: 11, y: 4 }]);
    expect(ring(s).length).toBeGreaterThan(0);
    for (const tile of ring(s)) expect(collectingHub(s, N1, tile.id)).toEqual({ tileId: CAPITAL, kind: 'former-capital' });
  });

  it('FR-688 the ring\'s timber, cotton and horses enter the conqueror\'s freight; nothing came from Arvelia before', () => {
    const before = rawFreightSupply(transportConnectivitySystem(attackOnArvelia(), createTurnContext({ turn: 1, seed: 1 })), N1);
    const s = conquered();
    const after = rawFreightSupply(s, N1);
    const ringTimber = ring(s).filter(t => t.resource?.type === ResourceType.Timber).length;
    expect(ringTimber).toBeGreaterThan(0);
    // Level 0 timber yields 1 a tile (FR-689 put the land back at level 0)
    expect((after[ResourceType.Timber] ?? 0) - (before[ResourceType.Timber] ?? 0)).toBe(ringTimber);
  });

  it('FR-688 rail can be laid from the former capital and a depot linked to it is active', () => {
    let s = conquered();
    const touches = (a: { x: number; y: number }, b: { x: number; y: number }) => getNeighborCoords(s.map, a.x, a.y).some(([x, y]) => x === b.x && y === b.y);
    const far = arveliaTiles(s).find(t => t.id !== CAPITAL && !ring(s).includes(t) && ring(s).some(r => touches(r, t)))!;
    const step = ring(s).find(r => touches(r, far))!;
    expect(canBuildRailAt(s.map, step.x, step.y, N1)).toBe(true);
    s = addRailroad(s, N1, { x: step.x, y: step.y });
    s = addRailroad(s, N1, { x: far.x, y: far.y }, { x: step.x, y: step.y });
    s = addDepot(s, N1, { x: far.x, y: far.y });
    s = transportConnectivitySystem(s, createTurnContext({ turn: 1, seed: 1 }));
    expect(s.transportNetwork.railroadNetworks![N1].depots.find(d => d.x === far.x && d.y === far.y)?.isActive).toBe(true);
  });

  it('FR-688 a whole turn: the capture turn\'s settlement ships Arvelia timber to the conqueror\'s warehouse', () => {
    const start = attackOnArvelia();
    const timber = (s: GameState) => s.nations.find(n => n.id === N1)!.warehouse[ResourceType.Timber] ?? 0;
    const unmoved = resolveTurn(setPair(start, N1, ARVELIA, { war: undefined }), {});
    const { state } = resolveTurn(start, {});
    expect(state.provinces.find(p => p.id === ARVELIA_P)!.ownerId).toBe(N1);
    expect(timber(state)).toBeGreaterThan(timber(unmoved.state));
  });

  it('FR-688 a coastal former capital collects land only, no fish: its port must be rebuilt (rules 08 §4)', () => {
    const start = continent('partners');
    const site = start.minorNations.map(m => tileAt(start, m.capitalTileId))
      .find(t => getNeighborCoords(start.map, t.x, t.y).some(([x, y]) => ['water', 'coast'].includes(start.map.tiles[y][x].terrain)))!;
    const s = transportConnectivitySystem(transferProvince(start, site.provinceId!, N1), createTurnContext({ turn: 1, seed: 1 }));
    expect(s.transportNetwork.railroadNetworks![N1].formerCapitals).toEqual([{ x: site.x, y: site.y }]);
    expect([...fishingGroundsOf(s.map, N1, s.transportNetwork.railroadNetworks![N1]).values()].filter(h => h.tileId === site.id)).toEqual([]);
  });

  it('FR-688 a Great Power holds no former capital of its own: Valdoria\'s network is unchanged', () => {
    const s = conquered();
    expect(s.transportNetwork.railroadNetworks![N2].formerCapitals).toBeUndefined();
  });
});

describe('FR-689 a Minor Nation\'s land taken by force is undeveloped', () => {
  it('FR-689 every Arvelia tile is back at level 0, discovery kept; before the war the minor worked some at level 1', () => {
    const start = attackOnArvelia();
    expect(arveliaTiles(start).some(t => (t.resource?.level ?? 0) > 0)).toBe(true);
    const s = combat(start);
    for (const [i, tile] of arveliaTiles(s).entries()) {
      const was = arveliaTiles(start)[i];
      if (!was.resource) continue;
      expect(tile.resource).toEqual({ ...was.resource, level: 0 });
    }
  });

  it('FR-689 a tile a Great Power developed there (its holding) passes to the winner at its level', () => {
    const tileId = '10-3';
    let start = continent('partners');
    start = { ...start, overseasLand: { [tileId]: { tileId, holderId: N2, minorId: ARVELIA, turn: 1, price: 2000 } } };
    start = { ...start, map: { ...start.map, tiles: start.map.tiles.map(row => row.map(t => t.id === tileId ? { ...t, resource: { ...t.resource!, level: 2 } } : t)) } };
    const s = combat(attackOnArvelia(start));
    expect(tileAt(s, tileId).resource?.level).toBe(2);
    expect(tileAt(s, '13-3').resource?.level).toBe(0);
  });

  it('FR-641 a turn replayed under "medals" keeps the old rules: levels stay and the held capital collects nothing', () => {
    const start = attackOnArvelia();
    const ctx = createTurnContext({ turn: start.turn, seed: start.seed, rulesRevision: 'medals' });
    const s = transportConnectivitySystem(combatSystem(start, ctx), ctx);
    expect(s.provinces.find(p => p.id === ARVELIA_P)!.ownerId).toBe(N1);
    expect(arveliaTiles(s).map(t => t.resource)).toEqual(arveliaTiles(start).map(t => t.resource));
    expect(s.transportNetwork.railroadNetworks![N1].formerCapitals).toBeUndefined();
    expect(collectingHub(s, N1, ring(s)[0].id)).toBeUndefined();
  });

  it('FR-689 a minor that joins the empire keeps its levels', () => {
    const start = continent('partners');
    const s = makeColony(start, ARVELIA, N1, () => {}, 'joined');
    expect(arveliaTiles(s).map(t => t.resource)).toEqual(arveliaTiles(start).map(t => t.resource));
  });
});
