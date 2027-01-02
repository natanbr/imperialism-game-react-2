// @vitest-environment jsdom
// FR-1650 to FR-1654 (owner 2026-12-27: "each tile is seperated and there is no feeling of one continues map", mountains as
// one range, the original map always at the bottom with only layers added on top, a river must not make the tile beside it
// smaller; look 1 picked 2026-12-28): the land is one drawing over the whole map, and a tile adds only what was built on it.
import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { existsSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import { MapView } from '@/components/MapView';
import { TileComponent } from '@/components/Tile';
import { improvementArt, artFileOf } from '@/components/art/inkArt';
import { buildingFoot, buildingSteps, landDrawing, landSignature, type LandPiece } from '@/components/map/landDrawing';
import { LAND_SPRITE_NAMES, LAND_UNIT, MAP_LAND_ATLAS, buildingSprite, landSprite, spriteBox } from '@/components/map/landSprites';
import { riverDrawing } from '@/components/map/riverCourse';
import { newGame } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import { TILE_PX } from '@/styles/theme';
import type { GameState } from '@/types/GameState';
import { MapStyle, type GameMap } from '@/types/Map';
import { ResourceType } from '@/types/Resource';
import { TerrainType, type Tile } from '@/types/Tile';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const T = TILE_PX;
const NONE = new Set<string>();
/** A grid of open range, with the given tiles ("x-y") changed. */
function grid(cols: number, rows: number, patches: Record<string, Partial<Tile>> = {}): GameMap {
  const tiles = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (_, x): Tile => ({ id: `${x}-${y}`, x, y, workers: [], explored: true, visible: true, terrain: TerrainType.OpenRange, ...patches[`${x}-${y}`] }))
  );
  return { config: { cols, rows, style: MapStyle.HexGrid }, tiles };
}
const all = (ids: string[], patch: Partial<Tile>) => Object.fromEntries(ids.map((id) => [id, patch]));
const centre = (t: { x: number; y: number }) => ({ x: (t.x + (t.y % 2) / 2 + 0.5) * T, y: (t.y + 0.5) * T });
const right = (p: LandPiece) => p.left + p.width;
/** Full size: the width a sprite has on the map when nothing shrinks it. */
const fullWidth = (sprite: string) => (landSprite(sprite).width * T) / LAND_UNIT;

describe('the map-land sheet', () => {
  it('FR-1650 every sprite lies on the sheet; every improvement at levels 1 to 3 has its buildings there', async () => {
    const file = join(process.cwd(), 'public', MAP_LAND_ATLAS);
    expect(existsSync(file)).toBe(true);
    const { width, height } = await sharp(file).metadata();
    const off = LAND_SPRITE_NAMES.map((n) => ({ n, ...landSprite(n) })).filter((s) => s.x < 0 || s.y < 0 || s.x + s.width > width! || s.y + s.height > height!);
    expect(off).toEqual([]);
    const missing = Object.values(ResourceType).flatMap((r) => [1, 2, 3].map((l) => improvementArt(r, l))).filter((src) => src && !buildingSprite(artFileOf(src)));
    expect(missing).toEqual([]);
    expect(buildingSprite('terrain/farm.png')).toBeUndefined();
    expect(() => landSprite('nowhere')).toThrow(/map-land sheet/);
    // Drawn at half its size on the sheet, the whole sheet is scaled with it
    const farm = landSprite('on:farm-1');
    expect(spriteBox('on:farm-1', farm.width / 2)).toMatchObject({ width: farm.width / 2, height: farm.height / 2 });
  });
});

describe('FR-1650 FR-1651 one land', () => {
  const RANGE = ['1-1', '2-1', '3-1', '2-2'];

  it('FR-1651 neighbouring mountains are one range: a picture stands on every seam between two of them', () => {
    const map = grid(6, 5, all(RANGE, { terrain: TerrainType.Mountains }));
    const peaks = landDrawing(map, [], NONE).pieces.filter((p) => p.sprite === 'mountains');
    const seams = [['1-1', '2-1'], ['2-1', '3-1'], ['1-1', '2-2'], ['2-1', '2-2']];
    expect(peaks).toHaveLength(RANGE.length + seams.length);
    for (const seam of seams) {
      const [a, b] = seam.map((id) => centre(map.tiles.flat().find((t) => t.id === id)!));
      expect(peaks.some((p) => Math.abs((p.left + right(p)) / 2 - (a.x + b.x) / 2) < 0.1), seam.join(' ')).toBe(true);
    }
    // Along the row the range has no gap: each picture starts before the one to its west ends
    const row = peaks.filter((p) => p.tileId !== '2-2').sort((a, b) => a.left - b.left);
    row.slice(1).forEach((p, i) => expect(p.left).toBeLessThan(right(row[i])));
    // A lone mountain is one picture; a mountain beside a hill joins nothing
    const lone = landDrawing(grid(4, 4, { '1-1': { terrain: TerrainType.Mountains }, '2-1': { terrain: TerrainType.BarrenHills } }), [], NONE).pieces;
    expect(lone.filter((p) => p.sprite === 'mountains' || p.sprite === 'barren-hills')).toHaveLength(2);
  });

  it('FR-1650 every land tile is drawn; a town seat, a capital and the sea are left to the tile; the same map draws the same', () => {
    const terrains = Object.values(TerrainType);
    const map = grid(terrains.length, 1, Object.fromEntries(terrains.map((terrain, x) => [`${x}-0`, { terrain }])));
    const drawing = landDrawing(map, [], new Set([`${terrains.indexOf(TerrainType.Farm)}-0`]));
    const drawn = new Set([...drawing.pieces, ...drawing.parcels].map((p) => p.tileId));
    expect(terrains.filter((_, x) => !drawn.has(`${x}-0`)).sort()).toEqual(
      [TerrainType.Water, TerrainType.River, TerrainType.Coast, TerrainType.Capital, TerrainType.Town, TerrainType.Farm].sort()
    );
    expect(landDrawing(map, [], new Set([`${terrains.indexOf(TerrainType.Farm)}-0`]))).toEqual(drawing);
  });

  it('FR-1652 a farm is beds of crops on ploughed earth, an orchard rows of trees on grass, at full size', () => {
    const { parcels, pieces } = landDrawing(grid(6, 3, { ...all(['1-1', '2-1', '3-1'], { terrain: TerrainType.Farm }), '4-1': { terrain: TerrainType.Orchard } }), [], NONE);
    expect(parcels.map((p) => p.kind)).toEqual(['farm', 'farm', 'farm', 'orchard']);
    const of = (id: string) => pieces.filter((p) => p.tileId === id);
    for (const p of parcels.filter((f) => f.kind === 'farm')) expect(of(p.tileId).length + (p.plough ? 1 : 0)).toBe(3);
    // Neighbouring farms are not copies of one picture
    expect(new Set(['1-1', '2-1', '3-1'].map((id) => of(id).map((p) => p.sprite).join())).size).toBe(3);
    expect(of('4-1')).toHaveLength(12);
    expect(of('4-1').every((p) => p.sprite.startsWith('apple-'))).toBe(true);
  });
});

describe('FR-1653 a river leaves the tiles beside it alone', () => {
  const RIVER = ['1-2', '2-2', '3-2', '4-2', '5-2'];
  const along = (terrain: TerrainType, resource?: Tile['resource']) => grid(8, 6, { ...all(RIVER, { terrain, resource, hasRiver: true }), '6-2': { terrain: TerrainType.Water } });
  const GROWN = [TerrainType.HardwoodForest, TerrainType.Plantation, TerrainType.OpenRange, TerrainType.HorseRanch, TerrainType.ScrubForest, TerrainType.Farm, TerrainType.Orchard];

  it('FR-1653 nothing beside a river is drawn smaller than elsewhere, and nothing stands in the water', () => {
    for (const terrain of GROWN) {
      const map = along(terrain);
      const rivers = riverDrawing(map);
      const water = rivers.flatMap((r) => r.lines.flat());
      const pieces = landDrawing(map, rivers, NONE).pieces.filter((p) => RIVER.includes(p.tileId));
      expect(pieces.length, terrain).toBeGreaterThan(5);
      for (const p of pieces) {
        expect(Math.abs(p.width - fullWidth(p.sprite)), `${terrain} ${p.sprite}`).toBeLessThan(0.02);
        const foot = { x: p.left + p.width / 2, y: p.top + (landSprite(p.sprite).height * T) / LAND_UNIT };
        // Where it stands is dry: farther from the middle of the river than half the river's width
        const gap = Math.min(...water.map((q) => Math.hypot(q.x - foot.x, q.y - (foot.y - 2))));
        expect(gap, `${terrain} ${p.sprite} on ${p.tileId}`).toBeGreaterThan(2.5);
      }
    }
  });

  it('FR-1653 FR-1654 a building beside a river steps off the water; without a river it stands at its own place', () => {
    const map = along(TerrainType.OpenRange, { type: ResourceType.Livestock, level: 1 });
    const rivers = riverDrawing(map);
    const steps = buildingSteps(map, rivers);
    const water = rivers.flatMap((r) => r.lines.flat());
    expect(steps.size).toBeGreaterThan(0);
    for (const id of RIVER) {
      const c = centre(map.tiles.flat().find((t) => t.id === id)!);
      const at = steps.get(id) ?? buildingFoot(TerrainType.OpenRange);
      expect(Math.min(...water.map((q) => Math.hypot(q.x - c.x - at.x, q.y - c.y - at.y))), id).toBeGreaterThan(6);
    }
    expect(steps.has('3-5')).toBe(false);
    expect(buildingSteps(map, [])).toEqual(new Map());
  });
});

describe('FR-1650 FR-1654 the land under a tile never changes', () => {
  const game = newGame({ seed: 1, world: 'continent', landEdition: 3 });
  const show = (g: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game: g, activeNationId: 'nation-1' });
  /** Everything built, found and worked at once: every resource known and at the given level, rail, depots, forts. */
  const developed = (level: number): GameState => ({
    ...game,
    map: {
      ...game.map,
      tiles: game.map.tiles.map((row) =>
        row.map((t) => ({ ...t, ...(t.resource && { resource: { ...t.resource, level, discovered: true } }), ...(t.terrain !== TerrainType.Water && { depot: true, connected: true, fortLevel: 1 }) }))
      ),
    },
  });

  it('FR-1650 the signature reads the land alone: the same however much is built, another once a tile is another land', () => {
    const seats = new Set(game.provinces.map((p) => p.seatTileId));
    const base = landSignature(game.map, seats);
    for (const level of [0, 1, 3]) expect(landSignature(developed(level).map, seats)).toBe(base);
    expect(landDrawing(developed(3).map, riverDrawing(game.map), seats)).toEqual(landDrawing(game.map, riverDrawing(game.map), seats));
    expect(landSignature(game.map, NONE)).not.toBe(base);
  });

  it('FR-1650 FR-1654 on the map: the same land node and markup before and after everything is built; the buildings are the only new pictures', () => {
    show(game);
    const { container, unmount } = render(<MapView />);
    const [land, parcels] = [screen.getByTestId('land-layer'), screen.getByTestId('land-parcels')];
    const before = [land.outerHTML, parcels.outerHTML];
    act(() => useGameStore.setState({ game: developed(2) }));
    expect(screen.getByTestId('land-layer')).toBe(land);
    expect([land.outerHTML, parcels.outerHTML]).toEqual(before);
    // A hill mine and a mountain mine are the same mine on different land (was FR-692)
    const mines = [...container.querySelectorAll('[data-testid="tile-building"][data-art="improvements/mine-2.png"]')].map((el) => el.closest('[data-terrain]')!.getAttribute('data-terrain'));
    expect(new Set(mines)).toEqual(new Set([TerrainType.BarrenHills, TerrainType.Mountains]));
    // A town seat draws its town alone
    const seat = game.provinces.find((p) => p.id === 'province-nation-1-ne')!.seatTileId;
    expect(container.querySelector(`[data-tile-id="${seat}"] [data-testid="tile-building"]`)).toBeNull();
    expect(container.querySelector(`[data-land-tile="${seat}"]`)).toBeNull();
    unmount();
  });

  it('FR-1650 FR-1652 the order: the ground, the fields under the rivers, the land, then the tiles; hidden and without pointer', () => {
    show(game);
    const { container, unmount } = render(<MapView />);
    const order = [screen.getByTestId('map-ground'), screen.getByTestId('land-parcels'), screen.getByTestId('river-layer'), screen.getByTestId('land-layer'), container.querySelector('[data-testid="tile"]')!];
    order.slice(1).forEach((el, i) => expect(order[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(screen.getByTestId('land-layer').getAttribute('aria-hidden')).toBe('true');
    unmount();
  });
});

describe('FR-1659 one thing at a time on a tile (owner 2026-12-30: "cow and fish in one place too busy")', () => {
  const RIVER = ['1-2', '2-2', '3-2', '4-2', '5-2'];
  const HERDS = [[TerrainType.OpenRange, ResourceType.Livestock, 'ranch', 2], [TerrainType.FertileHills, ResourceType.Wool, 'wool', 3]] as const;

  it.each(HERDS)('no animal stands behind its barn or another animal, at any level, beside a river or not (%s)', (terrain, type, barn, herd) => {
    const patch = { terrain, resource: { type, level: 1 } };
    const map = grid(8, 6, { ...all(RIVER, { ...patch, hasRiver: true }), '3-5': patch, '6-2': { terrain: TerrainType.Water } });
    const rivers = riverDrawing(map);
    const steps = buildingSteps(map, rivers);
    const { pieces } = landDrawing(map, rivers, NONE);
    for (const id of [...RIVER, '3-5']) {
      const animals = pieces.filter((p) => p.tileId === id).map((p) => ({ left: p.left, right: right(p), top: p.top, bottom: p.top + (landSprite(p.sprite).height * T) / LAND_UNIT }));
      expect(animals.length, id).toBeGreaterThan(0);
      if (id === '3-5') expect(animals).toHaveLength(herd);
      const c = centre(map.tiles.flat().find((t) => t.id === id)!);
      const foot = steps.get(id) ?? buildingFoot(terrain);
      const barns = [1, 2, 3].map((level) => {
        const s = landSprite(`on:${barn}-${level}`);
        const [w, h] = [(s.width * T) / LAND_UNIT, (s.height * T) / LAND_UNIT];
        return { left: c.x + foot.x - w / 2, right: c.x + foot.x + w / 2, top: c.y + foot.y - h, bottom: c.y + foot.y };
      });
      animals.forEach((a, i) => [...barns, ...animals.slice(i + 1)].forEach((b) => {
        const [x, y] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
        expect(Math.min(x, y), id).toBeLessThan(0.05);
      }));
    }
  });

  it('FR-1781 no fish is drawn, on water or land; a fished tile keeps its fishing in its name', () => {
    const tile = (terrain: TerrainType): Tile => ({ id: '1-1', x: 1, y: 1, workers: [], explored: true, visible: true, terrain, hasRiver: terrain !== TerrainType.Water });
    const { rerender } = render(<TileComponent tile={tile(TerrainType.OpenRange)} fishing selectedTileId={undefined} selectedWorkerId={undefined} transportNetwork={useGameStore.getState().game.transportNetwork} />);
    expect(screen.getByTestId('tile').getAttribute('aria-label')).toMatch(/fishing ground$/);
    expect(screen.getByTestId('tile').querySelector('img')).toBeNull();
    rerender(<TileComponent tile={tile(TerrainType.Water)} fishing selectedTileId={undefined} selectedWorkerId={undefined} transportNetwork={useGameStore.getState().game.transportNetwork} />);
    expect(screen.getByTestId('tile').getAttribute('aria-label')).toMatch(/fishing ground$/);
    expect(screen.getByTestId('tile').querySelector('img')).toBeNull();
  });
});
