// @vitest-environment jsdom
// C7, owner decision Q-13 ("Add 'Feed workers first'"): the Transport dialog's tick box. The UI builds Orders only:
// ticking sends the plan in force with the meal floor (FR-910), every later change of the dialog keeps sending it while
// the tick is on, unticking sends the plan without it (FR-911); the rows read the forecast under the floor in force, a
// set raw food shipping above its set amount says so (FR-913). Default unticked: the Orders carry no floor.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { newGame, workersMealFloor } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { emptyWarehouse, N1 } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();
afterEach(cleanup);

function show(game: GameState = newGame({ seed: 1 })) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  return render(<TransportAllocationModal capacity={15} onClose={() => {}} />);
}
const tick = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Feed workers first' });
const orders = () => useGameStore.getState().ordersThisTurn;
const lastOrder = () => orders()[orders().length - 1];
const floors = () => useGameStore.getState().game.transportMealFloorByNation;
const row = (key: string) => screen.getByTestId(`transport-row-${key}`);
const amount = (key: string) => text(within(row(key)).getByTestId('transport-amount'));
const note = (key: string) => text(within(row(key)).getByTestId('transport-flow'));
/** Testland with nothing in its warehouse (no food, no cans) and every food set to 0. */
const hungry = (): GameState => ({
  ...emptyWarehouse(newGame({ seed: 1 }), N1),
  transportAllocationsByNation: { [N1]: { grain: 0, fruit: 0, livestock: 0, fish: 0 } },
});

describe('FR-910 FR-911 the tick sends the floor with the Order', () => {
  it('default unticked: a slider sends its Order without a floor (FR-389 unchanged)', () => {
    show();
    expect(tick().checked).toBe(false);
    fireEvent.change(screen.getByRole('slider', { name: 'Grain' }), { target: { value: '1' } });
    expect(lastOrder()).toEqual({ kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 1 } });
    expect(floors()).toBeUndefined();
  });

  it('ticking sends the plan in force with the meal\'s floor; a slider keeps it; unticking sends the plan without it', () => {
    const game = hungry();
    const floor = workersMealFloor(game, N1);
    expect(floor).toBe(7);
    show(game);
    fireEvent.click(tick());
    expect(lastOrder()).toEqual({ kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 0, fruit: 0, livestock: 0, fish: 0 }, mealFloor: 7 });
    expect(floors()).toEqual({ [N1]: 7 });
    expect(tick().checked).toBe(true);

    fireEvent.change(screen.getByRole('slider', { name: 'Cotton and Wool' }), { target: { value: '1' } });
    expect(lastOrder()).toMatchObject({ allocations: { grain: 0, fruit: 0, livestock: 0, fish: 0, 'cotton+wool': 1 }, mealFloor: 7 });
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton and Wool' }), { target: { value: '2' } });
    expect(lastOrder()).toMatchObject({ allocations: { grain: 0, fruit: 0, livestock: 0, fish: 0 }, mealFloor: 7 });
    expect(tick().checked).toBe(true);

    fireEvent.click(tick());
    expect(lastOrder()).toEqual({ kind: 'setTransportAllocations', nationId: N1, allocations: { grain: 0, fruit: 0, livestock: 0, fish: 0 } });
    expect(floors()).toEqual({});
    expect(tick().checked).toBe(false);
  });

  it('a stock that feeds every worker: the tick sends a floor of 0 and stays on', () => {
    show();
    expect(workersMealFloor(useGameStore.getState().game, N1)).toBe(0);
    fireEvent.click(tick());
    expect(lastOrder()).toEqual({ kind: 'setTransportAllocations', nationId: N1, allocations: {}, mealFloor: 0 });
    expect(tick().checked).toBe(true);
    expect(amount('grain')).toBe('4 / 4');
  });
});

describe('FR-913 the rows read the forecast under the floor', () => {
  it('Grain and Fruit set to 0 ship nothing; ticked, they ship the meal first and say so', () => {
    show(hungry());
    expect(amount('grain')).toBe('0 / 4');
    expect(amount('fruit')).toBe('0 / 4');
    expect(text(screen.getByTestId('feed-workers-first'))).toBe(
      "Feed workers first Their meal needs 7 food from this turn's cars.");

    // The floor of 7 is met by Grain 4 and Fruit 3; a car still free at the end carries the last Fruit (FR-652's end
    // fill). J19 (FR-1251, FR-1253): Livestock and Fish share one row, set at 0 by the plan's member keys; no Livestock
    // is collected, and the end fill carries the 1 Fish.
    fireEvent.click(tick());
    expect([amount('grain'), note('grain')]).toEqual(['4 / 4', expect.stringContaining("kept for the workers' meal")]);
    expect([amount('fruit'), note('fruit')]).toEqual(['4 / 4', expect.stringContaining("kept for the workers' meal")]);
    expect([amount('livestock+fish'), note('livestock+fish')]).toEqual(['1 / 1', expect.stringContaining("kept for the workers' meal")]);
    expect(text(screen.getByTestId('feed-workers-first'))).toBe(
      'Feed workers first Food takes the first 7 cars.');
  });

  it('a floor set on an earlier turn that the meal has outgrown says how to update it', () => {
    const game = hungry();
    show({ ...game, transportMealFloorByNation: { [N1]: 3 } });
    expect(tick().checked).toBe(true);
    expect(text(screen.getByTestId('feed-workers-first'))).toBe(
      'Feed workers first Food takes the first 3 cars. The meal now needs 7: untick and tick again to update.');
  });
});
