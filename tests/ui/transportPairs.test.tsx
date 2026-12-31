// @vitest-environment jsdom
// J19 (FR-1251, FR-1252; OC-15): the Transport dialog has one row for cotton and wool and one for livestock and fish, as
// the original's shared sliders (rules 04 §4, live pass `original/16`); the row's figures are the members' sums.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { newGame } from '@/engine';
import { transportNeeds } from '@/engine/industry/transportNeeds';
import { knownFreightPlan } from '@/engine/systems/freightForecast';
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
const row = (key: string) => screen.getByTestId(`transport-row-${key}`);
const amount = (key: string) => text(within(row(key)).getByTestId('transport-amount'));
const plan = () => useGameStore.getState().game.transportAllocationsByNation?.[N1];
const lastOrder = () => useGameStore.getState().ordersThisTurn.at(-1);
const collectedOf = (game: GameState, ...keys: string[]) => {
  const { collected } = knownFreightPlan(game, N1, 15);
  return keys.reduce((sum, key) => sum + (collected[key] ?? 0), 0);
};

describe('FR-1251 one row per pair', () => {
  it('one row and slider for the two, both pictures in it; no member row', () => {
    show();
    for (const name of ['Cotton', 'Wool', 'Livestock', 'Fish']) expect(screen.queryByRole('slider', { name })).toBeNull();
    expect(screen.getByRole('slider', { name: 'Cotton and Wool' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Livestock and Fish' })).toBeTruthy();
    const arts = [...row('cotton+wool').querySelectorAll('img')].map(img => img.getAttribute('data-art'));
    expect(arts).toEqual(['goods/cotton.png', 'goods/wool.png']);
  });

  it('the row reads what both carry of what both collect', () => {
    const game = newGame({ seed: 1 });
    show(game);
    const food = collectedOf(game, 'livestock', 'fish');
    const fibre = collectedOf(game, 'cotton', 'wool');
    expect([amount('livestock+fish'), amount('cotton+wool')]).toEqual([`${food} / ${food}`, `${fibre} / ${fibre}`]);
  });

  it('lowering the slider sends the pair key; back at all there is, the plan drops it', () => {
    show();
    const slider = screen.getByRole('slider', { name: 'Cotton and Wool' });
    fireEvent.change(slider, { target: { value: '1' } });
    expect(lastOrder()).toEqual({ kind: 'setTransportAllocations', nationId: N1, allocations: { 'cotton+wool': 1 } });
    expect(amount('cotton+wool')).toBe('1 / 2');
    fireEvent.change(slider, { target: { value: '2' } });
    expect(plan()).toEqual({});
  });

  it('a plan saved with member keys: the slider replaces them in place, or drops both', () => {
    const saved = { ...newGame({ seed: 1 }), transportAllocationsByNation: { [N1]: { grain: 1, cotton: 0, wool: 0, fruit: 2 } } };
    show(saved);
    expect(amount('cotton+wool')).toBe('0 / 2');
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton and Wool' }), { target: { value: '1' } });
    expect(Object.entries(plan()!)).toEqual([['grain', 1], ['cotton+wool', 1], ['fruit', 2]]);
    cleanup();
    show(saved);
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton and Wool' }), { target: { value: '2' } });
    expect(plan()).toEqual({ grain: 1, fruit: 2 });
  });
});

describe('FR-1252 the pair\'s figures summed', () => {
  it('the row reads the members\' stock, use and haul added up', () => {
    const game = emptyWarehouse(newGame({ seed: 1 }), N1, { cotton: 1, wool: 2 });
    show(game);
    const { shipments } = knownFreightPlan(game, N1, 15);
    const pair = transportNeeds(game, N1, shipments)['cotton+wool'];
    expect(pair.stock).toBe(3);
    expect(text(within(row('cotton+wool')).getByTestId('transport-flow'))).toBe(`In stock 3${pair.use ? `, uses ${pair.use} a turn` : ''}`);
    expect(row('cotton+wool').getAttribute('data-urgency')).toBe(pair.urgency ?? null);
  });
});
