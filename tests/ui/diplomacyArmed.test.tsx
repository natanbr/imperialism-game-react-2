// @vitest-environment jsdom
// FR-1107 to FR-1109 (owner's answer C to card Q-24, 2026-12-11): on the Diplomacy screen a click on a country, on the map
// or in the list, shows its side; on our own side an action is picked first (its tile pressed, its picture as the map's
// cursor) and the next click on a country on the map applies it there. The map marks where the picked action can go.
import { describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
let submitted: Order[] = [];

function open(state: GameState = newGame({ seed: 1, world: 'continent' })) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  const submit = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (o: Order) => (submitted.push(o), submit(o)) });
  return render(<DiplomacyModal />);
}
const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const showScreen = (name: string) => fireEvent.click(within(within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name }));
const tile = (label: string) => within(dialog()).getByTestId(`action-${label}`);
const map = () => within(dialog()).getByRole('group', { name: /map$/ });
const land = (name: string) => within(map()).getByRole('button', { name: new RegExp(`^${name},`) });
const hint = () => text(within(dialog()).getByTestId('armed-hint'));
const tab = (name: string) => within(within(dialog()).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name });

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

describe('FR-1107 pick an action, then click the map', () => {
  it('without an action picked a map click shows that country\'s side, as a flag does', () => {
    open();
    showScreen('Diplomatic');
    fireEvent.click(land('Arvelia'));
    expect(tab('Arvelia').getAttribute('aria-selected')).toBe('true');
    expect(within(dialog()).getByTestId('subject-minor-1')).toBeTruthy();
    expect(submitted).toEqual([]);
  });

  it('a tile picks its action (pressed, the cursor carries its picture); a map click applies it and puts it down', () => {
    open();
    showScreen('Diplomatic');
    fireEvent.click(tile('Consulate'));
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('true');
    expect(within(dialog()).getByTestId('armed-cursor')).toBeTruthy();
    expect(hint()).toBe('Consulate: click a country.');
    fireEvent.click(land('Arvelia'));
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: 'minor-1' }]);
    expect(hint()).toBe('Consulate: ordered for Arvelia.');
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('false');
    expect(within(dialog()).queryByTestId('armed-cursor')).toBeNull();
    // Still on our side: the order stands on the map (FR-1685)
    expect(within(dialog()).getAllByTestId('ordered').map((b) => b.querySelector('title')!.textContent)).toEqual(['Arvelia: Consulate · $500 · Click to take it back']);
  });

  it('FR-1108 FR-1143 the map marks where it can go and says why not elsewhere; a refused country is "not allowed": its click does nothing and keeps the action picked', () => {
    open(setPair(newGame({ seed: 1, world: 'continent' }), N1, 'minor-2', { consulates: [N1] })); // Sundmark can take an embassy (FR-1683)
    showScreen('Diplomatic');
    fireEvent.click(tile('Embassy'));
    expect(land('Arvelia').getAttribute('data-armed')).toBe('refused');
    expect(land('Arvelia').getAttribute('aria-description')).toBe('Embassy: we need a consulate there first');
    expect(land('Arvelia').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(land('Arvelia'));
    expect(submitted).toEqual([]);
    expect(hint()).toBe('Embassy: click a country.');
    expect(tile('Embassy').getAttribute('aria-pressed')).toBe('true');
    // A country it can go to says what it does there (FR-416)
    fireEvent.click(tile('Consulate'));
    expect(land('Arvelia').getAttribute('data-armed')).toBe('ok');
    expect(land('Arvelia').getAttribute('aria-description')).toMatch(/^Consulate: \$500/);
  });

  it('FR-1410 with an action picked, a click in the countries list applies it there as on the map; a refused country takes nothing; the arrow keys still only move', () => {
    open(setPair(newGame({ seed: 1, world: 'continent' }), N1, 'minor-2', { consulates: [N1], embassies: [] }));
    showScreen('Diplomatic');
    fireEvent.click(tile('Embassy'));
    expect(tab('Arvelia').getAttribute('data-armed')).toBe('refused');
    expect(tab('Arvelia').getAttribute('aria-disabled')).toBe('true');
    expect(tab('Arvelia').title).toBe('Embassy: we need a consulate there first');
    fireEvent.click(tab('Arvelia'));
    expect(submitted).toEqual([]);
    expect(tile('Embassy').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(tile('Consulate'));
    expect(tab('Arvelia').getAttribute('data-armed')).toBe('ok');
    fireEvent.click(tab('Arvelia'));
    expect(submitted).toEqual([{ kind: 'proposeOverture', nationId: N1, overture: 'consulate', targetId: 'minor-1' }]);
    // Our side still shows, with the order in its band
    expect(tab('Testland').getAttribute('aria-selected')).toBe('true');
    fireEvent.click(tile('Alliance'));
    fireEvent.keyDown(tab('Testland'), { key: 'ArrowDown' });
    expect(tab('Valdoria').getAttribute('aria-selected')).toBe('true');
    expect(submitted).toHaveLength(1);
  });

  it('review: another screen tab puts the picked action down, so a map click there sends nothing hidden', () => {
    open();
    showScreen('Diplomatic');
    fireEvent.click(tile('Consulate'));
    showScreen('Trade');
    expect(within(dialog()).queryByTestId('armed-cursor')).toBeNull();
    fireEvent.click(land('Arvelia'));
    expect(submitted).toEqual([]);
    expect(within(dialog()).getByTestId('subject-minor-1')).toBeTruthy();
  });

  it('the tile again, or Escape, puts it down; a flag click shows another side and puts it down too', () => {
    open();
    showScreen('Diplomatic');
    fireEvent.click(tile('Consulate'));
    fireEvent.click(tile('Consulate'));
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(tile('Consulate'));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('dialog', { name: 'Diplomacy — Testland' })).not.toBeNull();
    fireEvent.click(tile('Consulate'));
    fireEvent.click(tab('Valdoria'));
    fireEvent.click(tab('Testland'));
    expect(tile('Consulate').getAttribute('aria-pressed')).toBe('false');
  });

  it('FR-1109 war asks first, in our band; Keep the peace orders nothing and the focus goes back to the tile', async () => {
    open();
    showScreen('Diplomatic');
    fireEvent.click(tile('Declare war'));
    fireEvent.click(land('Arvelia'));
    const ask = within(dialog()).getByRole('group', { name: 'Confirm war on Arvelia' });
    act(() => fireEvent.click(within(ask).getByRole('button', { name: 'Keep the peace' })));
    expect(submitted).toEqual([]);
    expect(hint()).toBe('Declare war for Arvelia: not ordered.');
    await waitFor(() => expect(document.activeElement).toBe(tile('Declare war')));
  });

  it('FR-416 a tile under the pointer or the focus says what it does; the Relationships band says where a grant goes', () => {
    open();
    showScreen('Relationships');
    fireEvent.focus(tile('Give $1,000 each turn'));
    expect(text(within(dialog()).getByTestId('action-help'))).toMatch(/^\$1,000 each turn: \+\d+ relation points each turn; needs our embassy\.$/);
    expect(within(dialog()).getByTestId('promised-grants').title).toBe('Promised grants. A grant improves relations; the money leaves our treasury and no country receives it.');
    expect(within(dialog()).getByRole('button', { name: 'Propose alliance' })).toBeTruthy();
  });
});
