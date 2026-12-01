// @vitest-environment jsdom
// FR-724: the game-over screen opens with the player's original-style score sheet (rules 01 §5): "Victory for <Nation>!"
// when it won, "Points for:" the nine categories in two columns, then Subtotal, Difficulty and Total. The final
// standings under it are unchanged (FR-067 still ranks).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { GameOverModal } from '@/components/GameOverModal';
import { useGameStore } from '@/store/rootStore';
import { scoreSheet, scoreTable } from '@/engine';
import type { GameState } from '@/types/GameState';
import { continent } from '../engine/armyFixtures';

const N1 = 'nation-1';
const N2 = 'nation-2';

function over(patch: Partial<NonNullable<GameState['gameOver']>>, difficulty: GameState['difficulty'] = 'normal'): GameState {
  const s = { ...continent(), difficulty };
  return { ...s, gameOver: { turn: 40, year: 1824, scores: scoreTable(s), ...patch } };
}

function show(game: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  render(<GameOverModal />);
  return screen.getByTestId('score-sheet');
}

afterEach(cleanup);

describe('FR-724 the score sheet on the game-over screen', () => {
  it('our Council win: Victory for Testland!, the nine categories with their points, Subtotal, Difficulty and Total', () => {
    const game = over({ turn: 20, year: 1819, reason: 'council', winnerId: N1 });
    const sheet = show(game);
    const expected = scoreSheet(game, N1);

    expect(within(sheet).getByRole('heading').textContent).toContain('Victory for Testland!');
    expect(within(sheet).getByText('Points for:')).toBeTruthy();
    expect(within(sheet).getByTestId('sheet-labour').textContent).toBe('Labor120');
    expect(within(sheet).getByTestId('sheet-year').textContent).toBe('Year250');
    expect(within(sheet).getByTestId('sheet-merchantMarine').textContent).toBe('Merchant Marine40');
    expect(within(sheet).getByTestId('sheet-subtotal').textContent).toBe(`Subtotal${expected.subtotal.toLocaleString('en-US')}`);
    expect(within(sheet).getByTestId('sheet-difficulty').textContent).toBe('Difficulty (Normal)×1');
    expect(within(sheet).getByTestId('sheet-total').textContent).toBe(`Total${expected.total.toLocaleString('en-US')}`);
    // The standings table is still there
    expect(screen.getByRole('table', { name: 'Final scores' })).toBeTruthy();
  });

  it('another nation\'s win: our points, no victory; the difficulty names its level and multiplier', () => {
    const sheet = show(over({ reason: 'conquest', winnerId: N2 }, 'hard'));
    expect(within(sheet).getByRole('heading').textContent).toContain("Testland's points");
    expect(within(sheet).getByTestId('sheet-difficulty').textContent).toBe('Difficulty (Hard)×1.5');
  });

  it('a turn-limit end: victory for the best score', () => {
    const game = over({});
    const best = game.gameOver!.scores[0].nationId;
    const sheet = show(game);
    expect(within(sheet).getByRole('heading').textContent).toContain(best === N1 ? 'Victory for Testland!' : "Testland's points");
  });
});
