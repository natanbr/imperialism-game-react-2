// @vitest-environment jsdom
// FR-1062 (roadmap G3, owner feedback 2026-12-09: "Fleet operations leave this popup; fleets are controlled on the map"):
// selecting our squadron on the map (FR-890) opens its Fleet operations beside the map, in place of the Shipyard's old
// Fleet panel (and of FR-698's Capital): the Task Force Report (FR-706), the destination coast and the voyage's length
// (FR-785), Sail, Set landing site, Return to berth, Cancel fleet order, the relief sortie (FR-829), closed ports and
// sighted squadrons, each sending the same `setFleetMission` Order. Its Close, Escape or a second click drop the selection.
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { capitalProvinceOf } from '@/engine/army/armies';
import { newGame } from '@/engine/newGame';
import { homeApproach, pendingFleetMission } from '@/engine/navy/fleets';
import { MapView } from '@/components/MapView';
import { deselectOneStep } from '@/hooks/useMapKeyboard';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { text } from './domText';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const N2 = 'nation-2';
const ship = (n: number): Ship => {
  const { type, firepower, range, armour, hull, battleMove, speed } = WARSHIPS.frigate;
  return { id: `${N1}-0-frigate-${n}`, type, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};

function withOurSquadron(): GameState {
  const game = newGame({ seed: 1, world: 'continent', landEdition: 2 });
  return { ...game, fleets: [newHomeSquadron(game.nations[0], [ship(1), ship(2)])] };
}

const ours = () => within(screen.getByTestId('squadrons')).getByRole('button', { name: /^Testland squadron, 2 Frigates: .*\. Select it to sail$/ });
const panel = () => screen.getByRole('region', { name: 'Fleet operations' });

describe('FR-1062 our squadron selected on the map shows its Fleet operations there', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('FR-1062 none until a squadron is selected; then a panel on the map (not a dialog) named for the squadron, with its report', () => {
    render(<MapView />);
    expect(screen.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    act(() => fireEvent.click(ours()));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(panel().closest('[role="dialog"]')).toBeNull();
    expect(within(panel()).getByRole('heading', { level: 2 }).textContent).toBe('Testland squadron');
    const report = within(panel()).getByRole('region', { name: 'Task Force Report' });
    expect(text(report)).toContain('Force currently located at the home berth');
    expect(text(report)).toContain('Composition 2 Frigates');
    expect(text(within(panel()).getByRole('status'))).toMatch(/^Home berth in .* · 2 Frigates · 4 ARMS · 6 firepower$/);
    expect(within(panel()).getByLabelText('Destination coast')).toBeTruthy();
    expect(within(panel()).getByRole('button', { name: 'Sail' })).toBeTruthy();
  });

  it('FR-1062 Sail sends setFleetMission, says it in the pending line and keeps the squadron selected', () => {
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    const game = useGameStore.getState().game;
    const target = capitalProvinceOf(game, N2)!;
    act(() => fireEvent.change(within(panel()).getByLabelText('Destination coast'), { target: { value: target.id } }));
    expect(text(within(panel()).getByTestId('voyage-estimate'))).toMatch(new RegExp(`^The voyage to ${target.name} takes \\d turns? at 3 sea zones a turn\\.$`));
    act(() => fireEvent.click(within(panel()).getByRole('button', { name: 'Sail' })));
    const s = useGameStore.getState();
    expect(pendingFleetMission(s.game, N1)).toMatchObject({ mission: 'sail', provinceId: target.id });
    expect(s.fleetSelection).toBe(s.game.fleets[0].id);
    expect(text(panel())).toContain(`Sail to ${target.name} at End Turn.`);
    act(() => fireEvent.click(within(panel()).getByRole('button', { name: 'Cancel fleet order' })));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toBeUndefined();
  });

  it('FR-1062 its Close, Escape and a second click on the squadron drop the selection and the panel', () => {
    render(<MapView />);
    act(() => fireEvent.click(ours()));
    act(() => fireEvent.click(within(panel()).getByRole('button', { name: 'Close Fleet operations' })));
    expect(useGameStore.getState().fleetSelection).toBeNull();
    expect(screen.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    expect(useGameStore.getState().mapStatus ?? null).toBeNull();
    act(() => fireEvent.click(ours()));
    act(() => deselectOneStep());
    expect(screen.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    act(() => fireEvent.click(ours()));
    act(() => fireEvent.click(ours()));
    expect(screen.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
  });

  it('FR-1062 the panel answers for the squadron selected: ours away, the ships at the home berth are named as joining it', () => {
    const base = withOurSquadron();
    const approach = homeApproach(base, N2)!;
    // one more Frigate at the berth while the squadron holds off the rival capital
    const away = { ...base.fleets[0], location: approach.seaId, approach } as GameState['fleets'][number];
    const home = { ...newHomeSquadron(base.nations[0], [ship(3)]) };
    useGameStore.setState({ game: { ...base, fleets: [away, home] } });
    render(<MapView />);
    act(() => useGameStore.getState().selectFleet(away.id));
    expect(text(panel())).toContain('At home berth: 1 Frigate. These ships join the squadron when it returns.');
    expect(within(panel()).getByRole('button', { name: 'Return to berth' })).toBeTruthy();
  });
});
