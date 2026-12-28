// @vitest-environment jsdom
// FR-739, FR-1650: the pictures a map tile itself draws (a capital, a town at its three sizes) are 128 px frames of one
// lossless sheet (scripts/build-map-tiles-atlas.mjs). The land and its buildings are on the map-land sheet (mapLand.test.tsx).
// FR-739: the map's fort mark is a frame of the map-marks sheet.
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import { TileIcon } from '@/components/Tile/TileIcon';
import { TileFort } from '@/components/Tile/TileFort';
import {
  MAP_TILES_ATLAS,
  MAP_TILE_FRAMES,
  MARKS_ATLAS,
  MARKS_ATLAS_FRAMES,
  artFileOf,
  fortArt,
  mapTileFrame,
  terrainArt,
  townTileArt,
} from '@/components/art/inkArt';
import { TerrainType } from '@/types/Tile';

const ROOT = join(__dirname, '..', '..');
const ATLAS_FILE = join(ROOT, 'public', ...MAP_TILES_ATLAS.split('/').filter(Boolean));
const sidecar = JSON.parse(readFileSync(join(ROOT, 'public', 'assets', 'map-atlases', 'map-tiles.json'), 'utf8')) as { frame: number; frames: string[] };

/** Every picture `townTileArt` returns over each terrain, on a seat of each size and off one. */
const everyTilePicture = () => [
  ...new Set(Object.values(TerrainType).flatMap((terrain) => ([false, 'hamlet', 'village', 'town'] as const).map((seat) => townTileArt({ terrain }, seat)))),
].filter((src) => src !== undefined);

describe('FR-739 the map-tiles sheet', () => {
  it('FR-739 holds every picture a map tile itself draws, each once, and the recorded frame list is the table\'s', () => {
    expect(MAP_TILES_ATLAS).toBe('/assets/map-atlases/map-tiles.webp');
    expect(everyTilePicture().filter((src) => mapTileFrame(src) === undefined)).toEqual([]);
    expect(MAP_TILE_FRAMES.filter((f, i) => MAP_TILE_FRAMES.indexOf(f) !== i)).toEqual([]);
    expect(MAP_TILE_FRAMES).toHaveLength(4);
    expect(MAP_TILE_FRAMES.map(artFileOf)).toEqual(sidecar.frames);
    expect(sidecar.frame).toBe(128);
  });

  it('FR-739 FR-733 the WebP is the four frames side by side at 128 px, each the pack picture reduced', async () => {
    const meta = await sharp(ATLAS_FILE).metadata();
    expect([meta.width, meta.height]).toEqual([128 * 4, 128]);
    for (const file of sidecar.frames) {
      const index = sidecar.frames.indexOf(file);
      const frame = await sharp(ATLAS_FILE).extract({ left: index * 128, top: 0, width: 128, height: 128 }).ensureAlpha().raw().toBuffer();
      const reduced = await sharp(join(ROOT, 'public', 'assets', 'ink-and-wash', file)).ensureAlpha().resize(128, 128, { kernel: 'lanczos3' }).raw().toBuffer();
      // Lossless: the alpha matches everywhere, the colour wherever a pixel shows
      let differing = 0;
      for (let i = 0; i < frame.length; i += 4) {
        if (frame[i + 3] !== reduced[i + 3] || (frame[i + 3] && !frame.subarray(i, i + 3).equals(reduced.subarray(i, i + 3)))) differing++;
      }
      expect([file, differing]).toEqual([file, 0]);
    }
  });

  it('FR-739 a frame is the picture\'s place in the table, out of 4; a picture off the map is on no frame', () => {
    expect(mapTileFrame(terrainArt(TerrainType.Capital)!)).toEqual({ index: sidecar.frames.indexOf('terrain/capital.png'), count: 4 });
    expect(mapTileFrame(terrainArt(TerrainType.Mountains)!)).toBeUndefined();
    expect(mapTileFrame(fortArt(1)!)).toBeUndefined();
  });
});

describe('FR-739 TileIcon draws every tile picture from the sheet', () => {
  const img = (src: string, crowded = false) => {
    const { container } = render(<TileIcon src={src} crowded={crowded} />);
    return container.querySelector('img') as HTMLImageElement;
  };

  it('FR-739 the sheet, its frame by object-position, data-art the pack file, plain and crowded', () => {
    for (const [src, file] of [
      [terrainArt(TerrainType.Capital)!, 'terrain/capital.png'],
      [terrainArt(TerrainType.Town)!, 'terrain/town.png'],
    ] as const) {
      for (const crowded of [false, true]) {
        const el = img(src, crowded);
        const index = sidecar.frames.indexOf(file);
        expect(new URL(el.src, 'http://x').pathname).toBe(MAP_TILES_ATLAS);
        expect(el.style.objectFit).toBe('cover');
        expect(el.style.objectPosition).toBe(`${(index / 3) * 100}% 50%`);
        expect(el.dataset.art).toBe(file);
        expect(el.getAttribute('width')).toBe(crowded ? '56' : '40');
      }
    }
  });

  it('FR-739 the first and last frames sit at the sheet\'s two ends', () => {
    expect(img(MAP_TILE_FRAMES[0]).style.objectPosition).toBe('0% 50%');
    expect(img(MAP_TILE_FRAMES[3]).style.objectPosition).toBe('100% 50%');
  });
});

describe('FR-739 the map\'s fort mark is on the map-marks sheet', () => {
  it('FR-739 levels 1 to 3 are its frames 18 to 20, before the rivers\' spring (FR-874); a fort above level 3 shows the third', () => {
    expect(MARKS_ATLAS_FRAMES.slice(18, 21).map(artFileOf)).toEqual(['infrastructure/fort-1.png', 'infrastructure/fort-2.png', 'infrastructure/fort-3.png']);
    for (const [level, file, index] of [[1, 'infrastructure/fort-1.png', 18], [3, 'infrastructure/fort-3.png', 20], [5, 'infrastructure/fort-3.png', 20]] as const) {
      const { container } = render(<TileFort level={level} rightTaken={false} />);
      const el = container.querySelector('img') as HTMLImageElement;
      expect(new URL(el.src, 'http://x').pathname).toBe(MARKS_ATLAS);
      expect(el.dataset.art).toBe(file);
      expect(el.style.objectPosition).toBe(`${(index / (MARKS_ATLAS_FRAMES.length - 1)) * 100}% 50%`);
      expect(el.getAttribute('width')).toBe('16');
    }
  });
});
