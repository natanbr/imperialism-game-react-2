// @vitest-environment jsdom
// M12b (NR-034), task T2: the top bar (docs/specs/hud.md section 2a). FR-466 its content, left to right: the nation, the
// turn block, the cash with last turn's change, then the hint (FR-1405); its buttons moved to the side pane (FR-1400 to
// FR-1402, tested here too: what the bar held is still there). FR-477 "nothing lost". FR-1409 New game's question.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { EndTurnButton } from '@/components/HUD/EndTurnButton';
import { TopBar } from '@/components/HUD/TopBar';
import { HUD } from '@/components/HUD';
import { leftInWindow, scoreParts } from '@/components/HUD/hudView';
import Home from '@/page';
import { useGameStore } from '@/store/rootStore';
import type { TurnReport } from '@/store/gameSlice';
import { HOW_TO_PLAY_SEEN_KEY } from '@/store/persistence';
import { newGame, ordinal, resolveTurn, scoreOf, scoreTable } from '@/engine';
import { money } from '@/components/gameText';
import { START_TREASURY } from '@/engine/world/startWorld';
import { DEMO_START } from '@/engine/world/demoStart';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { emptyWarehouse, N1, N2, setPair, setTreasury, withoutFreight } from '../engine/fixtures';
import { continent } from '../engine/armyFixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';
import { chooseEntry, PaneRows } from './pane';

/** M18a review finding 3: what the question says about Start Demo game, on screen. */
const DEMO_NOTE = "Demo: more cash and troops, and a dashboard of every nation's numbers.";

// The page test renders Home; the map is not under test here
vi.mock('@/components/MapView', () => ({ MapView: () => null }));

failOnActWarnings();

beforeEach(() => {
  // FR-430: this browser has seen "How to play", so Home does not open it
  window.localStorage.setItem(HOW_TO_PLAY_SEEN_KEY, '1');
});

afterEach(() => {
  window.localStorage.clear();
});

const ROOT = join(__dirname, '..', '..');
const GLOBALS = () => readFileSync(join(ROOT, 'src/app/globals.css'), 'utf8');
const MODULE = () => readFileSync(join(ROOT, 'src/app/components/HUD/TopBar.module.css'), 'utf8');

/** The text of a `@media (<query>) {` block, to its closing brace at the line start. */
function mediaBlock(css: string, query: string): string {
  const at = css.indexOf(`@media (${query}) {`);
  expect(at, query).toBeGreaterThanOrEqual(0);
  return css.slice(at, css.indexOf('\n}', at));
}
/** The declarations of the first `<selector> {` rule in `css`. */
function rule(css: string, selector: string): string {
  const at = css.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
}

function show(state: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...ui });
}

const report = (turn: number, treasuries?: TurnReport['treasuries']): TurnReport => ({ turn, year: 1815, events: [], treasuries });
const gameOver = (): GameState => resolveTurn({ ...newGame({ seed: 1, world: 'continent' }), turnLimit: 1 }, {}, 1).state;

// FR-1400 to FR-1402: the bar's buttons moved to the side pane, in the original's order
const VIEWS = ['Tactical map', 'Technology', 'Game', 'Help'];
const SCREENS = ['Transportation of Commodities', 'City', 'Open Market', 'Diplomacy'];

it('FR-605 the named treasury group exposes signed live cash independently of the previous settlement', () => {
  const game = setTreasury(continent(), N1, -25);
  game.nations[0] = { ...game.nations[0], creditAccount: { limit: 200, saleReceipts: [] } };
  show(game, { eventLog: [report(1, { [N1]: { start: 76, end: -25 } })] });
  render(<TopBar />);
  const treasury = screen.getByRole('group', { name: 'Treasury' });
  expect(text(treasury.querySelector('.nation-stats')!)).toBe('Cash: -$25');
  act(() => {
    // Coal (barred before a consulate) -> Wool, a $100 bid a Great Power may fill.
    expect(useGameStore.getState().submitOrder({ kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Wool, amount: 1 })).toEqual({ ok: true });
  });
  expect(text(treasury.querySelector('.nation-stats')!)).toBe('Cash: -$125');
  expect(text(within(treasury).getByTestId('cash-change'))).toBe('-$101 last turn');
});

describe('FR-466 FR-1405 the top bar: nation, turn, cash, then the hint', () => {
  it('FR-466 left to right: the nation (swatch, name), the turn block, the cash block, then the hint; no button', () => {
    show(continent());
    render(<TopBar />);
    const blocks = [...screen.getByTestId('topbar-status').children];
    expect(blocks.map((b) => b.getAttribute('data-testid'))).toEqual(['topbar-nation', 'topbar-turn', 'topbar-cash']);
    const [nation, turn, cash] = blocks;
    // The flag first (FR-564), then the name in the kept h2 .hud-title
    expect(nation.firstElementChild?.getAttribute('data-testid')).toBe('nation-flag');
    const title = within(nation as HTMLElement).getByRole('heading', { level: 2 });
    expect(title.classList.contains('hud-title')).toBe(true);
    expect(text(title)).toBe('Testland');
    // Turn and date; cash, then (from turn 2) its change. FR-568: the next Council, the score and its rank are in Stats
    expect([...turn.children].map((c) => c.getAttribute('data-testid'))).toEqual(['turn-indicator']);
    expect([...cash.children].map((c) => c.className)).toEqual(['nation-stats']);
    const bar = screen.getByTestId('topbar');
    expect(bar.lastElementChild).toBe(screen.getByTestId('hover-hint'));
    expect(within(bar).queryAllByRole('button')).toEqual([]);
  });

  // FR-506: date alone -> threshold first, so the winning count stays visible when the bar truncates a long date.
  it('FR-466 turn 1: "Turn: 1 of 40 Spring 1815", "Next Council: turn 10 (Summer 1817)", "Cash: $10,000" with no change line, the score and its rank', () => {
    const s = continent();
    expect(s.nations.find((n) => n.id === N1)!.treasury).toBe(10000);
    show(s);
    render(<><TopBar /><PaneRows /></>);
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Turn: 1 of 40 Spring 1815');
    chooseEntry('Status');
    expect(text(screen.getByTestId('next-council'))).toBe('7 of 12 votes wins · Council: turn 10 (Summer 1817). This threshold applies at any meeting. At the last meeting (turn 40) a free minor votes unless it is at war with both nominees, and the nominee with more votes wins (equal votes: higher standing).');
    expect(text(screen.getByTestId('topbar-cash').querySelector('.nation-stats')!)).toBe('Cash: $10,000');
    expect(screen.queryByTestId('cash-change')).toBeNull();
    const table = scoreTable(s);
    expect(table).toHaveLength(2);
    const at = table.findIndex((row) => row.nationId === N1);
    expect(text(screen.getByTestId('hud-score'))).toBe(`Score: ${table[at].total}`);
    expect(text(screen.getByTestId('score-rank'))).toBe(`${ordinal(at + 1)} of 2`);
  });

  it('FR-466 from turn 2 the cash shows last turn\'s change from the last report: "-$100 last turn", "+$1,250 last turn", "$0 last turn"', () => {
    const s = { ...continent(), turn: 2 };
    show(s, { eventLog: [report(1, { [N1]: { start: 10000, end: 9900 }, [N2]: { start: 10000, end: 12000 } })] });
    render(<TopBar />);
    expect(text(screen.getByTestId('cash-change'))).toBe('-$100 last turn');
    // In the cash block, after the cash line; never inside .nation-stats, whose text the e2e suite reads as the cash
    const cash = screen.getByTestId('topbar-cash');
    expect([...cash.children].map((c) => c.getAttribute('data-testid') ?? c.className)).toEqual(['nation-stats', 'cash-change']);

    act(() => useGameStore.setState({ eventLog: [report(1, { [N1]: { start: 9000, end: 10250 } })] }));
    expect(text(screen.getByTestId('cash-change'))).toBe('+$1,250 last turn');

    act(() => useGameStore.setState({ eventLog: [report(1, { [N1]: { start: 9000, end: 9000 } })] }));
    expect(text(screen.getByTestId('cash-change'))).toBe('$0 last turn');

    // A report made by hand carries no treasuries (TurnReport): no line
    act(() => useGameStore.setState({ eventLog: [report(1)] }));
    expect(screen.queryByTestId('cash-change')).toBeNull();
  });

  it("FR-466 after a real End Turn the change is the report's end minus its start, and the cash line is that end", () => {
    show(continent());
    render(<TopBar />);
    act(() => useGameStore.getState().advanceTurn());
    const { treasuries } = useGameStore.getState().eventLog.at(-1)!;
    const { start, end } = treasuries![N1];
    const change = end - start;
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Turn: 2 of 40 Summer 1815');
    expect(text(screen.getByTestId('cash-change'))).toBe(`${change > 0 ? '+' : ''}${money(change)} last turn`);
    expect(text(screen.getByTestId('topbar-cash').querySelector('.nation-stats')!)).toBe(`Cash: ${money(end)}`);
  });

  it('FR-466 the rank follows the score: Testland the richer "1st of 2"; Valdoria made the richer, "2nd of 2"', () => {
    const ahead = setTreasury(setTreasury(continent(), N1, 100000), N2, 0);
    expect(scoreTable(ahead)[0].nationId).toBe(N1);
    show(ahead);
    render(<><TopBar /><PaneRows /></>);
    chooseEntry('Status');
    expect(text(screen.getByTestId('score-rank'))).toBe('1st of 2');

    const behind = setTreasury(setTreasury(continent(), N1, 0), N2, 100000);
    expect(scoreTable(behind)[1].nationId).toBe(N1);
    act(() => show(behind));
    expect(text(screen.getByTestId('score-rank'))).toBe('2nd of 2');
  });

  it('FR-466 FR-075 FR-1308 at game over: the game-over turn text, no Council line, Final scores in the Game menu; the HUD\'s Advance Turn is disabled', () => {
    // The game-over screen closed (Back to the map), so Final scores has something to bring back
    show(gameOver(), { isGameOverHidden: true });
    render(<><TopBar /><PaneRows /><EndTurnButton /></>);
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Game over after turn 1 of 1 Spring 1815');
    expect(screen.queryByTestId('next-council')).toBeNull();
    expect((screen.getByRole('button', { name: 'Advance Turn' }) as HTMLButtonElement).disabled).toBe(true);
    chooseEntry('Final scores');
    expect(useGameStore.getState().isGameOverHidden).toBe(false);
  });

  it("FR-466 FR-086 FR-1308 the bar has no primary button: Advance Turn, the page's one, is the HUD's last element", () => {
    show(continent());
    render(<Home />);
    expect(screen.getByTestId('topbar').querySelectorAll('.btn-primary')).toHaveLength(0);
    const advance = screen.getAllByRole('button', { name: /Advance Turn/ });
    expect(advance).toHaveLength(1);
    const pane = document.querySelector('.hud-container') as HTMLElement;
    expect(pane.lastElementChild).toBe(advance[0]);
    expect(advance[0].classList.contains('btn-primary')).toBe(true);
  });
});

describe('FR-467 the fit rules jsdom can read (the boxes: e2e/m13-hud.spec.ts)', () => {
  it('FR-467 below 700 px the nation name and the "Turn:", "Cash:", "Score:" prefixes are hidden from sight only: the text stays', () => {
    show(continent());
    render(<TopBar />);
    const hidden = [...screen.getByTestId('topbar').querySelectorAll('.topbar-wide-only')];
    expect(hidden.map((el) => text(el))).toEqual(['Testland', 'Turn:', 'Cash:']);
    expect(hidden[0]).toBe(screen.getByTestId('topbar-nation'));
    // The texts the e2e suite reads stay whole in the DOM
    expect(screen.getByTestId('turn-indicator').textContent).toContain('Turn: 1 of 40');
    expect(screen.getByTestId('topbar-cash').querySelector('.nation-stats')!.textContent).toBe('Cash: $10,000');
    expect(mediaBlock(GLOBALS(), 'max-width: 699.98px')).toMatch(/\.topbar-wide-only \{[^}]*clip-path: inset\(50%\);/);
  });
});

describe("FR-477 FR-1401 FR-1402 nothing lost: the pane's rows hold what the bar held", () => {
  it('FR-1400 four view buttons, then four screens, each a picture with its name for assistive technology and a tooltip', () => {
    show(continent());
    render(<PaneRows />);
    const names = (id: string) => within(screen.getByTestId(id)).getAllByRole('button').map(text);
    expect([names('pane-views'), names('pane-screens')]).toEqual([VIEWS, SCREENS]);
    for (const name of [...VIEWS, ...SCREENS]) {
      const button = screen.getByRole('button', { name });
      expect(button.classList.contains('pane-button'), name).toBe(true);
      expect(button.getAttribute('title'), name).toBeTruthy();
    }
    // The name is hidden from sight only
    expect(rule(GLOBALS(), '.pane-button-label')).toMatch(/clip-path: inset\(50%\);/);
  });

  it('FR-1402 each screen button opens its screen; FR-1401 the menus hold the rest: New game, About; Deal Book, Status, Warehouse, Capital', () => {
    show(continent());
    render(<PaneRows />);
    const flags: [string, keyof ReturnType<typeof useGameStore.getState>][] = [
      ['Transportation of Commodities', 'isTransportAllocationOpen'],
      ['City', 'isCityOpen'],
      ['Open Market', 'isMarketOpen'],
      ['Diplomacy', 'isDiplomacyOpen'],
    ];
    for (const [name, flag] of flags) {
      expect(useGameStore.getState()[flag], name).toBe(false);
      fireEvent.click(screen.getByRole('button', { name }));
      expect(useGameStore.getState()[flag], name).toBe(true);
    }
    for (const [name, flag] of [['Warehouse', 'isWarehouseOpen'], ['Capital', 'isCapitalOpen'], ['Deal Book', 'isDealBookOpen']] as const) {
      chooseEntry(name);
      expect(useGameStore.getState()[flag], name).toBe(true);
    }
    chooseEntry('About');
    fireEvent.click(within(screen.getByRole('dialog', { name: 'About' })).getByRole('button', { name: 'Close about' }));
    chooseEntry('New game');
    expect(screen.getByRole('group', { name: 'Confirm new game' })).toBeTruthy();
  });

  it('FR-1405 the hint at the bar\'s right says what the pointer or the focus is on, a refusal\'s reason included, and empties off it', () => {
    show(continent());
    render(<><TopBar /><PaneRows /><button aria-disabled="true" title="Sleep: no unit selected">Sleep</button><p>plain</p></>);
    const hint = () => text(screen.getByTestId('hover-hint'));
    expect(hint()).toBe('');
    fireEvent.pointerOver(screen.getByRole('button', { name: 'Technology' }));
    expect(hint()).toBe('Technology: invest in new inventions');
    fireEvent.pointerOver(screen.getByRole('button', { name: 'Sleep' }));
    expect(hint()).toBe('Sleep: no unit selected');
    fireEvent.pointerOver(screen.getByText('plain'));
    expect(hint()).toBe('');
    fireEvent.focusIn(screen.getByRole('button', { name: 'Diplomacy' }));
    expect(hint()).toMatch(/^Diplomacy: /);
  });
});

describe('FR-1409 New game asks on a card', () => {
  it('FR-1409 FR-109 FR-111 New game opens the question as a card, the focus on the card; Keep playing, × and Escape close it, the focus back on Game', () => {
    show(continent());
    render(<PaneRows />);
    const game = chooseEntry('New game');
    const card = screen.getByRole('dialog', { name: 'New game' });
    const panel = within(card).getByRole('group', { name: 'Confirm new game' });
    // FR-1300: the one banner, its picture and its ×
    expect(within(card).getByTestId('popup-banner').querySelector('img')?.getAttribute('data-art')).toBe('ui/new-game.png');
    expect(document.activeElement).toBe(card);
    // FR-595 old -> new: warning/actions/Demo note -> warning, staged fields, Start/Keep/Demo and the same note.
    expect(text(panel).startsWith('Start a new game? This game will be lost. ')).toBe(true);
    expect(within(panel).getAllByRole('combobox')).toEqual([
      // FR-813: "You play" before Difficulty
      within(panel).getByLabelText('Map'), within(panel).getByLabelText('You play'), within(panel).getByLabelText('Difficulty'),
    ]);
    // FR-1149 (J3): the staged Original world shows its Seed field, so no "Set replay seed" disclosure (Continent still has it)
    expect(within(panel).getAllByRole('button').map(text)).toEqual(['Start new game', 'Keep playing', 'Start Demo game']);
    expect(text(panel).endsWith(DEMO_NOTE)).toBe(true);
    fireEvent.click(within(panel).getByRole('button', { name: 'Keep playing' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(game);

    chooseEntry('New game');
    fireEvent.click(screen.getByRole('button', { name: 'Close new game' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    chooseEntry('New game');
    // fireEvent returns false when the key was taken, so the map's Escape does not also drop the selection
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Escape' })).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(game);
  });

  it('FR-480 a menu opens under its button: its left edge at the button\'s, kept 8 px inside the window', () => {
    expect(leftInWindow(268, 272, 800)).toBe(268);
    expect(leftInWindow(1100, 272, 1280)).toBe(1280 - 8 - 272);
    expect(leftInWindow(-20, 272, 390)).toBe(8);
    // A window narrower than the panel: the left margin wins (the panel's max-width is the window less 16 px)
    expect(leftInWindow(100, 400, 300)).toBe(8);
  });

  it('FR-480 FR-109 Start new game goes back to turn 1 and closes the question', () => {
    show(continent());
    render(<><TopBar /><PaneRows /></>);
    act(() => useGameStore.getState().advanceTurn());
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Turn: 2 of 40 Summer 1815');
    chooseEntry('New game');
    fireEvent.click(within(screen.getByRole('group', { name: 'Confirm new game' })).getByRole('button', { name: 'Start new game' }));
    expect(useGameStore.getState().game.turn).toBe(1);
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Turn: 1 of 41 Spring 1815'); // T5 (FR-1291): New game lasts 41 turns
    expect(screen.queryByRole('group', { name: 'Confirm new game' })).toBeNull();
    expect(useGameStore.getState().game.difficulty).toBe('normal');
  });

  it('FR-561 Start Demo game starts a Demo game on turn 1: the HUD shows the Demo cash and the question closes', () => {
    show(continent());
    render(<><TopBar /><PaneRows /></>);
    act(() => useGameStore.getState().advanceTurn());
    chooseEntry('New game');
    fireEvent.click(within(screen.getByRole('group', { name: 'Confirm new game' })).getByRole('button', { name: 'Start Demo game' }));
    const { game, activeNationId } = useGameStore.getState();
    expect(game.turn).toBe(1);
    expect(game.difficulty).toBe('demo');
    const cash = game.nations.find(n => n.id === activeNationId)!.treasury;
    expect(cash).toBe(START_TREASURY * DEMO_START.cashMultiplier);
    expect(text(screen.getByTestId('topbar-cash'))).toContain(money(cash));
    expect(screen.queryByRole('group', { name: 'Confirm new game' })).toBeNull();
  });

  // M18a review finding 3: a title is a mouse-only tooltip, so touch and keyboard users never saw what Demo gives
  it('FR-561 Start Demo game has a visible description in the question, which is also its accessible description', () => {
    show(continent());
    render(<><TopBar /><PaneRows /></>);
    chooseEntry('New game');
    const panel = screen.getByRole('group', { name: 'Confirm new game' });
    const demo = within(panel).getByRole('button', { name: 'Start Demo game' });
    const note = document.getElementById(demo.getAttribute('aria-describedby') ?? '');
    expect(note).not.toBeNull();
    expect(panel.contains(note)).toBe(true);
    expect(note!.hidden).toBe(false);
    expect(text(note!)).toBe(DEMO_NOTE);
    expect(demo.hasAttribute('title')).toBe(false);
  });

  it('FR-480 CSS: a menu is fixed over the pane\'s sticky order buttons; the bar lies above the pane and under the dialogs (60)', () => {
    const menu = rule(GLOBALS(), '.help-menu');
    expect(menu).toMatch(/position: fixed;/);
    expect(Number(/z-index: (\d+);/.exec(menu)?.[1])).toBeGreaterThan(1);
    const z = Number(/z-index: (\d+);/.exec(rule(MODULE(), '.bar'))?.[1]);
    expect(z).toBeGreaterThan(20);
    expect(z).toBeLessThan(60);
    // The pane stays at 10
    expect(rule(GLOBALS(), '.hud-container')).toMatch(/z-index: 10;/);
  });
});

describe('M12b review: what hangs from the bar, and keyboard use (A11Y-2, A11Y-4, A11Y-5, NL-3)', () => {
  it('FR-467 the Council line and the nation name carry their full text as a title, so a line cut by an ellipsis can be read whole (A11Y-5)', () => {
    show(continent());
    render(<><TopBar /><PaneRows /></>);
    chooseEntry('Status');
    const council = screen.getByTestId('next-council');
    expect(council.getAttribute('title')).toBe('7 of 12 votes wins · Council: turn 10 (Summer 1817). This threshold applies at any meeting. At the last meeting (turn 40) a free minor votes unless it is at war with both nominees, and the nominee with more votes wins (equal votes: higher standing).');
    expect(council.getAttribute('title')).toBe(text(council));
    const title = document.querySelector('.hud-title')!;
    expect(title.getAttribute('title')).toBe('Testland');
  });

  it('FR-474 FR-404 the bar\'s score parts and the Nation group\'s are one list (scoreParts)', () => {
    const s = continent();
    show(s);
    expect(scoreParts(scoreOf(s, N1).points).map(([name]) => name)).toEqual(['Treasury', 'Industry', 'Development', 'Work in progress']);
    render(<HUD />);
    chooseEntry('Status');
    act(() => screen.getByTestId('hud-score').focus());
    const popover = [...screen.getByTestId('score-parts').children].map(text);
    const list = within(screen.getByTestId('nation-score-parts')).getAllByRole('listitem').map(text);
    const expected = scoreParts(scoreOf(s, N1).points).map(([name, points]) => `${name} ${points}`);
    expect(list).toEqual(expected);
    expect(popover).toEqual([...expected, 'Investments count at their price until they are done.']);
  });
});

// M12b T4 (the gate): FR-477's verify asks for one test of the whole page; T2 and T3 each tested their share (the bar's
// above, the pane's in tests/ui/hudGroups.test.tsx), so this one renders Home with both and finds every M12 HUD part once.
// Final scores exists only at game over: "FR-466 FR-075 at game over" above finds it right before Advance Turn.
describe('FR-477 nothing lost: the whole page', () => {
  it('FR-477 Home with all groups open, a war, idle civilians, short food and cash, a failed save, a selected tile, a refusal and a turn of news: every M12 HUD line and control is there once, none hidden', () => {
    show(continent());
    act(() => useGameStore.getState().advanceTurn());
    let g = setTreasury(useGameStore.getState().game, N1, 0);
    g = setPair(g, N1, N2, { war: { aggressors: [N2], since: 2 } });
    // FR-616: stop Fish deliveries as well as emptying stock to trigger the food warning.
    g = emptyWarehouse(withoutFreight(g, N1), N1);
    const capital = g.map.tiles.flat().find((t) => t.cityId === g.nations[0].cities[0])!;
    useGameStore.setState({ game: g, selectedTileId: capital.id });
    act(() => void useGameStore.getState().submitOrder({ kind: 'moveWorker', nationId: N1, workerId: capital.workers[0].id, toTileId: '0-0' }));
    expect(useGameStore.getState().lastRejection).not.toBeNull();
    // The page's autosave writes at once; a browser that refuses every write makes it say Not saved (FR-363)
    const refuse = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    render(<Home />);
    refuse.mockRestore();
    expect(useGameStore.getState().saveFailed).toBe(true);
    // FR-1309: the selected tile is the Orders tab's; the alerts, news and groups the Help tab's
    for (const id of ['tile-info', 'tile-terrain', 'tile-owner', 'tile-province']) expect(screen.getAllByTestId(id), id).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Close tile info' })).toHaveLength(1);
    fireEvent.click(screen.getByTestId('hud-tab-help'));
    for (const name of ['Nation', /^Work in progress \(\d+\)$/, 'Details for bug reports']) {
      const button = screen.getByRole('button', { name });
      fireEvent.click(button);
      expect(button.getAttribute('aria-expanded')).toBe('true');
    }
    // FR-568: the score, the standing, the Council and the score table are in the Stats dialog
    chooseEntry('Status');

    const ids = [
      // the top bar
      'topbar', 'turn-indicator', 'next-council', 'hud-score', 'score-rank', 'cash-change',
      // the pane's Help tab: the alerts, the news
      'not-saved', 'food-warning', 'upkeep-warning', 'at-war', 'idle-civilians',
      'news-panel', 'news-list',
      // the groups and the Stats dialog
      'council-projection', 'nation-score-parts', 'score-table', `score-row-${N1}`, `score-row-${N2}`, 'upkeep-forecast', 'treasury-last-turn',
    ];
    for (const id of ids) {
      expect(screen.getAllByTestId(id), id).toHaveLength(1);
      expect(screen.getByTestId(id).closest('[hidden]'), `${id} hidden`).toBeNull();
    }
    for (const selector of ['.hud-title', '.turn-date', '.nation-stats', '.hud-debug-section']) {
      expect(document.querySelectorAll(selector), selector).toHaveLength(1);
    }
    expect(text(document.querySelector('.hud-title') as HTMLElement)).toBe('Testland');
    expect(text(screen.getByTestId('turn-indicator'))).toBe('Turn: 2 of 40 Summer 1815');
    expect(text(document.querySelector('.nation-stats') as HTMLElement)).toBe('Cash: $0');
    expect(screen.getByRole('heading', { name: /^News from last turn \(turn 1, Spring 1815\)$/ })).toBeTruthy();
    const details = text(document.querySelector('.hud-debug-section') as HTMLElement);
    expect(details).toContain(`Tile: ${capital.x},${capital.y} (id ${capital.id})`);
    expect(details).toContain(`Seed: ${g.seed}`);
    // Every control, once: the views, the zoom steps and Center, the screens and Advance Turn
    for (const name of [...VIEWS, 'Zoom in', 'Zoom out', 'Center', ...SCREENS, 'Advance Turn']) expect(screen.getAllByRole('button', { name }), name).toHaveLength(1);
    // The score's parts on focus (FR-404) and New game's question (FR-109)
    act(() => screen.getByTestId('hud-score').focus());
    expect(screen.getAllByTestId('score-parts')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close status' }));
    chooseEntry('New game');
    expect(screen.getAllByRole('group', { name: 'Confirm new game' })).toHaveLength(1);
  });
});
