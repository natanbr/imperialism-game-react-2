// FR-820 to FR-830 (roadmap B1, 2026-12-04): port activity and blockade effects. The continent, seed 1: Testland
// (nation-1) at war with Valdoria (nation-2); Testland's capital is 2-9 (home approach off Testland South-West) and
// `blockadedPort` adds our port on 10-7 (Testland South-East), blockaded by a Valdorian Frigate.
import { describe, expect, it } from 'vitest';
import { WARSHIPS } from '@/definisions/ships';
import { getAdjacentTiles, isRailLand } from '@/engine/map/mapHelpers';
import { homeApproach, portApproach, withFleets } from '@/engine/navy/fleets';
import { exposureOf } from '@/engine/navy/interception';
import { BLOCKADE_WEAR, CAPTURE_CHANCE, LOOT_SHARE, portStateAt, sortieTargets, tradePort } from '@/engine/navy/ports';
import { addPort } from '@/engine/systems/railroadSystem';
import { validateOrder } from '@/engine/orders/validate';
import type { Order, SetFleetMissionOrder } from '@/engine/orders/Order';
import { addRailroad } from '@/engine/systems/railroadSystem';
import type { GameEvent } from '@/engine/turn/context';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { settlementRevision, type GameState } from '@/types/GameState';
import type { Fleet } from '@/types/Navy';
import { GoodsType, ResourceType } from '@/types/Resource';
import type { Tile } from '@/types/Tile';
import { blockadedPort, blockadeOfTheLine, deliveredAtLogistics, fleetOf, frigate, SOUTH_EAST } from './blockadeFixture';
import { N1, N2, nationOf, setPair, setTile, setWarehouse, stockOf, tileAt } from './fixtures';
import { TerrainType } from '@/types/Tile';

const PELLIS = 'minor-4';
const PORT = '10-7';
const CAPITAL = '2-9';
const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);

/** Pellis trades with both Great Powers only (a minor trades only through a consulate). */
const withPellis = (s: GameState) => setPair(setPair(s, N1, PELLIS, { consulates: [N1] }), N2, PELLIS, { consulates: [N2] });
/** `blockadedPort` with the Frigate moved to our capital's home approach instead: the capital is blockaded, 10-7 open. */
const capitalBlockaded = (): GameState => {
  const s = withPellis(blockadedPort());
  return withFleets(s, [frigate(N2, homeApproach(s, N1)!)]);
};
/** Rail from the capital to 10-7 over our own land, one section at a time (the shortest walk, map order). */
function railToPort(s: GameState): GameState {
  const from = tileAt(s, CAPITAL);
  const previous = new Map<string, Tile | undefined>([[from.id, undefined]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !previous.has(PORT); i++) {
    for (const next of getAdjacentTiles(s.map, queue[i].x, queue[i].y)) {
      if (previous.has(next.id) || next.ownerNationId !== N1 || !isRailLand(next)) continue;
      previous.set(next.id, queue[i]);
      queue.push(next);
    }
  }
  const path: Tile[] = [];
  for (let t: Tile | undefined = tileAt(s, PORT); t; t = previous.get(t.id)) path.unshift(t);
  let railed = s;
  for (let i = 1; i < path.length; i++) railed = addRailroad(railed, N1, { x: path[i].x, y: path[i].y }, { x: path[i - 1].x, y: path[i - 1].y });
  return railed;
}
const buyCotton: Order = { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Cotton, amount: 2 };
const sellClothing: Order = { kind: 'sellCommodity', nationId: N1, commodity: GoodsType.Clothing, amount: 2 };
type Caught = Extract<GameEvent, { type: 'merchants-intercepted' }>;
const caught = (events: GameEvent[]) => events.filter((e): e is Caught => e.type === 'merchants-intercepted');
const run = (state: GameState, seed: number, orders: Order[] = [buyCotton], rulesRevision?: 'conquest') =>
  resolveTurn(state, { [N1]: orders }, seed, rulesRevision ? { rulesRevision } : {});

describe('FR-820 a port\'s state', () => {
  it('a blockaded port names its blockader; an open port and a coastal capital are open', () => {
    const s = blockadedPort();
    expect(portStateAt(s, tileAt(s, PORT))).toEqual({ tileId: PORT, nationId: N1, status: 'blockaded', blockaderId: N2, ships: 1,
      approach: portApproach(s, tileAt(s, PORT)) });
    expect(portStateAt(s, tileAt(s, CAPITAL))).toEqual({ tileId: CAPITAL, nationId: N1, status: 'open', approach: homeApproach(s, N1) });
  });

  it('our own warship on the approach, a contest, a Patrol or peace keep it open', () => {
    const s = blockadedPort();
    const at = portApproach(s, tileAt(s, PORT))!;
    const ours = withFleets(s, [...s.fleets, frigate(N1, at)]);
    const contested = withFleets(s, [frigate(N2, at, [fleetOf(N1)])]);
    const patrol = withFleets(s, [{ ...frigate(N2, at), mission: 'patrol' }]);
    const peace = setPair(s, N1, N2, { war: undefined });
    for (const state of [ours, contested, patrol, peace]) expect(portStateAt(state, tileAt(state, PORT))?.status).toBe('open');
  });

  it('the capital by its home approach; a plain tile or another nation\'s land tile has none', () => {
    const s = capitalBlockaded();
    expect(portStateAt(s, tileAt(s, CAPITAL))).toMatchObject({ status: 'blockaded', blockaderId: N2, approach: homeApproach(s, N1) });
    expect(portStateAt(s, tileAt(s, '3-9'))).toBeUndefined();
    expect(portStateAt(s, tileAt(s, PORT))?.status).toBe('open');
  });
});

describe('FR-823 overseas trade reroutes to an open port', () => {
  it('the trade port is the capital while open, else the first open port joined by rail, else none', () => {
    expect(tradePort(blockadedPort(), N1)?.tileId).toBe(CAPITAL);
    expect(tradePort(capitalBlockaded(), N1)).toBeUndefined();
    expect(tradePort(railToPort(capitalBlockaded()), N1)).toEqual({ tileId: PORT, approach: portApproach(blockadedPort(), tileAt(blockadedPort(), PORT)) });
  });

  it('merchants sailing from the rerouted port are not caught by the capital\'s blockade; with no rail they run it', () => {
    const rerouted = railToPort(capitalBlockaded());
    for (const seed of SEEDS.slice(0, 40)) expect(caught(run(rerouted, seed).events)).toEqual([]);
    expect(SEEDS.slice(0, 40).some(seed => caught(run(capitalBlockaded(), seed).events).length > 0)).toBe(true);
  });

  it('a Patrol on the rerouted port\'s sea still exposes them, at patrol odds', () => {
    const rerouted = railToPort(capitalBlockaded());
    const patrol: Fleet = { ...frigate(N2, { provinceId: SOUTH_EAST, seaId: homeApproach(rerouted, N1)!.seaId }), id: 'fleet-patrol', mission: 'patrol' };
    const s = withFleets(rerouted, [...rerouted.fleets, patrol]);
    expect(exposureOf(s, N1, { reroute: true })).toMatchObject({ mission: 'patrol', blockaderId: N2, chance: 1 / 4 });
    expect(exposureOf(s, N1)).toMatchObject({ chance: 1 / 2 }); // FR-667: the old reading is the capital's blockade
  });
});

describe('FR-824 goods through a blockaded port', () => {
  it('an isolated blockaded port ships no horses; joined by rail they reach the warehouse as from an open port', () => {
    const open = withFleets(blockadedPort(), []);
    const isolated = blockadedPort();
    const linked = railToPort(blockadedPort());
    expect(deliveredAtLogistics(open).horses).toBe(2);
    expect(deliveredAtLogistics(isolated).horses ?? 0).toBeLessThan(2);
    expect(deliveredAtLogistics(linked).horses).toBe(2);
  });
});

describe('FR-825 blockaders loot cargo', () => {
  it('a caught sale: half the clothing is the blockader\'s prize, the rest goes home', () => {
    expect(LOOT_SHARE).toBe(1 / 2);
    const state = setWarehouse(capitalBlockaded(), N1, { clothing: 2 });
    const seed = SEEDS.find(s => caught(run(state, s, [sellClothing]).events).length > 0)!;
    const { state: next, events } = run(state, seed, [sellClothing]);
    expect(caught(events)[0]).toMatchObject({ side: 'sold', commodity: 'clothing', amount: 2, looted: 1 });
    expect(stockOf(next, N1, 'clothing')).toBe(1);
    expect(stockOf(next, N2, 'clothing') - stockOf(state, N2, 'clothing')).toBe(1);
  });

  it('a caught purchase loots nothing', () => {
    const state = capitalBlockaded();
    const seed = SEEDS.find(s => caught(run(state, s).events).length > 0)!;
    expect(caught(run(state, seed).events)[0].looted).toBeUndefined();
  });
});

describe('FR-826 blockaders capture merchant ships', () => {
  it('about a quarter of the interceptions capture an Indiaman, which joins the blockader\'s marine', () => {
    expect(CAPTURE_CHANCE).toBe(1 / 4);
    const state = capitalBlockaded();
    const runs = SEEDS.map(seed => run(state, seed)).filter(r => caught(r.events).length > 0);
    const captures = runs.filter(r => caught(r.events)[0].captured);
    const share = captures.length / runs.length;
    expect(share).toBeGreaterThan(0.17);
    expect(share).toBeLessThan(0.33);
    const { state: next, events } = captures[0];
    expect(caught(events)[0].captured).toBe('indiaman');
    expect(nationOf(next, N1).merchantMarine.ships?.indiaman ?? 0).toBe((nationOf(state, N1).merchantMarine.ships?.indiaman ?? 0) - 1);
    expect(nationOf(next, N2).merchantMarine.ships?.indiaman).toBe((nationOf(state, N2).merchantMarine.ships?.indiaman ?? 0) + 1);
  });

  it('the interception draws do not move: the same seeds are caught as without the capture rule', () => {
    const state = capitalBlockaded();
    const old = SEEDS.slice(0, 60).map(seed => caught(run(state, seed, [buyCotton], 'conquest').events).length);
    const now = SEEDS.slice(0, 60).map(seed => caught(run(state, seed).events).length);
    expect(now).toEqual(old);
  });
});

describe('FR-828 blockades wear ships down', () => {
  it('a Blockade loses 2 hull a turn per ship, a Patrol none, and wear stops at 1 hull', () => {
    expect(BLOCKADE_WEAR).toBe(2);
    const s = blockadedPort();
    const hull = (state: GameState) => state.fleets.find(f => f.ownerNationId === N2)!.ships[0];
    const after = resolveTurn(s, {}).state;
    expect(hull(after).hullDamage).toBe(2);
    const patrol = withFleets(s, [{ ...s.fleets[0], mission: 'patrol' }]);
    expect(hull(resolveTurn(patrol, {}).state).hullDamage).toBeUndefined();
    const worn = withFleets(s, [{ ...s.fleets[0], ships: [{ ...s.fleets[0].ships[0], hullDamage: WARSHIPS.frigate.hull - 2 }] }]);
    expect(hull(resolveTurn(worn, {}).state).hullDamage).toBe(WARSHIPS.frigate.hull - 1);
  });
});

describe('FR-829 a relief sortie', () => {
  const sortie = (_s: GameState, fleetId = 'fleet-home'): SetFleetMissionOrder => ({ kind: 'setFleetMission', nationId: N1, fleetId, mission: 'sortie', provinceId: SOUTH_EAST });
  const homeSquadron = (s: GameState, ships = 1): GameState => {
    const berth: Fleet = { ...frigate(N1, homeApproach(s, N1)!), id: 'fleet-home', location: 'berth',
      ships: Array.from({ length: ships }, (_, i) => ({ ...WARSHIPS.frigate, id: `ship-home-${i}`, experience: 0 })) };
    delete berth.approach;
    return withFleets(s, [...s.fleets, berth]);
  };

  it('is accepted from the berth against a blockaded port of ours, refused otherwise', () => {
    const s = homeSquadron(blockadedPort());
    expect(validateOrder(s, sortie(s))).toEqual({ ok: true });
    expect(validateOrder(s, { ...sortie(s), provinceId: 'province-nation-1-sw' })).toEqual({ ok: false, reason: 'invalid-site' });
    const lifted = withFleets(s, s.fleets.filter(f => f.ownerNationId === N1));
    expect(validateOrder(lifted, sortie(lifted))).toEqual({ ok: false, reason: 'invalid-site' });
    expect(validateOrder(s, sortie(s, fleetOf(N2)))).toEqual({ ok: false, reason: 'not-owner' });
  });

  it('two Frigates sortie the same turn whatever the distance, drive one Frigate off and open the port', () => {
    const s = homeSquadron(blockadedPort(), 2);
    const { state: next, events } = resolveTurn(s, { [N1]: [sortie(s)] });
    const ours = next.fleets.find(f => f.id === 'fleet-home')!;
    expect(ours.approach).toEqual(portApproach(s, tileAt(s, PORT)));
    expect(ours.mission).toBe('patrol');
    expect(events).toContainEqual(expect.objectContaining({ type: 'naval-engagement', winnerId: N1 }));
    expect(next.fleets.find(f => f.ownerNationId === N2)?.approach).toBeUndefined();
    expect(portStateAt(next, tileAt(next, PORT))?.status).toBe('open');
  });

  // Review fix round (2026-12-04): the refusals FR-829 lists, a sortie never crosses to another sea, and a port with one
  // outlet still open (green lighthouse, FR-820) offers none.
  it('FR-1665 taken while another squadron of ours is off a coast or under way; refused from off a coast or with no warship', () => {
    const s = homeSquadron(blockadedPort());
    const off: Fleet = { ...frigate(N1, homeApproach(s, N1)!), id: 'fleet-off' };
    const deployed = withFleets(s, [...s.fleets, off]);
    expect(validateOrder(deployed, sortie(deployed))).toEqual({ ok: true });
    expect(validateOrder(deployed, sortie(deployed, 'fleet-off'))).toEqual({ ok: false, reason: 'invalid-target' });
    const underway = withFleets(s, [...s.fleets, { ...off, approach: undefined, voyage: { to: homeApproach(s, N1)!, route: ['a', 'b', 'c'], reached: 0 } }]);
    expect(validateOrder(underway, sortie(underway))).toEqual({ ok: true });
    const unarmed = withFleets(s, s.fleets.map(f => f.id === 'fleet-home' ? { ...f, ships: f.ships.map(ship => ({ ...ship, type: 'trader' as never })) } : f));
    expect(validateOrder(unarmed, sortie(unarmed))).toEqual({ ok: false, reason: 'invalid-target' });
  });

  it('refused for a blockaded port on another sea than the home berth\'s (a lake port on 5-2)', () => {
    let s = homeSquadron(withFleets(blockadedPort(), []));
    s = setTile(setTile(s, '4-2', { terrain: TerrainType.Water, resource: undefined }), '5-2', { port: true });
    s = addPort(s, N1, tileAt(s, '5-2'));
    const lake = portApproach(s, tileAt(s, '5-2'))!;
    expect(lake.seaId).not.toBe(homeApproach(s, N1)!.seaId);
    s = withFleets(s, [...s.fleets, frigate(N2, lake)]);
    expect(portStateAt(s, tileAt(s, '5-2'))?.status).toBe('blockaded');
    expect(sortieTargets(s, N1)).toEqual([]);
    expect(validateOrder(s, { ...sortie(s), provinceId: lake.provinceId })).toEqual({ ok: false, reason: 'invalid-site' });
  });

  it('a river port with one of its two outlets still open is open and offers no sortie', () => {
    // 8-7 reaches the sea by the river at 9-6 (Testland North-East) and 9-7 (South-East); only South-East is blockaded
    let s = homeSquadron(setTile(blockadedPort(), '10-7', { port: false }));
    for (const id of ['8-7', '9-6', '9-7']) s = setTile(s, id, { hasRiver: true });
    s = addPort(setTile(s, '8-7', { port: true }), N1, tileAt(s, '8-7'));
    expect(portStateAt(s, tileAt(s, '8-7'))?.status).toBe('open');
    expect(sortieTargets(s, N1)).toEqual([]);
    expect(validateOrder(s, sortie(s))).toEqual({ ok: false, reason: 'invalid-site' });
  });

  it('a weaker sortie is beaten back to the berth and the blockade holds', () => {
    const s = blockadeOfTheLine();
    const order: SetFleetMissionOrder = { kind: 'setFleetMission', nationId: N1, fleetId: fleetOf(N1), mission: 'sortie', provinceId: SOUTH_EAST };
    expect(validateOrder(s, order)).toEqual({ ok: true });
    const { state: next, events } = resolveTurn(s, { [N1]: [order] });
    expect(events).toContainEqual(expect.objectContaining({ type: 'naval-engagement', winnerId: N2 }));
    expect(next.fleets.find(f => f.ownerNationId === N1)?.approach).toBeUndefined();
    expect(portStateAt(next, tileAt(next, PORT))?.status).toBe('blockaded');
  });

  it('an equal sortie contests the approach and the port opens', () => {
    const s = homeSquadron(blockadedPort(), 1);
    const { state: next } = resolveTurn(s, { [N1]: [sortie(s)] });
    expect(next.fleets.find(f => f.id === 'fleet-home')?.contested).toBe(true);
    expect(portStateAt(next, tileAt(next, PORT))?.status).toBe('open');
  });
});

describe('FR-830 rules revision "ports"', () => {
  // FR-1202 (J9): a province map now settles as "j9", which keeps every "ports" rule
  it('a province map settles as "j9" (after "ports"); under "conquest" no reroute, loot, capture or wear', () => {
    const state = setWarehouse(railToPort(capitalBlockaded()), N1, { clothing: 2 });
    expect(settlementRevision(state)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(run(state, 1).state.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    const oldRuns = SEEDS.slice(0, 40).map(seed => run(state, seed, [sellClothing], 'conquest'));
    const oldCaught = oldRuns.flatMap(r => caught(r.events));
    expect(oldCaught.length).toBeGreaterThan(0); // the capital's blockade still catches them
    expect(oldCaught.every(e => e.looted === undefined && e.captured === undefined)).toBe(true);
    const ship = (r: ReturnType<typeof run>) => r.state.fleets.find(f => f.ownerNationId === N2)!.ships[0].hullDamage;
    expect(ship(oldRuns[0])).toBeUndefined();
  });
});
