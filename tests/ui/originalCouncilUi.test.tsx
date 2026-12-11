// @vitest-environment jsdom
// J5 review (FR-1158, FR-1159): the screens that read the Council calendar and standing, under the `originalCouncil`
// marker: How to play, the Stats dialog (Council line, next-council line) and the dashboard's Standing. A marked game
// meets on turn 41, then every 40 turns (the schedule is the engine's, councilProjection.test.ts); an unmarked one on
// turn 10, every 10.
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TopBar } from '@/components/HUD/TopBar';
import { HowToPlay } from '@/components/HowToPlay';
import { dashboardCards } from '@/components/HUD/dashboardView';
import { councilProjection, newGame } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const marked = (turnLimit: number): GameState => newGame({ seed: 1, world: 'continent', originalCouncil: true, turnLimit });
const show = (game: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });

describe('FR-1159 the screens follow the marker\'s calendar', () => {
  it('FR-1159 How to play lists the marked game\'s meetings: turns 41 and 81 in an 81-turn game, turn 41 alone in an 80-turn one', () => {
    show(marked(81));
    const { unmount } = render(<HowToPlay onClose={() => {}} />);
    expect(text(screen.getByTestId('howto-goal'))).toMatch(/^The Council of Governors meets on turns 41 and 81\. 7 of 12 votes wins at any meeting\. At the last meeting \(turn 81\)/);
    unmount();
    show(marked(80));
    render(<HowToPlay onClose={() => {}} />);
    expect(text(screen.getByTestId('howto-goal'))).toMatch(/^The Council of Governors meets on turn 41\. /);
  });

  it('FR-1159 Stats says "Every 40 turns" and the next Council is turn 41 (Spring 1825); an unmarked game says every 10 and turn 10', () => {
    show(marked(81));
    const { unmount } = render(<TopBar />);
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }));
    let dialog = screen.getByRole('dialog', { name: 'Stats' });
    expect(text(within(dialog).getByLabelText('Starting settings'))).toMatch(/Council\s*Every 40 turns/);
    expect(text(within(dialog).getByTestId('next-council'))).toContain('Council: turn 41 (Spring 1825)');
    unmount();
    show(newGame({ seed: 1, world: 'continent' }));
    render(<TopBar />);
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }));
    dialog = screen.getByRole('dialog', { name: 'Stats' });
    expect(text(within(dialog).getByLabelText('Starting settings'))).toMatch(/Council\s*Every 10 turns/);
    expect(text(within(dialog).getByTestId('next-council'))).toContain('Council: turn 10 (Summer 1817)');
  });

  it('FR-1158 the dashboard\'s Standing is the Council Projection with the marker, FR-291\'s weights without it', () => {
    const standing = (game: GameState) => dashboardCards(game, N1)[0].sections.council.find(l => l.term === 'Standing')!.value;
    const s = marked(81);
    expect(standing(s)).toBe(String(Math.round(councilProjection(s, N1) * 10) / 10));
    expect(standing({ ...s, originalCouncil: undefined })).not.toBe(standing(s));
  });
});
