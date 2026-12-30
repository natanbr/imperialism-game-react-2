// @vitest-environment jsdom
// G12 (owner feedback 2026-12-09, originals 08 to 10): the Diplomacy screen like the original. FR-1067 four screens as
// file-card tabs; FR-1068 the map in clear flag colours; FR-1069 information on the map; FR-1070 the Information band;
// FR-1071 overtures, FR-1072 grants and FR-1073 trade policies with icons first; FR-1074 one frame for every screen.
// Presentation only: every order is the one the old controls sent. Re-recorded for FR-1107 to FR-1109 (card Q-24 answer
// C): the tiles stand on our own side; one picked applies to the country clicked on the map, which says why it cannot go
// where it cannot (FR-1108).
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
import { apply, ordered, ours, pick, says, tile, withdraw } from './diplomacyPick';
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

  it('names every country on the map and outlines the country a question is about', () => {
    open();
    for (const name of ['Testland', 'Valdoria', 'Arvelia', 'Sundmark', 'Lorran', 'Pellis']) {
      expect([...map().querySelectorAll('text')].some((t) => t.textContent === name)).toBe(true);
    }
    choose('Diplomatic');
    apply('Declare war', 'Arvelia');
    expect(land(ARVELIA).getAttribute('aria-pressed')).toBe('true');
    const outline = map().querySelector('[data-testid="selected-outline"]');
    expect(outline?.getAttribute('d')).toBe(land(ARVELIA).querySelector('path')?.getAttribute('d'));
    expect(within(dialog()).getByRole('group', { name: 'Confirm war on Arvelia' })).toBeTruthy();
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
    apply('Subsidy 50%', 'Arvelia');
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, subsidy 50%');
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
    expect(within(band('Valdoria')).getAllByTestId('fact').map(text)).toContainEqual(expect.stringMatching(/^Industry ?(Poor|Fair|Good|Excellent|Awesome) ?, capacity \d+, 2nd of 2$/));
    expect(within(band('Arvelia')).getAllByTestId('fact').map(text).some((f) => f.startsWith('Industry'))).toBe(false);
  });

  it('before the first ranking the Industry fact is the capacity alone', () => {
    open();
    expect(within(band('Valdoria')).getAllByTestId('fact').map(text)).toContainEqual(expect.stringMatching(/^Industry ?(Poor|Fair|Good|Excellent|Awesome) ?, capacity \d+$/));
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

  // Re-recorded by FR-1684 (2026-12-30): the flags in the list are the key, so the band keeps its room for the facts
  it('has no map key: the list beside the map carries each country\'s colour', () => {
    open();
    expect(within(band('Valdoria')).queryByRole('group', { name: 'Map key' })).toBeNull();
    expect(countryTab('Valdoria').getAttribute('style')).toMatch(/--/);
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
  it('shows each overture as a picture tile, sending the same order; one help line follows the pointer and the focus; the map says it per country', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    choose('Diplomatic');
    const group = within(within(ours()).getByRole('group', { name: 'Overtures' }));
    const tiles = group.getAllByRole('button');
    expect(tiles.map((b) => b.getAttribute('aria-label'))).toEqual(['Consulate', 'Embassy', 'Pact', 'Alliance', 'Join the Empire', 'Propose peace', 'Declare war']);
    for (const t of tiles) expect(t.querySelector('img, svg')).toBeTruthy();
    // the tile's cost stands under its name
    expect(text(tile('Consulate'))).toContain('$500');
    fireEvent.mouseEnter(tile('Embassy'));
    expect(text(within(dialog()).getByTestId('action-help'))).toMatch(/\$5,000/);
    fireEvent.focus(tile('Pact'));
    // FR-1683: no country can take a pact yet: the line says why
    expect(text(within(dialog()).getByTestId('action-help'))).toBe('Pact: we need an embassy there first');
    fireEvent.focus(tile('Declare war'));
    expect(text(within(dialog()).getByTestId('action-help'))).toMatch(/^Free/);
    // FR-1108: picked, the map says what it does where it can go, and why not where it cannot
    expect(says('Embassy', 'Arvelia')).toMatch(/^\$5,000: needs our consulate/);
    expect(says('Pact', 'Arvelia')).toBe('we need an embassy there first');
    expect(apply('Embassy', 'Arvelia')).toBe('Embassy: ordered for Arvelia.');
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'embassy', targetId: ARVELIA }]);
  });

  it('Declare war still asks first', () => {
    open();
    choose('Diplomatic');
    apply('Declare war', 'Arvelia');
    expect(within(dialog()).getByRole('group', { name: 'Confirm war on Arvelia' })).toBeTruthy();
    expect(submitted).toEqual([]);
  });
});

describe('FR-1072 foreign grants with icons first', () => {
  it('colours by relationship with a Bad-to-Good key; eight Give tiles, once and each turn per amount', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    choose('Relationships');
    const key = within(dialog()).getByRole('group', { name: 'Relationship key' });
    expect(text(key)).toMatch(/^Relationship:.*Bad.*Good$/);
    expect(key.querySelectorAll('[data-testid="relation-key-swatch"]').length).toBe(9);
    const grant = within(within(ours()).getByRole('group', { name: 'Grant' }));
    expect(grant.getAllByRole('button').map((b) => b.getAttribute('aria-label')).filter((l) => l?.startsWith('Give'))).toEqual([
      'Give $1,000 once',
      'Give $1,000 each turn',
      'Give $3,000 once',
      'Give $3,000 each turn',
      'Give $5,000 once',
      'Give $5,000 each turn',
      'Give $10,000 once',
      'Give $10,000 each turn',
    ]);
    // each tile shows its amount under "once" or "each turn"
    expect(text(tile('Give $3,000 each turn'))).toContain('$3,000');
    apply('Give $3,000 each turn', 'Arvelia');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Give $3,000' }));
    expect(submitted).toEqual([{ kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 3000, locked: true }]);
    expect(text(within(dialog()).getByTestId('promised-grants'))).toBe('Promised grants: $3,000');
  });

  it('a refused grant: its tile is not allowed and says why (FR-1683); the help line follows the pointer', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    s = setTreasury(s, N1, 2000);
    open(s);
    choose('Relationships');
    expect(says('Give $3,000 once', 'Arvelia')).toMatch(/not enough money/);
    // FR-1683: no country can take it, so its tile is not allowed and cannot be picked
    expect(tile('Give $3,000 once').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(tile('Give $3,000 once'));
    expect(tile('Give $3,000 once').getAttribute('aria-pressed')).toBe('false');
    expect(submitted).toEqual([]);
    expect(tile('Give $5,000 each turn').getAttribute('title')).toBe('Give $5,000 each turn: not enough money');
    fireEvent.mouseEnter(tile('Give $1,000 each turn'));
    expect(text(within(dialog()).getByTestId('action-help'))).toBe('$1,000 each turn: +2 relation points each turn; needs our embassy.');
  });

  it('Stop grant stays for a standing grant', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], lockedGrants: { [N1]: 1000 } }));
    choose('Relationships');
    apply('Stop grant', 'Arvelia');
    expect(submitted).toEqual([{ kind: 'withdrawOverture', nationId: N1, overture: 'grant', targetId: ARVELIA }]);
  });
});

describe('FR-1073 trade policies with icons first', () => {
  it('a subsidy step sends setTradePolicy at once, keeping the boycott; the map shows the policy in force', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1], boycotts: [N1] }));
    choose('Trade');
    for (const name of ['No subsidy', 'Subsidy 5%', 'Subsidy 10%', 'Subsidy 25%', 'Subsidy 50%', 'Subsidy 75%', 'Subsidy 100%', 'Boycott']) expect(tile(name)).toBeTruthy();
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, boycott');
    // the Colony boycott is offered toward a Great Power only (FR-750)
    pick('Colony boycott');
    expect(land(ARVELIA).getAttribute('data-armed')).toBe('refused');
    apply('Subsidy 10%', 'Arvelia');
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: true }]);
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, subsidy 10%, boycott');
    apply('Boycott', 'Arvelia');
    expect(submitted[1]).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: false });
  });

  it('the step in force sends nothing; going back to the standing policy withdraws this turn\'s order', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    choose('Trade');
    expect(apply('No subsidy', 'Arvelia')).toBe('No subsidy is already in force with Arvelia.');
    expect(submitted).toEqual([]);
    apply('Subsidy 10%', 'Arvelia');
    apply('Subsidy 10%', 'Arvelia');
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: false }]);
    apply('No subsidy', 'Arvelia');
    expect(submitted[1]).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: ARVELIA });
    expect(land(ARVELIA).getAttribute('aria-label')).toBe('Arvelia, no subsidy');
    expect(ordered('Arvelia')).toEqual([]);
    // the boycott on and off again: the second click withdraws too
    apply('Boycott', 'Arvelia');
    apply('Boycott', 'Arvelia');
    expect(submitted.slice(2)).toEqual([
      { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 0, boycott: true },
      { kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: ARVELIA },
    ]);
    expect(useGameStore.getState().game.intents.filter((i) => i.kind === 'trade-policy')).toEqual([]);
  });

  it('toward a Great Power, lifting the colony boycott ordered this turn withdraws it', () => {
    open();
    choose('Trade');
    apply('Colony boycott', 'Valdoria');
    apply('Colony boycott', 'Valdoria');
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: N2 });
    expect(land(N2).getAttribute('aria-label')).toBe('Valdoria, no subsidy');
  });

  it('a subsidy without a consulate: the map refuses it with the reason; the boycott goes', () => {
    open();
    choose('Trade');
    expect(says('Subsidy 25%', 'Arvelia')).toMatch(/we need a consulate there first/);
    expect(land(ARVELIA).getAttribute('data-armed')).toBe('refused');
    pick('Boycott');
    expect(land(ARVELIA).getAttribute('data-armed')).toBe('ok');
  });

  it('toward a Great Power: Colony boycott and Total boycott (both together)', () => {
    open();
    choose('Trade');
    apply('Colony boycott', 'Valdoria');
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: false, colonyBoycott: true });
    expect(land(N2).getAttribute('aria-label')).toBe('Valdoria, colony boycott');
    apply('Total boycott', 'Valdoria');
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: true, colonyBoycott: true });
    expect(land(N2).getAttribute('aria-label')).toBe('Valdoria, total boycott');
    // lifting both brings back the standing policy: this turn's order is withdrawn
    apply('Total boycott', 'Valdoria');
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'trade-policy', targetId: N2 });
    expect(says('Colony boycott', 'Valdoria')).toMatch(/^Colony boycott \(free\)/);
  });

  it('says what the chosen step does (FR-395) and what a boycott does (FR-416)', () => {
    open(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    choose('Trade');
    fireEvent.mouseEnter(tile('No subsidy'));
    expect(text(within(dialog()).getByTestId('action-help'))).toBe('No subsidy: we trade at the Board price.');
    expect(says('Subsidy 25%', 'Arvelia')).toMatch(/^Subsidy 25%: no fee;/);
    expect(says('Boycott', 'Arvelia')).toMatch(/^Boycott \(free\)/);
  });
});

describe('FR-1074 one frame for every screen', () => {
  it('opens with the City popups banner: picture, title, close; the cash stands in the top bar (FR-1684)', () => {
    open();
    const banner = within(dialog()).getByTestId('popup-banner');
    expect(dialog().firstElementChild).toBe(banner);
    expect(banner.querySelector('img')).toBeTruthy();
    expect(within(banner).getByRole('heading', { level: 2 }).textContent).toBe('Diplomacy — Testland');
    expect(within(banner).queryByText(/Cash/)).toBeNull();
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

  // Re-recorded by FR-1685 (owner 2026-12-30, of the "This turn" list: "I would prefer to see it directly on the map")
  it("this turn's orders stand on the map: all of them on Information, each other screen its own; there is no list of them", () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1] });
    s = tryApplyOrder(s, { kind: 'proposeOverture', nationId: N1, overture: 'embassy', targetId: ARVELIA }).state;
    s = tryApplyOrder(s, { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 25, boycott: false }).state;
    open(s);
    const seen: Record<string, (string | null)[]> = {};
    for (const name of ['Information', 'Diplomatic', 'Relationships', 'Trade']) {
      choose(name);
      expect(within(ours()).queryByRole('region')).toBe(name === 'Information' ? within(ours()).queryByRole('region', { name: 'Goods from abroad' }) : null);
      seen[name] = within(dialog()).queryAllByTestId('ordered').map((b) => b.getAttribute('data-badge'));
    }
    expect(seen).toEqual({ Information: ['embassy', 'subsidy'], Diplomatic: ['embassy'], Relationships: [], Trade: ['subsidy'] });
    withdraw('Withdraw embassy', 'Arvelia');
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
    choose('Diplomatic');
    apply('Declare war', 'Arvelia');
    const outline = svg.querySelector('[data-testid="selected-outline"]')!;
    expect(outline.getAttribute('filter')).toBe(`url(#${ids('-look-ring-over')[0]})`);
    // The blur is sized by the tile: the same share of a tile as on the mini map
    const blur = [...svg.querySelectorAll('filter')].find((f) => f.id === ids('-look-smooth')[0])!.querySelector('feGaussianBlur')!;
    expect(Number(blur.getAttribute('stdDeviation'))).toBeCloseTo(tradePolicyMapView(useGameStore.getState().game).tile * SMOOTH_PER_TILE, 5);
  });
});
