// @vitest-environment jsdom
// FR-735 (roadmap A3, Imp1's Board of Trade marks a price that moved): beside each Board price that rose or fell since last
// turn, the pack's market/price-up or market/price-down picture, named "Up $5 from $100 last turn"; a price that held, and
// every price on a new game's first turn, has no mark. The store keeps last turn's prices (a UI fact: the engine is untouched),
// clears them for a new game and keeps them through a save.
import { describe, it, expect } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { MarketModal } from '@/components/MarketModal';
import { priceMoveOf } from '@/components/market/boardView';
import { useGameStore } from '@/store/rootStore';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { MaterialType, ResourceType } from '@/types/Resource';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });

function openBoard(game: GameState, lastTurnPrices?: Partial<Record<TradeCommodity, number>>) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, isMarketOpen: true, lastTurnPrices });
  return render(<MarketModal />);
}
const row = (commodity: string) => within(screen.getByRole('dialog')).getByTestId(`trade-row-${commodity}`);

describe('FR-735 priceMoveOf', () => {
  it('names a rise, a fall, and nothing for a held price or no last turn', () => {
    expect(priceMoveOf(105, 100)).toEqual({ direction: 'up', text: 'Up $5 from $100 last turn' });
    expect(priceMoveOf(90, 100)).toEqual({ direction: 'down', text: 'Down $10 from $100 last turn' });
    expect(priceMoveOf(100, 100)).toBeUndefined();
    expect(priceMoveOf(100, undefined)).toBeUndefined();
  });
});

describe('FR-735 the Board marks the prices that moved', () => {
  it('draws price-up beside a risen price, price-down beside a fallen one, nothing beside a held one', () => {
    const game = start();
    const prices = game.market!.prices;
    openBoard(game, {
      ...prices,
      [MaterialType.Steel]: prices[MaterialType.Steel] - 7,
      [ResourceType.Coal]: prices[ResourceType.Coal] + 3,
    });
    const up = within(row(MaterialType.Steel)).getByTestId('price-move');
    expect(up.dataset.direction).toBe('up');
    expect(up.getAttribute('aria-label')).toBe(`Up $7 from $${prices[MaterialType.Steel] - 7} last turn`);
    expect(up.querySelector('img')?.dataset.art).toBe('market/price-up.png');
    const down = within(row(ResourceType.Coal)).getByTestId('price-move');
    expect(down.dataset.direction).toBe('down');
    expect(down.getAttribute('aria-label')).toBe(`Down $3 from $${prices[ResourceType.Coal] + 3} last turn`);
    expect(down.querySelector('img')?.dataset.art).toBe('market/price-down.png');
    expect(within(row(ResourceType.Timber)).queryByTestId('price-move')).toBeNull();
  });

  it("shows no mark on a new game's first turn", () => {
    openBoard(start());
    expect(within(screen.getByRole('dialog')).queryAllByTestId('price-move')).toHaveLength(0);
  });
});

describe("FR-735 the store keeps last turn's prices", () => {
  it('advanceTurn keeps the prices the turn began with, a save keeps them, a new game clears them', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: start(), activeNationId: N1 });
    const before = { ...useGameStore.getState().game.market!.prices };
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().lastTurnPrices).toEqual(before);

    const raw = serializeSave(saveOf(useGameStore.getState()));
    const slot = readSave({ getItem: () => raw });
    expect(slot.kind).toBe('usable');
    if (slot.kind === 'usable') expect(slot.save.lastTurnPrices).toEqual(before);

    act(() => useGameStore.getState().startNewGame({ seed: 2 }));
    expect(useGameStore.getState().lastTurnPrices).toBeUndefined();
  });
});
