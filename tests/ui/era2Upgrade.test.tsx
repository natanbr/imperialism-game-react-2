// @vitest-environment jsdom
// FR-712 (the Army screen's Upgrade button) and FR-709 (the Armoury offers each category's best type).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ArmyModal } from '@/components/ArmyModal';
import { armouryView } from '@/components/army/armouryView';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { continent, SW1 } from '../engine/armyFixtures';
import { setWarehouse } from '../engine/fixtures';
import { text } from './domText';

const N1 = 'nation-1';
afterEach(cleanup);
const withTech = (s: GameState, ...technologies: string[]): GameState =>
  ({ ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, technologies } : n)) });
const open = (game: GameState) => {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, armyProvinceId: SW1 });
  render(<ArmyModal />);
  return within(screen.getByRole('dialog', { name: 'Army in Testland South-West' }));
};

describe('FR-712 Upgrade on the Army screen', () => {
  it('a regiment with a newer type unlocked shows its price; clicking orders it and the row offers Cancel upgrade', () => {
    const dialog = open(setWarehouse(withTech(continent(), 'bessemerConverter', 'breechLoadingRifles'), N1, { armaments: 4 }));
    const row = within(dialog.getByTestId('regiment-1st Regulars'));
    fireEvent.click(row.getByRole('button', { name: 'Upgrade to Rifle Infantry ($3,000, 2 armaments): 1st Regulars' }));
    expect(useGameStore.getState().game.nations[0].upgrading).toEqual({ 'regiment-1': 'rifleInfantry' });
    expect(within(screen.getByTestId('regiment-1st Regulars')).getByRole('button', { name: 'Cancel upgrade to Rifle Infantry: 1st Regulars' })).toBeTruthy();
  });

  it('no button without the technology, nor on militia', () => {
    const dialog = open(continent());
    expect(dialog.queryByRole('button', { name: /^Upgrade to/ })).toBeNull();
    cleanup();
    const militia = open(withTech(continent(), 'bessemerConverter', 'breechLoadingRifles'));
    fireEvent.click(militia.getByRole('tab', { name: /^Defend/ }));
    expect(text(militia.getByTestId('regiment-12th Minutemen'))).not.toContain('Upgrade');
  });

  it('without armaments the button is disabled with the reason', () => {
    const dialog = open(setWarehouse(withTech(continent(), 'bessemerConverter', 'breechLoadingRifles'), N1, { armaments: 0 }));
    const button = within(dialog.getByTestId('regiment-1st Regulars')).getByRole('button', { name: /^Upgrade to Rifle Infantry/ });
    expect(button).toHaveProperty('disabled', true);
    expect(text(dialog.getByTestId('regiment-1st Regulars'))).toMatch(/armaments|resources/i);
  });
});

describe('FR-709 the Armoury offers the best type per category', () => {
  it('with all three era-2 technologies the seven cards are the era-2 types', () => {
    const game = withTech(continent(), 'bessemerConverter', 'breechLoadingRifles', 'rifledArtillery');
    expect(armouryView(game, game.nations[0]).cards.map(c => c.name)).toEqual(
      ['Sharpshooters', 'Rifle Infantry', 'Guards', 'Scouts', 'Carbine Cavalry', 'Field Artillery', 'Siege Artillery']);
  });
});
