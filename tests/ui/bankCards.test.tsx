// @vitest-environment jsdom
// FR-1584, FR-1585 (roadmap R3): the bank's letters, and what the Deal Book and the debt alert say about it.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RewardModal } from '@/components/RewardModal';
import { isRewardFor, type RewardEvent } from '@/store/controls/rewardQueue';
import { useGameStore } from '@/store/rootStore';
import { continent } from '../engine/armyFixtures';

const N1 = 'nation-1';
const warning = (last: boolean): RewardEvent => ({ type: 'bank-warning', nationId: N1, last, debt: 1265, limit: 200 });
const auction = (sold: { commodity: 'furniture' | 'wool'; amount: number }[], proceeds: number): RewardEvent => ({ type: 'bank-auction', nationId: N1, debt: 904, proceeds, sold } as RewardEvent);

beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1 }));
afterEach(cleanup);

it('FR-1585 the first warning, the last one and the auction show one after another, each with the figures', () => {
  useGameStore.setState({ rewardQueue: [warning(false), warning(true), auction([{ commodity: 'furniture', amount: 5 }, { commodity: 'wool', amount: 2 }], 1300)] });
  render(<RewardModal />);
  const read = () => [screen.getByRole('dialog').textContent, screen.getByTestId('reward-text').textContent];
  const [first, firstText] = read();
  expect(first).toContain('A Warning from the Bank');
  expect(first).toContain('A message from the Interior Minister');
  expect(screen.queryByTestId('reward-minister')).toBeNull();
  expect(firstText).toBe('We owe the bank $1,265, more than our limit of $200. Unless we bring the debt within the limit within two seasons, the bank will seize our goods.');
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(read()[0]).toContain("The Bank's Last Warning");
  expect(read()[1]).toContain('by next season, the bank will sell our goods');
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(read()[0]).toContain('The Bank Sells Our Goods');
  expect(read()[1]).toBe('We did not pay our debt of $904, so the bank has seized goods from our warehouse. It sold them for $1,300: 5 Furniture, 2 Wool.');
});

it('FR-1585 an empty warehouse is said plainly, and another nation\'s letters are not ours', () => {
  useGameStore.setState({ rewardQueue: [auction([], 0)] });
  render(<RewardModal />);
  expect(screen.getByTestId('reward-text').textContent).toContain('found none in our warehouse');
  expect([isRewardFor(N1)(warning(true)), isRewardFor('nation-2')(warning(true))]).toEqual([true, false]);
});
