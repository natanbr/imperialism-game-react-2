// @vitest-environment jsdom
// M6 UI half. FR-177: the Diplomacy screen lists every other country with its relation (a decorative swatch and the
// text), its treaties in words and this turn's ordered overtures with their cost and a Withdraw button; the rows come
// from the React-free helper components/diplomacy/diplomacyView.ts. FR-178: each row offers the overtures of its kind
// of country, a grant control and a trade policy control; each builds its order with submitOrder only, and a control
// validateOrder would refuse is disabled with the refusal text as its description; Declare war asks in place first.
// FR-175: a proposal to the player opens "Accept Offer"; Accept and Reject (Enter and Escape) build answerProposal;
// closing it leaves the proposal, which End Turn refuses. Review fix round: the End Turn key "n" does nothing in a form
// field or while a dialog is open; "Stop grant" never takes back this turn's grant; the war question names a broken
// treaty; the page shows Accept Offer. QA fix round: two panes, the countries as tabs and the selected one's details
// (FR-237), a refusal shown once per control group (FR-237), the war question names the other minors (FR-238), the start
// treaties say "since the start" (FR-240), "we are already at war with them" (FR-241). QA review (FR-236): Tab from the
// war question or a disabled control goes on from it; Escape answers the war question wherever the focus is; after an
// order disables or removes the focused control, Tab goes on from its place.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import Home from '@/page';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { Toasts } from '@/components/Toasts';
import { AcceptOfferModal } from '@/components/AcceptOfferModal';
import { CapitalModal } from '@/components/CapitalModal';
import { boycottHelp, compareStrength, diplomacyRows, grantAsk, grantHelp, subsidyHelp } from '@/components/diplomacy/diplomacyView';
import { money, upkeepWarningText } from '@/components/gameText';
import { useGameStore } from '@/store/rootStore';
import { HOW_TO_PLAY_SEEN_KEY } from '@/store/persistence';
import {
  COUNCIL,
  isMilitia,
  militaryStrength,
  newGame,
  OVERTURE_COST,
  pairKey,
  proposalAnswer,
  provincesOf,
  regimentsOf,
  scoreOf,
  tryApplyOrder,
  upkeepForecast,
  type Order,
  type Proposal,
} from '@/engine';
import { SCRIPTED_DIPLOMACY, WAR_RELATION } from '@/definisions/diplomacyRules';
import type { GameState } from '@/types/GameState';
import { setPair, setTreasury, treasury } from '../engine/fixtures';
import { addRegiments, SW2 } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';
import { PaneRows } from './pane';

failOnActWarnings();

const ROOT = join(__dirname, '..', '..');
const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const LORRAN = 'minor-3';
// FR-406: of the minors only Arvelia can be reached over land; war on Sundmark, Lorran or Pellis needs ships (FR-407)
const SUNDMARK = 'minor-2';

let submitted: Order[] = [];

const start = (): GameState => newGame({ seed: 1, world: 'continent' });

/** Puts `state` in the store for the player (nation 1) and records every order a component submits. */
function show(state: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...ui });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
}

/** Opens the Diplomacy dialog on `state`. */
function openDiplomacy(state: GameState) {
  show(state, { isDiplomacyOpen: true });
  return render(<><DiplomacyModal /><Toasts /></>);
}

// FR-236: the dialog is named by its title (was aria-label "Diplomacy")
const DIPLOMACY = 'Diplomacy — Testland';
const dialog = () => screen.getByRole('dialog', { name: DIPLOMACY });
// FR-237: the countries are tabs of a list; the selected one's details are its tab panel (were one region per country)
const countries = () => within(dialog()).getByRole('tablist', { name: 'Countries' });
const tab = (name: string) => within(countries()).getByRole('tab', { name });
/** Shows `name`'s own side (its list tab) and returns it: its facts, chips and Council vote (FR-1101). */
const country = (name: string) => {
  fireEvent.click(tab(name));
  return within(dialog()).getByRole('tabpanel', { name });
};
/** Our own side, where every order starts (FR-1107): our tab selected, its band returned. */
const ours = () => {
  const us = tab('Testland');
  if (us.getAttribute('aria-selected') !== 'true') fireEvent.click(us);
  return within(dialog()).getByTestId('our-orders-band');
};
// FR-1067: the actions stand on three screens (file-card tabs); an action is looked for on the screen shown, then on the others
const SCREENS = ['Diplomatic', 'Relationships', 'Trade', 'Information'];
const screens = () => within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' });
const showScreen = (name: string) => fireEvent.click(within(screens()).getByRole('tab', { name }));
/** FR-1107: the action tile `label` on our side ("Consulate", "Give $1,000 once", "Subsidy 25%", "Boycott"). */
const tile = (label: string) => {
  const here = within(ours()).queryByTestId(`action-${label}`);
  if (here) return here;
  for (const screenName of SCREENS) {
    showScreen(screenName);
    const found = within(ours()).queryByTestId(`action-${label}`);
    if (found) return found;
  }
  return within(ours()).getByTestId(`action-${label}`);
};
/** Picks the action (its tile pressed), unless it is picked already. */
const pick = (label: string) => {
  const t = tile(label);
  if (t.getAttribute('aria-pressed') !== 'true') fireEvent.click(t);
  return t;
};
const mapCountry = (name: string) =>
  within(within(dialog()).getByRole('group', { name: /map$/ })).getByRole('button', { name: new RegExp(`^${name},`) });
/** The band's status line: how to use the action picked, or what the last map click did. */
const hint = () => text(within(dialog()).getByTestId('armed-hint'));
/** FR-1107: picks `label`, then clicks `name` on the map; returns the status line. */
const apply = (label: string, name: string) => {
  pick(label);
  fireEvent.click(mapCountry(name));
  return hint();
};
/** FR-162 FR-1107: with `label` picked, why the map refuses it on `name` ("" when a click there applies it). Leaves it picked. */
const refusal = (label: string, name: string) => {
  const t = tile(label);
  // FR-1683: an action no country can take cannot be picked; its tile says why
  if (t.getAttribute('aria-disabled') === 'true') return (t.getAttribute('title') ?? '').replace(`${label}: `, '');
  pick(label);
  // FR-1108: a country it can go to says what it does there (FR-416); one it cannot, why
  const land = mapCountry(name);
  const said = (land.getAttribute('aria-description') ?? '').replace(`${label}: `, '');
  return land.getAttribute('data-armed') === 'ok' ? '' : said;
};
const treaties = (countryName: string) => within(tab(countryName)).getAllByTestId('treaty').map(text);
const IDS: Record<string, string> = { Valdoria: N2, Arvelia: ARVELIA, Sundmark: SUNDMARK, Lorran: LORRAN, Pellis: 'minor-4' };
/** This turn's orders toward `name`, from our side's list (each line reads "<Country>: <order>"; the name is left off here). */
const ordered = (name: string) =>
  within(ours())
    .queryAllByTestId('ordered')
    .filter((li) => li.dataset.country === IDS[name])
    .map((li) => text(li).replace(`${name}: `, ''));
/** The Withdraw button of an order toward `name`, named "<what> (<Country>)". */
const withdrawButton = (label: string, name: string) => within(ours()).getByRole('button', { name: `${label} (${name})` });
const withdraw = (label: string, name: string) => fireEvent.click(withdrawButton(label, name));
/** The name of each tab, in the list's order. */
const tabNames = () =>
  within(countries())
    .getAllByRole('tab')
    .map((t) => document.getElementById(t.getAttribute('aria-labelledby') ?? '')?.textContent);
/** The text of the elements an element's aria-describedby names: its accessible description. */
const description = (el: HTMLElement): string =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
const now = () => useGameStore.getState().game;
/** FR-422: Give asks first; this applies the grant to `countryName` and answers the question with "Give $…". */
const give = (countryName: string, label = 'Give $1,000 once') => {
  apply(label, countryName);
  const ask = within(ours()).getByRole('group', { name: `Confirm grant to ${countryName}` });
  fireEvent.click(within(ask).getByRole('button', { name: /^Give \$/ }));
};
/** FR-395: what a subsidy toward a minor costs. */
const subsidyCost = (name: string, percent: number) =>
  `Subsidy ${percent}%: no fee; ${name} pays us ${percent}% less for our goods and charges us ${percent}% more for its own.`;

// FR-430: this browser has seen "How to play", so the page (Home) does not open it over these tests
beforeEach(() => {
  submitted = [];
  window.localStorage.setItem(HOW_TO_PLAY_SEEN_KEY, '1');
});

// The page (Home) autosaves to the browser (FR-357): each test starts with an empty slot, so no "Saved game" dialog
afterEach(() => {
  window.localStorage.clear();
});

describe('FR-177 the Diplomacy screen: the countries', () => {
  it('FR-177 the HUD button "Diplomacy" opens the dialog named "Diplomacy"; the close button closes it', () => {
    show(start());
    render(
      <>
        <PaneRows />
        <DiplomacyModal />
      </>
    );
    expect(screen.queryByRole('dialog', { name: DIPLOMACY })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Diplomacy' }));
    expect(useGameStore.getState().isDiplomacyOpen).toBe(true);
    expect(dialog()).toBeTruthy();

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close diplomacy' }));
    expect(useGameStore.getState().isDiplomacyOpen).toBe(false);
    expect(screen.queryByRole('dialog', { name: DIPLOMACY })).toBeNull();
  });

  it('FR-177 the capital dialog\'s Diplomacy button opens it too (Imp1: the capital leads to every screen)', () => {
    show(start(), { isCapitalOpen: true });
    render(
      <>
        <CapitalModal />
        <DiplomacyModal />
      </>
    );
    const capital = screen.getByRole('dialog', { name: 'Capital — Testland' });
    fireEvent.click(within(capital).getByRole('button', { name: 'Diplomacy' }));
    expect(useGameStore.getState().isDiplomacyOpen).toBe(true);
    expect(dialog()).toBeTruthy();
  });

  // Re-recorded by FR-1102 (roadmap I2): our own country first, then the other Great Power, then the minors
  it('FR-177 FR-237 FR-1102 our country first, then the other Great Power, then the minors in id order, each named by kind', () => {
    openDiplomacy(start());

    expect(tabNames()).toEqual(['Testland', 'Valdoria', 'Arvelia', 'Sundmark', 'Lorran', 'Pellis']);
    expect(text(within(tab('Valdoria')).getByTestId('country-kind'))).toBe('Great Power');
    for (const name of ['Arvelia', 'Sundmark', 'Lorran', 'Pellis']) {
      expect(text(within(tab(name)).getByTestId('country-kind'))).toBe('Minor nation');
    }
  });

  it('FR-177 FR-179 the relation as text ("Yellow, level 4 of 9") and as a decorative swatch in --color-relation-<level>', () => {
    let s = start();
    s = setPair(s, N1, 'minor-2', { points: 89 });
    s = setPair(s, N1, LORRAN, { points: 0 });
    openDiplomacy(s);

    expect(text(within(tab('Arvelia')).getByTestId('relation'))).toBe('Yellow, level 4 of 9');
    expect(text(within(tab('Valdoria')).getByTestId('relation'))).toBe('Beige, level 5 of 9');
    expect(text(within(tab('Sundmark')).getByTestId('relation'))).toBe('Dark green, level 9 of 9');
    expect(text(within(tab('Lorran')).getByTestId('relation'))).toBe('Dark brown, level 1 of 9');

    // FR-1102: the swatch stands beside the flag on Relationships (and Diplomatic), not on Information
    expect(within(tab('Arvelia')).queryByTestId('relation-swatch')).toBeNull();
    showScreen('Relationships');
    const swatch = within(tab('Arvelia')).getByTestId('relation-swatch');
    expect(swatch.getAttribute('aria-hidden')).toBe('true');
    expect(swatch.getAttribute('style')).toContain('var(--color-relation-3)');
    expect(within(tab('Sundmark')).getByTestId('relation-swatch').getAttribute('style')).toContain('var(--color-relation-8)');
  });

  it('FR-177 the treaties in words; a country with none reads "No treaties"', () => {
    let s = start();
    s = setPair(s, N1, ARVELIA, { consulates: [N1], embassies: [N1], pact: true, boycotts: [N1], subsidies: { [N1]: 10 }, lockedGrants: { [N1]: 1000 } });
    s = setPair(s, N1, LORRAN, { war: { aggressors: [N1], since: 5 } });
    s = setPair(s, N1, N2, { alliance: true, boycotts: [N2] });
    openDiplomacy(s);

    expect(treaties('Arvelia')).toEqual(['Consulate', 'Embassy', 'Pact', 'We boycott them', 'Subsidy 10%', 'Grant $1,000 each turn']);
    expect(treaties('Lorran')).toEqual(['At war since turn 5']);
    // Two Great Powers start with consulates and embassies both ways (FR-151), said on the chip (FR-240)
    expect(treaties('Valdoria')).toEqual(['Consulate since the start', 'Embassy since the start', 'Alliance', 'They boycott us']);
    expect(treaties('Sundmark')).toEqual(['No treaties']);
  });

  // Re-recorded by FR-1107 (card Q-24, answer C): the orders are listed on our side, each line led by its country
  it("FR-177 FR-161 FR-1107 this turn's ordered overtures with their cost and a Withdraw button, which builds withdrawOverture and refunds", () => {
    openDiplomacy(start());
    const before = treasury(now(), N1);
    expect(ordered('Arvelia')).toEqual([]);

    expect(apply('Consulate', 'Arvelia')).toBe('Consulate: ordered for Arvelia.');
    expect(treasury(now(), N1)).toBe(before - 500);
    expect(within(ours()).getAllByTestId('ordered').map(text)).toEqual(['Arvelia: Consulate $500 Withdraw']);

    withdraw('Withdraw consulate', 'Arvelia');
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'consulate', targetId: ARVELIA });
    expect(treasury(now(), N1)).toBe(before);
    expect(ordered('Arvelia')).toEqual([]);
  });

  it('FR-177 FR-395 a grant, a trade policy and a declaration ordered this turn are listed; a free one says "free", a subsidy what it costs', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    for (const order of [
      { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 3000, locked: true },
      { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: true },
      { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: N2 },
    ] as Order[]) {
      s = tryApplyOrder(s, order).state;
    }
    openDiplomacy(s);

    expect(ordered('Arvelia')).toEqual(['Grant $3,000, each turn $3,000 Withdraw', `Trade policy: subsidy 10%, boycott ${subsidyCost('Arvelia', 10)} Withdraw`]);
    expect(ordered('Valdoria')).toEqual(['Declaration of war free Withdraw']);
    expect(withdrawButton('Withdraw grant $3,000, each turn', 'Arvelia')).toBeTruthy();
    expect(withdrawButton('Withdraw trade policy: subsidy 10%, boycott', 'Arvelia')).toBeTruthy();
    expect(withdrawButton('Withdraw declaration of war', 'Valdoria')).toBeTruthy();
  });

  it('FR-177 the rows come from components/diplomacy/diplomacyView.ts, which imports no React, store or DOM', () => {
    const rows = diplomacyRows(start(), N1);
    expect(rows.map((r) => [r.name, r.kind, r.relationText])).toEqual([
      ['Valdoria', 'Great Power', 'Beige, level 5 of 9'],
      ['Arvelia', 'Minor nation', 'Yellow, level 4 of 9'],
      ['Sundmark', 'Minor nation', 'Yellow, level 4 of 9'],
      ['Lorran', 'Minor nation', 'Yellow, level 4 of 9'],
      ['Pellis', 'Minor nation', 'Yellow, level 4 of 9'],
    ]);
    const source = readFileSync(join(ROOT, 'src/app/components/diplomacy/diplomacyView.ts'), 'utf8');
    expect(source).not.toMatch(/from ["'](react|react-dom|zustand)["']|store\/|document\.|window\./);
  });
});

describe('FR-178 the Diplomacy screen: the overtures', () => {
  /** The action tiles of one group on our side, by their names. */
  const tiles = (screenName: string, group: string) => {
    ours();
    showScreen(screenName);
    return within(within(ours()).getByRole('group', { name: group }))
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
  };

  // Re-recorded by FR-1107: one palette for every country; an overture a kind of country lacks is refused on the map
  it('FR-178 FR-740 FR-1107 the overtures: Consulate ($500), Embassy ($5,000), Pact, Alliance, Join the Empire, Propose peace, Declare war; a minor has no Alliance, a Great Power no Pact or Join the Empire', () => {
    // FR-1683: Lorran is ready for a pact and Sundmark for the Empire, so their tiles can be picked
    let s = setPair(start(), N1, LORRAN, { consulates: [N1], embassies: [N1] });
    s = setPair(s, N1, SUNDMARK, { consulates: [N1], embassies: [N1], pact: true, points: 100 });
    openDiplomacy(s);
    expect(tiles('Diplomatic', 'Overtures')).toEqual(['Consulate', 'Embassy', 'Pact', 'Alliance', 'Join the Empire', 'Propose peace', 'Declare war']);
    expect(text(tile('Consulate'))).toBe('Consulate $500');
    expect(text(tile('Embassy'))).toBe('Embassy $5,000');
    expect(refusal('Alliance', 'Arvelia')).toBe('not offered to Arvelia');
    expect(refusal('Pact', 'Valdoria')).toBe('not offered to Valdoria');
    expect(refusal('Join the Empire', 'Valdoria')).toBe('not offered to Valdoria');
  });

  it('FR-178 FR-1107 each overture, applied on the map, submits its proposeOverture order through submitOrder', () => {
    let s = start();
    s = setPair(s, N1, ARVELIA, { consulates: [N1] });
    s = setPair(s, N1, 'minor-2', { consulates: [N1], embassies: [N1] });
    s = setPair(s, N1, 'minor-4', { war: { aggressors: [N1], since: 1 } });
    openDiplomacy(s);

    expect(apply('Consulate', 'Sundmark')).toBe('Consulate: click a country.');
    expect(submitted).toEqual([]); // refused (FR-1143): nothing sent or said, the action stays picked
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('true');
    apply('Consulate', 'Lorran');
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('false'); // applied: put down
    apply('Embassy', 'Arvelia');
    apply('Pact', 'Sundmark');
    apply('Alliance', 'Valdoria');
    apply('Propose peace', 'Pellis');

    expect(submitted).toEqual([
      { kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: LORRAN },
      { kind: 'proposeOverture', nationId: N1, overture: 'embassy', targetId: ARVELIA },
      { kind: 'proposeOverture', nationId: N1, overture: 'pact', targetId: 'minor-2' },
      { kind: 'proposeOverture', nationId: N1, overture: 'alliance', targetId: N2 },
      { kind: 'proposeOverture', nationId: N1, overture: 'peace', targetId: 'minor-4' },
    ]);
    expect(now().intents.map((i) => i.kind)).toEqual(['consulate', 'embassy', 'pact', 'alliance', 'peace']);
  });

  it('FR-178 FR-162 FR-1107 a country validateOrder would refuse the picked action is marked refused on the map, with the refusal text as its description', () => {
    let s = start();
    s = setPair(s, N1, LORRAN, { war: { aggressors: [N1], since: 1 } });
    // FR-1683: Pellis can take an embassy and Sundmark a pact or a grant, so those tiles can be picked
    s = setPair(s, N1, 'minor-4', { consulates: [N1] });
    s = setPair(s, N1, SUNDMARK, { consulates: [N1], embassies: [N1] });
    openDiplomacy(s);

    expect(refusal('Consulate', 'Arvelia')).toBe('');
    expect(mapCountry('Arvelia').dataset.armed).toBe('ok');
    expect(refusal('Embassy', 'Arvelia')).toBe('we need a consulate there first');
    expect(mapCountry('Arvelia').dataset.armed).toBe('refused');
    expect(refusal('Pact', 'Arvelia')).toBe('we need an embassy there first');
    expect(refusal('Declare war', 'Arvelia')).toBe('');
    expect(refusal('Propose peace', 'Arvelia')).toBe('we are not at war with them');
    expect(refusal('Give $1,000 once', 'Arvelia')).toBe('we need an embassy there first');
    expect(refusal('Consulate', 'Valdoria')).toBe('that is already in place');
    expect(refusal('Embassy', 'Valdoria')).toBe('that is already in place');
    expect(refusal('Consulate', 'Lorran')).toBe('we are at war with them');
    // FR-241 (QA fix round): at war, "Declare war" says so (was "that is already in place")
    expect(refusal('Declare war', 'Lorran')).toBe('we are already at war with them');
    expect(refusal('Propose peace', 'Lorran')).toBe('');
    // FR-1143: the refusal is the country's tooltip; a click on it does nothing and says nothing
    expect(apply('Embassy', 'Arvelia')).toBe('Embassy: click a country.');
    expect(submitted).toEqual([]);
  });

  it('FR-178 FR-162 a cost above the treasury: "not enough money"; an overture ordered this turn: "that is already in place"', () => {
    openDiplomacy(setTreasury(start(), N1, 1100));
    apply('Consulate', 'Arvelia');
    expect(refusal('Consulate', 'Arvelia')).toBe('that is already in place');
    // FR-1683: once no country can take it, the tile is not allowed and says why
    apply('Consulate', 'Sundmark');
    expect(tile('Consulate').getAttribute('aria-disabled')).toBe('true');
    expect(tile('Consulate').title).toBe('Consulate: not enough money');
    fireEvent.click(tile('Consulate'));
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('false');
    expect(submitted).toHaveLength(2);
  });

  it('FR-178 FR-170 FR-1072 FR-1107 the grant actions: $1,000 to $10,000, once or each turn, and Stop grant; applied, Give builds giveGrant', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    expect(tiles('Relationships', 'Grant')).toEqual([
      'Give $1,000 once',
      'Give $1,000 each turn',
      'Give $3,000 once',
      'Give $3,000 each turn',
      'Give $5,000 once',
      'Give $5,000 each turn',
      'Give $10,000 once',
      'Give $10,000 each turn',
      'Stop grant',
    ]);
    expect(text(tile('Give $3,000 each turn'))).toBe('each turn $3,000');

    give('Arvelia');
    give('Arvelia', 'Give $3,000 each turn');

    expect(submitted).toEqual([
      { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: false },
      { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 3000, locked: true },
    ]);
    // The second replaced the first (FR-161)
    expect(ordered('Arvelia')).toEqual(['Grant $3,000, each turn $3,000 Withdraw']);
  });

  it('FR-178 FR-170 a grant above the treasury is refused: "not enough money"', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    s = setTreasury(s, N1, 2000);
    openDiplomacy(s);
    expect(refusal('Give $3,000 once', 'Arvelia')).toBe('not enough money');
  });

  it('FR-178 FR-161 a standing locked grant can be stopped: "Stop grant" builds withdrawOverture "grant"', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], lockedGrants: { [N1]: 1000 } }));
    expect(refusal('Stop grant', 'Sundmark')).toBe('we pay Sundmark no standing grant');
    apply('Stop grant', 'Arvelia');
    expect(submitted).toEqual([{ kind: 'withdrawOverture', nationId: N1, overture: 'grant', targetId: ARVELIA }]);
    expect(ordered('Arvelia')).toEqual(['Grant stops at End Turn free']);
    expect(refusal('Stop grant', 'Arvelia')).toBe('we pay no standing grant');
  });

  it('FR-178 FR-161 a standing locked grant and a grant ordered this turn: "Stop grant" is refused until that grant is withdrawn, so it never takes it back (review A-R1, B-R2, F1)', () => {
    const locked = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], lockedGrants: { [N1]: 3000 } });
    const s = tryApplyOrder(locked, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: false }).state;
    openDiplomacy(s);

    expect(refusal('Stop grant', 'Arvelia')).toBe("withdraw this turn's grant first");
    fireEvent.click(tile('Stop grant'));
    fireEvent.click(mapCountry('Arvelia'));
    expect(submitted).toEqual([]);
    expect(ordered('Arvelia')).toEqual(['Grant $1,000, once $1,000 Withdraw']);

    // Withdraw the grant, stop the lock, give the once grant again: the lock ends and only the once grant is paid
    withdraw('Withdraw grant $1,000, once', 'Arvelia');
    apply('Stop grant', 'Arvelia');
    give('Arvelia');
    const withdrawGrant = { kind: 'withdrawOverture', nationId: N1, overture: 'grant', targetId: ARVELIA };
    expect(submitted).toEqual([withdrawGrant, withdrawGrant, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: false }]);
    expect(ordered('Arvelia')).toEqual(['Grant stops at End Turn free', 'Grant $1,000, once $1,000 Withdraw']);
    expect(now().intents.map((i) => i.kind)).toEqual(['grant-stop', 'grant']);

    act(() => useGameStore.getState().advanceTurn());
    expect(now().diplomacy[pairKey(N1, ARVELIA)].lockedGrants).toEqual({});
    const grantEvents = useGameStore
      .getState()
      .eventLog.at(-1)!
      .events.filter((e) => (e.type === 'grant-paid' || e.type === 'grant-stopped') && e.nationId === N1);
    expect(grantEvents).toEqual([
      { type: 'grant-stopped', nationId: N1, targetId: ARVELIA, amount: 3000, reason: 'withdrawn' },
      { type: 'grant-paid', nationId: N1, targetId: ARVELIA, amount: 1000 },
    ]);
  });

  it('FR-178 FR-171 FR-1073 FR-1107 the trade policy: subsidy none to 100% and Boycott, each sending setTradePolicy once applied', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    const steps = ['No subsidy', 'Subsidy 5%', 'Subsidy 10%', 'Subsidy 25%', 'Subsidy 50%', 'Subsidy 75%', 'Subsidy 100%'];
    expect(tiles('Trade', 'Trade policy').slice(0, 8)).toEqual([...steps, 'Boycott']);

    apply('Subsidy 10%', 'Arvelia');
    apply('Boycott', 'Arvelia');

    expect(submitted).toEqual([
      { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: false },
      { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 10, boycott: true },
    ]);
    expect(ordered('Arvelia')).toEqual([`Trade policy: subsidy 10%, boycott ${subsidyCost('Arvelia', 10)} Withdraw`]);
  });

  it('FR-178 FR-162 a subsidy without a consulate is refused ("we need a consulate there first"); a boycott alone is not', () => {
    openDiplomacy(start());
    expect(refusal('Subsidy 25%', 'Arvelia')).toBe('we need a consulate there first');

    expect(refusal('Boycott', 'Arvelia')).toBe('');
    apply('Boycott', 'Arvelia');
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 0, boycott: true }]);
  });

  it('FR-178 FR-1107 the trade policy starts at the standing policy: its step is already in force, Boycott lifts the standing boycott', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1], subsidies: { [N1]: 50 }, boycotts: [N1] }));
    expect(apply('Subsidy 50%', 'Arvelia')).toBe('Subsidy 50% is already in force with Arvelia.');
    expect(tile('Subsidy 50%').getAttribute('aria-pressed')).toBe('false');
    expect(submitted).toEqual([]);
    apply('Boycott', 'Arvelia');
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 50, boycott: false }]);
  });

  it('FR-178 FR-167 FR-1107 "Declare war" applied asks first; "Keep the peace" sends nothing and keeps it picked, "Declare war" sends the order', () => {
    openDiplomacy(start());
    const question = () => within(ours()).queryByRole('group', { name: 'Confirm war on Arvelia' });

    apply('Declare war', 'Arvelia');
    let ask = question()!;
    expect(text(within(ask).getByTestId('war-question'))).toBe('Declare war on Arvelia? The war starts next turn.');
    expect(document.activeElement).toBe(ask);
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep the peace' }));
    expect(submitted).toEqual([]);
    expect(question()).toBeNull();
    expect(hint()).toBe('Declare war for Arvelia: not ordered.');
    expect(tile('Declare war').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(mapCountry('Arvelia'));
    ask = question()!;
    fireEvent.click(within(ask).getByRole('button', { name: 'Declare war' }));
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA }]);
    expect(question()).toBeNull();
    expect(hint()).toBe('Declare war: ordered for Arvelia.');
    expect(ordered('Arvelia')).toEqual(['Declaration of war free Withdraw']);
    expect(within(ours()).queryByTestId('war-cost')).toBeNull();
  });

  it('FR-178 FR-168 war on a pact partner or an ally: the question adds that the treaty breaks and relations with every other country get worse (review B-R5)', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], pact: true });
    s = setPair(s, N1, N2, { alliance: true });
    openDiplomacy(s);

    const ask = (name: string) => {
      apply('Declare war', name);
      return within(ours()).getByRole('group', { name: `Confirm war on ${name}` });
    };
    const pact = ask('Arvelia');
    expect(text(within(pact).getByTestId('war-question'))).toBe('Declare war on Arvelia? The war starts next turn.');
    expect(text(within(pact).getByTestId('war-cost'))).toBe('This breaks our pact with Arvelia: relations with every other country get worse.');
    // Arvelia is a minor nation, so the FR-238 line (QA fix round) follows the broken treaty's
    expect(description(pact)).toBe(
      'Declare war on Arvelia? The war starts next turn. This breaks our pact with Arvelia: relations with every other country get worse. A war on a minor nation also lowers our relations with every other minor nation, by half a level each.'
    );
    const alliance = ask('Valdoria');
    expect(text(within(alliance).getByTestId('war-cost'))).toBe('This breaks our alliance with Valdoria: relations with every other country get worse.');
    // Without a treaty there is no such line: FR-167's test above (Arvelia, the one minor an army can reach, FR-407)
  });

  it('FR-178 FR-022 the screen changes the game only through submitOrder: replaying the submitted orders gives the same game', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    openDiplomacy(s);
    apply('Pact', 'Arvelia');
    apply('Consulate', 'Sundmark');
    give('Arvelia');
    apply('Subsidy 10%', 'Arvelia');
    withdraw('Withdraw consulate', 'Sundmark');
    expect(submitted).toHaveLength(5);

    const replayed = submitted.reduce((state, order) => tryApplyOrder(state, order).state, s);
    expect(now()).toEqual(replayed);
  });

  it('FR-178 a refused order shows its refusal in the dialog', () => {
    openDiplomacy(start());
    act(() => {
      useGameStore.getState().submitOrder({ kind: 'proposeOverture', nationId: N1, overture: 'embassy', targetId: ARVELIA });
    });
    // FR-569: a toast over the page, outside the dialog
    expect(text(within(screen.getByTestId('toast-alerts')).getByTestId('toast-text'))).toBe('Overture refused: we need a consulate there first.');
  });
});

describe("FR-237 two panes: the countries and the selected country's details (QA fix round)", () => {
  const selected = () => within(countries()).getAllByRole('tab').filter((t) => t.getAttribute('aria-selected') === 'true');
  // FR-1067: the case is the screen tab's panel; the band is the countries list's (FR-1107: ours holds the orders)
  const panels = () => within(dialog()).getAllByRole('tabpanel').filter((p) => p.dataset.testid === 'our-orders-band');

  // Re-recorded by FR-1101 and FR-1107 (card Q-24): our own tab is selected, with our orders (an action, then a country
  // on the map); another tab shows that country's side, without orders
  it('FR-237 FR-1101 FR-1107 our tab is selected when the screen opens, with our orders; a click shows another side', () => {
    openDiplomacy(start());
    expect(countries().getAttribute('aria-orientation')).toBe('vertical');
    expect(selected()).toEqual([tab('Testland')]);
    expect(panels()).toEqual([within(dialog()).getByRole('tabpanel', { name: 'Our orders (Testland)' })]);
    // One set of controls, not one per country (the QA screenshot had five)
    showScreen('Diplomatic');
    expect(within(dialog()).getAllByRole('button', { name: 'Consulate' })).toHaveLength(1);
    showScreen('Relationships');
    expect(within(dialog()).getAllByRole('button', { name: 'Give $1,000 once' })).toHaveLength(1);

    fireEvent.click(tab('Lorran'));
    expect(selected()).toEqual([tab('Lorran')]);
    expect(panels()).toEqual([]);
    const side = within(dialog()).getByRole('tabpanel', { name: 'Lorran' });
    expect(side.dataset.testid).toBe('subject-minor-3');
    expect(within(side).queryByRole('button', { name: 'Give $1,000 once' })).toBeNull();
    // Only the selected tab is in the Tab order (the arrow keys move inside the list)
    expect(within(countries()).getAllByRole('tab').map((t) => t.tabIndex)).toEqual([-1, -1, -1, -1, 0, -1]);
  });

  it('FR-237 Arrow Down and Up, Home and End in the list move the focus and the selection', () => {
    openDiplomacy(start());
    act(() => tab('Testland').focus());
    const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k });

    key('ArrowDown');
    expect([document.activeElement, ...selected()]).toEqual([tab('Valdoria'), tab('Valdoria')]);
    key('End');
    expect([document.activeElement, ...selected()]).toEqual([tab('Pellis'), tab('Pellis')]);
    key('ArrowDown');
    expect([document.activeElement, ...selected()]).toEqual([tab('Testland'), tab('Testland')]);
    key('ArrowUp');
    expect([document.activeElement, ...selected()]).toEqual([tab('Pellis'), tab('Pellis')]);
    key('Home');
    expect([document.activeElement, ...selected()]).toEqual([tab('Testland'), tab('Testland')]);
  });

  // Re-recorded by FR-1107: there is no order target to keep any more; the screen opens on our side, nothing picked
  it('FR-237 FR-1101 FR-1107 closed and opened again, the screen is back on our side with no action picked', () => {
    show(start());
    render(
      <>
        <PaneRows />
        <DiplomacyModal />
      </>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Diplomacy' }));
    pick('Consulate');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close diplomacy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diplomacy' }));
    expect(selected()).toEqual([tab('Testland')]);
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(tab('Valdoria'));
    expect(selected()).toEqual([tab('Valdoria')]);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close diplomacy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diplomacy' }));
    expect(selected()).toEqual([tab('Testland')]);
  });

  it('FR-237 a tab says "1 ordered" ("2 ordered") while orders toward the country stand this turn', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    const mark = (name: string) => within(tab(name)).queryByTestId('ordered-mark');
    expect(mark('Arvelia')).toBeNull();

    apply('Pact', 'Arvelia');
    expect(text(mark('Arvelia')!)).toBe('1 ordered');
    give('Arvelia');
    expect(text(mark('Arvelia')!)).toBe('2 ordered');
    expect(description(tab('Arvelia'))).toContain('2 ordered');
    expect(mark('Valdoria')).toBeNull();

    withdraw('Withdraw pact', 'Arvelia');
    withdraw('Withdraw grant $1,000, once', 'Arvelia');
    expect(mark('Arvelia')).toBeNull();
  });

  // Re-recorded by FR-1107: the refusal lines under each control group went with the per-country controls; with an action
  // picked, each country on the map carries its own refusal, and a click there says it in the status line
  it('FR-237 FR-1107 with an action picked, every country on the map is marked ok or refused, the refusal its description; a click on a refused one does nothing and keeps the action (FR-1143)', () => {
    let s = setPair(start(), N1, LORRAN, { war: { aggressors: [N1], since: 1 }, points: 0 });
    s = setPair(s, N1, 'minor-4', { consulates: [N1] });
    openDiplomacy(s);
    const marks = (label: string) => {
      pick(label);
      return Object.fromEntries(Object.keys(IDS).map((name) => [name, refusal(label, name)]));
    };
    expect(marks('Embassy')).toEqual({
      Valdoria: 'that is already in place',
      Arvelia: 'we need a consulate there first',
      Sundmark: 'we need a consulate there first',
      Lorran: 'we are at war with them',
      Pellis: '',
    });
    expect(marks('Subsidy 25%')).toMatchObject({ Arvelia: 'we need a consulate there first', Lorran: 'we are at war with them' });
    expect(marks('Give $1,000 once')).toMatchObject({ Arvelia: 'we need an embassy there first' });
    expect(within(within(dialog()).getByRole('group', { name: /map$/ })).getByRole('button', { name: /^Lorran,/ }).dataset.armed).toBe('refused');

    expect(apply('Embassy', 'Lorran')).toBe('Embassy: click a country.');
    expect(within(dialog()).getByTestId('armed-hint').className).not.toMatch(/noticeRefused/);
    expect(tile('Embassy').getAttribute('aria-pressed')).toBe('true');
    expect(submitted).toEqual([]);
  });
});

describe('FR-238 FR-240 FR-241 the war question, the start treaties and the wording (QA fix round)', () => {
  const MINORS_LINE = 'A war on a minor nation also lowers our relations with every other minor nation, by half a level each.';

  it('FR-238 war on a minor nation: the question adds that relations with every other minor nation get worse; not on a Great Power', () => {
    openDiplomacy(start());
    apply('Declare war', 'Arvelia');
    const ask = within(ours()).getByRole('group', { name: 'Confirm war on Arvelia' });
    expect(text(within(ask).getByTestId('war-minors'))).toBe(MINORS_LINE);
    expect(description(ask)).toBe(`Declare war on Arvelia? The war starts next turn. ${MINORS_LINE}`);
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep the peace' }));

    apply('Declare war', 'Valdoria');
    const onGreatPower = within(ours()).getByRole('group', { name: 'Confirm war on Valdoria' });
    expect(within(onGreatPower).queryByTestId('war-minors')).toBeNull();
    expect(description(onGreatPower)).toBe('Declare war on Valdoria? The war starts next turn.');
  });

  // Re-recorded by FR-1107: Escape now steps back one thing at a time, the question, then the action picked, then the dialog
  it('FR-236 FR-178 FR-1107 Escape in the war question keeps the peace: the question closes, the dialog stays; Escape again puts the action down, then closes the dialog', () => {
    openDiplomacy(start());
    apply('Declare war', 'Arvelia');
    const ask = within(ours()).getByRole('group', { name: 'Confirm war on Arvelia' });
    expect(document.activeElement).toBe(ask);

    fireEvent.keyDown(ask, { key: 'Escape' });
    expect(within(ours()).queryByRole('group', { name: 'Confirm war on Arvelia' })).toBeNull();
    expect(useGameStore.getState().isDiplomacyOpen).toBe(true);
    expect(tile('Declare war').getAttribute('aria-pressed')).toBe('true');
    expect(submitted).toEqual([]);

    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(useGameStore.getState().isDiplomacyOpen).toBe(true);
    expect(tile('Declare war').getAttribute('aria-pressed')).toBe('false');

    // With no question open and nothing picked, Escape closes the dialog (FR-236)
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(useGameStore.getState().isDiplomacyOpen).toBe(false);
  });

  it('FR-240 the Great Powers\' start consulate and embassy read "since the start", with a tooltip; a minor\'s consulate does not', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    expect(treaties('Valdoria')).toEqual(['Consulate since the start', 'Embassy since the start']);
    // FR-1070: the chips with their tooltip stand in the Information band of the country's own side
    showScreen('Information');
    for (const chip of within(country('Valdoria')).getAllByTestId('treaty')) {
      expect(chip.getAttribute('title')).toMatch(/^(Consulate|Embassy)\. Great Powers begin the game with a consulate and an embassy in each other\.$/);
    }
    expect(treaties('Arvelia')).toEqual(['Consulate']);
    expect(within(country('Arvelia')).getByTestId('treaty').getAttribute('title')).toBe('Consulate');
  });

  it('FR-233 FR-224 a minor that became a colony reads "Colony" (ours) or "Colony of Valdoria" first among its chips', () => {
    const colonies = (s: GameState, owner: string) => ({
      ...s,
      minorNations: s.minorNations.map((m) => (m.id === ARVELIA ? { ...m, colonyOf: owner } : m)),
    });
    openDiplomacy(setPair(colonies(start(), N1), N1, ARVELIA, { consulates: [N1] }));
    expect(treaties('Arvelia')).toEqual(['Colony', 'Consulate']);
    expect(treaties('Sundmark')).toEqual(['No treaties']);
  });

  it("FR-233 another Great Power's colony names its owner", () => {
    openDiplomacy({ ...start(), minorNations: start().minorNations.map((m) => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)) });
    expect(treaties('Arvelia')).toEqual(['Colony of Valdoria']);
  });

  it('FR-224 toward a colony, ours or another\'s, every overture, Give and trade policy is refused with the reason (M9 review F2)', () => {
    for (const owner of [N1, N2]) {
      // FR-1683: Lorran, ready for a pact and grants, at war Pellis for peace, Sundmark for an embassy and Valdoria for a consulate keep every tile open
      let s: GameState = { ...start(), minorNations: start().minorNations.map((m) => (m.id === ARVELIA ? { ...m, colonyOf: owner } : m)) };
      s = setPair(setTreasury(s, N1, 50000), N1, LORRAN, { consulates: [N1], embassies: [N1] });
      s = setPair(s, N1, SUNDMARK, { consulates: [N1] });
      s = setPair(s, N1, 'minor-4', { war: { aggressors: [N1], since: 1 } });
      s = setPair(s, N1, N2, { consulates: [], embassies: [], startTreaties: undefined });
      const view = openDiplomacy(s);
      for (const name of ['Consulate', 'Embassy', 'Pact', 'Declare war', 'Propose peace', 'Give $1,000 once', 'Give $10,000 each turn', 'No subsidy', 'Subsidy 25%', 'Boycott']) {
        expect({ owner, name, refusal: refusal(name, 'Arvelia') }).toEqual({ owner, name, refusal: 'it is a colony, ruled by its owner' });
      }
      view.unmount();
    }
  });

  it('FR-240 without the start mark (a war ended the start treaties) a consulate opened again is plain "Consulate"', () => {
    openDiplomacy(setPair(start(), N1, N2, { consulates: [N1], embassies: [], startTreaties: undefined }));
    expect(treaties('Valdoria')).toEqual(['Consulate']);
  });

  it('FR-241 at war "Declare war" gives "we are already at war with them"; a declaration ordered this turn keeps "that is already in place"', () => {
    let s = setPair(start(), N1, LORRAN, { war: { aggressors: [N1], since: 1 } });
    s = tryApplyOrder(s, { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA }).state;
    openDiplomacy(s);
    expect(refusal('Declare war', 'Lorran')).toBe('we are already at war with them');
    expect(refusal('Declare war', 'Arvelia')).toBe('that is already in place');
  });
});

describe('FR-236 the keyboard on the Diplomacy screen (QA review F1, F3, F4)', () => {
  const key = (k: string, shiftKey = false) => fireEvent.keyDown(document.activeElement!, { key: k, shiftKey });
  /** FR-1107: the war tile on our side (the question's own "Declare war" is a plain button inside the question). */
  const warTile = () => tile('Declare war');
  const question = () => within(ours()).queryByRole('group', { name: 'Confirm war on Arvelia' });
  /** What Chrome does when an order removes the focused control: the focus falls to the page. */
  const dropFocus = () => {
    if (document.activeElement !== document.body) {
      act(() => {
        const scratch = document.createElement('button');
        document.body.appendChild(scratch);
        scratch.focus();
        scratch.remove();
      });
    }
    expect(document.activeElement).toBe(document.body);
  };
  /** Focuses an element found first: a lookup inside act would select the country tab without rendering its pane yet. */
  const focusOn = (el: HTMLElement) => act(() => el.focus());

  it('FR-236 Tab from the war question (a focused group, not a control) goes on to its "Declare war", then "Keep the peace"; Shift+Tab to the control before it, the war tile (F1)', () => {
    openDiplomacy(start());
    apply('Declare war', 'Arvelia');
    const ask = question()!;
    expect(document.activeElement).toBe(ask);

    key('Tab');
    expect(document.activeElement).toBe(within(ask).getByRole('button', { name: 'Declare war' }));
    key('Tab');
    expect(document.activeElement).toBe(within(ask).getByRole('button', { name: 'Keep the peace' }));

    act(() => ask.focus());
    key('Tab', true);
    // FR-1107: the war tile is the last of the tiles, just before the status line and the question
    expect(document.activeElement).toBe(warTile());
  });

  it('FR-236 FR-178 while the war question is open, Escape answers it ("Keep the peace") wherever the focus is in the dialog; the dialog stays (F3)', () => {
    openDiplomacy(start());
    const spots: [string, () => HTMLElement][] = [
      ['the Consulate tile', () => tile('Consulate')],
      ['the country tab', () => tab('Arvelia')],
      ['the close button', () => within(dialog()).getByRole('button', { name: 'Close diplomacy' })],
    ];
    for (const [where, spot] of spots) {
      apply('Declare war', 'Arvelia');
      expect(question(), where).not.toBeNull();
      const el = spot();
      focusOn(el);
      fireEvent.keyDown(el, { key: 'Escape' });
      expect(question(), where).toBeNull();
      expect(useGameStore.getState().isDiplomacyOpen, where).toBe(true);
      expect(hint(), where).toBe('Declare war for Arvelia: not ordered.');
    }
    expect(submitted).toEqual([]);
    // With the question closed, Escape puts the action down, then closes the dialog again
    key('Escape');
    expect(warTile().getAttribute('aria-pressed')).toBe('false');
    key('Escape');
    expect(useGameStore.getState().isDiplomacyOpen).toBe(false);
  });

  // Re-recorded by FR-1107: an order no longer disables a control on our side (the tiles stay; the map marks refusals), so
  // the case left is a Withdraw button removed with its line
  it('FR-236 FR-1107 a Withdraw that removes the focused button: Shift+Tab goes on from its place, not from the top of the dialog (F4)', () => {
    openDiplomacy(start());
    apply('Consulate', 'Arvelia');
    const removed = withdrawButton('Withdraw consulate', 'Arvelia');
    focusOn(removed);
    fireEvent.click(removed);
    expect(removed.isConnected).toBe(false);
    dropFocus();
    key('Tab', true);
    expect(document.activeElement).toBe(warTile());
    expect(submitted.map((o) => o.kind)).toEqual(['proposeOverture', 'withdrawOverture']);
  });
});

describe('FR-175 Accept Offer', () => {
  const offer = (id: string, kind: 'alliance' | 'peace', turn = 1): Proposal => ({ id, fromId: N2, toId: N1, kind, turn });
  /** Turn 2 of a new game with these proposals to the player from turn 1. */
  const withOffers = (...proposals: Proposal[]): GameState => {
    let s: GameState = { ...start(), turn: 2, proposals };
    if (proposals.some((p) => p.kind === 'peace')) s = setPair(s, N1, N2, { war: { aggressors: [N2], since: 1 } });
    return s;
  };
  const offerDialog = () => screen.getByRole('dialog', { name: 'Accept Offer' });

  it('FR-175 a proposal of an alliance opens "Accept Offer" with the Imp1 sentence; Accept builds answerProposal', () => {
    show(withOffers(offer('proposal-1-1', 'alliance')));
    render(<AcceptOfferModal />);

    expect(text(within(offerDialog()).getByTestId('offer-text'))).toBe(
      'Valdoria seeks to enter into an alliance with our great Empire. Do you accept their offer?'
    );
    fireEvent.click(within(offerDialog()).getByRole('button', { name: 'Accept' }));

    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: true }]);
    expect(proposalAnswer(now(), 'proposal-1-1')).toBe(true);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });

  it('FR-175 a peace request reads "Valdoria asks for an end to our war. Do you accept?"; Reject builds answerProposal false', () => {
    show(withOffers(offer('proposal-1-1', 'peace')));
    render(<AcceptOfferModal />);

    expect(text(within(offerDialog()).getByTestId('offer-text'))).toBe('Valdoria asks for an end to our war. Do you accept?');
    fireEvent.click(within(offerDialog()).getByRole('button', { name: 'Reject' }));

    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: false }]);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });

  it('FR-175 Escape rejects and Enter accepts (Imp1: Esc rejects, Return accepts); the dialog takes the focus', () => {
    show(withOffers(offer('proposal-1-1', 'alliance'), offer('proposal-1-2', 'peace')));
    render(<AcceptOfferModal />);
    expect(offerDialog().contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: false }]);
    expect(offerDialog().contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(submitted.at(-1)).toEqual({ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-2', accept: true });
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });

  it('FR-175 Enter on the focused Reject button rejects, not accepts', () => {
    show(withOffers(offer('proposal-1-1', 'alliance')));
    render(<AcceptOfferModal />);
    const reject = within(offerDialog()).getByRole('button', { name: 'Reject' });
    reject.focus();
    fireEvent.keyDown(reject, { key: 'Enter' });
    expect(submitted).toEqual([]); // the browser turns Enter on a button into its click
    fireEvent.click(reject);
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: false }]);
  });

  it('FR-175 several proposals open one after the other, oldest first', () => {
    show(withOffers(offer('proposal-1-1', 'alliance'), offer('proposal-1-2', 'peace')));
    render(<AcceptOfferModal />);
    expect(text(within(offerDialog()).getByTestId('offer-text'))).toMatch(/alliance/);
    fireEvent.click(within(offerDialog()).getByRole('button', { name: 'Accept' }));
    expect(text(within(offerDialog()).getByTestId('offer-text'))).toMatch(/end to our war/);
  });

  it('FR-175 FR-166 closing it without an answer leaves the proposal; End Turn refuses it', () => {
    show(withOffers(offer('proposal-1-1', 'alliance')));
    render(<AcceptOfferModal />);

    // The close button promises no later answer: a closed offer does not come back (review B-R4)
    const close = within(offerDialog()).getByRole('button', { name: 'Close offer' });
    expect(close.getAttribute('title')).toBe('Close: an offer not answered by End Turn is refused');
    fireEvent.click(close);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
    expect(submitted).toEqual([]);
    expect(proposalAnswer(now(), 'proposal-1-1')).toBeUndefined();
    expect(now().proposals).toHaveLength(1);

    act(() => useGameStore.getState().advanceTurn());
    expect(now().proposals).toEqual([]);
    expect(now().diplomacy[pairKey(N1, N2)].alliance).toBe(false);
    expect(useGameStore.getState().eventLog.at(-1)!.events).toContainEqual({ type: 'overture-refused', nationId: N2, overture: 'alliance', targetId: N1 });
  });

  it('FR-175 no dialog without a proposal to the player: none, one to another nation, or one already answered', () => {
    show(start());
    const { unmount } = render(<AcceptOfferModal />);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
    unmount();

    show({ ...start(), turn: 2, proposals: [{ id: 'proposal-1-1', fromId: N1, toId: N2, kind: 'alliance', turn: 1 }] });
    const second = render(<AcceptOfferModal />);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
    second.unmount();

    const answered = tryApplyOrder(withOffers(offer('proposal-1-1', 'alliance')), { kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: true }).state;
    show(answered);
    render(<AcceptOfferModal />);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });

  it('FR-175 the page itself (Home) opens "Accept Offer" for a proposal to the player (review A-R2: the page wiring)', () => {
    show(withOffers(offer('proposal-1-1', 'alliance')));
    render(<Home />);
    expect(text(within(offerDialog()).getByTestId('offer-text'))).toBe(
      'Valdoria seeks to enter into an alliance with our great Empire. Do you accept their offer?'
    );
    fireEvent.click(within(offerDialog()).getByRole('button', { name: 'Accept' }));
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: true }]);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });
});

describe('FR-410 FR-411 a closed offer stays answerable in Diplomacy; an offer says what accepting does', () => {
  const offer = (kind: 'alliance' | 'peace'): Proposal => ({ id: 'proposal-1-1', fromId: N2, toId: N1, kind, turn: 1 });
  /** Turn 2 with Valdoria's offer from turn 1; a peace offer comes during a war, with Valdoria at `points` (5: dark brown). */
  const offered = (kind: 'alliance' | 'peace', points = 5): GameState => {
    const s: GameState = { ...start(), turn: 2, proposals: [offer(kind)] };
    return kind === 'peace' ? setPair(s, N1, N2, { points, war: { aggressors: [N2], since: 1 }, consulates: [], embassies: [] }) : s;
  };
  const offerDialog = () => screen.getByRole('dialog', { name: 'Accept Offer' });
  /** The page's Diplomacy screen and Accept Offer, as page.tsx mounts them. */
  const page = () =>
    render(
      <>
        <DiplomacyModal />
        <AcceptOfferModal />
      </>
    );
  const closeOfferThenOpenDiplomacy = () => {
    fireEvent.click(within(offerDialog()).getByRole('button', { name: 'Close offer' }));
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
    act(() => useGameStore.getState().openDiplomacy());
  };
  /** FR-1107: the offers to us stand on our side, beside this turn's orders; each names its proposer. */
  const offerGroup = (countryName: string) =>
    within(ours())
      .getAllByRole('group', { name: 'Offer' })
      .find((g) => text(within(g).getByTestId('offer-line')).startsWith(countryName))!;

  it.each([
    ['peace', 'Valdoria asks for peace'],
    ['alliance', 'Valdoria offers an alliance'],
  ] as const)('FR-410 after × on a %s offer, Valdoria\'s panel shows "%s" with Accept and Reject; Accept builds answerProposal', (kind, line) => {
    show(offered(kind));
    page();
    closeOfferThenOpenDiplomacy();
    expect(submitted).toEqual([]);

    const group = offerGroup('Valdoria');
    expect(text(within(group).getByTestId('offer-line'))).toBe(line);
    fireEvent.click(within(group).getByRole('button', { name: 'Accept' }));
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: true }]);
    expect(proposalAnswer(now(), 'proposal-1-1')).toBe(true);
    // Answered: the offer leaves our side, and Accept Offer does not come back
    expect(within(ours()).queryByRole('group', { name: 'Offer' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });

  it('FR-410 Reject in the panel builds answerProposal false', () => {
    show(offered('alliance'));
    page();
    closeOfferThenOpenDiplomacy();
    fireEvent.click(within(offerGroup('Valdoria')).getByRole('button', { name: 'Reject' }));
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: false }]);
  });

  it('FR-410 the country list marks the proposer ("Offer"), as the tab\'s description, and only the proposer; answering removes the mark', () => {
    show(offered('alliance'));
    page();
    closeOfferThenOpenDiplomacy();
    const mark = within(tab('Valdoria')).getByTestId('offer-mark');
    expect(text(mark)).toBe('Offer');
    expect(description(tab('Valdoria'))).toContain('Offer');
    expect(within(tab('Arvelia')).queryByTestId('offer-mark')).toBeNull();
    expect(within(ours()).getAllByRole('group', { name: 'Offer' })).toHaveLength(1);

    fireEvent.click(within(offerGroup('Valdoria')).getByRole('button', { name: 'Accept' }));
    expect(within(tab('Valdoria')).queryByTestId('offer-mark')).toBeNull();
  });

  it('FR-410 FR-166 an offer still unanswered at End Turn is refused as before; the × title still says so', () => {
    show(offered('alliance'));
    page();
    expect(within(offerDialog()).getByRole('button', { name: 'Close offer' }).getAttribute('title')).toBe('Close: an offer not answered by End Turn is refused');
    closeOfferThenOpenDiplomacy();
    act(() => useGameStore.getState().advanceTurn());
    expect(now().proposals).toEqual([]);
    expect(useGameStore.getState().eventLog.at(-1)!.events).toContainEqual({ type: 'overture-refused', nationId: N2, overture: 'alliance', targetId: N1 });
  });

  it.each([
    ['peace', 5, 'Accepting ends the war at End Turn. Relations stay dark brown; treaties are not restored.'],
    ['peace', 34, 'Accepting ends the war at End Turn. Relations stay yellow; treaties are not restored.'],
    ['alliance', 5, 'We become allies at End Turn.'],
  ] as const)('FR-411 a %s offer (relations %i) says under the Imp1 sentence: "%s", in Accept Offer and in the panel', (kind, points, effect) => {
    show(offered(kind, points));
    page();
    const sentence = within(offerDialog()).getByTestId('offer-text');
    const line = within(offerDialog()).getByTestId('offer-effect');
    expect(text(line)).toBe(effect);
    expect(sentence.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Part of the dialog's description, with the sentence
    expect(description(offerDialog())).toContain(effect);

    closeOfferThenOpenDiplomacy();
    expect(text(within(offerGroup('Valdoria')).getByTestId('offer-effect'))).toBe(effect);
  });
});

describe('FR-178 the End Turn key "n" on the page (review blocker B-R1)', () => {
  const turn = () => now().turn;
  const press = (target: Element, key = 'n') => fireEvent.keyDown(target, { key });

  it('FR-178 "n" or "N" typed on a subsidy tile or a Give tile does not end the turn', () => {
    show(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }), { isDiplomacyOpen: true });
    render(<Home />);
    for (const name of ['Subsidy 25%', 'Give $1,000 once']) {
      const control = tile(name);
      act(() => control.focus());
      press(control);
      press(control, 'N');
    }
    expect(turn()).toBe(1);
    expect(useGameStore.getState().eventLog).toEqual([]);
  });

  it('FR-178 "n" does nothing while a dialog is open, wherever the focus is; once it is closed "n" ends the turn again', () => {
    show(start(), { isDiplomacyOpen: true });
    render(<Home />);
    press(document.body);
    press(dialog());
    expect(turn()).toBe(1);

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close diplomacy' }));
    press(document.body);
    expect(turn()).toBe(2);
  });

  it('FR-175 FR-178 "n" does nothing while Accept Offer is open', () => {
    show({ ...start(), turn: 2, proposals: [{ id: 'proposal-1-1', fromId: N2, toId: N1, kind: 'alliance', turn: 1 }] });
    render(<Home />);
    expect(screen.getByRole('dialog', { name: 'Accept Offer' })).toBeTruthy();
    press(document.activeElement!);
    press(document.body);
    expect(turn()).toBe(2);
  });

  it('FR-178 with no dialog open the key is ignored in a select, a text field, a text area and editable text, and works anywhere else', () => {
    let ended = 0;
    renderHook(() => useKeyboardShortcuts({ onAdvanceTurn: () => (ended += 1) }));
    const field = document.createElement('div');
    field.innerHTML =
      '<select id="f-select"><option>none</option></select><input id="f-input"><textarea id="f-area"></textarea><div contenteditable="true"><span id="f-edit">x</span></div>';
    document.body.appendChild(field);
    try {
      for (const id of ['f-select', 'f-input', 'f-area', 'f-edit']) press(document.getElementById(id)!);
      expect(ended).toBe(0);
      press(document.body);
      expect(ended).toBe(1);
    } finally {
      field.remove();
    }
  });
});

// FR-427 (diplomacy-council-11): below 600 px the details pane shrank to 34 px; jsdom has no layout, so the rule is read
// from the style sheet (the e2e at 390x844 measures it)
describe('FR-427 Diplomacy on a narrow window', () => {
  const narrow = () => {
    const css = readFileSync(join(ROOT, 'src/app/components/diplomacy/DiplomacyScreen.module.css'), 'utf8');
    return /@media \(max-width: 599\.98px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
  };

  // FR-1074: the list stands beside the map; below 600 px it goes above the map, and the map, the band and this turn stack
  it('FR-427 FR-1074 below 600 px the country list stacks above the map and the band, one column', () => {
    expect(narrow()).toMatch(/\.mapRow \{[^}]*flex-direction: column;/);
    expect(narrow()).toMatch(/\.mapRow > \[role="tablist"\]\[role="tablist"\] \{[^}]*order: -1;/);
    expect(narrow()).toMatch(/\.band \{[^}]*flex-direction: column;/);
  });

  it('FR-427 at 390 px the band gets at least 340 px: the dialog 8 px from each edge, 6 px of padding', () => {
    expect(narrow()).toMatch(/\.dialog \{[^}]*width: calc\(var\(--win-w\) - 16px\);/);
    expect(narrow()).toMatch(/\.body \{[^}]*padding: 6px 6px 8px;/);
  });

  it('FR-427 the list comes first in the page order, so it stacks above the details', () => {
    openDiplomacy(start());
    expect(countries().compareDocumentPosition(ours()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// M12 T7 (cards Q82, Q83): Diplomacy says what each choice does and what the other country is. FR-407 the war no army can
// reach; FR-395 what a subsidy costs; FR-416 a line per overture, its numbers from the rules; FR-417 the relation points
// a Council vote reads; FR-418 the other country's provinces, army and industry; FR-422 a grant asks once first.
describe('FR-407 FR-395 FR-416 FR-417 FR-418 FR-422 Diplomacy says what each choice does', () => {
  const regiments = (n: number) => `${n} regiment${n === 1 ? '' : 's'}`;

  it('FR-407 FR-556 FR-1107 explains the missing commissioned warship for a war across the sea', () => {
    openDiplomacy(start());
    const line = 'No army can reach Sundmark over land. Commission a warship at the Shipyard.';
    expect(refusal('Declare war', 'Sundmark')).toBe(line);
    expect(apply('Declare war', 'Sundmark')).toBe('Declare war: click a country.');
    expect(within(ours()).queryByRole('group', { name: 'Confirm war on Sundmark' })).toBeNull();
    expect(submitted).toEqual([]);

    for (const name of ['Lorran', 'Pellis']) expect(refusal('Declare war', name)).toBe(`No army can reach ${name} over land. Commission a warship at the Shipyard.`);
    for (const name of ['Arvelia', 'Valdoria']) expect(refusal('Declare war', name)).toBe('');
  });

  it('FR-395 a subsidy ordered this turn says what it costs, not "free"; removing it says "no fee"', () => {
    let s = setPair(start(), N1, SUNDMARK, { consulates: [N1] });
    s = setPair(s, N1, ARVELIA, { consulates: [N1], subsidies: { [N1]: 10 } });
    s = tryApplyOrder(s, { kind: 'setTradePolicy', nationId: N1, targetId: SUNDMARK, subsidyPercent: 25, boycott: false }).state;
    s = tryApplyOrder(s, { kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 0, boycott: false }).state;
    openDiplomacy(s);

    expect(ordered('Sundmark')).toEqual([
      'Trade policy: subsidy 25% Subsidy 25%: no fee; Sundmark pays us 25% less for our goods and charges us 25% more for its own. Withdraw',
    ]);
    expect(ordered('Arvelia')).toEqual(['Trade policy: no subsidy no fee Withdraw']);
  });

  // Re-recorded by FR-1107: the help lines under the per-country controls went with them; the words are the view's
  // (diplomacyView.ts), read here directly. The band no longer shows them (reported with FR-1107)
  it('FR-395 FR-416 the trade policy says what a step does, and what a boycott does', () => {
    const s = setPair(start(), N1, SUNDMARK, { consulates: [N1] });
    expect(subsidyHelp(s, SUNDMARK, 0)).toBe('No subsidy: we trade at the Board price.');
    expect(boycottHelp(s, SUNDMARK)).toBe('Boycott (free): no trade between us and Sundmark while it stands.');
    expect(subsidyHelp(s, SUNDMARK, 25)).toBe(`${subsidyCost('Sundmark', 25)} In return it ranks us higher as a trading partner.`);
    // A Great Power: our subsidy sets only what it pays for our goods; its own subsidy sets what we pay it (FR-189 (3))
    expect(subsidyHelp(s, N2, 10)).toBe('Subsidy 10%: no fee; Valdoria pays us 10% less for our goods.');
  });

  it('FR-416 FR-1071 each overture says what it does and what it costs', () => {
    const rows = diplomacyRows(start(), N1);
    const help = (id: string) => rows.find((r) => r.id === id)!.overtures.map((o) => o.help);
    expect(help(ARVELIA)).toEqual([
      '$500: opens at End Turn; then Arvelia trades with us and we may set a subsidy and build an embassy.',
      '$5,000: needs our consulate; then we may give grants and offer a pact.',
      'Free: needs our embassy; Arvelia accepts at End Turn and relations rise by 10 points.',
      'Free: the war starts next turn; relations with Arvelia fall by 40 points.',
      'Free: Arvelia always accepts; the war ends at End Turn.',
      // FR-740
      'Free: needs our embassy; at End Turn Arvelia accepts only at dark green relations (level 9 of 9), else it remains independent; accepting, it becomes our colony, keeping its land, and trades with us alone.',
    ]);
    expect(help(N2)).toEqual([
      '$500: opens at End Turn; then we may set a subsidy and build an embassy.',
      '$5,000: needs our consulate; then we may give grants.',
      'Free: Valdoria accepts at level 7 (grey) or higher.',
      'Free: the war starts next turn; relations with Valdoria fall by 40 points.',
      'Free: Valdoria accepts when it is losing, or after 6 turns of war if no province changed hands in the last 3.',
    ]);
  });

  it('FR-416 the grant says what the chosen amount adds, once or each turn', () => {
    expect(grantHelp(1000, false)).toBe('$1,000 once: +2 relation points; needs our embassy.');
    expect(grantHelp(10000, true)).toBe('$10,000 each turn: +8 relation points each turn; needs our embassy.');
  });

  it("FR-416 FR-417 the numbers are the rules': a changed constant in diplomacyRules.ts or council.ts changes the text", () => {
    const scripted = SCRIPTED_DIPLOMACY as { allianceLevel: number; peaceAfterTurns: number };
    const cost = OVERTURE_COST as Record<string, number>;
    const war = WAR_RELATION as { pair: number };
    const council = COUNCIL as { minRelationPoints: number };
    const was = { alliance: scripted.allianceLevel, peace: scripted.peaceAfterTurns, consulate: cost.consulate, war: war.pair, vote: council.minRelationPoints };
    try {
      scripted.allianceLevel = 5;
      scripted.peaceAfterTurns = 8;
      cost.consulate = 750;
      war.pair = -30;
      council.minRelationPoints = 60;
      const rows = diplomacyRows(start(), N1);
      const row = (id: string) => rows.find((r) => r.id === id)!;
      expect(row(N2).overtures.map((o) => o.help)).toEqual([
        '$750: opens at End Turn; then we may set a subsidy and build an embassy.',
        '$5,000: needs our consulate; then we may give grants.',
        'Free: Valdoria accepts at level 6 (brown) or higher.',
        'Free: the war starts next turn; relations with Valdoria fall by 30 points.',
        'Free: Valdoria accepts when it is losing, or after 8 turns of war if no province changed hands in the last 3.',
      ]);
      expect(row(ARVELIA).vote).toBe('Arvelia: 30 with us, 30 with Valdoria; a vote needs 60 and more than the rival');
    } finally {
      scripted.allianceLevel = was.alliance;
      scripted.peaceAfterTurns = was.peace;
      cost.consulate = was.consulate;
      war.pair = was.war;
      council.minRelationPoints = was.vote;
    }
  });

  it("FR-925 a Great Power's answers quote the game level's row: Easy level 6 and 4 turns, Normal 7 and 6, Hard 8 and 8", () => {
    const answers = (difficulty: GameState['difficulty']) => {
      const valdoria = diplomacyRows({ ...start(), difficulty }, N1).find((r) => r.id === N2)!;
      return valdoria.overtures.map((o) => o.help ?? '').filter((help) => / accepts /.test(help));
    };
    expect(answers('easy')).toEqual([
      'Free: Valdoria accepts at level 6 (brown) or higher.',
      'Free: Valdoria accepts when it is losing, or after 4 turns of war if no province changed hands in the last 3.',
    ]);
    expect(answers('normal')).toEqual([
      'Free: Valdoria accepts at level 7 (grey) or higher.',
      'Free: Valdoria accepts when it is losing, or after 6 turns of war if no province changed hands in the last 3.',
    ]);
    // Demo plays the Normal computer (FR-919)
    expect(answers('demo')).toEqual(answers('normal'));
    expect(answers('hard')).toEqual([
      'Free: Valdoria accepts at level 8 (light green) or higher.',
      'Free: Valdoria accepts when it is losing, or after 8 turns of war if no province changed hands in the last 3.',
    ]);
  });

  it('FR-417 each minor shows its relation points with us and with the rival, and what a Council vote needs', () => {
    let s = setPair(start(), N2, ARVELIA, { points: 46 });
    openDiplomacy(s);
    expect(text(within(country('Arvelia')).getByTestId('council-vote'))).toBe('Arvelia: 30 with us, 46 with Valdoria; a vote needs 50 and more than the rival');
    expect(within(country('Valdoria')).queryByTestId('council-vote')).toBeNull();
    // The two islands have no provinces, so no Council
    s = newGame({ seed: 1 });
    expect(diplomacyRows(s, N1).map((r) => r.vote)).toEqual(diplomacyRows(s, N1).map(() => undefined));
  });

  it('FR-501 FR-506 Diplomacy explains a free minor’s vote when the last meeting is next', () => {
    openDiplomacy({ ...start(), turn: 31 });
    const vote = text(within(country('Arvelia')).getByTestId('council-vote'));
    expect(vote).toContain('more relation points');
    expect(vote).toContain('equal points');
    expect(vote).not.toContain('needs 50');
  });

  it.each([
    { turn: 1, turnLimit: 9 },
    { turn: 31, turnLimit: 35 },
    { turn: 40, turnLimit: 40, gameOver: { turn: 40, year: 1824, scores: [] } },
  ])('FR-417 FR-506 Diplomacy keeps both relation scores without forecasting a vote when no meeting remains: %o', end => {
    const state = setPair({ ...start(), ...end }, N2, ARVELIA, { points: 46 });
    expect(diplomacyRows(state, N1).find(r => r.id === ARVELIA)?.vote).toBe('Arvelia: 30 with us, 46 with Valdoria. No further Council meeting is scheduled.');
  });

  it('FR-418 a Great Power shows its provinces, its regiments without the militia, its strength against ours and its industry capacity', () => {
    const s = start();
    openDiplomacy(s);
    // FR-1070: the Information band adds the FR-908 Military word after the provinces
    const facts = (name: string) =>
      within(within(country(name)).getByRole('group', { name: 'Strength' }))
        .getAllByTestId('fact')
        .map(text)
        .filter((f) => !f.startsWith('Military'));
    const army = regimentsOf(s, N2).filter((r) => !isMilitia(r.type)).length;
    expect(army).toBeGreaterThan(0);
    expect(militaryStrength(s, N2)).toBe(militaryStrength(s, N1));
    expect(facts('Valdoria')).toEqual([
      `Provinces ${provincesOf(s, N2).length}`,
      `Army ${regiments(army)}, about equal to ours`,
      `Industry Good , capacity ${scoreOf(s, N2).capacity}`,
    ]);

    // A minor: its provinces and its militia
    const militia = regimentsOf(s, ARVELIA).filter((r) => isMilitia(r.type)).length;
    expect(militia).toBeGreaterThan(0);
    expect(facts('Arvelia')).toEqual([`Provinces ${provincesOf(s, ARVELIA).length}`, `Militia ${regiments(militia)}`]);
  });

  it('FR-418 a stronger or weaker Great Power says so', () => {
    const stronger = addRegiments(start(), N2, SW2, ['regulars', 'regulars', 'regulars', 'regulars']);
    expect(militaryStrength(stronger, N2)).toBeGreaterThan(1.1 * militaryStrength(stronger, N1));
    const { unmount } = openDiplomacy(stronger);
    const army = () => within(within(country('Valdoria')).getByRole('group', { name: 'Strength' })).getAllByTestId('fact').find((f) => text(f).startsWith('Army'))!;
    expect(text(army())).toMatch(/, stronger than ours$/);
    unmount();

    openDiplomacy({ ...start(), armies: start().armies.filter((a) => a.ownerId !== N2) });
    expect(text(army())).toBe('Army 0 regiments, weaker than ours');
  });

  it('FR-418 "about equal" is within 10% of our strength', () => {
    expect([compareStrength(36, 36), compareStrength(39.6, 36), compareStrength(39.7, 36), compareStrength(32.4, 36), compareStrength(32.3, 36)]).toEqual([
      'about equal',
      'about equal',
      'stronger',
      'about equal',
      'weaker',
    ]);
    expect([compareStrength(0, 0), compareStrength(5, 0)]).toEqual(['about equal', 'stronger']);
  });

  it('FR-422 FR-1107 Give applied asks once first, naming the treasury after it: "Keep the money" sends nothing, "Give $10,000" sends the order', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    s = setTreasury(s, N1, 50000);
    openDiplomacy(s);
    const ask = () => within(ours()).queryByRole('group', { name: 'Confirm grant to Arvelia' });

    apply('Give $10,000 once', 'Arvelia');
    expect(ask()).toBeTruthy();
    expect(document.activeElement).toBe(ask());
    expect(text(within(ask()!).getByTestId('grant-question'))).toBe('Give $10,000 to Arvelia? The treasury will hold $40,000 after it.');
    expect(within(ask()!).queryByTestId('grant-upkeep')).toBeNull();
    expect(within(ask()!).getAllByRole('button').map((b) => b.textContent)).toEqual(['Give $10,000', 'Keep the money']);
    expect(submitted).toEqual([]);

    fireEvent.click(within(ask()!).getByRole('button', { name: 'Keep the money' }));
    expect(ask()).toBeNull();
    expect(submitted).toEqual([]);
    expect(hint()).toBe('Give $10,000 once for Arvelia: not ordered.');

    // Escape keeps the money too, and the dialog stays
    fireEvent.click(mapCountry('Arvelia'));
    fireEvent.keyDown(ask()!, { key: 'Escape' });
    expect(ask()).toBeNull();
    expect(dialog()).toBeTruthy();

    fireEvent.click(mapCountry('Arvelia'));
    fireEvent.click(within(ask()!).getByRole('button', { name: 'Give $10,000' }));
    expect(submitted).toEqual([{ kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 10000, locked: false }]);
    expect(treasury(now(), N1)).toBe(40000);
    expect(ask()).toBeNull();
  });

  it("FR-422 FR-393 a grant that leaves the cash short of the army upkeep names the regiments at risk in FR-393's words", () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const due = upkeepForecast(s, N1).due;
    expect(due).toBeGreaterThan(40);
    s = setTreasury(s, N1, 3000 + due - 40);
    openDiplomacy(s);
    apply('Give $3,000 each turn', 'Arvelia');
    const ask = within(ours()).getByRole('group', { name: 'Confirm grant to Arvelia' });

    expect(text(within(ask).getByTestId('grant-question'))).toBe(`Give $3,000 to Arvelia each turn? The treasury will hold ${money(due - 40)} after it.`);
    const warning = upkeepWarningText(upkeepForecast(s, N1, 3000))!;
    expect(warning).toMatch(/: \$40 short\. Unless this turn's sales bring in \$40, 1 regiment is disbanded \(.+\)\.$/);
    expect(text(within(ask).getByTestId('grant-upkeep'))).toBe(warning);
    expect(within(ask).getByRole('button', { name: 'Give $3,000' })).toBeTruthy();
  });

  // The ask reads the game as End Turn will, without applying the order (FR-022: no component calls tryApplyOrder): each
  // case is checked against the game with the grant really applied
  it('FR-422 FR-393 a grant that replaces this turn\'s grant counts its refund; a locked one that replaces the standing locked grant is not counted twice', () => {
    const base = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const due = upkeepForecast(base, N1).due;
    const applied = (s: GameState, amount: 1000 | 3000 | 5000 | 10000, locked: boolean) =>
      tryApplyOrder(s, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount, locked }).state;
    const truth = (s: GameState, amount: 1000 | 3000 | 5000 | 10000, locked: boolean) => {
      const after = applied(s, amount, locked);
      return { treasury: treasury(after, N1), upkeep: upkeepWarningText(upkeepForecast(after, N1)) };
    };
    const asked = (s: GameState, amount: 1000 | 3000 | 5000 | 10000, locked: boolean) => grantAsk(s, N1, ARVELIA, amount, locked)!;

    // $5,000 ordered this turn, then $10,000 instead: the $5,000 comes back first
    const replacing = applied(setTreasury(base, N1, 10000 + due - 40), 5000, false);
    expect(asked(replacing, 10000, false).question).toBe(`Give $10,000 to Arvelia? The treasury will hold ${money(due - 40)} after it.`);
    expect(truth(replacing, 10000, false).treasury).toBe(due - 40);
    expect(asked(replacing, 10000, false).upkeep).toBe(truth(replacing, 10000, false).upkeep);
    expect(asked(replacing, 10000, false).upkeep).toMatch(/: \$40 short\./);

    // A standing $3,000 each turn, renewed at $3,000 each turn: End Turn pays the new one only, so the cash is not short
    // (counted twice, the cash would be $40 short)
    const standing = setTreasury(setPair(base, N1, ARVELIA, { lockedGrants: { [N1]: 3000 } }), N1, 6000 + due - 40);
    expect(upkeepForecast(standing, N1, 3000).shortBy).toBe(40);
    expect(asked(standing, 3000, true).upkeep).toBeNull();
    expect(truth(standing, 3000, true)).toEqual({ treasury: 3000 + due - 40, upkeep: null });

    // A one-off grant leaves the standing one paid at End Turn as well
    const both = setTreasury(setPair(base, N1, ARVELIA, { lockedGrants: { [N1]: 3000 } }), N1, 6000 + due - 40);
    expect(asked(both, 3000, false).upkeep).toBe(truth(both, 3000, false).upkeep);
    expect(asked(both, 3000, false).upkeep).toMatch(/: \$40 short\./);
  });

  // M12 review (L1-ENG-1, L3-01): a grant that costs less than what it replaces gives money back; the ask must not warn
  // of a disband that End Turn will not do, nor miss one it will do
  it('FR-422 FR-393 a smaller grant that replaces a larger one: the ask reads the cash End Turn will find', () => {
    const base = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const due = upkeepForecast(base, N1).due;
    const applied = (s: GameState, amount: 1000 | 3000 | 5000 | 10000, locked: boolean, target = ARVELIA) =>
      tryApplyOrder(s, { kind: 'giveGrant', nationId: N1, targetId: target, amount, locked }).state;
    const truth = (s: GameState, amount: 1000 | 3000 | 5000 | 10000, locked: boolean, target = ARVELIA) =>
      upkeepWarningText(upkeepForecast(applied(s, amount, locked, target), N1));
    const asked = (s: GameState, amount: 1000 | 3000 | 5000 | 10000, locked: boolean, target = ARVELIA) =>
      grantAsk(s, N1, target, amount, locked)!.upkeep;

    // $10,000 ordered this turn (the treasury is empty, the HUD warns), then $1,000 instead: $9,000 comes back
    const ordered = applied(setTreasury(base, N1, 10000), 10000, false);
    expect(upkeepWarningText(upkeepForecast(ordered, N1))).toMatch(/short/);
    expect(truth(ordered, 1000, false)).toBeNull();
    expect(asked(ordered, 1000, false)).toBe(truth(ordered, 1000, false));
    // ... or $5,000 instead, with only $40 short of the upkeep before the ask: $5,000 comes back
    const tight = applied(setTreasury(base, N1, 10000 + due - 40), 10000, false);
    expect(truth(tight, 5000, false)).toBeNull();
    expect(asked(tight, 5000, false)).toBe(truth(tight, 5000, false));

    // A standing $3,000 each turn, treasury $3,000 + half the upkeep: $1,000 each turn replaces it, so End Turn pays the
    // $1,000 now and not the $3,000 (the audit's case: the ask read "$50 short" and named a regiment)
    const standing = setTreasury(setPair(base, N1, ARVELIA, { lockedGrants: { [N1]: 3000 } }), N1, 3000 + due / 2);
    expect(truth(standing, 1000, true)).toBeNull();
    expect(asked(standing, 1000, true)).toBe(truth(standing, 1000, true));

    // Two standing grants, $1,000 to Arvelia (paid first, pair order) and $3,000 to Sundmark; $1,000 each turn to Sundmark
    // replaces its $3,000: the cash left cannot hold Arvelia's $1,000, so End Turn is $40 short (counting the $3,000 as
    // given back, the forecast would pay Arvelia and find no shortage)
    const two = setTreasury(
      setPair(setPair(base, N1, ARVELIA, { lockedGrants: { [N1]: 1000 } }), N1, SUNDMARK, { consulates: [N1], embassies: [N1], lockedGrants: { [N1]: 3000 } }),
      N1,
      1000 + due - 40
    );
    expect(truth(two, 1000, true, SUNDMARK)).toMatch(/: \$40 short\./);
    expect(asked(two, 1000, true, SUNDMARK)).toBe(truth(two, 1000, true, SUNDMARK));
  });
});
