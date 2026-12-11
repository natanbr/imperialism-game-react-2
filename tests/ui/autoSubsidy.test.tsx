// @vitest-environment jsdom
// Roadmap C8 (the owner's Q-14 answer of 2026-12-04, "Both follow the original game for now"; the Offer Sheet half is C9,
// FR-1122): the Foreign Minister's auto-subsidy in the Board of Trade's
// Trade policies. FR-916: a "Favoured partner: N%" button on a Minor Nation's row sends the existing setTradePolicy
// order with the smallest step that makes us its favoured trading partner (FR-914, FR-915). FR-917: Ctrl-click on a Minor
// Nation on the map or on its row's name in the List does the same. Seed 1 continent: Valdoria wins a tie at Arvelia.
// FR-1121: a rival that may not trade with the minor (FR-185) does not count, as the trade phase passes over it, so
// Valdoria holds a consulate in Arvelia here unless a test says not. FR-1123: the Diplomacy Information band's "Most
// favoured trading nation" passes over that rival too, so it never contradicts the button.
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MarketModal } from '@/components/MarketModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, pairKey, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { diplomacyRows, tradePolicyRows } from '@/components/diplomacy/diplomacyView';
import { countryInfo } from '@/components/diplomacy/worldMapView';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';

/** Testland at 30 points with Arvelia, Valdoria at 33 with a consulate there: 10% makes us favoured (5% gives 32.5). */
const start = (consulate = true, rivalConsulate = true): GameState => {
  let s = newGame({ seed: 1, world: 'continent' });
  const withConsulate = (nationId: string, has: boolean) =>
    has ? { consulates: [...s.diplomacy[pairKey(nationId, ARVELIA)].consulates, nationId].sort() } : {};
  s = setPair(s, N1, ARVELIA, { points: 30, ...withConsulate(N1, consulate) });
  return setPair(s, N2, ARVELIA, { points: 33, ...withConsulate(N2, rivalConsulate) });
};

let submitted: Order[] = [];
function openBoard(state: GameState) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isMarketOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
  render(<MarketModal />);
  fireEvent.click(within(dialog()).getByRole('tab', { name: 'Trade policies' }));
}

const dialog = () => screen.getByRole('dialog', { name: 'Board of Trade — Testland' });
const panel = () => within(dialog()).getByRole('tabpanel');
const policyMap = () => within(panel()).getByRole('group', { name: 'Trade policy map' });
const policyRow = (id: string) => within(panel()).getByTestId(`policy-row-${id}`);
const minister = (id: string) => within(policyRow(id)).queryByRole('button', { name: /^Favoured partner/ }) as HTMLButtonElement | null;
const step = (id: string, label: string) => within(within(policyRow(id)).getByRole('group')).getByRole('button', { name: label });
const description = (el: Element) =>
  (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => text(document.getElementById(id)!)).join(' ');
const showList = () => fireEvent.click(within(panel()).getByRole('button', { name: 'List' }));
const subsidy = (percent: number): Order => ({ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: percent, boycott: false } as Order);

describe('FR-916 the Foreign Minister button in Trade policies', () => {
  it('FR-916 a Minor Nation row shows "Favoured partner: 10%" and its press sends the existing setTradePolicy order', () => {
    openBoard(start());
    showList();
    const button = minister(ARVELIA)!;
    expect(text(button)).toBe('Favoured partner: 10%');
    expect(description(button)).toBe(
      "The Foreign Minister sets the smallest subsidy that makes us Arvelia's favoured trading partner, or 100% if none does; Ctrl-click Arvelia on the map does the same.",
    );
    fireEvent.click(button);
    expect(submitted).toEqual([subsidy(10)]);
    expect(step(ARVELIA, '10%').getAttribute('aria-pressed')).toBe('true');
    // the step is now the policy in force: nothing more to send
    fireEvent.click(minister(ARVELIA)!);
    expect(submitted).toHaveLength(1);
  });

  it('FR-916 already favoured: "Favoured partner: None" lowers a larger subsidy in force to none', () => {
    let s = start();
    s = setPair(s, N1, ARVELIA, { points: 40, subsidies: { [N1]: 50 } });
    openBoard(s);
    showList();
    expect(text(minister(ARVELIA)!)).toBe('Favoured partner: None');
    fireEvent.click(minister(ARVELIA)!);
    expect(submitted).toEqual([subsidy(0)]);
  });

  it('FR-916 keeps the boycott as it stands', () => {
    openBoard(start());
    showList();
    fireEvent.click(within(policyRow(ARVELIA)).getByRole('checkbox', { name: 'Boycott' }));
    fireEvent.click(minister(ARVELIA)!);
    expect(submitted.at(-1)).toEqual({ ...subsidy(10), boycott: true });
  });

  it('FR-916 FR-162 without a consulate the button is disabled with the step\'s refusal as its description, and sends nothing', () => {
    openBoard(start(false));
    showList();
    const button = minister(ARVELIA)!;
    expect(button.disabled).toBe(true);
    expect(description(button)).toMatch(/we need a consulate there first/);
    fireEvent.click(button);
    expect(submitted).toEqual([]);
  });

  it('FR-916 a Great Power row has no such button', () => {
    openBoard(start());
    showList();
    expect(minister(N2)).toBeNull();
    expect(minister(SUNDMARK)).not.toBeNull();
  });

  it('FR-916 the world market (which has no Board of Trade tabs) gives no row a Foreign Minister step', () => {
    const world = start();
    const rows = tradePolicyRows({ ...world, market: { ...world.market!, mode: 'world' } }, N1);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((row) => row.minister)).toEqual([]);
    expect(tradePolicyRows(world, N1).filter((row) => row.minister).map((row) => row.id)).toEqual(['minor-1', 'minor-2', 'minor-3', 'minor-4']);
  });
});

describe('FR-917 Ctrl-click a Minor Nation', () => {
  const countryButton = (name: string) => within(policyMap()).getByRole('button', { name });

  it('FR-917 a Ctrl-click on Arvelia on the map selects it and sends the order; a plain click only selects', () => {
    openBoard(start());
    fireEvent.click(countryButton('Arvelia, subsidy 0%'));
    expect(submitted).toEqual([]);
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(ARVELIA)]);

    fireEvent.click(countryButton('Sundmark, subsidy 0%'));
    fireEvent.click(countryButton('Arvelia, subsidy 0%'), { ctrlKey: true });
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(ARVELIA)]);
    expect(submitted).toEqual([subsidy(10)]);
  });

  it('FR-917 Cmd-click does the same; on the label too', () => {
    openBoard(start());
    fireEvent.click(policyMap().querySelector(`[data-annotation-for="${ARVELIA}"]`)!, { metaKey: true });
    expect(submitted).toEqual([subsidy(10)]);
  });

  it('FR-917 a Ctrl-click on a Great Power only selects it', () => {
    openBoard(start());
    fireEvent.click(countryButton('Arvelia, subsidy 0%'));
    fireEvent.click(countryButton('Valdoria, subsidy 0%'), { ctrlKey: true });
    expect(within(panel()).getAllByTestId(/^policy-row-/)).toEqual([policyRow(N2)]);
    expect(submitted).toEqual([]);
  });

  it('FR-917 without a consulate a Ctrl-click sends nothing', () => {
    openBoard(start(false));
    fireEvent.click(countryButton('Arvelia, subsidy 0%'), { ctrlKey: true });
    expect(submitted).toEqual([]);
  });

  it('FR-917 in the List a Ctrl-click on the row\'s name sends the order; a plain click sends nothing', () => {
    openBoard(start());
    showList();
    const name = within(policyRow(ARVELIA)).getByRole('rowheader');
    fireEvent.click(name);
    expect(submitted).toEqual([]);
    fireEvent.click(name, { ctrlKey: true });
    expect(submitted).toEqual([subsidy(10)]);
  });
});

describe('FR-1121 a rival that may not trade with the minor does not count', () => {
  it('FR-1121 FR-185 Valdoria at 33 with no consulate in Arvelia (the start state): "Favoured partner: None", and Ctrl-click sends nothing', () => {
    openBoard(start(true, false));
    showList();
    expect(text(minister(ARVELIA)!)).toBe('Favoured partner: None');
    // None is the policy in force: nothing to send
    fireEvent.click(minister(ARVELIA)!);
    fireEvent.click(within(policyRow(ARVELIA)).getByRole('rowheader'), { ctrlKey: true });
    expect(submitted).toEqual([]);
  });

  it('FR-1121 FR-185 Valdoria at war with Arvelia: the same', () => {
    openBoard(setPair(start(), N2, ARVELIA, { war: { aggressors: [N2], since: 1 } }));
    showList();
    expect(text(minister(ARVELIA)!)).toBe('Favoured partner: None');
  });
});

describe('FR-1123 the Information band names the Great Power the minor deals with first, as the Foreign Minister counts', () => {
  const favoured = (s: GameState, id = ARVELIA) =>
    countryInfo(s, N1, diplomacyRows(s, N1).find((r) => r.id === id)!).effects.filter((e) => e.kind === 'favoured');
  const ministerLabel = (s: GameState) => tradePolicyRows(s, N1).find((r) => r.id === ARVELIA)!.minister!.label;

  it('FR-1123 FR-185 Valdoria at 33 with no consulate in Arvelia, we at 30 with one: "Most favoured trading nation: us", as the button reads None', () => {
    const s = start(true, false);
    expect(favoured(s)).toEqual([{ kind: 'favoured', text: 'Most favoured trading nation: us' }]);
    expect(ministerLabel(s)).toBe('Favoured partner: None');
  });

  it('FR-1123 FR-185 Valdoria at war with Arvelia or boycotted by it: the same', () => {
    expect(favoured(setPair(start(), N2, ARVELIA, { war: { aggressors: [N2], since: 1 } })).map((e) => e.text)).toEqual(['Most favoured trading nation: us']);
    expect(favoured(setPair(start(), N2, ARVELIA, { boycotts: [ARVELIA] })).map((e) => e.text)).toEqual(['Most favoured trading nation: us']);
  });

  it('FR-1123 FR-1070 Valdoria with its consulate is first, as before, with its flag', () => {
    const s = start();
    expect(favoured(s)).toEqual([{ kind: 'favoured', text: 'Most favoured trading nation: Valdoria', nationId: N2 }]);
    expect(ministerLabel(s)).toBe('Favoured partner: 10%');
  });

  it('FR-1123 we may not trade there but Valdoria may: Valdoria, though we have more points', () => {
    const s = setPair(start(false, true), N1, ARVELIA, { points: 40 });
    expect(favoured(s).map((e) => e.text)).toEqual(['Most favoured trading nation: Valdoria']);
  });

  it('FR-1123 FR-1070 when no Great Power may trade with the minor (no consulate anywhere, as at the start) it names the first in the ranking, as before', () => {
    expect(favoured(start(false, false)).map((e) => e.text)).toEqual(['Most favoured trading nation: Valdoria']);
    expect(favoured(setPair(start(false, false), N1, ARVELIA, { points: 40 })).map((e) => e.text)).toEqual(['Most favoured trading nation: us']);
  });
});
