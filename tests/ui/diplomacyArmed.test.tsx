// @vitest-environment jsdom
// FR-1764 (owner 2027-01-02: "similar to original game after picking grant the mouse icon change to that grant and I can assign
// it to any country"; replaces FR-1107's picked action for the grants, the one thing still picked first): a grant picked rides
// the pointer over the map and stays there; each country clicked gets it, and the map marks where it can go (FR-1108, FR-1143).
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { useGameStore } from '@/store/rootStore';
import { newGame, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair, setTreasury, treasury } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { countryTab, dialog, hint, mapCountry, page, pick, putDown, showCountry, showScreen, tile, worldMap } from './diplomacyPick';

failOnActWarnings();

const N1 = 'nation-1';
const ONCE = 'Give $1,000 once';
let submitted: Order[] = [];
/** Embassies of ours in Arvelia and Sundmark (and in Valdoria, from the start). */
const friends = (): GameState => {
  let s = newGame({ seed: 1, world: 'continent' });
  for (const id of ['minor-1', 'minor-2']) s = setPair(s, N1, id, { consulates: [N1], embassies: [N1] });
  return s;
};

function open(state: GameState = friends()) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  const submit = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (o: Order) => (submitted.push(o), submit(o)) });
  render(<DiplomacyModal />);
  showScreen('Grants');
}
const cursor = () => within(dialog()).queryByTestId('armed-cursor');
const grantTo = (targetId: string, amount = 1000, locked = false) => ({ kind: 'giveGrant', nationId: N1, targetId, amount, locked });

beforeEach(() => useGameStore.setState(useGameStore.getInitialState()));

describe('FR-1764 a grant picked rides the pointer', () => {
  it('the pointer carries its picture and its amount; every country clicked gets it, until it is put down', () => {
    open();
    expect(cursor()).toBeNull();
    fireEvent.click(tile(ONCE));
    expect(tile(ONCE).getAttribute('aria-pressed')).toBe('true');
    expect(cursor()!.querySelector('image')).toBeTruthy();
    expect(cursor()!.textContent).toBe('$1,000');
    expect(hint()).toBe(`${ONCE}: click the countries.`);

    fireEvent.click(mapCountry('Arvelia'));
    expect(hint()).toBe(`${ONCE}: ordered for Arvelia.`);
    expect(cursor()).toBeTruthy();
    fireEvent.click(mapCountry('Sundmark'));
    fireEvent.click(mapCountry('Valdoria'));
    expect(submitted).toEqual([grantTo('minor-1'), grantTo('minor-2'), grantTo('nation-2')]);
    expect(tile(ONCE).getAttribute('aria-pressed')).toBe('true');

    putDown();
    expect(cursor()).toBeNull();
    expect(dialog()).toBeTruthy();
  });

  it('the same grant clicked again on a country is taken back, with its money; another one replaces it', () => {
    open();
    const before = treasury(useGameStore.getState().game, N1);
    pick(ONCE);
    fireEvent.click(mapCountry('Arvelia'));
    expect(mapCountry('Arvelia').getAttribute('aria-description')).toBe(`${ONCE}: takes this turn's grant back`);
    fireEvent.click(mapCountry('Arvelia'));
    expect(hint()).toBe(`${ONCE}: taken back from Arvelia.`);
    expect(submitted.at(-1)).toEqual({ kind: 'withdrawOverture', nationId: N1, overture: 'grant', targetId: 'minor-1' });
    expect(treasury(useGameStore.getState().game, N1)).toBe(before);

    fireEvent.click(mapCountry('Arvelia'));
    pick('Give $3,000 each turn');
    fireEvent.click(mapCountry('Arvelia'));
    expect(submitted.at(-1)).toEqual(grantTo('minor-1', 3000, true));
    expect(useGameStore.getState().game.intents.filter((i) => i.kind === 'grant')).toHaveLength(1);
    expect(treasury(useGameStore.getState().game, N1)).toBe(before - 3000);
  });

  it('FR-1108 FR-1143 a country it cannot go to says why, is "not allowed", and its click does nothing and keeps the grant', () => {
    open();
    pick(ONCE);
    const lorran = mapCountry('Lorran');
    expect(lorran.getAttribute('data-armed')).toBe('refused');
    expect(lorran.getAttribute('aria-disabled')).toBe('true');
    expect(lorran.getAttribute('aria-description')).toBe(`${ONCE}: we need an embassy there first`);
    fireEvent.mouseMove(lorran);
    expect(cursor()!.style.opacity).toBe('0');
    fireEvent.click(lorran);
    expect(submitted).toEqual([]);
    expect(cursor()).toBeTruthy();
    fireEvent.mouseMove(mapCountry('Arvelia'));
    expect(cursor()!.style.opacity).toBe('1');
  });

  it('once the money is spent the map refuses the next country', () => {
    open(setTreasury(friends(), N1, 1500));
    pick(ONCE);
    fireEvent.click(mapCountry('Arvelia'));
    // A grant that leaves the upkeep short asks (FR-422); this army's upkeep is due from what is left
    const ask = within(page()).queryByRole('group', { name: 'Confirm grant to Arvelia' });
    if (ask) fireEvent.click(within(ask).getByRole('button', { name: 'Give $1,000' }));
    expect(submitted).toHaveLength(1);
    expect(mapCountry('Sundmark').getAttribute('aria-description')).toBe(`${ONCE}: not enough money`);
  });

  it('the same picture again, another screen, or another country of the list: FR-1410 the list gives it too', () => {
    open();
    fireEvent.click(tile(ONCE));
    fireEvent.click(tile(ONCE));
    expect(cursor()).toBeNull();
    pick(ONCE);
    showScreen('Trade');
    expect(cursor()).toBeNull();
    fireEvent.click(mapCountry('Arvelia'));
    expect(submitted).toEqual([]);
    expect(page().dataset.testid).toBe('page-minor-1');

    showScreen('Grants');
    pick(ONCE);
    expect(countryTab('Lorran').getAttribute('data-armed')).toBe('refused');
    fireEvent.click(countryTab('Lorran'));
    expect(submitted).toEqual([]);
    fireEvent.click(countryTab('Arvelia'));
    expect(submitted).toEqual([grantTo('minor-1')]);
  });

  it('with no grant picked a country clicked shows how it feels about us and what it gets', () => {
    open();
    fireEvent.click(mapCountry('Arvelia'));
    const chosen = within(page()).getByTestId('grants-country');
    expect(chosen.getAttribute('aria-label')).toBe('Arvelia');
    expect(within(chosen).getByTestId('band-relation').textContent).toBe('Cool, level 4 of 9');
    pick(ONCE);
    fireEvent.click(mapCountry('Arvelia'));
    putDown();
    fireEvent.click(within(page()).getByRole('button', { name: 'Withdraw grant $1,000, once' }));
    expect(submitted.map((o) => o.kind)).toEqual(['giveGrant', 'withdrawOverture']);
  });

  it('with a grant picked, a click on an order already on the map gives the grant to its country and takes nothing back', () => {
    open();
    pick(ONCE);
    fireEvent.click(mapCountry('Arvelia'));
    pick('Give $3,000 once');
    expect(within(worldMap()).queryByRole('button', { name: /Withdraw/ })).toBeNull();
    fireEvent.click(within(worldMap()).getByTestId('ordered'));
    expect(submitted.at(-1)).toEqual(grantTo('minor-1', 3000));
  });

  it('nothing is picked first on Treaties or Trade: a country clicked there shows its page', () => {
    open();
    for (const name of ['Treaties', 'Trade']) {
      showScreen(name);
      fireEvent.click(mapCountry('Sundmark'));
      expect(page().dataset.testid).toBe('page-minor-2');
      expect(cursor()).toBeNull();
      showCountry('Testland');
    }
    expect(submitted).toEqual([]);
  });
});
