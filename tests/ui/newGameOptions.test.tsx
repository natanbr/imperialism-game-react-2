// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TopBar } from '@/components/HUD/TopBar';
import { GameOverModal } from '@/components/GameOverModal';
import { newGame } from '@/engine';
import { startNewGameOnCapital } from '@/hooks/mapActions';
import { APP_WORLD, NEW_GAME_WORLD } from '@/store/gameSlice';
import { createGameStore, useGameStore } from '@/store/rootStore';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

function openOptions() {
  const initial = useGameStore.getInitialState();
  const running = newGame({ seed: 73, world: 'two-islands' });
  const start = vi.fn(initial.startNewGame);
  useGameStore.setState({ ...initial, game: running, startNewGame: start });
  render(<TopBar />);
  const toggle = screen.getByRole('button', { name: 'New game' });
  fireEvent.click(toggle);
  const panel = screen.getByRole('group', { name: 'Confirm new game' });
  const form = within(panel);
  function choose(name: RegExp, choice: string) {
    const field = form.getByRole('combobox', { name });
    const option = within(field).getByRole<HTMLOptionElement>('option', { name: choice });
    fireEvent.change(field, { target: { value: option.value } });
  }
  return { running, start, toggle, panel, form, choose };
}

// FR-924 (D1) replaces FR-595's "Offer only Normal and Demo": Easy and Hard are offered too, Normal stays staged first.
// FR-1149 (J3) replaces FR-595's default map, old -> new: Continent staged first among three maps -> Original world staged
// first among four. Continent, picked, is then FR-595's old default exactly (pinned to it below).
it('FR-595 FR-924 FR-1149 defaults to Original world/Normal, offers the four maps and the difficulties Easy, Normal, Hard and Demo, and draws the empty seed at Start', () => {
  const { running, start, form, choose } = openOptions();
  const map = form.getByRole('combobox', { name: 'Map' });
  const difficulty = form.getByRole('combobox', { name: 'Difficulty' });
  const choices = (field: HTMLElement) => within(field).getAllByRole('option').map(el => el.textContent);
  expect(choices(map)).toEqual(['Original world', 'Continent', 'Two islands', 'Random']);
  expect(choices(difficulty)).toEqual(['Easy', 'Normal', 'Hard', 'Demo']);
  expect(within(map).getByRole('option', { selected: true }).textContent).toBe('Original world');
  expect(within(difficulty).getByRole('option', { selected: true }).textContent).toBe('Normal');
  expect(form.queryByLabelText(/length|turn limit/i)).toBeNull();
  choose(/^Map$/, 'Continent');
  expect(form.queryByRole('textbox', { name: /seed/i })).toBeNull();
  expect(form.queryByRole('combobox', { name: /size/i })).toBeNull();
  const draw = vi.spyOn(Math, 'random').mockReturnValue(0.5);
  try {
    choose(/^Map$/, 'Random');
    const size = form.getByRole('combobox', { name: /size/i });
    expect(choices(size)).toEqual(['Standard', 'Large']);
    expect(within(size).getByRole('option', { selected: true }).textContent).toBe('Standard');
    expect(form.getByRole<HTMLInputElement>('textbox', { name: /seed/i }).value).toBe('');
    choose(/size/i, 'Large');
    fireEvent.change(form.getByRole('textbox', { name: /seed/i }), { target: { value: 'Brete' } });
    choose(/^Map$/, 'Continent');
    expect(form.queryByRole('textbox', { name: /seed/i })).toBeNull();
    expect(form.queryByRole('combobox', { name: /size/i })).toBeNull();
    expect(useGameStore.getState().game).toBe(running);
    expect(start).not.toHaveBeenCalled();
    expect(draw).not.toHaveBeenCalled();
    fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]?.seed).toBeUndefined();
    expect(start.mock.calls[0][0]?.randomMapSize).toBeUndefined();
    expect(draw).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().game).toMatchObject({ worldId: 'continent', difficulty: 'normal', turnLimit: 41 }); // T5 (FR-1291)
  } finally {
    draw.mockRestore();
  }
});

it.each([
  ['Start new game', 'Demo', 'demo'],
  ['Start Demo game', 'Normal', 'demo'],
  ['Start new game', 'Normal', 'normal'],
  // FR-924: Easy and Hard start as Normal does, with the level saved; Start Demo game is always Demo
  ['Start new game', 'Easy', 'easy'],
  ['Start new game', 'Hard', 'hard'],
  ['Start Demo game', 'Hard', 'demo'],
])('FR-595 FR-924 %s with %s staged sends the parsed word and Random/Large to the store exactly once', (button, level, expected) => {
  const { running, start, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  choose(/size/i, 'Large');
  fireEvent.change(form.getByRole('textbox', { name: /seed/i }), { target: { value: '  Brete  ' } });
  choose(/^Difficulty$/, level);
  expect(useGameStore.getState().game).toBe(running);
  expect(start).not.toHaveBeenCalled();
  fireEvent.click(form.getByRole('button', { name: button }));
  expect(start).toHaveBeenCalledTimes(1);
  expect(start.mock.calls[0][0]).toMatchObject({ world: 'random', randomMapSize: 'large', seed: 2813929771, difficulty: expected });
  expect(useGameStore.getState().game).toMatchObject({ worldId: 'random', randomMapSize: 'large', seed: 2813929771, difficulty: expected });
  expect(screen.queryByRole('group', { name: 'Confirm new game' })).toBeNull();
});

it('FR-588 FR-595 invalid input has an inline accessible error, blocks both starts and clears when a valid decimal is entered', () => {
  const { running, start, panel, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  const seed = form.getByRole('textbox', { name: /seed/i });
  const buttons = ['Start new game', 'Start Demo game'].map(name => form.getByRole<HTMLButtonElement>('button', { name }));
  for (const invalid of ['4294967296', 'sea!']) {
    fireEvent.change(seed, { target: { value: invalid } });
    expect(seed.getAttribute('aria-invalid')).toBe('true');
    const described = (seed.getAttribute('aria-describedby') ?? '').split(/\s+/).map(id => document.getElementById(id));
    const error = form.getByText(/4294967295.*at least one letter/i);
    expect(panel.contains(error) && !error.hidden).toBe(true);
    expect(described).toContain(error);
    for (const button of buttons) {
      expect(button.disabled).toBe(true);
      fireEvent.click(button);
    }
  }
  expect(start).not.toHaveBeenCalled();
  expect(useGameStore.getState().game).toBe(running);
  fireEvent.change(seed, { target: { value: ' 0000 ' } });
  expect(seed.getAttribute('aria-invalid')).not.toBe('true');
  expect(form.queryByText(/4294967295.*at least one letter/i)).toBeNull();
  for (const button of buttons) expect(button.disabled).toBe(false);
  fireEvent.click(buttons[0]);
  expect(start).toHaveBeenCalledTimes(1);
  expect(start.mock.calls[0][0]?.seed).toBe(0);
  expect(useGameStore.getState().game.seed).toBe(0);
});

it('FR-595 a fixed map can use its replay seed and cannot inherit a staged Large size', () => {
  const { start, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  choose(/size/i, 'Large');
  choose(/^Map$/, 'Two islands');
  expect(form.queryByLabelText(/size/i)).toBeNull();
  expect(form.queryByRole('textbox', { name: /seed/i })).toBeNull();
  fireEvent.click(form.getByRole('button', { name: 'Set replay seed' }));
  fireEvent.change(form.getByRole('textbox', { name: /seed/i }), { target: { value: '4294967295' } });
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start).toHaveBeenCalledTimes(1);
  expect(start.mock.calls[0][0]?.randomMapSize).toBeUndefined();
  expect(useGameStore.getState().game).toMatchObject({ worldId: 'two-islands', seed: 4294967295, difficulty: 'normal' });
  expect(useGameStore.getState().game).not.toHaveProperty('randomMapSize');
});

it.each(['Escape', 'Keep playing'])('FR-595 %s discards staged choices and returns focus to New game', (cancel) => {
  const { running, start, toggle, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  choose(/size/i, 'Large');
  const seed = form.getByRole('textbox', { name: /seed/i });
  fireEvent.change(seed, { target: { value: 'bad!' } });
  if (cancel === 'Escape') fireEvent.keyDown(seed, { key: 'Escape' });
  else fireEvent.click(form.getByRole('button', { name: cancel }));
  expect(screen.queryByRole('group', { name: 'Confirm new game' })).toBeNull();
  expect(document.activeElement).toBe(toggle);
  expect(start).not.toHaveBeenCalled();
  expect(useGameStore.getState().game).toBe(running);
  fireEvent.click(toggle);
  // FR-1149: the panel opens on Original world again, its seed empty (Random's field, shown)
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: /seed/i }).value).toBe('');
  expect(screen.queryByRole('combobox', { name: /size/i })).toBeNull();
  expect(within(screen.getByRole('combobox', { name: 'Map' })).getByRole('option', { selected: true }).textContent).toBe('Original world');
});

it('FR-806 the Random map offers 2, 3 or 4 Great Powers (2 chosen); 4 starts a game with four, Continent never sends a count', () => {
  const { start, form, choose } = openOptions();
  expect(form.queryByRole('combobox', { name: 'Great Powers' })).toBeNull();
  choose(/^Map$/, 'Random');
  const powers = form.getByRole('combobox', { name: 'Great Powers' });
  expect(within(powers).getAllByRole('option').map(el => el.textContent)).toEqual(['2 (you and 1 rival)', '3 (you and 2 rivals)', '4 (you and 3 rivals)']);
  expect(within(powers).getByRole('option', { selected: true }).textContent).toBe('2 (you and 1 rival)');
  choose(/^Great Powers$/, '4 (you and 3 rivals)');
  fireEvent.change(form.getByRole('textbox', { name: /seed/i }), { target: { value: 'Brete' } });
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start).toHaveBeenCalledTimes(1);
  expect(start.mock.calls[0][0]).toMatchObject({ world: 'random', greatPowers: 4, seed: 2813929771 });
  expect(useGameStore.getState().game.nations.map(n => n.name)).toEqual(['Testland', 'Valdoria', 'Corvenia', 'Estmoor']);
});

it('FR-806 a count staged on Random is not carried to another map, and 2 is not sent at all', () => {
  const { start, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  choose(/^Great Powers$/, '3 (you and 2 rivals)');
  choose(/^Map$/, 'Continent');
  expect(form.queryByRole('combobox', { name: 'Great Powers' })).toBeNull();
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start.mock.calls[0][0]).not.toHaveProperty('greatPowers');
  expect(useGameStore.getState().game.nations).toHaveLength(2);
});

it('FR-813 "You play" offers the map\'s Great Powers (Testland chosen) and starts as the one picked', () => {
  const { start, form, choose } = openOptions();
  // FR-1149: pinned to the continent, FR-813's default map before J3
  choose(/^Map$/, 'Continent');
  const you = form.getByRole('combobox', { name: 'You play' });
  expect(within(you).getAllByRole('option').map(el => el.textContent)).toEqual(['Testland', 'Valdoria']);
  expect(within(you).getByRole('option', { selected: true }).textContent).toBe('Testland');
  choose(/^Map$/, 'Random');
  choose(/^Great Powers$/, '4 (you and 3 rivals)');
  expect(within(form.getByRole('combobox', { name: 'You play' })).getAllByRole('option').map(el => el.textContent))
    .toEqual(['Testland', 'Valdoria', 'Corvenia', 'Estmoor']);
  choose(/^You play$/, 'Estmoor');
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start.mock.calls[0][0]).toMatchObject({ world: 'random', greatPowers: 4, playAs: 'nation-4' });
  expect(useGameStore.getState().activeNationId).toBe('nation-4');
  expect(useGameStore.getState().game.nations.find(n => n.id === 'nation-4')!.controller).toBe('human');
});

it('FR-813 a power the map no longer has falls back to Testland, and Testland is not sent', () => {
  const { start, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  choose(/^Great Powers$/, '3 (you and 2 rivals)');
  choose(/^You play$/, 'Corvenia');
  choose(/^Map$/, 'Continent');
  expect(within(form.getByRole('combobox', { name: 'You play' })).getByRole('option', { selected: true }).textContent).toBe('Testland');
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start.mock.calls[0][0]).not.toHaveProperty('playAs');
  expect(useGameStore.getState().activeNationId).toBe('nation-1');
});

it('FR-846 Large offers 2 to 7 Great Powers and a "Minor nations" choice (4 chosen); 7 and 16 start such a game, You play lists all seven', () => {
  const { start, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  expect(form.queryByRole('combobox', { name: 'Minor nations' })).toBeNull();
  choose(/^Random size$/, 'Large');
  const powers = form.getByRole('combobox', { name: 'Great Powers' });
  expect(within(powers).getAllByRole('option').map(el => el.textContent)).toEqual(['2 (you and 1 rival)', '3 (you and 2 rivals)',
    '4 (you and 3 rivals)', '5 (you and 4 rivals)', '6 (you and 5 rivals)', '7 (you and 6 rivals)']);
  const minors = form.getByRole('combobox', { name: 'Minor nations' });
  expect(within(minors).getAllByRole('option').map(el => el.textContent)).toEqual(['4', '8', '12', '16']);
  expect(within(minors).getByRole('option', { selected: true }).textContent).toBe('4');
  choose(/^Great Powers$/, '7 (you and 6 rivals)');
  choose(/^Minor nations$/, '16');
  expect(within(form.getByRole('combobox', { name: 'You play' })).getAllByRole('option').map(el => el.textContent))
    .toEqual(['Testland', 'Valdoria', 'Corvenia', 'Estmoor', 'Rosvenia', 'Aldmere', 'Kalderon']);
  choose(/^You play$/, 'Kalderon');
  fireEvent.change(form.getByRole('textbox', { name: /seed/i }), { target: { value: 'Brete' } });
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start.mock.calls[0][0]).toMatchObject({ world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16, playAs: 'nation-7' });
  const { game, activeNationId } = useGameStore.getState();
  expect([game.nations.length, game.minorNations.length, activeNationId]).toEqual([7, 16, 'nation-7']);
});

it('FR-846 a Large count is not sent on Standard (Great Powers back to 2, minors to 4) and reappears on Large; 4 minors is not sent', () => {
  const { start, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  choose(/^Random size$/, 'Large');
  choose(/^Great Powers$/, '6 (you and 5 rivals)');
  choose(/^Minor nations$/, '12');
  choose(/^You play$/, 'Aldmere');
  choose(/^Random size$/, 'Standard');
  expect(form.queryByRole('combobox', { name: 'Minor nations' })).toBeNull();
  const powers = form.getByRole('combobox', { name: 'Great Powers' });
  expect(within(powers).getAllByRole('option')).toHaveLength(3);
  expect(within(powers).getByRole('option', { selected: true }).textContent).toBe('2 (you and 1 rival)');
  expect(within(form.getByRole('combobox', { name: 'You play' })).getByRole('option', { selected: true }).textContent).toBe('Testland');
  choose(/^Random size$/, 'Large');
  expect(within(form.getByRole('combobox', { name: 'Great Powers' })).getByRole('option', { selected: true }).textContent).toBe('6 (you and 5 rivals)');
  expect(within(form.getByRole('combobox', { name: 'Minor nations' })).getByRole('option', { selected: true }).textContent).toBe('12');
  choose(/^Minor nations$/, '4');
  choose(/^Random size$/, 'Standard');
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start.mock.calls[0][0]).not.toHaveProperty('greatPowers');
  expect(start.mock.calls[0][0]).not.toHaveProperty('minorNations');
  expect(start.mock.calls[0][0]).not.toHaveProperty('playAs');
});

const SEVEN = ['Testland', 'Valdoria', 'Corvenia', 'Estmoor', 'Rosvenia', 'Aldmere', 'Kalderon'];

it('FR-1149 Original world shows the seed, no size or count choice, You play lists seven, and Start sends the original\'s world', () => {
  const { start, form, choose } = openOptions();
  expect(form.getByRole<HTMLInputElement>('textbox', { name: /seed/i }).value).toBe('');
  for (const name of [/size/i, /^Great Powers$/, /^Minor nations$/]) expect(form.queryByRole('combobox', { name })).toBeNull();
  expect(within(form.getByRole('combobox', { name: 'You play' })).getAllByRole('option').map(el => el.textContent)).toEqual(SEVEN);
  choose(/^You play$/, 'Aldmere');
  fireEvent.change(form.getByRole('textbox', { name: /seed/i }), { target: { value: 'Brete' } });
  fireEvent.click(form.getByRole('button', { name: 'Start new game' }));
  expect(start).toHaveBeenCalledTimes(1);
  expect(start.mock.calls[0][0]).toEqual({ world: 'random', randomMapSize: 'original', greatPowers: 7, minorNations: 16, difficulty: 'normal',
    seed: 2813929771, playAs: 'nation-6' });
  const { game, activeNationId } = useGameStore.getState();
  expect([game.randomMapSize, game.nations.length, game.minorNations.length, game.provinces.length, activeNationId])
    .toEqual(['original', 7, 16, 120, 'nation-6']);
});

it('FR-1149 Random\'s staged size and counts do not reach Original world, nor its seven powers Random\'s Standard', () => {
  const { start, form, choose } = openOptions();
  choose(/^Map$/, 'Random');
  expect(within(form.getByRole('combobox', { name: /size/i })).getByRole('option', { selected: true }).textContent).toBe('Standard');
  expect(within(form.getByRole('combobox', { name: 'Random size' })).getAllByRole('option').map(el => el.textContent)).toEqual(['Standard', 'Large']);
  expect(within(form.getByRole('combobox', { name: 'You play' })).getAllByRole('option')).toHaveLength(2);
  choose(/^Random size$/, 'Large');
  choose(/^Great Powers$/, '4 (you and 3 rivals)');
  choose(/^Minor nations$/, '8');
  choose(/^Map$/, 'Original world');
  fireEvent.click(form.getByRole('button', { name: 'Start Demo game' }));
  expect(start.mock.calls[0][0]).toMatchObject({ world: 'random', randomMapSize: 'original', greatPowers: 7, minorNations: 16, difficulty: 'demo' });
  expect(useGameStore.getState().game).toMatchObject({ worldId: 'random', randomMapSize: 'original', difficulty: 'demo' });
});

it('FR-1149 New game from the Saved game dialog and Game over starts the original\'s world; the store\'s own start stays the continent', () => {
  expect(NEW_GAME_WORLD).toEqual({ world: 'random', randomMapSize: 'original', greatPowers: 7, minorNations: 16 });
  useGameStore.setState({ ...useGameStore.getInitialState(), game: newGame({ seed: 73, world: 'two-islands' }) });
  startNewGameOnCapital();
  expect(useGameStore.getState().game).toMatchObject({ worldId: 'random', randomMapSize: 'original', difficulty: 'normal', turn: 1 });
  expect([useGameStore.getState().game.nations.length, useGameStore.getState().game.minorNations.length]).toEqual([7, 16]);
  // FR-144 unchanged: the store's first game and startNewGame() without a world are the continent
  expect(APP_WORLD).toBe('continent');
  const store = createGameStore({ seed: 5 });
  expect(store.getState().game.worldId).toBe('continent');
  store.getState().startNewGame({ seed: 6 });
  expect(store.getState().game.worldId).toBe('continent');
});

it('FR-1149 the Game over screen\'s New game button starts the original\'s world', () => {
  const finished = { ...newGame({ seed: 73, world: 'two-islands' }), gameOver: { turn: 40, year: 1824, scores: [] } };
  useGameStore.setState({ ...useGameStore.getInitialState(), game: finished });
  render(<GameOverModal />);
  fireEvent.click(screen.getByRole('button', { name: 'New game' }));
  const { game } = useGameStore.getState();
  expect(game).toMatchObject({ worldId: 'random', randomMapSize: 'original', difficulty: 'normal', turn: 1 });
  expect(game.gameOver).toBeUndefined();
  expect([game.nations.length, game.minorNations.length]).toEqual([7, 16]);
});
