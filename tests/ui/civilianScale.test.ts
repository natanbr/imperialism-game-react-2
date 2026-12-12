// FR-1310 (roadmap L6, owner 2026-12-11: "when zoomed out the player icon is too small, I asked you before"): the civilian
// figure on an open tile grows as the map zooms out; on a town it keeps 32 px so the town's picture stays on top (FR-346).
// jsdom has no layout: the rules are read from the style sheets; e2e/look.spec.ts checks the town's picture in the browser.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const tileCss = readFileSync(join(ROOT, 'src/app/components/Tile/Tile.module.css'), 'utf8');
// Every block for the selector, joined (a selector may have more than one block)
const rule = (selector: string) =>
  [...tileCss.matchAll(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join('\n');

describe('FR-1310 civilians are larger when zoomed out', () => {
  it('FR-1310 the tile sets --civ-scale = clamp(1, 1.25 / zoom, 1.8) from the viewport\'s --map-zoom', () => {
    expect(rule('.tile')).toMatch(/--civ-scale: clamp\(1, calc\(1\.25 \/ var\(--map-zoom, 1\)\), 1\.8\);/);
  });

  it('FR-1310 the open-tile figure (36 px) scales by it; the town corner figure stays 32 px and the tray figure 20 px', () => {
    expect(rule('.tile .workersLarge .workerFigure')).toMatch(/width: calc\(36px \* var\(--civ-scale, 1\)\);/);
    expect(rule('.tile .workersCorner .workerFigure')).toMatch(/width: 32px;/);
    expect(rule('.tile .workersCorner .workerFigure')).not.toMatch(/civ-scale/);
    // the tray's figure keeps 20 px in its 24 px target (FR-325)
    expect(rule('.workerFigure')).toMatch(/width: 20px;/);
  });

  it('FR-1310 MapView passes the zoom to the viewport as --map-zoom', () => {
    expect(readFileSync(join(ROOT, 'src/app/components/MapView.tsx'), 'utf8')).toMatch(/"--map-zoom": zoom/);
  });
});
