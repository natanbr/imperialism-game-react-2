// @vitest-environment jsdom
// FR-1061, FR-1063 (roadmap G3, owner feedback 2026-12-09, docs/report/feedback/2026-12-09/03-original-shipyard.png): the
// City's Shipyard popup on the shared unit grid, in the original Shipyard's style: an info panel for the selected ship
// (picture, stats, cost as large pictures with "N (M)", "Building: K" beside the price's place) and a grid of ship
// pictures with − count +, sending the same `setShipyard` Orders, each arrow disabled with the engine's reason. Fleet
// operations leave the popup and the Capital: squadrons are commanded on the map (FR-1062).
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { shipyardGrid } from '@/components/city/unitGrid';
import CapitalModal from '@/components/CapitalModal';
import { newGame } from '@/engine/newGame';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf, setTechnologies, setWarehouse } from '../engine/fixtures';
import { text } from './domText';

const store = () => useGameStore.getState();
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });

function openShipyard(state: GameState) {
  const orders: Record<string, unknown>[] = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true, cityBuilding: 'shipyard' });
  const real = store().submitOrder;
  act(() => useGameStore.setState({ submitOrder: ((o: Record<string, unknown>) => { orders.push(o); return real(o as never); }) as never }));
  const view = render(<CityBuildingModal />);
  return { orders, view, dialog: () => screen.getByRole('dialog', { name: 'Shipyard' }) };
}

const tiles = () => within(screen.getByRole('list', { name: 'Ships' }));
const info = () => screen.getByTestId('unit-info');
const select = (name: string) => act(() => fireEvent.click(tiles().getByRole('button', { name })));
const amount = (key: string) => within(within(info()).getByTestId(`input-${key}`)).getByTestId('input-amount').textContent;
const reasonOf = (button: HTMLElement) => document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent;

describe('FR-1061 the Shipyard on the unit grid', () => {
  it('FR-1061 one tile per ship it builds: merchants, then warships on a map with provinces; the Clipper only with Streamlined Hulls', () => {
    const { view } = openShipyard(continent());
    expect(screen.getByTestId('unit-grid')).toBeTruthy();
    expect(tiles().getAllByRole('listitem').map(li => li.getAttribute('data-testid'))).toEqual(['tile-trader', 'tile-indiaman', 'tile-frigate', 'tile-shipOfTheLine']);
    view.unmount();
    openShipyard(setTechnologies(continent(), N1, 'streamlinedHulls'));
    expect(tiles().getByRole('button', { name: 'Clipper' })).toBeTruthy();
  });

  it('FR-1061 no warships where the world has no provinces (as before)', () => {
    const view = shipyardGrid(game(), nationOf(game(), N1));
    if (game().provinces.length === 0) expect(view.items.map(i => i.key)).toEqual(['trader', 'indiaman']);
    else expect(view.items.map(i => i.key)).toContain('frigate');
  });

  it('FR-1061 a merchant ship\'s info: name, "Merchant ship", Cargo and Firepower, what it does, lumber and fabric as "N (M)", "Building: 0"', () => {
    openShipyard(setWarehouse(continent(), N1, { lumber: 10, fabric: 4 }));
    expect(within(info()).getByRole('heading', { level: 3 }).textContent).toBe('Trader');
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('Merchant ship');
    expect(text(within(info()).getByTestId('unit-stats'))).toBe('Cargo 2 holds Firepower 0 Ready Next turn');
    expect(text(within(info()).getByTestId('unit-description'))).toMatch(/2 cargo holds/);
    expect(amount('lumber')).toBe('4 (10)');
    expect(amount('fabric')).toBe('2 (4)');
    expect(within(info()).queryByTestId('unit-price')).toBeNull();
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Building: 0');
    // the pictures are the large 48 px ones (FR-1056)
    expect(within(info()).getByTestId('input-lumber').querySelector('img')?.getAttribute('width')).toBe('48');
  });

  it('FR-1061 a warship\'s info: Firepower, Range, Armour, Hull, Speed, Sea speed, Landing from WARSHIPS; armaments, lumber, fabric', () => {
    openShipyard(setWarehouse(continent(), N1, { armaments: 5, lumber: 10, fabric: 4 }));
    select('Frigate');
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('Warship, fast');
    expect(text(within(info()).getByTestId('unit-stats'))).toBe('Firepower 3 Range 5 Armour 10 Hull 35 Speed 4 Sea speed 3 zones Landing force 2');
    expect([...info().querySelectorAll('li[data-testid^="input-"]')].map(el => el.getAttribute('data-testid'))).toEqual(['input-armaments', 'input-lumber', 'input-fabric']);
    expect(amount('armaments')).toBe('2 (5)');
    select('Ship-of-the-Line');
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('Warship, battle');
    expect(text(within(info()).getByTestId('unit-stats'))).toContain('Hull 65');
  });

  it('FR-1061 "+" and "−" send setShipyard one up and down; the counts read what is left; "Building: 1"', () => {
    const { orders } = openShipyard(setWarehouse(continent(), N1, { lumber: 10, fabric: 4 }));
    const tile = within(screen.getByTestId('tile-trader'));
    const less = tile.getByRole('button', { name: 'Build one less Trader' }) as HTMLButtonElement;
    expect(less.disabled).toBe(true);
    expect(reasonOf(less)).toBe('None ordered this turn');
    act(() => fireEvent.click(tile.getByRole('button', { name: 'Build one more Trader' })));
    expect(orders.at(-1)).toEqual({ kind: 'setShipyard', nationId: N1, ship: 'trader', count: 1 });
    expect(text(tile.getByTestId('count-trader'))).toBe('1');
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Building: 1');
    expect(amount('lumber')).toBe('4 (6)');
    act(() => fireEvent.click(tile.getByRole('button', { name: 'Build one less Trader' })));
    expect(orders.at(-1)).toEqual({ kind: 'setShipyard', nationId: N1, ship: 'trader', count: 0 });
    expect(amount('lumber')).toBe('4 (10)');
  });

  it('FR-1061 a refused "+" is disabled with the engine\'s reason: the materials short, a missing technology', () => {
    openShipyard(setWarehouse(continent(), N1, { lumber: 3, fabric: 4, armaments: 0 }));
    const more = screen.getByRole('button', { name: 'Build one more Trader' }) as HTMLButtonElement;
    expect(more.disabled).toBe(true);
    expect(reasonOf(more)).toBe('Needs 4 lumber (3 on hand)');
    expect(within(info()).getByTestId('input-lumber').getAttribute('data-short')).toBe('true');
    expect(text(within(info()).getByTestId('unit-refusal'))).toBe('Cannot build one more: Needs 4 lumber (3 on hand)');
    const frigate = screen.getByRole('button', { name: 'Build one more Frigate' });
    expect(reasonOf(frigate)).toBe('Needs 2 armaments (0 on hand), 5 lumber (3 on hand)');
  });

  it('FR-1061 "−" is checked by the engine too: without a home berth (no capital) a warship order is refused both ways', () => {
    const base = setWarehouse(continent(), N1, { armaments: 5, lumber: 10, fabric: 4 });
    const pending = { ...base, nations: base.nations.map(n => n.id === N1 ? { ...n, pendingWarships: { frigate: 1 } } : n) };
    const ok = shipyardGrid(pending, nationOf(pending, N1)).items.find(i => i.key === 'frigate')!;
    expect(ok.ordered).toBe(1);
    expect(ok.less.order).toEqual({ kind: 'setShipyard', nationId: N1, ship: 'frigate', count: 0 });
    expect(ok.more.order).toEqual({ kind: 'setShipyard', nationId: N1, ship: 'frigate', count: 2 });
    const lost = { ...pending, nations: pending.nations.map(n => n.id === N1 ? { ...n, cities: [] } : n) };
    const frigate = shipyardGrid(lost, nationOf(lost, N1)).items.find(i => i.key === 'frigate')!;
    expect(frigate.less).toEqual({ label: 'Build one less Frigate', refusal: 'No home berth: the capital has no coast' });
    expect(frigate.more).toEqual({ label: 'Build one more Frigate', refusal: 'No home berth: the capital has no coast' });
  });

  it('FR-1061 FR-1063 no cash line, no stock line, no Fleet operations or destination coast in the popup', () => {
    const { dialog } = openShipyard(continent());
    expect(within(dialog()).queryByTestId('shipyard-stock')).toBeNull();
    expect(within(dialog()).queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    expect(within(dialog()).queryByLabelText('Destination coast')).toBeNull();
    expect(text(dialog())).not.toMatch(/Treasury|Cash|Labour/);
  });
});

describe('FR-1063 Fleet operations leave the Shipyard', () => {
  it('FR-1063 the Capital\'s Shipyard section keeps its rows, has no Fleet operations and says where squadrons are commanded', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1, isCapitalOpen: true, capitalAt: { section: 'shipyard' } });
    render(<CapitalModal />);
    const yard = within(screen.getByRole('region', { name: 'Shipyard' }));
    expect(yard.getByRole('button', { name: 'Build one more Frigate' })).toBeTruthy();
    expect(yard.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    expect(yard.queryByLabelText('Destination coast')).toBeNull();
    expect(text(yard.getByTestId('fleet-on-map'))).toBe('Squadrons are commanded on the map: click yours there to give it orders.');
  });

  it('FR-1063 the store no longer opens the Capital on the Shipyard for a squadron (FR-698 is gone)', () => {
    expect('openShipyard' in store()).toBe(false);
    expect('capitalOnShipyard' in store()).toBe(false);
  });
});
