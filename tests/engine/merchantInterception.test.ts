// FR-667 to FR-669, FR-671 (M18r): merchants intercepted at sea. Testland (nation-1) is at war with Valdoria (nation-2);
// a Valdorian Frigate holds Testland's home approach uncontested, so every deal Testland's own holds carry is exposed.
// Pellis (minor-4) offers 2 Cotton and ranks Testland first; the minors want Clothing.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameEvent } from '@/engine/turn/context';
import { settlementRevision, type GameState } from '@/types/GameState';
import { GoodsType, ResourceType } from '@/types/Resource';
import type { Fleet } from '@/types/Navy';
import { contestedHome, frigate } from './blockadeFixture';
import { N1, N2, nationOf, setPair, setWarehouse, stockOf } from './fixtures';

const PELLIS = 'minor-4';
/** At war, both Great Powers with a consulate in Pellis only (a minor trades only through one). */
const atWar = () => {
  let s = setPair(newGame({ seed: 1, world: 'continent' }), N1, N2, { war: { since: 1, aggressors: [N2] } });
  s = setPair(s, N1, PELLIS, { consulates: [N1] });
  s = setPair(s, N2, PELLIS, { consulates: [N2] });
  return s;
};
/** Valdoria's Frigate on Testland's home approach, uncontested. */
const blockaded = (): GameState => { const s = atWar(); return withFleets(s, [frigate(N2, homeApproach(s, N1)!)]); };
/** The same with a fresh Testland Frigate at its home berth: the escort. */
const escorted = (): GameState => {
  const s = blockaded();
  const berth: Fleet = { ...frigate(N1, homeApproach(s, N1)!), id: 'fleet-escort', location: 'berth' };
  delete berth.approach;
  return withFleets(s, [...s.fleets, berth]);
};
const buyCotton: Order = { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Cotton, amount: 2 };
const caught = (events: GameEvent[]) => events.filter((e): e is Extract<GameEvent, { type: 'merchants-intercepted' }> => e.type === 'merchants-intercepted');
const run = (state: GameState, seed: number, orders: Order[] = [buyCotton], rulesRevision?: 'm18q' | 'conquest') =>
  resolveTurn(state, { [N1]: orders }, seed, rulesRevision ? { rulesRevision } : {});
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const firstSeed = (state: GameState, wanted: boolean, orders?: Order[]) => SEEDS.find(seed => (caught(run(state, seed, orders).events).length > 0) === wanted)!;

describe('FR-667 which deals are exposed', () => {
  it('no blockade, or a contested home approach: no deal is ever intercepted', () => {
    for (const state of [atWar(), contestedHome()]) {
      for (const seed of SEEDS.slice(0, 40)) expect(caught(run(state, seed).events)).toEqual([]);
    }
  });
});

describe('FR-668 odds and escort', () => {
  it('over 200 seeds about half the exposed purchases are caught, and about a quarter with an escort at the home berth', () => {
    const share = (state: GameState) => SEEDS.filter(seed => caught(run(state, seed).events).length > 0).length / SEEDS.length;
    const plain = share(blockaded());
    const guarded = share(escorted());
    expect(plain).toBeGreaterThan(0.4);
    expect(plain).toBeLessThan(0.6);
    expect(guarded).toBeGreaterThan(0.15);
    expect(guarded).toBeLessThan(0.35);
  });
});

describe('FR-669 an interception cancels the deal', () => {
  it('a caught purchase: no cotton, the reserve back, the cause named, and Pellis sells to Valdoria instead', () => {
    const state = blockaded();
    const valdoriaBids: Order = { kind: 'buyCommodity', nationId: N2, commodity: ResourceType.Cotton, amount: 2 };
    const seed = SEEDS.find(s => caught(resolveTurn(state, { [N1]: [buyCotton], [N2]: [valdoriaBids] }, s).events).length > 0)!;
    const { state: next, events } = resolveTurn(state, { [N1]: [buyCotton], [N2]: [valdoriaBids] }, seed);
    const home = homeApproach(state, N1)!;
    expect(caught(events)).toEqual([{ type: 'merchants-intercepted', nationId: N1, blockaderId: N2, ships: 1, provinceId: home.provinceId,
      seaId: home.seaId, side: 'bought', commodity: 'cotton', amount: 2, counterpartyId: PELLIS }]);
    expect(events.filter(e => e.type === 'goods-bought' && e.nationId === N1)).toEqual([]);
    expect(events).toContainEqual({ type: 'bid-unfilled', nationId: N1, commodity: 'cotton', amount: 2, cause: { kind: 'intercepted', blockaderId: N2 } });
    expect(events).toContainEqual(expect.objectContaining({ type: 'goods-bought', nationId: N2, commodity: 'cotton', amount: 2, counterpartyId: PELLIS }));
    // The same turn with no bid at all leaves the same treasury and cotton: the deal never happened
    const idle = resolveTurn(state, { [N2]: [valdoriaBids] }, seed).state;
    expect([nationOf(next, N1).treasury, stockOf(next, N1, 'cotton')]).toEqual([nationOf(idle, N1).treasury, stockOf(idle, N1, 'cotton')]);
  });

  it('a purchase that gets through is an ordinary deal', () => {
    const state = blockaded();
    const { events } = run(state, firstSeed(state, false));
    expect(events).toContainEqual(expect.objectContaining({ type: 'goods-bought', nationId: N1, commodity: 'cotton', amount: 2, counterpartyId: PELLIS }));
  });

  it('a caught sale: the clothing goes back to the warehouse and the offer names the cause', () => {
    const state = setWarehouse(blockaded(), N1, { clothing: 2 });
    const sell: Order[] = [{ kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 2 }];
    // FR-825: under "ports" a Blockade loots half a caught sale; FR-669's own rule is the "conquest" settlement's
    const { state: next, events } = run(state, firstSeed(state, true, sell), sell, 'conquest');
    expect(caught(events)).toEqual([expect.objectContaining({ nationId: N1, side: 'sold', commodity: 'clothing', amount: 2 })]);
    expect(events.filter(e => e.type === 'goods-sold' && e.nationId === N1)).toEqual([]);
    expect(events).toContainEqual({ type: 'offer-unsold', nationId: N1, commodity: 'clothing', amount: 2, cause: { kind: 'intercepted', blockaderId: N2 } });
    expect(stockOf(next, N1, 'clothing')).toBe(2);
  });
});

describe('FR-671 the rules a turn settled under', () => {
  it('a province map settles as "m18r"; a turn replayed under "m18q" intercepts nothing', () => {
    const state = blockaded();
    expect(settlementRevision(state)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-748, FR-713, FR-830; FR-1202: j9 since the depot on the port tile; FR-1162: j11 since J5 and J11; FR-1198: j10 since J10; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    const seed = firstSeed(state, true);
    expect(run(state, seed).state.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-748: m18t since the standing offers; FR-713: medals since the Generals; FR-688: conquest since held capitals collect; FR-830: ports since blockades loot and wear; FR-1202: j9 since the depot on the port tile; FR-1162: j11 since J5 and J11; FR-1198: j10 since J10; FR-1231: j4 since J4; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    const old = run(state, seed, [buyCotton], 'm18q');
    expect(caught(old.events)).toEqual([]);
    expect(old.events).toContainEqual(expect.objectContaining({ type: 'goods-bought', nationId: N1, commodity: 'cotton', amount: 2 }));
  });
});
