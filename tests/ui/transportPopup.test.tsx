// @vitest-environment jsdom
// The Transport screen as the original's book (FR-1720 to FR-1723, owner 2026-12-30), over the forecast of what the turn
// ships (FR-646). FR-141 only what the network can carry is listed; FR-331 the art pack's goods pictures.
import { describe, it, expect } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { NEVER_SHIPPED, TRANSPORT_PAGES } from '@/components/commodityKinds';
import { commoditiesOf, pairOf } from '@/engine/systems/transportPairs';
import { artFileOf, goodsArt } from '@/components/art/inkArt';
import { commodityName } from '@/components/gameText';
import { useGameStore } from '@/store/rootStore';
import { newGame, tryApplyOrder, type Order } from '@/engine';
import { isOcean } from '@/engine/map/mapHelpers';
import { logisticsSystem } from '@/engine/systems/logisticsSystem';
import { createTurnContext } from '@/engine/turn/context';
import { TURN_PHASES } from '@/engine/turn/phases';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import { TerrainType } from '@/types/Tile';
import { WorkerType } from '@/types/Workers';
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from '@/types/Resource';
import { put, setTile, tileAt } from '../engine/fixtures';
import { blockadedPortOfferedPeace, blockadeOfTheLine, contestedHome, fleetOf, SOUTH_EAST } from '../engine/blockadeFixture';
import { coastalFreightTown } from '../engine/townFreightFixture';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const ALL = [...Object.values(ResourceType), ...Object.values(MaterialType), ...Object.values(GoodsType)];
const LEFT = ['livestock+fish', 'fruit', 'grain', 'timber', 'lumber', 'furniture', 'coal', 'ironOre', 'steel', 'hardware'];
const RIGHT = ['cotton+wool', 'fabric', 'clothing', 'oil', 'horses', 'gold', 'gems'];
/** FR-1251: a row's name, "Cotton and Wool" for a pair. */
const rowName = (key: string) => commoditiesOf(key).map(commodityName).join(' and ');
/** What the logistics phase delivered, by Transport row (a pair's members added up). */
const byRow = (delivered: Record<string, number>) => {
  const rows: Record<string, number> = {};
  for (const [key, n] of Object.entries(delivered)) rows[pairOf(key) ?? key] = (rows[pairOf(key) ?? key] ?? 0) + n;
  return rows;
};

function show(game: GameState = newGame({ seed: 1 })) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' });
  return render(<TransportAllocationModal capacity={15} onClose={() => {}} />);
}
const dialog = () => screen.getByRole('dialog', { name: 'Transportation of Commodities' });
const row = (key: string) => screen.getByTestId(`transport-row-${key}`);
const allRows = () => [...dialog().querySelectorAll('[data-testid^="transport-row-"]')].map(r => r.getAttribute('data-testid')!.replace('transport-row-', ''));
/** "3 / 5", carried of available; "" for a commodity with nothing to carry. */
const amount = (key: string) => text(within(row(key)).queryByTestId('transport-amount') ?? document.createElement('span'));
const amounts = (): Record<string, string> => Object.fromEntries(allRows().map(key => [key, amount(key)]).filter(([, read]) => read !== ''));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole('slider', { name }), { target: { value: String(value) } });
const plan = () => useGameStore.getState().game.transportAllocationsByNation?.['nation-1'];
const total = () => text(screen.getByTestId('transport-figures'));
const spare = () => text(screen.getByTestId('transport-spare'));
const showWith = (capacity: number, game: GameState = newGame({ seed: 1 })) => {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' });
  return render(<TransportAllocationModal capacity={capacity} onClose={() => {}} />);
};
/** Dry land around the capital with no resources or fishing grounds. */
const bareGame = () => {
  const s = newGame({ seed: 1 });
  const tiles = s.map.tiles.map(row => row.map(t => {
    if (isOcean(t)) return { ...t, terrain: TerrainType.DryPlains };
    return t.ownerNationId === 'nation-1' ? { ...t, resource: undefined, hasRiver: false } : t;
  }));
  return { ...s, map: { ...s.map, tiles } };
};

describe('FR-141 FR-1720 every commodity in its own place', () => {
  it('FR-141 the two pages list every commodity once, without paper, canned food, fuel and armaments', () => {
    expect([...NEVER_SHIPPED].sort()).toEqual(['armaments', 'cannedFood', 'fuel', 'paper']);
    const listed = TRANSPORT_PAGES.flat().flatMap(commoditiesOf);
    expect([...listed].sort()).toEqual(ALL.filter(key => !NEVER_SHIPPED.has(key)).sort());
  });

  it('FR-1720 the original\'s two pages in its order, whatever there is to carry', () => {
    for (const game of [newGame({ seed: 1 }), bareGame()]) {
      show(game);
      const [left, right] = within(dialog()).getAllByRole('list').map(page => [...page.children].map(r => r.getAttribute('data-testid')!.replace('transport-row-', '')));
      expect(left).toEqual(LEFT);
      expect(right).toEqual(RIGHT);
      cleanup();
    }
  });

  it('FR-1720 a commodity with nothing to carry is a faint picture and its name: no bar, no arrows, no figures', () => {
    show();
    expect(row('steel').hasAttribute('data-idle')).toBe(true);
    expect(text(row('steel'))).toBe('Steel');
    expect(row('steel').title).toBe('Steel: none to carry');
    expect(within(row('steel')).queryByRole('slider')).toBeNull();
    expect(within(row('steel')).queryByRole('button')).toBeNull();
    expect(row('grain').hasAttribute('data-idle')).toBe(false);
  });

  it('FR-331 every row shows its goods pictures, decorative, and its name; the slider bears the name', () => {
    show();
    for (const key of allRows()) {
      const pictures = [...row(key).querySelectorAll('img')];
      expect(pictures.map(p => p.getAttribute('data-art')), key).toEqual(commoditiesOf(key).map(c => artFileOf(goodsArt(c as WarehouseCommodities))));
      for (const picture of pictures) expect(picture.getAttribute('alt'), key).toBe('');
      expect(text(within(row(key)).getByTestId('name')), key).toBe(rowName(key));
      const slider = within(row(key)).queryByRole('slider');
      if (slider) expect(slider, key).toBe(screen.getByRole('slider', { name: rowName(key) }));
    }
  });

  it('gold says what it is sold for, as it never reaches the warehouse', () => {
    show(setTile(newGame({ seed: 1 }), '3-9', { resource: { type: ResourceType.Gold, level: 1, discovered: true } }));
    expect(text(within(row('gold')).getByTestId('transport-flow'))).toBe('Sells for $200 each');
  });
});

describe('FR-1721 carried / available', () => {
  it('a new game reads what every row carries of what there is, and never "Auto"', () => {
    show();
    expect(amounts()).toEqual({ 'livestock+fish': '1 / 1', fruit: '4 / 4', grain: '4 / 4', 'cotton+wool': '2 / 2' });
    const grain = screen.getByRole<HTMLInputElement>('slider', { name: 'Grain' });
    expect([grain.max, grain.value, grain.getAttribute('aria-valuetext')]).toEqual(['4', '4', '4 of 4 carried']);
    expect(text(dialog())).not.toMatch(/auto/i);
    expect(text(dialog())).toContain("Goods arrive after this turn's production.");
  });

  it('the arrows carry one less and one more', () => {
    show();
    const less = screen.getByRole('button', { name: 'Carry one less Grain' });
    fireEvent.click(less);
    fireEvent.click(less);
    expect([amount('grain'), plan()]).toEqual(['2 / 4', { grain: 2 }]);
    fireEvent.click(screen.getByRole('button', { name: 'Carry one more Grain' }));
    expect([amount('grain'), plan()]).toEqual(['3 / 4', { grain: 3 }]);
  });

  it('an arrow that would do nothing is off: at 0, at all there is, and with every car in use, with the reason', () => {
    showWith(9);
    slide('Grain', 0);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Carry one less Grain' }).disabled).toBe(true);
    slide('Grain', 9);
    slide('Fruit', 3);
    slide('Livestock and Fish', 1);
    const more = (name: string) => screen.getByRole('button', { name: `Carry one more ${name}` });
    expect([more('Grain').getAttribute('aria-disabled'), more('Grain').title]).toEqual(['true', 'All of it is on the way']);
    cleanup();

    showWith(9, { ...newGame({ seed: 1 }), transportAllocationsByNation: { 'nation-1': { grain: 4, fruit: 4, 'cotton+wool': 1 } } });
    expect(total()).toBe('9 / 9');
    const orders = useGameStore.getState().ordersThisTurn.length;
    expect([more('Cotton and Wool').getAttribute('aria-disabled'), more('Cotton and Wool').title]).toEqual(['true', 'Every freight car is in use: carry less of something else first']);
    fireEvent.click(more('Cotton and Wool'));
    expect(useGameStore.getState().ordersThisTurn).toHaveLength(orders);
  });
});

describe('FR-1722 what the screen reads is what stays', () => {
  it('a row lowered is set; a row that carries everything is left out of the plan, so it grows with its farms', () => {
    show();
    slide('Grain', 1);
    expect([plan(), amount('grain'), amount('fruit'), total()]).toEqual([{ grain: 1 }, '1 / 4', '4 / 4', '8 / 15']);
    slide('Grain', 0);
    expect([plan(), amount('grain')]).toEqual([{ grain: 0 }, '0 / 4']);
    slide('Grain', 4);
    expect([plan(), amount('grain'), total()]).toEqual([{}, '4 / 4', '11 / 15']);
  });

  it('with too few cars, lowering one row frees cars and moves no other row; the free cars then go where the player says', () => {
    showWith(6);
    const before = amounts();
    expect(total()).toBe('6 / 6');
    const [key, read] = Object.entries(before).find(([, r]) => Number(r[0]) > 1)!;
    slide(rowName(key), 1);
    const freed = Number(read[0]) - 1;
    expect(amounts()).toEqual({ ...before, [key]: `1 / ${read.split(' / ')[1]}` });
    expect(total()).toBe(`${6 - freed} / 6`);
    slide('Cotton and Wool', 1);
    expect(amount('cotton+wool')).toBe('1 / 2');
    expect(amounts()).toMatchObject({ ...before, [key]: `1 / ${read.split(' / ')[1]}`, 'cotton+wool': '1 / 2' });
  });

  it('with every car in use a slider cannot rise: nothing is taken from another row', () => {
    showWith(3);
    const before = amounts();
    slide('Cotton and Wool', 2);
    expect(amounts()).toEqual(before);
    expect(plan()).toBeUndefined();
  });

  it('a saved cap above today\'s supply, or for a supply that stopped, stays in the plan', () => {
    show({ ...newGame({ seed: 1 }), transportAllocationsByNation: { 'nation-1': { grain: 9, oil: 2 } } });
    expect([amount('grain'), amount('oil')]).toEqual(['4 / 4', '']);
    slide('Fruit', 2);
    expect(plan()).toEqual({ grain: 9, oil: 2, fruit: 2 });
  });

  it('an invalid saved amount is repaired by moving its slider', () => {
    show({ ...newGame({ seed: 1 }), transportAllocationsByNation: { 'nation-1': { fruit: -1 } } });
    slide('Fruit', 2);
    expect(plan()).toEqual({ fruit: 2 });
  });
});

describe('FR-1723 the freight cars in use, out of all', () => {
  it('the total counts every row that ships and names the free cars', () => {
    show();
    expect([total(), spare()]).toEqual(['11 / 15', '4 free']);
    cleanup();
    showWith(11);
    expect([total(), spare()]).toEqual(['11 / 11', 'All in use']);
    cleanup();
    showWith(3);
    expect([total(), spare()]).toEqual(['3 / 3', 'All in use: carry less of something to make room']);
  });

  it('"Fill the cars" shows only with cars free and goods left behind; it carries all that fits', () => {
    show();
    expect(screen.queryByRole('button', { name: 'Fill the cars' })).toBeNull();
    slide('Grain', 0);
    slide('Fruit', 1);
    expect(total()).toBe('4 / 15');
    fireEvent.click(screen.getByRole('button', { name: 'Fill the cars' }));
    expect([plan(), total()]).toEqual([{}, '11 / 15']);
    expect(screen.queryByRole('button', { name: 'Fill the cars' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Freight cars' }));
  });
});

describe('FR-646 the screen reads what the turn ships', () => {
  const rowShipments = () => Object.fromEntries(Object.entries(amounts()).map(([key, read]) => [key, Number(read.split(' / ')[0])]));
  const shippedByRows = () => Object.values(rowShipments()).reduce((sum, n) => sum + n, 0);
  /** What the turn's logistics phase actually ships: the warehouse just before and just after it. */
  const deliveredAtLogistics = (game: GameState) => {
    const ctx = createTurnContext({ turn: game.turn, seed: game.seed });
    const before = TURN_PHASES.slice(0, TURN_PHASES.indexOf(logisticsSystem)).reduce((s, system) => system(s, ctx), game);
    const stock = (s: GameState) => s.nations.find(n => n.id === 'nation-1')!.warehouse as Record<string, number>;
    const after = stock(logisticsSystem(before, ctx));
    return Object.fromEntries(Object.keys(after).map(key => [key, after[key] - (stock(before)[key] ?? 0)] as const).filter(([, n]) => n !== 0));
  };

  it('FR-646 the towns\' goods count too', () => {
    const { game } = coastalFreightTown();
    show(game);
    expect(amounts()).toMatchObject({ lumber: '2 / 2', furniture: '1 / 1' });
    expect(total()).toBe(`${shippedByRows()} / 15`);
  });

  // Codex task 65 (blocker): the farmer's job on 3-9 (grain level 1 to 2, started on turn 1, 3 turns) finishes in turn 3's
  // development phase, before logistics. The popup read the farm's old 4 grain and "11 of 15", while the
  // turn shipped 5 grain, 12 in all, and left 3 cars spare.
  it('FR-646 FR-389 our job finishing before logistics: on turn 3 the rows and the header are what the turn ships', () => {
    const start = newGame({ seed: 1 });
    const farmer = start.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === 'nation-1' && w.type === WorkerType.Farmer)!;
    const turn1 = resolveTurn(start, { 'nation-1': [{ kind: 'moveAndStartDevelopment', nationId: 'nation-1', workerId: farmer.id, toTileId: '3-9' }] });
    expect(turn1.events.filter(e => e.type === 'order-rejected')).toEqual([]);
    const game = resolveTurn(turn1.state, {}).state;
    expect([game.turn, tileAt(game, '3-9').resource?.level, tileAt(game, '3-9').developmentJob?.targetLevel]).toEqual([3, 1, 2]);
    const delivered = deliveredAtLogistics(game);
    expect(delivered).toEqual({ grain: 5, fruit: 4, cotton: 2, fish: 1 });

    show(game);
    expect(amount('grain')).toBe('5 / 5');
    expect(screen.getByRole('slider', { name: 'Grain' }).getAttribute('max')).toBe('5');
    expect(total()).toBe('12 / 15');
    expect(rowShipments()).toMatchObject(byRow(delivered));
  });

  /** Turn 3 of Two islands seed 1, our farmer's job on 3-9 (grain level 1 to 2, from turn 1) due before logistics. */
  const farmerDueOnTurn3 = () => {
    const start = newGame({ seed: 1 });
    const farmer = start.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === 'nation-1' && w.type === WorkerType.Farmer)!;
    const turn1 = resolveTurn(start, { 'nation-1': [{ kind: 'moveAndStartDevelopment', nationId: 'nation-1', workerId: farmer.id, toTileId: '3-9' }] });
    return resolveTurn(turn1.state, {}).state;
  };
  const queued = (game: GameState, order: Order) => {
    const { state, result } = tryApplyOrder(game, order);
    expect(result).toEqual({ ok: true });
    return state;
  };

  // Codex task 67 (FR-497): a job counts as ours only when our own worker on the tile holds it. Legal orders never let
  // another nation's worker hold a job on our land; these saves are edited and still load.
  it('FR-646 FR-497 our due job on 3-9 edited to name a rival\'s farmer is not counted: 4 Grain, as without the job', () => {
    const game = farmerDueOnTurn3();
    const rival = game.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === 'nation-2' && w.type === WorkerType.Farmer)!.id;
    const job = tileAt(game, '3-9').developmentJob!;
    show(setTile(game, '3-9', { developmentJob: undefined }));
    const withoutJob = [amount('grain'), total()];
    expect(withoutJob).toEqual(['4 / 4', '11 / 15']);
    const named = setTile(game, '3-9', { developmentJob: { ...job, workerId: rival } });
    for (const edited of [named, put(named, rival, '3-9')]) {
      cleanup();
      show(edited);
      expect([amount('grain'), total()]).toEqual(withoutJob);
    }
  });

  // Codex task 67 (blocker): a turn settles diplomacy and the fleet phase before connectivity, so the popup applies our own
  // orders there against the public fleet positions. Continent seed 1, at war with Valdoria, one Frigate each.
  it('FR-646 our Frigate ordered home leaves Valdoria\'s alone on our home approach: no Fish and "10 of 15", what the turn ships', () => {
    const contested = contestedHome();
    show(contested);
    // While ours contests the approach the capital's Fish ships (the settlement's battle there is not forecast)
    expect(amount('livestock+fish')).toBe('1 / 1');
    expect(total()).toBe('11 / 15');
    cleanup();
    const game = queued(contested, { kind: 'setFleetMission', nationId: 'nation-1', fleetId: fleetOf('nation-1'), mission: 'return' });
    const delivered = deliveredAtLogistics(game);
    expect(delivered).toEqual({ grain: 4, fruit: 3, cotton: 2, horses: 1 });
    show(game);
    expect(rowShipments()['livestock+fish'] ?? 0).toBe(0);
    expect(total()).toBe('10 / 15');
    expect(rowShipments()).toMatchObject(byRow(delivered));
    expect(shippedByRows()).toBe(10);
  });

  it('FR-646 accepting Valdoria\'s peace reopens our port at 10-7 that its Frigate blockades: "15 of 15", what the turn ships', () => {
    const offered = blockadedPortOfferedPeace();
    show(offered);
    expect(total()).toBe('11 / 15');
    cleanup();
    const game = queued(offered, { kind: 'answerProposal', nationId: 'nation-1', proposalId: 'proposal-1-1', accept: true });
    const delivered = deliveredAtLogistics(game);
    expect(delivered).toEqual({ grain: 4, fruit: 3, fish: 2, cotton: 2, horses: 2, timber: 2 });
    show(game);
    expect(total()).toBe('15 / 15');
    expect(rowShipments()).toMatchObject(byRow(delivered));
    expect(shippedByRows()).toBe(15);
  });

  // Codex task 68 (blocker): a port changes in the forecast only where no battle decides it. Our Frigate sailing into the
  // Ship-of-the-Line that blockades 10-7 meets it there before connectivity and is sent back to its berth.
  it('FR-646 our Frigate sailing into the Ship-of-the-Line blockading 10-7 does not open the port: "11 of 15", what the turn ships', () => {
    const blockaded = blockadeOfTheLine();
    show(blockaded);
    expect(total()).toBe('11 / 15');
    cleanup();
    const game = queued(blockaded, { kind: 'setFleetMission', nationId: 'nation-1', fleetId: fleetOf('nation-1'), mission: 'sail', provinceId: SOUTH_EAST });
    const delivered = deliveredAtLogistics(game);
    expect(delivered).toEqual({ grain: 4, fruit: 3, fish: 1, cotton: 2, horses: 1 });
    show(game);
    expect(total()).toBe('11 / 15');
    expect(rowShipments()).toMatchObject(byRow(delivered));
    expect(rowShipments().timber ?? 0).toBe(0);
    expect(shippedByRows()).toBe(11);
  });
});
