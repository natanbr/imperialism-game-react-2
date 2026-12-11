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

describe('FR-1152 which names shrink (measured, seeds 1 to 3)', () => {
  const random = (seed: number, o: object = {}) => newGame({ seed, world: 'random', landEdition: 5, ...o } as never) as GameState;
  const shrunk = (g: GameState) => { const sh = names(g); return { of: sh.length, smaller: sh.filter((n) => n.size < 34).length, least: Math.min(...sh.map((n) => n.size)) }; };

  it('FR-1152 the original\'s world: 22, 21 and 22 of 23 names smaller, 18.88 units the least', () => {
    const rows = [1, 2, 3].map((seed) => shrunk(random(seed, { randomMapSize: 'original' })));
    expect(rows.map((r) => [r.of, r.smaller])).toEqual([[23, 22], [23, 21], [23, 22]]);
    for (const r of rows) expect(r.least).toBeCloseTo(18.88, 2);
  });

  it('FR-1152 Two islands, and the Random maps with 2 Great Powers and Large with 4 and 4, keep every name at 34', () => {
    expect(shrunk(newGame({ seed: 1, world: 'two-islands', landEdition: 5 }))).toEqual({ of: 2, smaller: 0, least: 34 });
    for (const seed of [1, 2, 3]) {
      expect(shrunk(random(seed, { randomMapSize: 'large', greatPowers: 4, minorNations: 4 })), `large 4/4 seed ${seed}`).toEqual({ of: 8, smaller: 0, least: 34 });
      expect(shrunk(random(seed)), `standard 2 seed ${seed}`).toEqual({ of: 6, smaller: 0, least: 34 });
    }
  });

  it('FR-1152 where names already ran together they shrink too: Standard with 4 powers 4 of 8 (27.7 the least, seed 2); Large with 7 and 16: 17, 15 and 17 of 23 (24.52 the least)', () => {
    const standard4 = [1, 2, 3].map((seed) => shrunk(random(seed, { greatPowers: 4 })));
    expect(standard4.map((r) => r.smaller)).toEqual([4, 4, 4]);
    expect(Math.min(...standard4.map((r) => r.least))).toBeCloseTo(27.7, 1);
    const large = [1, 2, 3].map((seed) => shrunk(random(seed, { randomMapSize: 'large', greatPowers: 7, minorNations: 16 })));
    expect(large.map((r) => r.smaller)).toEqual([17, 15, 17]);
    expect(Math.min(...large.map((r) => r.least))).toBeCloseTo(24.52, 2);
  });
});
