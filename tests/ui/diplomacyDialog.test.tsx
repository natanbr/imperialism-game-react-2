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
import { apply, canWithdraw, countryList, countryTab, dialog, hint, mapCountry, ordered, orderedLines, page, pick, refusal, showCountry, showScreen, tile, withdraw } from './diplomacyPick';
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
// FR-1761: the countries are tabs of a list opened from the page's head; the chosen one's page is the list's tab panel
const countries = countryList;
const tab = countryTab;
/** `name`'s page (FR-1761): its facts, treaties and Council vote on Information. */
const country = (name: string) => {
  showScreen('Information');
  return showCountry(name);
};
const treaties = (countryName: string) => within(tab(countryName)).getAllByTestId('treaty').map(text);
const IDS: Record<string, string> = { Valdoria: N2, Arvelia: ARVELIA, Sundmark: SUNDMARK, Lorran: LORRAN, Pellis: 'minor-4' };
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
/** FR-1764: a grant that leaves the army upkeep paid is given on the click, without a question. */
const give = (countryName: string, label = 'Give $1,000 once') => expect(apply(label, countryName)).toBe(`${label}: ordered for ${countryName}.`);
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

  it('FR-177 FR-179 the relation as text ("Cool, level 4 of 9") and as a decorative swatch in --color-relation-<level>', () => {
    let s = start();
    s = setPair(s, N1, 'minor-2', { points: 89 });
    s = setPair(s, N1, LORRAN, { points: 0 });
    openDiplomacy(s);

    expect(text(within(tab('Arvelia')).getByTestId('relation'))).toBe('Cool, level 4 of 9');
    expect(text(within(tab('Valdoria')).getByTestId('relation'))).toBe('Neutral, level 5 of 9');
    expect(text(within(tab('Sundmark')).getByTestId('relation'))).toBe('Devoted, level 9 of 9');
    expect(text(within(tab('Lorran')).getByTestId('relation'))).toBe('Hateful, level 1 of 9');

    // FR-1102: the swatch stands beside the flag on Relationships (and Diplomatic), not on Information
    expect(within(tab('Arvelia')).queryByTestId('relation-swatch')).toBeNull();
    showScreen('Grants');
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

    apply('Consulate', 'Arvelia');
    expect(within(page()).getByTestId('step-Consulate').dataset.state).toBe('ordered');
    expect(treasury(now(), N1)).toBe(before - 500);
    expect(orderedLines()).toEqual(['Arvelia: Consulate $500 Withdraw']);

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
    expect(canWithdraw('Withdraw grant $3,000, each turn', 'Arvelia')).toBe(true);
    expect(canWithdraw('Withdraw trade policy: subsidy 10%, boycott', 'Arvelia')).toBe(true);
    expect(canWithdraw('Withdraw declaration of war', 'Valdoria')).toBe(true);
  });

  it('FR-177 the rows come from components/diplomacy/diplomacyView.ts, which imports no React, store or DOM', () => {
    const rows = diplomacyRows(start(), N1);
    expect(rows.map((r) => [r.name, r.kind, r.relationText])).toEqual([
      ['Valdoria', 'Great Power', 'Neutral, level 5 of 9'],
      ['Arvelia', 'Minor nation', 'Cool, level 4 of 9'],
      ['Sundmark', 'Minor nation', 'Cool, level 4 of 9'],
      ['Lorran', 'Minor nation', 'Cool, level 4 of 9'],
      ['Pellis', 'Minor nation', 'Cool, level 4 of 9'],
    ]);
    const source = readFileSync(join(ROOT, 'src/app/components/diplomacy/diplomacyView.ts'), 'utf8');
    expect(source).not.toMatch(/from ["'](react|react-dom|zustand)["']|store\/|document\.|window\./);
  });
});

describe('FR-178 the Diplomacy screen: the overtures', () => {
  /** The steps of friendship on `name`'s Treaties page, then its war card. */
  const steps = (name: string) => {
    showScreen('Treaties');
    showCountry(name);
    return within(page()).getAllByTestId(/^step-(?!needs)/);
  };
  const names = (name: string) => steps(name).map((s) => s.dataset.testid!.replace('step-', ''));

  // Re-recorded by FR-1763: each country's page holds only its own kind's steps
  it('FR-178 FR-740 FR-1763 the steps: Consulate ($500), Embassy ($5,000), then a minor\'s Pact and Join the Empire or a Great Power\'s Alliance; war or peace last, never both', () => {
    openDiplomacy(setPair(start(), N1, 'minor-4', { war: { aggressors: [N1], since: 1 } }));
    expect(names('Arvelia')).toEqual(['Consulate', 'Embassy', 'Pact', 'Join the Empire', 'Declare war']);
    expect(text(steps('Arvelia')[0])).toMatch(/^Consulate \$500 /);
    expect(text(steps('Arvelia')[1])).toMatch(/^Embassy \$5,000 /);
    expect(names('Valdoria')).toEqual(['Consulate', 'Embassy', 'Alliance', 'Declare war']);
    expect(names('Pellis')).toEqual(['Consulate', 'Embassy', 'Pact', 'Join the Empire', 'Propose peace']);
  });

  it('FR-178 FR-1763 each step offered submits its proposeOverture order through submitOrder; the step then says so and can be taken back there', () => {
    let s = start();
    s = setPair(s, N1, ARVELIA, { consulates: [N1] });
    s = setPair(s, N1, 'minor-2', { consulates: [N1], embassies: [N1] });
    s = setPair(s, N1, 'minor-4', { war: { aggressors: [N1], since: 1 } });
    openDiplomacy(s);

    apply('Consulate', 'Lorran');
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

    showCountry('Sundmark');
    fireEvent.click(within(page()).getByTestId('take-back-Pact'));
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'pact', targetId: SUNDMARK });
    expect(tile('Pact')).toBeTruthy();
  });

  it('FR-178 FR-162 FR-1763 a step validateOrder would refuse has no button and says what it needs', () => {
    let s = start();
    s = setPair(s, N1, LORRAN, { war: { aggressors: [N1], since: 1 } });
    s = setPair(s, N1, SUNDMARK, { consulates: [N1], embassies: [N1] });
    openDiplomacy(s);

    expect(refusal('Consulate', 'Arvelia')).toBe('');
    expect(refusal('Embassy', 'Arvelia')).toBe('we need a consulate there first');
    expect(within(page()).queryByTestId('action-Embassy')).toBeNull();
    expect(refusal('Pact', 'Arvelia')).toBe('we need an embassy there first');
    expect(refusal('Declare war', 'Arvelia')).toBe('');
    expect(refusal('Propose peace', 'Arvelia')).toBe('not offered');
    expect(refusal('Consulate', 'Valdoria')).toBe('signed');
    expect(refusal('Embassy', 'Valdoria')).toBe('signed');
    expect(refusal('Consulate', 'Lorran')).toBe('we are at war with them');
    // FR-241: at war there is no "Declare war", the card offers peace
    expect(refusal('Declare war', 'Lorran')).toBe('not offered');
    expect(refusal('Propose peace', 'Lorran')).toBe('');
    // FR-1143: a country a picked grant cannot go to says why as its tooltip; a click on it does nothing
    expect(refusal('Give $1,000 once', 'Arvelia')).toBe('we need an embassy there first');
    expect(apply('Give $1,000 once', 'Arvelia')).toBe('Give $1,000 once: click the countries.');
    expect(submitted).toEqual([]);
  });

  it('FR-178 FR-162 a cost above the treasury: "not enough money"; an overture ordered this turn is not offered again', () => {
    openDiplomacy(setTreasury(start(), N1, 1100));
    apply('Consulate', 'Arvelia');
    expect(refusal('Consulate', 'Arvelia')).toBe('ordered');
    apply('Consulate', 'Sundmark');
    expect(refusal('Consulate', 'Lorran')).toBe('not enough money');
    expect(submitted).toHaveLength(2);
  });

  it('FR-178 FR-170 FR-1072 FR-1107 the grant actions: $1,000 to $10,000, once or each turn, and Stop grant; applied, Give builds giveGrant', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    showScreen('Grants');
    expect(within(within(page()).getByRole('group', { name: 'Grant' })).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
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
    // FR-1683: no country is left to stop paying
    expect(refusal('Stop grant', 'Arvelia')).toBe('we pay no standing grant');
  });

  it('FR-178 FR-161 a standing locked grant and a grant ordered this turn: "Stop grant" is refused until that grant is withdrawn, so it never takes it back (review A-R1, B-R2, F1)', () => {
    const locked = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], lockedGrants: { [N1]: 3000 } });
    const s = tryApplyOrder(locked, { kind: 'giveGrant', nationId: N1, targetId: ARVELIA, amount: 1000, locked: false }).state;
    openDiplomacy(s);

    expect(refusal('Stop grant', 'Arvelia')).toBe("withdraw this turn's grant first");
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
    showScreen('Trade');
    showCountry('Arvelia');
    for (const name of [...steps, 'Boycott']) expect(tile(name)).toBeTruthy();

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
    apply('Subsidy 50%', 'Arvelia');
    expect(tile('Subsidy 50%').getAttribute('aria-pressed')).toBe('true');
    expect(text(tile('Boycott'))).toBe('Lift');
    expect(submitted).toEqual([]);
    apply('Boycott', 'Arvelia');
    expect(submitted).toEqual([{ kind: 'setTradePolicy', nationId: N1, targetId: ARVELIA, subsidyPercent: 50, boycott: false }]);
  });

  it('FR-178 FR-167 FR-1763 "Declare war" on its own card asks first; "Keep the peace" sends nothing, "Declare war" sends the order', () => {
    openDiplomacy(start());
    const question = () => within(page()).queryByRole('group', { name: 'Confirm war on Arvelia' });

    apply('Declare war', 'Arvelia');
    let ask = question()!;
    expect(text(within(ask).getByTestId('war-question'))).toBe('Declare war on Arvelia? The war starts next turn.');
    expect(document.activeElement).toBe(ask);
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep the peace' }));
    expect(submitted).toEqual([]);
    expect(question()).toBeNull();
    expect(document.activeElement).toBe(tile('Declare war'));

    fireEvent.click(tile('Declare war'));
    ask = question()!;
    fireEvent.click(within(ask).getByRole('button', { name: 'Declare war' }));
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA }]);
    expect(question()).toBeNull();
    expect(within(page()).getByTestId('step-Declare war').dataset.state).toBe('ordered');
    expect(ordered('Arvelia')).toEqual(['Declaration of war free Withdraw']);
  });

  it('FR-178 FR-168 war on a pact partner or an ally: the question adds that the treaty breaks and relations with every other country get worse (review B-R5)', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], pact: true });
    s = setPair(s, N1, N2, { alliance: true });
    openDiplomacy(s);

    const ask = (name: string) => {
      apply('Declare war', name);
      return within(page()).getByRole('group', { name: `Confirm war on ${name}` });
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
  // Re-recorded by FR-1761: one page beside the map, of the country clicked, with all we can do there
  it('FR-237 FR-1761 our page shows when the screen opens; a country of the list or the map shows its page, one set of controls', () => {
    openDiplomacy(start());
    expect(page().dataset.testid).toBe('page-nation-1');
    expect(selected()).toEqual([tab('Testland')]);
    expect(countries().getAttribute('aria-orientation')).toBe('vertical');
    showScreen('Treaties');
    expect(within(page()).queryByTestId('action-Consulate')).toBeNull();

    fireEvent.click(tab('Lorran'));
    // the list closes on the choice, and the page is its
    expect(within(dialog()).queryByRole('tablist', { name: 'Countries' })).toBeNull();
    expect(page().dataset.testid).toBe('page-minor-3');
    expect(within(dialog()).getAllByTestId('action-Consulate')).toHaveLength(1);
    fireEvent.click(mapCountry('Arvelia'));
    expect(page().dataset.testid).toBe('page-minor-1');
    // Only the selected tab is in the Tab order (the arrow keys move inside the list)
    expect(within(countries()).getAllByRole('tab').map((t) => t.tabIndex)).toEqual([-1, -1, 0, -1, -1, -1]);
    // and the flag in the page's head leads back to ours
    fireEvent.click(within(dialog()).getByTestId('our-country'));
    expect(page().dataset.testid).toBe('page-nation-1');
  });

  it('FR-1761 the list\'s button says it is open; Escape closes the list alone', () => {
    openDiplomacy(start());
    countries();
    const button = within(dialog()).getByTestId('country-list-button');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
    expect(useGameStore.getState().isDiplomacyOpen).toBe(true);
  });

  it('FR-237 Arrow Down and Up, Home and End in the list move the focus and the selection', () => {
    openDiplomacy(start());
    const us = tab('Testland');
    act(() => us.focus());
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

  it('FR-237 FR-1764 closed and opened again, the screen is back on our side with no grant picked', () => {
    show(setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] }));
    render(
      <>
        <PaneRows />
        <DiplomacyModal />
      </>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Diplomacy' }));
    showScreen('Grants');
    pick('Give $1,000 once');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close diplomacy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diplomacy' }));
    expect(tile('Give $1,000 once').getAttribute('aria-pressed')).toBe('false');
    expect(within(dialog()).queryByTestId('armed-cursor')).toBeNull();

    showScreen('Treaties');
    fireEvent.click(tab('Valdoria'));
    expect(page().dataset.testid).toBe('page-nation-2');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close diplomacy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diplomacy' }));
    expect(page().dataset.testid).toBe('page-nation-1');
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

  it('FR-237 FR-1764 with a grant picked, every country on the map is marked ok or refused, the refusal its description; a click on a refused one does nothing and keeps the grant (FR-1143)', () => {
    let s = setPair(start(), N1, LORRAN, { war: { aggressors: [N1], since: 1 }, points: 0 });
    s = setPair(s, N1, 'minor-4', { consulates: [N1], embassies: [N1] });
    openDiplomacy(s);
    expect(Object.fromEntries(Object.keys(IDS).map((name) => [name, refusal('Give $1,000 once', name)]))).toEqual({
      Valdoria: '',
      Arvelia: 'we need an embassy there first',
      Sundmark: 'we need an embassy there first',
      Lorran: 'we are at war with them',
      Pellis: '',
    });
    expect(mapCountry('Lorran').dataset.armed).toBe('refused');
    expect(apply('Give $1,000 once', 'Lorran')).toBe('Give $1,000 once: click the countries.');
    expect(tile('Give $1,000 once').getAttribute('aria-pressed')).toBe('true');
    expect(submitted).toEqual([]);
  });
});

describe('FR-238 FR-240 FR-241 the war question, the start treaties and the wording (QA fix round)', () => {
  const MINORS_LINE = 'A war on a minor nation also lowers our relations with every other minor nation, by half a level each.';

  it('FR-238 war on a minor nation: the question adds that relations with every other minor nation get worse; not on a Great Power', () => {
    openDiplomacy(start());
    apply('Declare war', 'Arvelia');
    const ask = within(page()).getByRole('group', { name: 'Confirm war on Arvelia' });
    expect(text(within(ask).getByTestId('war-minors'))).toBe(MINORS_LINE);
    expect(description(ask)).toBe(`Declare war on Arvelia? The war starts next turn. ${MINORS_LINE}`);
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep the peace' }));

    apply('Declare war', 'Valdoria');
    const onGreatPower = within(page()).getByRole('group', { name: 'Confirm war on Valdoria' });
    expect(within(onGreatPower).queryByTestId('war-minors')).toBeNull();
    expect(description(onGreatPower)).toBe('Declare war on Valdoria? The war starts next turn.');
  });

  it('FR-236 FR-178 Escape in the war question keeps the peace: the question closes, the dialog stays; Escape again closes the dialog', () => {
    openDiplomacy(start());
    apply('Declare war', 'Arvelia');
    const ask = within(page()).getByRole('group', { name: 'Confirm war on Arvelia' });
    expect(document.activeElement).toBe(ask);

    fireEvent.keyDown(ask, { key: 'Escape' });
    expect(within(page()).queryByRole('group', { name: 'Confirm war on Arvelia' })).toBeNull();
    expect(useGameStore.getState().isDiplomacyOpen).toBe(true);
    expect(submitted).toEqual([]);

    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(useGameStore.getState().isDiplomacyOpen).toBe(false);
  });

  it('FR-240 the Great Powers\' start consulate and embassy read "since the start", with a tooltip; a minor\'s consulate does not', () => {
    openDiplomacy(setPair(start(), N1, ARVELIA, { consulates: [N1] }));
    expect(treaties('Valdoria')).toEqual(['Consulate since the start', 'Embassy since the start']);
    // FR-1762: the pictures with their tooltip stand on the country's Information page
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
      for (const name of ['Consulate', 'Embassy', 'Pact', 'Declare war', 'Give $1,000 once', 'Give $10,000 each turn', 'No subsidy', 'Subsidy 25%', 'Boycott']) {
        expect({ owner, name, refusal: refusal(name, 'Arvelia') }).toEqual({ owner, name, refusal: 'it is a colony, ruled by its owner' });
      }
      view.unmount();
    }
  });

  it('FR-240 without the start mark (a war ended the start treaties) a consulate opened again is plain "Consulate"', () => {
    openDiplomacy(setPair(start(), N1, N2, { consulates: [N1], embassies: [], startTreaties: undefined }));
    expect(treaties('Valdoria')).toEqual(['Consulate']);
  });

  it('FR-241 FR-1763 at war the card offers peace in place of war; a declaration ordered this turn stands on its card', () => {
    let s = setPair(start(), N1, LORRAN, { war: { aggressors: [N1], since: 1 } });
    s = tryApplyOrder(s, { kind: 'proposeOverture', nationId: N1, overture: 'war', targetId: ARVELIA }).state;
    openDiplomacy(s);
    expect(refusal('Declare war', 'Lorran')).toBe('not offered');
    expect(refusal('Propose peace', 'Lorran')).toBe('');
    expect(refusal('Declare war', 'Arvelia')).toBe('ordered');
  });
});

describe('FR-236 the keyboard on the Diplomacy screen (QA review F1, F3, F4)', () => {
  const key = (k: string, shiftKey = false) => fireEvent.keyDown(document.activeElement!, { key: k, shiftKey });
  const question = () => within(page()).queryByRole('group', { name: 'Confirm war on Arvelia' });
  /** Focuses an element found first: a lookup inside act would select the country tab without rendering its pane yet. */
  const focusOn = (el: HTMLElement) => act(() => el.focus());

  it('FR-236 Tab from the war question (a focused group, not a control) goes on to its "Declare war", then "Keep the peace"; Shift+Tab to the control before it, the last button of the steps (F1)', () => {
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
    // FR-1763: the question stands in the war card's place, after the steps of friendship
    expect(document.activeElement).toBe(tile('Consulate'));
  });

  it('FR-236 FR-178 while the war question is open, Escape answers it ("Keep the peace") wherever the focus is in the dialog; the dialog stays (F3)', () => {
    openDiplomacy(start());
    const spots: [string, () => HTMLElement][] = [
      ['the Consulate button', () => tile('Consulate')],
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
    }
    expect(submitted).toEqual([]);
    // With the question closed, Escape closes the dialog again
    key('Escape');
    expect(useGameStore.getState().isDiplomacyOpen).toBe(false);
  });

  // Re-recorded by FR-1685: the order's badge on the map takes it back; the focus goes to the country it stood on
  it('FR-236 FR-1685 Enter on an order\'s badge takes it back and leaves the focus on its country (F4)', () => {
    openDiplomacy(start());
    apply('Consulate', 'Arvelia');
    showScreen('Information');
    const badge = within(dialog()).getByRole('button', { name: 'Withdraw consulate (Arvelia)' });
    act(() => badge.focus());
    fireEvent.keyDown(badge, { key: 'Enter' });
    expect(badge.isConnected).toBe(false);
    expect(document.activeElement).toBe(mapCountry('Arvelia'));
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
  /** Turn 2 with Valdoria's offer from turn 1; a peace offer comes during a war, with Valdoria at `points` (5: hateful). */
  const offered = (kind: 'alliance' | 'peace', points = 5): GameState => {
    const s: GameState = { ...start(), turn: 2, proposals: [offer(kind)] };
    return kind === 'peace' ? setPair(s, N1, N2, { points, war: { aggressors: [N2], since: 1 }, consulates: [], embassies: [] }) : s;
  };
  const offerDialog = () => screen.getByRole('dialog', { name: 'Accept Offer' });
  /** The page's Diplomacy screen and Accept Offer, as page.tsx mounts them. */
  const mount = () =>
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
  /** FR-1761: the screen opens on the proposer's page, its offer first there. */
  const offerGroup = (countryName: string) =>
    within(page())
      .getAllByRole('group', { name: 'Offer' })
      .find((g) => text(within(g).getByTestId('offer-line')).startsWith(countryName))!;

  it.each([
    ['peace', 'Valdoria asks for peace'],
    ['alliance', 'Valdoria offers an alliance'],
  ] as const)('FR-410 after × on a %s offer, Valdoria\'s panel shows "%s" with Accept and Reject; Accept builds answerProposal', (kind, line) => {
    show(offered(kind));
    mount();
    closeOfferThenOpenDiplomacy();
    expect(submitted).toEqual([]);

    const group = offerGroup('Valdoria');
    expect(text(within(group).getByTestId('offer-line'))).toBe(line);
    fireEvent.click(within(group).getByRole('button', { name: 'Accept' }));
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: true }]);
    expect(proposalAnswer(now(), 'proposal-1-1')).toBe(true);
    // Answered: the offer leaves the page, and Accept Offer does not come back
    expect(within(page()).queryByRole('group', { name: 'Offer' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });

  it('FR-410 Reject in the panel builds answerProposal false', () => {
    show(offered('alliance'));
    mount();
    closeOfferThenOpenDiplomacy();
    fireEvent.click(within(offerGroup('Valdoria')).getByRole('button', { name: 'Reject' }));
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: false }]);
  });

  it('FR-410 the country list marks the proposer ("Offer"), as the tab\'s description, and only the proposer; answering removes the mark', () => {
    show(offered('alliance'));
    mount();
    closeOfferThenOpenDiplomacy();
    const mark = within(tab('Valdoria')).getByTestId('offer-mark');
    expect(text(mark)).toBe('Offer');
    expect(description(tab('Valdoria'))).toContain('Offer');
    expect(within(tab('Arvelia')).queryByTestId('offer-mark')).toBeNull();
    expect(within(page()).getAllByRole('group', { name: 'Offer' })).toHaveLength(1);

    fireEvent.click(within(offerGroup('Valdoria')).getByRole('button', { name: 'Accept' }));
    expect(within(tab('Valdoria')).queryByTestId('offer-mark')).toBeNull();
  });

  it('FR-410 FR-166 an offer still unanswered at End Turn is refused as before; the × title still says so', () => {
    show(offered('alliance'));
    mount();
    expect(within(offerDialog()).getByRole('button', { name: 'Close offer' }).getAttribute('title')).toBe('Close: an offer not answered by End Turn is refused');
    closeOfferThenOpenDiplomacy();
    act(() => useGameStore.getState().advanceTurn());
    expect(now().proposals).toEqual([]);
    expect(useGameStore.getState().eventLog.at(-1)!.events).toContainEqual({ type: 'overture-refused', nationId: N2, overture: 'alliance', targetId: N1 });
  });

  it.each([
    ['peace', 5, 'Accepting ends the war at End Turn. Relations stay hateful; treaties are not restored.'],
    ['peace', 34, 'Accepting ends the war at End Turn. Relations stay cool; treaties are not restored.'],
    ['alliance', 5, 'We become allies at End Turn.'],
  ] as const)('FR-411 a %s offer (relations %i) says under the Imp1 sentence: "%s", in Accept Offer and in the panel', (kind, points, effect) => {
    show(offered(kind, points));
    mount();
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
    for (const [name, screenName] of [['Subsidy 25%', 'Trade'], ['Give $1,000 once', 'Grants']]) {
      showScreen(screenName);
      if (screenName === 'Trade') showCountry('Arvelia');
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

  // FR-1760: the map and the page beside it stack
  it('FR-427 FR-1760 below 600 px the page stands under the map, one column', () => {
    expect(narrow()).toMatch(/\.case \{[^}]*flex-direction: column;/);
  });

  it('FR-427 at 390 px the band gets at least 340 px: the dialog 8 px from each edge, 6 px of padding', () => {
    expect(narrow()).toMatch(/\.dialog \{[^}]*width: calc\(var\(--win-w\) - 16px\);/);
    expect(narrow()).toMatch(/\.case \{[^}]*padding: 6px;/);
  });
});

// M12 T7 (cards Q82, Q83): Diplomacy says what each choice does and what the other country is. FR-407 the war no army can
// reach; FR-395 what a subsidy costs; FR-416 a line per overture, its numbers from the rules; FR-417 the relation points
// a Council vote reads; FR-418 the other country's provinces, army and industry; FR-422 a grant asks once first.
describe('FR-407 FR-395 FR-416 FR-417 FR-418 FR-422 Diplomacy says what each choice does', () => {
  const regiments = (n: number) => `${n} regiment${n === 1 ? '' : 's'}`;

  it('FR-1669 (replaces FR-407) a war across the sea may be declared like any other', () => {
    openDiplomacy(start());
    for (const name of ['Arvelia', 'Valdoria', 'Sundmark', 'Lorran', 'Pellis']) expect(refusal('Declare war', name)).toBe('');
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
      'Free: needs our embassy; at End Turn Arvelia accepts only when devoted to us (level 9 of 9), else it remains independent; accepting, it becomes our colony, keeping its land, and trades with us alone.',
    ]);
    expect(help(N2)).toEqual([
      '$500: opens at End Turn; then we may set a subsidy and build an embassy.',
      '$5,000: needs our consulate; then we may give grants.',
      'Free: Valdoria accepts at level 7 (friendly) or higher.',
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
        'Free: Valdoria accepts at level 6 (fair) or higher.',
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
      'Free: Valdoria accepts at level 6 (fair) or higher.',
      'Free: Valdoria accepts when it is losing, or after 4 turns of war if no province changed hands in the last 3.',
    ]);
    expect(answers('normal')).toEqual([
      'Free: Valdoria accepts at level 7 (friendly) or higher.',
      'Free: Valdoria accepts when it is losing, or after 6 turns of war if no province changed hands in the last 3.',
    ]);
    // Demo plays the Normal computer (FR-919)
    expect(answers('demo')).toEqual(answers('normal'));
    expect(answers('hard')).toEqual([
      'Free: Valdoria accepts at level 8 (warm) or higher.',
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
      within(country(name))
        .getAllByTestId('fact')
        .map(text)
        .filter((f) => !f.startsWith('Military'));
    const army = regimentsOf(s, N2).filter((r) => !isMilitia(r.type)).length;
    expect(army).toBeGreaterThan(0);
    expect(militaryStrength(s, N2)).toBe(militaryStrength(s, N1));
    expect(facts('Valdoria')).toEqual([
      `Provinces ${provincesOf(s, N2).length}`,
      `Army ${regiments(army)} , about equal to ours`,
      `Industry Good , capacity ${scoreOf(s, N2).capacity}`,
    ]);

    // A minor: its provinces and its militia
    const militia = regimentsOf(s, ARVELIA).filter((r) => isMilitia(r.type)).length;
    expect(militia).toBeGreaterThan(0);
    expect(facts('Arvelia')).toEqual([`Provinces ${provincesOf(s, ARVELIA).length}`, `Militia ${regiments(militia)}`, 'Trades most with Valdoria']);
  });

  it('FR-418 a stronger or weaker Great Power says so', () => {
    const stronger = addRegiments(start(), N2, SW2, ['regulars', 'regulars', 'regulars', 'regulars']);
    expect(militaryStrength(stronger, N2)).toBeGreaterThan(1.1 * militaryStrength(stronger, N1));
    const { unmount } = openDiplomacy(stronger);
    const army = () => within(country('Valdoria')).getAllByTestId('fact').find((f) => text(f).startsWith('Army'))!;
    expect(text(army())).toMatch(/, stronger than ours$/);
    unmount();

    openDiplomacy({ ...start(), armies: start().armies.filter((a) => a.ownerId !== N2) });
    expect(text(army())).toBe('Army 0 regiments , weaker than ours');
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

  // FR-1764 (owner 2027-01-02, "similar to original game"): a grant asks only when the army upkeep would fall short
  it('FR-422 FR-1764 a grant that leaves the cash short asks first: "Keep the money" sends nothing, "Give $10,000" sends the order; one that does not is given on the click', () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    s = setTreasury(s, N1, 10000 + upkeepForecast(s, N1).due - 40);
    openDiplomacy(s);
    const ask = () => within(page()).queryByRole('group', { name: 'Confirm grant to Arvelia' });

    apply('Give $10,000 once', 'Arvelia');
    expect(ask()).toBeTruthy();
    expect(document.activeElement).toBe(ask());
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
    expect(ask()).toBeNull();

    // $1,000 in its place leaves the upkeep paid: no question
    expect(apply('Give $1,000 once', 'Arvelia')).toBe('Give $1,000 once: ordered for Arvelia.');
    expect(ask()).toBeNull();
    expect(submitted).toHaveLength(2);
  });

  it("FR-422 FR-393 a grant that leaves the cash short of the army upkeep names the regiments at risk in FR-393's words", () => {
    let s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1] });
    const due = upkeepForecast(s, N1).due;
    expect(due).toBeGreaterThan(40);
    s = setTreasury(s, N1, 3000 + due - 40);
    openDiplomacy(s);
    apply('Give $3,000 each turn', 'Arvelia');
    const ask = within(page()).getByRole('group', { name: 'Confirm grant to Arvelia' });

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
    expect(asked(standing, 3000, true)).toBeUndefined();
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
      grantAsk(s, N1, target, amount, locked)?.upkeep ?? null;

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
