// Two connected towns, West and East, next to Testland's capital (FR-621, FR-628): the setting of the town freight tests
// (townFreight.test.ts) and of the meal reservation tests that need the towns' offers (FR-652, mealReservationTowns.test.ts).
// Not a test file.
import type { GameState } from '@/types/GameState';
import type { NationController } from '@/types/Nation';
import { ResourceType } from '@/types/Resource';
import { game, N1, nationOf, setBuilding, setTile } from './fixtures';

export const towns = [
  { id: 'west', name: 'West', seatTileId: '2-1', timber: ['0-3', '1-3', '2-3', '3-3'], cotton: ['3-0', '3-1'] },
  { id: 'east', name: 'East', seatTileId: '1-0', timber: ['0-4', '1-4', '2-4', '3-4'], cotton: [] },
];

/** Two seats touch the capital. Their forests and cotton fields are outside its collection radius. */
export function beforeUpgrade(cars: number, controller: NationController = 'human'): GameState {
  let state = game();
  for (const tile of state.map.tiles.flat()) state = setTile(state, tile.id, { resource: undefined });
  for (const town of towns) {
    for (const id of town.timber) state = setTile(state, id, { provinceId: town.id, resource: { type: ResourceType.Timber, level: 0 } });
    for (const id of town.cotton) state = setTile(state, id, { provinceId: town.id, resource: { type: ResourceType.Cotton, level: 0 } });
    state = setTile(state, town.seatTileId, { provinceId: town.id });
  }
  state = setTile(state, towns[0].seatTileId, { resource: { type: ResourceType.Grain, level: 0 } });
  state = setTile(state, towns[1].seatTileId, { hasRiver: true });
  state = setBuilding(setBuilding(state, N1, 'furnitureFactory', { capacity: 8 }), N1, 'clothingFactory', { capacity: 4 });
  const owner = nationOf(state, N1);
  const warehouse = { ...owner.warehouse };
  Reflect.deleteProperty(warehouse, 'furniture');
  const provinces = towns.map(t => ({
    id: t.id, name: t.name, ownerId: N1, seatTileId: t.seatTileId, tileIds: [t.seatTileId, ...t.timber, ...t.cotton],
  }));
  return {
    ...state, turn: 8, provinces,
    nations: state.nations.map(n => n.id === N1 ? {
      ...n, controller, warehouse, transportCapacity: cars,
      industry: { ...n.industry, workers: { untrained: 0, trained: 0, expert: 0 } },
    } : n),
    townProgress: Object.fromEntries(towns.map(t => [t.id, {
      ownerId: N1, connectedSettlements: 7,
      matured: { textile: t.cotton.length ? 1 : 0, wood: 1, metal: 0 },
      upgradeSettlements: { textile: 0, wood: 1, metal: 0 },
    }])),
  };
}
