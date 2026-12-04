// @vitest-environment jsdom
// FR-880 (owner 2026-12-04, roadmap Q-04; replaces FR-650's exact counts on every level but Demo): the Scouting report
// dialog shows an estimate, as the original does ("2 Regulars, 1 Artillery, 3 units of unknown type"): the types the
// estimate names with their counts (`scoutingEstimate`, tests/engine/scoutingEstimate.test.ts), in the Imp1 type order,
// then one last line "N units of unknown type" ("1 unit of unknown type" for one) when some regiments are not identified.
// The estimator line, the refusal, the empty report and OK are FR-650's, unchanged. The same save reads the same report;
// the Demo level reads the exact counts and never an unknown line.
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { regimentCountText, scoutingEstimate } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { N1, tileAt } from '../engine/fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent, NE1 } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const ARVELIA_FOREST = '10-3';
const TITLE = 'Report on the army forces of Arvelia in the province of Arvelia';

function show(game: GameState, tileId: string) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  return render(<TileInfoPanel selectedTile={tileAt(game, tileId)} />);
}
const open = () => {
  fireEvent.click(within(screen.getByTestId('tile-info')).getByRole('button', { name: 'Scouting report' }));
  return screen.getByRole('dialog', { name: TITLE });
};
const linesOf = (dialog: HTMLElement) => within(within(dialog).getByRole('list', { name: 'Army forces seen' })).getAllByRole('listitem').map(li => text(li));
const unknownLine = (n: number) => `${n} ${n === 1 ? 'unit' : 'units'} of unknown type`;

/** The lines the dialog must show for an estimate: named types in order, then the unknown line when there is one. */
function expectedLines(game: GameState): string[] {
  const e = scoutingEstimate(game, N1, ARVELIA_P)!;
  return [...e.named.map(f => regimentCountText(f.type, f.count)), ...(e.unknown > 0 ? [unknownLine(e.unknown)] : [])];
}

/** Arvelia holds these regiments and nothing else. */
const arveliaWith = (types: Parameters<typeof addRegiments>[3]): GameState => addRegiments(clearArmy(continent(), ARVELIA, ARVELIA_P), ARVELIA, ARVELIA_P, types);
const MIXED = ['minutemen', 'minutemen', 'regulars', 'regulars', 'artillery', 'hussars', 'militia', 'skirmishers', 'grenadiers', 'sappers'] as Parameters<typeof addRegiments>[3];

/** The first game seed (1 to 400) whose estimate of Arvelia has the property. */
function seedWhere(game: GameState, property: (unknown: number, namedCount: number) => boolean): number {
  for (let seed = 1; seed <= 400; seed++) {
    const e = scoutingEstimate({ ...game, seed }, N1, ARVELIA_P)!;
    if (property(e.unknown, e.named.length)) return seed;
  }
  throw new Error('no seed gives that estimate');
}

describe('FR-880 the Scouting report dialog shows the estimate', () => {
  it('FR-880 Normal: the dialog lists the estimate\'s named types in order and then the unknown line; the estimator line is unchanged', () => {
    const game = arveliaWith(MIXED);
    const seed = seedWhere(game, (unknown, named) => unknown > 0 && named > 0);
    const seen = { ...game, seed };
    expect(seen.difficulty).toBe('normal');
    show(seen, ARVELIA_FOREST);
    const dialog = open();
    const lines = linesOf(dialog);
    expect(lines).toEqual(expectedLines(seen));
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.at(-1)).toMatch(/^\d+ units? of unknown type$/);
    expect(lines.slice(0, -1).every(line => !line.includes('unknown'))).toBe(true);
    expect(text(dialog)).toContain('Estimated by our garrison in Testland North-East');
    expect(scoutingEstimate(seen, N1, ARVELIA_P)!.observer).toEqual({ kind: 'garrison', provinceId: NE1 });
  });

  it('FR-880 one unit reads "1 unit of unknown type", more read "N units of unknown type"', () => {
    const one = { ...arveliaWith(['minutemen', 'minutemen', 'minutemen', 'regulars']) };
    one.seed = seedWhere(one, unknown => unknown === 1);
    const first = show(one, ARVELIA_FOREST);
    expect(linesOf(open())).toContain('1 unit of unknown type');
    first.unmount();
    const many = { ...arveliaWith(['minutemen', 'minutemen', 'minutemen', 'regulars']) };
    many.seed = seedWhere(many, unknown => unknown >= 2);
    const n = scoutingEstimate(many, N1, ARVELIA_P)!.unknown;
    show(many, ARVELIA_FOREST);
    expect(linesOf(open())).toContain(unknownLine(n));
    expect(n).toBeGreaterThanOrEqual(2);
  });

  it('FR-880 a report with nothing named reads only the unknown line, never "No army forces seen." for a province that holds regiments', () => {
    const game = arveliaWith(['minutemen', 'minutemen', 'minutemen']);
    game.seed = seedWhere(game, (_unknown, named) => named === 0);
    show(game, ARVELIA_FOREST);
    const dialog = open();
    expect(linesOf(dialog)).toEqual(['3 units of unknown type']);
    expect(text(dialog)).not.toContain('No army forces seen.');
  });

  it('FR-880 the same save reads the same report: closing and reopening, and a fresh render of the same save, show the same lines', () => {
    const game = { ...arveliaWith(MIXED), seed: 7 };
    const first = show(game, ARVELIA_FOREST);
    const dialog = open();
    const lines = linesOf(dialog);
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(linesOf(open())).toEqual(lines);
    first.unmount();
    show(structuredClone(game), ARVELIA_FOREST);
    expect(linesOf(open())).toEqual(lines);
    expect(lines).toEqual(expectedLines(game));
  });

  it('FR-880 saves with other game seeds read other reports of the same force (the estimate is seeded)', () => {
    const game = arveliaWith(MIXED);
    const reads = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(seed => expectedLines({ ...game, seed }).join('|')));
    expect(reads.size).toBeGreaterThan(2);
  });

  it('FR-880 Demo reads the exact counts and never an unknown line, for every seed tried', () => {
    for (const seed of [1, 2, 3]) {
      const game = { ...arveliaWith(MIXED), seed, difficulty: 'demo' as const };
      const { unmount } = show(game, ARVELIA_FOREST);
      const dialog = open();
      // The true force in the Imp1 type order (Arvelia's 3 Minutemen were cleared first)
      const exact = ([['minutemen', 2], ['skirmishers', 1], ['regulars', 2], ['grenadiers', 1], ['hussars', 1], ['artillery', 1], ['sappers', 1], ['militia', 1]] as const)
        .map(([type, count]) => regimentCountText(type, count));
      expect(linesOf(dialog)).toEqual(exact);
      expect(text(dialog)).not.toContain('unknown');
      expect(scoutingEstimate(game, N1, ARVELIA_P)!.unknown).toBe(0);
      unmount();
    }
  });

  it('FR-880 Demo and Normal differ for the same save: Demo exact, Normal an estimate', () => {
    const game = arveliaWith(MIXED);
    const demo = { ...game, difficulty: 'demo' as const };
    const exact = show(demo, ARVELIA_FOREST);
    const exactLines = linesOf(open());
    exact.unmount();
    show(game, ARVELIA_FOREST);
    expect(linesOf(open())).not.toEqual(exactLines);
  });
});
