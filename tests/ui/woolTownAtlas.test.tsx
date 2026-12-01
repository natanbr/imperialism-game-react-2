// @vitest-environment jsdom
// FR-585, FR-339: the level-1 wool farm land edition 2 adds to the continent's first paint shares the town's sheet.
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { TileIcon } from '@/components/Tile/TileIcon';
import { existsSync } from 'fs';
import { join } from 'path';
import { WOOL_TOWN_ATLAS, improvementArt, terrainArt, woolTownFrame } from '@/components/art/inkArt';
import { ResourceType } from '@/types/Resource';
import { TerrainType } from '@/types/Tile';

describe('FR-585 FR-339 the wool-and-town sheet', () => {
  it('FR-585 the level-1 wool farm is frame 0 and the town frame 1 of two; other pictures are not on it', () => {
    expect(woolTownFrame(improvementArt(ResourceType.Wool, 1)!)).toEqual({ index: 0, count: 2 });
    expect(woolTownFrame(terrainArt(TerrainType.Town)!)).toEqual({ index: 1, count: 2 });
    expect(woolTownFrame(improvementArt(ResourceType.Wool, 2)!)).toBeUndefined();
    expect(woolTownFrame(terrainArt(TerrainType.Capital)!)).toBeUndefined();
  });

  it('FR-339 the sheet is built (scripts/build-capital-farmland-atlas.mjs)', () => {
    expect(existsSync(join(__dirname, '..', '..', 'public', ...WOOL_TOWN_ATLAS.split('/').filter(Boolean)))).toBe(true);
  });
});

describe('FR-585 FR-339 TileIcon draws the town and the wool farm from the sheet', () => {
  const img = (src: string, crowded = false) => {
    const { container } = render(<TileIcon src={src} crowded={crowded} />);
    return container.querySelector('img') as HTMLImageElement;
  };

  it('a level-1 wool farm: the sheet, frame 0, data-art the pack file', () => {
    const el = img(improvementArt(ResourceType.Wool, 1)!);
    expect(new URL(el.src, 'http://x').pathname).toBe(WOOL_TOWN_ATLAS);
    expect(el.style.objectPosition).toBe('0% 50%');
    expect(el.dataset.art).toBe('improvements/wool-1.png');
  });

  it('a town, plain and crowded: the sheet, frame 1, data-art the town', () => {
    for (const crowded of [false, true]) {
      const el = img(terrainArt(TerrainType.Town)!, crowded);
      expect(new URL(el.src, 'http://x').pathname).toBe(WOOL_TOWN_ATLAS);
      expect(el.style.objectPosition).toBe('100% 50%');
      expect(el.dataset.art).toBe('terrain/town.png');
    }
  });

  it('a capital is not on the sheet', () => {
    expect(new URL(img(terrainArt(TerrainType.Capital)!).src, 'http://x').pathname).not.toBe(WOOL_TOWN_ATLAS);
  });
});
