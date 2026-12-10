// @vitest-environment jsdom
// G5 and G6 (owner feedback 2026-12-09): the City's University and Trade School popups on the Armoury's unit grid
// (FR-1055, FR-1056): an info panel for the selected item and a grid of tiles with "−", the count and "+". FR-1058 the
// University (setUniversity), FR-1059 the Trade School (trainWorkers, recruitWorkers); FR-1060 the Capital keeps its panels.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { CapitalModal } from '@/components/CapitalModal';
import { freeWorkersOf } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { CityBuildingId } from '@/components/city/cityView';
import { emptyWarehouse, game, N1, nationOf, setIndustry, setTechnologies, setTreasury } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const store = () => useGameStore.getState();

function openPopup(id: CityBuildingId, state: GameState) {
  const orders: Record<string, unknown>[] = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true, cityBuilding: id });
  const real = store().submitOrder;
  act(() => useGameStore.setState({ submitOrder: ((o: Record<string, unknown>) => { orders.push(o); return real(o as never); }) as never }));
  render(<CityBuildingModal />);
  return orders;
}

const dialog = () => screen.getByRole('dialog');
const info = () => within(dialog()).getByTestId('unit-info');
const select = (name: string) => fireEvent.click(within(dialog()).getByRole('button', { name }));
const tile = (name: string) => within(dialog()).getByRole('button', { name }).closest('li')!;
const inputs = (name: string) => {
  select(name);
  return within(within(info()).getByRole('list', { name: 'Cost' })).getAllByRole('listitem').map((li) => li.getAttribute('title'));
};
const amounts = () => within(within(info()).getByRole('list', { name: 'Cost' })).getAllByTestId('input-amount').map((el) => text(el));
const button = (name: string) => within(dialog()).getByRole('button', { name }) as HTMLButtonElement;
const stocked = (paper = 5) => setTreasury(emptyWarehouse(game(), N1, { paper, cannedFood: 3, clothing: 3, furniture: 3 }), N1, 20000);
const experts = (state: GameState) => freeWorkersOf(nationOf(state, N1), 'expert', false);

describe('FR-1058 the University on the unit grid', () => {
  it('FR-1055 FR-1058 the banner, then one tile per civilian it trains in the list "Civilians" (no Driller before Oil Drilling); no stock line, no card', () => {
    openPopup('university', stocked());
    expect(dialog().firstElementChild).toBe(within(dialog()).getByTestId('popup-banner'));
    const list = within(dialog()).getByRole('list', { name: 'Civilians' });
    const tiles = within(list).getAllByRole('listitem').map((li) => li.querySelector('button')!.getAttribute('aria-label'));
    expect(tiles).toEqual(['Prospector', 'Miner', 'Engineer', 'Farmer', 'Rancher', 'Forester']);
    expect(within(list).getAllByRole('listitem')[0].querySelector('img')!.getAttribute('data-art')).toBe('workers/prospector.png');
    expect(within(dialog()).queryByTestId('university-stock')).toBeNull();
    expect(text(dialog())).not.toMatch(/\$20,000|free expert/);
  });

  it('FR-1056 FR-1058 the Engineer\'s info: picture, "Civilian", what it does, "2 (5)" paper and "1 (N)" expert worker, its fee and "Training: 0"', () => {
    const state = stocked();
    openPopup('university', state);
    expect(inputs('Engineer')).toEqual(['Paper: 2 needed, 5 left', `Expert worker: 1 needed, ${experts(state)} left`]);
    expect(amounts()).toEqual(['2 (5)', `1 (${experts(state)})`]);
    expect(text(within(info()).getByRole('heading', { level: 3 }))).toBe('Engineer');
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('Civilian');
    expect(text(within(info()).getByTestId('unit-description'))).toMatch(/rail/i);
    expect(text(within(info()).getByTestId('unit-stats'))).toMatch(/Works on Own land Appears Next turn/);
    expect(text(within(info()).getByTestId('unit-price'))).toBe('$1,000');
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Training: 0');
    expect(within(info()).getByTestId('unit-info-picture').getAttribute('data-art')).toBe('workers/engineer.png');
  });

  it('FR-1058 "+" sends setUniversity one up and "−" one down; paper and the count follow', () => {
    const state = stocked();
    const orders = openPopup('university', state);
    expect(button('Train one less Engineer').disabled).toBe(true);
    fireEvent.click(button('Train one more Engineer'));
    expect(orders).toEqual([{ kind: 'setUniversity', civilianType: 'engineer', nationId: N1, count: 1 }]);
    expect(text(within(tile('Engineer')).getByTestId(/^count-/))).toBe('1');
    expect(amounts()[0]).toBe('2 (3)');
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Training: 1');
    fireEvent.click(button('Train one less Engineer'));
    expect(orders.at(-1)).toEqual({ kind: 'setUniversity', civilianType: 'engineer', nationId: N1, count: 0 });
  });

  it('FR-1058 "+" disabled with the University\'s words: paper, technology', () => {
    openPopup('university', stocked(0));
    expect(button('Train one more Engineer').disabled).toBe(true);
    expect(button('Train one more Engineer').title).toBe('Needs 2 paper (0)');
    expect(button('Train one more Rancher').title).toBe('Needs Feed Grasses');
    select('Engineer');
    expect(text(within(info()).getByTestId('unit-refusal'))).toBe('Cannot train one more: Needs 2 paper (0)');
  });

  it('FR-1078 (owner play-test 2026-12-10) an expert whose labour is committed: the refusal names the 4 labour it needs and the free labour', () => {
    // 1 untrained + 1 expert = 5 labour; 2 paper at the Lumber Mill commit 4, so 1 is free, as the City HUD shows
    const base = setTreasury(emptyWarehouse(game(), N1, { paper: 5, timber: 10 }), N1, 20000);
    const state = setIndustry(base, N1, { workers: { untrained: 1, trained: 0, expert: 1 } });
    openPopup('university', state);
    expect(button('Train one more Engineer').disabled).toBe(false);
    act(() => void store().submitOrder({ kind: 'setProduction', nationId: N1, building: 'lumberMill', output: 'paper', amount: 2 } as never));
    expect(button('Train one more Engineer').disabled).toBe(true);
    expect(button('Train one more Engineer').title).toBe('The expert worker needs 4 free labour (1 free): produce less first');
    // no healthy expert at all keeps the old words
    act(() => useGameStore.setState({ game: setIndustry(store().game!, N1, { workers: { untrained: 1, trained: 0, expert: 0 } }) }));
    expect(button('Train one more Engineer').title).toBe('No expert worker free');
  });

  it('FR-683 FR-1058 the Driller appears with Oil Drilling', () => {
    const state = setTechnologies(stocked(), N1, ...(nationOf(stocked(), N1).technologies ?? []), 'oilDrilling');
    openPopup('university', state);
    expect(within(dialog()).getByRole('button', { name: 'Driller' })).toBeTruthy();
  });
});

describe('FR-1059 the Trade School on the unit grid', () => {
  it('FR-1055 FR-1059 three tiles in the list "Workers": Trained worker, Expert worker, Migrant, with their grade pictures', () => {
    openPopup('tradeSchool', stocked());
    const list = within(dialog()).getByRole('list', { name: 'Workers' });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((li) => li.querySelector('button')!.getAttribute('aria-label'))).toEqual(['Trained worker', 'Expert worker', 'Migrant']);
    expect(items.map((li) => li.querySelector('img')!.getAttribute('data-art'))).toEqual(['worker-icons/trained.png', 'worker-icons/expert.png', 'worker-icons/untrained.png']);
    expect(within(dialog()).queryByTestId('school-untrained')).toBeNull();
  });

  it('FR-1056 FR-1059 a trained worker: an untrained worker and 1 paper as "1 (4)" and "1 (5)", $100, "Training: 0", Labour 2', () => {
    openPopup('tradeSchool', stocked());
    expect(inputs('Trained worker')).toEqual(['Untrained worker: 1 needed, 4 left', 'Paper: 1 needed, 5 left']);
    expect(text(within(info()).getByTestId('unit-price'))).toBe('$100');
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Training: 0');
    expect(text(within(info()).getByTestId('unit-stats'))).toMatch(/Labour 2 a turn/);
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('From an untrained worker');
    expect(inputs('Expert worker')).toEqual(['Trained worker: 1 needed, 2 left', 'Paper: 2 needed, 5 left']);
    expect(text(within(info()).getByTestId('unit-price'))).toBe('$1,000');
  });

  it('FR-1059 Train and Cancel send trainWorkers with delta 1 and -1 under FR-047\'s names', () => {
    const orders = openPopup('tradeSchool', stocked());
    expect(button('Cancel an untrained trainee').disabled).toBe(true);
    fireEvent.click(button('Train an untrained worker'));
    expect(orders).toEqual([{ kind: 'trainWorkers', nationId: N1, from: 'untrained', delta: 1 }]);
    expect(amounts()).toEqual(['1 (3)', '1 (4)']);
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Training: 1');
    fireEvent.click(button('Cancel an untrained trainee'));
    expect(orders.at(-1)).toEqual({ kind: 'trainWorkers', nationId: N1, from: 'untrained', delta: -1 });
    fireEvent.click(button('Train a trained worker'));
    expect(orders.at(-1)).toEqual({ kind: 'trainWorkers', nationId: N1, from: 'trained', delta: 1 });
  });

  it('FR-1059 a migrant: canned food, clothing and furniture "1 (3)", no price, "Arriving: K", the cap; "+" refused at the cap', () => {
    const orders = openPopup('tradeSchool', stocked());
    expect(inputs('Migrant')).toEqual(['Canned Food: 1 needed, 3 left', 'Clothing: 1 needed, 3 left', 'Furniture: 1 needed, 3 left']);
    expect(within(info()).queryByTestId('unit-price')).toBeNull();
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Arriving: 0');
    const cap = store().game.nations[0] && text(within(info()).getByTestId('unit-stats')).match(/This turn 0 of (\d+) migrants/)![1];
    for (let i = 0; i < Number(cap); i++) fireEvent.click(button('Recruit a migrant'));
    expect(orders.filter((o) => o.kind === 'recruitWorkers')).toHaveLength(Number(cap));
    expect(button('Recruit a migrant').disabled).toBe(true);
    expect(button('Recruit a migrant').title).toBe(`No more migrants this turn (${cap} of ${cap})`);
    fireEvent.click(button('Cancel a migrant'));
    expect(orders.at(-1)).toEqual({ kind: 'recruitWorkers', nationId: N1, delta: -1 });
  });

  it('FR-1059 "+" refused with the engine\'s reason: no paper, short goods', () => {
    openPopup('tradeSchool', setTreasury(emptyWarehouse(game(), N1, { paper: 0 }), N1, 20000));
    expect(button('Train an untrained worker').title).toBe('Not enough paper');
    expect(button('Recruit a migrant').title).toBe('Needs 1 canned food, 1 clothing, 1 furniture');
    select('Trained worker');
    expect(text(within(info()).getByTestId('unit-refusal'))).toBe('Cannot train one more: Not enough paper');
  });

  it('FR-1059 review fix: the migrant refusal names only the goods that are short', () => {
    openPopup('tradeSchool', setTreasury(emptyWarehouse(game(), N1, { paper: 5, cannedFood: 3, clothing: 0, furniture: 0 }), N1, 20000));
    expect(button('Recruit a migrant').disabled).toBe(true);
    expect(button('Recruit a migrant').title).toBe('Needs 1 clothing, 1 furniture');
  });
});

describe('FR-1060 the Capital keeps its panels', () => {
  it('FR-1060 the Capital\'s Trade School and University keep their rows (FR-572, FR-683), not the grid', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: stocked(), activeNationId: N1, isCapitalOpen: true });
    render(<CapitalModal />);
    const nav = within(screen.getByRole('navigation', { name: 'Capital sections' }));
    fireEvent.click(nav.getByRole('button', { name: 'Trade School' }));
    expect(within(screen.getByRole('region', { name: 'Trade School' })).getByTestId('school-untrained')).toBeTruthy();
    fireEvent.click(nav.getByRole('button', { name: 'University' }));
    expect(within(screen.getByRole('region', { name: 'University' })).getByTestId('university-stock')).toBeTruthy();
    expect(screen.queryByTestId('unit-grid')).toBeNull();
  });
});
