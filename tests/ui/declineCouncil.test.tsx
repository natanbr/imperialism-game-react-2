// @vitest-environment jsdom
// FR-761: the game-over screen offers to decline an early Council election; FR-762: the declined game saves and replays.
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { GameOverModal } from '@/components/GameOverModal';
import { useGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { resolveTurn } from '@/engine';
import { transferProvince } from '@/engine/world/provinces';
import type { GameState } from '@/types/GameState';
import { N1, N2, setPair } from '../engine/fixtures';
import { ARVELIA, ARVELIA_P, continent, NE2, SUNDMARK } from '../engine/armyFixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

/** Testland 9 of 12 votes (council test FR-294's example), resolved through the meeting of `turn`. */
function electedAt(turn: number, winner = N1): GameState {
  const s = transferProvince(transferProvince(continent('world'), NE2, winner), ARVELIA_P, winner);
  const colony = { ...s, minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: winner } : m)) };
  const won = [SUNDMARK, 'minor-3', 'minor-4'].reduce((acc, id) => setPair(acc, id, winner, { points: 60 }), colony);
  return resolveTurn({ ...won, turn, year: 1817 }, {}, won.seed).state;
}

function show(state: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, orderLog: [], ordersThisTurn: [],
    replayBoundary: { turn: state.turn, appliedOrders: 0, checkpoint: state } });
}

describe('FR-761 the game-over screen offers to decline an early election', () => {
  it('FR-761 our win at turn 10 says we may play on to turn 40, the next meeting on turn 20, with a Decline and play on button', () => {
    show(electedAt(10));
    render(<GameOverModal />);
    expect(text(screen.getByTestId('game-over-decline'))).toBe('You may decline the election and play on to turn 40; the Council meets again on turn 20.');
    expect(text(screen.getByTestId('decline-council'))).toBe('Decline and play on');
  });

  it('FR-761 pressing it closes the screen and the game goes on at turn 11; the order is this turn\'s first', () => {
    show(electedAt(10));
    render(<GameOverModal />);
    fireEvent.click(screen.getByTestId('decline-council'));
    const { game, ordersThisTurn } = useGameStore.getState();
    expect(game.gameOver).toBeUndefined();
    expect(game.turn).toBe(11);
    expect(ordersThisTurn).toEqual([{ kind: 'declineCouncil', nationId: N1 }]);
    expect(screen.queryByText('Game over')).toBeNull();
  });

  it('FR-761 no offer when the computer won, or at the last meeting', () => {
    show(electedAt(10, N2));
    const { unmount } = render(<GameOverModal />);
    expect(screen.queryByTestId('decline-council')).toBeNull();
    expect(screen.queryByTestId('game-over-decline')).toBeNull();
    unmount();

    show(electedAt(40));
    render(<GameOverModal />);
    expect(useGameStore.getState().game.gameOver?.winnerId).toBe(N1);
    expect(screen.queryByTestId('decline-council')).toBeNull();
  });

  it('FR-761 one declined election is named by its turn', () => {
    show({ ...electedAt(40), councilDeclined: [{ turn: 30, nationId: N1 }] });
    render(<GameOverModal />);
    expect(text(screen.getByTestId('game-over-declined'))).toBe("You declined the Council's election on turn 30 to play on.");
  });

  it('FR-761 a later game-over screen names the elections we declined', () => {
    const declined = { ...electedAt(40), councilDeclined: [{ turn: 10, nationId: N1 }, { turn: 20, nationId: N1 }] };
    show(declined);
    render(<GameOverModal />);
    expect(text(screen.getByTestId('game-over-declined'))).toBe("You declined the Council's election on turns 10 and 20 to play on.");
  });
});

describe('FR-762 a declined game replays', () => {
  it('FR-762 the session after the decline and one more turn replays to the same state', () => {
    show(electedAt(10));
    const store = useGameStore.getState();
    expect(store.submitOrder({ kind: 'declineCouncil', nationId: N1 })).toEqual({ ok: true });
    expect(replaySession(useGameStore.getState())).toEqual(useGameStore.getState().game);

    useGameStore.getState().advanceTurn();
    const after = useGameStore.getState();
    expect(after.game.turn).toBe(12);
    expect(after.game.gameOver).toBeUndefined();
    expect(after.orderLog.find(e => e.nationId === N1)?.orders).toEqual([{ kind: 'declineCouncil', nationId: N1 }]);
    expect(replaySession(after)).toEqual(after.game);
  });
});
