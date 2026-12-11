// @vitest-environment jsdom
// FR-1218 (J12, OC-34): the Army screen's Active tab sends N of a category with arrows, as the original: one line per
// category of the regiments that may be ticked, "ticked of total" with − and +, each step ticking the next regiment of
// that category in the list's order or unticking the last. The continent, Testland South-West: 1st and 2nd Regulars
// (Regular Infantry) and 1st Artillery (Heavy Artillery) active, four Minutemen defending.
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ArmyModal } from '@/components/ArmyModal';
import { categoryCounts, stepCategory } from '@/components/army/armyView';
import { useGameStore } from '@/store/rootStore';
import { continent, SW1 } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();
afterEach(cleanup);

const N1 = 'nation-1';
const ticked = () => useGameStore.getState().armySelection?.regimentIds ?? [];

describe('FR-1218 army counts per category', () => {
  it('the pure helpers: counts in list order, + ticks the next of the category, − unticks the last', () => {
    const rows = [
      { id: 'a', category: 'Regular Infantry', selectable: true },
      { id: 'b', category: 'Heavy Artillery', selectable: true },
      { id: 'c', category: 'Regular Infantry', selectable: true },
      { id: 'd', category: 'Militia', selectable: false },
    ];
    expect(categoryCounts(rows, ['c'])).toEqual([
      { category: 'Regular Infantry', ticked: 1, total: 2 },
      { category: 'Heavy Artillery', ticked: 0, total: 1 },
    ]);
    expect(stepCategory(rows, ['c'], 'Regular Infantry', 1)).toEqual(['c', 'a']);
    expect(stepCategory(rows, ['a', 'c'], 'Regular Infantry', 1)).toEqual(['a', 'c']);
    expect(stepCategory(rows, ['a', 'b', 'c'], 'Regular Infantry', -1)).toEqual(['a', 'b']);
    expect(stepCategory(rows, [], 'Regular Infantry', -1)).toEqual([]);
  });

  it('the Active tab\'s arrows tick and untick Regulars one at a time and stop at the ends', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1, armyProvinceId: SW1 });
    render(<ArmyModal />);
    act(() => useGameStore.getState().selectRegiments(SW1, []));
    const counts = within(screen.getByRole('group', { name: 'Send by category' }));
    expect(counts.getByTestId('category-Regular Infantry').textContent).toContain('Regular Infantry 0 of 2');
    expect(counts.getByTestId('category-Heavy Artillery').textContent).toContain('Heavy Artillery 0 of 1');
    const more = counts.getByRole('button', { name: 'One more Regular Infantry' }) as HTMLButtonElement;
    const fewer = counts.getByRole('button', { name: 'One fewer Regular Infantry' }) as HTMLButtonElement;
    expect(fewer.disabled).toBe(true);
    fireEvent.click(more);
    fireEvent.click(more);
    expect(more.disabled).toBe(true);
    expect(counts.getByTestId('category-Regular Infantry').textContent).toContain('Regular Infantry 2 of 2');
    expect(ticked()).toHaveLength(2);
    fireEvent.click(fewer);
    expect(ticked()).toHaveLength(1);
    // The tick boxes agree with the arrows
    expect((within(screen.getByTestId('regiment-1st Regulars')).getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
    expect((within(screen.getByTestId('regiment-2nd Regulars')).getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  });
});
