// @vitest-environment jsdom
// J2 (OC-04), FR-1133: the Engineer's Construction Options offer the fort's next level with its price and the engine's
// refusal; the capital opens them while its fort can still rise; Tile Info names the fort's guns and its next level.
// Real newGame() continent: Testland's capital 2-9 holds its level-1 fort (FR-203); 7-10 the South-East seat (a Town on
// land edition 5).
import { describe, it, expect, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { HUD } from '@/components/HUD';
import { ConstructionOptionsModal } from '@/components/ConstructionOptionsModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, type Order } from '@/engine';
import { getEngineerActions } from '@/workers/EngineerWorker';
import { fortGunsOf } from '@/engine/army/combat';
import type { GameState } from '@/types/GameState';
import { WorkerType } from '@/types/Workers';
import { put, setTechnologies, setTile, setTreasury, tileAt } from '../engine/fixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();
afterEach(cleanup);

const N1 = 'nation-1';
const CAPITAL = '2-9';
const SEAT = '7-10';
const engineerId = (state: GameState) =>
  state.map.tiles.flat().flatMap((t) => t.workers).find((w) => w.nationId === N1 && w.type === WorkerType.Engineer)!.id;

let submitted: Order[] = [];

function showOptions(state: GameState, tileId: string) {
  const id = engineerId(state);
  const placed = tileId === CAPITAL ? state : put(state, id, tileId);
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: placed, activeNationId: N1 });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => (submitted.push(order), submitOrder(order)) });
  render(<ConstructionOptionsModal />);
  act(() => useGameStore.getState().openConstructionModal(tileId, id));
  return screen.getByRole('dialog', { name: 'Construction Options' });
}

function offer(name: string | RegExp, root: HTMLElement) {
  const button = within(root).getByRole('button', { name });
  const row = button.closest('[data-testid="job-offer"]') as HTMLElement;
  const price = row.querySelector('[data-testid="job-price"]');
  const reason = row.querySelector('[data-testid="job-reason"]');
  return { button, price: price ? text(price) : '', reason: reason ? text(reason) : '' };
}
const isOff = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true';

const continent = () => setTreasury(newGame({ seed: 1, world: 'continent' }), N1, 50_000);
const towns = () => setTreasury(newGame({ seed: 1, world: 'continent', landEdition: 5 }), N1, 50_000);

describe('FR-1133 Construction Options show the fort\'s next level', () => {
  it('FR-1133 the capital opens Construction Options for its engineer: "Upgrade Fort to level 2", $7,500, "Needs Bessemer Converter."', () => {
    const s = continent();
    const engineer = tileAt(s, CAPITAL).workers.find((w) => w.type === WorkerType.Engineer)!;
    expect(getEngineerActions(tileAt(s, CAPITAL), s.map, engineer)).toEqual({ type: 'open-construct-modal' });
    const dialog = showOptions(s, CAPITAL);
    const fort = offer('Upgrade Fort to level 2', dialog);
    expect([isOff(fort.button), fort.price, fort.reason]).toEqual([true, '$7,500, 3 turns', 'Needs Bessemer Converter.']);
    fireEvent.click(fort.button);
    expect(submitted).toEqual([]);
  });

  it('FR-1133 with the Bessemer Converter the upgrade is enabled and asks before it spends $7,500', () => {
    const dialog = showOptions(setTechnologies(continent(), N1, 'bessemerConverter'), CAPITAL);
    const fort = offer('Upgrade Fort to level 2', dialog);
    expect([isOff(fort.button), fort.price, fort.reason]).toEqual([false, '$7,500, 3 turns', '']);
    fireEvent.click(fort.button);
    expect(useGameStore.getState().pendingSpend).toMatchObject({ price: 7500, order: { kind: 'startConstruction', tileId: CAPITAL, structure: 'fort' } });
  });

  it('FR-1133 level 3: $10,000 and "Needs Large Artillery."; at level 3 "The fort here is at level 3, the highest."', () => {
    const two = setTile(setTechnologies(continent(), N1, 'bessemerConverter'), CAPITAL, { fortLevel: 2 });
    const fort = offer('Upgrade Fort to level 3', showOptions(two, CAPITAL));
    expect([isOff(fort.button), fort.price, fort.reason]).toEqual([true, '$10,000, 3 turns', 'Needs Large Artillery.']);
    cleanup();
    // a town of a level-3 province: the fort's line gives its reason
    const top = setTile(towns(), SEAT, { fortLevel: 3 });
    const maxed = offer(/Fort/, showOptions(top, SEAT));
    expect([isOff(maxed.button), maxed.reason]).toEqual([true, 'The fort here is at level 3, the highest.']);
  });

  it('FR-1133 a town without a fort still offers "Build Fort" for $5,000; a fortified one its upgrade', () => {
    const fort = offer('Build Fort', showOptions(towns(), SEAT));
    expect([isOff(fort.button), fort.price, fort.reason]).toEqual([false, '$5,000, 3 turns', '']);
    cleanup();
    const up = offer('Upgrade Fort to level 2', showOptions(setTile(towns(), SEAT, { fortLevel: 1 }), SEAT));
    expect([isOff(up.button), up.reason]).toEqual([true, 'Needs Bessemer Converter.']);
  });

  it('FR-1133 a capital at level 3 opens nothing (the click reaches the rail orders, FR-378)', () => {
    const s = setTile(continent(), CAPITAL, { fortLevel: 3 });
    const engineer = tileAt(s, CAPITAL).workers.find((w) => w.type === WorkerType.Engineer)!;
    expect(getEngineerActions(tileAt(s, CAPITAL), s.map, engineer)).toBeNull();
  });
});

describe('FR-1133 Tile Info names the fort\'s guns and next level', () => {
  const showTile = (state: GameState, tileId: string) => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, selectedTileId: tileId });
    return render(<HUD />);
  };

  it('FR-1133 the capital: "Fort: level 1" and "1 free fort gun. Next: level 2, $7,500, needs Bessemer Converter."', () => {
    showTile(continent(), CAPITAL);
    const info = screen.getByTestId('tile-info');
    expect(text(within(info).getByTestId('tile-fort'))).toBe('Fort: level 1');
    expect(text(within(info).getByTestId('tile-fort-next'))).toBe('1 free fort gun. Next: level 2, $7,500, needs Bessemer Converter.');
  });

  it('FR-1133 level 3: "3 free fort guns. Level 3 is the highest."', () => {
    showTile(setTile(continent(), CAPITAL, { fortLevel: 3 }), CAPITAL);
    expect(text(within(screen.getByTestId('tile-info')).getByTestId('tile-fort-next'))).toBe('3 free fort guns. Level 3 is the highest.');
  });

  it('FR-1133 FR-1131 the free guns are the province\'s fort\'s, as a battle fields them: a level-1 tile in a level-3 province reads "3 free fort guns"', () => {
    const base = continent();
    const capital = tileAt(base, CAPITAL);
    const sibling = base.provinces.find((p) => p.id === capital.provinceId)!.tileIds.find((id) => id !== CAPITAL)!;
    const s = setTile(base, sibling, { fortLevel: 3 });
    expect(fortGunsOf(s, capital.provinceId!)).toHaveLength(3);
    showTile(s, CAPITAL);
    const info = screen.getByTestId('tile-info');
    expect(text(within(info).getByTestId('tile-fort'))).toBe('Fort: level 1');
    expect(text(within(info).getByTestId('tile-fort-next'))).toBe('3 free fort guns. Level 3 is the highest.');
  });

  it('FR-1133 the right pane\'s engineer offer (FR-1302) reads "Construct Fort L2" on the capital', () => {
    const s = continent();
    useGameStore.setState({ ...useGameStore.getInitialState(), game: s, activeNationId: N1, selectedTileId: CAPITAL, selectedWorkerId: engineerId(s) });
    render(<HUD />);
    const button = within(screen.getByTestId('civilian-orders')).getByRole('button', { name: 'Construct Fort L2' });
    expect(text(button.closest('[data-testid="job-offer"]') as HTMLElement)).toContain('Needs Bessemer Converter.');
  });
});
