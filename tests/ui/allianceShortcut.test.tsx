// @vitest-environment jsdom
// FR-1095 (owner's card Q-23 "Both", 2026-12-10), as FR-1762 and FR-1763 have it: an alliance one click from a Great Power
// chosen on the map: its page offers it on Information as the next step, and on Treaties.
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { mapCountry, page, queryTile, refusal, showScreen, tile } from './diplomacyPick';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });
let submitted: Order[] = [];

function open(state: GameState = start()) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => (submitted.push(order), submitOrder(order)) });
  return render(<DiplomacyModal />);
}

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

describe('FR-1095 an alliance from the map', () => {
  it('a Great Power clicked on the map offers the alliance on Information as the next step; ordered, it can be taken back there', () => {
    open();
    fireEvent.click(mapCountry('Valdoria'));
    fireEvent.click(tile('Alliance'));
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'alliance', targetId: N2 }]);
    expect(queryTile('Alliance')).toBeNull();
    fireEvent.click(within(page()).getByTestId('take-back-Alliance'));
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'alliance', targetId: N2 });
    showScreen('Treaties');
    expect(tile('Alliance')).toBeTruthy();
  });

  it('not offered while allied, nor to a minor nation, whose next step is another', () => {
    open(setPair(start(), N1, N2, { alliance: true }));
    fireEvent.click(mapCountry('Valdoria'));
    expect(within(page()).queryByTestId(/^action-/)).toBeNull();
    expect(refusal('Alliance', 'Valdoria')).toBe('signed');
    expect(refusal('Alliance', 'Arvelia')).toBe('not offered');
    showScreen('Information');
    expect(tile('Consulate')).toBeTruthy();
  });
});
