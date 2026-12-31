// @vitest-environment jsdom
// Owner 2026-12-30: "reduce the amount of text and increase the amount of icons used, follow the idea of the original
// game". FR-1681 the picture set; FR-1682 the screens as picture cards beside the panel; FR-1683 an action no country can
// take is not allowed; FR-1684 facts, treaties and orders as pictures with their words kept for tooltips and screen
// readers; FR-1685 this turn's orders on the map; FR-1686 the countries in two columns; FR-1687 unscouted land pale.
import { describe, it, expect } from 'vitest';
import { fireEvent, render, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { DiplomacyIcon } from '@/components/diplomacy/DiplomacyIcons';
import { blockedActions, paletteOf } from '@/components/diplomacy/armedAction';
import { diplomacyRows } from '@/components/diplomacy/diplomacyView';
import { subsidyIcon, type DiplomacyIconName } from '@/components/diplomacy/iconNames';
import { useGameStore } from '@/store/rootStore';
import { newGame, tryApplyOrder } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair, setTreasury } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { apply, countryTab, dialog, ours, showScreen, tile, worldMap } from './diplomacyPick';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
const ARVELIA = 'minor-1';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const open = (state: GameState = start()) => {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  return render(<DiplomacyModal />);
};

describe('FR-1681 the picture set', () => {
  const NAMES: DiplomacyIconName[] = [
    'consulate', 'embassy', 'pact', 'alliance', 'empire', 'peace', 'war', 'grant', 'grantLocked', 'grantStop',
    'subsidy0', 'subsidy5', 'subsidy10', 'subsidy25', 'subsidy50', 'subsidy75', 'subsidy100', 'boycott', 'colonyBoycott', 'totalBoycott',
    'province', 'army', 'regiments', 'industry', 'ship', 'exports', 'imports', 'favoured', 'vote', 'offer',
  ];
  it('draws every name, each different from the others', () => {
    const drawn = NAMES.map((name) => render(<DiplomacyIcon name={name} size={24} />).container.innerHTML.replace(/id="[^"]*"|url\([^)]*\)/g, ''));
    for (const [i, svg] of drawn.entries()) expect(svg, NAMES[i]).toMatch(/<(path|circle|rect|image)/);
    expect(new Set(drawn).size).toBe(NAMES.length);
  });

  it('a subsidy has the token of its step', () => {
    expect([0, 5, 25, 100].map(subsidyIcon)).toEqual(['subsidy0', 'subsidy5', 'subsidy25', 'subsidy100']);
  });
});

describe('FR-1682 FR-1684 pictures first, the words behind them', () => {
  it('the five screens are pictures with a tooltip; every action tile has a picture and a caption of one or two words', () => {
    open();
    const tabs = within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getAllByRole('tab');
    expect(tabs.map((t) => t.title)).toEqual(['Information', 'Diplomatic', 'Relationships', 'Trade', 'Military']);
    for (const t of tabs) expect(t.querySelector('svg, img')).toBeTruthy();
    for (const name of ['Diplomatic', 'Trade']) {
      showScreen(name);
      for (const t of within(ours()).getAllByTestId(/^action-(?!help)/)) {
        expect(t.querySelector('svg, img')).toBeTruthy();
        expect(text(t).split(' ').length).toBeLessThanOrEqual(2);
        expect(t.title.length).toBeGreaterThan(0);
      }
    }
  });

  it("a country's facts are each a picture and a figure; the term stays for screen readers and as a tooltip", () => {
    open();
    fireEvent.click(countryTab('Valdoria'));
    const facts = within(dialog()).getAllByTestId('fact');
    expect(facts.length).toBeGreaterThanOrEqual(4);
    for (const f of facts) expect(f.querySelector('svg, img')).toBeTruthy();
    expect(facts.map(text)[0]).toMatch(/^Provinces \d+$/);
  });
});

describe('FR-1683 an action no country can take is not allowed', () => {
  it('is not pressed by a click, says why, and opens once one country can take it', () => {
    const { unmount } = open();
    showScreen('Diplomatic');
    expect(tile('Embassy').getAttribute('aria-disabled')).toBe('true');
    expect(tile('Embassy').title).toBe('Embassy: we need a consulate there first');
    fireEvent.click(tile('Embassy'));
    expect(tile('Embassy').getAttribute('aria-pressed')).toBe('false');
    expect(tile('Consulate').getAttribute('aria-disabled')).toBeNull();
    unmount();
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    showScreen('Diplomatic');
    expect(tile('Embassy').getAttribute('aria-disabled')).toBeNull();
  });

  it('names money before the ties other countries lack', () => {
    const s = setTreasury(setPair(start(), N1, ARVELIA, { consulates: [N1] }), N1, 100);
    const rows = diplomacyRows(s, N1);
    const blocked = blockedActions(s, N1, rows, paletteOf(s, N1, rows, 'overtures'));
    expect(blocked.Embassy).toBe('not enough money');
    expect(blocked.Pact).toBe('we need an embassy there first');
    expect(blocked['Declare war']).toBeUndefined();
  });
});

describe("FR-1685 this turn's orders on the map", () => {
  it('an ordered overture shows on its country as an ordered badge, gone when it is withdrawn', () => {
    open();
    showScreen('Diplomatic');
    const badges = () => [...worldMap().querySelectorAll(`[data-annotation-for="${ARVELIA}"] [data-ordered]`)];
    expect(badges()).toHaveLength(0);
    apply('Consulate', 'Arvelia');
    expect(badges().map((b) => b.getAttribute('data-badge'))).toEqual(['consulate']);
    // The list counts it as an order, not as a tie in force
    expect(countryTab('Arvelia').querySelector('[data-mark]')).toBeNull();
    fireEvent.click(within(worldMap()).getByRole('button', { name: 'Withdraw consulate (Arvelia)' }));
    expect(badges()).toHaveLength(0);
  });

  it('with an action picked, a click on an order\'s badge applies the action to its country and takes nothing back', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    showScreen('Diplomatic');
    apply('Pact', 'Arvelia');
    fireEvent.click(tile('Declare war'));
    expect(within(worldMap()).queryByRole('button', { name: 'Withdraw pact (Arvelia)' })).toBeNull();
    fireEvent.click(within(worldMap()).getByTestId('ordered'));
    expect(within(ours()).getByRole('group', { name: 'Confirm war on Arvelia' })).toBeTruthy();
    expect(useGameStore.getState().game.intents.map((i) => i.kind)).toEqual(['pact']);
  });

  it('an ordered grant carries its amount', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    open(tryApplyOrder(s, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: true }).state);
    showScreen('Relationships');
    expect(within(worldMap()).getByTestId('ordered').querySelector('text')?.textContent).toBe('$1,000');
  });

  it('an ordered trade policy is one badge in place of the standing one', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], subsidies: { [N1]: 10 } }));
    showScreen('Trade');
    apply('Boycott', 'Arvelia');
    const badges = [...worldMap().querySelectorAll(`[data-annotation-for="${ARVELIA}"] [data-badge]`)];
    expect(badges.map((b) => [b.getAttribute('data-badge'), b.querySelector('text')?.textContent])).toEqual([['boycott', '10%']]);
  });
});

describe('FR-1686 the countries in two columns', () => {
  it('one column in a small world, two past eleven countries', () => {
    const { unmount } = open();
    const list = () => within(dialog()).getByRole('tablist', { name: 'Countries' });
    expect(list().dataset.columns).toBe('1');
    unmount();
    open(newGame({ seed: 1, world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16 }));
    expect(within(list()).getAllByRole('tab').length).toBeGreaterThan(11);
    expect(list().dataset.columns).toBe('2');
  });
});
