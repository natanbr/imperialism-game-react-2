// @vitest-environment jsdom
// FR-864 (Fuel in the Armoury and on the Army screen) and FR-862 (the Armoury offers the era-3 types).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ArmyModal } from '@/components/ArmyModal';
import { armouryView } from '@/components/army/armouryView';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { continent, SW1 } from '../engine/armyFixtures';
import { setWarehouse } from '../engine/fixtures';

const N1 = 'nation-1';
const ERA3 = ['machineGuns', 'internalCombustion', 'largeArtillery'];
afterEach(cleanup);
const withTech = (s: GameState, ...technologies: string[]): GameState =>
  ({ ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, technologies } : n)) });

describe('FR-862 FR-864 the Armoury with the era-3 technologies', () => {
  it('FR-1057 the seven tiles are the era-3 types; Armor takes 4 Fuel, shown once as "4 (6)"', () => {
    const game = setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 20, fuel: 6 });
    const view = armouryView(game, game.nations[0]);
    expect(view.cards.map(c => c.name)).toEqual(['Rangers', 'Infantry', 'Machine Gunners', 'Mech. Infantry', 'Armor', 'Mech. Artillery', 'Railroad Guns']);
    const armor = view.cards.find(c => c.type === 'armor')!;
    expect(armor.inputs.map(i => [i.label, i.need])).toEqual([['Trained worker', 1], ['Armaments', 10], ['Fuel', 4], ['Labour', 2]]); // FR-1085: the worker's labour last
    expect(armor.price).toBe(9000);
    expect(armor.inputs.find(i => i.key === 'fuel')).toMatchObject({ need: 4, left: 6 });
    expect(armor.entrench).toBe(false);
  });

  it('FR-1057 a recruit takes its Fuel: 2 left; the next "+" is refused for Fuel and says so', () => {
    let game = setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 20, fuel: 6 });
    game = { ...game, nations: game.nations.map(n => (n.id === N1 ? { ...n, treasury: 50000, recruiting: { infantry: 1 }, warehouse: { ...n.warehouse, fuel: 2, armaments: 16 } } : n)) };
    const view = armouryView(game, game.nations[0]);
    const infantry = view.cards.find(c => c.type === 'infantry')!;
    expect(infantry.inputs.find(i => i.key === 'fuel')).toMatchObject({ need: 4, left: 2 });
    expect(infantry.count).toBe(1);
    expect(infantry.moreRefusal).toBe('Not enough fuel');
    const rangers = view.cards.find(c => c.type === 'rangers')!;
    expect(rangers.inputs.find(i => i.key === 'fuel')).toMatchObject({ need: 4, left: 2 });
  });

  it('era-1 cards have no Fuel item', () => {
    const game = continent();
    const view = armouryView(game, game.nations[0]);
    for (const card of view.cards) {
      expect(card.inputs.some(i => i.key === 'fuel'), card.name).toBe(false);
    }
  });
});

describe('FR-864 the Army screen names the Fuel of an era-3 upgrade', () => {
  it('"Upgrade to Infantry ($3,000, 4 armaments, 4 fuel)"; clicking orders it', () => {
    const game = setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 4, fuel: 4 });
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, armyProvinceId: SW1 });
    render(<ArmyModal />);
    const dialog = within(screen.getByRole('dialog', { name: 'Army in Testland South-West' }));
    const row = within(dialog.getByTestId('regiment-1st Regulars'));
    fireEvent.click(row.getByRole('button', { name: 'Upgrade to Infantry ($3,000, 4 armaments, 4 fuel): 1st Regulars' }));
    expect(useGameStore.getState().game.nations[0].upgrading).toEqual({ 'regiment-1': 'infantry' });
  });
});
