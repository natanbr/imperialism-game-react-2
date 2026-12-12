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
import { fleetArms, homeApproach, pendingFleetMission } from '@/engine/navy/fleets';
import { setPair } from '../engine/fixtures';
import { MapView } from '@/components/MapView';
import { HUD } from '@/components/HUD';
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
/** FR-1307: the Fleet operations are the HUD's Details card of the selected squadron; opened when not open yet. */
const panel = () => {
  if (!screen.queryByRole('region', { name: 'Fleet operations' })) fireEvent.click(screen.getByTestId('fleet-details'));
  return screen.getByRole('region', { name: 'Fleet operations' });
};
const Page = () => (
  <>
    <MapView />
    <HUD />
  </>
);

describe('FR-1062 our squadron selected on the map shows its Fleet operations there', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('FR-1062 FR-1307 none until a squadron is selected; then its orders in the HUD, and Details opens a card named for the squadron with its report', () => {
    render(<Page />);
    expect(screen.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    act(() => fireEvent.click(ours()));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(text(screen.getByTestId('fleet-status'))).toMatch(/^Home berth in .* · 2 Frigates · 4 ARMS · 6 firepower$/);
    const card = panel().closest('[role="dialog"]') as HTMLElement;
    expect(within(card).getByRole('heading', { level: 2 }).textContent).toBe('Testland squadron');
    const report = within(panel()).getByRole('region', { name: 'Task Force Report' });
    expect(text(report)).toContain('Force currently located at the home berth');
    expect(text(report)).toContain('Composition 2 Frigates');
    expect(text(within(panel()).getByRole('status'))).toMatch(/^Home berth in .* · 2 Frigates · 4 ARMS · 6 firepower$/);
    expect(within(panel()).getByLabelText('Destination coast')).toBeTruthy();
    expect(within(panel()).getByRole('button', { name: 'Sail' })).toBeTruthy();
  });

  it('FR-1062 Sail sends setFleetMission, says it in the pending line and keeps the squadron selected', () => {
    render(<Page />);
    act(() => fireEvent.click(ours()));
    const game = useGameStore.getState().game;
    const target = capitalProvinceOf(game, N2)!;
    const opened = panel();
    act(() => fireEvent.change(within(opened).getByLabelText('Destination coast'), { target: { value: target.id } }));
    expect(text(within(panel()).getByTestId('voyage-estimate'))).toMatch(new RegExp(`^The voyage to ${target.name} takes \\d turns? at 3 sea zones a turn\\.$`));
    act(() => fireEvent.click(within(panel()).getByRole('button', { name: 'Sail' })));
    console.log('DBG', useGameStore.getState().fleetSelection, !!screen.queryByTestId('fleet-orders'), !!screen.queryByRole('dialog'));
    const s = useGameStore.getState();
    expect(pendingFleetMission(s.game, N1)).toMatchObject({ mission: 'sail', provinceId: target.id });
    expect(s.fleetSelection).toBe(s.game.fleets[0].id);
    expect(text(panel())).toContain(`Sail to ${target.name} at End Turn.`);
    act(() => fireEvent.click(within(panel()).getByRole('button', { name: 'Cancel fleet order' })));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toBeUndefined();
  });

  it('FR-1062 FR-1307 the card\'s Close keeps the squadron selected; Escape and a second click on the squadron drop the selection and its orders', () => {
    render(<Page />);
    act(() => fireEvent.click(ours()));
    panel();
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Close Fleet operations' })));
    expect(screen.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    expect(useGameStore.getState().fleetSelection).not.toBeNull();
    act(() => fireEvent.click(ours()));
    expect(useGameStore.getState().fleetSelection).toBeNull();
    expect(screen.queryByTestId('fleet-orders')).toBeNull();
    act(() => deselectOneStep());
    expect(screen.queryByTestId('fleet-orders')).toBeNull();
  });

  it('FR-1062 the panel answers for the squadron selected: ours away, the ships at the home berth are named as joining it', () => {
    const base = withOurSquadron();
    const approach = homeApproach(base, N2)!;
    // one more Frigate at the berth while the squadron holds off the rival capital
    const away = { ...base.fleets[0], location: approach.seaId, approach } as GameState['fleets'][number];
    const home = { ...newHomeSquadron(base.nations[0], [ship(3)]) };
    useGameStore.setState({ game: { ...base, fleets: [away, home] } });
    render(<Page />);
    act(() => useGameStore.getState().selectFleet(away.id));
    expect(text(panel())).toContain('At home berth: 1 Frigate. These ships join the squadron when it returns.');
    expect(within(panel()).getByRole('button', { name: 'Return to berth' })).toBeTruthy();
  });

  it('FR-1062 the home squadron names another squadron\'s pending order and refuses Sail while that one is at sea', () => {
    const base = withOurSquadron();
    const approach = homeApproach(base, N2)!;
    const away = { ...base.fleets[0], name: 'First squadron', location: approach.seaId, approach } as GameState['fleets'][number];
    const home = { ...newHomeSquadron(base.nations[0], [ship(3)]), name: 'Second squadron' };
    useGameStore.setState({ game: { ...base, fleets: [away, home] } });
    act(() => useGameStore.getState().submitOrder({ kind: 'setFleetMission', nationId: N1, fleetId: away.id, mission: 'return' }));
    expect(pendingFleetMission(useGameStore.getState().game, N1)).toMatchObject({ fleetId: away.id, mission: 'return' });
    render(<Page />);
    act(() => useGameStore.getState().selectFleet(home.id));
    expect(text(within(panel()).getByTestId('other-pending'))).toBe('Orders pending for First squadron: select it to change them.');
    expect(within(panel()).queryByRole('button', { name: 'Cancel fleet order' })).toBeNull();
    const sail = within(panel()).getByRole('button', { name: 'Sail' }) as HTMLButtonElement;
    expect(sail.disabled).toBe(true);
    const reason = document.getElementById(sail.getAttribute('aria-describedby') ?? '');
    expect(text(reason!)).toBe(`Only one squadron can be at sea: First squadron is off ${capitalProvinceOf(base, N2)!.name}. Return it to berth first.`);
    // the squadron away has its own pending line, not the note
    act(() => useGameStore.getState().selectFleet(away.id));
    expect(within(panel()).queryByTestId('other-pending')).toBeNull();
    expect(text(panel())).toContain('Return to berth at End Turn.');
  });

  it('FR-1062 FR-1307 Escape in the Destination coast field closes the card; the squadron stays selected', () => {
    render(<Page />);
    act(() => fireEvent.click(ours()));
    const coast = within(panel()).getByLabelText('Destination coast');
    coast.focus();
    act(() => { fireEvent.keyDown(coast, { key: 'Escape' }); });
    expect(screen.queryByRole('region', { name: 'Fleet operations' })).toBeNull();
    expect(screen.getByTestId('fleet-orders')).toBeTruthy();
  });
});

// FR-1120, FR-1211 (roadmap J16; the original's Blockade and Landing site look alike, and the attack comes a turn later)
describe('FR-1211 Fleet operations name the mission and when a landing can attack', () => {
  /** Our squadron off the rival capital's coast at war; `siteSince` sets a landing site from that turn. */
  function offTheirCoast(siteSince?: number) {
    const base = setPair(withOurSquadron(), N1, N2, { war: { since: 1, aggressors: [N1] } });
    const approach = homeApproach(base, N2)!;
    const away = { ...base.fleets[0], location: approach.seaId, approach, ...(siteSince !== undefined && { siteSinceTurn: siteSince }) } as GameState['fleets'][number];
    useGameStore.setState({ ...useGameStore.getInitialState(), game: { ...base, fleets: [away] }, activeNationId: N1 });
    render(<Page />);
    act(() => useGameStore.getState().selectFleet(away.id));
    return { away, name: base.provinces.find((p) => p.id === approach.provinceId)!.name };
  }

  it('FR-1211 Set landing site names the mission, when the troops can attack and the force size', () => {
    const { away, name } = offTheirCoast();
    const opened = panel();
    act(() => fireEvent.click(within(opened).getByRole('button', { name: 'Set landing site' })));
    expect(text(within(panel()).getByTestId('fleet-mission'))).toBe(`Mission: Landing site ${name}. Troops can attack ${name} from next turn; force size up to ${fleetArms(away)}.`);
  });

  it('FR-1211 a landing site set last turn: the troops can attack now', () => {
    const turn = withOurSquadron().turn;
    const { away, name } = offTheirCoast(turn - 1);
    expect(text(within(panel()).getByTestId('landing-site'))).toBe(`Landing site ${name}: troops can attack ${name} now; force size up to ${fleetArms(away)}.`);
  });

  it('FR-1211 a landing site set this turn: from next turn', () => {
    const turn = withOurSquadron().turn;
    const { away, name } = offTheirCoast(turn);
    expect(text(within(panel()).getByTestId('landing-site'))).toBe(`Landing site ${name}: troops can attack ${name} from turn ${turn + 1}; force size up to ${fleetArms(away)}.`);
  });
});
