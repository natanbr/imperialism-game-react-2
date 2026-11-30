// FR-672 to FR-674 (M18s): the computer blockades. Continent seed 1: Testland (nation-1) and Valdoria (nation-2) at war;
// Valdoria is scripted and has one Frigate. Both home approaches lie on the same sea.
import { describe, expect, it } from 'vitest';
import { WARSHIPS } from '@/definisions/ships';
import { blockadeOrder } from '@/engine/ai/navalDefence';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { newGame } from '@/engine/newGame';
import { approachesOf, homeApproach, withFleets } from '@/engine/navy/fleets';
import { applyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameEvent } from '@/engine/turn/context';
import type { GameState } from '@/types/GameState';
import type { Fleet } from '@/types/Navy';
import { ResourceType } from '@/types/Resource';
import { frigate } from './blockadeFixture';
import { N1, N2, setPair } from './fixtures';

const PELLIS = 'minor-4';
const atWar = (): GameState => {
  let s = setPair(newGame({ seed: 1, world: 'continent' }), N1, N2, { war: { since: 1, aggressors: [N2] } });
  s = setPair(s, N1, PELLIS, { consulates: [N1] });
  return setPair(s, N2, PELLIS, { consulates: [N2] });
};
/** The nation's Frigate at its home berth. */
const atBerth = (s: GameState, nationId: string, id = `fleet-${nationId}`): Fleet => {
  const fleet: Fleet = { ...frigate(nationId, homeApproach(s, nationId)!), id, location: 'berth' };
  delete fleet.approach;
  return fleet;
};
/** Valdoria's Frigate at its berth, nothing else at sea. */
const ready = (): GameState => { const s = atWar(); return withFleets(s, [atBerth(s, N2)]); };
const sailToTestland = (s: GameState): Order =>
  ({ kind: 'setFleetMission', nationId: N2, fleetId: `fleet-${N2}`, mission: 'sail', provinceId: homeApproach(s, N1)!.provinceId });
const fleetOrders = (s: GameState) => scriptedPlayer(s, N2).filter(o => o.kind === 'setFleetMission');

describe('FR-672 the computer blockades', () => {
  it('the fixture: both home approaches lie on one sea', () => {
    const s = atWar();
    expect(homeApproach(s, N1)!.seaId).toBe(homeApproach(s, N2)!.seaId);
  });

  it('at war, with an undamaged squadron at its berth and no threat, it sails to the enemy home approach', () => {
    const s = ready();
    expect(blockadeOrder(s, N2)).toEqual(sailToTestland(s));
    expect(fleetOrders(s)).toEqual([sailToTestland(s)]);
  });

  it('not at war, with no fleet, a damaged hull or a mission pending: no blockade', () => {
    const s = ready();
    expect(fleetOrders(setPair(s, N1, N2, { war: undefined }))).toEqual([]);
    expect(blockadeOrder(withFleets(s, []), N2)).toBeUndefined();
    const damaged = withFleets(s, [{ ...s.fleets[0], ships: s.fleets[0].ships.map(ship => ({ ...ship, hullDamage: 5 })) }]);
    expect(blockadeOrder(damaged, N2)).toBeUndefined();
    const pending = applyOrder(s, sailToTestland(s));
    expect(blockadeOrder(pending, N2)).toBeUndefined();
  });

  it('a stronger enemy squadron on the target approach keeps it home; an equal one does not', () => {
    const s = ready();
    const line: Fleet = { ...frigate(N1, homeApproach(s, N1)!), name: 'Ships-of-the-Line',
      ships: [{ ...WARSHIPS.shipOfTheLine, id: `ship-${N1}`, experience: 0 }] };
    expect(blockadeOrder(withFleets(s, [...s.fleets, line]), N2)).toBeUndefined();
    expect(blockadeOrder(withFleets(s, [...s.fleets, frigate(N1, homeApproach(s, N1)!)]), N2)).toEqual(sailToTestland(s));
  });

  it('a threatened port of its own comes first (FR-557): the squadron relieves it instead', () => {
    const s = ready();
    const threat = withFleets(s, [...s.fleets, frigate(N1, homeApproach(s, N2)!)]);
    expect(blockadeOrder(threat, N2)).toBeUndefined();
    expect(fleetOrders(threat)).toEqual([{ kind: 'setFleetMission', nationId: N2, fleetId: `fleet-${N2}`, mission: 'sail',
      provinceId: homeApproach(s, N2)!.provinceId }]);
  });

  it('a squadron left on its own approach after relieving it sails on to blockade', () => {
    const s = ready();
    const onOwn = withFleets(s, [frigate(N2, homeApproach(s, N2)!)]);
    expect(blockadeOrder(onOwn, N2)).toEqual(sailToTestland(s));
  });
});

describe('FR-673 hold, then come home', () => {
  const holding = () => { const s = atWar(); return withFleets(s, [frigate(N2, homeApproach(s, N1)!)]); };
  it('while the war lasts it holds the enemy approach: no order', () => {
    expect(fleetOrders(holding())).toEqual([]);
  });
  it('at peace it is ordered home', () => {
    const peace = setPair(holding(), N1, N2, { war: undefined });
    expect(fleetOrders(peace)).toEqual([{ kind: 'setFleetMission', nationId: N2, fleetId: `fleet-${N2}`, mission: 'return' }]);
  });
});

type Caught = Extract<GameEvent, { type: 'merchants-intercepted' }>;
describe('FR-674 played end to end', () => {
  it('the scripted order closes the enemy home approach next resolution, and its deals are then intercepted', () => {
    const s = ready();
    const turn1 = resolveTurn(s, { [N2]: scriptedPlayer(s, N2) }, 1).state;
    expect(turn1.fleets.find(f => f.ownerNationId === N2)?.approach).toEqual(homeApproach(s, N1));
    const buyCotton: Order = { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Cotton, amount: 2 };
    const caught = Array.from({ length: 40 }, (_, i) => i + 1).flatMap(seed =>
      resolveTurn(turn1, { [N1]: [buyCotton] }, seed).events.filter((e): e is Caught => e.type === 'merchants-intercepted'));
    expect(caught.length).toBeGreaterThan(0);
    expect(caught.every(e => e.nationId === N1 && e.blockaderId === N2)).toBe(true);
  });

  it('a world with no fleets gets no fleet order at war or at peace', () => {
    const s = atWar();
    expect(fleetOrders(s)).toEqual([]);
    expect(fleetOrders(setPair(s, N1, N2, { war: undefined }))).toEqual([]);
  });
});

describe('FR-673 a contest is kept', () => {
  it("on a minor's approach facing an enemy squadron it holds; with the enemy gone it comes home", () => {
    const s = atWar();
    const sea = homeApproach(s, N1)!.seaId;
    const minorCoast = s.provinces.filter(p => p.ownerId.startsWith('minor-'))
      .flatMap(p => approachesOf(s, p.id)).find(a => a.seaId === sea)!;
    expect(minorCoast).toBeDefined();
    const contested = withFleets(s, [frigate(N2, minorCoast, [`fleet-${N1}`]), frigate(N1, minorCoast, [`fleet-${N2}`])]);
    expect(fleetOrders(contested)).toEqual([]);
    expect(fleetOrders(withFleets(s, [frigate(N2, minorCoast)]))).toEqual([{ kind: 'setFleetMission', nationId: N2, fleetId: `fleet-${N2}`, mission: 'return' }]);
  });
});
