// @vitest-environment jsdom
// M8 UI half. FR-211 (plan M8; Imp1 Garrison Book, rules 11 section 5.2): a dialog named "Army in Testland South-West"
// shows "Force Size: 4" and lists each regiment with its name, category, ARMS, a health bar with its number ("80%") and a
// status: "Defending" (militia), "Available", "Marching to Testland North-East" or "Disband ordered". Controls: a checkbox
// per Available regiment; a "March to" select with the bordering provinces (own ones in M8) and "March" (`moveArmy`);
// "Cancel march" (`cancelArmyMove`); "Disband", asking in place first (`disbandRegiments`). A control whose order
// `validateOrder` would refuse is disabled with the refusal text (visible, and its accessible description). Store flag
// `armyProvinceId`. Every control sends one order through submitOrder (FR-022).
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ArmyModal } from '@/components/ArmyModal';
import { StatsDialog } from '@/components/HUD/StatsDialog';
import { readSave, saveOf } from '@/store/persistence';
import { useGameStore } from '@/store/rootStore';
import { newGame, transferProvince, tryApplyOrder, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { ARVELIA, ARVELIA_P, clearArmy, continent, idOf, NE1, NW1, NW2, patchRegiment, relocate, SE1, SW1, SW2 } from '../engine/armyFixtures';
import { setPair } from '../engine/fixtures';
import { applyOrder } from '@/engine/orders/apply';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const TITLE = 'Army in Testland South-West';
let submitted: Order[] = [];

/**
 * Opens the Army screen of the province on `state` for the player and records every order it submits. FR-718: the
 * screen ticks the free active regiments as it opens; these older tests start from no ticks, as before FR-718, unless
 * `autoTicks` keeps them.
 */
function openArmy(state: GameState, provinceId = SW1, { autoTicks = false } = {}) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, armyProvinceId: provinceId });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
  const view = render(<ArmyModal />);
  if (!autoTicks) act(() => useGameStore.getState().selectRegiments(provinceId, []));
  return view;
}

/** FR-718: the Army screen's Defend tab (militia and the regiments set to defend). */
const defendTab = () => fireEvent.click(within(dialog()).getByRole('tab', { name: /^Defend/ }));

const dialog = () => screen.getByRole('dialog', { name: TITLE });
const rowOf = (name: string) => within(dialog()).getByTestId(`regiment-${name}`);
const cellOf = (name: string, part: string) => text(within(rowOf(name)).getByTestId(part));
const statusOf = (name: string) => cellOf(name, 'status');
/** The text of the elements an element's aria-describedby names: its accessible description. */
const description = (el: HTMLElement): string =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
const button = (name: string | RegExp) => within(dialog()).getByRole('button', { name }) as HTMLButtonElement;
const now = () => useGameStore.getState().game;
const SW_REGIMENTS = ['1st Regulars', '2nd Regulars', '1st Artillery', '9th Minutemen', '10th Minutemen', '11th Minutemen', '12th Minutemen'];

function openGarrison(game: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  render(<StatsDialog onClose={() => {}} />);
  fireEvent.keyDown(screen.getByRole('tab', { name: 'Overview' }), { key: 'End' });
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Garrison Book', selected: true }));
  return screen.getByRole('tabpanel', { name: 'Garrison Book' });
}

const provincePicker = (pane: HTMLElement) => within(pane).getByRole<HTMLSelectElement>('combobox', { name: /province/i });
const selectProvince = (pane: HTMLElement, id: string) => fireEvent.change(provincePicker(pane), { target: { value: id } });

describe('FR-613 Garrison Book in Stats', () => {
  it('shows each regiment at its origin with its type, health and Army status, including militia; inspecting issues no orders', () => {
    let game = continent();
    game = patchRegiment(game, idOf(game, N1, '1st Regulars'), { health: 65 });
    game = applyOrder(game, { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NE1,
      regimentIds: [idOf(game, N1, '1st Regulars')] });
    game = applyOrder(game, { kind: 'disbandRegiments', nationId: N1, provinceId: SW1, regimentIds: [idOf(game, N1, '1st Artillery')] });
    const pane = openGarrison(game);
    selectProvince(pane, SW1);
    const table = within(within(pane).getByRole('table'));
    expect(table.getAllByRole('row')).toHaveLength(SW_REGIMENTS.length + 1);
    for (const name of SW_REGIMENTS) expect(table.getByText(name, { exact: true })).toBeTruthy();
    expect(table.getByRole('row', { name: /1st Regulars.*Regulars.*65%.*Marching to Testland North-East/i })).toBeTruthy();
    expect(table.getByRole('row', { name: /1st Artillery.*Artillery.*100%.*Disband ordered/i })).toBeTruthy();
    expect(table.getByRole('row', { name: /9th Minutemen.*Minutemen.*100%.*Defending/i })).toBeTruthy();
    expect(text(pane)).toMatch(/Force Size:\s*4/i);
    expect(within(pane).queryByRole('button')).toBeNull();
    expect(within(pane).queryByRole('checkbox')).toBeNull();
    selectProvince(pane, NE1);
    expect(within(pane).queryByText('1st Regulars')).toBeNull();
    expect(text(pane)).toMatch(/Force Size:\s*0/i);
    expect(useGameStore.getState().game).toBe(game);
    expect(useGameStore.getState().ordersThisTurn).toEqual([]);
  });

  it('drops a captured selection on restore and handles an empty owned province and a world without provinces', () => {
    const game = clearArmy(continent(), N1, NE1);
    const pane = openGarrison(game);
    selectProvince(pane, NE1);
    expect(text(pane)).toMatch(/no regiments?\b/i);
    expect(text(pane)).toMatch(/Force Size:\s*0/i);
    selectProvince(pane, SW1);
    const captured = transferProvince(game, SW1, 'nation-2');
    const saved = saveOf({ ...useGameStore.getState(), game: captured });
    const slot = readSave({ getItem: () => JSON.stringify(saved) });
    if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
    act(() => useGameStore.getState().restoreGame(slot.save));
    const options = Array.from(provincePicker(pane).options, o => o.value);
    expect(options.sort()).toEqual([NE1, NW1, SE1].sort());
    expect(options).toContain(provincePicker(pane).value);
    expect(within(pane).queryByText('1st Artillery')).toBeNull();
    act(() => useGameStore.setState({ game: newGame({ seed: 1, world: 'two-islands' }) }));
    expect(text(pane)).toMatch(/no (?:owned )?provinces?/i);
    expect(within(pane).queryByRole('table')).toBeNull();
  });

  // M18k play-test F4. FR-645: one line under the roster says what Force Size counts, so Force Size 0 above militia is
  // explained (it agrees with the Army screen's Arms legend, FR-265).
  it('FR-645 a militia-only province reads Force Size 0 above its Minutemen, and the note under the roster says why', () => {
    const pane = openGarrison(clearArmy(continent(), N1, NE1));
    selectProvince(pane, NW1);
    expect(text(pane)).toMatch(/Force Size:\s*0/);
    expect(within(pane).getAllByRole('row', { name: /Minutemen.*Defending/ }).length).toBeGreaterThan(0);
    const note = within(pane).getByTestId('force-size-note');
    expect(text(note)).toBe('Force Size adds up the armaments of our regiments here. Militia carry none, so they add 0.');
    expect(within(pane).getByRole('table').compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(pane).queryByRole('button')).toBeNull();
    // M18k review: a mixed province (Regulars, Artillery and Minutemen) counts the non-militia arms and keeps the note
    selectProvince(pane, SW1);
    expect(text(pane)).toMatch(/Force Size:\s*4/);
    expect(within(pane).getAllByRole('row', { name: /Minutemen.*Defending/ }).length).toBeGreaterThan(0);
    expect(text(within(pane).getByTestId('force-size-note'))).toBe('Force Size adds up the armaments of our regiments here. Militia carry none, so they add 0.');
    selectProvince(pane, NE1);
    expect(within(pane).queryByTestId('force-size-note')).toBeNull();
    expect(text(pane)).toContain('No regiment of ours is here.');
  });

  it('NR-040 FR-497 own roster and accessible markup stay identical across rival march orders and Normal or Demo', () => {
    const game = continent();
    const rivalMarch = tryApplyOrder(game, { kind: 'moveArmy', nationId: 'nation-2', fromProvinceId: SW2, toProvinceId: NW2,
      regimentIds: [idOf(game, 'nation-2', '1st Regulars')] });
    expect(rivalMarch.result.ok).toBe(true);
    const pane = openGarrison(game);
    selectProvince(pane, SW1);
    const baseline = pane.innerHTML;
    for (const variant of [rivalMarch.state, { ...game, difficulty: 'demo' as const }, { ...rivalMarch.state, difficulty: 'demo' as const }]) {
      act(() => useGameStore.setState({ game: variant }));
      expect(pane.innerHTML).toBe(baseline);
    }
  });
});

describe('FR-211 the Army screen: what it shows', () => {
  it('FR-211 the dialog is named "Army in Testland South-West" and shows "Force Size: 4"', () => {
    openArmy(continent());
    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(text(within(dialog()).getByRole('heading', { level: 2 }))).toBe(TITLE);
    expect(text(within(dialog()).getByTestId('force-size'))).toBe('Force Size: 4');
  });

  it('FR-211 one row per regiment: the regiments that may march first, then the militia, each by id', () => {
    openArmy(continent());
    const names = () => within(dialog()).getAllByTestId(/^regiment-/).map((r) => r.dataset.testid?.replace('regiment-', ''));
    // FR-718: the Active tab first, then the militia in the Defend tab
    const active = names();
    defendTab();
    expect([...active, ...names()]).toEqual(SW_REGIMENTS);
  });

  it('FR-211 each row: name, category, ARMS, health with its number, status', () => {
    openArmy(continent());
    expect([cellOf('1st Regulars', 'category'), cellOf('1st Regulars', 'arms'), cellOf('1st Regulars', 'health'), statusOf('1st Regulars')]).toEqual([
      'Regular Infantry',
      '1',
      '100%',
      'Available',
    ]);
    expect([cellOf('1st Artillery', 'category'), cellOf('1st Artillery', 'arms'), statusOf('1st Artillery')]).toEqual(['Heavy Artillery', '2', 'Available']);
    // The column heads name what the cells hold
    expect(within(dialog()).getAllByRole('columnheader').map((th) => text(th))).toEqual(['Regiment', 'Category', 'Arms', 'Health', 'Status']);
    defendTab();
    expect([cellOf('9th Minutemen', 'category'), cellOf('9th Minutemen', 'arms'), statusOf('9th Minutemen')]).toEqual(['Militia', '0', 'Defending']);
  });

  it("FR-272 each row shows the regiment's picture from the art pack beside its name, decorative (alt \"\")", () => {
    openArmy(continent());
    const picture = (name: string) => {
      const img = rowOf(name).querySelector('img')!;
      return [img.getAttribute('src'), img.getAttribute('alt')];
    };
    expect(picture('1st Regulars')).toEqual(['/assets/ink-and-wash/army/regulars.png', '']);
    expect(picture('1st Artillery')).toEqual(['/assets/ink-and-wash/army/heavy-artillery.png', '']);
    // The checkbox keeps the regiment's name as its own
    expect(within(rowOf('1st Regulars')).getByRole('checkbox', { name: '1st Regulars' })).toBeTruthy();
    defendTab();
    expect(picture('9th Minutemen')).toEqual(['/assets/ink-and-wash/army/militia.png', '']);
  });

  it('FR-211 the health bar: as wide as the health, with its number ("80%")', () => {
    const s = continent();
    openArmy(patchRegiment(s, idOf(s, N1, '2nd Regulars'), { health: 80 }));
    expect(cellOf('2nd Regulars', 'health')).toBe('80%');
    const bar = within(rowOf('2nd Regulars')).getByTestId('health-bar');
    expect(bar.style.width).toBe('80%');
    expect(within(rowOf('1st Regulars')).getByTestId('health-bar').style.width).toBe('100%');
  });

  it('FR-211 a checkbox per Available regiment, named by the regiment; none for the militia', () => {
    openArmy(continent());
    expect(within(dialog()).getAllByRole('checkbox').map((c) => c.getAttribute('aria-label') ?? text(c.closest('label')!))).toEqual([
      'Tick all: Active regiments',
      '1st Regulars',
      '2nd Regulars',
      '1st Artillery',
    ]);
    defendTab();
    expect(within(rowOf('9th Minutemen')).queryByRole('checkbox')).toBeNull();
  });

  it('FR-211 "March to" lists the bordering provinces of ours, in province order', () => {
    openArmy(continent());
    const select = within(dialog()).getByRole('combobox', { name: 'March to' }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual(['Testland North-West', 'Testland North-East', 'Testland South-East']);
    expect([...select.options].map((o) => o.value)).toEqual([NW1, NE1, SE1]);
  });

  it('FR-261 FR-266 the header shows the army upkeep at End Turn for all provinces; a disband ordered takes its regiments out of it', () => {
    openArmy(continent());
    expect(text(within(dialog()).getByTestId('army-upkeep'))).toBe('Army upkeep at End Turn: $100 for all provinces');
    expect(within(dialog()).queryByTestId('army-upkeep-warning')).toBeNull();

    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Artillery' }));
    fireEvent.click(button('Disband'));
    fireEvent.click(button('Yes, disband'));
    expect(text(within(dialog()).getByTestId('army-upkeep'))).toBe('Army upkeep at End Turn: $50 for all provinces');
  });

  it("FR-266 this province's upkeep apart from the nation's: $100 here in the capital province, $50 after a disband", () => {
    openArmy(continent());
    expect(text(within(dialog()).getByTestId('army-upkeep-here'))).toBe('Upkeep here: $100 a turn');

    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Artillery' }));
    fireEvent.click(button('Disband'));
    fireEvent.click(button('Yes, disband'));
    expect(text(within(dialog()).getByTestId('army-upkeep-here'))).toBe('Upkeep here: $50 a turn');
  });

  it('FR-266 a militia-only province reads $0 here and the whole army\'s $100 at End Turn', () => {
    openArmy(continent(), NW1);
    const nw = screen.getByRole('dialog', { name: 'Army in Testland North-West' });
    expect(text(within(nw).getByTestId('army-upkeep-here'))).toBe('Upkeep here: $0 a turn');
    expect(text(within(nw).getByTestId('army-upkeep'))).toBe('Army upkeep at End Turn: $100 for all provinces');
  });

  it('FR-265 a legend under the table says what Arms is, and the Arms column head carries it as its description', () => {
    openArmy(continent());
    const legend = within(dialog()).getByTestId('arms-legend');
    expect(text(legend)).toBe('Arms: armaments per regiment; each costs $25 a turn and counts toward force size');
    const arms = within(dialog()).getByRole('columnheader', { name: 'Arms' });
    expect(description(arms)).toBe('Arms: armaments per regiment; each costs $25 a turn and counts toward force size');
    // Under the table, not inside it
    expect(within(dialog()).getByRole('table').contains(legend)).toBe(false);
    expect(legend.compareDocumentPosition(within(dialog()).getByRole('table')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  // FR-393 (M12, lane L1) words the warning: how much is short and which regiments go
  it('FR-261 FR-393 review F2: with less cash than the upkeep the screen warns how much is short and which regiment would be disbanded', () => {
    openArmy({ ...continent(), nations: continent().nations.map((n) => (n.id === N1 ? { ...n, treasury: 60 } : n)) });
    const warning = within(dialog()).getByTestId('army-upkeep-warning');
    expect(warning.getAttribute('role')).toBe('status');
    expect(text(warning)).toBe(
      "Army upkeep of $100 is due at End Turn and the treasury will hold $60: $40 short. Unless this turn's sales bring in $40, 1 regiment is disbanded (1st Artillery)."
    );
  });

  it("FR-211 the store flag armyProvinceId opens it; the close button and Escape clear it", () => {
    const first = openArmy(continent());
    fireEvent.click(button('Close army'));
    expect(useGameStore.getState().armyProvinceId).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    first.unmount();

    openArmy(continent());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useGameStore.getState().armyProvinceId).toBeNull();
  });

  it('FR-211 openArmy names the province and clears a refusal left from the map (FR-055)', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1 });
    useGameStore.getState().submitOrder({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [], toProvinceId: NW1 });
    expect(useGameStore.getState().lastRejection).not.toBeNull();
    act(() => useGameStore.getState().openArmy(SW1));
    expect(useGameStore.getState().armyProvinceId).toBe(SW1);
    expect(useGameStore.getState().lastRejection).toBeNull();
  });
});

describe('FR-211 the Army screen: March and Cancel march', () => {
  it('FR-211 with nothing ticked, March is disabled and says why, as text and as its description', () => {
    openArmy(continent());
    const march = button('March');
    expect(march.disabled).toBe(true);
    expect(text(within(dialog()).getByTestId('march-reason'))).toBe('Tick the regiments to march first.');
    expect(description(march)).toBe('Tick the regiments to march first.');
  });

  it('FR-211 tick 1st Regulars, pick Testland North-East, March: one moveArmy order, the row now "Marching to Testland North-East"', () => {
    openArmy(continent());
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Regulars' }));
    fireEvent.change(within(dialog()).getByRole('combobox', { name: 'March to' }), { target: { value: NE1 } });
    const march = button('March');
    expect(march.disabled).toBe(false);
    expect(within(dialog()).queryByTestId('march-reason')).toBeNull();
    fireEvent.click(march);

    const s = now();
    expect(submitted).toEqual([{ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [idOf(s, N1, '1st Regulars')], toProvinceId: NE1 }]);
    expect(statusOf('1st Regulars')).toBe('Marching to Testland North-East');
    expect(within(rowOf('1st Regulars')).queryByRole('checkbox')).toBeNull();
    // The ticks went with the order
    expect(within(dialog()).getAllByRole('checkbox').every((c) => !(c as HTMLInputElement).checked)).toBe(true);
  });

  it('FR-211 several regiments march with one order, in the order of the list', () => {
    openArmy(continent());
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Artillery' }));
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '2nd Regulars' }));
    fireEvent.click(button('March'));
    const s = now();
    expect(submitted).toEqual([
      { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [idOf(s, N1, '2nd Regulars'), idOf(s, N1, '1st Artillery')], toProvinceId: NW1 },
    ]);
    expect([statusOf('2nd Regulars'), statusOf('1st Artillery')]).toEqual(['Marching to Testland North-West', 'Marching to Testland North-West']);
  });

  it('FR-211 "Cancel march" on a marching regiment sends cancelArmyMove for it; it is Available again', () => {
    openArmy(continent());
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Regulars' }));
    fireEvent.click(button('March'));
    const cancel = within(rowOf('1st Regulars')).getByRole('button', { name: 'Cancel march of 1st Regulars' });
    expect(text(cancel)).toBe('Cancel march');
    fireEvent.click(cancel);
    expect(submitted.at(-1)).toEqual({ kind: 'cancelArmyMove', nationId: N1, regimentIds: [idOf(now(), N1, '1st Regulars')] });
    expect(statusOf('1st Regulars')).toBe('Available');
    expect(within(rowOf('1st Regulars')).getByRole('checkbox')).toBeTruthy();
  });

  it('FR-211 FR-230 a province with no bordering province of ours: "March to" offers only the attacks on the bordering foreign ones', () => {
    // Testland keeps only its South-West province (hand-built: the other three given to Valdoria). Since M9 the bordering
    // provinces of other countries are "Attack ..." entries (FR-230), so the select is no longer empty here.
    let s = continent();
    for (const p of [NW1, NE1, SE1]) s = transferProvince(s, p, 'nation-2');
    // FR-1627: at peace there is nowhere to go; at war the attacks are offered
    const peace = openArmy(s);
    expect((within(dialog()).getByRole('combobox', { name: 'March to' }) as HTMLSelectElement).options).toHaveLength(0);
    peace.unmount();
    openArmy(setPair(s, N1, 'nation-2', { war: { since: 1, aggressors: [N1] } }));
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Regulars' }));
    const select = within(dialog()).getByRole('combobox', { name: 'March to' }) as HTMLSelectElement;
    expect([...select.options].map((o) => [o.text, o.value])).toEqual([
      ['Attack Testland North-West', NW1],
      ['Attack Testland North-East', NE1],
      ['Attack Testland South-East', SE1],
    ]);
    expect(within(dialog()).queryByRole('button', { name: 'March' })).toBeNull();
    expect(button('Attack…').disabled).toBe(false);
  });

  it('FR-211 a province with no bordering province at all (an island): the select is empty and March says why', () => {
    // Hand-built: Sundmark's island province given to Testland, with 1st Regulars in it
    const s = relocate(transferProvince(continent(), 'province-minor-2', N1), ['regiment-1'], 'province-minor-2');
    openArmy(s, 'province-minor-2');
    const island = screen.getByRole('dialog', { name: 'Army in Sundmark' });
    fireEvent.click(within(island).getByRole('checkbox', { name: '1st Regulars' }));
    const select = within(island).getByRole('combobox', { name: 'March to' }) as HTMLSelectElement;
    expect(select.options).toHaveLength(0);
    expect(select.disabled).toBe(true);
    expect((within(island).getByRole('button', { name: 'March' }) as HTMLButtonElement).disabled).toBe(true);
    expect(text(within(island).getByTestId('march-reason'))).toBe('No province of ours borders this one.');
  });
});

describe('FR-211 the Army screen: Disband, asked in place', () => {
  it('FR-211 with nothing ticked, Disband is disabled and says why', () => {
    openArmy(continent());
    const disband = button('Disband');
    expect(disband.disabled).toBe(true);
    expect(text(within(dialog()).getByTestId('disband-reason'))).toBe('Tick the regiments to disband first.');
    expect(description(disband)).toBe('Tick the regiments to disband first.');
  });

  it('FR-211 Disband asks first; "Keep them" sends nothing and gives the focus back to Disband', () => {
    openArmy(continent());
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '2nd Regulars' }));
    fireEvent.click(button('Disband'));
    const question = within(dialog()).getByRole('group', { name: 'Confirm disband' });
    expect(text(within(question).getByTestId('disband-question'))).toBe(
      'Disband 2nd Regulars? They leave at End Turn; no money, armaments or workers come back.'
    );
    fireEvent.click(within(question).getByRole('button', { name: 'Keep them' }));
    expect(submitted).toEqual([]);
    expect(within(dialog()).queryByRole('group', { name: 'Confirm disband' })).toBeNull();
    expect(document.activeElement).toBe(button('Disband'));
  });

  it('FR-211 "Yes, disband" sends one disbandRegiments order; the row reads "Disband ordered" and has no checkbox', () => {
    openArmy(continent());
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '2nd Regulars' }));
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Artillery' }));
    fireEvent.click(button('Disband'));
    expect(text(within(dialog()).getByTestId('disband-question'))).toBe(
      'Disband 2nd Regulars and 1st Artillery? They leave at End Turn; no money, armaments or workers come back.'
    );
    fireEvent.click(button('Yes, disband'));
    const s = now();
    expect(submitted).toEqual([{ kind: 'disbandRegiments', nationId: N1, provinceId: SW1, regimentIds: [idOf(s, N1, '2nd Regulars'), idOf(s, N1, '1st Artillery')] }]);
    expect(statusOf('2nd Regulars')).toBe('Disband ordered');
    expect(within(rowOf('2nd Regulars')).queryByRole('checkbox')).toBeNull();
    expect(within(dialog()).queryByRole('group', { name: 'Confirm disband' })).toBeNull();
  });

  it('FR-211 review F4: "Cancel disband" on a disband-ordered row sends cancelDisband for it; it is Available again', () => {
    openArmy(continent());
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Artillery' }));
    fireEvent.click(button('Disband'));
    fireEvent.click(button('Yes, disband'));
    const cancel = within(rowOf('1st Artillery')).getByRole('button', { name: 'Cancel disband of 1st Artillery' });
    expect(text(cancel)).toBe('Cancel disband');

    fireEvent.click(cancel);

    expect(submitted.at(-1)).toEqual({ kind: 'cancelDisband', nationId: N1, regimentIds: [idOf(now(), N1, '1st Artillery')] });
    expect(statusOf('1st Artillery')).toBe('Available');
    expect(within(rowOf('1st Artillery')).getByRole('checkbox')).toBeTruthy();
  });

  it('FR-211 Escape while the question is shown keeps the regiments and leaves the dialog open', () => {
    openArmy(continent());
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '2nd Regulars' }));
    fireEvent.click(button('Disband'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(submitted).toEqual([]);
    expect(dialog()).toBeTruthy();
    expect(within(dialog()).queryByRole('group', { name: 'Confirm disband' })).toBeNull();
  });
});

describe('FR-211 a refused order: the control is disabled with the refusal text', () => {
  it('FR-211 after the game is over March, Disband and Cancel march are disabled and say "The game is over."', () => {
    const s = continent();
    // A march ordered before the end, then the game over (hand-built)
    useGameStore.setState({ ...useGameStore.getInitialState(), game: s, activeNationId: N1 });
    const marched = useGameStore.getState().submitOrder({ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, regimentIds: [idOf(s, N1, '1st Regulars')], toProvinceId: NW1 });
    expect(marched).toEqual({ ok: true });
    const over: GameState = { ...useGameStore.getState().game, gameOver: { turn: 40, year: 1824, scores: [] } as unknown as GameState['gameOver'] };
    openArmy(over);
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '2nd Regulars' }));
    for (const [name, reasonId] of [['March', 'march-reason'], ['Disband', 'disband-reason']] as const) {
      expect(button(name).disabled).toBe(true);
      expect(text(within(dialog()).getByTestId(reasonId))).toBe('The game is over.');
      expect(description(button(name))).toBe('The game is over.');
    }
    const cancel = within(rowOf('1st Regulars')).getByRole('button', { name: 'Cancel march of 1st Regulars' }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(true);
    expect(description(cancel)).toBe('The game is over.');
  });

  it('FR-267 (replaces the militia-only text of FR-211, review F1): a militia-only province (3 of our 4 on a new game) has no "March to", March or Disband, and says why once', () => {
    openArmy(continent(), NW1);
    const nw = screen.getByRole('dialog', { name: 'Army in Testland North-West' });
    expect(within(nw).queryAllByRole('checkbox')).toEqual([]);
    expect(within(nw).queryByRole('combobox', { name: 'March to' })).toBeNull();
    expect(within(nw).queryByRole('button', { name: 'March' })).toBeNull();
    expect(within(nw).queryByRole('button', { name: 'Disband' })).toBeNull();
    expect(within(nw).queryByTestId('march-reason')).toBeNull();
    expect(within(nw).queryByTestId('disband-reason')).toBeNull();
    const militia = 'Militia defend their province: they cannot march or be disbanded.';
    expect(within(nw).getAllByText(militia)).toHaveLength(1);
    expect(text(within(nw).getByTestId('army-no-orders'))).toBe(militia);
    // The rows are still listed, each "Defending"
    expect(within(nw).getAllByTestId('status').map((s) => text(s))).toEqual(['Defending', 'Defending', 'Defending', 'Defending']);
  });

  it('FR-267 a province with a regiment that may march keeps its controls, and the militia-only line is not shown', () => {
    openArmy(continent());
    expect(within(dialog()).queryByTestId('army-no-orders')).toBeNull();
    expect(within(dialog()).getByRole('combobox', { name: 'March to' })).toBeTruthy();
    expect(button('March')).toBeTruthy();
    expect(button('Disband')).toBeTruthy();
  });

  it('FR-211 review F1: once every regiment here is marching or to be disbanded, March and Disband say so, not "tick"', () => {
    openArmy(continent());
    for (const name of ['1st Regulars', '2nd Regulars']) fireEvent.click(within(dialog()).getByRole('checkbox', { name }));
    fireEvent.click(button('March'));
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: '1st Artillery' }));
    fireEvent.click(button('Disband'));
    fireEvent.click(button('Yes, disband'));

    expect(within(dialog()).queryAllByRole('checkbox')).toEqual([]);
    for (const reasonId of ['march-reason', 'disband-reason']) {
      expect(text(within(dialog()).getByTestId(reasonId))).toBe('Every regiment here already has an order this turn.');
    }
  });

  it('FR-211 no army of ours in the province (all disbanded or marched away): the dialog says so', () => {
    const s = continent();
    openArmy({ ...s, armies: s.armies.filter((a) => !(a.ownerId === N1 && a.provinceId === SW1)) });
    expect(text(within(dialog()).getByTestId('no-army'))).toBe('No regiment of ours is here.');
    expect(text(within(dialog()).getByTestId('force-size'))).toBe('Force Size: 0');
  });
});

// FR-420 (ARMY-WAR-14): one button cancels a whole planned attack, one cancelArmyMove a regiment, sent together
describe('FR-420 cancel a whole attack', () => {
  const NE_TITLE = 'Army in Testland North-East';
  const FIELD = ['regiment-1', 'regiment-2', 'regiment-3'];
  const atWar = (s: GameState, a: string, b: string): GameState =>
    setPair(s, a, b, { war: { aggressors: [a], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
  /** The field army in Testland North-East; Valdoria holds Testland North-West (hand-built); at war with both neighbours. */
  function border(): GameState {
    let s = atWar(atWar(relocate(continent('world'), FIELD, NE1), N1, ARVELIA), N1, 'nation-2');
    s = { ...s, provinces: s.provinces.map((p) => (p.id === NW1 ? { ...p, ownerId: 'nation-2', name: 'Valdoria North-West' } : p)) };
    return clearArmy(s, N1, NW1);
  }
  /** 1st Regulars and 1st Artillery attack Arvelia, 2nd Regulars attacks Valdoria North-West. */
  function twoAttacks(): GameState {
    let s = applyOrder(border(), { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: ['regiment-1', 'regiment-3'], toProvinceId: ARVELIA_P });
    s = applyOrder(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: ['regiment-2'], toProvinceId: NW1 });
    return s;
  }
  const ne = () => screen.getByRole('dialog', { name: NE_TITLE });
  const planned = () => within(ne()).getByRole('group', { name: 'Planned attacks' });
  const statusIn = (name: string) => text(within(within(ne()).getByTestId(`regiment-${name}`)).getByTestId('status'));

  it('FR-420 one "Cancel attack on <province>" per planned attack, in the rows\' order', () => {
    openArmy(twoAttacks(), NE1);
    expect(within(planned()).getAllByRole('button').map((b) => text(b))).toEqual(['Cancel attack on Arvelia', 'Cancel attack on Valdoria North-West']);
  });

  it('FR-420 it sends one cancelArmyMove a regiment of that attack, together; the other attack stays', () => {
    openArmy(twoAttacks(), NE1);
    fireEvent.click(within(planned()).getByRole('button', { name: 'Cancel attack on Arvelia' }));
    expect(submitted).toEqual([
      { kind: 'cancelArmyMove', nationId: N1, regimentIds: ['regiment-1'] },
      { kind: 'cancelArmyMove', nationId: N1, regimentIds: ['regiment-3'] },
    ]);
    expect([statusIn('1st Regulars'), statusIn('1st Artillery'), statusIn('2nd Regulars')]).toEqual(['Available', 'Available', 'Attacking Valdoria North-West']);
    expect(within(planned()).getAllByRole('button').map((b) => text(b))).toEqual(['Cancel attack on Valdoria North-West']);
  });

  it('FR-420 the per-regiment Cancel stays', () => {
    openArmy(twoAttacks(), NE1);
    fireEvent.click(within(within(ne()).getByTestId('regiment-1st Artillery')).getByRole('button', { name: 'Cancel attack of 1st Artillery' }));
    expect(submitted).toEqual([{ kind: 'cancelArmyMove', nationId: N1, regimentIds: ['regiment-3'] }]);
    expect(within(planned()).getAllByRole('button').map((b) => text(b))).toEqual(['Cancel attack on Arvelia', 'Cancel attack on Valdoria North-West']);
  });

  it('FR-420 no attack planned (none, or a march only): no such button', () => {
    openArmy(border(), NE1);
    expect(within(ne()).queryByRole('group', { name: 'Planned attacks' })).toBeNull();
  });
});
