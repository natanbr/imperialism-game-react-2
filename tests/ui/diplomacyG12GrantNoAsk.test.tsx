// @vitest-environment jsdom
// FR-1072 with FR-422: a grant that asks no question (grantAsk undefined, below GRANT_ASK_FROM) is ordered on the click,
// as the old Grant form did. Every FR-170 amount asks today, so grantAsk is stubbed to answer undefined.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import { apply, dialog, showScreen } from './diplomacyPick';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, type Order } from '@/engine';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

vi.mock('@/components/diplomacy/diplomacyView', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/diplomacy/diplomacyView')>()),
  grantAsk: () => undefined,
}));

failOnActWarnings();

const N1 = 'nation-1';
const ARVELIA = 'minor-1';

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState());
});

describe('FR-1072 a grant without a question', () => {
  it('sends giveGrant on the click and opens no question', () => {
    const submitted: Order[] = [];
    const game = setPair(newGame({ seed: 1, world: 'continent' }), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, isDiplomacyOpen: true });
    const submitOrder = useGameStore.getState().submitOrder;
    useGameStore.setState({ submitOrder: (order: Order) => (submitted.push(order), submitOrder(order)) });
    render(<DiplomacyModal />);
    showScreen('Relationships');
    // FR-1107: pick the grant on our side, then click the country on the map
    expect(apply('Give $1,000 once', 'Arvelia')).toBe('Give $1,000 once: ordered for Arvelia. It takes effect at End Turn.');
    expect(submitted).toEqual([{ kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: false }]);
    expect(within(dialog()).queryByRole('group', { name: 'Confirm grant to Arvelia' })).toBeNull();
  });
});
