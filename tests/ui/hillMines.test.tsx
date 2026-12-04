// @vitest-environment jsdom
// FR-692 (owner 2026-12-04: "original game has hills and mountains, our game only mountains"): a mine at level 1 to 3
// stands smaller at the foot of its land's picture, hills or mountains, so a mine in the hills and one in the mountains
// differ on the map; every other tile keeps its one picture (FR-322).
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { artFileOf, tileGroundArt } from '@/components/art/inkArt';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { TerrainType, type Tile } from '@/types/Tile';

const withTiles = (game: GameState, patches: Record<string, Partial<Tile>>): GameState => ({
  ...game,
  map: { ...game.map, tiles: game.map.tiles.map((row) => row.map((t) => (patches[t.id] ? { ...t, ...patches[t.id] } : t))) },
});
const ground = (tile: Pick<Tile, 'terrain' | 'resource'>) => artFileOf(tileGroundArt(tile) ?? '') ?? tileGroundArt(tile);

describe('FR-692 a mine stands on its hills or mountains', () => {
  it('FR-692 tileGroundArt: the land picture under a mine at levels 1 to 3, none elsewhere', () => {
    for (const level of [1, 2, 3]) {
      expect(ground({ terrain: TerrainType.BarrenHills, resource: { type: ResourceType.Coal, level } })).toBe('terrain/barren-hills.png');
      expect(ground({ terrain: TerrainType.Mountains, resource: { type: ResourceType.IronOre, level } })).toBe('terrain/mountains.png');
      expect(ground({ terrain: TerrainType.Mountains, resource: { type: ResourceType.Gold, level } })).toBe('terrain/mountains.png');
    }
    expect(tileGroundArt({ terrain: TerrainType.BarrenHills, resource: { type: ResourceType.Coal, level: 0 } })).toBeUndefined();
    expect(tileGroundArt({ terrain: TerrainType.BarrenHills })).toBeUndefined();
    expect(tileGroundArt({ terrain: TerrainType.HardwoodForest, resource: { type: ResourceType.Timber, level: 2 } })).toBeUndefined();
    expect(tileGroundArt({ terrain: TerrainType.FertileHills, resource: { type: ResourceType.Wool, level: 1 } })).toBeUndefined();
  });

  it('FR-692 on the map a hill mine and a mountain mine draw different land behind the same mine', () => {
    const game = withTiles(newGame({ seed: 1, world: 'continent', landEdition: 3 }), {
      '5-2': { resource: { type: ResourceType.Coal, level: 1, discovered: true } }, // barren hills
      '6-3': { resource: { type: ResourceType.Coal, level: 1, discovered: true } }, // mountains (edition 3)
    });
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' });
    const { container, unmount } = render(<MapView />);
    const pictures = (id: string) => ({
      ground: container.querySelector(`[data-tile-id="${id}"] [data-testid="tile-ground"]`)?.getAttribute('data-art'),
      mine: container.querySelector(`[data-tile-id="${id}"] [data-testid="tile-icon"]`)?.getAttribute('data-art'),
      mineSize: container.querySelector(`[data-tile-id="${id}"] [data-testid="tile-icon"]`)?.getAttribute('width'),
    });
    expect(pictures('5-2')).toEqual({ ground: 'terrain/barren-hills.png', mine: 'improvements/mine-1.png', mineSize: '26' });
    expect(pictures('6-3')).toEqual({ ground: 'terrain/mountains.png', mine: 'improvements/mine-1.png', mineSize: '26' });
    // an unopened hill keeps its one picture
    expect(pictures('6-2')).toEqual({ ground: undefined, mine: 'terrain/mountains.png', mineSize: '40' });
    // only mines draw land behind them: the two above and the minor nations' opened seams
    const mines = game.map.tiles.flat().filter((t) => tileGroundArt(t)).map((t) => t.id).sort();
    expect(mines).toEqual(expect.arrayContaining(['5-2', '6-3']));
    expect([...container.querySelectorAll('[data-testid="tile-ground"]')]
      .map((el) => el.closest('[data-tile-id]')!.getAttribute('data-tile-id')).sort()).toEqual(mines);
    unmount();
  });

  it('FR-692 a town seat on a mine tile draws its town alone, no land behind it (FR-675)', () => {
    const base = newGame({ seed: 1, world: 'continent', landEdition: 3 });
    const seat = base.provinces.find((p) => p.id === 'province-nation-1-ne')!.seatTileId;
    const game = withTiles(base, { [seat]: { terrain: TerrainType.BarrenHills, resource: { type: ResourceType.Coal, level: 2, discovered: true } } });
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' });
    const { container, unmount } = render(<MapView />);
    expect(container.querySelector(`[data-tile-id="${seat}"] [data-testid="tile-ground"]`)).toBeNull();
    expect(container.querySelector(`[data-tile-id="${seat}"] [data-testid="tile-icon"]`)?.getAttribute('data-art')).toMatch(/^terrain\/town/);
    unmount();
  });
});
