import { GameState, settlementRevision, settlesUnder, type RulesRevision } from "@/types/GameState";
import { TerrainType, type Tile } from "@/types/Tile";
import { RailroadNode, RailroadNetworks, RailroadNetwork } from "@/types/Transport";
import { isRailLand } from "../map/mapHelpers";
import { portMouths } from "../navy/approaches";
import { approachIsOpen, homeApproach, portApproach } from "../navy/fleets";
import type { TurnSystem } from "../turn/context";

const key = (x: number, y: number) => `${x},${y}`;

const initializeBfsQueue = (
  graph: Record<string, RailroadNode[]>,
  starts: RailroadNode[]
): { queue: RailroadNode[]; visited: Set<string> } => {
  const visited = new Set<string>();
  const queue: RailroadNode[] = [];

  starts.forEach((s) => {
    const k = key(s.x, s.y);
    if (graph[k]) {
      visited.add(k);
      queue.push(s);
    }
  });

  return { queue, visited };
};

const executeBfs = (
  graph: Record<string, RailroadNode[]>,
  queue: RailroadNode[],
  visited: Set<string>
): void => {
  while (queue.length) {
    const cur = queue.shift()!;
    const k = key(cur.x, cur.y);
    const nbrs = graph[k] ?? [];
    for (const n of nbrs) {
      const nk = key(n.x, n.y);
      if (!visited.has(nk)) {
        visited.add(nk);
        queue.push(n);
      }
    }
  }
};

const bfs = (
  graph: Record<string, RailroadNode[]>,
  starts: RailroadNode[]
): Set<string> => {
  const { queue, visited } = initializeBfsQueue(graph, starts);
  executeBfs(graph, queue, visited);
  return visited;
};

/** A coastal port binds to its own shore. Inland ports can use any open mouth on their owned river. */
export function portWaterRoute(state: GameState, nationId: string, site: Tile, fleetsAtSea = state.fleets.some(fleet => fleet.approach)): "open" | "closed" | "no-site" {
  const mouths = portMouths(state.map, nationId, site);
  if (!mouths.length) {
    return site.hasRiver && site.ownerNationId === nationId && isRailLand(site) ? "closed" : "no-site";
  }
  if (!fleetsAtSea) return "open";
  return mouths.some(mouth => {
    const shore = portApproach(state, mouth);
    return !shore || approachIsOpen(state, nationId, shore);
  }) ? "open" : "closed";
}

/**
 * FR-688 (rules 04 §3, 08 §4: conquered land works like home land and its depots link to the former capital): every
 * capital tile the nation holds other than its own, in map order. Each joins the graph as a node, so rail can be laid
 * from it, and starts the search like the own capital.
 */
function withFormerCapitals(network: RailroadNetwork, capitalTiles: readonly Tile[], nationId: string): void {
  const own = network.capital;
  const seats = capitalTiles
    .filter(t => t.ownerNationId === nationId && !(own && own.x === t.x && own.y === t.y))
    .map(t => ({ x: t.x, y: t.y }));
  for (const seat of seats) network.graph[key(seat.x, seat.y)] ??= [];
  if (seats.length) network.formerCapitals = seats;
  else delete network.formerCapitals;
}

/**
 * FR-1201, FR-1202 (rules 04 §1, manual p49: "Build a depot in the same tile as a distant port, otherwise depots further
 * inland cannot reach the port"): an open port starts the rail search only with a depot on its own tile. Turns settled
 * under "ports" or earlier keep the old rule (any open port starts it), and so does Two islands, whose turns are marked
 * "m18d" and would otherwise replay under a rule they did not settle with.
 */
export const portNeedsDepot = (state: GameState, revision?: RulesRevision): boolean =>
  settlementRevision(state) !== "m18d" && settlesUnder(revision, "j9");

function updateNetworkConnectivity(
  network: RailroadNetwork, state: GameState, nationId: string, fleetsAtSea: boolean, depotOnPort: boolean
): void {
  const { graph, capital, ports, depots } = network;
  const starts: RailroadNode[] = [...(capital ? [capital] : []), ...(network.formerCapitals ?? [])];
  const closedFishingPorts: string[] = [];
  if (capital && fleetsAtSea) {
    const home = homeApproach(state, nationId);
    if (home && !approachIsOpen(state, nationId, home)) {
      closedFishingPorts.push(state.map.tiles[capital.y][capital.x].id);
    }
  }

  const routes = ports.map(port => {
    const route = portWaterRoute(state, nationId, state.map.tiles[port.y][port.x], fleetsAtSea);
    const hub = !depotOnPort || depots.some(depot => depot.x === port.x && depot.y === port.y);
    if (route === "open" && hub) starts.push(port);
    return route;
  });
  const reachable = bfs(graph, starts);
  for (const depot of depots) depot.isActive = reachable.has(key(depot.x, depot.y));
  ports.forEach((port, i) => {
    // FR-1201: an open port on the network is connected by its sea route alone, with or without a depot to start the
    // search (as it was when every open port started it)
    const open = routes[i] === "open" && !!graph[key(port.x, port.y)];
    port.isActive = routes[i] !== "no-site" && (open || reachable.has(key(port.x, port.y)));
    if (port.isActive && routes[i] === "closed") closedFishingPorts.push(state.map.tiles[port.y][port.x].id);
  });
  if (closedFishingPorts.length) network.closedFishingPorts = closedFishingPorts;
  else delete network.closedFishingPorts;
}

export const transportConnectivitySystem: TurnSystem = (state: GameState, ctx): GameState => {
  const originalNetworks = state.transportNetwork.railroadNetworks;
  if (!originalNetworks) {
    return state;
  }

  const newNetworks: RailroadNetworks = JSON.parse(JSON.stringify(originalNetworks));

  const fleetsAtSea = state.fleets.some(fleet => fleet.approach);
  // FR-688: a turn replayed under a revision before "conquest" collected nothing at a held capital (FR-641)
  const capitalTiles = settlesUnder(ctx?.rulesRevision, "conquest")
    ? state.map.tiles.flat().filter(t => t.terrain === TerrainType.Capital && t.ownerNationId)
    : [];
  for (const nationId in newNetworks) withFormerCapitals(newNetworks[nationId], capitalTiles, nationId);
  const depotOnPort = portNeedsDepot(state, ctx?.rulesRevision);
  for (const nationId in newNetworks) updateNetworkConnectivity(newNetworks[nationId], state, nationId, fleetsAtSea, depotOnPort);

  return {
    ...state,
    transportNetwork: {
      ...state.transportNetwork,
      railroadNetworks: newNetworks,
    },
  };
};
