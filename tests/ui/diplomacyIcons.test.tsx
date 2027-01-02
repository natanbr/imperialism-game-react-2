// @vitest-environment jsdom
// Owner 2026-12-30: "reduce the amount of text and increase the amount of icons used, follow the idea of the original
// game"; 2026-12-31: "I don't like the new artwork it doesn't fit the main game". FR-1760 the pictures are the game's own
// paintings; FR-1683 a grant no country can take is not allowed; FR-1684 facts as pictures with their words kept for tooltips
// and screen readers; FR-1685 this turn's orders on the map; FR-1686 the countries in two columns.
import { existsSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { DiplomacyIcon } from '@/components/diplomacy/DiplomacyIcons';
import { blockedGrants, grantPalette } from '@/components/diplomacy/armedAction';
import { diplomacyRows } from '@/components/diplomacy/diplomacyView';
import { subsidyIcon, type DiplomacyIconName } from '@/components/diplomacy/iconNames';
import { useGameStore } from '@/store/rootStore';
import { newGame, tryApplyOrder } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair, setTreasury } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { apply, countryList, countryTab, dialog, page, showCountry, showScreen, tile, worldMap } from './diplomacyPick';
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
    'province', 'army', 'regiments', 'industry', 'ship', 'exports', 'imports', 'favoured', 'vote', 'offer', 'world', 'treaties', 'trade', 'swords',
  ];
  it('draws every name from a picture of the pack that is there', () => {
    const drawn = NAMES.map((name) => render(<DiplomacyIcon name={name} size={24} />).container.innerHTML.replace(/id="[^"]*"|url\([^)]*\)|data-icon="[^"]*"/g, ''));
    for (const [i, svg] of drawn.entries()) {
      const files = [...svg.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      expect(files.length, NAMES[i]).toBeGreaterThan(0);
      for (const file of files) expect(existsSync(join(__dirname, '../../public', file)), file).toBe(true);
    }
    // One picture for the subsidy's steps (the percent stands beside it), for our army and regiments, for a grant and what a country buys, and for a vote and an offer
    const shared = NAMES.filter((n) => /^subsidy[1-9]/.test(n) || ['army', 'imports', 'offer'].includes(n)).length - 1;
    expect(new Set(drawn).size).toBe(NAMES.length - shared);
  });

  it('a subsidy has the token of its step', () => {
    expect([0, 5, 25, 100].map(subsidyIcon)).toEqual(['subsidy0', 'subsidy5', 'subsidy25', 'subsidy100']);
  });
});

describe('FR-1682 FR-1684 pictures first, the words behind them', () => {
  it('the five screens are a picture and a name; every step, grant and boycott has its picture', () => {
    open();
    const tabs = within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getAllByRole('tab');
    expect(tabs.map(text)).toEqual(['Information', 'Treaties', 'Grants', 'Trade', 'Military']);
    for (const t of tabs) expect(t.querySelector('svg image')).toBeTruthy();
    showScreen('Treaties');
    showCountry('Arvelia');
    for (const step of within(page()).getAllByTestId(/^step-(?!needs)/)) expect(step.querySelector('svg image')).toBeTruthy();
    showScreen('Grants');
    for (const t of within(page()).getAllByTestId(/^action-/)) expect(t.querySelector('svg image')).toBeTruthy();
    showScreen('Trade');
    for (const row of within(within(page()).getByRole('list', { name: 'Boycott' })).getAllByRole('listitem')) expect(row.querySelector('svg image')).toBeTruthy();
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

describe('FR-1683 a grant no country can take is not allowed', () => {
  it('is not picked by a click, says why, and opens once one country can take it', () => {
    const noEmbassy = setPair(start(), N1, 'nation-2', { consulates: [], embassies: [] });
    const { unmount } = open(noEmbassy);
    showScreen('Grants');
    const give = () => tile('Give $1,000 once');
    expect(give().getAttribute('aria-disabled')).toBe('true');
    expect(give().title).toBe('Give $1,000 once: we need an embassy there first');
    fireEvent.click(give());
    expect(give().getAttribute('aria-pressed')).toBe('false');
    unmount();
    open(setPair(noEmbassy, N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    showScreen('Grants');
    expect(give().getAttribute('aria-disabled')).toBeNull();
  });

  it('names money before the embassy other countries lack', () => {
    const s = setTreasury(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }), N1, 2000);
    const rows = diplomacyRows(s, N1);
    const blocked = blockedGrants(s, N1, rows, grantPalette(s, N1, rows));
    expect(blocked['Give $3,000 once']).toBe('not enough money');
    expect(blocked['Give $1,000 once']).toBeUndefined();
  });
});

describe("FR-1685 this turn's orders on the map", () => {
  it('an ordered overture shows on its country as an ordered badge, gone when it is withdrawn', () => {
    open();
    showScreen('Treaties');
    const badges = () => [...worldMap().querySelectorAll(`[data-annotation-for="${ARVELIA}"] [data-ordered]`)];
    expect(badges()).toHaveLength(0);
    apply('Consulate', 'Arvelia');
    expect(badges().map((b) => b.getAttribute('data-badge'))).toEqual(['consulate']);
    // The list counts it as an order, not as a tie in force
    expect(countryTab('Arvelia').querySelector('[data-mark]')).toBeNull();
    fireEvent.click(within(worldMap()).getByRole('button', { name: 'Withdraw consulate (Arvelia)' }));
    expect(badges()).toHaveLength(0);
  });

  it('an ordered grant carries its amount', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    open(tryApplyOrder(s, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: true }).state);
    showScreen('Grants');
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
    const list = () => countryList();
    expect(list().dataset.columns).toBe('1');
    unmount();
    open(newGame({ seed: 1, world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16 }));
    expect(within(list()).getAllByRole('tab').length).toBeGreaterThan(11);
    expect(list().dataset.columns).toBe('2');
  });
});
