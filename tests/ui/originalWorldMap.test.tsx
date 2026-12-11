// @vitest-environment jsdom
// FR-1152 (J3): the Diplomacy world map holds the original's world's 23 countries: every country is drawn and named, and
// a name that would run into the next name on its line is lettered smaller, so the minors' names on their islands stay
// apart. The continent's names do not crowd, so they keep the 34-unit lettering untouched.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { nameSizes, nameWidth } from '@/components/diplomacy/DiplomacyWorldMap';
import { newGame } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

/** Each country's name on the map: its text, its place and its font size (34 when the CSS's own). */
function names(game: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1', isDiplomacyOpen: true });
  const view = render(<DiplomacyModal />);
  const map = within(screen.getByRole('dialog', { name: 'Diplomacy — Testland' })).getByRole('group', { name: /map$/ });
  const result = [...map.querySelectorAll<SVGGElement>('[data-annotation-for]')].map((g) => {
    const text = g.querySelector('text')!;
    return { id: g.getAttribute('data-annotation-for')!, name: text.textContent!, x: Number(text.getAttribute('x')), y: Number(text.getAttribute('y')),
      size: Number(text.style.fontSize.replace('px', '') || 34) };
  });
  view.unmount();
  return result;
}

describe('FR-1152 the Diplomacy world map on the original\'s world', () => {
  it('FR-1152 names all 23 countries, and no two names on one line run together (bold Georgia about 0.56 em a letter)', () => {
    const game = newGame({ seed: 1, world: 'random', randomMapSize: 'original', landEdition: 5 });
    const shown = names(game);
    expect(shown.map((n) => n.id).sort()).toEqual([...game.nations, ...game.minorNations].map((c) => c.id).sort());
    for (const a of shown) {
      expect(a.size, a.name).toBeLessThanOrEqual(34);
      for (const b of shown) {
        if (a === b || Math.abs(a.y - b.y) >= 34) continue;
        expect(nameWidth(a.name, a.size) / 2 + nameWidth(b.name, b.size) / 2, `${a.name} and ${b.name}`).toBeLessThanOrEqual(Math.abs(a.x - b.x) + 0.01);
      }
    }
    // the islands' minors are lettered smaller than the 34 units of the stock worlds
    expect(shown.filter((n) => n.size < 34).length).toBeGreaterThan(0);
  });

  it('FR-1152 each of two crowded names keeps to its half of the distance, less a gap of 8; 12 at the least', () => {
    // a and b on one line, 100 apart; c a line below (34 or more); d and e on top of each other
    const sizes = nameSizes([{ id: 'a', name: 'Sundmark', x: 0, y: 0 }, { id: 'b', name: 'Pellis', x: 100, y: 10 }, { id: 'c', name: 'Far', x: 50, y: 50 },
      { id: 'd', name: 'Tarrenmark', x: 300, y: 300 }, { id: 'e', name: 'Ystrel', x: 302, y: 300 }, { id: 'f', name: 'Lorran', x: 600, y: 0 }]);
    expect(sizes.get('a')).toBeCloseTo((34 * 92) / 152, 5);
    expect(sizes.get('b')).toBeCloseTo((34 * 92) / 114, 5);
    expect([sizes.get('c'), sizes.get('f')]).toEqual([34, 34]);
    expect([sizes.get('d'), sizes.get('e')]).toEqual([12, 12]);
  });

  it('FR-1152 the continent\'s names all fit their land and keep the stock lettering', () => {
    expect(names(newGame({ seed: 1, world: 'continent', landEdition: 5 })).every((n) => n.size === 34)).toBe(true);
  });
});
