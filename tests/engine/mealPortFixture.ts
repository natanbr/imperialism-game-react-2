// FR-652 under FR-497 (Codex tasks 70 and 71): Testland's capital and port with two northern towns, the setting of the meal
// reservation tests in which a rival's Frigate opens or closes the port (mealReservationTowns.test.ts,
// mealReservationMigrant.test.ts). Not a test file.
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { Order } from '@/engine/orders/Order';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { blockadedPort, fleetOf, frigate, SOUTH_EAST } from './blockadeFixture';
import { emptyWarehouse, N1, N2, setBuilding, setTile } from './fixtures';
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
