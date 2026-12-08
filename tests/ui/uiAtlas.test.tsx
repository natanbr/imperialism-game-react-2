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
import {
  UI_ART,
  UI_ATLAS,
  UI_ATLAS_FRAMES,
  MARK_ART,
  MARKS_ATLAS,
  MARKS_ATLAS_FRAMES,
  PORT_LIGHT_ART,
  TOWN_STATUS_ART,
  WORKER_STATUS_ART,
  SHEETS,
  artFileOf,
  buildingArt,
  sheetFrameOf,
  surveyMarkArt,
  uiFrameOf,
  CAPITOL_ART,
} from '@/components/art/inkArt';
import { TileJobs } from '@/components/Tile/TileJobs';
import { ResourceType } from '@/types/Resource';
import { UiIcon } from '@/components/art/ArtPicture';

const ROOT = join(__dirname, '..', '..');
const sidecarOf = (name: string) => JSON.parse(readFileSync(join(ROOT, 'public', 'assets', 'map-atlases', `${name}.json`), 'utf8')) as { frame: number; frames: string[] };
const sidecar = sidecarOf('ui-icons');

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

describe('FR-665 the map-marks sheet', () => {
  it('FR-665 the sheet holds the group, the three job marks, the empty survey, the four camps and the militia (FR-677), the five town marks, the three civilian states and the three forts (FR-739) and the rivers\' spring (FR-874), in the table\'s order', () => {
    const marks = sidecarOf('map-marks');
    expect(MARKS_ATLAS).toBe('/assets/map-atlases/map-marks.webp');
    expect(MARKS_ATLAS_FRAMES.map(artFileOf)).toEqual(marks.frames);
    // FR-956: the two lighthouses appended at the end, so the frames before keep their places
    expect(marks.frames).toHaveLength(24);
    expect(marks.frames.slice(22)).toEqual(['map-ui/port-open.png', 'map-ui/port-blockaded.png']);
    expect(sheetFrameOf(PORT_LIGHT_ART.blockaded)).toEqual({ sheet: MARKS_ATLAS, index: 23, count: 24 });
    expect(SHEETS.map((sheet) => sheet.url)).toEqual([UI_ATLAS, MARKS_ATLAS]);
    // No picture is on two sheets
    const all = SHEETS.flatMap((sheet) => sheet.frames);
    expect(all.filter((f, i) => all.indexOf(f) !== i)).toEqual([]);
    expect(sheetFrameOf(TOWN_STATUS_ART.Producing)).toEqual({ sheet: MARKS_ATLAS, index: 12, count: 24 });
    expect(Object.keys(WORKER_STATUS_ART).sort()).toEqual(['available', 'moved', 'working']);
  });

  it('FR-665 FR-677 FR-739 FR-874 FR-956 the WebP is the 24 frames side by side at 48 px', async () => {
    const meta = await sharp(join(ROOT, 'public', MARKS_ATLAS)).metadata();
    expect([meta.width, meta.height]).toEqual([48 * 24, 48]);
  });

  it('FR-665 the empty-survey mark: a searched site with no deposit; none unsearched, none with a resource, found or hidden', () => {
    expect(surveyMarkArt({ prospected: true })).toBe(MARK_ART.surveyEmpty);
    expect(surveyMarkArt({})).toBeUndefined();
    expect(surveyMarkArt({ prospected: false })).toBeUndefined();
    expect(surveyMarkArt({ prospected: true, resource: { type: ResourceType.Coal, level: 0 } })).toBeUndefined();
    expect(surveyMarkArt({ prospected: true, resource: { type: ResourceType.Coal, level: 0, discovered: false } })).toBeUndefined();
  });

  it('FR-665 the job marks are the pack\'s 12 px pictures from the sheet, their titles unchanged', () => {
    const { container } = render(<TileJobs prospecting={{ startedOnTurn: 1, workerId: 'w' }} />);
    const img = container.querySelector('img')!;
    expect([img.getAttribute('data-art'), img.getAttribute('src'), img.getAttribute('width')]).toEqual(['map-ui/job-prospect.png', MARKS_ATLAS, '12']);
    expect(container.querySelector('svg')).toBeNull();
    expect(img.parentElement?.getAttribute('title')).toBe('Prospecting in progress');
  });
});
