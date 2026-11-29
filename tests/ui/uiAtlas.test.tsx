// @vitest-environment jsdom
// FR-664: the interface sheet. The top bar's and the dialogs' icons (the pack's ui/ pictures of 2026-11-28) and the top
// bar's three buildings are 48 px frames of one lossless WebP (scripts/build-ui-atlas.mjs), so the HUD costs one request of
// the FR-339 budget. The sheet's recorded frame list equals the table's UI_ATLAS_FRAMES, its size is the frames side by
// side, and each frame is the pack picture reduced: the frame's opaque pixels are where the original's are.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import { render } from '@testing-library/react';
import { UI_ART, UI_ATLAS, UI_ATLAS_FRAMES, artFileOf, buildingArt, uiFrameOf, CAPITOL_ART } from '@/components/art/inkArt';
import { UiIcon } from '@/components/art/ArtPicture';

const ROOT = join(__dirname, '..', '..');
const sidecar = JSON.parse(readFileSync(join(ROOT, 'public', 'assets', 'map-atlases', 'ui-icons.json'), 'utf8')) as { frame: number; frames: string[] };

describe('FR-664 the interface sheet', () => {
  it('FR-664 the sheet holds the 13 interface icons, then the warehouse, capitol and railyard, in the table\'s order', () => {
    expect(UI_ATLAS).toBe('/assets/map-atlases/ui-icons.webp');
    expect(Object.keys(UI_ART)).toHaveLength(13);
    expect(UI_ATLAS_FRAMES.map(artFileOf)).toEqual(sidecar.frames);
    expect(sidecar.frames.slice(13)).toEqual(['buildings/warehouse.png', 'buildings/capitol.png', 'buildings/railyard.png']);
    expect(UI_ATLAS_FRAMES.slice(13)).toEqual([buildingArt('warehouse'), CAPITOL_ART, buildingArt('railyard')]);
  });

  it('FR-664 the WebP is the frames side by side at 48 px, and each frame has art where its pack picture has art', async () => {
    const file = join(ROOT, 'public', UI_ATLAS);
    const meta = await sharp(file).metadata();
    expect([meta.width, meta.height, sidecar.frame]).toEqual([48 * sidecar.frames.length, 48, 48]);
    const { data } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const width = meta.width!;
    for (const [i, frame] of sidecar.frames.entries()) {
      let opaque = 0;
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (data[(y * width + i * 48 + x) * 4 + 3] > 128) opaque++;
      // A reduced picture fills a fair part of its frame (an empty or misplaced frame would not)
      expect(opaque, frame).toBeGreaterThan(48 * 48 * 0.15);
    }
  });

  it('FR-664 UiIcon draws its frame: the sheet as src, data-art the pack file, the frame by object-position, decorative and inline', () => {
    const { container } = render(<UiIcon name="council" />);
    const img = container.querySelector('img')!;
    const frame = uiFrameOf(UI_ART.council)!;
    expect(frame).toEqual({ index: 8, count: 16 });
    expect([img.getAttribute('src'), img.getAttribute('data-art'), img.getAttribute('alt'), img.hasAttribute('data-art-inline')]).toEqual([
      UI_ATLAS,
      'ui/council.png',
      '',
      true,
    ]);
    expect(img.style.objectFit).toBe('cover');
    expect(img.style.objectPosition).toBe(`${(8 / 15) * 100}% 50%`);
    const building = render(<UiIcon src={CAPITOL_ART} />).container.querySelector('img')!;
    expect([building.getAttribute('data-art'), building.style.objectPosition]).toEqual(['buildings/capitol.png', '100% 50%'.replace('100', String((14 / 15) * 100))]);
    expect(() => render(<UiIcon src={buildingArt('shipyard')} />)).toThrow(/Not on the interface sheet/);
  });
});
