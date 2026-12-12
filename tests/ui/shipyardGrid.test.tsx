// @vitest-environment jsdom
// FR-1061, FR-1063 (roadmap G3, owner feedback 2026-12-09, docs/report/feedback/2026-12-09/03-original-shipyard.png): the
// City's Shipyard popup on the shared unit grid, in the original Shipyard's style: an info panel for the selected ship
// (picture, stats, cost as large pictures with "N (M)", "Building: K" beside the price's place) and a grid of ship
// pictures with − count +, sending the same `setShipyard` Orders, each arrow disabled with the engine's reason. Fleet
// operations leave the popup and the Capital: squadrons are commanded on the map (FR-1062).
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { shipyardGrid } from '@/components/city/unitGridView';
import CapitalModal from '@/components/CapitalModal';
import { newGame } from '@/engine/newGame';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import { owns } from '@/engine/orders/queries';
import { game, N1, N2, nationOf, setPair, setTechnologies, setWarehouse } from '../engine/fixtures';
import { frigate } from '../engine/blockadeFixture';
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

// FR-1209: the tiles stand in two groups, Cargo ships and Warships, inside the "Ships" group
const tiles = () => within(screen.getByRole('group', { name: 'Ships' }));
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

  it('FR-1061 no warships where the world has no provinces (as before); the warships where it has them', () => {
    const bare: GameState = { ...game(), provinces: [] };
    expect(shipyardGrid(bare, nationOf(bare, N1)).items.map(i => i.key)).toEqual(['trader', 'indiaman']);
    const provinces = continent();
    expect(provinces.provinces.length).toBeGreaterThan(0);
    expect(shipyardGrid(provinces, nationOf(provinces, N1)).items.map(i => i.key)).toEqual(['trader', 'indiaman', 'frigate', 'shipOfTheLine']);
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

  it('FR-1061 a Clipper still ordered without Streamlined Hulls keeps its tile, its "+" refused "Needs Streamlined Hulls"', () => {
    const base = setWarehouse(continent(), N1, { lumber: 20, fabric: 10 });
    expect(owns(base, N1, 'streamlinedHulls')).toBe(false);
    const state = { ...base, nations: base.nations.map(n => n.id === N1 ? { ...n, merchantMarine: { ...n.merchantMarine, pendingShips: { clipper: 1 } } } : n) };
    openShipyard(state);
    const tile = within(screen.getByTestId('tile-clipper'));
    expect(text(tile.getByTestId('count-clipper'))).toBe('1');
    const more = tile.getByRole('button', { name: 'Build one more Clipper' }) as HTMLButtonElement;
    expect(more.disabled).toBe(true);
    expect(reasonOf(more)).toBe('Needs Streamlined Hulls');
    expect((tile.getByRole('button', { name: 'Build one less Clipper' }) as HTMLButtonElement).disabled).toBe(false);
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

/** Testland at war with Valdoria, with no squadron of its own; Valdoria's Frigate blockades Testland's home port. */
function blockadedWithoutFleet(): GameState {
  const s = setPair(continent(), N1, N2, { war: { since: 1, aggressors: [N2] } });
  return withFleets(s, [frigate(N2, homeApproach(s, N1)!)]);
}

describe('FR-1063 closed ports and sighted squadrons stay in the Shipyard without a squadron of ours', () => {
  it('FR-1063 the Capital\'s Shipyard section and the City\'s Shipyard popup say our ports are closed and name the blockader', () => {
    const state = blockadedWithoutFleet();
    expect(state.fleets.filter(f => f.ownerNationId === N1)).toEqual([]);
    const port = state.provinces.find(p => p.id === homeApproach(state, N1)!.provinceId)!.name;
    const notice = `${port} · Ports closed to embarkation and sea freight.`;
    const sighting = `Valdoria off ${port} · 3 firepower`;

    useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCapitalOpen: true, capitalAt: { section: 'shipyard' } });
    const capital = render(<CapitalModal />);
    const yard = within(screen.getByRole('region', { name: 'Shipyard' }));
    expect(text(yard.getByTestId('closed-ports'))).toBe(notice);
    expect(yard.getByRole('list', { name: 'Sighted squadrons' }).querySelectorAll('li')).toHaveLength(1);
    expect(text(yard.getByRole('list', { name: 'Sighted squadrons' }))).toBe(sighting);
    capital.unmount();

    const { dialog } = openShipyard(state);
    expect(text(within(dialog()).getByTestId('closed-ports'))).toBe(notice);
    expect(text(within(dialog()).getByRole('list', { name: 'Sighted squadrons' }))).toBe(sighting);
  });

  it('FR-1063 neither shows when no port is closed and no rival squadron is out', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1, isCapitalOpen: true, capitalAt: { section: 'shipyard' } });
    const capital = render(<CapitalModal />);
    expect(screen.queryByTestId('closed-ports')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Sighted squadrons' })).toBeNull();
    capital.unmount();
    const { dialog } = openShipyard(continent());
    expect(within(dialog()).queryByTestId('closed-ports')).toBeNull();
    expect(within(dialog()).queryByRole('list', { name: 'Sighted squadrons' })).toBeNull();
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

// FR-1177 (roadmap J1, OC-03): the later ships join the grid and the Capital's rows once their technology is owned.
describe('FR-1177 the later ships at the Shipyard', () => {
  const ALL = ['paddlewheels', 'advancedIronWorking', 'steelArmourPlate', 'marineEngineering', 'improvedRangeFinding', 'streamlinedHulls'];

  it('FR-1177 each ship shows only with its technology, merchants first, then the warships', () => {
    const none = setTechnologies(continent(), N1);
    expect(shipyardGrid(none, nationOf(none, N1)).items.map(i => i.key)).toEqual(['trader', 'indiaman', 'frigate', 'shipOfTheLine']);
    const paddle = setTechnologies(continent(), N1, 'paddlewheels');
    expect(shipyardGrid(paddle, nationOf(paddle, N1)).items.map(i => i.key))
      .toEqual(['trader', 'indiaman', 'paddlewheeler', 'frigate', 'shipOfTheLine', 'raider']);
    const all = setTechnologies(continent(), N1, ...ALL);
    expect(shipyardGrid(all, nationOf(all, N1)).items.map(i => i.key)).toEqual(['trader', 'indiaman', 'clipper', 'paddlewheeler', 'freighter',
      'frigate', 'shipOfTheLine', 'raider', 'ironclad', 'armouredCruiser', 'advancedIronclad', 'battleCruiser', 'dreadnought']);
  });

  it('FR-1177 the Paddlewheeler\'s info: 8 holds; lumber, steel and coal only, as "N (M)"; the pack\'s own picture', () => {
    openShipyard(setWarehouse(setTechnologies(continent(), N1, 'paddlewheels'), N1, { lumber: 10, steel: 1, coal: 12 }));
    select('Paddlewheeler');
    expect(text(within(info()).getByTestId('unit-stats'))).toBe('Cargo 8 holds Firepower 0 Ready Next turn');
    expect([...info().querySelectorAll('li[data-testid^="input-"]')].map(el => el.getAttribute('data-testid'))).toEqual(['input-lumber', 'input-steel', 'input-coal']);
    expect(amount('steel')).toBe('2 (1)');
    expect(amount('coal')).toBe('10 (12)');
    const more = screen.getByRole('button', { name: 'Build one more Paddlewheeler' }) as HTMLButtonElement;
    expect(more.disabled).toBe(true);
    expect(reasonOf(more)).toBe('Needs 2 steel (1 on hand)');
    expect(tiles().getByRole('button', { name: 'Paddlewheeler' }).querySelector('img')?.getAttribute('src')).toMatch(/navy\/paddlewheeler\.png/);
  });

  it('FR-1177 a Dreadnought\'s info: battle class, the manual\'s stats, armaments, steel and coal', () => {
    const { orders } = openShipyard(setWarehouse(setTechnologies(continent(), N1, ...ALL), N1, { armaments: 12, steel: 12, coal: 10 }));
    select('Dreadnought');
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('Warship, battle');
    expect(text(within(info()).getByTestId('unit-stats'))).toBe('Firepower 20 Range 13 Armour 70 Hull 115 Speed 7 Sea speed 5 zones Landing force 12');
    expect([...info().querySelectorAll('li[data-testid^="input-"]')].map(el => el.getAttribute('data-testid'))).toEqual(['input-armaments', 'input-steel', 'input-coal']);
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Build one more Dreadnought' })));
    expect(orders.at(-1)).toEqual({ kind: 'setShipyard', nationId: N1, ship: 'dreadnought', count: 1 });
    select('Battle Cruiser');
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('Warship, fast');
  });

  it('FR-1177 the Capital\'s Shipyard rows list the Paddlewheeler and the Raider only with Paddlewheels', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: setTechnologies(continent(), N1), activeNationId: N1, isCapitalOpen: true, capitalAt: { section: 'shipyard' } });
    const before = render(<CapitalModal />);
    expect(screen.queryByRole('button', { name: 'Build one more Paddlewheeler' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Build one more Raider' })).toBeNull();
    before.unmount();
    const game = setWarehouse(setTechnologies(continent(), N1, 'paddlewheels'), N1, { armaments: 3, lumber: 6, coal: 9 });
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, isCapitalOpen: true, capitalAt: { section: 'shipyard' } });
    render(<CapitalModal />);
    const yard = within(screen.getByRole('region', { name: 'Shipyard' }));
    expect(yard.getByRole('button', { name: 'Build one more Paddlewheeler' })).toBeTruthy();
    expect(text(yard.getByRole('list', { name: 'Warships' }))).toContain('3 armaments · 6 lumber · 10 coal');
    expect(text(yard.getByRole('list', { name: 'Warships' }))).toContain('Needs 10 coal (9 on hand)');
    expect(text(screen.getByRole('region', { name: 'Shipyard' }))).toContain('6 lumber · 2 steel · 10 coal');
  });
});

// FR-1118, FR-1209 (roadmap J16, owner 2026-12-11: the original's Shipyard keeps cargo ships and warships apart)
describe('FR-1209 Cargo ships and Warships apart', () => {
  const ALL = ['paddlewheels', 'advancedIronWorking', 'steelArmourPlate', 'marineEngineering', 'improvedRangeFinding', 'streamlinedHulls'];
  const keysIn = (name: string) => within(tiles().getByRole('list', { name })).getAllByRole('listitem').map(li => li.getAttribute('data-testid'));

  it('FR-1209 the City\'s grid: two headings, each ship under its own', () => {
    openShipyard(setTechnologies(continent(), N1, ...ALL));
    expect(tiles().getAllByRole('heading').map(h => text(h))).toEqual(['Cargo ships', 'Warships']);
    expect(keysIn('Cargo ships')).toEqual(['tile-trader', 'tile-indiaman', 'tile-clipper', 'tile-paddlewheeler', 'tile-freighter']);
    expect(keysIn('Warships')).toEqual(['tile-frigate', 'tile-shipOfTheLine', 'tile-raider', 'tile-ironclad', 'tile-armouredCruiser',
      'tile-advancedIronclad', 'tile-battleCruiser', 'tile-dreadnought']);
    expect(shipyardGrid(continent(), nationOf(continent(), N1)).groups).toEqual([
      { label: 'Cargo ships', keys: ['trader', 'indiaman'] },
      { label: 'Warships', keys: ['frigate', 'shipOfTheLine'] },
    ]);
  });

  it('FR-1209 no Warships group where the world has no provinces', () => {
    const bare: GameState = { ...game(), provinces: [] };
    expect(shipyardGrid(bare, nationOf(bare, N1)).groups).toEqual([{ label: 'Cargo ships', keys: ['trader', 'indiaman'] }]);
  });

  it('FR-1209 the Capital\'s Shipyard rows stand under the same two headings', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1, isCapitalOpen: true, capitalAt: { section: 'shipyard' } });
    render(<CapitalModal />);
    const yard = within(screen.getByRole('region', { name: 'Shipyard' }));
    expect(yard.getAllByRole('heading', { level: 4 }).map(h => text(h))).toEqual(['Cargo ships', 'Warships']);
    expect(yard.getByRole('list', { name: 'Cargo ships' }).textContent).toContain('Trader');
    expect(yard.getByRole('list', { name: 'Cargo ships' }).textContent).not.toContain('Frigate');
    expect(yard.getByRole('list', { name: 'Warships' }).textContent).toContain('Frigate');
  });
});
