// FR-1310, FR-1325 (owner, repeatedly: the workers are too small against the map): the civilian figure has one size on every
// tile and grows as the map zooms out.
// jsdom has no layout: the rules are read from the style sheets; e2e/civilian-size.spec.ts measures the drawn figure.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const tileCss = readFileSync(join(ROOT, 'src/app/components/Tile/Tile.module.css'), 'utf8');
// Every block for the selector, joined (a selector may have more than one block)
const rule = (selector: string) =>
  [...tileCss.matchAll(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join('\n');

describe('FR-1310 FR-1325 the size of the civilians on the map', () => {
  it('FR-1325 the figure is 34 px, growing below 100% zoom up to 1.4 times, on every tile alike', () => {
    expect(rule('.tile')).toMatch(/--civ-size: calc\(34px \* clamp\(1, calc\(1 \/ var\(--map-zoom, 1\)\), 1\.4\)\);/);
    const figure = rule('.tile .workers .workerFigure');
    expect(figure).toMatch(/width: var\(--civ-size\);/);
    expect(figure).toMatch(/height: var\(--civ-size\);/);
    // Without it Tailwind's preflight caps the picture at its 24 px button and no size above shows
    expect(figure).toMatch(/max-width: none;/);
    // No tile kind has a size of its own (the town's 32 px is gone); the tray's figure keeps 20 px in its 24 px target (FR-325)
    expect(rule('.tile .workersCorner .workerFigure')).not.toMatch(/width|height/);
    expect(rule('.workerFigure')).toMatch(/width: 20px;/);
  });

  it('FR-1310 MapView passes the zoom to the viewport as --map-zoom', () => {
    expect(readFileSync(join(ROOT, 'src/app/components/MapView.tsx'), 'utf8')).toMatch(/"--map-zoom": zoom/);
  });
});
