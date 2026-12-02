import { describe, it, expect } from 'vitest';
import { logisticsSystem, collectingFishHub, collectingHub, computeLogisticsTransport, transportShipments, updateNationStateWithTransportedResources } from '@/engine/systems/logisticsSystem';
import { newGame } from '@/engine/newGame';
import { ResourceDevelopmentTable } from '@/definisions/ResourceDevelopment';
import { N1, N2 } from '../fixtures';
import { createTurnContext } from '@/engine/turn/context';
import { GameState } from '@/types/GameState';
import { initWorld } from '@/testing/worldInit';
import { ResourceType } from '@/types/Resource';
import { TerrainType } from '@/types/Tile';
import { initializeRailroadNetworks, addRailroad, addDepot } from '@/engine/systems/railroadSystem';
import { transportConnectivitySystem } from '@/engine/systems/transportConnectivitySystem';
import { Nation } from '@/types/Nation';
import { GOLD_CASH_PER_UNIT } from '@/definisions/cashValues';

function baseState(): GameState {
  const { map, nations } = initWorld({ cols: 5, rows: 5 });
  // Ensure capital exists and at least two adjacent tiles have resources (grain and gold)
  const capital = map.tiles.flat().find(t => t.terrain === TerrainType.Capital)!;
  map.tiles[capital.y][capital.x] = { ...capital, ownerNationId: 'nation-1' };
  const nx1 = Math.min(capital.x + 1, map.config.cols - 1);
  const ny1 = capital.y;
  const adj1 = map.tiles[ny1][nx1];
  map.tiles[ny1][nx1] = { ...adj1, resource: { type: ResourceType.Grain, level: 1 }, ownerNationId: 'nation-1' };

  const nx2 = Math.max(capital.x - 1, 0);
  const ny2 = capital.y;
  const adj2 = map.tiles[ny2][nx2];
  map.tiles[ny2][nx2] = { ...adj2, resource: { type: ResourceType.Gold, level: 2, discovered: true }, ownerNationId: 'nation-1' };

  // Set industry on each nation
  const nationsWithIndustry = nations.map(n => ({
    ...n,
    transportCapacity: 10,
    warehouse: { ...n.warehouse },
    treasury: n.treasury ?? 0,
  }));

  const stateBeforeRailroads: GameState = {
    turn: 1,
    year: 1900,
    seed: 0,
    nations: nationsWithIndustry,
    cities: [], armies: [], fleets: [],
    minorNations: [], provinces: [], diplomacy: {}, intents: [],
    map: { ...map },
    transportNetwork: { shippingLanes: [], capacity: 0 },
    tradeRoutes: [],
    technologyState: { oilDrillingTechUnlocked: false, technologies: [] },
    difficulty: 'normal',
  };

  const railroadNetworks = initializeRailroadNetworks(stateBeforeRailroads.map, stateBeforeRailroads.nations as Nation[]);
  const state = {
    ...stateBeforeRailroads,
    transportNetwork: { ...stateBeforeRailroads.transportNetwork, railroadNetworks }
  };
  // The capital itself is a hub, so no need to set isActive explicitly for this test.

  return state;
}

describe('computeLogisticsTransport', () => {
  it('collects resources from tiles adjacent to hubs (capital/depot/port)', () => {
    const s1 = baseState();
    const nationNetwork = s1.transportNetwork.railroadNetworks!['nation-1'];
    const collected = computeLogisticsTransport(s1.map, 'nation-1', nationNetwork);
    expect(Object.values(collected).some(v => v > 0)).toBe(true);
  });
});

describe('logisticsSystem', () => {
  it('updates warehouse and treasury based on allocations and capacity', () => {
    const s1 = baseState();
    const nationId = 'nation-1';
    // Allocate some gold and grain
    s1.transportAllocationsByNation = {
      [nationId]: {
        [ResourceType.Gold]: 2, // +$200
        [ResourceType.Grain]: 3,
      }
    };

    const s2 = logisticsSystem(s1, createTurnContext({ turn: s1.turn }));
    const n2 = s2.nations.find(n => n.id === nationId)!;
    const originalNation = s1.nations.find(n => n.id === nationId)!;

    // Treasury increases by exactly the allocated gold (2 units x GOLD_CASH_PER_UNIT)
    expect(n2.treasury).toBe((originalNation.treasury ?? 0) + 2 * GOLD_CASH_PER_UNIT);
    // Warehouse grain increased
    expect((n2.warehouse[ResourceType.Grain] ?? 0)).toBeGreaterThanOrEqual((originalNation.warehouse[ResourceType.Grain] ?? 0));
  });

  it('collects no resources from distant tiles before depot is built, then collects after depot is added', () => {
    const { map, nations } = initWorld({ cols: 10, rows: 10 });
    const nationId = 'nation-1';

    // Find capital
    const capital = map.tiles.flat().find(t => t.terrain === TerrainType.Capital)!;
    map.tiles[capital.y][capital.x] = { ...capital, ownerNationId: nationId };

    // Place resources far from capital (at least 3 tiles away, not adjacent)
    const distantX = Math.min(capital.x + 4, map.config.cols - 1);
    const distantY = capital.y;
    const distantTile = map.tiles[distantY][distantX];
    map.tiles[distantY][distantX] = {
      ...distantTile,
      resource: { type: ResourceType.Coal, level: 2 },
      ownerNationId: nationId
    };

    // Add another resource adjacent to the distant tile (will be collected by depot)
    const adjacentX = Math.max(distantX - 1, 0);
    const adjacentY = distantY;
    const adjacentTile = map.tiles[adjacentY][adjacentX];
    map.tiles[adjacentY][adjacentX] = {
      ...adjacentTile,
      resource: { type: ResourceType.IronOre, level: 3 },
      ownerNationId: nationId
    };

    const nationsWithIndustry = nations.map(n => ({
      ...n,
      transportCapacity: 100,
      warehouse: { ...n.warehouse },
      treasury: n.treasury ?? 0,
    }));

    const stateBeforeRailroads: GameState = {
      turn: 1,
      year: 1900,
      seed: 0,
      nations: nationsWithIndustry,
      cities: [], armies: [], fleets: [],
      minorNations: [], provinces: [], diplomacy: {}, intents: [],
      map: { ...map },
      transportNetwork: { shippingLanes: [], capacity: 0 },
      tradeRoutes: [],
      technologyState: { oilDrillingTechUnlocked: false, technologies: [] },
      difficulty: 'normal',
    };

    const railroadNetworks = initializeRailroadNetworks(stateBeforeRailroads.map, stateBeforeRailroads.nations as Nation[]);
    let state: GameState = {
      ...stateBeforeRailroads,
      transportNetwork: { ...stateBeforeRailroads.transportNetwork, railroadNetworks }
    };

    // Step 1: Verify no resources collected initially (distant tiles not adjacent to capital)
    const network1 = state.transportNetwork.railroadNetworks![nationId];
    const collected1 = computeLogisticsTransport(state.map, nationId, network1);
    expect(collected1[ResourceType.Coal] ?? 0).toBe(0);
    expect(collected1[ResourceType.IronOre] ?? 0).toBe(0);

    // Step 2: Build railroad from capital to distant tile
    // We need to build a path of rails connecting capital to the depot location
    const pathTiles = [
      { x: capital.x + 1, y: capital.y },
      { x: capital.x + 2, y: capital.y },
      { x: capital.x + 3, y: capital.y },
    ];

    for (const node of pathTiles) {
      state = addRailroad(state, nationId, node);
    }

    // Step 3: Build depot at the distant location
    state = addDepot(state, nationId, { x: distantX, y: distantY });

    // Mark the depot on the map tile
    state.map.tiles[distantY][distantX] = {
      ...state.map.tiles[distantY][distantX],
      depot: true,
    };

    // Changed in M4.3 (FR-136): a depot next to the line used to be linked to it by itself; now the
    // rail reaches it only through a section built into it, from the last rail tile of the path.
    state = addRailroad(state, nationId, { x: distantX, y: distantY }, pathTiles[pathTiles.length - 1]);

    // Step 4: Run transport connectivity to activate the depot
    state = transportConnectivitySystem(state, createTurnContext({ turn: state.turn }));

    // Step 5: Verify resources around the active depot are now collected
    const network2 = state.transportNetwork.railroadNetworks![nationId];
    const collected2 = computeLogisticsTransport(state.map, nationId, network2);

    // The depot should collect from its own tile and adjacent tiles
    expect(collected2[ResourceType.Coal] ?? 0).toBeGreaterThan(0);
    expect(collected2[ResourceType.IronOre] ?? 0).toBeGreaterThan(0);

    // Step 6: Verify depot is marked as active
    const depot = network2.depots.find(d => d.x === distantX && d.y === distantY);
    expect(depot).toBeDefined();
    expect(depot!.isActive).toBe(true);
  });

  it('capital behaves as a depot and collects from adjacent tiles immediately at game start', () => {
    const { map, nations } = initWorld({ cols: 5, rows: 5 });
    const nationId = 'nation-1';

    // Find capital
    const capital = map.tiles.flat().find(t => t.terrain === TerrainType.Capital)!;

    // The worldInit already sets ownerNationId, so capital is already owned by nation-1
    // Find tiles adjacent to capital - the map is already set up by worldInit
    // Capital is at position 0 (TerrainType.Capital is first in the terrain list)
    // Adjacent tiles: position 1 is Farm, position 5 is Plantation

    // Based on worldInit, tiles at positions 1 and 5 are already set up
    // Position 1: Farm with Grain level 0
    // Position 5: Plantation with Cotton level 0

    // We need to update the Cotton tile to level 1 for this test
    const plantation = map.tiles.flat().find(t => t.terrain === TerrainType.Plantation);
    if (plantation) {
      map.tiles[plantation.y][plantation.x] = {
        ...plantation,
        resource: { type: ResourceType.Cotton, level: 1 },
      };
    }

    const nationsWithIndustry = nations.map(n => ({
      ...n,
      transportCapacity: 100,
      warehouse: { ...n.warehouse },
      treasury: n.treasury ?? 0,
    }));

    const stateBeforeRailroads: GameState = {
      turn: 1,
      year: 1900,
      seed: 0,
      nations: nationsWithIndustry,
      cities: [], armies: [], fleets: [],
      minorNations: [], provinces: [], diplomacy: {}, intents: [],
      map: { ...map },
      transportNetwork: { shippingLanes: [], capacity: 0 },
      tradeRoutes: [],
      technologyState: { oilDrillingTechUnlocked: false, technologies: [] },
      difficulty: 'normal',
    };

    // Initialize railroad networks (simulating game start)
    const railroadNetworks = initializeRailroadNetworks(stateBeforeRailroads.map, stateBeforeRailroads.nations as Nation[]);
    const state = {
      ...stateBeforeRailroads,
      transportNetwork: { ...stateBeforeRailroads.transportNetwork, railroadNetworks }
    };

    // Verify capital is in the network
    const network = state.transportNetwork.railroadNetworks![nationId];
    expect(network.capital).toBeDefined();
    expect(network.capital?.x).toBe(capital.x);
    expect(network.capital?.y).toBe(capital.y);

    // Test collection BEFORE any turn is executed (testing eager initialization fix)
    const collected = computeLogisticsTransport(state.map, nationId, network);

    // Verify resources are collected from adjacent tiles
    // The actual collection depends on which tiles are truly adjacent to capital
    expect(collected[ResourceType.Grain]).toBeGreaterThanOrEqual(1); // At least 1 grain from Farm
    expect(collected[ResourceType.Cotton]).toBeGreaterThanOrEqual(1); // At least 1 cotton from Plantation
  });

  it('capital collects resources with correct production amounts based on resource levels', () => {
    const { map, nations } = initWorld({ cols: 5, rows: 5 });
    const nationId = 'nation-1';

    // Find capital
    const capital = map.tiles.flat().find(t => t.terrain === TerrainType.Capital)!;

    // The worldInit creates a 5x5 map with various terrains
    // We'll update specific tiles to have specific resource levels for testing
    const farm = map.tiles.flat().find(t => t.terrain === TerrainType.Farm);
    const plantation = map.tiles.flat().find(t => t.terrain === TerrainType.Plantation);

    if (farm) {
      // Set Grain to level 2 (produces 3 units)
      map.tiles[farm.y][farm.x] = {
        ...farm,
        resource: { type: ResourceType.Grain, level: 2 },
      };
    }

    if (plantation) {
      // Set Cotton to level 3 (produces 4 units)
      map.tiles[plantation.y][plantation.x] = {
        ...plantation,
        resource: { type: ResourceType.Cotton, level: 3 },
      };
    }

    const nationsWithIndustry = nations.map(n => ({
      ...n,
      transportCapacity: 100,
      warehouse: { ...n.warehouse },
      treasury: n.treasury ?? 0,
    }));

    const state: GameState = {
      turn: 1,
      year: 1900,
      seed: 0,
      nations: nationsWithIndustry,
      cities: [], armies: [], fleets: [],
      minorNations: [], provinces: [], diplomacy: {}, intents: [],
      map: { ...map },
      transportNetwork: { shippingLanes: [], capacity: 0 },
      tradeRoutes: [],
      technologyState: { oilDrillingTechUnlocked: false, technologies: [] },
      difficulty: 'normal',
    };

    // Initialize railroad networks
    const railroadNetworks = initializeRailroadNetworks(state.map, state.nations as Nation[]);
    state.transportNetwork.railroadNetworks = railroadNetworks;

    const network = state.transportNetwork.railroadNetworks![nationId];
    const collected = computeLogisticsTransport(state.map, nationId, network);

    // FR-443 (audit FR-TRUTH-15): the exact units. The capital is 0-0; the farm 1-0 and the plantation 0-1 are its only
    // neighbours with a resource: grain level 2 gives 3, cotton level 3 gives 4 (ResourceDevelopmentTable)
    expect([farm && `${farm.x}-${farm.y}`, plantation && `${plantation.x}-${plantation.y}`, `${capital.x}-${capital.y}`]).toEqual(['1-0', '0-1', '0-0']);
    expect(collected).toEqual({ [ResourceType.Grain]: 3, [ResourceType.Cotton]: 4 });
  });

  it('capital does not collect resources from tiles that are not owned by the nation', () => {
    const { map, nations } = initWorld({ cols: 5, rows: 5 });
    const nationId = 'nation-1';
    const otherNationId = 'nation-2';

    // The world has a capital, the only tile the rule below leaves to the nation
    expect(map.tiles.flat().some(t => t.terrain === TerrainType.Capital)).toBe(true);

    // Change all non-capital tiles to be owned by a different nation
    // This ensures the capital can't collect from any adjacent tiles
    for (let y = 0; y < map.config.rows; y++) {
      for (let x = 0; x < map.config.cols; x++) {
        const tile = map.tiles[y][x];
        if (tile.terrain !== TerrainType.Capital && tile.terrain !== TerrainType.Water && tile.terrain !== TerrainType.River) {
          map.tiles[y][x] = {
            ...tile,
            ownerNationId: otherNationId,
            resource: tile.resource ? { ...tile.resource, level: 2 } : undefined,
          };
        }
      }
    }

    const nationsWithIndustry = nations.map(n => ({
      ...n,
      transportCapacity: 100,
      warehouse: { ...n.warehouse },
      treasury: n.treasury ?? 0,
    }));

    const state: GameState = {
      turn: 1,
      year: 1900,
      seed: 0,
      nations: nationsWithIndustry,
      cities: [], armies: [], fleets: [],
      minorNations: [], provinces: [], diplomacy: {}, intents: [],
      map: { ...map },
      transportNetwork: { shippingLanes: [], capacity: 0 },
      tradeRoutes: [],
      technologyState: { oilDrillingTechUnlocked: false, technologies: [] },
      difficulty: 'normal',
    };

    const railroadNetworks = initializeRailroadNetworks(state.map, state.nations as Nation[]);
    state.transportNetwork.railroadNetworks = railroadNetworks;

    const network = state.transportNetwork.railroadNetworks![nationId];
    const collected = computeLogisticsTransport(state.map, nationId, network);

    // Should not collect any resources since all adjacent tiles are owned by another nation
    expect(Object.keys(collected).length).toBe(0);
  });
});
describe('FR-389 a set slider is a hard cap; an untouched commodity is automatic (card Q80, audit ECONOMY-01)', () => {
  // FR-616: the capital's adjacent sea supplies 0 -> 1 Fish. With 15 cars the totals below
  // move 0 -> 1 (all land goods capped at zero), 7 -> 8 and 5 -> 6 (grain capped at one),
  // and 10 -> 11 (grain capped at ten, or automatic). Land freight and car limits still hold.
  const shipped = (capacity: number, plan?: Record<string, number>): Record<string, number> => {
    const s = newGame({ seed: 1, world: 'two-islands' });
    const before: GameState = {
      ...s,
      nations: s.nations.map(n => (n.id === N1 ? { ...n, transportCapacity: capacity } : n)),
      transportAllocationsByNation: plan ? { [N1]: plan } : {},
    };
    const after = logisticsSystem(before, createTurnContext({ turn: before.turn }));
    const was = before.nations[0].warehouse as Record<string, number>;
    const now = after.nations[0].warehouse as Record<string, number>;
    return Object.fromEntries(Object.keys(now).filter(k => now[k] !== was[k]).map(k => [k, now[k] - was[k]]));
  };

  it('FR-389 only automatic Fish ships when every collected land good is capped at zero', () => {
    expect(shipped(15, { grain: 0, fruit: 0, cotton: 0 })).toEqual({ fish: 1 });
    expect(shipped(15, { grain: 0, fruit: 0, cotton: 0, fish: 0 })).toEqual({});
  });

  it('FR-389 a set commodity ships at most its set amount; the spare capacity goes to the automatic ones only', () => {
    expect(shipped(15, { grain: 1 })).toEqual({ grain: 1, fruit: 4, cotton: 2, fish: 1 });
    expect(shipped(15, { grain: 1, cotton: 0 })).toEqual({ grain: 1, fruit: 4, fish: 1 });
  });

  it('FR-389 a set amount above what is collected ships what is collected', () => {
    expect(shipped(15, { grain: 10 })).toEqual({ grain: 4, fruit: 4, cotton: 2, fish: 1 });
  });

  it('FR-389 with no plan every commodity is automatic, up to the capacity (today\'s behaviour)', () => {
    expect(shipped(15)).toEqual({ grain: 4, fruit: 4, cotton: 2, fish: 1 });
    expect(shipped(15, {})).toEqual({ grain: 4, fruit: 4, cotton: 2, fish: 1 });
    const total = Object.values(shipped(5)).reduce((a, b) => a + b, 0);
    expect(total).toBe(5);
  });

  it('FR-389 set amounts come first, then the automatic ones share what is left', () => {
    expect(shipped(3, { grain: 2, fruit: 0 })).toEqual({ grain: 2, cotton: 1 });
    expect(shipped(3, { grain: 4 })).toEqual({ grain: 3 });
  });

  it('FR-389 FR-390 transportShipments tells the popup what each commodity ships, set or automatic', () => {
    const collected = { grain: 4, fruit: 4, cotton: 2 };
    expect(transportShipments(15, collected, { grain: 1, cotton: 0 })).toEqual({ grain: 1, fruit: 4 });
    expect(transportShipments(6, collected)).toEqual({ grain: 4, fruit: 2 });
  });
});

describe('FR-391 collectingHub: the logistics phase\'s own rule, for Tile Info', () => {
  const start = () => newGame({ seed: 1, world: 'two-islands' });
  const capitalId = (s: GameState, nationId: string) => {
    const c = s.transportNetwork.railroadNetworks![nationId].capital!;
    return `${c.x}-${c.y}`;
  };

  it('the capital collects itself and its six neighbours; a tile two away has no hub', () => {
    const s = start();
    const id = capitalId(s, N1);
    const [x, y] = id.split('-').map(Number);
    expect(collectingHub(s, N1, id)).toEqual({ tileId: id, kind: 'capital' });
    expect(collectingHub(s, N1, `${x + 1}-${y}`)).toEqual({ tileId: id, kind: 'capital' });
    expect(collectingHub(s, N1, `${x + 3}-${y}`)).toBeUndefined();
  });

  it('a tile of another nation, an unknown id or a nation without a network: no hub', () => {
    const s = start();
    expect(collectingHub(s, N2, capitalId(s, N1))).toBeUndefined();
    expect(collectingHub(s, N1, capitalId(s, N2))).toBeUndefined();
    expect(collectingHub(s, N1, '99-99')).toBeUndefined();
    expect(collectingHub({ ...s, transportNetwork: { ...s.transportNetwork, railroadNetworks: {} } }, N1, capitalId(s, N1))).toBeUndefined();
  });

  it('agrees with computeLogisticsTransport on every tile of the start world', () => {
    const s = start();
    const network = s.transportNetwork.railroadNetworks![N1];
    const byHub: Record<string, number> = {};
    for (const t of s.map.tiles.flat()) {
      if (collectingFishHub(s, N1, t.id)) {
        byHub.fish = (byHub.fish ?? 0) + 1;
        if (t.resource?.type === ResourceType.Fish) continue;
      }
      if (!t.resource || !collectingHub(s, N1, t.id)) continue;
      const amount = ResourceDevelopmentTable[t.resource.type]?.[t.resource.level] ?? 0;
      if (amount > 0) byHub[t.resource.type] = (byHub[t.resource.type] ?? 0) + amount;
    }
    expect(byHub).toEqual(computeLogisticsTransport(s.map, N1, network));
  });
});

describe('gold and gems cash value', () => {
  it('credits $200 per gold unit and $500 per gem unit and keeps them out of the warehouse', () => {
    const nation = baseState().nations.find(n => n.id === 'nation-1')!;
    const result = updateNationStateWithTransportedResources(nation, {
      [ResourceType.Gold]: 3,
      [ResourceType.Gems]: 2,
    });
    expect(result.treasury).toBe(nation.treasury + 3 * 200 + 2 * 500);
    expect(result.warehouse).toEqual(nation.warehouse);
  });
});
describe('warehouse keys', () => {
  it('FR-026 a transported resource named after an Object property never lands in the warehouse', () => {
    const nation = baseState().nations.find(n => n.id === 'nation-1')!;
    const result = updateNationStateWithTransportedResources(nation, { toString: 4, constructor: 2 });
    expect(Object.hasOwn(result.warehouse, 'toString')).toBe(false);
    expect(Object.hasOwn(result.warehouse, 'constructor')).toBe(false);
    expect(result.warehouse).toEqual(nation.warehouse);
  });
});
