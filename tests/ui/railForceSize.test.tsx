// @vitest-environment jsdom
// J17 (owner 2026-12-11: "my cargo is 21 but army transfer size is 4"): FR-1121 the Army screen states the rail limit,
// transport capacity / 5; FR-1135 it shows the ticked regiments' force size in ARMS (Artillery 2, Regulars 1, militia 0)
// and refuses a rail move beyond the limit in the original's words. The pure query is `railMoveLimit`.
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ArmyModal } from '@/components/ArmyModal';
import { useGameStore } from '@/store/rootStore';
import { railMoveLimit } from '@/engine/army/railDeployment';
import { regimentArms } from '@/engine/army/deployment';
import { applyOrder } from '@/engine';
import { moveChoice } from '@/components/army/moveChoice';
import type { GameState } from '@/types/GameState';
import { continent, idOf, NW1, relocate, SE1, SW1 } from '../engine/armyFixtures';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const withCapacity = (s: GameState, capacity: number): GameState =>
  ({ ...s, nations: s.nations.map((n) => (n.id === N1 ? { ...n, transportCapacity: capacity } : n)) });
const show = (state: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1 });

describe('FR-1121 FR-1135 the rail limit and the force size in ARMS', () => {
  it('FR-1121 railMoveLimit: capacity 21 carries a force of size up to 4; booked and left follow this turn\'s rail moves', () => {
    const s = withCapacity(continent(), 21);
    expect(railMoveLimit(s, N1)).toEqual({ capacity: 21, limit: 4, booked: 0, left: 4 });
  });

  it('FR-1135 force size in ARMS: Artillery 2, Regulars 1, Minutemen 0', () => {
    const s = continent();
    const minuteman = s.armies.find((a) => a.ownerId === N1 && a.provinceId === SW1)!.regiments.find((r) => r.type === 'minutemen')!.id;
    expect(regimentArms(s, [idOf(s, N1, '1st Artillery')])).toBe(2);
    expect(regimentArms(s, [idOf(s, N1, '1st Regulars'), idOf(s, N1, '2nd Regulars'), idOf(s, N1, '1st Artillery'), minuteman])).toBe(4);
  });

  it('FR-1121 FR-1135 the Army screen: "Rail: up to 4 (transport capacity 21 / 5)" and "Selected force size: 4" for the ticked start army', () => {
    show(withCapacity(continent(), 21));
    act(() => useGameStore.getState().openArmy(SW1));
    render(<ArmyModal />);
    expect(text(screen.getByTestId('transport-line'))).toMatch(/^Rail: up to 4 \(transport capacity 21 \/ 5\), 0 used this turn\./);
    expect(text(screen.getByTestId('selected-force-size'))).toBe('Selected force size: 4 (counted in ARMS; militia stay home)');
    fireEvent.click(screen.getByRole('checkbox', { name: '1st Artillery' }));
    expect(text(screen.getByTestId('selected-force-size'))).toBe('Selected force size: 2 (counted in ARMS; militia stay home)');
  });

  it('FR-1135 a rail move beyond the limit is refused in the original\'s words', () => {
    const s0 = withCapacity(continent(), 15);
    const ids = ['1st Regulars', '2nd Regulars', '1st Artillery'].map((n) => idOf(s0, N1, n));
    const s = relocate(s0, ids, NW1);
    expect(moveChoice(s, N1, NW1, ids, SE1)?.control.refusal).toBe(
      'Our internal transport network can only handle a force of size 3 this turn (the selected troops are size 4).'
    );
  });

  it('FR-1135 the refusal\'s "size left" does not count the selected regiments\' own bookings (as the engine check does)', () => {
    const s0 = withCapacity(continent(), 15);
    const ids = ['1st Regulars', '2nd Regulars', '1st Artillery'].map((n) => idOf(s0, N1, n));
    const moved = relocate(s0, ids, NW1);
    // the Artillery (size 2) is already booked by rail; re-ordering it with both Regulars is size 4 against a limit of 3
    const artillery = ids[2];
    const booked = applyOrder(moved, { kind: 'moveArmy', nationId: N1, fromProvinceId: NW1, toProvinceId: SE1, regimentIds: [artillery], via: 'rail' });
    expect(railMoveLimit(booked, N1).left).toBe(1);
    expect(railMoveLimit(booked, N1, [artillery]).left).toBe(3);
    expect(moveChoice(booked, N1, NW1, ids, SE1)?.control.refusal).toBe(
      'Our internal transport network can only handle a force of size 3 this turn (the selected troops are size 4).'
    );
  });
});
