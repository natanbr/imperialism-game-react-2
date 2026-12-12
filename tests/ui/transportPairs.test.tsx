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
import { text as domText } from './domText';

failOnActWarnings();
afterEach(cleanup);

/** A reading without the row's stock / use / haul column (FR-1110). */
const text = (element: Element) => {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('[data-testid="transport-flow"]').forEach(flow => flow.remove());
  return domText(copy);
};
function show(game: GameState = newGame({ seed: 1 })) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  return render(<TransportAllocationModal capacity={15} onClose={() => {}} />);
}
const dialog = () => screen.getByRole('dialog', { name: 'Transportation of Commodities' });
const row = (key: string) => screen.getByTestId(`transport-row-${key}`);
const rowsOf = (group: string) =>
  [...within(dialog()).getByRole('region', { name: group }).querySelectorAll('[data-testid^="transport-row-"]')]
    .map(r => r.getAttribute('data-testid')!.replace('transport-row-', ''));
const plan = () => useGameStore.getState().game.transportAllocationsByNation?.[N1];
const lastOrder = () => useGameStore.getState().ordersThisTurn.at(-1);
const collectedOf = (game: GameState, ...keys: string[]) => {
  const { collected } = knownFreightPlan(game, N1, 15);
  return keys.reduce((sum, key) => sum + (collected[key] ?? 0), 0);
};

describe('FR-1251 one row per pair', () => {
  it('Livestock and Fish at Livestock\'s place in Food, Cotton and Wool at Cotton\'s in Raw materials; no member row', () => {
    show();
    expect(rowsOf('Food')).toEqual(['grain', 'livestock+fish', 'fruit']);
    expect(rowsOf('Raw materials')).toEqual(['cotton+wool', 'timber', 'coal', 'ironOre']);
    for (const name of ['Cotton', 'Wool', 'Livestock', 'Fish']) expect(screen.queryByRole('slider', { name })).toBeNull();
    expect(screen.getByRole('slider', { name: 'Cotton and Wool' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Livestock and Fish' })).toBeTruthy();
    // both pictures in the row's name
    const arts = [...within(row('cotton+wool')).getByTestId('name').querySelectorAll('img')].map(img => img.getAttribute('data-art'));
    expect(arts).toEqual(['goods/cotton.png', 'goods/wool.png']);
  });

  it('automatic, the row reads what both ship; the slider\'s maximum is both collected', () => {
    const game = newGame({ seed: 1 });
    const both = collectedOf(game, 'livestock', 'fish');
    show(game);
    expect(text(row('livestock+fish'))).toBe(`Livestock and Fish Auto: ${both}`);
    expect(screen.getByRole('slider', { name: 'Livestock and Fish' }).getAttribute('max')).toBe(String(both));
    expect(text(row('cotton+wool'))).toBe(`Cotton and Wool Auto: ${collectedOf(game, 'cotton', 'wool')}`);
  });

  it('moving the slider sends the pair key; Auto drops it', () => {
    show();
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton and Wool' }), { target: { value: '1' } });
    expect(lastOrder()).toEqual({ kind: 'setTransportAllocations', nationId: N1, allocations: { 'cotton+wool': 1 } });
    expect(text(row('cotton+wool'))).toBe(`Cotton and Wool 1 / ${collectedOf(useGameStore.getState().game, 'cotton', 'wool')} Auto`);
    fireEvent.click(within(row('cotton+wool')).getByRole('button', { name: 'Auto Cotton and Wool' }));
    expect(plan()).toEqual({});
  });

  it('a plan saved with member keys reads as set at their sum; the slider replaces them in place; Auto drops both', () => {
    show({ ...newGame({ seed: 1 }), transportAllocationsByNation: { [N1]: { grain: 1, cotton: 1, wool: 0, fruit: 2 } } });
    expect(text(row('cotton+wool'))).toMatch(/^Cotton and Wool 1 \/ \d+ Auto$/);
    fireEvent.change(screen.getByRole('slider', { name: 'Cotton and Wool' }), { target: { value: '2' } });
    expect(Object.entries(plan()!)).toEqual([['grain', 1], ['cotton+wool', 2], ['fruit', 2]]);

    cleanup();
    show({ ...newGame({ seed: 1 }), transportAllocationsByNation: { [N1]: { wool: 2, grain: 1 } } });
    expect(text(row('cotton+wool'))).toMatch(/^Cotton and Wool 2 \/ \d+ Auto$/);
    fireEvent.click(screen.getByRole('button', { name: 'Auto Cotton and Wool' }));
    expect(plan()).toEqual({ grain: 1 });
  });

  it('a set food pair that ships above its amount under the meal floor says so (FR-913)', () => {
    const hungry: GameState = {
      ...emptyWarehouse(newGame({ seed: 1 }), N1),
      transportAllocationsByNation: { [N1]: { grain: 0, fruit: 0, 'livestock+fish': 0 } },
      transportMealFloorByNation: { [N1]: 7 },
    };
    const both = collectedOf(hungry, 'livestock', 'fish');
    expect(both).toBeGreaterThan(0);
    show(hungry);
    expect(text(row('livestock+fish'))).toBe(`Livestock and Fish 0 / ${both} Auto Ships ${both}: workers fed first`);
  });
});

describe('FR-1252 the pair\'s figures summed', () => {
  it('the row reads the members\' stock, use and haul added up', () => {
    const game = emptyWarehouse(newGame({ seed: 1 }), N1, { cotton: 1, wool: 2 });
    show(game);
    const { shipments } = knownFreightPlan(game, N1, 15);
    const pair = transportNeeds(game, N1, shipments)['cotton+wool'];
    expect(pair.stock).toBe(3);
    expect(within(row('cotton+wool')).getByTestId('transport-flow').textContent).toBe(`${pair.stock} / ${pair.use} / ${pair.haul}`);
    expect(row('cotton+wool').getAttribute('data-urgency')).toBe(pair.urgency ?? null);
  });
});
