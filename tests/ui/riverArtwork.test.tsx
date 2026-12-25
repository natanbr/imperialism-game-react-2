// @vitest-environment jsdom
// FR-1330 to FR-1332 (owner 2026-12-25: "river design still doesn't feel organic and looks non natural (I would very much
// like it to be more similar to the original game)"): a thin channel of the sea's water between ragged earth banks, that
// wanders without a rhythm and opens into the sea. Replaces FR-874's pack style (pale banks, white strokes, a pond).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { RIVER_PEN, riverDrawing } from '@/components/map/riverCourse';
import { TILE_PX } from '@/styles/theme';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { TerrainType, type Tile } from '@/types/Tile';

type P = { x: number; y: number };
const pointsOf = (d: string): P[] => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
const gap = (p: P, line: readonly P[]) => Math.min(...line.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
const game = newGame({ seed: 1, world: 'continent', landEdition: 4 });
const drawings = riverDrawing(game.map);
/** Open range with the given river tiles, the sea and mountains. */
const land = (river: string[], water: string[], mountains: string[] = []) => ({
  ...game.map,
  config: { ...game.map.config, cols: 8, rows: 6 },
  tiles: Array.from({ length: 6 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
    const id = `${x}-${y}`;
    return { id, x, y, hasRiver: river.includes(id), terrain: water.includes(id) ? TerrainType.Water : mountains.includes(id) ? TerrainType.Mountains : TerrainType.OpenRange };
  })) as unknown as Tile[][],
});

describe('FR-1330 a river as the original draws it', () => {
  it('FR-1330 about a twelfth to an eighth of a tile wide, under a fifth with its banks', () => {
    expect(RIVER_PEN.shoreWidth / TILE_PX).toBeGreaterThan(0.07);
    expect(RIVER_PEN.shoreWidth / TILE_PX).toBeLessThan(0.125);
    // The widest place short of the mouth: the swollen water and the most earth on both banks
    expect((RIVER_PEN.shoreWidth * (1 + RIVER_PEN.uneven)) / TILE_PX).toBeLessThan(0.15);
    for (const d of drawings) {
      const shore = d.lines[0][d.lines[0].length - 1];
      const inland = pointsOf(d.earth).filter((p) => Math.hypot(p.x - shore.x, p.y - shore.y) > TILE_PX * 0.6);
      expect(Math.max(...inland.map((p) => gap(p, d.lines.flat()))), d.id).toBeLessThan(TILE_PX * 0.16);
    }
  });

  it('FR-1330 the bends have no fixed wave: the distances between its turns differ widely', () => {
    const river = ['1-2', '2-2', '3-2', '4-2', '5-2', '6-2'];
    const [line] = riverDrawing(land(river, ['7-2']))[0].lines;
    const rises = line.slice(1).map((p, i) => Math.sign(p.y - line[i].y)).map((v, i) => ({ v, x: line[i].x })).filter((r) => r.v !== 0);
    const turns = rises.filter((r, i) => i > 0 && r.v !== rises[i - 1].v).map((r) => r.x);
    const steps = turns.slice(1).map((x, i) => x - turns[i]);
    expect(turns.length).toBeGreaterThanOrEqual(6);
    expect(Math.max(...steps)).toBeGreaterThan(Math.min(...steps) * 2);
  });

  it('FR-1330 rises as a thin thread, with no pond and no strokes along its middle', () => {
    for (const d of drawings.filter((r) => r.stoppedAt.length === 0)) {
      const spring = d.lines[0][0];
      const head = pointsOf(d.body).filter((p) => Math.hypot(p.x - spring.x, p.y - spring.y) < 1.2);
      expect(head.length).toBeGreaterThan(0);
      for (const p of head) expect(gap(p, d.lines[0])).toBeLessThan(0.5);
    }
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' });
    const { container, unmount } = render(<MapView />);
    const rivers = [...container.querySelectorAll('[data-testid="river"]')];
    expect(rivers).toHaveLength(drawings.length);
    expect(rivers.length).toBeGreaterThanOrEqual(5);
    for (const r of rivers) expect([...r.children].map((c) => c.getAttribute('data-testid'))).toEqual(['river-earth', 'river-body', 'river-shadow']);
    expect(container.querySelector('[data-testid="river-spring"], [data-testid="river-currents"]')).toBeNull();
    unmount();
  });

  it('FR-1330 a spring does not hook back to reach a mountain beside or below it; one upstream feeds it', () => {
    const river = ['3-2', '4-2', '5-2'];
    const plain = riverDrawing(land(river, ['6-2']))[0].lines[0][0];
    // 3-1 is up and to the right of the spring, over the course it takes: the head stays where it was
    expect(riverDrawing(land(river, ['6-2'], ['3-1']))[0].lines[0][0]).toEqual(plain);
    expect(riverDrawing(land(river, ['6-2'], ['2-2']))[0].lines[0][0].x).toBeLessThan(plain.x);
  });
});

describe('FR-1331 the banks', () => {
  it('FR-1331 ragged earth: its width beyond the water differs from place to place, and it lies under the water', () => {
    for (const d of drawings.filter((r) => r.tileIds.length > 2)) {
      const line = d.lines[0];
      const mid = pointsOf(d.earth).filter((p) => gap(p, line.slice(30, -30)) < 8 && gap(p, [line[0], line[line.length - 1]]) > 40);
      const water = pointsOf(d.body);
      const widths = mid.map((p) => gap(p, water));
      expect(Math.max(...widths) - Math.min(...widths), d.id).toBeGreaterThan(1);
    }
  });

  it('FR-1331 the colours are tokens: earth, water and the shadow of the upper-left bank', () => {
    const css = readFileSync(join(process.cwd(), 'src/app/components/map/RiverLayer.module.css'), 'utf8');
    expect(css).toMatch(/\.earth \{[^}]*fill: var\(--color-river-earth\);/);
    expect(css).toMatch(/\.water \{[^}]*fill: var\(--color-river\);/);
    expect(css).toMatch(/\.shadow \{[^}]*fill: var\(--color-river-shadow\);/);
  });
});

describe('FR-1332 the mouth', () => {
  it('FR-1332 lies over the coast border lines and under the rail, one for each river that meets the water', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' });
    const { container, unmount } = render(<MapView />);
    const mouths = container.querySelector('[data-testid="river-mouths"]')!;
    expect(mouths.querySelectorAll('[data-testid="river-mouth"]')).toHaveLength(drawings.filter((d) => d.mouth).length);
    for (const border of container.querySelectorAll('[data-testid="territory-border"], [data-testid="minor-border"], [data-testid="border-halo"]')) {
      expect(border.compareDocumentPosition(mouths) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    unmount();
  });
});
