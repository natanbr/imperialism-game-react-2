// @vitest-environment jsdom
// FR-721, FR-722: the reward pop-up (rules 11 §9: a card over the Imperial Times with the minister, a picture, the text
// and OK). End Turn queues the player's own rewards; each card shows by itself after the Battle and Council screens.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RewardModal } from '@/components/RewardModal';
import { rewardCard } from '@/components/news/rewardCards';
import { isRewardFor, type RewardEvent } from '@/store/controls/rewardQueue';
import { isDialogOpen } from '@/store/controls/overlaySlice';
import { useGameStore } from '@/store/rootStore';
import { councilVote, type GameEvent } from '@/engine';
import { WorkerType } from '@/types/Workers';
import { continent } from '../engine/armyFixtures';

const N1 = 'nation-1';
const N2 = 'nation-2';
const nameOf = (id: string) => ({ 'minor-1': 'Arvelia', 'minor-2': 'Sundmark' })[id] ?? id;

const DEVELOPER: RewardEvent = { type: 'developer-arrived', nationId: N1, workerId: 'developer-nation-1-6', tileId: '3-3', minorId: 'minor-2' };
const SECOND: RewardEvent = { ...DEVELOPER, workerId: 'developer-nation-1-9', minorId: 'minor-1' };

beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1 }));
afterEach(cleanup);

describe('FR-721 the reward card', () => {
  it('a Developer: the Foreign Minister, the Developer figure and the minor whose relations earned it', () => {
    expect(rewardCard(DEVELOPER, nameOf)).toEqual({
      minister: 'Foreign Minister',
      title: 'A Developer for the Empire',
      text: 'Our good relations with Sundmark have earned us a Developer. He waits in the capital, ready to buy land in Minor Nations where we keep an embassy.',
      picture: { kind: 'civilian', civilian: WorkerType.Developer },
    });
  });
});

describe('FR-721 the pop-up shows each queued reward by itself, one after another', () => {
  it('shows the first card with its picture; OK shows the next, Escape closes it; the game state is unchanged', () => {
    useGameStore.setState({ rewardQueue: [DEVELOPER, SECOND] });
    const before = useGameStore.getState().game;
    render(<RewardModal />);

    expect(screen.getByRole('dialog', { name: /A Developer for the Empire/ })).toBeTruthy();
    expect(screen.getByText('A message from the Foreign Minister')).toBeTruthy();
    expect(screen.getByTestId('reward-picture').getAttribute('data-art')).toBe('workers/developer.png');
    // FR-932: the Foreign Minister's portrait beside his name, decorative
    expect([screen.getByTestId('reward-minister').getAttribute('data-art'), screen.getByTestId('reward-minister').getAttribute('alt')]).toEqual(['ui/foreign-minister.png', '']);
    expect(screen.getByTestId('reward-text').textContent).toContain('Sundmark');
    expect(isDialogOpen(useGameStore.getState())).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.getByTestId('reward-text').textContent).toContain('Arvelia');

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().rewardQueue).toEqual([]);
    expect(isDialogOpen(useGameStore.getState())).toBe(false);
    expect(useGameStore.getState().game).toBe(before);
  });

  it('waits while a Battle or the Council screen is showing', () => {
    const vote = councilVote(continent())!;
    useGameStore.setState({ rewardQueue: [DEVELOPER], councilShown: { type: 'council-met', turn: 10, year: 1817, ...vote } });
    const { rerender } = render(<RewardModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
    useGameStore.setState({ councilShown: null });
    rerender(<RewardModal />);
    expect(screen.getByRole('dialog', { name: /A Developer for the Empire/ })).toBeTruthy();
  });
});

describe('FR-722 only the player\'s own rewards make a card', () => {
  it('another nation\'s Developer is filtered out, and so is any other event', () => {
    const events: GameEvent[] = [DEVELOPER, { ...DEVELOPER, nationId: N2 }, { type: 'minor-colonised', nationId: N1, minorId: 'minor-1' }, SECOND];
    expect(events.filter(isRewardFor(N1))).toEqual([DEVELOPER, SECOND]);
  });

  it('End Turn queues the player\'s rewards of the resolved turn (none on a quiet first turn), and a new game clears the queue', () => {
    useGameStore.getState().advanceTurn();
    expect(useGameStore.getState().rewardQueue).toEqual([]);
    useGameStore.setState({ rewardQueue: [DEVELOPER] });
    useGameStore.getState().startNewGame({ world: 'continent', seed: 1 });
    expect(useGameStore.getState().rewardQueue).toEqual([]);
  });
});
