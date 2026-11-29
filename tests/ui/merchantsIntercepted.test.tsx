// @vitest-environment jsdom
// FR-665, FR-666 (M18r): an interception in the News, from each side, and the Enemy Merchants Intercepted dialog it
// opens; the Deal Book names the cause of the bid nobody filled.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NewsPanel } from '@/components/HUD/index';
import { InterceptionsModal } from '@/components/InterceptionsModal';
import { newsLines, otherNationEventText } from '@/components/gameText';
import { causeText } from '@/components/market/dealBookView';
import { useGameStore } from '@/store/rootStore';
import type { GameEvent } from '@/engine';
import { GoodsType, ResourceType } from '@/types/Resource';
import { continent } from '../engine/armyFixtures';
import { text } from './domText';

const N1 = 'nation-1';
const N2 = 'nation-2';
const NAMES: Record<string, string> = { [N1]: 'Testland', [N2]: 'Valdoria', 'minor-4': 'Pellis', 'minor-3': 'Lorran', 'p-nw': 'Testland North-West' };
const nameOf = (id: string) => NAMES[id] ?? id;
const bought = { type: 'merchants-intercepted', nationId: N1, blockaderId: N2, ships: 1, provinceId: 'p-nw', seaId: 'sea-1', side: 'bought',
  commodity: ResourceType.Cotton, amount: 2, counterpartyId: 'minor-4' } as GameEvent;
const sold = { ...bought, ships: 3, side: 'sold', commodity: GoodsType.Clothing, counterpartyId: 'minor-3' } as GameEvent;

afterEach(cleanup);

describe('FR-666 the News lines', () => {
  it('the carrier, the blockader and anyone else read the interception from their side', () => {
    expect(newsLines([bought, sold], N1, nameOf)).toEqual([
      'Our merchants were intercepted off Testland North-West: buying 2 Cotton from Pellis.',
      'Our merchants were intercepted off Testland North-West: selling 2 Clothing to Lorran.',
    ]);
    expect(newsLines([bought], N2, nameOf)).toEqual(["Our squadron intercepted Testland's merchants off Testland North-West: buying 2 Cotton from Pellis."]);
    expect(otherNationEventText(bought, nameOf)).toBe('Its merchants were intercepted by Valdoria off Testland North-West: buying 2 Cotton from Pellis.');
  });

  it('FR-665 the Deal Book names the cause of the units the interception left', () => {
    expect(causeText({ kind: 'intercepted', blockaderId: N2 }, 'bid', nameOf)).toBe('our merchants were intercepted by Valdoria');
  });
});

describe('FR-666 Enemy Merchants Intercepted!', () => {
  it('the line opens the dialog: the approach, the task force and the deal of each interception; the game is untouched', () => {
    const game = continent();
    const province = game.provinces.find(p => p.ownerId === N1)!;
    const events = [{ ...bought, provinceId: province.id }, { ...sold, provinceId: province.id }] as GameEvent[];
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, eventLog: [{ turn: 3, year: 1815, events, treasuries: {} } as never] });
    const before = useGameStore.getState().game;
    render(<><NewsPanel /><InterceptionsModal /></>);
    fireEvent.click(screen.getByRole('button', { name: `Our merchants were intercepted off ${province.name}: buying 2 Cotton from Pellis.` }));
    const dialog = screen.getByRole('dialog', { name: 'Enemy Merchants Intercepted!' });
    const rows = within(dialog).getAllByTestId('interception').map(text);
    expect(rows).toEqual([
      `Off ${province.name} Valdoria's task force of 1 vessel, under orders to blockade. Testland: buying 2 Cotton from Pellis`,
      `Off ${province.name} Valdoria's task force of 3 vessels, under orders to blockade. Testland: selling 2 Clothing to Lorran`,
    ]);
    expect(useGameStore.getState().isInterceptionsOpen).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close Enemy Merchants Intercepted' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().game).toBe(before);
  });
});
