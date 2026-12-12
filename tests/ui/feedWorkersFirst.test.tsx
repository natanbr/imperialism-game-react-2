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
import { text as domText } from './domText';

failOnActWarnings();
/** J14: a reading without the row's stock / use / haul column (FR-1110, tested in transportRows.test.tsx). */
const text = (element: Element) => {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('[data-testid="transport-flow"]').forEach(flow => flow.remove());
  return domText(copy);
};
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
    fireEvent.click(within(row('cotton+wool')).getByRole('button', { name: 'Auto Cotton and Wool' }));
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
    expect(text(row('grain'))).toBe('Grain Auto: 4');
  });
});

describe('FR-913 the rows read the forecast under the floor', () => {
  it('Grain and Fruit set to 0 ship nothing; ticked, they ship the meal first and say so', () => {
    show(hungry());
    expect(text(row('grain'))).toBe('Grain 0 / 4 Auto');
    expect(text(row('fruit'))).toBe('Fruit 0 / 4 Auto');
    expect(text(screen.getByTestId('feed-workers-first'))).toBe(
      "Feed workers first The workers' meal needs 7 raw food from this turn's freight.");

    // The floor of 7 is met by Grain 4 and Fruit 3; a car still free at the end carries the last Fruit (FR-652's end
    // fill). J19 (FR-1251, FR-1253): Livestock and Fish share one row, set at 0 by the plan's member keys; no Livestock
    // is collected, and the end fill carries the 1 Fish.
    fireEvent.click(tick());
    expect(text(row('grain'))).toBe('Grain 0 / 4 Auto Ships 4: workers fed first');
    expect(text(row('fruit'))).toBe('Fruit 0 / 4 Auto Ships 4: workers fed first');
    expect(text(row('livestock+fish'))).toBe('Livestock and Fish 0 / 1 Auto Ships 1: workers fed first');
    expect(text(screen.getByTestId('feed-workers-first'))).toBe(
      'Feed workers first Raw food takes the cars first, up to 7, before a mill or a town.');
  });

  it('a floor set on an earlier turn that the meal has outgrown says how to update it', () => {
    const game = hungry();
    show({ ...game, transportMealFloorByNation: { [N1]: 3 } });
    expect(tick().checked).toBe(true);
    expect(text(screen.getByTestId('feed-workers-first'))).toBe(
      'Feed workers first Raw food takes the cars first, up to 3, before a mill or a town. The meal now needs 7: untick and tick again to update.');
  });
});
