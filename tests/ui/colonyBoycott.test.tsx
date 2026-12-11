// @vitest-environment jsdom
// FR-750 (roadmap IS-29): the colony boycott in the Diplomacy screen's trade policy, toward the other Great Power only.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { Toasts } from '@/components/Toasts';
import { useGameStore } from '@/store/rootStore';
import { newGame, pairKey, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';
import { apply, countryTab, dialog, mapCountry, ordered, queryTile, says, showScreen } from './diplomacyPick';

failOnActWarnings();
afterEach(cleanup);

const N1 = 'nation-1';
const N2 = 'nation-2';
let submitted: Order[] = [];

function openDiplomacy(state: GameState) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isDiplomacyOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => { submitted.push(order); return submitOrder(order); } });
  return render(<><DiplomacyModal /><Toasts /></>);
}

const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const trade = () => showScreen('Trade');

// FR-1073 FR-1107: the trade policy is a row of tiles on our side; one picked applies to the country clicked on the map at
// once (no Set policy); the colony boycott is one of them, toward the other Great Power only.
describe('FR-750 the colony boycott in the trade policy', () => {
  it('FR-750 toward the other Great Power: a Colony boycott tile and its line; it sends the colony boycott at once', () => {
    openDiplomacy(start());
    trade();
    expect(says('Colony boycott', 'Valdoria')).toBe(
      'Colony boycott (free): at End Turn Valdoria loses the land it bought in our colonies, with no refund, and goes on losing any while it stands.'
    );
    fireEvent.click(mapCountry('Valdoria'));
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: false, colonyBoycott: true });
    // The map shows it in force (FR-1069)
    expect(mapCountry('Valdoria').getAttribute('aria-label')).toContain('colony boycott');
    expect(ordered('Valdoria')[0]).toMatch(/^Trade policy: no subsidy, colony boycott/);
    // A subsidy step afterwards keeps it (the order leaves the field out, so the colony boycott stands)
    apply('Subsidy 5%', 'Valdoria');
    expect(submitted.at(-1)).toEqual({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 5, boycott: false });
    expect(mapCountry('Valdoria').getAttribute('aria-label')).toContain('colony boycott');
    expect(ordered('Valdoria')[0]).toMatch(/^Trade policy: subsidy 5%, colony boycott/);
  });

  it('FR-750 lifting a standing colony boycott reads ", no colony boycott" in the ordered line', () => {
    openDiplomacy(setPair(start(), N1, N2, { colonyBoycotts: [N1] }));
    trade();
    apply('Colony boycott', 'Valdoria');
    expect(submitted.at(-1)).toMatchObject({ colonyBoycott: false });
    expect(ordered('Valdoria')[0]).toMatch(/^Trade policy: no subsidy, no colony boycott/);
  });

  it('FR-750 toward a minor there is no colony boycott: the map refuses it there', () => {
    openDiplomacy(start());
    trade();
    expect(queryTile('Colony boycott')).not.toBeNull();
    apply('Colony boycott', 'Arvelia');
    expect(submitted).toEqual([]);
    expect(mapCountry('Arvelia').getAttribute('data-armed')).toBe('refused');
  });

  it('FR-750 a standing colony boycott shows on the map, and as a treaty chip on both sides', () => {
    const s = setPair(start(), N1, N2, { colonyBoycotts: [N1] });
    expect(s.diplomacy[pairKey(N1, N2)].colonyBoycotts).toEqual([N1]);
    openDiplomacy(s);
    trade();
    expect(mapCountry('Valdoria').getAttribute('aria-label')).toContain('colony boycott');
    expect(within(countryTab('Valdoria')).getAllByTestId('treaty').map(text)).toContain('Our colonies boycott them');
    cleanup();
    openDiplomacy(setPair(start(), N1, N2, { colonyBoycotts: [N2] }));
    expect(within(countryTab('Valdoria')).getAllByTestId('treaty').map(text)).toContain('Their colonies boycott us');
    expect(dialog()).toBeTruthy();
  });
});
