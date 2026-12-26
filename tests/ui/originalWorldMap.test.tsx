// @vitest-environment jsdom
// FR-1152 (J3), FR-1416 (P3): the Diplomacy world map names every country, and no two names touch: crowded ones move apart
// first and are lettered smaller only when that is not enough. The Military map (and the tactical map, the same drawing) too.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { MilitaryMap } from '@/components/diplomacy/MilitaryMap';
import { militaryMapView } from '@/components/diplomacy/militaryMapView';
import { nameWidth, placeNames } from '@/components/map/mapNames';
import { newGame, type NewGameOptions } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

interface Shown { name: string; x: number; y: number; size: number }
const shownText = (text: Element, full: number): Shown => ({
  name: text.textContent!, x: Number(text.getAttribute('x')), y: Number(text.getAttribute('y')),
  size: Number((text as SVGTextElement).style.fontSize.replace('px', '') || full),
});

/** Each country's name on the Diplomacy map: its text, its place and its font size (34 when the CSS's own). */
function names(game: GameState): Shown[] {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1', isDiplomacyOpen: true });
  const view = render(<DiplomacyModal />);
  const map = within(screen.getByRole('dialog', { name: 'Diplomacy — Testland' })).getByRole('group', { name: /map$/ });
  const result = [...map.querySelectorAll('[data-annotation-for] > text')].map((t) => shownText(t, 34));
  view.unmount();
  return result;
}
function militaryNames(game: GameState): Shown[] {
  const view = render(<MilitaryMap view={militaryMapView(game, 'nation-1')} select={() => {}} />);
  const result = [...view.container.querySelectorAll('text[class*="militaryName"]')].map((t) => shownText(t, 30));
  view.unmount();
  return result;
}

/** The pairs of names whose boxes touch. */
const touching = (shown: Shown[]): string[] =>
  shown.flatMap((a, i) => shown.slice(i + 1).filter((b) =>
    Math.abs(a.x - b.x) < (nameWidth(a.name, a.size) + nameWidth(b.name, b.size)) / 2 && Math.abs(a.y - b.y) < ((a.size + b.size) * 0.95) / 2 - 0.1,
  ).map((b) => `${a.name} / ${b.name}`));

const random = (seed: number, o: Partial<NewGameOptions>): GameState => newGame({ seed, world: 'random', ...o });
const original = { randomMapSize: 'original', greatPowers: 7, minorNations: 16 } as const;

describe('FR-1416 the country names on the political maps', () => {
  it("the original's world, seeds 1 to 8: all 23 named, none touching, none lettered under 17 of 34 units, half or more at the full size", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const game = random(seed, original);
      const shown = names(game);
      expect(shown.map((n) => n.name).sort()).toEqual([...game.nations, ...game.minorNations].map((c) => c.name).sort());
      expect(touching(shown), `seed ${seed}`).toEqual([]);
      expect(Math.min(...shown.map((n) => n.size)), `seed ${seed}`).toBeGreaterThanOrEqual(17);
      expect(shown.filter((n) => n.size === 34).length, `seed ${seed}`).toBeGreaterThanOrEqual(12);
      expect(touching(militaryNames(game)), `military map, seed ${seed}`).toEqual([]);
    }
  });

  it('the Standard and Large maps and older land: none touching', () => {
    for (const seed of [1, 2, 3]) {
      expect(touching(names(random(seed, { greatPowers: 4 }))), `standard ${seed}`).toEqual([]);
      expect(touching(names(random(seed, { randomMapSize: 'large', greatPowers: 7, minorNations: 16 }))), `large ${seed}`).toEqual([]);
      expect(touching(names(random(seed, { ...original, landEdition: 5 }))), `edition 5, ${seed}`).toEqual([]);
    }
  });

  it('the continent and Two islands do not crowd: every name keeps 34 units', () => {
    for (const world of ['continent', 'two-islands'] as const) expect(names(newGame({ seed: 1, world })).every((n) => n.size === 34)).toBe(true);
  });

  it('a name with room stays on its place; two on one spot part up and down; the edge keeps a name whole', () => {
    const at = placeNames([{ id: 'far', name: 'Far', x: 500, y: 300 }, { id: 'a', name: 'Ystrel', x: 200, y: 300 }, { id: 'b', name: 'Aldmere', x: 200, y: 300 },
      { id: 'edge', name: 'Tarrenmark', x: 5, y: 500 }], 34, { width: 1000, height: 640 }, 24);
    expect(at.get('far')).toEqual({ x: 500, y: 300, size: 34 });
    const [a, b] = [at.get('a')!, at.get('b')!];
    expect([a.size, b.size]).toEqual([34, 34]);
    expect(Math.abs(a.y - b.y)).toBeGreaterThan(32);
    expect(at.get('edge')!.x - nameWidth('Tarrenmark', 34) / 2).toBeCloseTo(24, 5);
  });
});
