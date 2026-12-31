// FR-1630 (owner 2026-12-27: the prospector's icon is "too confusing with other"): he shared the pickaxe with the miner and the
// hat with the rancher. His tool is the pack's magnifying glass now, and it must still show at the size the map draws him.
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const WORKERS = join(process.cwd(), 'public', 'assets', 'ink-and-wash', 'workers');
/** A civilian's picture on a 63 px tile: 0.68 of the tile (FR-1325). */
const MAP_PX = 43;

/** The pixels of pale blue glass in the figure at map size. */
async function glassPixels(name: string): Promise<number> {
  const data = await sharp(join(WORKERS, `${name}.png`)).resize(MAP_PX, MAP_PX).ensureAlpha().raw().toBuffer();
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4);
    if (a > 200 && r > 140 && g >= r && b >= r) count++;
  }
  return count;
}

describe('the civilians told apart (FR-1630)', () => {
  it('FR-1630 the prospector carries a magnifying glass that shows at map size', async () => {
    // Owner 2026-12-30: the first glass was "way too large" (30 pixels and more); 9 now, still more than anyone else shows
    expect(await glassPixels('prospector')).toBeGreaterThanOrEqual(8);
  });

  it.each(['engineer', 'miner', 'farmer', 'rancher', 'forester', 'driller', 'developer'])('FR-1630 the %s carries none', async (name) => {
    expect(await glassPixels(name)).toBeLessThan(5);
  });
});
