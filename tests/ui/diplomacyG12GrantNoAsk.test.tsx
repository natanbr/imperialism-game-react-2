// @vitest-environment jsdom
// FR-1072 with FR-422: a grant that asks no question (grantAsk undefined, below GRANT_ASK_FROM) is ordered on the click,
// as the old Grant form did. Every FR-170 amount asks today, so grantAsk is stubbed to answer undefined.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
    const dialog = screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Relationships' }));
    // FR-1101 (card Q-24): on our own side a click on the map picks the country our orders go to
    fireEvent.click(within(within(dialog).getByRole('group', { name: /map$/ })).getByRole('button', { name: /^Arvelia,/ }));
    const panel = within(within(dialog).getByRole('tabpanel', { name: 'Arvelia' }));
    fireEvent.click(panel.getByRole('button', { name: 'Give $1,000 once' }));
    expect(submitted).toEqual([{ kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: false }]);
    expect(within(dialog).queryByRole('group', { name: 'Confirm grant to Arvelia' })).toBeNull();
    expect(panel.getByRole('button', { name: 'Give $1,000 once' }).getAttribute('aria-expanded')).not.toBe('true');
  });
});
