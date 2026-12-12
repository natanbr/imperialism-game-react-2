// @vitest-environment jsdom
// FR-075, FR-076: the HUD shows the score and the game length; the game-over screen shows the final
// ranked scores and the Advance Turn button is disabled after the end.
import { describe, it, expect, vi } from 'vitest';
import { TopBar } from '@/components/HUD/TopBar';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ActionButtons, FoodWarning, ScoreIndicator, TurnIndicator } from '@/components/HUD/index';
import { EndTurnButton } from '@/components/HUD/EndTurnButton';
import { HUD } from '@/components/HUD';
import { GameOverModal } from '@/components/GameOverModal';
import { useGameStore } from '@/store/rootStore';
import { councilVote, militaryStrength, resolveTurn, scoreOf, scoreTable } from '@/engine';
import type { GameState } from '@/types/GameState';
import { emptyWarehouse, game, N1, N2, setIndustry, setPair, setTile, setTreasury, T } from '../engine/fixtures';
import { ARVELIA_P, clearArmy, continent, NE1, NE2, NW2, relocate, SW2 } from '../engine/armyFixtures';
import { applyOrder } from '@/engine/orders/apply';
import { transferProvince } from '@/engine/world/provinces';
import { text } from './domText';
import { actWarnings, failOnActWarnings } from './actWarnings';

// FR-110 (f): every test here fails on a React act() warning
failOnActWarnings();

function show(state: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...ui });
}

/** The fixture game played to its end after one turn; nation-2 richer so the ranking is not nation order. */
const finished = (): GameState => resolveTurn({ ...setTreasury(game(), N2, 50000), turnLimit: 1 }, {}, 1).state;

describe('FR-075 HUD score and game length', () => {
  it("FR-075 shows the active nation's score total, its three parts on hover", () => {
    const g = game();
    show(g);
    render(<ScoreIndicator />);

    const score = scoreOf(g, N1);
    expect(score.total).toBe(220);
    const el = screen.getByTestId('hud-score');
    expect(text(el)).toBe('Score: 220');
    expect(el.getAttribute('title')).toBe('Treasury 100 + industry 90 + development 30');
  });

  it('FR-075 the score follows the game (cash spent lowers the treasury points)', () => {
    show(setTreasury(game(), N1, 2500));
    render(<ScoreIndicator />);
    expect(text(screen.getByTestId('hud-score'))).toBe('Score: 145');
  });

  it('FR-048 FR-075 the turn shows as "Turn: N of L" with the date', () => {
    show(game());
    const { rerender } = render(<TurnIndicator />);
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Turn: 1 of 40 Spring 1815');

    act(() => show({ ...game(), turnLimit: 7 }));
    rerender(<TurnIndicator />);
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Turn: 1 of 7 Spring 1815');
  });

  it('FR-075 after game over the turn shows "Game over" and the date of the last turn', () => {
    show(finished());
    render(<TurnIndicator />);
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Game over after turn 1 of 1 Spring 1815');
  });
});

describe('FR-075 food warning after the end', () => {
  it('FR-075 the food warning is not shown after game over', () => {
    let s = emptyWarehouse(game(), N1, { grain: 20 });
    for (const tileId of [T.farm1, T.dryPlains1, T.homeOrchard1, T.range1]) s = setTile(s, tileId, { resource: undefined });
    const short = setIndustry(s, N1, { workers: { untrained: 4, trained: 2, expert: 1 } });
    show(short);
    const { rerender } = render(<FoodWarning />);
    expect(screen.getByTestId('food-warning')).toBeTruthy();

    act(() => show({ ...short, gameOver: { turn: 40, year: 1824, scores: [] } }));
    rerender(<FoodWarning />);
    expect(screen.queryByTestId('food-warning')).toBeNull();
  });
});

describe('FR-076 game-over screen', () => {
  it.each(['council', 'conquest'] as const)('FR-504 the %s winner ranks first even when its score and standing are lower', reason => {
    const state = setTreasury(continent('world'), N2, 999999);
    const scores = scoreTable(state);
    expect(scores[0].nationId).toBe(N2);
    show({ ...state, gameOver: { reason, winnerId: N1, scores, turn: 10, year: 1817 } });
    render(<GameOverModal />);
    const table = within(screen.getByRole('table', { name: 'Final scores' }));
    expect(table.getAllByRole('columnheader').map(text)).toEqual(expect.arrayContaining(['Score', 'Provinces', 'Military', 'Standing']));
    const rows = table.getAllByTestId(/^final-score-/);
    expect(rows.map(row => row.dataset.testid)).toEqual([`final-score-${N1}`, `final-score-${N2}`]);
    const strength = militaryStrength(state, N1);
    expect(text(within(rows[0]).getByTestId('provinces'))).toBe('4');
    expect(text(within(rows[0]).getByTestId('military'))).toBe(String(strength));
    expect(text(within(rows[0]).getByTestId('standing'))).toBe(String(scoreOf(state, N1).total + 400 + Math.floor(10 * strength)));
  });

  it('FR-508 a world without provinces names the highest recorded score, with thousands separated', () => {
    const state = finished();
    const [first, second] = state.gameOver!.scores;
    show({ ...state, gameOver: { ...state.gameOver!, scores: [{ ...first, total: 1551 }, second] } });
    render(<GameOverModal />);
    expect(screen.getByText(`Best score: ${state.nations.find(n => n.id === first.nationId)!.name} (1,551)`)).toBeTruthy();
  });

  it.each([8, 40])('FR-508 a short continent game or an old turn-limit save names its recorded best score (turn %i)', limit => {
    const state = setTreasury(continent('world'), N2, 125000);
    const scores = scoreTable(state);
    show({ ...state, turnLimit: limit, gameOver: { turn: limit, year: 1817, scores } });
    render(<GameOverModal />);
    expect(screen.getByText(`Best score: Valdoria (${scores[0].total.toLocaleString('en-US')})`)).toBeTruthy();
  });

  it('FR-507 the first game-over line names who won the last meeting, their vote and the standing decision', () => {
    const state = continent('world');
    const vote = councilVote(state)!;
    const council = { ...vote, nominees: vote.nominees.map(n => ({ ...n, total: 6, standing: n.nationId === N2 ? 2120 : 1410 })) as typeof vote.nominees, winnerId: N2, decidedBy: 'standing' as const };
    show({ ...state, gameOver: { reason: 'council', winnerId: N2, decidedBy: 'standing', council, scores: scoreTable(state), turn: 40, year: 1824 } });
    render(<GameOverModal />);
    const first = screen.getByRole('dialog').querySelector('p');
    expect(first).toBe(screen.getByTestId('game-over-council'));
    expect(text(first!)).toBe('Defeat: The Council of Governors chose Valdoria at the last meeting: 6 of 12 votes, on standing.');
  });
  it('FR-076 is not shown while the game goes on', () => {
    show(game());
    render(<GameOverModal />);
    expect(screen.queryByRole('dialog', { name: 'Game over' })).toBeNull();
  });

  it('FR-076 shows the date of the last turn and the final scores ranked, each with its three parts', () => {
    const over = finished();
    show(over);
    render(<GameOverModal />);

    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(text(within(dialog).getByRole('heading', { level: 2 }))).toBe('Game over');
    expect(text(within(dialog).getByTestId('game-over-date'))).toBe('The game ended after Spring 1815 (turn 1).');

    const scores = over.gameOver!.scores;
    expect(scores.map(s => s.nationId)).toEqual([N2, N1]);
    const rows = within(dialog).getAllByTestId(/^final-score-/);
    expect(rows.map(r => r.dataset.testid)).toEqual(scores.map(s => `final-score-${s.nationId}`));

    const name = (id: string) => over.nations.find(n => n.id === id)!.name;
    scores.forEach((s, i) => {
      const cells = within(rows[i]);
      expect(text(cells.getByTestId('rank'))).toBe(String(i + 1));
      expect(text(cells.getByTestId('nation'))).toContain(name(s.nationId));
      expect(text(cells.getByTestId('treasury'))).toBe(String(s.points.treasury));
      expect(text(cells.getByTestId('industry'))).toBe(String(s.points.industry));
      expect(text(cells.getByTestId('development'))).toBe(String(s.points.development));
      expect(text(cells.getByTestId('total'))).toBe(String(s.total));
    });
    expect(text(within(rows[1]).getByTestId('nation'))).toBe(`${name(N1)} (you)`);
    expect(text(within(rows[0]).getByTestId('nation'))).toBe(name(N2));
  });

  // M12 review (F4): FR-402's work in progress is part of the total that ranks the nations, so the table shows it
  it('FR-076 FR-402 a job still open at the end has its own column, so the parts add up to the total', () => {
    const over = finished();
    const [first, ...rest] = over.gameOver!.scores;
    const open = { ...first, points: { ...first.points, workInProgress: 10 }, total: first.total + 10 };
    show({ ...over, gameOver: { ...over.gameOver!, scores: [open, ...rest] } });
    render(<GameOverModal />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(within(dialog).getByRole('columnheader', { name: 'In progress' }).getAttribute('title')).toBe(
      'Work in progress: 1 point per $100 paid for each job not yet finished'
    );
    const rows = within(dialog).getAllByTestId(/^final-score-/);
    for (const row of rows) {
      const n = (id: string) => Number(text(within(row).getByTestId(id)));
      expect(n('treasury') + n('industry') + n('development') + n('work-in-progress')).toBe(n('total'));
    }
    expect(text(within(rows[0]).getByTestId('work-in-progress'))).toBe('10');
  });

  it('FR-505 FR-403 the Development column explains which discovered levels count and what they earn', () => {
    show(finished());
    render(<GameOverModal />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(within(dialog).getByRole('columnheader', { name: 'Development' }).getAttribute('title')).toBe(
      'Discovered resources on owned tiles earn 10 points for level 1, 10 more for level 2 and 50 more for level 3. On conquered land, only resources collected by the owner earn points.'
    );
  });

  it('FR-223 a game won by conquest says so: "Testland has conquered Valdoria."; a game ended by the turn limit does not', () => {
    // Testland holds Valdoria North-West (hand-built) and takes Valdoria's undefended capital province (FR-217, FR-223)
    let s = transferProvince(continent('world'), NW2, N1);
    s = relocate(clearArmy(clearArmy(s, N2, NW2), N2, SW2), ['regiment-1'], NW2);
    s = setPair(s, N1, N2, { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [] });
    s = setTile(s, '14-9', { fortLevel: 0 }); // FR-1131: no fort, so no fort gun defends it
    s = applyOrder(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: NW2, regimentIds: ['regiment-1'], toProvinceId: SW2 });
    const over = resolveTurn(s, {}, s.seed).state;
    expect(over.gameOver).toMatchObject({ reason: 'conquest', winnerId: N1 });
    show(over);
    render(<GameOverModal />);
    expect(text(screen.getByTestId('game-over-conquest'))).toBe('Testland has conquered Valdoria.');
  });

  it('FR-223 FR-076 the turn limit\'s game-over screen has no conquest line', () => {
    show(finished());
    render(<GameOverModal />);
    expect(screen.queryByTestId('game-over-conquest')).toBeNull();
  });

  // M10 UI half. FR-300: a game the Council of Governors decided says so under the date line; the score table follows
  // unchanged. FR-294's winning example on turn 10 (hand-built): Testland holds Valdoria North-East, has colonised Arvelia,
  // and the three island minors are at 60 with it: 9 of 12 votes.
  it('FR-300 a game won by the Council says "The Council of Governors chose Testland: 9 of 12 votes." under the date line', () => {
    let s = transferProvince(transferProvince(continent('world'), NE2, N1), ARVELIA_P, N1);
    s = { ...s, minorNations: s.minorNations.map((m) => (m.id === 'minor-1' ? { ...m, colonyOf: N1 } : m)) };
    s = ['minor-2', 'minor-3', 'minor-4'].reduce((acc, minorId) => setPair(acc, minorId, N1, { points: 60 }), { ...s, turn: 10, year: 1817 });
    const over = resolveTurn(s, {}, s.seed).state;
    expect(over.gameOver).toMatchObject({ reason: 'council', winnerId: N1 });
    show(over);
    render(<GameOverModal />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(text(within(dialog).getByTestId('game-over-date'))).toBe('The game ended after Summer 1817 (turn 10).');
    const line = within(dialog).getByTestId('game-over-council');
    expect(text(line)).toBe('The Council of Governors chose Testland: 9 of 12 votes.');
    // Under the date line, before the score table
    const date = within(dialog).getByTestId('game-over-date');
    expect(date.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.compareDocumentPosition(within(dialog).getByRole('table', { name: 'Final scores' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(dialog).getAllByTestId(/^final-score-/)).toHaveLength(2);
    expect(within(dialog).queryByTestId('game-over-conquest')).toBeNull();
  });

  // FR-415: a game another nation won begins with "Defeat:" (audit diplomacy-council-10: the word never appeared)
  it('FR-415 Valdoria won the Council: the screen begins "Defeat: Valdoria won the Council of Governors.", before the date line', () => {
    let s = transferProvince(transferProvince(continent('world'), NE1, N2), ARVELIA_P, N2);
    s = { ...s, minorNations: s.minorNations.map((m) => (m.id === 'minor-1' ? { ...m, colonyOf: N2 } : m)) };
    s = ['minor-2', 'minor-3', 'minor-4'].reduce((acc, minorId) => setPair(acc, minorId, N2, { points: 60 }), { ...s, turn: 10, year: 1817 });
    const over = resolveTurn(s, {}, s.seed).state;
    expect(over.gameOver).toMatchObject({ reason: 'council', winnerId: N2 });
    show(over);
    render(<GameOverModal />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    const first = within(dialog).getByTestId('game-over-outcome');
    expect(text(first)).toBe('Defeat: Valdoria won the Council of Governors.');
    // The first thing under the title
    expect(dialog.querySelector('p')).toBe(first);
    expect(text(within(dialog).getByTestId('game-over-council'))).toBe('The Council of Governors chose Valdoria: 9 of 12 votes.');
  });

  it('FR-415 Valdoria won by conquest: "Defeat: Valdoria won by conquest."', () => {
    show({ ...continent('world'), gameOver: { turn: 12, year: 1818, scores: [], reason: 'conquest', winnerId: N2 } });
    render(<GameOverModal />);
    expect(text(screen.getByTestId('game-over-outcome'))).toBe('Defeat: Valdoria won by conquest.');
  });

  it('FR-415 our win and a turn-limit end have no defeat line (a turn-limit end is decided on the scores shown)', () => {
    show({ ...continent('world'), gameOver: { turn: 12, year: 1818, scores: [], reason: 'conquest', winnerId: N1 } });
    const { unmount } = render(<GameOverModal />);
    expect(screen.queryByTestId('game-over-outcome')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Game over' }).textContent).not.toMatch(/Defeat/);
    unmount();
    show(finished());
    render(<GameOverModal />);
    expect(screen.queryByTestId('game-over-outcome')).toBeNull();
  });

  // FR-502: the default continent now ends at its final Council. Use a recorded conquest to exercise the other outcome.
  it('FR-300 a turn-limit end and a conquest have no Council line', () => {
    show(finished());
    const { unmount } = render(<GameOverModal />);
    expect(screen.queryByTestId('game-over-council')).toBeNull();
    unmount();
    show({ ...continent('world'), gameOver: { turn: 40, year: 1824, scores: [], reason: 'conquest', winnerId: N1 } });
    render(<GameOverModal />);
    expect(text(screen.getByTestId('game-over-date'))).toBe('The game ended after Winter 1824 (turn 40).');
    expect(screen.queryByTestId('game-over-council')).toBeNull();
  });

  it('FR-076 FR-544 shows the recorded scores in Final Scores, the HUD and the Nation panel after game over', () => {
    const over = finished();
    const recorded = over.gameOver!.scores.find(s => s.nationId === N1)!;
    // Model a save whose scores were recorded under different rules. Recalculating would put us first.
    const state = setTreasury(over, N1, 999999);
    expect(scoreTable(state)[0].nationId).toBe(N1);
    show(state);
    render(<><GameOverModal /><TopBar /><HUD /></>);
    expect(text(within(screen.getByTestId(`final-score-${N1}`)).getByTestId('total'))).toBe(String(recorded.total));

    fireEvent.click(screen.getByRole('button', { name: 'Back to the map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }));
    for (const score of over.gameOver!.scores) {
      expect.soft(text(within(screen.getByTestId(`score-row-${score.nationId}`)).getByTestId('total'))).toBe(String(score.total));
    }
    expect.soft(text(screen.getByTestId('score-rank'))).toBe('2nd of 2');
    expect.soft(text(screen.getByTestId('hud-score'))).toBe(`Score: ${recorded.total}`);
    const treasuryPoints = `Treasury ${recorded.points.treasury}`;
    expect.soft(text(screen.getByTestId('nation-score-parts'))).toContain(treasuryPoints);
    fireEvent.focus(screen.getByTestId('hud-score'));
    expect(text(screen.getByRole('tooltip'))).toContain(treasuryPoints);
  });

  it('FR-076 can be closed to see the map and reopened from the HUD', () => {
    show(finished());
    render(<><GameOverModal /><ActionButtons /></>);

    fireEvent.click(screen.getByRole('button', { name: 'Back to the map' }));
    expect(screen.queryByRole('dialog', { name: 'Game over' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Final scores/ }));
    expect(screen.getByRole('dialog', { name: 'Game over' })).toBeTruthy();
  });

  it('FR-076 the Advance Turn button is enabled during the game and disabled after game over', () => {
    show(game());
    // FR-1308: Advance Turn sits at the foot of the right pane
    const { rerender } = render(<><ActionButtons /><EndTurnButton /></>);
    expect((screen.getByRole('button', { name: /Advance Turn/ }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByRole('button', { name: /Final scores/ })).toBeNull();

    act(() => show(finished()));
    rerender(<><ActionButtons /><EndTurnButton /></>);
    expect((screen.getByRole('button', { name: /Advance Turn/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('FR-110 (f) no act() warning in the M3 UI tests', () => {
  it("FR-110 (f) the check recognises React's act() warning and ignores other errors", () => {
    const spy = vi.fn<typeof console.error>();
    spy('An update to %s inside a test was not wrapped in act(...).', 'HUD');
    spy('Warning: something else');
    expect(actWarnings(spy as never)).toEqual(['An update to %s inside a test was not wrapped in act(...). HUD']);
  });
});
