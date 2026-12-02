// @vitest-environment jsdom
// FR-687: the Power Plant card in the capital's Industry section.
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CapitalModal } from '@/components/CapitalModal';
import { useGameStore } from '@/store/rootStore';
import type { Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { emptyWarehouse, game, industryOf, N1, nationOf, setIndustry, setTechnologies } from '../engine/fixtures';

let submitted: Order[] = [];
function openCapital(state: GameState) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCapitalOpen: true, lastRejection: null });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => { submitted.push(order); return submitOrder(order); } });
  return render(<CapitalModal />);
}
const withOil = (state: GameState) => setTechnologies(state, N1, ...(nationOf(state, N1).technologies ?? []), 'oilDrilling');
const now = () => useGameStore.getState().game;

describe('FR-687 the Power Plant card', () => {
  it('FR-687 is not shown before Oil Drilling', () => {
    openCapital(game());
    expect(screen.queryByTestId('building-powerPlant')).toBeNull();
  });

  it('FR-687 after Oil Drilling it offers to build, and the build order is sent and paid', () => {
    openCapital(emptyWarehouse(withOil(game()), N1, { lumber: 3, steel: 3 }));
    const card = screen.getByTestId('building-powerPlant');
    expect(within(card).getByTestId('capacity').textContent).toBe('Not built');
    fireEvent.click(within(card).getByRole('button', { name: 'Build Power Plant' }));
    expect(submitted).toEqual([{ kind: 'expandPowerPlant', nationId: N1 }]);
    expect(industryOf(now(), N1).powerPlant?.pendingCapacity).toBe(1);
    expect(within(screen.getByTestId('building-powerPlant')).getByTestId('capacity').textContent).toBe('Not built (+1 next turn)');
    // Ordered once, the next step reads Expand; Cancel takes this turn's step back with its lumber and steel
    expect(within(screen.getByTestId('building-powerPlant')).getByRole('button', { name: 'Expand Power Plant' }).textContent).toBe('Expand to 2 (1 Lumber, 1 Steel)');
    fireEvent.click(within(screen.getByTestId('building-powerPlant')).getByRole('button', { name: 'Cancel expansion of Power Plant' }));
    expect(submitted.at(-1)).toEqual({ kind: 'expandPowerPlant', nationId: N1, delta: -1 });
    expect(industryOf(now(), N1).powerPlant?.pendingCapacity).toBe(0);
  });

  it('FR-687 a built plant sets the fuel to burn and shows the labour it adds', () => {
    const state = setIndustry(emptyWarehouse(withOil(game()), N1, { fuel: 3 }), N1, { powerPlant: { capacity: 4, pendingCapacity: 0, fuel: 0 } });
    openCapital(state);
    const card = () => screen.getByTestId('building-powerPlant');
    expect(within(card()).getByTestId('order-power').textContent).toBe('0 of 4');
    fireEvent.click(within(card()).getByRole('button', { name: 'More Fuel burned' }));
    fireEvent.click(within(card()).getByRole('button', { name: 'More Fuel burned' }));
    expect(submitted.at(-1)).toEqual({ kind: 'setPowerPlant', nationId: N1, fuel: 2 });
    expect(within(card()).getByTestId('order-power').textContent).toBe('2 of 4');
    expect(within(card()).getByTestId('power-labour').textContent).toBe('+2 labour this turn');
    expect(screen.getByText(/\(2 from power\)/)).toBeTruthy();
  });

  it('FR-687 says when the warehouse holds less fuel than the order', () => {
    const state = setIndustry(emptyWarehouse(withOil(game()), N1, { fuel: 1 }), N1, { powerPlant: { capacity: 4, pendingCapacity: 0, fuel: 3 } });
    openCapital(state);
    const card = screen.getByTestId('building-powerPlant');
    expect(within(card).getByTestId('short-power').textContent).toBe('Order 3: only 1 Fuel in the warehouse');
    expect((within(card).getByRole('button', { name: 'More Fuel burned' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
