// @vitest-environment jsdom
// FR-882 (owner 2026-12-04, roadmap Q-13 "Feed workers first"; contract changed by the orchestrator the same day): the
// Transport dialog's tick box. Ticked, the human's `setTransportAllocations` Order carries the FLAG `feedWorkersFirst: true`
// and never a number: the logistics phase computes the meal floor of FR-652 every turn from that turn's state
// (`workersFirstFloor`, tests/engine/feedWorkersFirst.test.ts). The box shows the flag in the state, so it never unticks
// itself, whatever this turn's floor is. Unticked, the Order is exactly what FR-389 says: no flag and no `mealFloor` key.
//
// Scene: nation 1 (a human) has four untrained workers, an empty warehouse and the opening collection Grain 4, Fruit 4,
// Cotton 2, Fish 1. The meal wants Grain 2, Fruit 1, Livestock or Fish 1, the collection covers all four slots, so this
// turn's floor is min(4, cars): 3 with three cars, 4 with fifteen. A set Cotton of 2 (a mill's input) takes two of three
// cars, and the one left carries a Grain; ticked, the three cars carry the food of three slots first (FR-652's top-up,
// each food up to its own slots: Grain 2, then Fruit 1) and the Cotton ships nothing.
// Re-recorded (review of C7): the three ticked rows read Grain 3 (any raw food up to the floor, the third Grain feeding
// no slot); they now read Grain 2 and Fruit 1.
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
/** The human's freight Order: ticked it carries the flag, unticked nothing else (the toEqual of a test would not see `mealFloor: undefined`, so the tests also check the key). */
const freight = (allocations: Record<string, number>, feedWorkersFirst = false): Order =>
  ({ kind: 'setTransportAllocations', nationId: N1, allocations, ...(feedWorkersFirst && { feedWorkersFirst: true as const }) });
const flag = () => useGameStore.getState().game.transportFeedWorkersFirstByNation?.[N1];
/** The warehouse of the opening game covers the meal of its workers: this turn's floor is 0. */
const covered = (cars: number): GameState => {
  const state = newGame({ seed: 1 });
  return { ...state, nations: state.nations.map(n => (n.id === N1 ? { ...n, transportCapacity: cars } : n)) };
};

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
  it('FR-882 the dialog offers it, labelled, unticked for a game that has no flag (FR-389: nothing changes unless the player ticks it)', () => {
    show(hungry(3));
    expect(box().checked).toBe(false);
    expect(text(screen.getByRole('dialog', { name: 'Transportation of Commodities' }))).toContain('Feed workers first');
    expect(orders()).toEqual([]);
  });

  it('FR-882 ticking sends the plan in force with the flag and no number: the floor of three cars is computed by the turn, not sent', () => {
    show(queued(hungry(3), freight({ cotton: 2 })));
    fireEvent.click(box());
    expect(lastOrder()).toEqual(freight({ cotton: 2 }, true));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(flag()).toBe(true);
    expect(useGameStore.getState().game.transportMealFloorByNation?.[N1]).toBeUndefined();
    expect(box().checked).toBe(true);
  });

  it('FR-882 ticking with every commodity automatic sends an empty plan with the flag', () => {
    show(hungry(15), 15);
    fireEvent.click(box());
    expect(lastOrder()).toEqual(freight({}, true));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(box().checked).toBe(true);
  });

  it('FR-882 the rows and the header show what ships under this turn\'s floor: Grain 2 and Fruit 1 where the set Cotton left Grain 1, the Cotton none', () => {
    show(queued(hungry(3), freight({ cotton: 2 })));
    expect([row('grain'), row('fruit')]).toEqual(['Grain Auto: 1', 'Fruit Auto: 0']);
    expect(header()).toBe('Capacity: 3 Allocated: 3 Remaining: 0');
    fireEvent.click(box());
    expect([row('grain'), row('fruit')]).toEqual(['Grain Auto: 2', 'Fruit Auto: 1']);
    expect(header()).toBe('Capacity: 3 Allocated: 3 Remaining: 0');
  });

  it('FR-882 a game that holds the flag opens ticked and its rows show the floor, though the Order that set it carried no number', () => {
    show(queued(hungry(3), freight({ cotton: 2 }, true)));
    expect(box().checked).toBe(true);
    expect([row('grain'), row('fruit')]).toEqual(['Grain Auto: 2', 'Fruit Auto: 1']);
  });

  it('FR-882 unticking sends the plan with no flag and no mealFloor key at all, and the rows are FR-389\'s again', () => {
    show(queued(hungry(3), freight({ cotton: 2 }, true)));
    expect(box().checked).toBe(true);
    expect([row('grain'), row('fruit')]).toEqual(['Grain Auto: 2', 'Fruit Auto: 1']);
    fireEvent.click(box());
    expect(lastOrder()).toEqual(freight({ cotton: 2 }));
    expect(lastOrder()).not.toHaveProperty('feedWorkersFirst');
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(flag()).toBeUndefined();
    expect(box().checked).toBe(false);
    expect(row('grain')).toBe('Grain Auto: 1');
  });

  it('FR-882 a slider moved while it is ticked keeps the flag in the Order it sends, and no number', () => {
    show(queued(hungry(3), freight({ cotton: 2 })));
    fireEvent.click(box());
    fireEvent.change(screen.getByRole('slider', { name: 'Grain' }), { target: { value: '1' } });
    expect(lastOrder()).toEqual(freight({ cotton: 2, grain: 1 }, true));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(box().checked).toBe(true);
  });

  it('FR-882 the Auto button of a row keeps the flag too while it is ticked', () => {
    show(queued(hungry(3), freight({ cotton: 2, grain: 1 }, true)));
    fireEvent.click(screen.getByRole('button', { name: 'Auto Grain' }));
    expect(lastOrder()).toEqual(freight({ cotton: 2 }, true));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(box().checked).toBe(true);
  });

  it('FR-882 FR-389 unticked, a slider moved sends an Order with no flag and no mealFloor key, as before the tick box existed', () => {
    show(hungry(3));
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton' }), { target: { value: '2' } });
    expect(lastOrder()).toEqual(freight({ cotton: 2 }));
    expect(lastOrder()).not.toHaveProperty('feedWorkersFirst');
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(box().checked).toBe(false);
  });

  it('FR-882 reopening the dialog while the flag is set shows the box ticked', () => {
    const ticked = queued(hungry(3), freight({ cotton: 2 }, true));
    show(ticked);
    expect(box().checked).toBe(true);
    cleanup();
    show(ticked);
    expect(box().checked).toBe(true);
  });

  it('FR-882 an old save, whose plan in force has no flag, opens unticked and a slider Order from it carries none', () => {
    const old = queued(hungry(3), freight({ cotton: 2 }));
    expect(old).not.toHaveProperty('transportFeedWorkersFirstByNation');
    expect(old).not.toHaveProperty('transportMealFloorByNation');
    show(old);
    expect(box().checked).toBe(false);
    // the Grain slider already stands at its automatic 1 (React sends no change for the same value), so move it to 0
    fireEvent.change(screen.getByRole('slider', { name: 'Grain' }), { target: { value: '0' } });
    expect(lastOrder()).toEqual(freight({ cotton: 2, grain: 0 }));
    expect(lastOrder()).not.toHaveProperty('feedWorkersFirst');
    expect(lastOrder()).not.toHaveProperty('mealFloor');
  });

  it('FR-882 an old save that holds a numeric floor of 48973c4 (no flag) opens unticked: the box shows the flag, not the number', () => {
    const numeric = queued(hungry(3), { kind: 'setTransportAllocations', nationId: N1, allocations: { cotton: 2 }, mealFloor: 3 });
    show(numeric);
    expect(box().checked).toBe(false);
  });
});

describe('FR-882 the box shows the flag, so it never unticks itself', () => {
  // The opening warehouse holds Grain 20, Fruit 10, Livestock 10 and Canned Food 10 for seven workers: this turn's floor is 0.
  it('FR-882 floor 0 this turn, flag set: the box is ticked, and a slider move keeps it ticked and sends the flag', () => {
    show(queued(covered(15), freight({}, true)), 15);
    expect(box().checked).toBe(true);
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton' }), { target: { value: '1' } });
    expect(lastOrder()).toEqual(freight({ cotton: 1 }, true));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(flag()).toBe(true);
    expect(box().checked).toBe(true);
  });

  it('FR-882 floor 0 this turn, flag set: the Auto button keeps the flag and the box ticked', () => {
    show(queued(covered(15), freight({ cotton: 1 }, true)), 15);
    fireEvent.click(screen.getByRole('button', { name: 'Auto Cotton' }));
    expect(lastOrder()).toEqual(freight({}, true));
    expect(flag()).toBe(true);
    expect(box().checked).toBe(true);
  });

  it('FR-882 floor 0 this turn, unticked: ticking still sends the flag (it is for the later turns that need it) and the box stays ticked', () => {
    show(covered(15), 15);
    expect(box().disabled).toBe(false);
    fireEvent.click(box());
    expect(lastOrder()).toEqual(freight({}, true));
    expect(flag()).toBe(true);
    expect(box().checked).toBe(true);
  });

  it('FR-882 a stale tick cannot happen: the workforce grew after the tick, the next slider Order still sends the flag and no number', () => {
    show(queued(hungry(3), freight({ cotton: 2 }, true)));
    cleanup();
    const grown = useGameStore.getState().game;
    show({ ...grown, nations: grown.nations.map(n => (n.id === N1 ? { ...n, industry: { ...n.industry, workers: { untrained: 9, trained: 0, expert: 0 } } } : n)) });
    expect(box().checked).toBe(true);
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton' }), { target: { value: '1' } });
    expect(lastOrder()).toEqual(freight({ cotton: 1 }, true));
    expect(lastOrder()).not.toHaveProperty('mealFloor');
    expect(box().checked).toBe(true);
  });
});
