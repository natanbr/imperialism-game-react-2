// @vitest-environment jsdom
// M10 UI half. FR-298 (rules 11 section 8.1; Imp1 vote screen): a dialog named "Council of Governors" in the shared Modal
// shows one `council-met` event: the meeting date, the pack's capitol picture (decorative, at most 96 px high), a table
// named "Votes" (the first nominee, the row names, the second nominee; each nominee's head its swatch and name; the rows
// Controlled, Colonies, Other Great Powers, Other Minor Nations and Total), each number cell naming the provinces behind it
// as its title and accessible description, the abstentions, the votes needed, and the result ("No winner. The Council
// meets again on turn 20.", "No winner. This was the last Council; the game ends on points.", or the heading "Testland
// Wins!"). The player does not vote: the screen is a report. FR-299: after End Turn it opens by itself once, after the
// Battle screens; Close, Escape and the backdrop close it and the focus goes back; on a winning meeting it opens before
// the game-over screen, with "See the final scores" in place of "Close". Store: `councilShown`, `showCouncil`, `closeCouncil`.
// QA fix round: FR-311 each abstention with its reason and the rule line; FR-312 the Other Great Powers row greyed ("—" and
// a note) in a world of two Great Powers; FR-313 the player's column first, the standing as a rank mark ("1st by standing", FR-413);
// FR-316 the date line "Met at the end of turn 10 (Summer 1817)".
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AcceptOfferModal } from '@/components/AcceptOfferModal';
import { BattleModal } from '@/components/BattleModal';
import { CouncilModal } from '@/components/CouncilModal';
import { GameOverModal } from '@/components/GameOverModal';
import { useGameStore } from '@/store/rootStore';
import { COUNCIL, councilVote, proposalAnswer, type CouncilMetEvent, type Order } from '@/engine';
import { transferProvince } from '@/engine/world/provinces';
import type { GameState } from '@/types/GameState';
import { N1, N2, setPair } from '../engine/fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, continent, N3, NE1, NE2, relocate, SUNDMARK, SW1, threePowers } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const ROOT = join(__dirname, '..', '..');
const LORRAN = 'minor-3';
const PELLIS = 'minor-4';
const FIELD = ['regiment-1', 'regiment-2', 'regiment-3'];

/** The continent on the world market (no trade moves a relation), on this turn and year. */
const onTurn = (turn: number, year: number, s: GameState = continent('world')): GameState => ({ ...s, turn, year });

/** Sundmark at 52 and Lorran at 55 with Testland: they vote for it (FR-293); Arvelia and Pellis abstain. */
const twoIslands = (s: GameState = continent('world')): GameState => setPair(setPair(s, SUNDMARK, N1, { points: 52 }), LORRAN, N1, { points: 55 });

/** FR-294's winning example: Testland holds Valdoria North-East, has colonised Arvelia, and the three island minors are at 60 with it. */
function winning(s: GameState = continent('world')): GameState {
  let t = transferProvince(transferProvince(s, NE2, N1), ARVELIA_P, N1);
  t = { ...t, minorNations: t.minorNations.map((m) => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
  return [SUNDMARK, LORRAN, PELLIS].reduce((acc, minorId) => setPair(acc, minorId, N1, { points: 60 }), t);
}

/** FR-415: the same win for Valdoria: it holds Testland North-East, has colonised Arvelia, the three island minors at 60 with it. */
function losing(s: GameState = continent('world')): GameState {
  let t = transferProvince(transferProvince(s, NE1, N2), ARVELIA_P, N2);
  t = { ...t, minorNations: t.minorNations.map((m) => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)) };
  return [SUNDMARK, LORRAN, PELLIS].reduce((acc, minorId) => setPair(acc, minorId, N2, { points: 60 }), t);
}

/** Sundmark's points with Testland and with Valdoria. */
const sundmarkAt = (s: GameState, withTestland: number, withValdoria: number): GameState =>
  setPair(setPair(s, SUNDMARK, N1, { points: withTestland }), SUNDMARK, N2, { points: withValdoria });

const atWar = (s: GameState, a: string, b: string): GameState =>
  setPair(s, a, b, { war: { aggressors: [a], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });

const RULE = 'A free minor nation votes for the Great Power it has at least 50 relation points with and is not at war with; a colony votes with its owner.';
const NOTE = '(only two Great Powers in this world)';
const NOMINATED = 'The two nations with the highest standing (score + 100 a province + 10 a strength point) are nominated; the votes decide.';

/** The `council-met` event a meeting on this state would give (FR-296). */
function meeting(s: GameState, turn = 10, year = 1817): CouncilMetEvent {
  const vote = councilVote(s);
  if (!vote) throw new Error('no meeting');
  return { type: 'council-met', turn, year, ...vote };
}

function show(state: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...ui });
}

/** The Council screen of this meeting, on `state` (the current game). */
function open(event: CouncilMetEvent, state: GameState = continent('world')) {
  show(state, { councilShown: event });
  return render(<CouncilModal />);
}

const dialog = () => screen.getByRole('dialog', { name: 'Council of Governors' });
const button = (name: string) => within(dialog()).getByRole('button', { name }) as HTMLButtonElement;
const table = () => within(dialog()).getByRole('table', { name: 'Votes' });
const cell = (nationId: string, row: string) => within(table()).getByTestId(`council-cell-${nationId}-${row}`);
/** FR-311: the lines under "Abstained: n", one per abstaining province. */
const reasons = () => within(dialog()).queryAllByRole('listitem').map((li) => text(li));
/** The text of the elements an element's aria-describedby names: its accessible description. */
const description = (el: HTMLElement): string =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');

describe('FR-298 the Council screen: what it shows', () => {
  it('FR-298 FR-316 a dialog named "Council of Governors" (the shared Modal) with the date line "Met at the end of turn 10 (Summer 1817)"', () => {
    open(meeting(continent('world')));
    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(text(within(dialog()).getByRole('heading', { level: 2 }))).toBe('Council of Governors');
    expect(text(within(dialog()).getByTestId('council-date'))).toBe('Met at the end of turn 10 (Summer 1817)');
  });

  it("FR-298 the pack's buildings/capitol.png as a decorative header picture, at most 96 px high", () => {
    open(meeting(continent('world')));
    // FR-666 the ballot, abstention and result marks on their lines; the banner's picture (FR-1300) is the one other
    const pictures = dialog().querySelectorAll('img:not([data-art-inline])');
    expect(pictures).toHaveLength(1);
    expect(dialog().querySelectorAll('[data-popup-banner] img')).toHaveLength(1);
    expect([...dialog().querySelectorAll('img[data-art-inline]')].map((i) => i.getAttribute('data-art'))).toEqual([
      'council/ballot.png',
      'council/abstain.png',
      'council/vote-for.png',
    ]);
    const img = pictures[0];
    expect([img.getAttribute('src'), img.getAttribute('alt')]).toEqual(['/assets/ink-and-wash/buildings/capitol.png', '']);
    expect(Number(img.getAttribute('height'))).toBeGreaterThan(0);
    expect(Number(img.getAttribute('height'))).toBeLessThanOrEqual(96);
  });

  it('FR-298 FR-313 FR-312 a table named "Votes": the player\'s nominee, the row names, the other nominee; each head its swatch, name and rank mark', () => {
    open(meeting(twoIslands()));
    const heads = within(table()).getAllByRole('columnheader');
    expect(heads.map((h) => text(h))).toEqual(['Testland 1st by standing', 'Valdoria 2nd by standing']);
    expect(heads.map((h) => h.getAttribute('scope'))).toEqual(['col', 'col']);
    for (const head of heads) expect(within(head).getByTestId('nation-flag').getAttribute('aria-hidden')).toBe('true');
    expect((within(heads[0]).getByTestId('nation-flag') as HTMLElement).style.color).toBe('var(--color-nation-1)');
    expect((within(heads[1]).getByTestId('nation-flag') as HTMLElement).style.color).toBe('var(--color-nation-2)');

    const rowHeads = within(table()).getAllByRole('rowheader');
    expect(rowHeads.map((h) => text(h))).toEqual(['Controlled', 'Colonies', `Other Great Powers ${NOTE}`, 'Other Minor Nations', 'Total']);
    expect(rowHeads.map((h) => h.getAttribute('scope'))).toEqual(['row', 'row', 'row', 'row', 'row']);
    // Each row reads left nominee, row name, right nominee; with two Great Powers the Other Great Powers row is greyed: "—"
    const rows = within(table()).getAllByRole('row').slice(1).map((r) => text(r));
    expect(rows).toEqual(['4 Controlled 4', '0 Colonies 0', `— Other Great Powers ${NOTE} —`, '2 Other Minor Nations 0', '6 Total 4']);
  });

  it("FR-313 the player's nation is the first column whatever its standing; the rank marks keep the standing: Valdoria holding Testland North-East is the 1st nominee, on the right", () => {
    const event = meeting(transferProvince(continent('world'), NE1, N2));
    expect(event.nominees.map((n) => n.nationId)).toEqual([N2, N1]);
    open(event);
    expect(within(table()).getAllByRole('columnheader').map((h) => text(h))).toEqual(['Testland 2nd by standing', 'Valdoria 1st by standing']);
    expect(text(within(table()).getAllByRole('row').at(-1)!)).toBe('3 Total 5');
    expect(text(within(table()).getByTestId(`council-rank-${N2}`))).toBe('1st by standing');
  });

  it('FR-313 a player that is not a nominee (three Great Powers, Carthia the third) sees the nominees in standing order', () => {
    const s = threePowers();
    const event = meeting(s);
    expect(event.nominees.map((n) => n.nationId)).toEqual([N1, N2]);
    show(s, { councilShown: event, activeNationId: N3 });
    render(<CouncilModal />);
    expect(within(table()).getAllByRole('columnheader').map((h) => text(h))).toEqual(['Testland 1st by standing', 'Valdoria 2nd by standing']);
  });

  it('FR-312 with a third Great Power the Other Great Powers row counts as before: no "—" and no note', () => {
    // Testland is the stronger nominee, so Carthia's province (Valdoria North-East) votes for it
    const event = meeting(addRegiments(threePowers(), N1, SW1, ['regulars']));
    open(event, threePowers());
    const rows = within(table()).getAllByRole('row').slice(1).map((r) => text(r));
    expect(rows[2]).toBe('1 Other Great Powers 0');
    expect(cell(N1, 'otherGreatPowers').getAttribute('title')).toBe('Valdoria North-East');
    expect(within(dialog()).queryByText(NOTE)).toBeNull();
  });

  it('FR-312 the greyed row keeps its data: the cells count 0, name "none" as title and description, and are marked as not used', () => {
    open(meeting(continent('world')));
    for (const nationId of [N1, N2]) {
      const c = cell(nationId, 'otherGreatPowers');
      expect([text(c), c.getAttribute('title'), description(c), c.getAttribute('data-count')]).toEqual(['—', 'none', 'none', '0']);
    }
    expect(within(table()).getByTestId('council-row-otherGreatPowers').getAttribute('data-unused')).toBe('true');
    expect(within(table()).getByTestId('council-row-controlled').hasAttribute('data-unused')).toBe(false);
  });

  it('FR-298 each number cell names the provinces behind it, as its title and its accessible description', () => {
    open(meeting(twoIslands()));
    const minors = cell(N1, 'otherMinorNations');
    expect(text(minors)).toBe('2');
    expect(minors.getAttribute('title')).toBe('Sundmark, Lorran');
    expect(description(minors)).toBe('Sundmark, Lorran');
    const controlled = cell(N2, 'controlled');
    expect(controlled.getAttribute('title')).toBe('Valdoria North-West, Valdoria North-East, Valdoria South-West, Valdoria South-East');
    expect(description(controlled)).toBe(controlled.getAttribute('title'));
    // The Total names every province voting for the nominee, in state order; an empty cell says "none"
    expect(cell(N1, 'total').getAttribute('title')).toBe(
      'Testland North-West, Testland North-East, Testland South-West, Testland South-East, Sundmark, Lorran'
    );
    expect([cell(N1, 'colonies').getAttribute('title'), description(cell(N1, 'colonies'))]).toEqual(['none', 'none']);
    // Every number cell has both
    const cells = within(table()).getAllByTestId(/^council-cell-/);
    expect(cells).toHaveLength(10);
    for (const c of cells) expect([c.getAttribute('title'), description(c)]).toEqual([c.getAttribute('title'), c.getAttribute('title')]);
  });

  // FR-503/506: nine votes under the original two-thirds rule became seven here, followed by the final-meeting rule.
  it('FR-506 FR-298 FR-311 under the table: abstentions, their reasons, the vote threshold and the last-meeting rule', () => {
    open(meeting(twoIslands()));
    expect(text(within(dialog()).getByTestId('council-abstained'))).toBe('Abstained: 2');
    expect(within(dialog()).getByRole('list', { name: 'Abstained: 2' })).toBeTruthy();
    expect(reasons()).toEqual(['Arvelia: relation 30 of the 50 needed', 'Pellis: relation 30 of the 50 needed']);
    expect(text(within(dialog()).getByTestId('council-rule'))).toBe(RULE);
    expect(text(within(dialog()).getByTestId('council-needed'))).toBe('7 of 12 votes wins at any meeting. At the last meeting (turn 40) a free minor votes unless it is at war with both nominees, and the nominee with more votes wins (equal votes: higher standing).');
  });

  it.each([
    ['standing', 6, 6, '6 to 6: Valdoria wins on standing (2,120 against 1,410).'],
    ['threshold', 7, 5, 'Valdoria has more votes (7 to 5).'],
    ['more-votes', 6, 5, 'Valdoria has more votes (6 to 5).'],
  ] as const)('FR-507 a last meeting decided by %s explains the recorded result', (decidedBy, votes, otherVotes, why) => {
    const event = meeting(losing(), 40, 1824);
    const nominees = event.nominees.map(n => ({
      ...n, total: n.nationId === N2 ? votes : otherVotes, standing: n.nationId === N2 ? 2120 : 1410,
    })) as CouncilMetEvent['nominees'];
    const ballots = event.ballots.slice();
    if (decidedBy === 'more-votes') ballots[0] = { provinceId: ballots[0].provinceId };
    open({ ...event, nominees, ballots, decidedBy, winnerId: N2 });
    expect(within(dialog()).getByText(why)).toBeTruthy();
    if (decidedBy === 'more-votes') {
      expect(within(dialog()).queryByText('Last meeting: every governor chose.')).toBeNull();
    } else {
      expect(within(dialog()).getByText('Last meeting: every governor chose.')).toBeTruthy();
    }
    expect(text(within(dialog()).getByTestId('council-rule'))).not.toContain('at least 50');
  });

  it('FR-298 FR-311 the start of a game: 4 and 4, "Abstained: 4" with the 4 minors at 30 of the 50 needed, no winner, the next meeting on turn 20', () => {
    open(meeting(continent('world')));
    expect(text(within(table()).getAllByRole('row').at(-1)!)).toBe('4 Total 4');
    expect(text(within(dialog()).getByTestId('council-abstained'))).toBe('Abstained: 4');
    expect(reasons()).toEqual(['Arvelia', 'Sundmark', 'Lorran', 'Pellis'].map((minor) => `${minor}: relation 30 of the 50 needed`));
    expect(text(within(dialog()).getByTestId('council-result'))).toBe('No winner. The Council meets again on turn 20.');
    expect(within(dialog()).queryByRole('heading', { level: 3 })).toBeNull();
  });

  it.each([
    ['different points', 'Sundmark: relation 45 with Testland and 30 with Valdoria, of the 50 needed', sundmarkAt(continent('world'), 45, 30)],
    ['at war with one', 'Sundmark: at war with Testland; relation 30 with Valdoria, of the 50 needed', atWar(sundmarkAt(continent('world'), 60, 30), N1, SUNDMARK)],
    ['at war with both', 'Sundmark: at war with Testland and Valdoria', atWar(atWar(sundmarkAt(continent('world'), 60, 55), N1, SUNDMARK), N2, SUNDMARK)],
    ['a tie at 50 or more', 'Sundmark: relation 60 with both, a tie', sundmarkAt(continent('world'), 60, 60)],
    // Valdoria is the 1st nominee here, but the reason names the player's nation first, as the columns do (FR-313)
    ['the player second in standing', 'Sundmark: relation 20 with Testland and 40 with Valdoria, of the 50 needed', sundmarkAt(transferProvince(continent('world'), NE1, N2), 20, 40)],
    // FR-741: a colony that kept its province votes for its owner; hand-built, one whose owner is not a nominee abstains
    ['a colony holding its province', 'Arvelia: a colony whose owner is not a nominee', { ...continent('world'), minorNations: continent('world').minorNations.map((m) => (m.id === ARVELIA ? { ...m, colonyOf: 'nation-9' } : m)) }],
  ] as const)('FR-311 a minor abstaining with %s says why: "%s"', (_, reason, state) => {
    open(meeting(state));
    expect(reasons()).toContain(reason);
    expect(text(within(dialog()).getByTestId('council-rule'))).toBe(RULE);
  });

  it('FR-311 a province of a third Great Power abstains on equal strength: "Valdoria North-East (Carthia): Testland and Valdoria are equally strong"', () => {
    open(meeting(threePowers()), threePowers());
    expect(reasons()[0]).toBe('Valdoria North-East (Carthia): Testland and Valdoria are equally strong');
  });

  it('FR-311 the reasons come from the meeting, not the game: minors now at 60 still read 30', () => {
    const event = meeting(continent('world'));
    open(event, sundmarkAt(continent('world'), 60, 60));
    expect(reasons()[1]).toBe('Sundmark: relation 30 of the 50 needed');
  });

  it('FR-507 FR-298 FR-316 an old save reopening its undecided last meeting preserves its nine-vote rule and original result', () => {
    open({ ...meeting(continent('world'), 40, 1824), needed: 9 }, onTurn(40, 1824));
    expect(text(within(dialog()).getByTestId('council-date'))).toBe('Met at the end of turn 40 (Winter 1824)');
    expect(text(within(dialog()).getByTestId('council-result'))).toBe('No winner. This was the last Council; the game ends on points.');
    expect(text(within(dialog()).getByTestId('council-needed'))).toBe('This meeting required 9 of 12 votes to win.');
    expect(within(dialog()).queryByText('Last meeting: every governor chose.')).toBeNull();
  });

  it('FR-298 with a longer game the turn-40 meeting is not the last: "The Council meets again on turn 50."', () => {
    open(meeting(continent('world'), 40, 1824), { ...onTurn(40, 1824), turnLimit: 60 });
    expect(text(within(dialog()).getByTestId('council-result'))).toBe('No winner. The Council meets again on turn 50.');
  });

  it('FR-298 FR-311 FR-312 a winning meeting: the heading "Testland Wins!" (Imp1 wording), Controlled 5, Colonies 1, Other Minor Nations 3, "Abstained: none" and no reason list; the rule stays', () => {
    const event = meeting(winning());
    expect(event.winnerId).toBe(N1);
    open(event);
    expect(text(within(dialog()).getByRole('heading', { level: 3 }))).toBe('Testland Wins!');
    expect(text(within(dialog()).getByTestId('council-result'))).toBe('Testland Wins!');
    const rows = within(table()).getAllByRole('row').slice(1).map((r) => text(r));
    expect(rows).toEqual(['5 Controlled 3', '1 Colonies 0', `— Other Great Powers ${NOTE} —`, '3 Other Minor Nations 0', '9 Total 3']);
    expect(cell(N1, 'colonies').getAttribute('title')).toBe('Arvelia');
    expect(cell(N1, 'controlled').getAttribute('title')).toContain('Valdoria North-East');
    expect(text(within(dialog()).getByTestId('council-abstained'))).toBe('Abstained: none');
    expect(within(dialog()).queryByRole('list')).toBeNull();
    expect(text(within(dialog()).getByTestId('council-rule'))).toBe(RULE);
  });

  it('FR-413 the rank marks say what they rank: "1st by standing", "2nd by standing"; the screen says once how nominees are chosen', () => {
    open(meeting(transferProvince(continent('world'), NE1, N2)));
    expect([N1, N2].map((id) => text(within(table()).getByTestId(`council-rank-${id}`)))).toEqual(['2nd by standing', '1st by standing']);
    const line = within(dialog()).getByTestId('council-nominated');
    expect(text(line)).toBe(NOMINATED);
    expect(within(dialog()).getAllByText(NOMINATED)).toHaveLength(1);
    // Between the table and the vote rule
    expect(table().compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.compareDocumentPosition(within(dialog()).getByTestId('council-rule')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("FR-413 the weights in the line are the Council's rule data (definisions/council.ts)", () => {
    open(meeting(continent('world')));
    expect(text(within(dialog()).getByTestId('council-nominated'))).toContain(
      `(score + ${COUNCIL.provinceWeight} a province + ${COUNCIL.militaryWeight} a strength point)`
    );
  });

  it("FR-415 another nation wins: \"Valdoria wins. We lost.\" as the heading, in the theme's bad colour; the way out still leads to the final scores", () => {
    const event = meeting(losing());
    expect(event.winnerId).toBe(N2);
    open(event, losing());
    const heading = within(dialog()).getByRole('heading', { level: 3 });
    expect(text(heading)).toBe('Valdoria wins. We lost.');
    expect(heading.className).toMatch(/lost/);
    expect(heading.className).not.toMatch(/winner/);
    const css = readFileSync(join(ROOT, 'src/app/components/council/Council.module.css'), 'utf8');
    expect(css).toMatch(/\.lost \{[^}]*color: var\(--color-text-danger\)/);
    expect(button('See the final scores')).toBeTruthy();
  });

  it('FR-415 our win keeps the Imp1 "Testland Wins!" in the good colour', () => {
    open(meeting(winning()));
    const heading = within(dialog()).getByRole('heading', { level: 3 });
    expect(text(heading)).toBe('Testland Wins!');
    expect(heading.className).toMatch(/winner/);
    expect(heading.className).not.toMatch(/lost/);
  });

  it('FR-298 the player does not vote: the screen has no control but its close button', () => {
    open(meeting(twoIslands()));
    expect(within(dialog()).getAllByRole('button').map((b) => text(b))).toEqual(['Close']);
    expect(within(dialog()).queryAllByRole('checkbox')).toEqual([]);
    expect(within(dialog()).queryAllByRole('combobox')).toEqual([]);
  });

  it('FR-298 the screen reads only the event: a later change of the game does not change the numbers', () => {
    const event = meeting(twoIslands());
    // The game moved on: Valdoria now holds Testland North-East and the minors are back at 30
    open(event, transferProvince(continent('world'), NE1, N2));
    expect(text(within(table()).getAllByRole('row').at(-1)!)).toBe('6 Total 4');
  });
});

describe('FR-299 the Council screen: when it opens and how it closes', () => {
  it('FR-299 End Turn on a meeting turn opens the Council screen by itself, with that meeting; once only', () => {
    show(onTurn(10, 1817));
    const { rerender } = render(<CouncilModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().game.turn).toBe(11);
    const shown = useGameStore.getState().councilShown;
    expect(shown && [shown.type, shown.turn, shown.year, shown.totalVotes]).toEqual(['council-met', 10, 1817, 12]);
    expect(text(within(dialog()).getByTestId('council-date'))).toBe('Met at the end of turn 10 (Summer 1817)');

    fireEvent.click(button('Close'));
    expect(useGameStore.getState().councilShown).toBeNull();
    rerender(<CouncilModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
    // The next End Turn holds no meeting: nothing opens
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().game.turn).toBe(12);
    expect(useGameStore.getState().councilShown).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-299 an End Turn without a meeting opens nothing', () => {
    show(onTurn(3, 1815));
    render(<CouncilModal />);
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().councilShown).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-299 FR-232 after the Battle screens of that End Turn: the battle first, the Council once it is closed', () => {
    let s = relocate(onTurn(10, 1817), FIELD, NE1);
    s = setPair(s, N1, ARVELIA, { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
    show(s);
    render(
      <>
        <CouncilModal />
        <BattleModal />
      </>
    );
    const attack: Order = { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: FIELD, toProvinceId: ARVELIA_P };
    act(() => {
      expect(useGameStore.getState().submitOrder(attack)).toEqual({ ok: true });
    });
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().battleQueue).toHaveLength(1);
    expect(useGameStore.getState().councilShown).not.toBeNull();
    // One dialog at a time: the Battle screen only
    expect(screen.getAllByRole('dialog').map((d) => text(within(d).getByRole('heading', { level: 2 })))).toEqual(['Battle at Arvelia']);
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Battle at Arvelia' })).getByRole('button', { name: 'Close' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(dialog()).toBeTruthy();
  });

  it('FR-299 Escape and a click on the backdrop close it', () => {
    const first = open(meeting(continent('world')));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().councilShown).toBeNull();
    first.unmount();

    open(meeting(continent('world')));
    const backdrop = screen.getByTestId('dialog-backdrop');
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-299 the focus goes back where it was when it closes', () => {
    show(continent('world'));
    render(
      <>
        <button type="button">Advance Turn</button>
        <CouncilModal />
      </>
    );
    const opener = screen.getByRole('button', { name: 'Advance Turn' });
    opener.focus();
    act(() => useGameStore.getState().showCouncil(meeting(continent('world'))));
    expect(dialog().contains(document.activeElement)).toBe(true);
    fireEvent.click(button('Close'));
    expect(document.activeElement).toBe(opener);
  });

  it('FR-299 FR-295 a winning meeting opens before the game-over screen, with "See the final scores" in place of "Close"; the game-over screen shows once it is closed', () => {
    show(onTurn(10, 1817, winning()));
    render(
      <>
        <GameOverModal />
        <CouncilModal />
      </>
    );
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().game.gameOver).toMatchObject({ reason: 'council', winnerId: N1 });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(text(within(dialog()).getByRole('heading', { level: 3 }))).toBe('Testland Wins!');
    expect(within(dialog()).queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.click(button('See the final scores'));
    expect(screen.queryByRole('dialog', { name: 'Council of Governors' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Game over' })).toBeTruthy();
  });

  it('FR-299 on a winning meeting Escape and the backdrop do the same as "See the final scores"', () => {
    show(onTurn(10, 1817, winning()));
    act(() => useGameStore.getState().advanceTurn());
    const { game: over, councilShown } = useGameStore.getState();
    expect(councilShown?.winnerId).toBe(N1);
    const titles = () => screen.getAllByRole('dialog').map((d) => text(within(d).getByRole('heading', { level: 2 })));

    show(over, { councilShown });
    const first = render(
      <>
        <GameOverModal />
        <CouncilModal />
      </>
    );
    expect(titles()).toEqual(['Council of Governors']);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(titles()).toEqual(['Game over']);
    first.unmount();

    show(over, { councilShown });
    render(
      <>
        <GameOverModal />
        <CouncilModal />
      </>
    );
    // The game-over screen is not rendered while the Council screen is shown: one backdrop, the Council's
    const backdrop = screen.getByTestId('dialog-backdrop');
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(titles()).toEqual(['Game over']);
  });

  it('FR-299 reopened from the news after "Back to the map", "See the final scores" brings the game-over screen back', () => {
    show(onTurn(10, 1817, winning()));
    act(() => useGameStore.getState().advanceTurn());
    const event = useGameStore.getState().councilShown!;
    render(
      <>
        <GameOverModal />
        <CouncilModal />
      </>
    );
    fireEvent.click(button('See the final scores'));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Game over' })).getByRole('button', { name: 'Back to the map' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useGameStore.getState().showCouncil(event));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    fireEvent.click(button('See the final scores'));
    expect(screen.getByRole('dialog', { name: 'Game over' })).toBeTruthy();
  });

  // FR-409 (M12, replaces review R4's "Accept Offer lies over the Council screen"): one dialog at a time, the Council
  // screen first, then the offer, so Enter or Escape meant for the Council screen never answers an offer
  it.each([
    ['Escape', false],
    ['Enter', true],
  ] as const)('FR-409 FR-299 FR-175 an offer made on the meeting turn waits for the Council screen; once it is closed the offer opens and %s answers it (accept: %s)', (key, accept) => {
    const offer = { id: 'proposal-10-1', fromId: N2, toId: N1, kind: 'alliance' as const, turn: 10 };
    show({ ...onTurn(11, 1817), proposals: [offer] }, { councilShown: meeting(continent('world')) });
    render(
      <>
        <CouncilModal />
        <AcceptOfferModal />
      </>
    );
    const titles = () => screen.getAllByRole('dialog').map((d) => text(within(d).getByRole('heading', { level: 2 })));
    expect(titles()).toEqual(['Council of Governors']);
    expect(dialog().contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(proposalAnswer(useGameStore.getState().game, offer.id)).toBeUndefined();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(useGameStore.getState().councilShown).toBeNull();
    expect(titles()).toEqual(['Accept Offer']);
    const acceptOffer = screen.getByRole('dialog', { name: 'Accept Offer' });
    expect(document.activeElement).toBe(acceptOffer);

    fireEvent.keyDown(acceptOffer, { key });
    expect(proposalAnswer(useGameStore.getState().game, offer.id)).toBe(accept);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-299 a new game drops the Council screen still to see', () => {
    show(continent('world'), { councilShown: meeting(continent('world')) });
    act(() => useGameStore.getState().startNewGame({ seed: 2 }));
    expect(useGameStore.getState().councilShown).toBeNull();
  });
});

// FR-425 (UIV-17): at 800x600 the Council screen is taller than the window; its title, picture and Close stay outside the
// part that scrolls, so Close can have the focus with the title and picture in view
describe('FR-425 the Council screen at 800x600', () => {
  it('FR-425 the header (title, date, picture) and the footer (Close) lie outside the scrolling body, which holds the rest', () => {
    open(meeting(continent('world')));
    const body = within(dialog()).getByTestId('council-body');
    const heading = within(dialog()).getByRole('heading', { level: 2 });
    expect(body.contains(heading)).toBe(false);
    expect(body.contains(dialog().querySelector('img'))).toBe(false);
    expect(body.contains(button('Close'))).toBe(false);
    expect(body.contains(table())).toBe(true);
    expect(body.contains(within(dialog()).getByTestId('council-result'))).toBe(true);
    // Close has the focus on open
    expect(document.activeElement).toBe(button('Close'));
  });

  // M12 review (L3-04): the body that scrolls is a Tab stop, so the keyboard can scroll it to the result line (the arrow
  // keys and Page Down scroll a focused scroller); Close keeps the first focus, and Tab goes from Close to the body
  it('FR-425 the scrolling body is a named Tab stop after Close, which keeps the focus on open', () => {
    open(meeting(continent('world')));
    const body = within(dialog()).getByTestId('council-body');
    expect(document.activeElement).toBe(button('Close'));
    expect(body.tabIndex).toBe(0);
    expect(body.getAttribute('role')).toBe('region');
    expect(body.getAttribute('aria-label')).toBe('Votes and result');
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(body);
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(button('Close'));
  });

  it('FR-425 the dialog is a column whose body alone scrolls', () => {
    const css = readFileSync(join(ROOT, 'src/app/components/council/Council.module.css'), 'utf8');
    // FR-1300: the dialog is a Card: its banner and footer are fixed (the card's own css), its body a column that clips,
    // and the council's own body the one part that scrolls
    expect(css).toMatch(/\.cardBody \{[^}]*display: flex;[^}]*flex-direction: column;[^}]*overflow: hidden;/);
    expect(css).toMatch(/\.body \{[^}]*min-height: 0;[^}]*overflow-y: auto;/);
    const card = readFileSync(join(ROOT, 'src/app/components/card/Card.module.css'), 'utf8');
    expect(card).toMatch(/:where\(\.card\) \{[^}]*display: flex;[^}]*flex-direction: column;[^}]*overflow: hidden;/);
    expect(card).toMatch(/:where\(\.banner\) \{[^}]*flex: none;/);
    expect(card).toMatch(/:where\(\.footer\) \{[^}]*flex: none;/);
  });
});
