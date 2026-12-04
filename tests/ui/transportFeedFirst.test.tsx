// @vitest-environment jsdom
// FR-882 (owner 2026-12-04, roadmap Q-13 "Feed workers first"): the Transport dialog's tick box. Ticked, the human's
// `setTransportAllocations` Order carries the meal floor of FR-652 and the dialog's rows and header show what ships under
// it. Unticked, the Order is exactly what FR-389 says, with no `mealFloor` key at all (so an old recorded Order and a new
// unticked one are the same). The floor's value is `workersFirstFloor` (tests/engine/feedWorkersFirst.test.ts).
//
// Scene: nation 1 (a human) has four untrained workers, an empty warehouse and the opening collection Grain 4, Fruit 4,
// Cotton 2, Fish 1. The meal wants Grain 2, Fruit 1, Livestock or Fish 1, the collection covers all four slots, so the floor
// is min(4, cars): 3 with three cars, 4 with fifteen. A set Cotton of 2 (a mill's input) takes two of three cars, and
// the one left carries a Grain; ticked, the three cars carry Grain 3 first (FR-652's top-up) and the Cotton ships nothing.
import { describe, it, expect } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, tryApplyOrder, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { emptyWarehouse, setIndustry } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';

/** The scene above, with `cars` freight cars. */
function hungry(cars: number): GameState {
  const state = setIndustry(emptyWarehouse(newGame({ seed: 1 }), N1), N1, { workers: { untrained: 4, trained: 0, expert: 0 } });
  return { ...state, nations: state.nations.map(n => (n.id === N1 ? { ...n, transportCapacity: cars } : n)) };
}
const queued = (state: GameState, order: Order) => {
  const { state: next, result } = tryApplyOrder(state, order);
  expect(result).toEqual({ ok: true });
  return next;
};
const freight = (allocations: Record<string, number>, mealFloor?: number): Order =>
  ({ kind: 'setTransportAllocations', nationId: N1, allocations, ...(mealFloor !== undefined && { mealFloor }) });

function show(game: GameState, cars = 3) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  return render(<TransportAllocationModal capacity={cars} onClose={() => {}} />);
}
const box = () => screen.getByRole('checkbox', { name: /feed workers first/i }) as HTMLInputElement;
const orders = () => useGameStore.getState().ordersThisTurn;
const lastOrder = () => orders().at(-1);
const row = (key: string) => text(screen.getByTestId(`transport-row-${key}`));
const header = () => text(document.querySelector('.modal-info-bar')!);

describe('FR-882 the tick box "Feed workers first"', () => {
  it('FR-882 the dialog offers it, labelled, unticked for a game that has no floor (FR-389: nothing changes unless the player ticks it)', () => {
    show(hungry(3));
    expect(box().checked).toBe(false);
    expect(text(screen.getByRole('dialog', { name: 'Transportation of Commodities' }))).toContain('Feed workers first');
    expect(orders()).toEqual([]);
  });

  it('FR-882 ticking sends the plan in force with the meal floor: three cars, so the floor is 3 of the 4 slots', () => {
    show(queued(hungry(3), freight({ cotton: 2 })));
    fireEvent.click(box());
    expect(lastOrder()).toEqual(freight({ cotton: 2 }, 3));
    expect(useGameStore.getState().game.transportMealFloorByNation).toEqual({ [N1]: 3 });
    expect(box().checked).toBe(true);
  });

  it('FR-882 with cars for every slot the floor is all four, and ticking with every commodity automatic sends an empty plan with it', () => {
    show(hungry(15), 15);
    fireEvent.click(box());
    expect(lastOrder()).toEqual(freight({}, 4));
    expect(box().checked).toBe(true);
  });

  it('FR-882 the rows and the header show what ships under the floor: Grain 3 where the set Cotton left it 1, the Cotton none', () => {
    show(queued(hungry(3), freight({ cotton: 2 })));
    expect(row('grain')).toBe('Grain Auto: 1');
    expect(header()).toBe('Capacity: 3 Allocated: 3 Remaining: 0');
    fireEvent.click(box());
    expect(row('grain')).toBe('Grain Auto: 3');
    expect(header()).toBe('Capacity: 3 Allocated: 3 Remaining: 0');
  });

  it('FR-882 unticking sends the plan with no mealFloor key at all, and the rows are FR-389\'s again', () => {
    show(queued(hungry(3), freight({ cotton: 2 }, 3)));
    expect(box().checked).toBe(true);
    expect(row('grain')).toBe('Grain Auto: 3');
    fireEvent.click(box());
    expect(lastOrder()).toEqual(freight({ cotton: 2 }));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(useGameStore.getState().game.transportMealFloorByNation?.[N1]).toBeUndefined();
    expect(box().checked).toBe(false);
    expect(row('grain')).toBe('Grain Auto: 1');
  });

  it('FR-882 a slider moved while it is ticked keeps the floor in the Order it sends', () => {
    show(queued(hungry(3), freight({ cotton: 2 })));
    fireEvent.click(box());
    fireEvent.change(screen.getByRole('slider', { name: 'Grain' }), { target: { value: '1' } });
    expect(lastOrder()).toEqual(freight({ cotton: 2, grain: 1 }, 3));
    expect(box().checked).toBe(true);
  });

  it('FR-882 the Auto button of a row keeps the floor too while it is ticked', () => {
    show(queued(hungry(3), freight({ cotton: 2, grain: 1 }, 3)));
    fireEvent.click(screen.getByRole('button', { name: 'Auto Grain' }));
    expect(lastOrder()).toEqual(freight({ cotton: 2 }, 3));
  });

  it('FR-882 FR-389 unticked, a slider moved sends an Order with no mealFloor key, as before the tick box existed', () => {
    show(hungry(3));
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton' }), { target: { value: '2' } });
    expect(lastOrder()).toEqual(freight({ cotton: 2 }));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(box().checked).toBe(false);
  });

  it('FR-882 reopening the dialog while a floor is in force shows the box ticked', () => {
    const ticked = queued(hungry(3), freight({ cotton: 2 }, 3));
    show(ticked);
    expect(box().checked).toBe(true);
    cleanup();
    show(ticked);
    expect(box().checked).toBe(true);
  });

  it('FR-882 an old save, whose plan in force has no floor, opens unticked and a slider Order from it carries none', () => {
    const old = queued(hungry(3), freight({ cotton: 2 }));
    expect(old).not.toHaveProperty('transportMealFloorByNation');
    show(old);
    expect(box().checked).toBe(false);
    // the Grain slider already stands at its automatic 1 (React sends no change for the same value), so move it to 0
    fireEvent.change(screen.getByRole('slider', { name: 'Grain' }), { target: { value: '0' } });
    expect(lastOrder()).toEqual(freight({ cotton: 2, grain: 0 }));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
  });

  it('FR-882 a meal the warehouse already covers has no floor to send: ticking sends no positive mealFloor', () => {
    // the opening warehouse holds Grain 20, Fruit 10, Livestock 10 and Canned Food 10 for seven workers
    show(newGame({ seed: 1 }), 15);
    fireEvent.click(box());
    const sent = lastOrder();
    expect(sent?.kind === 'setTransportAllocations' ? sent.mealFloor ?? 0 : 0).toBe(0);
  });

  // Added by the build stage: a tick that sends no floor could not stay ticked (the box reads the floor in force), so
  // the box is disabled and names the reason while there is nothing to ship first.
  it('FR-882 with nothing to ship first the box is disabled and says why; with a floor to send it is not', () => {
    show(newGame({ seed: 1 }), 15);
    expect(box().disabled).toBe(true);
    const reason = document.getElementById(box().getAttribute('aria-describedby') ?? '');
    expect(text(reason!)).toContain('No food for the workers\' meal to ship first this turn.');
    cleanup();
    show(hungry(3));
    expect(box().disabled).toBe(false);
    expect(box().getAttribute('aria-describedby')).toBeNull();
  });
});
