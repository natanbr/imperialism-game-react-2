// @vitest-environment jsdom
// FR-874 (owner 2026-12-05: "I would prefer to use artwork for rivers"): rivers drawn in the pack's river style, an ink
// edge and sand banks round the water with white current strokes, rising at the pack's spring picture.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { MARKS_ATLAS, RIVER_SPRING_ART, artFileOf, sheetFrameOf } from '@/components/art/inkArt';
import { riverDrawing } from '@/components/map/riverCourse';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { TerrainType, type Tile } from '@/types/Tile';

describe('FR-874 rivers in the pack style', () => {
  it('FR-874 each river draws its edge, sand, water and currents, and a spring picture where a channel rises', () => {
    const game = newGame({ seed: 1, world: 'continent', landEdition: 4 });
    const drawings = riverDrawing(game.map);
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' });
    const { container, unmount } = render(<MapView />);
    const rivers = [...container.querySelectorAll('[data-testid="river"]')];
    expect(rivers).toHaveLength(drawings.length);
    expect(rivers.length).toBeGreaterThanOrEqual(5);
    for (const r of rivers) {
      expect(r.querySelector('[data-testid="river-currents"]')?.getAttribute('d')).toMatch(/^M/);
      expect(r.querySelectorAll('path').length).toBeGreaterThanOrEqual(5);
    }
    const springs = [...container.querySelectorAll('[data-testid="river-spring"]')];
    expect(springs).toHaveLength(drawings.reduce((n, d) => n + d.springs.length, 0));
    expect(springs.length).toBeGreaterThanOrEqual(4);
    expect(artFileOf(springs[0].getAttribute('data-art')!)).toBe('terrain/river-source.png');
    expect(springs[0].getAttribute('data-art')).toBe(RIVER_SPRING_ART);
    // FR-339: drawn from the map-marks sheet, its own frame, not a pack file of its own
    const at = sheetFrameOf(RIVER_SPRING_ART)!;
    expect(at.sheet).toBe(MARKS_ATLAS);
    expect(springs[0].querySelector('image')!.getAttribute('href')).toBe(MARKS_ATLAS);
    expect(springs[0].querySelector('svg')!.getAttribute('viewBox')).toBe(`${at.index * 48} 0 48 33`);
    unmount();
  });

  it('FR-874 a channel that rises in open land has one spring; a channel stopped by a mountain has none; the colours are tokens', () => {
    const game = newGame({ seed: 1, world: 'continent', landEdition: 4 });
    // Arvelia's river (12-4, 12-5) rises below the mountain 12-3, which is not a river tile: it is not stopped and has a spring
    const arvelia = riverDrawing(game.map).find(d => d.tileIds.includes('12-4'))!;
    expect(arvelia.stoppedAt).toEqual([]);
    expect(arvelia.springs).toHaveLength(1);
    for (const d of riverDrawing(game.map).filter(r => r.stoppedAt.length === 0)) expect(d.springs).toHaveLength(1);
    // A river tile that is a mountain stops its channel there: no spring picture at the foot
    const tiles = Array.from({ length: 5 }, (_, y) => Array.from({ length: 8 }, (_, x) => ({
      id: `${x}-${y}`, x, y,
      terrain: x === 6 ? TerrainType.Water : x === 3 ? TerrainType.Mountains : TerrainType.OpenRange,
      hasRiver: y === 2 && x >= 1 && x <= 5,
    }))) as unknown as Tile[][];
    const [stopped] = riverDrawing({ ...game.map, tiles, config: { ...game.map.config, cols: 8, rows: 5 } });
    expect(stopped.stoppedAt).toEqual(['3-2']);
    expect(stopped.springs).toEqual([]);
    const css = readFileSync(join(process.cwd(), 'src/app/components/map/RiverLayer.module.css'), 'utf8');
    expect(css).toMatch(/\.edge \{[^}]*stroke: var\(--color-river-ink\);/);
    expect(css).toMatch(/\.sand \{[^}]*stroke: var\(--color-river-sand\);/);
    expect(css).toMatch(/\.current \{[^}]*stroke: var\(--color-river-current\);/);
  });
});
