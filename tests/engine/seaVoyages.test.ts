// FR-780 to FR-783: voyages through the sea regions. A squadron crosses the named sea regions (FR-696) at the speed of
// its slowest ship (rules 08 §6: "Speed: sea zones per turn"), so a far coast can take more than one turn; while at sea
// it holds no coast (closes no port, fights nobody, is not repaired) and counts as the nation's one squadron at sea.
import { describe, expect, it } from 'vitest';
import { WARSHIPS } from '@/definisions/ships';
import { blockadeOrder, coastalDefenceOrder } from '@/engine/ai/navalDefence';
import { capitalProvinceOf } from '@/engine/army/armies';
import { seaRegionsOf } from '@/engine/map/seaRegions';
import { approachesOf, fleetUnderway, homeApproach, homeFleet, isPortClosed, withFleets } from '@/engine/navy/fleets';
import { approachRegion, fleetRegion, seaRegionGraph, seaRoute, squadronSpeed, turnsToArrival, voyageRoute, voyageTurns } from '@/engine/navy/voyages';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { SetFleetMissionOrder } from '@/engine/orders/Order';
import { createTurnContext } from '@/engine/turn/context';
import { interceptionsSystem } from '@/engine/systems/interceptionsSystem';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import type { Fleet, Ship } from '@/types/Navy';
import { continent } from './armyFixtures';
import { deepFreeze, N1, N2, setPair } from './fixtures';

const ship = (owner: string, type: 'frigate' | 'shipOfTheLine', n = 1): Ship => {
  const { type: shipType, firepower, range, armour, hull, battleMove, speed } = WARSHIPS[type];
  return { id: `${owner}-${type}-${n}`, type: shipType, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};
const squadron = (owner: string, ships: Ship[], extra: Partial<Fleet> = {}): Fleet =>
  ({ id: 'fleet-' + owner, name: owner + ' squadron', ownerNationId: owner, location: 'berth', aggression: 'normal', ships, ...extra });
const order = (nationId: string, fleetId: string, mission: SetFleetMissionOrder['mission'], provinceId?: string): SetFleetMissionOrder =>
  ({ kind: 'setFleetMission', nationId, fleetId, mission, ...(provinceId && { provinceId }) });
const atWar = (s: GameState) => setPair(s, N1, N2, { war: { since: 1, aggressors: [N1] } });
const enemyCapital = (s: GameState) => capitalProvinceOf(s, N2)!.id;
/** End Turn with these orders of N1, then with none. */
const turn = (s: GameState, ...orders: SetFleetMissionOrder[]) => resolveTurn(s, orders.length ? { [N1]: orders } : {}).state;
const ours = (s: GameState) => s.fleets.find(f => f.ownerNationId === N1)!;

describe('FR-780 the length of a voyage', () => {
  it('the region graph is symmetric and every route is a chain of neighbours, the same each time', () => {
    const s = continent();
    const graph = seaRegionGraph(s.map);
    expect([...graph.keys()].sort()).toEqual(seaRegionsOf(s.map).regions.map(r => r.id).sort());
    for (const [id, next] of graph) for (const n of next) expect(graph.get(n)).toContain(id);
    const ids = [...graph.keys()];
    for (const a of ids) for (const b of ids) {
      const route = seaRoute(s.map, a, b)!;
      expect(route[0]).toBe(a);
      expect(route.at(-1)).toBe(b);
      for (let i = 1; i < route.length; i++) expect(graph.get(route[i - 1])).toContain(route[i]);
      expect(seaRoute(s.map, a, b)).toEqual(route);
      expect(route.length).toBe(seaRoute(s.map, b, a)!.length);
    }
  });

  it('one turn per speed region boundaries, at least one: the slowest ship sets the speed', () => {
    expect(voyageTurns(['a'], 3)).toBe(1);
    expect(voyageTurns(['a', 'b', 'c', 'd'], 3)).toBe(1);
    expect(voyageTurns(['a', 'b', 'c', 'd'], 2)).toBe(2);
    expect(voyageTurns(['a', 'b', 'c', 'd', 'e', 'f'], 2)).toBe(3);
    expect(squadronSpeed({ ships: [ship(N1, 'frigate')] })).toBe(3);
    expect(squadronSpeed({ ships: [ship(N1, 'frigate'), ship(N1, 'shipOfTheLine')] })).toBe(2);
  });

  it('on the continent our capital to the rival capital crosses three regions: a Frigate in one turn, a Ship-of-the-Line in two', () => {
    const s = atWar(continent());
    const to = { provinceId: enemyCapital(s), seaId: homeApproach(s, N2)!.seaId };
    const frigates = withFleets(s, [squadron(N1, [ship(N1, 'frigate')])]);
    const route = voyageRoute(frigates, ours(frigates), to)!;
    expect(route).toHaveLength(4);
    expect(route[0]).toBe(approachRegion(s, homeApproach(s, N1)!));
    expect(route.at(-1)).toBe(approachRegion(s, to));

    const fast = turn(frigates, order(N1, ours(frigates).id, 'sail', to.provinceId));
    expect(ours(fast)).toMatchObject({ approach: to });
    expect(ours(fast).voyage).toBeUndefined();

    const line = withFleets(s, [squadron(N1, [ship(N1, 'frigate'), ship(N1, 'shipOfTheLine')])]);
    const first = turn(line, order(N1, ours(line).id, 'sail', to.provinceId));
    expect(ours(first).approach).toBeUndefined();
    expect(ours(first).voyage).toEqual({ to, route, reached: 2 });
    expect(fleetRegion(first, ours(first))).toBe(route[2]);
    expect(turnsToArrival(ours(first))).toBe(1);
    const second = turn(first);
    expect(ours(second).voyage).toBeUndefined();
    expect(ours(second)).toMatchObject({ approach: to, location: to.seaId });
    expect(ours(second).mission).toBeUndefined();
    expect(isPortClosed(second, N2, to.provinceId, to.seaId)).toBe(true);
  });

  it('a coast within the speed is reached in one turn, and the arrival keeps its Patrol or Move', () => {
    const s = atWar(continent());
    const line = withFleets(s, [squadron(N1, [ship(N1, 'shipOfTheLine')])]);
    const sea = homeApproach(s, N1)!.seaId;
    const home = capitalProvinceOf(s, N1)!.id;
    const near = s.provinces.find(p => p.id !== home && approachesOf(s, p.id).some(a => a.seaId === sea &&
      voyageRoute(s, ours(line), a)!.length - 1 <= 2))!;
    expect(ours(turn(line, order(N1, ours(line).id, 'patrol', near.id)))).toMatchObject({ approach: { provinceId: near.id }, mission: 'patrol' });
    const far = withFleets(s, [squadron(N1, [ship(N1, 'shipOfTheLine')])]);
    const sailing = turn(far, order(N1, ours(far).id, 'move', enemyCapital(s)));
    expect(ours(sailing).voyage?.mission).toBe('move');
    expect(ours(turn(sailing))).toMatchObject({ mission: 'move', approach: { provinceId: enemyCapital(s) } });
  });

  it('the turn system does not change the state it is given', () => {
    const s = atWar(continent());
    const line = withFleets(s, [squadron(N1, [ship(N1, 'shipOfTheLine')])]);
    const planned = deepFreeze(tryApplyOrder(line, order(N1, ours(line).id, 'sail', enemyCapital(s))).state);
    const once = interceptionsSystem(planned, createTurnContext({ turn: planned.turn }));
    expect(ours(once).voyage?.reached).toBe(2);
    const twice = interceptionsSystem(deepFreeze({ ...once, intents: [] }), createTurnContext({ turn: once.turn }));
    expect(ours(twice).voyage).toBeUndefined();
  });
});

describe('FR-781 a squadron at sea between coasts', () => {
  function underway() {
    const s = atWar(continent());
    const line = withFleets(s, [squadron(N1, [ship(N1, 'shipOfTheLine')], { ships: [{ ...ship(N1, 'shipOfTheLine'), hullDamage: 10 }] })]);
    return turn(line, order(N1, ours(line).id, 'sail', enemyCapital(s)));
  }

  it('holds no coast: no port is closed, it is not at the berth and is not repaired', () => {
    const s = underway();
    const fleet = ours(s);
    expect(fleet.voyage).toBeDefined();
    expect(homeFleet(s, N1)).toBeUndefined();
    expect(fleetUnderway(s, N1)?.id).toBe(fleet.id);
    expect(fleet.ships[0].hullDamage).toBe(10);
    const to = homeApproach(s, N2)!;
    expect(isPortClosed(s, N2, to.provinceId, to.seaId)).toBe(false);
  });

  it('meets no squadron at sea: an enemy holding the coast it left is not fought until it arrives somewhere', () => {
    const s = underway();
    const enemy = squadron(N2, [ship(N2, 'frigate', 7)], { approach: homeApproach(s, N1)! });
    const both = withFleets(s, [...s.fleets, enemy]);
    const next = resolveTurn(both, {});
    expect(next.events.filter(e => e.type === 'naval-engagement')).toEqual([]);
  });

  it('is the one squadron at sea: ships built meanwhile stay at the berth and cannot sail, and join it when it is home', () => {
    const s = underway();
    const fresh = { ...squadron(N1, [ship(N1, 'frigate', 5)]), id: 'fleet-new' };
    const both = withFleets(s, [...s.fleets, fresh]);
    expect(homeFleet(both, N1)?.id).toBe('fleet-new');
    expect(tryApplyOrder(both, order(N1, 'fleet-new', 'sail', enemyCapital(s))).result).toEqual({ ok: false, reason: 'invalid-target' });
    const after = turn(both);
    expect(after.fleets.filter(f => f.ownerNationId === N1)).toHaveLength(2);
  });
});

describe('FR-782 orders to a squadron at sea', () => {
  const setUp = () => {
    const s = atWar(continent());
    const line = withFleets(s, [squadron(N1, [ship(N1, 'shipOfTheLine')])]);
    return turn(line, order(N1, ours(line).id, 'sail', enemyCapital(s)));
  };

  it('sailing again to the coast it is bound for is refused; a new mission there is kept for the arrival', () => {
    const s = setUp();
    const id = ours(s).id;
    expect(tryApplyOrder(s, order(N1, id, 'sail', enemyCapital(s))).result).toEqual({ ok: false, reason: 'already-in-place' });
    expect(tryApplyOrder(s, order(N1, id, 'blockade', enemyCapital(s))).result).toEqual({ ok: false, reason: 'already-in-place' });
    expect(tryApplyOrder(s, order(N1, id, 'station')).result.ok).toBe(false);
    const patrol = turn(s, order(N1, id, 'patrol', enemyCapital(s)));
    expect(ours(patrol)).toMatchObject({ approach: { provinceId: enemyCapital(s) }, mission: 'patrol' });
  });

  it('a new coast turns it from where it is now; Return takes it home the same way', () => {
    const s = setUp();
    const id = ours(s).id;
    const other = s.provinces.find(p => p.ownerId !== N1 && p.id !== enemyCapital(s) && approachesOf(s, p.id).length > 0)!;
    const to = approachesOf(s, other.id)[0];
    const planned = tryApplyOrder(s, order(N1, id, 'sail', other.id));
    expect(planned.result).toEqual({ ok: true });
    const route = voyageRoute(s, ours(s), to)!;
    expect(route[0]).toBe(fleetRegion(s, ours(s)));
    const turned = resolveTurn(planned.state, {}).state;
    if (route.length - 1 <= 2) expect(ours(turned).approach?.provinceId).toBe(other.id);
    else expect(ours(turned).voyage).toMatchObject({ to: { provinceId: other.id }, reached: 2 });

    const home = voyageRoute(s, ours(s), undefined)!;
    const back = turn(s, order(N1, id, 'return'));
    if (home.length - 1 <= 2) expect(homeFleet(back, N1)?.id).toBe(id);
    else expect(ours(back).voyage).toMatchObject({ reached: 2 });
    expect(ours(back).voyage?.to).toBeUndefined();
    // Return to a squadron already going home is refused
    if (ours(back).voyage) expect(tryApplyOrder(back, order(N1, id, 'return')).result).toEqual({ ok: false, reason: 'already-in-place' });
  });
});

describe('FR-783 the computer waits for its squadron at sea', () => {
  it('no blockade or coastal defence order while its squadron is under way', () => {
    const s = atWar(continent());
    const line = withFleets(s, [squadron(N2, [ship(N2, 'shipOfTheLine')])]);
    const target = capitalProvinceOf(s, N1)!.id;
    expect(blockadeOrder(line, N2)).toEqual(order(N2, 'fleet-' + N2, 'sail', target));
    const sailing = resolveTurn(line, { [N2]: [order(N2, 'fleet-' + N2, 'sail', target)] }).state;
    const theirs = sailing.fleets.find(f => f.ownerNationId === N2)!;
    expect(theirs.voyage).toBeDefined();
    expect(blockadeOrder(sailing, N2)).toBeUndefined();
    // A rival squadron off its coast would otherwise make it buy a Frigate
    const threatened = withFleets(sailing, [...sailing.fleets, squadron(N1, [ship(N1, 'frigate')], { approach: homeApproach(s, N2)! })]);
    expect(coastalDefenceOrder(threatened, N2)).toBeUndefined();
  });
});
