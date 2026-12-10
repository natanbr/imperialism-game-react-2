// @vitest-environment jsdom
// G12 (owner feedback 2026-12-09, originals 08 to 10): the Diplomacy screen like the original. FR-1067 four screens as
// file-card tabs; FR-1068 the map in clear flag colours; FR-1069 information on the map; FR-1070 the Information band;
// FR-1071 overtures, FR-1072 grants and FR-1073 trade policies with icons first; FR-1074 one frame for every screen.
// Presentation only: every order is the one the old controls sent.
import { describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { Toasts } from '@/components/Toasts';
import { useGameStore } from '@/store/rootStore';
import { favouritePartner, marketModeOf, minorOffers, newGame, tryApplyOrder, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair, setTreasury } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';
import { tradePolicyMapView } from '@/components/market/tradePolicyMapView';
import { SMOOTH_PER_TILE } from '@/components/map/politicalLook';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const SUNDMARK = 'minor-2';
const start = (): GameState => newGame({ seed: 1, world: 'continent' });

let submitted: Order[] = [];

function open(state: GameState = start(), extra: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true, ...extra });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
  return render(<><DiplomacyModal /><Toasts /></>);
}

const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const screens = () => within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' });
const screenTab = (name: string) => within(screens()).getByRole('tab', { name });
const choose = (name: string) => fireEvent.click(screenTab(name));
const map = () => within(dialog()).getByRole('group', { name: /map$/ });
const land = (id: string) => map().querySelector(`[data-country="${id}"]`) as HTMLElement;
const fillOf = (id: string) => land(id).querySelector('path')!.getAttribute('fill');
const badges = (id: string) =>
  [...map().querySelectorAll(`[data-annotation-for="${id}"] [data-badge]`)].map((b) => b.getAttribute('data-badge'));
const countryTab = (name: string) => within(within(dialog()).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name });
const band = (name: string) => {
  const us = within(within(dialog()).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name: 'Testland' });
  if (us.getAttribute('aria-selected') !== 'true') fireEvent.click(us);
  const shown = within(dialog()).queryByRole('tabpanel', { name });
  if (shown) return shown;
  // FR-1101 (card Q-24): on our own side a click on the map picks the country our orders go to
  const map = within(dialog()).getByRole('group', { name: /map$/ });
  fireEvent.click(within(map).getByRole('button', { name: new RegExp(`^${name},`) }));
  return within(dialog()).getByRole('tabpanel', { name });
};

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState());
});

describe('FR-1067 the screens as file-card tabs (five with FR-1104)', () => {
  it('shows Information, Diplomatic overtures, Foreign grants, Trade policies; Information first; no Map choice', () => {
    open();
    expect(within(screens()).getAllByRole('tab').map((t) => t.getAttribute('aria-label') ?? text(t))).toEqual([
      'Information',
      'Diplomatic',
      'Relationships',
      'Trade',
      'Military', // FR-1104
    ]);
    expect(screenTab('Information').getAttribute('aria-selected')).toBe('true');
    expect(within(dialog()).queryByRole('combobox', { name: 'Map' })).toBeNull();
    // each tab carries its picture
    for (const t of within(screens()).getAllByRole('tab')) expect(t.querySelector('img, svg')).toBeTruthy();
    // the case is the chosen tab's panel
    const panel = within(dialog()).getByRole('tabpanel', { name: 'Information' });
    expect(screenTab('Information').getAttribute('aria-controls')).toBe(panel.id);
    expect(within(panel).getByRole('group', { name: 'Information map' })).toBeTruthy();
  });

  it('a click chooses a screen; the map follows', () => {
    open();
    choose('Relationships');
    expect(screenTab('Relationships').getAttribute('aria-selected')).toBe('true');
    expect(map().getAttribute('aria-label')).toBe('Relationships map');
  });

  it('Arrow Right and Left (wrapping), Home and End move the focus and the choice; only the chosen tab is in the Tab order', () => {
    open();
    const first = screenTab('Information');
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(screenTab('Diplomatic').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screenTab('Diplomatic'));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(screenTab('Military').getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(screenTab('Information').getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(screenTab('Military').getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(screenTab('Information').getAttribute('aria-selected')).toBe('true');
    expect(within(screens()).getAllByRole('tab').map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1]);
  });

  it('an arrow key with Alt, Ctrl, Meta or Shift is left alone: no choice, no preventDefault', () => {
    open();
    const first = screenTab('Information');
    first.focus();
    for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
        // fireEvent returns false when a handler called preventDefault
        expect(fireEvent.keyDown(first, { key, [mod]: true })).toBe(true);
        expect(screenTab('Information').getAttribute('aria-selected')).toBe('true');
      }
    }
    expect(document.activeElement).toBe(first);
  });

  it('the chosen screen outlives a close', () => {
    open();
    choose('Trade');
    act(() => useGameStore.setState({ isDiplomacyOpen: false }));
    act(() => useGameStore.setState({ isDiplomacyOpen: true }));
    expect(screenTab('Trade').getAttribute('aria-selected')).toBe('true');
  });
});

describe('FR-1068 the map in clear flag colours', () => {
  it('fills each Great Power with its flag colour, the free minors with parchment and a colony with its ruler mixed in', () => {
    const s = start();
    open({ ...s, minorNations: s.minorNations.map((m) => (m.id === SUNDMARK ? { ...m, colonyOf: N2 } : m)) });
    expect(fillOf(N1)).toBe('var(--color-flag-map-1)');
    expect(fillOf(N2)).toBe('var(--color-flag-map-2)');
    expect(fillOf(ARVELIA)).toBe('var(--color-map-minor-land)');
    expect(fillOf(SUNDMARK)).toBe('color-mix(in srgb, var(--color-flag-map-2) 50%, var(--color-map-minor-land))');
    expect(land(N1).getAttribute('aria-label')).toBe('Testland, Home');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Minor nation');
    expect(land(N2).getAttribute('aria-label')).toBe('Valdoria, Great Power');
    expect(land(SUNDMARK).getAttribute('aria-label')).toBe('Sundmark, Colony of Valdoria');
    choose('Trade');
    expect(fillOf(N2)).toBe('var(--color-flag-map-2)');
    // FR-1101: Diplomatic is the relation scale from our side, a war in dark grey
    choose('Diplomatic');
    expect(fillOf(ARVELIA)).toBe('var(--color-relation-3)');
  });

  it('the flag map colours are tokens of every theme, one per Great Power slot', async () => {
    const { readFileSync } = await import('fs');
    const { join } = await import('path');
    const css = readFileSync(join(__dirname, '..', '..', 'src/app/styles/tokens.css'), 'utf8');
    for (let slot = 1; slot <= 7; slot++) expect(css).toMatch(new RegExp(`--color-flag-map-${slot}: #[0-9a-f]{6};`));
    expect(css).toMatch(/--color-map-minor-land: #[0-9a-f]{6};/);
  });

  it('names every country on the map and outlines the selected one', () => {
    open();
    for (const name of ['Testland', 'Valdoria', 'Arvelia', 'Sundmark', 'Lorran', 'Pellis']) {
      expect([...map().querySelectorAll('text')].some((t) => t.textContent === name)).toBe(true);
    }
    fireEvent.click(land(ARVELIA));
    expect(land(ARVELIA).getAttribute('aria-pressed')).toBe('true');
    const outline = map().querySelector('[data-testid="selected-outline"]');
    expect(outline?.getAttribute('d')).toBe(land(ARVELIA).querySelector('path')?.getAttribute('d'));
    expect(within(dialog()).getByRole('tabpanel', { name: 'Arvelia' })).toBeTruthy();
  });
});

describe('FR-1069 information on the map', () => {
  it('Diplomatic overtures: our embassy (else consulate), a war, alliance or pact, a colony', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], pact: true });
    s = setPair(s, N1, 'minor-3', { consulates: [N1] });
    s = { ...s, minorNations: s.minorNations.map((m) => (m.id === SUNDMARK ? { ...m, colonyOf: N2 } : m)) };
    open(s);
    choose('Diplomatic');
    expect(map().getAttribute('aria-label')).toBe('Diplomatic map');
    expect(badges(ARVELIA)).toEqual(['embassy', 'pact']);
    expect(badges('minor-3')).toEqual(['consulate']);
    expect(badges(SUNDMARK)).toEqual(['empire']);
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, Pact, our offices there: Consulate, Embassy');
    expect(land(SUNDMARK).getAttribute('aria-label')).toBe('Sundmark, Colony of Valdoria');
    const pact = map().querySelector(`[data-annotation-for="${ARVELIA}"] [data-badge="pact"] title`);
    expect(pact?.textContent).toBe('Pact');
  });

  it('a colony shows our consulate or embassy there beside its empire badge', () => {
    let s = setPair(start(), N1, SUNDMARK, { consulates: [N1] });
    s = setPair(s, N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    s = { ...s, minorNations: s.minorNations.map((m) => (m.id === SUNDMARK ? { ...m, colonyOf: N2 } : m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
    open(s);
    choose('Diplomatic');
    expect(badges(SUNDMARK)).toEqual(['empire', 'consulate']);
    expect(badges(ARVELIA)).toEqual(['empire', 'embassy']);
    expect(land(SUNDMARK).getAttribute('aria-label')).toBe('Sundmark, Colony of Valdoria, our offices there: Consulate');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, our colony, our offices there: Consulate, Embassy');
  });

  it('Foreign grants: relationship colours, our embassy and a standing grant', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], lockedGrants: { [N1]: 3000 } }));
    choose('Relationships');
    expect(fillOf(N1)).toBe('var(--color-map-home)');
    expect(fillOf(ARVELIA)).toMatch(/^var\(--color-relation-\d\)$/);
    expect(badges(ARVELIA)).toEqual(['embassy', 'grant']);
    expect(map().querySelector(`[data-annotation-for="${ARVELIA}"] [data-badge="grant"] title`)?.textContent).toBe('Grant $3,000 each turn');
    expect(land(ARVELIA).getAttribute('aria-label')).toMatch(/^Arvelia, \w[\w ]*, level \d of 9, our embassy, grant \$3,000 each turn$/);
  });

  it("Trade policies: our subsidy with its percent and our boycott; this turn's order shows", () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], subsidies: { [N1]: 25 } });
    s = setPair(s, N1, 'minor-3', { boycotts: [N1] });
    open(s);
    choose('Trade');
    expect(badges(ARVELIA)).toEqual(['subsidy']);
    expect(map().querySelector(`[data-annotation-for="${ARVELIA}"] [data-badge="subsidy"]`)?.textContent).toContain('25%');
    expect(badges('minor-3')).toEqual(['boycott']);
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, subsidy 25%');
    expect(land('minor-3').getAttribute('aria-label')).toBe('Lorran, boycott');
    expect(land(SUNDMARK).getAttribute('aria-label')).toBe('Sundmark, no subsidy');
    band('Arvelia');
    fireEvent.click(within(band('Arvelia')).getByRole('button', { name: 'Subsidy 50%' }));
    expect(map().querySelector(`[data-annotation-for="${ARVELIA}"] [data-badge="subsidy"]`)?.textContent).toContain('50%');
  });
});

describe('FR-1070 the Information band', () => {
  it("shows the country's facts with its Military word, its status, relation and treaties", () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    const panel = within(band('Valdoria'));
    expect(text(panel.getByTestId('band-title'))).toBe('Information: Valdoria');
    const facts = panel.getAllByTestId('fact').map(text);
    expect(facts[0]).toMatch(/^Provinces ?\d+$/);
    expect(facts.some((f) => /^Military ?(Poor|Fair|Good|Excellent|Awesome)$/.test(f))).toBe(true);
    expect(facts.some((f) => f.startsWith('Army'))).toBe(true);
    expect(facts.some((f) => f.startsWith('Industry'))).toBe(true);
    expect(text(panel.getByTestId('band-relation'))).toMatch(/level \d of 9/);
    expect(panel.getAllByTestId('treaty').map(text)).toEqual(['Consulate since the start', 'Embassy since the start']);
  });

  it("a Great Power's Industry fact adds its placing for the last settled turn (FR-651); a minor's facts have none", () => {
    const s = { ...start(), turn: 2 };
    open(s, { rankHistory: [{ turn: 1, places: { industry: [{ nationId: N1, place: 1 }, { nationId: N2, place: 2 }] } }] });
    expect(within(band('Valdoria')).getAllByTestId('fact').map(text)).toContainEqual(expect.stringMatching(/^Industry ?capacity \d+, 2nd of 2$/));
    expect(within(band('Arvelia')).getAllByTestId('fact').map(text).some((f) => f.startsWith('Industry'))).toBe(false);
  });

  it('before the first ranking the Industry fact is the capacity alone', () => {
    open();
    expect(within(band('Valdoria')).getAllByTestId('fact').map(text)).toContainEqual(expect.stringMatching(/^Industry ?capacity \d+$/));
  });

  it("a minor shows its major exports as pictures (its land offer, largest first, at most four) and the favoured trading nation", () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], subsidies: { [N1]: 10 }, boycotts: [N1] });
    open(s);
    const panel = within(band('Arvelia'));
    const offers = Object.entries(minorOffers(s, ARVELIA)).filter(([, n]) => (n ?? 0) > 0);
    const expected = offers.sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0) || a[0].localeCompare(b[0])).slice(0, 4).map(([k]) => k);
    expect(expected.length).toBeGreaterThan(0);
    const exports = panel.getByRole('group', { name: 'Major exports' });
    expect(within(exports).getAllByRole('img').map((i) => i.getAttribute('data-good'))).toEqual(expected);
    const effects = panel.getAllByTestId('effect').map(text);
    expect(effects).toContain('Our subsidy 10%');
    expect(effects).toContain('We boycott them');
    expect(marketModeOf(s)).toBe('partners');
    const fav = favouritePartner(s, ARVELIA)!;
    const name = s.nations.find((n) => n.id === fav)!.name;
    expect(effects).toContain(`Most favoured trading nation: ${fav === N1 ? 'us' : name}`);
    // a Great Power has no exports group
    expect(within(band('Valdoria')).queryByRole('group', { name: 'Major exports' })).toBeNull();
  });

  it('has the map key: each Great Power in its flag colour, a minor nation, a colony', () => {
    open();
    const key = within(within(band('Valdoria')).getByRole('group', { name: 'Map key' }));
    expect(key.getAllByTestId('key-item').map(text)).toEqual(['Testland', 'Valdoria', 'Minor nation', 'Colony']);
  });

  it('"Goods from abroad" (FR-1066) stands in the Information band only', () => {
    const s = start();
    const empty = { ...s, nations: s.nations.map((n) => (n.id === N1 ? { ...n, warehouse: { ...n.warehouse, wool: 0, fish: 0, oil: 0, horses: 0 } } : n)) };
    open(empty);
    const region = within(dialog()).getByRole('region', { name: 'Goods from abroad' });
    expect(within(dialog()).getByRole('tabpanel', { name: 'Information' }).contains(region)).toBe(true);
    choose('Trade');
    expect(within(dialog()).queryByRole('region', { name: 'Goods from abroad' })).toBeNull();
  });
});

describe('FR-1071 diplomatic overtures with icons first', () => {
  it('shows each overture as a picture tile named as before, sending the same order; one help line follows the pointer and the focus', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    choose('Diplomatic');
    const panel = within(band('Arvelia'));
    const group = within(panel.getByRole('group', { name: 'Overtures' }));
    const tiles = group.getAllByRole('button');
    expect(tiles.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Consulate ($500)',
      'Embassy ($5,000)',
      'Pact',
      'Declare war',
      'Propose peace',
      'Join the Empire',
    ]);
    for (const t of tiles) expect(t.querySelector('img')).toBeTruthy();
    const help = panel.getByTestId('overture-help');
    expect(text(help)).toMatch(/^\$500: opens at End Turn/);
    fireEvent.mouseEnter(group.getByRole('button', { name: 'Embassy ($5,000)' }));
    expect(text(help)).toMatch(/^\$5,000: needs our consulate/);
    fireEvent.focus(group.getByRole('button', { name: 'Pact' }));
    expect(text(help)).toMatch(/^Free: needs our embassy/);
    expect(group.getByRole('button', { name: 'Pact' }).getAttribute('title')).toMatch(/^Free: needs our embassy/);
    fireEvent.click(group.getByRole('button', { name: 'Embassy ($5,000)' }));
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'embassy', targetId: ARVELIA }]);
  });

  it('Declare war still asks first', () => {
    open();
    choose('Diplomatic');
    fireEvent.click(within(band('Arvelia')).getByRole('button', { name: 'Declare war' }));
    expect(within(dialog()).getByRole('group', { name: 'Confirm war on Arvelia' })).toBeTruthy();
    expect(submitted).toEqual([]);
  });
});

describe('FR-1072 foreign grants with icons first', () => {
  it('colours by relationship with a Bad-to-Good key; eight Give buttons, once and each turn per amount', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    choose('Relationships');
    const key = within(dialog()).getByRole('group', { name: 'Relationship key' });
    expect(text(key)).toMatch(/^Relationship:.*Bad.*Good$/);
    expect(key.querySelectorAll('[data-testid="relation-key-swatch"]').length).toBe(9);
    const grant = within(within(band('Arvelia')).getByRole('group', { name: 'Grant' }));
    expect(grant.getAllByRole('button').filter((b) => b.getAttribute('aria-label')?.startsWith('Give')).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Give $1,000 once',
      'Give $1,000 each turn',
      'Give $3,000 once',
      'Give $3,000 each turn',
      'Give $5,000 once',
      'Give $5,000 each turn',
      'Give $10,000 once',
      'Give $10,000 each turn',
    ]);
    expect(within(band('Arvelia')).getAllByTestId('grant-amount').map(text)).toEqual(['$1,000', '$3,000', '$5,000', '$10,000']);
    fireEvent.click(grant.getByRole('button', { name: 'Give $3,000 each turn' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Give $3,000' }));
    expect(submitted).toEqual([{ kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 3000, locked: true }]);
    expect(text(within(band('Arvelia')).getByTestId('promised-grants'))).toBe('Promised grants: $3,000');
  });

  it('a refused grant is disabled with its reason; the help line follows the pointer', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    s = setTreasury(s, N1, 2000);
    open(s);
    choose('Relationships');
    const panel = within(band('Arvelia'));
    const big = panel.getByRole('button', { name: 'Give $3,000 once' }) as HTMLButtonElement;
    expect(big.disabled).toBe(true);
    expect(panel.getAllByTestId('reason').map(text).join(' ')).toMatch(/not enough money/);
    expect(text(panel.getByTestId('grant-help'))).toBe('$1,000 once: +2 relation points; needs our embassy.');
    // a disabled button gets no pointer events (as in a browser); its tooltip still says what it adds
    expect(panel.getByRole('button', { name: 'Give $5,000 each turn' }).getAttribute('title')).toBe('$5,000 each turn: +6 relation points each turn; needs our embassy.');
    fireEvent.mouseEnter(panel.getByRole('button', { name: 'Give $1,000 each turn' }));
    expect(text(panel.getByTestId('grant-help'))).toBe('$1,000 each turn: +2 relation points each turn; needs our embassy.');
  });

  it('Stop grant stays for a standing grant', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], lockedGrants: { [N1]: 1000 } }));
    choose('Relationships');
    fireEvent.click(within(band('Arvelia')).getByRole('button', { name: 'Stop grant' }));
    expect(submitted).toEqual([{ kind: 'withdrawOverture', nationId: N1, overture: 'grant', targetId: ARVELIA }]);
  });
});

describe('FR-1073 trade policies with icons first', () => {
  it('a subsidy step sends setTradePolicy at once, keeping the boycott; the step in force is pressed', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], boycotts: [N1] }));
    choose('Trade');
    const group = within(within(band('Arvelia')).getByRole('group', { name: 'Trade policy' }));
    const steps = ['No subsidy', 'Subsidy 5%', 'Subsidy 10%', 'Subsidy 25%', 'Subsidy 50%', 'Subsidy 75%', 'Subsidy 100%'];
    expect(steps.map((name) => group.getByRole('button', { name }).getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false', 'false']);
    expect(group.getByRole('button', { name: 'Boycott' }).getAttribute('aria-pressed')).toBe('true');
    expect(group.queryByRole('button', { name: 'Colony boycott' })).toBeNull();
    fireEvent.click(group.getByRole('button', { name: 'Subsidy 10%' }));
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: true }]);
    expect(group.getByRole('button', { name: 'Subsidy 10%' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(group.getByRole('button', { name: 'Boycott' }));
    expect(submitted[1]).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: false });
  });

  it('the step in force sends nothing; going back to the standing policy withdraws this turn\'s order', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    choose('Trade');
    const group = within(within(band('Arvelia')).getByRole('group', { name: 'Trade policy' }));
    fireEvent.click(group.getByRole('button', { name: 'No subsidy' }));
    expect(submitted).toEqual([]);
    fireEvent.click(group.getByRole('button', { name: 'Subsidy 10%' }));
    fireEvent.click(group.getByRole('button', { name: 'Subsidy 10%' }));
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: false }]);
    fireEvent.click(group.getByRole('button', { name: 'No subsidy' }));
    expect(submitted[1]).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: ARVELIA });
    expect(group.getByRole('button', { name: 'No subsidy' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(band('Arvelia')).queryByRole('region', { name: 'This turn' })).toBeNull();
    // the boycott on and off again: the second click withdraws too
    fireEvent.click(group.getByRole('button', { name: 'Boycott' }));
    fireEvent.click(group.getByRole('button', { name: 'Boycott' }));
    expect(submitted.slice(2)).toEqual([
      { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 0, boycott: true },
      { kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: ARVELIA },
    ]);
    expect(useGameStore.getState().game.intents.filter((i) => i.kind === 'trade-policy')).toEqual([]);
  });

  it('toward a Great Power, lifting the colony boycott ordered this turn withdraws it', () => {
    open();
    choose('Trade');
    const group = within(within(band('Valdoria')).getByRole('group', { name: 'Trade policy' }));
    fireEvent.click(group.getByRole('button', { name: 'Colony boycott' }));
    fireEvent.click(group.getByRole('button', { name: 'Colony boycott' }));
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: N2 });
    expect(group.getByRole('button', { name: 'Colony boycott' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('a subsidy without a consulate is disabled with the reason; the boycott is not', () => {
    open();
    choose('Trade');
    const panel = within(band('Arvelia'));
    expect((panel.getByRole('button', { name: 'Subsidy 25%' }) as HTMLButtonElement).disabled).toBe(true);
    expect(panel.getAllByTestId('reason').map(text).join(' ')).toMatch(/we need a consulate there first/);
    expect((panel.getByRole('button', { name: 'Boycott' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('toward a Great Power: Colony boycott and Total boycott (both together)', () => {
    open();
    choose('Trade');
    const group = within(within(band('Valdoria')).getByRole('group', { name: 'Trade policy' }));
    fireEvent.click(group.getByRole('button', { name: 'Colony boycott' }));
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: false, colonyBoycott: true });
    expect(group.getByRole('button', { name: 'Colony boycott' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(group.getByRole('button', { name: 'Total boycott' }));
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: true, colonyBoycott: true });
    expect(group.getByRole('button', { name: 'Total boycott' }).getAttribute('aria-pressed')).toBe('true');
    // lifting both brings back the standing policy: this turn's order is withdrawn
    fireEvent.click(group.getByRole('button', { name: 'Total boycott' }));
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: N2 });
    expect(within(band('Valdoria')).getByTestId('colony-boycott-help')).toBeTruthy();
  });

  it('says what the chosen step does (FR-395) and what a boycott does (FR-416)', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    choose('Trade');
    const panel = within(band('Arvelia'));
    expect(text(panel.getByTestId('subsidy-help'))).toBe('No subsidy: we trade at the Board price.');
    fireEvent.mouseEnter(panel.getByRole('button', { name: 'Subsidy 25%' }));
    expect(text(panel.getByTestId('subsidy-help'))).toMatch(/^Subsidy 25%: no fee;/);
    expect(text(panel.getByTestId('boycott-help'))).toMatch(/^Boycott \(free\)/);
  });
});

describe('FR-1074 one frame for every screen', () => {
  it('opens with the City popups banner: picture, title, cash, close', () => {
    open();
    const banner = within(dialog()).getByTestId('popup-banner');
    expect(dialog().firstElementChild).toBe(banner);
    expect(banner.querySelector('img')).toBeTruthy();
    expect(within(banner).getByRole('heading', { level: 2 }).textContent).toBe('Diplomacy — Testland');
    expect(within(banner).getByTestId('diplomacy-cash').textContent).toMatch(/^Cash: \$/);
    expect(within(banner).getByRole('button', { name: 'Close diplomacy' })).toBeTruthy();
  });

  it('the country list is slim: flag, name, swatch and marks; the kind and treaties are its description', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    const t = countryTab('Arvelia');
    // FR-1102: the swatch and marks follow the chosen screen (none on Information)
    choose('Diplomatic');
    expect(t.querySelector('[data-testid="relation-swatch"]')).toBeTruthy();
    expect(t.querySelector('[data-testid="nation-flag"], svg')).toBeTruthy();
    const described = (t.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join(' ');
    expect(described).toMatch(/Minor nation/);
    expect(described).toMatch(/Consulate/);
  });

  it("an offer and this turn's orders show beside every screen's band", () => {
    const s = tryApplyOrder(setPair(start(), N1, ARVELIA, { consulates: [N1] }), { kind: 'proposeOverture', nationId: N1, overture: 'embassy', targetId: ARVELIA }).state;
    open(s);
    for (const name of ['Information', 'Diplomatic', 'Relationships', 'Trade']) {
      choose(name);
      const aside = within(band('Arvelia')).getByRole('region', { name: 'This turn' });
      expect(within(aside).getAllByTestId('ordered').map(text)).toEqual(['Embassy $5,000 Withdraw']);
    }
    fireEvent.click(within(band('Arvelia')).getByRole('button', { name: 'Withdraw embassy' }));
    expect(submitted).toEqual([{ kind: 'withdrawOverture', nationId: N1, overture: 'embassy', targetId: ARVELIA }]);
  });
});

describe('FR-1099 the political map in the mini map\'s look', () => {
  it('each country smoothed on its own over one ink edge, in its clear colour; the selection a smoothed band', () => {
    open();
    const svg = map();
    const ids = (suffix: string) => [...svg.querySelectorAll('filter')].map((f) => f.id).filter((id) => id.endsWith(suffix));
    for (const suffix of ['-look-smooth', '-look-coast', '-look-ring-under', '-look-ring-over']) expect(ids(suffix)).toHaveLength(1);
    const path = land(N2).querySelector('path')!;
    expect(path.getAttribute('filter')).toBe(`url(#${ids('-look-smooth')[0]})`);
    expect(path.getAttribute('style')).toBeNull();
    const coast = svg.querySelector(`[filter="url(#${ids('-look-coast')[0]})"]`)!;
    expect(coast.querySelectorAll('path')).toHaveLength(svg.querySelectorAll('[data-country]').length);
    fireEvent.click(land(ARVELIA));
    const outline = svg.querySelector('[data-testid="selected-outline"]')!;
    expect(outline.getAttribute('filter')).toBe(`url(#${ids('-look-ring-over')[0]})`);
    // The blur is sized by the tile: the same share of a tile as on the mini map
    const blur = [...svg.querySelectorAll('filter')].find((f) => f.id === ids('-look-smooth')[0])!.querySelector('feGaussianBlur')!;
    expect(Number(blur.getAttribute('stdDeviation'))).toBeCloseTo(tradePolicyMapView(useGameStore.getState().game).tile * SMOOTH_PER_TILE, 5);
  });
});
