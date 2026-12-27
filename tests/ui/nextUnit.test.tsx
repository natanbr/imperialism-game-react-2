// @vitest-environment jsdom
// FR-1092 (owner 2026-12-10, roadmap H5): "next army should be next unit (add the image of the next unit in the button)".
// "Next unit" cycles the free army groups (FR-719) then our idle squadrons (FR-890's selection), and shows the picture of
// the unit a press selects next.
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { newGame } from '@/engine/newGame';
import { NextArmyButton, selectNextArmy } from '@/components/army/NextArmyButton';
import { idleSquadrons, nextUnit, NO_UNIT_TEXT } from '@/components/army/nextUnit';
import { nextArmyGroup } from '@/components/army/armyView';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const ship = (n: number): Ship => {
  const { type, firepower, range, armour, hull, battleMove, speed } = WARSHIPS.frigate;
  return { id: `${N1}-0-frigate-${n}`, type, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};
function withOurSquadron(): GameState {
  const game = newGame({ seed: 1, world: 'continent', landEdition: 2 });
  return { ...game, fleets: [newHomeSquadron(game.nations[0], [ship(1), ship(2)])] };
}
const store = () => useGameStore.getState();

describe('FR-1092 Next unit: armies, then squadrons', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('FR-1092 the order: the first free army, then our idle squadron, then the first army again', () => {
    const game = store().game;
    const army = nextArmyGroup(game, N1)!;
    expect(army).toBeDefined();
    expect(idleSquadrons(game, N1).map((s) => s.fleetId)).toEqual([game.fleets[0].id]);
    const first = nextUnit(game, N1)!;
    expect(first.kind).toBe('army');
    // the start has one free army: after it, the squadron; after the squadron, the army again
    const second = nextUnit(game, N1, { provinceId: army.provinceId })!;
    expect(second).toMatchObject({ kind: 'squadron', fleetId: game.fleets[0].id });
    expect(nextUnit(game, N1, { fleetId: game.fleets[0].id })).toMatchObject({ kind: 'army' });
  });

  it('FR-1092 the button is "Next unit" with the next unit\'s picture; pressing selects the army, then the squadron, said on the map line', () => {
    render(<NextArmyButton />);
    const button = screen.getByRole('button', { name: 'Next unit' });
    expect(button.querySelector('img')!.getAttribute('data-art')).toMatch(/^army\//);
    fireEvent.click(button);
    expect(store().armySelection).not.toBeNull();
    // now the picture is the squadron's ship
    expect(button.querySelector('img')!.getAttribute('data-art')).toMatch(/frigate/);
    fireEvent.click(button);
    expect(store().fleetSelection).toBe(store().game.fleets[0].id);
    expect(store().armySelection).toBeNull();
    expect(store().mapStatus?.text).toMatch(/^Testland squadron selected\. Click a coast or the sea to send it; Next unit for the next, Escape to drop it\.$/);
  });

  it('FR-1092 a squadron with a fleet mission this turn, or under way, is left out; with nothing free the line says so', () => {
    const game = store().game;
    const sent: GameState = { ...game, intents: [...game.intents, { kind: 'fleet-mission', nationId: N1, turn: game.turn, fleetId: game.fleets[0].id, mission: 'sail', provinceId: game.provinces[0].id } as never] };
    expect(idleSquadrons(sent, N1)).toEqual([]);
    const none: GameState = { ...sent, armies: sent.armies.filter((a) => a.ownerId !== N1) };
    expect(nextUnit(none, N1)).toBeUndefined();
    act(() => useGameStore.setState({ game: none }));
    act(() => selectNextArmy());
    expect(store().mapStatus?.text).toBe(NO_UNIT_TEXT);
  });
});
