// @vitest-environment jsdom
// J14 (owner 2026-12-11), in words since FR-1721: each Transport row shows its stock and use (FR-1110), red or yellow by urgency
// (FR-1111) and a thin need line under the slider (FR-1112, FR-1139). The figures come from the engine query
// `transportNeeds` (FR-1137, FR-1138).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setBuilding, setIndustry, setWarehouse } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();
afterEach(cleanup);

const N1 = 'nation-1';
const NONE = { untrained: 0, trained: 0, expert: 0 };

function show(game: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  return render(<TransportAllocationModal capacity={15} onClose={() => {}} />);
}
const row = (key: string) => screen.getByTestId(`transport-row-${key}`);
const figures = (key: string) => text(within(row(key)).getByTestId('transport-flow'));
const needLine = (key: string) => within(row(key)).getByTestId('need-line');

/** J19 (FR-1251): cotton's row is the Cotton and Wool row (no wool collected or stocked, so its figures are cotton's). The opening (cotton hauls 2 a turn), with `cotton` in stock and the textile mill making `fabric`. */
function cotton(stock: number, fabric: number): GameState {
  let s = setWarehouse(newGame({ seed: 1 }), N1, { cotton: stock, wool: 0 });
  s = setBuilding(s, N1, 'textileMill', { capacity: 4, orders: { fabric } });
  return s;
}

describe('FR-1110 FR-1721 stock and use', () => {
  it('stock 3, use 4, haul 2 reads "In stock 3, uses 4 a turn" beside "2 / 2"; the key names the three colours', () => {
    show(cotton(3, 2));
    expect(figures('cotton+wool')).toBe('In stock 3, uses 4 a turn');
    expect(text(within(row('cotton+wool')).getByTestId('transport-amount'))).toBe('2 / 2');
    expect(text(screen.getByTestId('transport-key'))).toMatch(/what we use each turn: ?enough ?taken from stock ?running short/);
  });

  it('a good nothing uses names its stock alone', () => {
    show(cotton(3, 0));
    expect(figures('cotton+wool')).toBe('In stock 3');
  });
});

describe('FR-1111 urgency marks', () => {
  it('yellow when use exceeds haul and the stock covers the gap', () => {
    show(cotton(3, 2));
    expect(row('cotton+wool').getAttribute('data-urgency')).toBe('drawing');
  });

  it('red when the stock will not cover use above haul next turn', () => {
    show(cotton(1, 2));
    expect(row('cotton+wool').getAttribute('data-urgency')).toBe('short');
  });

  it('no mark when haul covers use', () => {
    show(cotton(0, 1));
    expect(figures('cotton+wool')).toBe('In stock 0, uses 2 a turn');
    expect(row('cotton+wool').hasAttribute('data-urgency')).toBe(false);
  });
});

describe('FR-1112 FR-1139 the need line under the slider', () => {
  it('is use / the slider\'s maximum long, full when use is larger, and coloured by the urgency', () => {
    // 4 workers eat 2 grain; grain's slider runs to 4 in the opening
    show(setIndustry(newGame({ seed: 1 }), N1, { workers: { ...NONE, untrained: 4 }, sick: { ...NONE }, training: { ...NONE } }));
    expect((within(row('grain')).getByRole('slider') as HTMLInputElement).max).toBe('4');
    expect(needLine('grain').style.width).toBe('50%');
    expect(needLine('grain').getAttribute('data-urgency')).toBe('covered');
    cleanup();
    show(cotton(1, 2));
    expect(needLine('cotton+wool').style.width).toBe('100%');
    expect(needLine('cotton+wool').getAttribute('data-urgency')).toBe('short');
  });

  it('is empty when nothing is used', () => {
    show(cotton(0, 0));
    expect(needLine('cotton+wool').style.width).toBe('0%');
  });
});
