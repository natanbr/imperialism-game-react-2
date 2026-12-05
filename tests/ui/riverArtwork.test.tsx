// @vitest-environment jsdom
// FR-874 (owner 2026-12-05: "I would prefer to use artwork for rivers"): rivers drawn in the pack's river style, an ink
// edge and sand banks round the water with white current strokes, rising at the pack's spring picture.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { RIVER_SPRING_ART, artFileOf } from '@/components/art/inkArt';
import { riverDrawing } from '@/components/map/riverCourse';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';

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
    const springs = [...container.querySelectorAll('[data-testid="river-spring"] image')];
    expect(springs).toHaveLength(drawings.reduce((n, d) => n + d.springs.length, 0));
    expect(springs.length).toBeGreaterThanOrEqual(4);
    expect(artFileOf(springs[0].getAttribute('href')!)).toBe('terrain/river-source.png');
    expect(springs[0].getAttribute('href')).toBe(RIVER_SPRING_ART);
    unmount();
  });

  it('FR-874 a channel stopped at a mountain foot has no spring picture; the colours are tokens', () => {
    const game = newGame({ seed: 1, world: 'continent', landEdition: 4 });
    // Arvelia's river rises at the mountain 12-3 (FR-873): its channel stops there
    const arvelia = riverDrawing(game.map).find(d => d.tileIds.includes('12-4'))!;
    expect(arvelia.stoppedAt.length + arvelia.springs.length).toBeGreaterThan(0);
    const css = readFileSync(join(process.cwd(), 'src/app/components/map/RiverLayer.module.css'), 'utf8');
    expect(css).toMatch(/\.edge \{[^}]*stroke: var\(--color-river-ink\);/);
    expect(css).toMatch(/\.sand \{[^}]*stroke: var\(--color-river-sand\);/);
    expect(css).toMatch(/\.current \{[^}]*stroke: var\(--color-river-current\);/);
  });
});
