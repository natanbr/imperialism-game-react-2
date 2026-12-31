// @vitest-environment jsdom
// Owner 2026-12-30: "the who trades this should probably be part of 'diplomacy > trade' screen with quick access way to open
// that popup". FR-1688 the goods picker; FR-1689 who sells and buys the good, on the map and in the panel; FR-1690 the way in
// from the Board of Trade and back.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { traderMap, tradersOf } from '@/components/diplomacy/whoTradesView';
import { worldMapCountries } from '@/components/diplomacy/worldMapView';
import { boardOfTrade, newGame } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { TradeCommodity } from '@/types/Market';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { countryTab, dialog, ours, pick, queryTile, showScreen, tile, worldMap } from './diplomacyPick';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const open = (state: GameState = start()) => {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  return render(<DiplomacyModal />);
};
/** A good some minor sells, with that minor. */
const sold = (s: GameState) => {
  const row = boardOfTrade(s, N1).find((r) => r.sellers.length > 0)!;
  return { good: row.commodity, minor: row.sellers[0].minorId, units: row.sellers[0].units };
};
const nobodys = (s: GameState): TradeCommodity => boardOfTrade(s, N1).find((r) => r.sellers.length + r.buyers.length === 0)!.commodity;

describe('FR-1689 who trades a good', () => {
  it('names each minor with its units, and why we cannot trade with it', () => {
    const s = start();
    const { good, minor, units } = sold(s);
    const of = (state: GameState) => tradersOf(state, N1, good).find((t) => t.id === minor)!;
    expect(of(s)).toMatchObject({ side: 'sells', units, barred: { text: 'we need a consulate there first', icon: 'consulate' } });
    expect(of(setPair(s, N1, minor, { consulates: [N1] })).barred).toBeUndefined();
    expect(of(setPair(s, N1, minor, { war: { aggressors: [N1], since: 1 } })).barred?.icon).toBe('war');
  });

  it("a Great Power's units are those of its last round, never its orders of this turn (FR-497)", () => {
    const s = start();
    const { good } = sold(s);
    const order = { sell: {}, buy: { [good]: 2 } };
    const now = { ...s, market: { ...s.market, orders: { ...s.market?.orders, [N2]: order } } } as GameState;
    expect(tradersOf(now, N1, good).some((t) => t.id === N2)).toBe(false);
    const last = { ...s, market: { ...s.market, lastOrders: { [N2]: order } } } as GameState;
    expect(tradersOf(last, N1, good).find((t) => t.id === N2)).toMatchObject({ side: 'buys', units: 2, lastTurn: true, text: 'Valdoria wanted 2 last turn' });
  });

  it('on the map the traders keep their colour and carry their units; the others turn pale', () => {
    const s = start();
    const { good, minor, units } = sold(s);
    const plain = worldMapCountries(s, N1, 'policies', []);
    const map = traderMap(plain, tradersOf(s, N1, good));
    const at = map.find((c) => c.id === minor)!;
    expect(at.fill).toBe(plain.find((c) => c.id === minor)!.fill);
    expect(at.badges[0]).toMatchObject({ kind: 'sells', icon: 'exports', text: String(units), barred: 'consulate' });
    const none = map.find((c) => !c.home && c.badges.length === 0)!;
    expect(none.fill).not.toBe(plain.find((c) => c.id === none.id)!.fill);
    expect(none.label).toMatch(/, does not trade it$/);
  });
});

describe('FR-1688 the goods picker on the Trade screen', () => {
  it('a good picked shows its traders in place of the policies; picked again, the policies are back', () => {
    const s = start();
    open(s);
    const { good } = sold(s);
    showScreen('Diplomatic');
    expect(within(dialog()).queryByTestId('goods-picker')).toBeNull();
    showScreen('Trade');
    const button = within(ours()).getByTestId(`good-${good}`);
    expect(button.querySelector('img')).toBeTruthy();
    pick('Boycott');
    fireEvent.click(button);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(within(dialog()).queryByTestId('armed-cursor')).toBeNull();
    expect(queryTile('Boycott')).toBeNull();
    // Nobody has a consulate yet: the traders are counted under its picture, not listed
    const traders = tradersOf(s, N1, good);
    expect(within(ours()).queryByTestId('trader')).toBeNull();
    expect(within(ours()).getAllByTestId('traders-barred')[0].querySelector('[data-figure]')!.getAttribute('data-figure')).toBe(`× ${traders.filter((t) => t.side === 'sells').length}`);
    expect(worldMap().querySelectorAll('[data-badge="sells"]').length).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(tile('Boycott')).toBeTruthy();
    expect(worldMap().querySelectorAll('[data-badge="sells"]')).toHaveLength(0);
  });

  it('a seller we can trade with is named with its flag and units', () => {
    const { good, minor } = sold(start());
    open(setPair(start(), N1, minor, { consulates: [N1] }));
    showScreen('Trade');
    fireEvent.click(within(ours()).getByTestId(`good-${good}`));
    const [line] = within(ours()).getAllByTestId('trader');
    expect(line.textContent).toMatch(/ sells \d+$/);
    expect(line.querySelector('[data-figure]')).toBeTruthy();
  });

  it('a good nobody trades says so and forbids nothing', () => {
    const s = start();
    open(s);
    showScreen('Trade');
    fireEvent.click(within(ours()).getByTestId(`good-${nobodys(s)}`));
    const panel = within(ours()).getByTestId('who-trades');
    expect(within(panel).getByText('Nobody sells it now')).toBeTruthy();
    expect(within(panel).getByText('Nobody buys it now')).toBeTruthy();
  });
});

describe('FR-1690 from the Board of Trade and back', () => {
  it('openDiplomacy with a good closes the board and opens the Trade screen on it; the scales lead back', () => {
    const s = start();
    const { good } = sold(s);
    useGameStore.setState({ ...useGameStore.getInitialState(), game: s, activeNationId: N1, isMarketOpen: true });
    render(<DiplomacyModal />);
    act(() => useGameStore.getState().openDiplomacy({ screen: 'policies', good }));
    expect(useGameStore.getState().isMarketOpen).toBe(false);
    expect(within(ours()).getByTestId(`good-${good}`).getAttribute('aria-pressed')).toBe('true');
    expect(within(ours()).getByTestId('who-trades')).toBeTruthy();
    fireEvent.click(within(ours()).getByRole('button', { name: 'Back to the Board of Trade' }));
    expect(useGameStore.getState()).toMatchObject({ isMarketOpen: true, isDiplomacyOpen: false, diplomacyTarget: null });
  });

  it("opened plainly afterwards there is no good picked; another country's side drops it", () => {
    const s = start();
    open(s);
    act(() => useGameStore.getState().openDiplomacy({ screen: 'policies', good: sold(s).good }));
    fireEvent.click(countryTab('Valdoria'));
    fireEvent.click(countryTab('Testland'));
    expect(within(dialog()).queryByTestId('who-trades')).toBeNull();
    act(() => useGameStore.getState().closeDiplomacy());
    act(() => useGameStore.getState().openDiplomacy());
    expect(within(dialog()).queryByTestId('who-trades')).toBeNull();
  });
});
