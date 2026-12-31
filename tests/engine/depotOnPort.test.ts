// J9 (OC-14; rules 04 §1, manual p49): "Build a depot in the same tile as a distant port, otherwise depots further
// inland cannot reach the port." FR-1201 the rule, FR-1202 rules revision "j9", FR-1204 the start worlds.
import { describe, expect, it } from 'vitest';
import { transportConnectivitySystem } from '@/engine/systems/transportConnectivitySystem';
import { initializeRailroadNetworks } from '@/engine/systems/railroadSystem';
import { createTurnContext } from '@/engine/turn/context';
import { newGame } from '@/engine/newGame';
import { initWorld } from '@/testing/worldInit';
import { settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import type { Province } from '@/types/Province';
import { TerrainType, type Tile } from '@/types/Tile';
import type { WorldId } from '@/types/World';

const N = 'nation-1';
const PORT = { x: 4, y: 0 };
const DEPOT = { x: 5, y: 0 };

/**
 * Row 0: the capital at (0,0) with no rail out of it, bare land, then a port at (4,0) on the shore of the water at
 * (4,1) railed to a depot at (5,0). `onProvinceMap` gives the state a province, as every province map has.
 */
function coast({ depotOnPort, onProvinceMap = true }: { depotOnPort: boolean; onProvinceMap?: boolean }): GameState {
  const { map, nations } = initWorld({ cols: 6, rows: 3 });
  const tiles: Tile[][] = map.tiles.map(row => row.map(t => ({
    ...t, terrain: TerrainType.DryPlains, connected: false, depot: false, port: false, hasRiver: false,
    resource: undefined, cityId: undefined, ownerNationId: N,
  })));
  tiles[0][0] = { ...tiles[0][0], terrain: TerrainType.Capital, connected: true };
  tiles[PORT.y][PORT.x] = { ...tiles[PORT.y][PORT.x], connected: true, port: true, depot: depotOnPort };
  tiles[DEPOT.y][DEPOT.x] = { ...tiles[DEPOT.y][DEPOT.x], connected: true, depot: true };
  tiles[1][4] = { ...tiles[1][4], terrain: TerrainType.Water, ownerNationId: undefined };
  const provinces: Province[] = onProvinceMap
    ? [{ id: 'p1', name: 'Shore', ownerId: N, seatTileId: tiles[0][0].id, tileIds: tiles.flat().map(t => t.id) } as Province]
    : [];
  const state: GameState = {
    turn: 1, year: 1815, seed: 0, nations, cities: [], armies: [], fleets: [],
    minorNations: [], provinces, diplomacy: {}, intents: [],
    map: { ...map, tiles },
    transportNetwork: { shippingLanes: [], capacity: 0 },
    tradeRoutes: [],
    difficulty: 'normal',
  };
  state.transportNetwork.railroadNetworks = initializeRailroadNetworks(state.map, state.nations);
  return state;
}

function lit(state: GameState, rulesRevision?: RulesRevision) {
  const after = transportConnectivitySystem(state, createTurnContext({ turn: state.turn, ...(rulesRevision && { rulesRevision }) }));
  const network = after.transportNetwork.railroadNetworks![N];
  const at = (nodes: { x: number; y: number; isActive: boolean }[], p: { x: number; y: number }) =>
    nodes.find(n => n.x === p.x && n.y === p.y)?.isActive;
  return { depot: at(network.depots, DEPOT), port: at(network.ports, PORT), portDepot: at(network.depots, PORT) };
}

describe('FR-1201 an inland depot reaches the sea only through a port with a depot on its tile', () => {
  it('without a depot on the port tile the inland depot stays unconnected; the port itself stays connected', () => {
    expect(lit(coast({ depotOnPort: false }))).toEqual({ depot: false, port: true, portDepot: undefined });
  });

  it('with a depot on the port tile both depots and the port are connected', () => {
    expect(lit(coast({ depotOnPort: true }))).toEqual({ depot: true, port: true, portDepot: true });
  });
});

describe('FR-1202 rules revision "j9"', () => {
  it('a province map settles as "j9" or later ("j10" since FR-1198)', () => {
    expect(settlementRevision(coast({ depotOnPort: false }))).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(settlementRevision(coast({ depotOnPort: false, onProvinceMap: false }))).toBe('m18d');
  });

  it('a turn settled under "ports" keeps the old rule: any open port lights the depots railed to it', () => {
    expect(lit(coast({ depotOnPort: false }), 'ports').depot).toBe(true);
    expect(lit(coast({ depotOnPort: false }), 'j9').depot).toBe(false);
  });

  it('Two islands (no provinces, its turns marked "m18d") keeps the old rule live and in replay', () => {
    expect(lit(coast({ depotOnPort: false, onProvinceMap: false })).depot).toBe(true);
    expect(lit(coast({ depotOnPort: false, onProvinceMap: false }), 'm18d').depot).toBe(true);
  });
});

describe('FR-1204 no start world has a port or a depot', () => {
  it.each(['two-islands', 'continent', 'random'] as WorldId[])('%s, every level', (world) => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      const tiles = newGame({ seed: 7, world, difficulty }).map.tiles.flat();
      expect([tiles.filter(t => t.port).length, tiles.filter(t => t.depot).length], `${world} ${difficulty}`).toEqual([0, 0]);
    }
  });
});
