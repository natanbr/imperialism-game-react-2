// @vitest-environment jsdom
// G7 (owner feedback 2026-12-09, original Warehouse `07`): FR-1064 the Warehouse on the City popups' banner, FR-1065 its
// goods in sections by production chain (48 px pictures, small names, prominent counts), FR-1066 the source notes moved
// from the Warehouse to the Diplomacy screen (the Foreign Office). FR-606's and FR-644's cases are re-homed here.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { WarehouseModal } from '@/components/WarehouseModal';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { CapitalModal } from '@/components/CapitalModal';
import { CityView } from '@/components/city/CityView';
import { GoodsAbroad } from '@/components/diplomacy/GoodsAbroad';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from '@/types/Resource';
import { artFileOf, goodsArt } from '@/components/art/inkArt';
import { emptyWarehouse, game, N1, N2, setTile, T } from '../engine/fixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const ROOT = join(__dirname, '../..');

function show(state: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...ui });
}

const warehouse = () => screen.getByRole('dialog', { name: 'Warehouse' });

describe('FR-1064 the Warehouse on the City popups\' banner', () => {
  it('FR-1064 the banner is the popup\'s first part: the warehouse picture at 48 px, the title "Warehouse", the Close ×; no level, upgrade, cash or labour', () => {
    show(emptyWarehouse(game(), N1, { cannedFood: 12 }), { isWarehouseOpen: true });
    render(<WarehouseModal />);
    const d = warehouse();
    const banner = within(d).getByTestId('popup-banner');
    expect(d.firstElementChild).toBe(banner);
    expect(banner.querySelector('h2')?.textContent).toBe('Warehouse');
    const picture = banner.querySelector('img[data-art]')!;
    expect(picture.getAttribute('data-art')).toBe('buildings/warehouse.png');
    expect(picture.getAttribute('width')).toBe('48');
    expect(within(banner).queryByTestId('popup-level')).toBeNull();
    expect(within(banner).queryByRole('button', { name: /Upgrade/ })).toBeNull();
    expect(d.querySelectorAll('h2, h3')).toHaveLength(1);
    expect(text(d)).not.toMatch(/Cash|Treasury|\$|Labour/);
    fireEvent.click(within(banner).getByRole('button', { name: 'Close Warehouse' }));
    expect(useGameStore.getState().isWarehouseOpen).toBe(false);
  });

  it('FR-1064 one Warehouse: the City\'s Warehouse picture and the Capital\'s Warehouse button open this popup', () => {
    show(game(), { isCityOpen: true });
    const city = render(<><CityView /><WarehouseModal /></>);
    fireEvent.click(screen.getByTestId('city-warehouse'));
    expect(within(warehouse()).getByTestId('popup-banner')).toBeTruthy();
    city.unmount();
    act(() => show(game(), { isCapitalOpen: true }));
    render(<><CapitalModal /><WarehouseModal /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Warehouse' }));
    expect(within(warehouse()).getByTestId('popup-banner')).toBeTruthy();
    expect(within(warehouse()).getAllByTestId(/^stock-/)).toHaveLength(21);
  });
});

/** Each chain's resources, materials and finished goods, as the original's Warehouse stands them. */
const CHAINS: [string, WarehouseCommodities[], WarehouseCommodities[], WarehouseCommodities[]][] = [
  ['Cloth', [ResourceType.Cotton, ResourceType.Wool], [MaterialType.Fabric], [GoodsType.Clothing]],
  ['Wood', [ResourceType.Timber], [MaterialType.Lumber, MaterialType.Paper], [GoodsType.Furniture]],
  ['Metal', [ResourceType.IronOre, ResourceType.Coal], [MaterialType.Steel], [GoodsType.Hardware, GoodsType.Armaments]],
  ['Food', [ResourceType.Grain, ResourceType.Fruit, ResourceType.Fish, ResourceType.Livestock], [MaterialType.CannedFood], []],
  ['Oil', [ResourceType.Oil], [MaterialType.Fuel], []],
  ['Horses', [ResourceType.Horses], [], []],
];

describe('FR-1065 the goods in sections by production chain, like the original', () => {
  it('FR-1065 six regions in the original\'s order, resources at the left, materials in the middle, finished goods at the right; every commodity once, gold and gems never', () => {
    show(emptyWarehouse(game(), N1, { cannedFood: 12, ironOre: 3, furniture: 1 }), { isWarehouseOpen: true });
    render(<WarehouseModal />);
    const d = warehouse();
    expect(within(d).getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(CHAINS.map(([name]) => name));
    for (const [name, resources, materials, goods] of CHAINS) {
      const region = within(d).getByRole('region', { name });
      const stage = (s: string) => [...region.querySelectorAll(`[data-stage="${s}"] [data-testid^="stock-"]`)].map((el) => el.getAttribute('data-testid')!.slice(6));
      expect([stage('resources'), stage('materials'), stage('goods')], name).toEqual([resources, materials, goods]);
    }
    const rows = within(d).getAllByTestId(/^stock-/);
    expect(rows).toHaveLength(Object.values(ResourceType).length - 2 + Object.values(MaterialType).length + Object.values(GoodsType).length);
    expect(screen.queryByTestId('stock-gold')).toBeNull();
    expect(screen.queryByTestId('stock-gems')).toBeNull();
    expect(text(screen.getByTestId('stock-cannedFood'))).toBe('Canned Food 12');
    expect(text(screen.getByTestId('stock-ironOre'))).toBe('Iron Ore 3');
    expect(text(screen.getByTestId('stock-furniture'))).toBe('Furniture 1');
    expect(text(screen.getByTestId('stock-wool'))).toBe('Wool 0');
    for (const row of rows) expect(text(row)).not.toMatch(/[a-z][A-Z]/); // no camelCase key on screen
  });

  it('FR-1065 each commodity: its goods picture at 48 px (decorative, not on the text line), the name small beside it, the count prominent', () => {
    show(emptyWarehouse(game(), N1, { cannedFood: 12 }), { isWarehouseOpen: true });
    render(<WarehouseModal />);
    for (const row of screen.getAllByTestId(/^stock-/)) {
      const key = row.getAttribute('data-testid')!.slice(6) as WarehouseCommodities;
      const pictures = [...row.querySelectorAll('img')];
      expect(pictures.map((img) => img.getAttribute('data-art')), key).toEqual([artFileOf(goodsArt(key))]);
      expect(pictures[0].getAttribute('alt'), key).toBe('');
      expect(pictures[0].getAttribute('width'), key).toBe('48');
      expect(pictures[0].hasAttribute('data-art-inline'), key).toBe(false);
      expect(row.querySelector('[data-part="name"]'), key).not.toBeNull();
      expect(row.querySelector('[data-part="count"]'), key).not.toBeNull();
    }
    const css = readFileSync(join(ROOT, 'src/app/components/WarehouseModal.module.css'), 'utf8');
    const rule = (name: string) => css.match(new RegExp(`\\.${name} \\{[^}]*\\}`))![0];
    expect(rule('name')).toMatch(/font-size:\s*var\(--font-size-sm\)/);
    const count = rule('count');
    expect(Number(count.match(/font-size:\s*(\d+)px/)![1])).toBeGreaterThanOrEqual(20);
    expect(count).toMatch(/font-weight:\s*700/);
    expect(count).toMatch(/tabular-nums/);
  });

  it('FR-1065 FR-1066 no source note in the Warehouse any more, whatever the stock or the source', () => {
    const islands = newGame({ seed: 1, world: 'two-islands' });
    show(islands, { isWarehouseOpen: true });
    render(<WarehouseModal />);
    expect(text(warehouse())).not.toMatch(/No known|sells this|consulate|seller/);
    expect(text(screen.getByTestId('stock-wool'))).toMatch(/^Wool \d+$/);
  });
});

const supply = (key: string) => text(screen.getByTestId(`supply-${key}`));
const abroad = () => screen.getByRole('region', { name: 'Goods from abroad' });

describe('FR-1066 the source notes in the Foreign Office (Diplomacy)', () => {
  it('FR-1066 FR-1070 FR-606 the notes stand in the Information band, under the world map, each with the good, its stock and FR-606\'s words', () => {
    const islands = newGame({ seed: 1, world: 'two-islands' });
    // Starting Wool, and saved Fish, Oil and Fuel (FR-606), with Oil Drilling
    const state = { ...islands, nations: islands.nations.map(n => n.id === N1 ? {
      ...n, technologies: ['oilDrilling' as const], warehouse: { ...n.warehouse, fish: 3, oil: 2, fuel: 1 },
    } : n) };
    show(state, { isDiplomacyOpen: true });
    render(<DiplomacyModal />);
    const region = abroad();
    const dialog = screen.getByRole('dialog', { name: /Diplomacy/ });
    const map = within(dialog).getByRole('group', { name: 'Information map' });
    // After the map, inside the selected country's Information band (FR-1070)
    expect(map.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const band = within(dialog).getAllByRole('tabpanel').find((panel) => panel.dataset.testid?.startsWith('country-'));
    expect(band?.contains(region)).toBe(true);
    const wool = state.nations[0].warehouse.wool;
    for (const [key, name, held, source] of [
      ['wool', 'Wool', String(wool), 'World market sells this'],
      ['oil', 'Oil', '2', 'No known supply'], ['fuel', 'Fuel', '1', 'World market sells this'], ['horses', 'Horses', '0', 'World market sells this'],
    ]) {
      expect(supply(key), key).toBe(`${name} ${held} held No known local source · ${source}`);
      expect(screen.getByTestId(`supply-${key}`).querySelector('img')?.getAttribute('data-art'), key).toBe(artFileOf(goodsArt(key as WarehouseCommodities)));
    }
    // FR-616: the coastal capital fishes, so Fish has no note, while the region still lists the others
    expect(screen.queryByTestId('supply-fish')).toBeNull();
    expect(within(region).getAllByTestId(/^supply-/).map((row) => row.getAttribute('data-testid'))).toEqual(['supply-wool', 'supply-oil', 'supply-fuel', 'supply-horses']);
  });

  it('FR-1066 FR-563 FR-644 the continent\'s notes: Wool from another power; the notes follow the map and the active nation', () => {
    show(newGame({ seed: 1, world: 'continent' }), { isDiplomacyOpen: true });
    const continent = render(<DiplomacyModal />);
    expect(abroad()).toBeTruthy();
    expect(supply('wool')).toMatch(/^Wool \d+ held/);
    expect(supply('wool')).toContain('No known local source · Another power may sell this');
    // Horses have a known local source on the continent: no Horses note
    expect(screen.queryByTestId('supply-horses')).toBeNull();
    continent.unmount();
    render(<DiplomacyModal />);
    const oil = { type: ResourceType.Oil, level: 1 };
    const hidden = setTile(game(), T.orchard1, { resource: { ...oil, discovered: false } });
    act(() => show(hidden, { isDiplomacyOpen: true }));
    expect(supply('oil')).toContain('No known local source');
    const known = setTile(hidden, T.orchard1, { resource: { ...oil, discovered: true } });
    act(() => show(known, { isDiplomacyOpen: true }));
    expect(screen.queryByTestId('supply-oil')).toBeNull();
    act(() => show(known, { isDiplomacyOpen: true, activeNationId: N2 }));
    expect(supply('oil')).toContain('No known local source');
  });

  it('FR-1066 no note, no region', () => {
    render(<GoodsAbroad notes={[]} />);
    expect(screen.queryByRole('region', { name: 'Goods from abroad' })).toBeNull();
  });
});
