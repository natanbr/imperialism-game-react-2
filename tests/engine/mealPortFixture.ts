// FR-652 under FR-497 (Codex tasks 70 to 72): Testland's capital and port with two northern towns, the setting of the meal
// reservation tests in which a rival's Frigate opens or closes the port (mealReservationTowns.test.ts,
// mealReservationMigrant.test.ts). Not a test file.
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { Order } from '@/engine/orders/Order';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { blockadedPort, fleetOf, frigate, SOUTH_EAST } from './blockadeFixture';
import { emptyWarehouse, N1, N2, setBuilding, setPair, setTile, setTreasury } from './fixtures';
import { withComputer, withWorkers } from './mealSettle';

export const NORTH_WEST = 'province-nation-1-nw';
export const NORTH_EAST = 'province-nation-1-ne';

/**
 * Furniture Factory 4, Clothing Factory 0, and the North-West and North-East provinces, whose seats (2-10, 3-10) sit beside
 * the capital and stay connected when the port closes. Each offers one Lumber.
 */
export function withNorthTowns(state: GameState): GameState {
  const seats: Record<string, string> = { [NORTH_WEST]: '2-10', [NORTH_EAST]: '3-10' };
  const factories = setBuilding(setBuilding(state, N1, 'furnitureFactory', { capacity: 4 }), N1, 'clothingFactory', { capacity: 0 });
  return {
    ...factories,
    provinces: factories.provinces.map(p => seats[p.id] ? { ...p, seatTileId: seats[p.id] } : p),
    townProgress: Object.fromEntries(Object.keys(seats).map(id => [id, {
      ownerId: N1, connectedSettlements: 7,
      matured: { textile: 0, wood: 1, metal: 0 }, upgradeSettlements: { textile: 0, wood: 1, metal: 0 },
    }])),
  };
}

/** Valdoria's Frigate stays where it is (the port stays as the last settlement left it). */
export const station = { kind: 'setFleetMission', nationId: N2, fleetId: fleetOf(N2), mission: 'station' } as const satisfies Order;
/** Valdoria's Frigate sails to Testland South-East, the province of the port (10-7): it blockades the port. */
export const sailToPort = { ...station, mission: 'sail', provinceId: SOUTH_EAST } as const satisfies Order;

/**
 * Codex task 71, the migrant blocker: turn 1 of the continent, seed 1, at war, Valdoria's Frigate on its own home approach,
 * so Testland's port 10-7 is open. Four untrained workers, three cars, no cash, and in the warehouse one Grain, one Fruit and
 * the migrant's goods (one Canned Food, one Clothing, one Furniture).
 * The capital's tiles hold no resource but a level-0 Timber on 3-9, and the Horse Ranch's tile 9-7 a level-0 Grain, which only
 * the port collects. No river. The network at the turn's start is the one the new game left: the port inactive, so the
 * computer's first forecast sees one Fish, one Timber and two Lumber (the towns' offers), and the projection of the meal that
 * a migrant is weighed on, which connects the port, sees the Grain as well. This is a constructed starting network.
 */
export function migrantPort(): GameState {
  let state = blockadedPort();
  state = withFleets(state, [frigate(N2, homeApproach(state, N2)!)]);
  for (const id of ['9-7', '2-8', '3-8', '3-9', '2-10', '3-10']) state = setTile(state, id, { resource: undefined });
  state = setTile(setTile(state, '3-9', { resource: { type: ResourceType.Timber, level: 0 } }), '9-7', { resource: { type: ResourceType.Grain, level: 0 } });
  state = withNorthTowns(state);
  return withWorkers(withComputer(emptyWarehouse(state, N1, { grain: 1, fruit: 1, cannedFood: 1, clothing: 1, furniture: 1 }), 3), 4);
}

/**
 * Codex task 72, the optional migrant: turn 1 of the continent, seed 1, at war, Valdoria's Frigate on its own home approach,
 * so Testland's port 10-7 is open, and the network at the turn's start as the new game left it (no connectivity pass).
 * Testland has seven untrained workers, three cars, a Lumber Mill 8, $3,000, three Traders (six holds) and a consulate with
 * minor-1 at 60 points. 2-8, 3-8, 3-9, 9-7 and 10-7 have no river and no resource, except a level-3 Timber on 3-9, a level-0
 * Grain on 9-7 and a level-0 Livestock on 10-7. The warehouse: Grain 3, Fruit 3, Canned Food 1, Clothing 3, Furniture 3, Cotton 16,
 * Timber 20, Coal 8 and Iron Ore 8. The first freight projection decides which consulate the trade plan opens (the base's
 * opens a second and offers all three Clothing and all three Furniture; the PR's keeps the first and offers two each).
 */
export function optionalMigrantPort(): GameState {
  let state = blockadedPort();
  state = withFleets(state, [frigate(N2, homeApproach(state, N2)!)]);
  state = setPair(state, N1, 'minor-1', { consulates: [N1], points: 60 });
  for (const id of ['2-8', '3-8', '3-9', '9-7', '10-7']) state = setTile(state, id, { resource: undefined, hasRiver: false });
  for (const [id, type, level] of [['3-9', ResourceType.Timber, 3], ['9-7', ResourceType.Grain, 0], ['10-7', ResourceType.Livestock, 0]] as const) {
    state = setTile(state, id, { resource: { type, level } });
  }
  state = setBuilding(withWorkers(withComputer(state, 3), 7), N1, 'lumberMill', { capacity: 8 });
  state = setTreasury(emptyWarehouse(state, N1, { grain: 3, fruit: 3, cannedFood: 1, clothing: 3, furniture: 3, coal: 8, ironOre: 8, cotton: 16, timber: 20 }), N1, 3000);
  return { ...state, nations: state.nations.map(n => n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, holds: 6, ships: { trader: 3 } } } : n) };
}
