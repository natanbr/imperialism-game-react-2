// @vitest-environment jsdom
// M8 UI half. FR-210 (plan M8; Imp1 encampment tents, rules 11 section 5.1): on each province's seat tile the map draws one
// marker per country with regiments there, in its colour (the Great Power's slot colour, a minor's own colour, FR-564),
// as a camp under its flag (FR-1620, FR-1625), named "Testland army: force size 4, 3 regiments, 4 militia" or "Arvelia
// militia: 3". The player's own marker is a button that opens the Army screen (FR-211); the others are images.
// The markers come from the engine's `armyMarkers` through the React-free components/army/armyView.ts.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { ArmyModal } from '@/components/ArmyModal';
import { ARROW_MAX_PX, attackArrows, campFor, markerLabel } from '@/components/army/armyView';
import { ARROW_SHAPE, ATTACK_ARROW_ART } from '@/components/art/inkArt';
import { useGameStore } from '@/store/rootStore';
import { newGame, type Order } from '@/engine';
import { tryApplyOrder } from '@/engine/orders/apply';
import { MINOR_COLORS, NATION_COLORS, THEME } from '@/styles/theme';
import type { GameState } from '@/types/GameState';
import { addRegiments, ARVELIA, ARVELIA_P, continent, idOf, NE1, NW1, relocate, SW1 } from '../engine/armyFixtures';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const show = (game: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
const tileEl = (container: HTMLElement, id: string) => container.querySelector(`[data-tile-id="${id}"]`) as HTMLElement;
const markersIn = (container: HTMLElement, tileId: string) => within(tileEl(container, tileId)).queryAllByTestId('army-marker');

/** The seat tile of each province of a new continent game (continent.ts: SW on the capital, minors on theirs). */
const SEATS: Record<string, string> = {
  'province-nation-1-nw': '4-4',
  'province-nation-1-ne': '7-3',
  'province-nation-1-sw': '2-9',
  'province-nation-1-se': '7-10',
  'province-nation-2-nw': '16-4',
  'province-nation-2-ne': '19-3',
  'province-nation-2-sw': '14-9',
  'province-nation-2-se': '19-10',
  'province-minor-1': '11-4',
  'province-minor-2': '12-9',
  'province-minor-3': '11-1',
  'province-minor-4': '12-13',
};

// Each test renders the whole 24 x 16 map: about 2 s alone (testTimeout in vitest.config.ts)
describe('FR-210 army markers on the seat tiles', () => {
  it('FR-210 a new continent game: one marker on each of the 12 seats, named by its owner, force size, regiments and militia', () => {
    show(continent());
    const { container } = render(<MapView />);

    const all = within(container).getAllByTestId('army-marker');
    expect(all).toHaveLength(12);
    const names = Object.fromEntries(Object.entries(SEATS).map(([province, tileId]) => [province, markersIn(container, tileId).map((m) => m.getAttribute('aria-label'))]));
    expect(names).toEqual({
      'province-nation-1-nw': ['Testland militia: 4'],
      'province-nation-1-ne': ['Testland militia: 4'],
      'province-nation-1-sw': ['Testland army: force size 4, 3 regiments, 4 militia'],
      'province-nation-1-se': ['Testland militia: 4'],
      'province-nation-2-nw': ['Valdoria militia: 4'],
      'province-nation-2-ne': ['Valdoria militia: 4'],
      'province-nation-2-sw': ['Valdoria army: force size 4, 3 regiments, 4 militia'],
      'province-nation-2-se': ['Valdoria militia: 4'],
      'province-minor-1': ['Arvelia militia: 3'],
      'province-minor-2': ['Sundmark militia: 3'],
      'province-minor-3': ['Lorran militia: 3'],
      'province-minor-4': ['Pellis militia: 3'],
    });
    // The name is the title too, for the mouse
    for (const m of all) expect(m.getAttribute('title')).toBe(m.getAttribute('aria-label'));
  });

  it("FR-210 the player's own markers are buttons, every other country's an image", () => {
    show(continent());
    const { container } = render(<MapView />);
    const capital = within(tileEl(container, '2-9'));
    expect(capital.getByRole('button', { name: 'Testland army: force size 4, 3 regiments, 4 militia' })).toBeTruthy();
    expect(within(tileEl(container, '4-4')).getByRole('button', { name: 'Testland militia: 4' })).toBeTruthy();
    expect(within(tileEl(container, '14-9')).getByRole('img', { name: 'Valdoria army: force size 4, 3 regiments, 4 militia' })).toBeTruthy();
    expect(within(tileEl(container, '11-4')).getByRole('img', { name: 'Arvelia militia: 3' })).toBeTruthy();
    expect(within(tileEl(container, '14-9')).queryAllByRole('button').filter((b) => b.dataset.testid === 'army-marker')).toEqual([]);
    expect(screen.getAllByRole('button').filter((b) => b.dataset.testid === 'army-marker')).toHaveLength(4);
  });

  // FR-1620 (owner 2026-12-27: "the square icon on the map takes too much space ... more similar to original game (number
  // of flags)"), then FR-1625 (owner the same day: "dedicated artwork for each camp not reuse the same one 3 times")
  it('FR-1658 size 1 for 1 to 4 units, 2 for 5 to 8, 3 for 9 to 12, 4 for more', () => {
    expect([1, 4, 5, 8, 9, 12, 13, 40].map(campFor)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('FR-1658 the marker draws one flag with a bar per size, and no number; the name keeps the numbers', () => {
    show(continent());
    const { container } = render(<MapView />);
    // The capital's 3 regiments and 4 militia; Arvelia's 3 militia
    for (const [tileId, camp] of [['2-9', 2], ['11-4', 1]] as const) {
      const [marker] = markersIn(container, tileId);
      expect(within(marker).getAllByTestId('army-figure').map((c) => c.getAttribute('data-size'))).toEqual([String(camp)]);
      expect(within(marker).getAllByTestId('army-size-bar')).toHaveLength(camp);
      expect(within(marker).getAllByTestId('army-flag')).toHaveLength(1);
      expect(text(marker)).toBe('');
    }
    expect(markersIn(container, '2-9')[0].title).toBe('Testland army: force size 4, 3 regiments, 4 militia');
  });

  it("FR-1620 FR-1658 the flags and the uniforms wear the owner's colour: the Great Power's slot colour, a minor's own colour (FR-564)", () => {
    show(continent());
    const { container } = render(<MapView />);
    const flagOf = (tileId: string) => within(markersIn(container, tileId)[0]).getAllByTestId('army-flag')[0].style.color;
    expect([flagOf('2-9'), flagOf('14-9'), flagOf('11-4')]).toEqual([NATION_COLORS[0], NATION_COLORS[1], MINOR_COLORS[0]]);
    const coatOf = (tileId: string) => within(markersIn(container, tileId)[0]).getByTestId('army-uniform').style.backgroundColor;
    expect([coatOf('2-9'), coatOf('14-9')]).toEqual([NATION_COLORS[0], NATION_COLORS[1]]);
  });

  it('FR-1660 a commander leads only an army that can march: none over militia, nor over our regiments on guard (owner 2026-12-30)', () => {
    const led = (container: HTMLElement, tileId: string) => markersIn(container, tileId).map((m) => within(m).queryByTestId('army-uniform') !== null);
    const game = continent();
    show(game);
    const first = render(<MapView />);
    // Our militia, a minor's, our capital's army and Valdoria's
    expect(['4-4', '11-4', '2-9', '14-9'].map((id) => led(first.container, id))).toEqual([[false], [false], [true], [true]]);
    first.unmount();
    const guards = { ...game, armies: game.armies.map((a) => (a.ownerId === N1 ? { ...a, regiments: a.regiments.map((r) => ({ ...r, stance: 'defend' as const })) } : a)) };
    show(guards);
    const second = render(<MapView />);
    expect(led(second.container, '2-9')).toEqual([false]);
    expect(within(markersIn(second.container, '2-9')[0]).getAllByTestId('army-size-bar')).toHaveLength(2);
  });

  // FR-1305 (replaces FR-211's "opens the Army screen"): the click shows the army in the right pane; the Army screen
  // opens only from the pane's Details action
  it('FR-210 FR-1305 a click on our marker shows its army in the right pane, not the Army screen, and does not select the tile', () => {
    show(continent());
    const { container } = render(
      <>
        <MapView />
        <ArmyModal />
      </>
    );
    fireEvent.click(within(tileEl(container, '2-9')).getByRole('button', { name: /^Testland army/ }));
    expect(useGameStore.getState().hudArmyProvinceId).toBe(SW1);
    expect(useGameStore.getState().armyProvinceId).toBeFalsy();
    expect(useGameStore.getState().selectedTileId).toBeUndefined();
    expect(screen.queryByRole('dialog', { name: 'Army in Testland South-West' })).toBeNull();
  });

  it('FR-1782 the army shown in the pane is outlined on the map, a militia with no regiment to pick too; Escape ends it', () => {
    show(continent());
    const { container } = render(<MapView />);
    const outlined = () => [...container.querySelectorAll('[data-testid="army-marker"][data-selected="true"]')].map((m) => m.closest('[data-tile-id]')!.getAttribute('data-tile-id'));
    expect(outlined()).toEqual([]);
    fireEvent.click(within(tileEl(container, '2-9')).getByRole('button', { name: /^Testland army/ }));
    expect(outlined()).toEqual(['2-9']);
    fireEvent.click(within(tileEl(container, '4-4')).getByRole('button', { name: /^Testland militia/ }));
    expect(outlined()).toEqual(['4-4']);
    act(() => useGameStore.getState().clearArmySelection());
    expect(outlined()).toEqual([]);
  });

  it('FR-1782 civilian, army and squadron share one outline: a thin white line, as wide at every zoom', () => {
    const css = (file: string) => readFileSync(`src/app/components/${file}`, 'utf8');
    const outline = /--unit-outline:([^;]*);/.exec(css('MapView.module.css'))![1];
    expect(outline).toContain('var(--color-unit-outline)');
    expect(outline).not.toContain('--color-accent');
    expect(css('MapView.module.css')).toMatch(/--unit-outline-width: calc\([\d.]+px \/ var\(--map-zoom, 1\)\);/);
    expect(css('Tile/Tile.module.css')).toMatch(/button\.armyMarkerSelected:hover \.armyCamp \{\s*filter: var\(--unit-outline\);/);
    expect(css('map/SeaLayer.module.css')).toMatch(/button\.squadron\[data-selected\]:hover \.ship \{\s*filter: var\(--unit-outline\);/);
  });

  it("FR-210 two countries in one province: two markers on its seat, the province's owner first", () => {
    show(addRegiments(continent(), 'nation-2', NE1, ['regulars']));
    const { container } = render(<MapView />);
    expect(markersIn(container, '7-3').map((m) => m.getAttribute('aria-label'))).toEqual([
      'Testland militia: 4',
      'Valdoria army: force size 1, 1 regiment',
    ]);
  });

  it('FR-210 the markers follow the game: after a march the North-West marker shows the regiment that arrived', () => {
    show(continent());
    const { container } = render(<MapView />);
    const s = useGameStore.getState().game;
    const order: Order = { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [idOf(s, N1, '1st Artillery')], toProvinceId: NW1 };
    act(() => {
      expect(useGameStore.getState().submitOrder(order)).toEqual({ ok: true });
    });
    act(() => useGameStore.getState().advanceTurn());
    expect(markersIn(container, '4-4').map((m) => m.getAttribute('aria-label'))).toEqual(['Testland army: force size 2, 1 regiment, 4 militia']);
    expect(markersIn(container, '2-9').map((m) => m.getAttribute('aria-label'))).toEqual(['Testland army: force size 2, 2 regiments, 4 militia']);
  });

  it('FR-210 two-islands has no provinces and no regiments: no marker', () => {
    show(newGame({ seed: 1, world: 'two-islands' }));
    const { container } = render(<MapView />);
    expect(within(container).queryAllByTestId('army-marker')).toEqual([]);
  });

  it('FR-210 the name: militia only; an army with militia; an army without militia; one regiment', () => {
    expect(markerLabel({ forceSize: 0, regiments: 0, militia: 3 }, 'Arvelia')).toBe('Arvelia militia: 3');
    expect(markerLabel({ forceSize: 4, regiments: 3, militia: 4 }, 'Testland')).toBe('Testland army: force size 4, 3 regiments, 4 militia');
    expect(markerLabel({ forceSize: 2, regiments: 1, militia: 0 }, 'Testland')).toBe('Testland army: force size 2, 1 regiment');
    expect(markerLabel({ forceSize: 1, regiments: 1, militia: 1 }, 'Valdoria')).toBe('Valdoria army: force size 1, 1 regiment, 1 militia');
  });
});

// M8 QA fix round, item 1. FR-263: before End Turn the map shows the player's own army orders: a dashed arrow in the
// nation's colour from the source province's marker to the destination's seat, with the count of regiments marching,
// named "Testland North-West: 1 regiment marching in from Testland South-West"; a disband ordered shows "−1" on the
// source marker. The markers' names say it too. Since M9 the arrow's colour and dashes follow FR-273 (the art pack's
// solid green movement arrow, NR-031); its ends and count are FR-263's.
describe('FR-263 pending army orders on the map', () => {
  const N2 = 'nation-2';
  /** Renders the map on a new continent game and returns it with a way to send orders through the store. */
  function mapWithOrders() {
    show(continent());
    const view = render(<MapView />);
    const send = (order: Order) =>
      act(() => {
        expect(useGameStore.getState().submitOrder(order)).toEqual({ ok: true });
      });
    const id = (name: string) => idOf(useGameStore.getState().game, N1, name);
    return { ...view, send, id };
  }
  const arrows = (container: HTMLElement) => within(container).queryAllByTestId('march-arrow');

  it('FR-263 FR-273 a march ordered: one arrow from the source marker to the destination seat, in the pack\'s green movement treatment, with its count and its name', () => {
    const { container, send, id } = mapWithOrders();
    expect(arrows(container)).toEqual([]);
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [id('1st Regulars')], toProvinceId: NW1 });

    const [arrow] = arrows(container);
    expect(arrows(container)).toHaveLength(1);
    expect(arrow.getAttribute('role')).toBe('img');
    expect(arrow.getAttribute('aria-label')).toBe('Testland North-West: 1 regiment marching in from Testland South-West');
    expect(screen.getByRole('img', { name: 'Testland North-West: 1 regiment marching in from Testland South-West' })).toBe(arrow);
    expect(text(within(arrow).getByTestId('march-count'))).toBe('1');
    const body = within(arrow).getByTestId('march-body');
    // FR-273 (NR-031, replaces FR-263's nation colour and dashes): GREEN means movement, outlined in the pack's dark ink;
    // FR-771: drawn as the attack arrow's own shape, the count badge in the same green
    expect(body.getAttribute('fill')).toBe(THEME.armyMove);
    expect(body.getAttribute('stroke')).toBe(THEME.armyMoveInk);
    expect(body.getAttribute('d')).toBe(ARROW_SHAPE.body);
    expect(within(arrow).getByTestId('march-shape').getAttribute('transform')).toMatch(/^matrix\(/);
    expect(arrow.querySelector('circle')!.getAttribute('fill')).toBe(THEME.armyMove);
    expect(NATION_COLORS).not.toContain(body.getAttribute('fill'));

    // From the South-West marker (seat 2-9, odd row: 105, 378; the marker's centre 4 px left of the tile's left edge (FR-1336),
    // 28 px down: the capital holds its civilians, so the chip sits low, FR-346) towards the North-West seat's marker
    // (4-4: 168, 168), leaving the two markers clear
    const m = within(arrow).getByTestId('march-shape').getAttribute('transform')!.match(/-?[\d.e-]+/g)!.map(Number);
    const placed = (p: { x: number; y: number }) => [m[0] * p.x + m[2] * p.y + m[4], m[1] * p.x + m[3] * p.y + m[5]];
    const [x1, y1, x2, y2] = [...placed(ATTACK_ARROW_ART.tail), ...placed(ATTACK_ARROW_ART.tip)];
    const near = (x: number, y: number, cx: number, cy: number) => Math.hypot(x - cx, y - cy);
    // FR-778: the arrow is ARROW_MAX_PX long (84 px, larger than FR-774's 56), its tip 15 px short of the North-West
    // marker it goes to, so it sits by the destination city, far from the one it leaves
    expect(ARROW_MAX_PX).toBe(84);
    expect(near(x2, y2, x1, y1)).toBeCloseTo(ARROW_MAX_PX, 1);
    expect(near(x2, y2, 169, 189)).toBeGreaterThanOrEqual(12);
    expect(near(x2, y2, 169, 189)).toBeLessThanOrEqual(18);
    expect(near(x1, y1, 101, 406)).toBeGreaterThan(100);
    const way = Math.atan2(189 - 406, 169 - 101);
    expect(Math.atan2(y2 - y1, x2 - x1)).toBeCloseTo(way, 1);
    expect(y2).toBeLessThan(y1);
  });

  it('FR-263 two regiments to one province make one arrow with "2"; the markers name the regiments marching out and in', () => {
    const { container, send, id } = mapWithOrders();
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [id('1st Regulars'), id('2nd Regulars')], toProvinceId: NW1 });

    expect(arrows(container).map((a) => a.getAttribute('aria-label'))).toEqual(['Testland North-West: 2 regiments marching in from Testland South-West']);
    expect(text(within(arrows(container)[0]).getByTestId('march-count'))).toBe('2');
    expect(markersIn(container, '2-9').map((m) => m.getAttribute('aria-label'))).toEqual(['Testland army: force size 4, 3 regiments, 4 militia, 2 marching out']);
    expect(markersIn(container, '4-4').map((m) => m.getAttribute('aria-label'))).toEqual(['Testland militia: 4, 2 marching in']);
  });

  it('FR-263 a disband ordered shows "−1" on the source marker and in its name; Cancel takes the arrow and the mark away', () => {
    const { container, send, id } = mapWithOrders();
    send({ kind: 'disbandRegiments', nationId: N1, provinceId: SW1, regimentIds: [id('1st Artillery')] });
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [id('1st Regulars')], toProvinceId: NE1 });

    const [capital] = markersIn(container, '2-9');
    expect(capital.getAttribute('aria-label')).toBe('Testland army: force size 4, 3 regiments, 4 militia, 1 marching out, 1 to disband');
    expect(text(within(tileEl(container, '2-9')).getByTestId('army-disband'))).toBe('−1');
    expect(within(tileEl(container, '2-9')).getByTestId('army-disband').getAttribute('aria-hidden')).toBe('true');
    expect(arrows(container).map((a) => a.getAttribute('aria-label'))).toEqual(['Testland North-East: 1 regiment marching in from Testland South-West']);

    send({ kind: 'cancelDisband', nationId: N1, regimentIds: [id('1st Artillery')] });
    send({ kind: 'cancelArmyMove', nationId: N1, regimentIds: [id('1st Regulars')] });
    expect(within(tileEl(container, '2-9')).queryByTestId('army-disband')).toBeNull();
    expect(arrows(container)).toEqual([]);
    expect(markersIn(container, '2-9')[0].getAttribute('aria-label')).toBe('Testland army: force size 4, 3 regiments, 4 militia');
  });

  it('FR-263 after End Turn the orders are done: no arrow, the regiment is in the marker of its new province', () => {
    const { container, send, id } = mapWithOrders();
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [id('1st Regulars')], toProvinceId: NW1 });
    act(() => useGameStore.getState().advanceTurn());
    expect(arrows(container)).toEqual([]);
    expect(markersIn(container, '4-4').map((m) => m.getAttribute('aria-label'))).toEqual(['Testland army: force size 1, 1 regiment, 4 militia']);
  });

  // Review of the QA fix round, F1. FR-270: marches both ways between two provinces are two arrows side by side, each on
  // its own right of the line between the two markers (as traffic keeps right), so neither line nor count covers the
  // other; a march with no opposite one keeps to that line.
  it('FR-270 marches both ways between South-West and North-West: two arrows side by side, both counts readable', () => {
    const { container, send, id } = mapWithOrders();
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [id('1st Regulars')], toProvinceId: NW1 });
    act(() => useGameStore.getState().advanceTurn());
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [id('2nd Regulars'), id('1st Artillery')], toProvinceId: NW1 });
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: NW1, regimentIds: [id('1st Regulars')], toProvinceId: SW1 });

    const byLabel = (label: string) => arrows(container).find((a) => a.getAttribute('aria-label') === label)!;
    expect(arrows(container)).toHaveLength(2);
    const north = byLabel('Testland North-West: 2 regiments marching in from Testland South-West');
    const south = byLabel('Testland South-West: 1 regiment marching in from Testland North-West');
    expect(text(within(north).getByTestId('march-count'))).toBe('2');
    expect(text(within(south).getByTestId('march-count'))).toBe('1');

    // The line between the two markers' centres (South-West 101, 406; North-West 169, 189, as in the first FR-263 test):
    // the signed distance of a point from it, positive on the right of the way north
    const [ax, ay, bx, by] = [101, 406, 169, 189];
    const length = Math.hypot(bx - ax, by - ay);
    const side = (x: number, y: number) => ((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / -length;
    // The arrow's tail middle and tip (ATTACK_ARROW_ART, in the file's units) placed on the map by its matrix
    const ends = (arrow: HTMLElement) => {
      const m = within(arrow).getByTestId('march-shape').getAttribute('transform')!.match(/-?[\d.e-]+/g)!.map(Number);
      const at = (p: { x: number; y: number }) => [m[0] * p.x + m[2] * p.y + m[4], m[1] * p.x + m[3] * p.y + m[5]];
      return [...at(ATTACK_ARROW_ART.tail), ...at(ATTACK_ARROW_ART.tip)];
    };
    const badge = (arrow: HTMLElement) => {
      const circle = arrow.querySelector('circle')!;
      return { x: Number(circle.getAttribute('cx')), y: Number(circle.getAttribute('cy')), r: Number(circle.getAttribute('r')) };
    };
    // Each arrow keeps to its own right, at both ends: the northbound one east of the line, the southbound one west
    const [n1x, n1y, n2x, n2y] = ends(north);
    const [s1x, s1y, s2x, s2y] = ends(south);
    for (const d of [side(n1x, n1y), side(n2x, n2y)]) expect(d).toBeGreaterThanOrEqual(8);
    for (const d of [side(s1x, s1y), side(s2x, s2y)]) expect(d).toBeLessThanOrEqual(-8);
    // The two count badges do not touch (their 1.5 px outlines included), so "2" and "1" are both on the map
    const [bn, bs] = [badge(north), badge(south)];
    expect(Math.hypot(bn.x - bs.x, bn.y - bs.y)).toBeGreaterThan(bn.r + bs.r + 1.5);

    // With the southbound march cancelled, the northbound arrow is alone and back on the line between the markers
    send({ kind: 'cancelArmyMove', nationId: N1, regimentIds: [id('1st Regulars')] });
    expect(arrows(container)).toHaveLength(1);
    const [l1x, l1y, l2x, l2y] = ends(arrows(container)[0]);
    expect(Math.abs(side(l1x, l1y))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(side(l2x, l2y))).toBeLessThanOrEqual(0.5);
  });

  it("FR-263 another nation's orders are not shown (they are not known before End Turn)", () => {
    let s = continent();
    const valdoria = s.armies.find((a) => a.ownerId === N2 && a.regiments.length === 7)!;
    const order: Order = { kind: 'moveArmy', nationId: N2, fromProvinceId: valdoria.provinceId, regimentIds: [valdoria.regiments[0].id], toProvinceId: 'province-nation-2-nw' };
    const applied = tryApplyOrder(s, order);
    expect(applied.result).toEqual({ ok: true });
    s = applied.state;
    show(s);
    const { container } = render(<MapView />);
    expect(arrows(container)).toEqual([]);
    expect(markersIn(container, '14-9')[0].getAttribute('aria-label')).toBe('Valdoria army: force size 4, 3 regiments, 4 militia');
  });
});

// M9 UI half. FR-273 (NR-031; Imp1 red attack arrows, rules 11 section 5.1): an attack ordered this turn is the art pack's
// RED attack arrow (map-ui/army-attack.svg) from the source province's marker towards the attacked province's seat, its
// tail 15 px on from the source marker's centre and its tip 15 px short of the target's, named "Arvelia: 3 regiments
// attacking from Testland North-East", with the count on a red badge. A march stays the GREEN arrow.
describe('FR-273 attacks on the map', () => {
  const FIELD = ['regiment-1', 'regiment-2', 'regiment-3'];
  /** Testland at war with Arvelia (active) and its field army in Testland North-East, on the map. */
  function warMap() {
    let s = relocate(continent('world'), FIELD, NE1);
    s = setPair(s, N1, ARVELIA, { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
    show(s);
    const view = render(<MapView />);
    const send = (order: Order) =>
      act(() => {
        expect(useGameStore.getState().submitOrder(order)).toEqual({ ok: true });
      });
    return { ...view, send };
  }
  const attacks = (container: HTMLElement) => within(container).queryAllByTestId('attack-arrow');

  it("FR-273 an attack ordered: the pack's red arrow, named and counted; no green march arrow for it", () => {
    const { container, send } = warMap();
    expect(attacks(container)).toEqual([]);
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: FIELD, toProvinceId: ARVELIA_P });

    const [arrow] = attacks(container);
    expect(attacks(container)).toHaveLength(1);
    expect(within(container).queryAllByTestId('march-arrow')).toEqual([]);
    expect(arrow.getAttribute('role')).toBe('img');
    expect(screen.getByRole('img', { name: 'Arvelia: 3 regiments attacking from Testland North-East' })).toBe(arrow);
    const picture = within(arrow).getByTestId('attack-art');
    expect(picture.getAttribute('href')).toBe(ATTACK_ARROW_ART.url);
    expect(text(within(arrow).getByTestId('attack-count'))).toBe('3');
    expect(arrow.querySelector('circle')!.getAttribute('fill')).toBe(THEME.armyAttack);
    // The markers say it too
    expect(markersIn(container, '7-3')[0].getAttribute('aria-label')).toBe('Testland army: force size 4, 3 regiments, 4 militia, 3 attacking');
  });

  it("FR-273 FR-778 the arrow's tip lies 15 px short of the target marker's centre, its tail ARROW_MAX_PX back towards the source", () => {
    const { send } = warMap();
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: FIELD, toProvinceId: ARVELIA_P });
    const [view] = attackArrows(useGameStore.getState().game, N1);
    // Marker centres: Testland North-East's seat 7-3 (odd row: 7 x 42 + 21 + 1, 3 x 42 + 21), Arvelia's capital 11-4
    // (a minor's capital: its markers sit higher, 13 px down, and 5 px further out, FR-1336)
    const from = { x: 316, y: 147 };
    const to = { x: 458, y: 181 };
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const [ux, uy] = [(to.x - from.x) / length, (to.y - from.y) / length];
    const [a, b, c, d, e, f] = view.matrix;
    const apply = (p: { x: number; y: number }) => ({ x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f });
    const tail = apply(ATTACK_ARROW_ART.tail);
    const tip = apply(ATTACK_ARROW_ART.tip);
    expect(tip.x).toBeCloseTo(to.x - ux * 15, 1);
    expect(tip.y).toBeCloseTo(to.y - uy * 15, 1);
    expect(length - 30).toBeGreaterThan(ARROW_MAX_PX);
    expect(tail.x).toBeCloseTo(tip.x - ux * ARROW_MAX_PX, 1);
    expect(tail.y).toBeCloseTo(tip.y - uy * ARROW_MAX_PX, 1);
    // Uniform scale: the arrow keeps the pack's proportions
    expect(Math.hypot(a, b)).toBeCloseTo(Math.hypot(c, d), 6);
  });

  it('FR-273 a march and an attack from one province: one green and one red arrow; Cancel attack takes the red one away', () => {
    const { container, send } = warMap();
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: ['regiment-1', 'regiment-2'], toProvinceId: ARVELIA_P });
    send({ kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: ['regiment-3'], toProvinceId: NW1 });
    expect(attacks(container).map((a) => a.getAttribute('aria-label'))).toEqual(['Arvelia: 2 regiments attacking from Testland North-East']);
    expect(within(container).getAllByTestId('march-arrow').map((a) => a.getAttribute('aria-label'))).toEqual([
      'Testland North-West: 1 regiment marching in from Testland North-East',
    ]);
    send({ kind: 'cancelArmyMove', nationId: N1, regimentIds: ['regiment-1', 'regiment-2'] });
    expect(attacks(container)).toEqual([]);
  });
});
