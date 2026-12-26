// @vitest-environment jsdom
// M11 (NR-032), the art pack in the dialogs, the HUD and the tile info panel; every picture decorative (alt ""), every name,
// title and text unchanged (FR-336).
// FR-333 (Q73): each production card's head shows its building before the name; the Transport panel's heading the
// railyard; the Labour panel's "Trade School" and "Capitol" headings their buildings; the Capital dialog's title the
// capitol (in place of GiCapitol) and its buttons Warehouse, Armoury and the disabled Technology their buildings; Trade
// and Diplomacy keep their Game Icons.
// FR-334: the HUD's Capital, Warehouse and Transport buttons show the capitol, the warehouse and the railyard; the
// Construction options' title the engineer and its Build Depot and Build Port buttons the depot and the port; every other
// HUD glyph stays a Game Icon (FR-335). The Transportation of Commodities popup's title shows the railyard, as the HUD
// button that opens it (FR-335 removes the Game Icon it had).
// FR-332: the tile info panel's civilians show their figures (in place of the Game Icons) and its Prospect button the
// prospector; FR-331: its Resource line the goods picture of a known resource (Q75).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render, screen, within } from '@testing-library/react';
import { ArmouryModal } from '@/components/ArmouryModal';
import { CapitalModal } from '@/components/CapitalModal';
import { MarketModal } from '@/components/MarketModal';
import { WarehouseModal } from '@/components/WarehouseModal';
import capitalStyles from '@/components/capital/Capital.module.css';
import { ConstructionOptionsModal } from '@/components/ConstructionOptionsModal';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { CivilianOrders } from '@/components/HUD/orders/CivilianOrders';
import { EndTurnButton } from '@/components/HUD/EndTurnButton';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { artFileOf, buildingArt, civilianArt } from '@/components/art/inkArt';
import { BUILDING_TEXT } from '@/components/gameText';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import type { BuildingType } from '@/types/Industry';
import { WorkerType } from '@/types/Workers';
import { tileAt } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';
import { CenterButton } from '@/components/HUD/PaneButtons';
import { PaneRows } from './pane';

failOnActWarnings();

const N1 = 'nation-1';
const continent = (): GameState => newGame({ seed: 1, world: 'continent' });
const show = (game: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) =>
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, ...ui });

/** The pack files of the pictures inside an element, in document order. */
const art = (el: Element) => [...el.querySelectorAll('img')].map((img) => img.getAttribute('data-art'));
/** The Game Icons inside an element. */
const icons = (el: Element) => [...el.querySelectorAll('svg[data-icon]')].map((svg) => svg.getAttribute('data-icon'));
/** Every picture inside is decorative. */
const allDecorative = (el: Element) => [...el.querySelectorAll('img')].every((img) => img.getAttribute('alt') === '');

describe('FR-333 the capital\'s buildings', () => {
  it("FR-333 each production card's head shows its building's picture before the name, decorative", () => {
    const s = continent();
    s.nations[0].technologies = ['oilDrilling'];
    show(s, { isCapitalOpen: true });
    render(<CapitalModal />);
    const cards = screen.getAllByTestId(/^building-/);
    expect(cards.length).toBe(8);
    for (const card of cards) {
      const building = card.getAttribute('data-testid')!.replace('building-', '') as BuildingType;
      const head = within(card).getByRole('heading', { level: 3 });
      expect(head.firstElementChild?.tagName.toLowerCase(), building).toBe('img');
      expect(art(head), building).toEqual([artFileOf(buildingArt(building))]);
      expect(allDecorative(head), building).toBe(true);
      expect(text(head), building).toBe(BUILDING_TEXT[building]);
      // The card keeps its name
      expect(card.getAttribute('aria-label'), building).toBe(BUILDING_TEXT[building]);
    }
    expect(art(within(screen.getByTestId('building-refinery')).getByRole('heading', { level: 3 }))).toEqual(['buildings/oil-refinery.png']);
    expect(art(within(screen.getByTestId('building-steelMill')).getByRole('heading', { level: 3 }))).toEqual(['buildings/steel-mill.png']);
  });

  // Re-targeted by M18c FR-572: the Capitol heading is gone (its section merged into the Trade School); the capitol now
  // stands before the Trade School's migrant line
  it('FR-333 FR-572 the Transport panel shows the railyard, the Trade School heading its building, its migrant line the capitol', () => {
    show(continent(), { isCapitalOpen: true });
    render(<CapitalModal />);
    // FR-565: Trade School is a section of its own (h3), shown one at a time; `hidden: true` finds it closed
    const transport = within(screen.getByTestId('freight-cars')).getByRole('heading', { level: 3, hidden: true });
    expect(art(transport)).toEqual(['buildings/railyard.png']);
    expect(text(transport)).toBe('Transport');
    const schoolRegion = screen.getByRole('region', { name: 'Trade School', hidden: true });
    const school = within(schoolRegion).getByRole('heading', { level: 3, hidden: true });
    expect(text(school)).toBe('Trade School');
    expect(art(school)).toEqual(['buildings/trade-school.png']);
    expect(screen.queryByRole('region', { name: 'Capitol', hidden: true })).toBeNull();
    expect(art(within(schoolRegion).getByTestId('school-migrant')).slice(0, 1)).toEqual(['buildings/capitol.png']);
    expect(allDecorative(schoolRegion)).toBe(true);
    expect(allDecorative(screen.getByTestId('labour-panel'))).toBe(true);
  });

  it("FR-333 the Capital dialog's title shows the capitol; Warehouse, Armoury and Technology their buildings; Trade and Diplomacy their interface icons (FR-664)", () => {
    show(continent(), { isCapitalOpen: true });
    render(<CapitalModal />);
    const dialog = screen.getByRole('dialog', { name: 'Capital — Testland' });
    const title = within(dialog).getByRole('heading', { level: 2 });
    // FR-1300: the capitol is the one card banner's picture, before the title
    const picture = within(dialog).getByTestId('popup-banner').firstElementChild;
    expect(picture?.tagName.toLowerCase()).toBe('img');
    expect(picture?.getAttribute('data-art')).toBe('buildings/capitol.png');
    expect(art(title)).toEqual([]);
    expect(icons(title)).toEqual([]);
    expect(text(title)).toBe('Capital — Testland');
    const button = (name: string) => within(dialog).getByRole('button', { name });
    expect([art(button('Warehouse')), icons(button('Warehouse'))]).toEqual([['buildings/warehouse.png'], []]);
    expect([art(button('Armoury')), icons(button('Armoury'))]).toEqual([['buildings/armory.png'], []]);
    expect([art(button('Technology')), icons(button('Technology'))]).toEqual([['buildings/university.png'], []]);
    expect((button('Technology') as HTMLButtonElement).disabled).toBe(false);
    expect(button('Technology').getAttribute('aria-haspopup')).toBe('dialog');
    // FR-664 (was FR-335's Game Icons GiScales and GiScrollUnfurled)
    expect([art(button('Trade')), icons(button('Trade'))]).toEqual([['ui/market.png'], []]);
    expect([art(button('Diplomacy')), icons(button('Diplomacy'))]).toEqual([['ui/diplomacy.png'], []]);
    expect(allDecorative(dialog)).toBe(true);
  });
});

describe('FR-334 HUD and dialog titles', () => {
  it('FR-334 FR-664 FR-1402 the pane\'s screen buttons show their buildings or interface icons, all frames of the one interface sheet', () => {
    show(continent());
    render(<><PaneRows /><CenterButton /><EndTurnButton /></>);
    const button = (name: string | RegExp) => screen.getByRole('button', { name });
    expect(['Transportation of Commodities', 'City', 'Open Market', 'Diplomacy', 'Game', 'Center', 'Advance Turn'].map((name) => [art(button(name)), icons(button(name))])).toEqual([
      [['buildings/railyard.png'], []], [['buildings/capitol.png'], []], [['ui/market.png'], []], [['ui/diplomacy.png'], []],
      [['ui/new-game.png'], []], [['ui/center.png'], []], [['ui/advance-turn.png'], []],
    ]);
    for (const img of screen.getAllByRole('button').flatMap((b) => [...b.querySelectorAll('img')])) {
      expect(img.getAttribute('src'), img.getAttribute('data-art') ?? '').toBe('/assets/map-atlases/ui-icons.webp');
      expect(img.getAttribute('alt')).toBe('');
    }
  });

  it("FR-334 Construction Options: the title shows the engineer, Build Depot the depot and Build Port the port; the names stay", () => {
    // 3-1 is a coastal timber tile of Testland: a port site, so both buttons show
    show(continent(), { isConstructionModalOpen: true, constructionModalTileId: '3-1', constructionModalWorkerId: 'worker-nation-1-7' });
    render(<ConstructionOptionsModal />);
    const dialog = screen.getByRole('dialog', { name: 'Construction Options' });
    const title = within(dialog).getByRole('heading', { level: 2 });
    // FR-1300: the engineer is the one card banner's picture, before the title
    const banner = within(dialog).getByTestId('popup-banner');
    expect(art(banner)).toEqual([artFileOf(civilianArt(WorkerType.Engineer))]);
    expect(art(banner)).toEqual(['workers/engineer.png']);
    expect(icons(title)).toEqual([]);
    expect(text(title)).toBe('Construction Options');
    expect(art(within(dialog).getByRole('button', { name: 'Build Depot' }))).toEqual(['infrastructure/depot.png']);
    expect(art(within(dialog).getByRole('button', { name: 'Build Port' }))).toEqual(['infrastructure/port.png']);
    expect(art(within(dialog).getByRole('button', { name: 'Cancel' }))).toEqual([]);
    expect(allDecorative(dialog)).toBe(true);
  });

  it('FR-334 FR-335 the Transportation of Commodities popup\'s title shows the railyard, as its HUD button', () => {
    show(continent());
    render(<TransportAllocationModal capacity={4} onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'Transportation of Commodities' });
    // Re-recorded by FR-1086: the title is the City banner's h2, the railyard picture the banner's (was inside an h3)
    const banner = within(dialog).getByTestId('popup-banner');
    const title = within(banner).getByRole('heading', { level: 2 });
    expect(art(banner).slice(0, 1)).toEqual(['buildings/railyard.png']);
    expect(icons(banner)).toEqual([]);
    expect(text(title)).toBe('Transportation of Commodities');
  });
});

describe('FR-331 FR-332 the tile info panel', () => {
  it("FR-332 the capital's civilians each show their figure, decorative, the list's texts unchanged", () => {
    const s = continent();
    show(s, { selectedTileId: '2-9' });
    render(<TileInfoPanel selectedTile={tileAt(s, '2-9')} />);
    const items = within(screen.getByTestId('tile-info')).getAllByRole('listitem');
    expect(items).toHaveLength(7);
    for (const [i, worker] of tileAt(s, '2-9').workers.entries()) {
      // FR-665: the state mark (the pack's pennant, boots or pick and shovel) first, then the figure
      expect(art(items[i]), worker.type).toEqual([`status/worker-${worker.status}.png`, artFileOf(civilianArt(worker.type))]);
      expect(icons(items[i]), worker.type).toEqual([]);
      expect(items[i].textContent, worker.type).toContain(worker.type);
    }
    expect(art(items[0])).toEqual(['status/worker-available.png', 'workers/prospector.png']);
    expect(allDecorative(screen.getByTestId('tile-info'))).toBe(true);
  });

  it("FR-332 the selected prospector's Prospect button shows the prospector, its name stays \"Prospect\"", () => {
    const s = continent();
    const prospector = tileAt(s, '2-9').workers.find((w) => w.type === WorkerType.Prospector)!;
    // Barren hills with hidden coal: a prospecting site
    const hills = { ...tileAt(s, '5-2'), workers: [{ ...prospector, assignedTileId: '5-2' }] };
    const moved = { ...s, map: { ...s.map, tiles: s.map.tiles.map((row) => row.map((t) => (t.id === '5-2' ? hills : t.id === '2-9' ? { ...t, workers: t.workers.filter((w) => w.id !== prospector.id) } : t))) } };
    show(moved, { selectedTileId: '5-2', selectedWorkerId: prospector.id });
    // FR-1302: the civilian's offers sit in the right pane's civilian orders, Tile Info keeps the tile's lines
    render(<><CivilianOrders workerId={prospector.id} /><TileInfoPanel selectedTile={hills} /></>);
    const prospect = within(screen.getByTestId('civilian-orders')).getByRole('button', { name: 'Prospect' });
    expect(art(prospect)).toEqual(['workers/prospector.png']);
    expect(icons(prospect)).toEqual([]);
    expect(prospect.querySelector('img')?.getAttribute('alt')).toBe('');
    // The hidden coal is not named, and has no picture (FR-095)
    const resource = within(screen.getByTestId('tile-info')).getByText('Resource:').parentElement!;
    expect(text(resource)).toBe('Resource: Not yet prospected');
    expect(art(resource)).toEqual([]);
  });

  it("FR-331 the Resource line shows a known resource's goods picture; none without a resource", () => {
    const s = continent();
    show(s, { selectedTileId: '3-9' });
    const { unmount } = render(<TileInfoPanel selectedTile={tileAt(s, '3-9')} />);
    let resource = within(screen.getByTestId('tile-info')).getByText('Resource:').parentElement!;
    expect(art(resource)).toEqual(['goods/grain.png']);
    expect(resource.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(text(resource)).toBe('Resource: Grain (L1)');
    unmount();

    render(<TileInfoPanel selectedTile={tileAt(s, '2-9')} />);
    resource = within(screen.getByTestId('tile-info')).getByText('Resource:').parentElement!;
    expect(art(resource)).toEqual([]);
    expect(text(resource)).toBe('Resource: None');
  });
});

// QA fix round (M11). FR-352: the capital's building pictures at 30 px in the card heads and the section headings, each
// output name on one line. FR-354: no space character between an inline picture and its label (Arial kerns " A" by
// 0.9 px, so "Armaments" began left of the other names); the picture's margin is the gap. FR-349: the HUD's full-width
// buttons and the dialogs' titles start with their icon, then the label, with no space between.
describe('FR-352 FR-354 FR-349 the QA fix round in the lists, the capital and the HUD', () => {
  /** The text right after each inline picture (or Game Icon) inside `el` that begins with a space: none expected. */
  const spaceAfterArt = (el: Element) =>
    [...el.querySelectorAll('img[data-art-inline], svg[data-icon]')]
      .map((art) => ({ art: art.getAttribute('data-art') ?? art.getAttribute('data-icon'), next: art.nextSibling }))
      .filter(({ next }) => next?.nodeType === 3 && /^\s/.test(next.textContent ?? ''))
      .map(({ art, next }) => `${art}:"${next!.textContent}"`);

  // FR-565 replaces the 30 px of the card heads with 44 px (tests/ui/capitalSections.test.tsx); the section headings keep 30 px
  // Re-recorded by M18c FR-572: old 10 headings with the Capitol's; it merged into the Trade School, so 9
  it("FR-352 each card head's building and the Trade School and Transport headings' draw at their CSS size", () => {
    show(continent(), { isCapitalOpen: true });
    render(<CapitalModal />);
    const heads = screen.getAllByTestId(/^building-/).map((card) => within(card).getByRole('heading', { level: 3 }));
    const section = (name: string) => within(screen.getByRole('region', { name, hidden: true })).getByRole('heading', { level: 3, hidden: true });
    const headings = [...heads, section('Trade School'), section('Transport')];
    expect(headings).toHaveLength(9);
    const unboxed = headings.filter((h) => !h.querySelector('img')!.classList.contains(capitalStyles.buildingPicture)).map((h) => text(h));
    expect(unboxed).toEqual([]);
    const css = readFileSync(join(__dirname, '..', '..', 'src/app/components/capital/Capital.module.css'), 'utf8');
    const rule = /\.panelTitle \.buildingPicture\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/width:\s*30px/);
    expect(rule).toMatch(/height:\s*30px/);
    // One line: "Canned Food" with its picture wrapped to two
    expect(/\.outputName\s*\{[^}]*white-space:\s*nowrap/.test(css)).toBe(true);
  });

  // Review F3 of the QA fix round: the Armoury's "At hand" lines kept their space. G4 (FR-1056): the Armoury's cost
  // pictures stand above their "N (M)", none inline, so none can carry a space
  it("FR-354 FR-1056 no space character stands after a picture in the Armoury; its cost pictures are 48 px blocks, not inline", () => {
    show(continent(), { isArmouryOpen: true });
    render(<ArmouryModal />);
    const armoury = screen.getByRole('dialog', { name: 'Armoury' });
    const cost = within(armoury).getByRole('list', { name: 'Cost' });
    expect(art(cost).length).toBeGreaterThan(0);
    expect(cost.querySelectorAll('img[data-art-inline]')).toHaveLength(0);
    expect(spaceAfterArt(armoury)).toEqual([]);
  });

  it('FR-354 no space character stands between an inline picture and its label in the Capital dialog, the Board of Trade, the Warehouse and the Transport popup', () => {
    show(continent(), { isCapitalOpen: true });
    const capital = render(<CapitalModal />);
    expect(spaceAfterArt(screen.getByRole('dialog', { name: 'Capital — Testland' })).filter((s) => !s.startsWith('Gi'))).toEqual([]);
    capital.unmount();

    show(continent(), { isMarketOpen: true });
    const market = render(<MarketModal />);
    const board = screen.getByRole('dialog', { name: 'Board of Trade — Testland' });
    expect(spaceAfterArt(board)).toEqual([]);
    // The names still read as before
    expect(text(within(screen.getByTestId('trade-row-armaments')).getByTestId('name'))).toBe('Armaments');
    market.unmount();

    show(continent(), { isWarehouseOpen: true });
    const warehouse = render(<WarehouseModal />);
    expect(spaceAfterArt(screen.getByRole('dialog', { name: 'Warehouse' }))).toEqual([]);
    warehouse.unmount();

    show(continent());
    render(<TransportAllocationModal capacity={15} onClose={() => {}} />);
    expect(spaceAfterArt(screen.getByRole('dialog', { name: 'Transportation of Commodities' }))).toEqual([]);
  });
});
