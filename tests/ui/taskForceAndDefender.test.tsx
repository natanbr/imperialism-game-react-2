// @vitest-environment jsdom
// FR-706 (Task Force Report), FR-707 (defender prompt), FR-703 (a patrol's interception reads "patrol").
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SquadronPanel } from '@/components/navy/SquadronPanel';
import { DefenderPrompt } from '@/components/DefenderPrompt';
import { InterceptionsModal } from '@/components/InterceptionsModal';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { GameEvent, Order } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { addRegiments, ARVELIA, ARVELIA_P, continent, NE1 } from '../engine/armyFixtures';
import { frigate } from '../engine/blockadeFixture';
import { setPair } from '../engine/fixtures';
import { text } from './domText';

const N1 = 'nation-1';
const N2 = 'nation-2';
afterEach(cleanup);

const atWar = () => setPair(continent(), N1, N2, { war: { since: 1, aggressors: [N2] } });
/** Our Frigate off Valdoria's home coast, blockading by default. */
const offValdoria = (): GameState => { const s = atWar(); return withFleets(s, [frigate(N1, homeApproach(s, N2)!)]); };

function renderPanel(game: GameState) {
  const orders: Order[] = [];
  // FR-1062: the Fleet operations of our squadron (selected on the map) hold the report
  const fleet = game.fleets.find(f => f.ownerNationId === N1)!;
  render(<SquadronPanel game={game} nation={game.nations[0]} fleet={fleet} submitOrder={o => orders.push(o)} />);
  return { orders, report: screen.getByRole('region', { name: 'Task Force Report' }) };
}

describe('FR-706 Task Force Report', () => {
  it('shows where the force is, its composition, admiral and orders', () => {
    const game = offValdoria();
    const coast = game.provinces.find(p => p.id === homeApproach(game, N2)!.provinceId)!.name;
    const { report } = renderPanel(game);
    // FR-699 (2026-12-02): the sentence goes on with the sea region
    expect(text(report)).toContain(`Force currently located off ${coast}, in the Middle Sea.`);
    expect(text(report)).toContain('Composition 1 Frigate');
    expect(text(report)).toContain('Admiral None');
    expect(text(report)).toContain(`Orders Blockade of ${coast}.`);
  });

  it('OK builds the chosen mission at the destination coast; Blockade at the coast it holds is refused with a reason', () => {
    const game = offValdoria();
    const coastId = homeApproach(game, N2)!.provinceId;
    const { orders, report } = renderPanel(game);
    fireEvent.change(screen.getByLabelText('Destination coast'), { target: { value: coastId } });
    fireEvent.click(within(report).getByRole('radio', { name: 'Patrol' }));
    fireEvent.click(within(report).getByRole('button', { name: 'OK' }));
    expect(orders).toEqual([{ kind: 'setFleetMission', nationId: N1, fleetId: 'fleet-nation-1', mission: 'patrol', provinceId: coastId }]);
    fireEvent.click(within(report).getByRole('radio', { name: 'Blockade' }));
    expect(within(report).getByRole('button', { name: 'OK' })).toHaveProperty('disabled', true);
    expect(text(report)).toContain('The squadron already has these orders here.');
    fireEvent.click(within(report).getByRole('radio', { name: 'Landing' }));
    fireEvent.click(within(report).getByRole('button', { name: 'OK' }));
    expect(orders[1]).toEqual({ kind: 'setFleetMission', nationId: N1, fleetId: 'fleet-nation-1', mission: 'station', provinceId: coastId });
  });

  it('Landing at another coast asks to move there first', () => {
    const game = offValdoria();
    const other = game.provinces.find(p => p.id === 'province-minor-2')!;
    const { report } = renderPanel(game);
    fireEvent.change(screen.getByLabelText('Destination coast'), { target: { value: other.id } });
    fireEvent.click(within(report).getByRole('radio', { name: 'Landing' }));
    expect(within(report).queryByRole('button', { name: 'OK' })).toBeNull();
    expect(text(report)).toContain(`Move to ${other.name} first`);
  });
});

describe('FR-703 the interception dialog names a patrol', () => {
  it('reads "under orders to patrol" for a patrol\'s catch', () => {
    const game = continent();
    const province = game.provinces.find(p => p.ownerId === N1)!;
    const event = { type: 'merchants-intercepted', nationId: N1, blockaderId: N2, ships: 1, provinceId: province.id, seaId: 's', side: 'bought',
      commodity: ResourceType.Cotton, amount: 2, counterpartyId: 'minor-4', mission: 'patrol' } as GameEvent;
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, isInterceptionsOpen: true,
      eventLog: [{ turn: 3, year: 1815, events: [event], treasuries: {} } as never] });
    render(<InterceptionsModal />);
    expect(text(screen.getByTestId('interception'))).toContain('under orders to patrol.');
  });
});

describe('FR-707 defender prompt', () => {
  const threatened = () => addRegiments(setPair(continent(), N1, ARVELIA, { war: { since: 1, aggressors: [ARVELIA] } }), ARVELIA, ARVELIA_P, ['regulars', 'regulars']);
  const start = (game: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });

  it('names the garrison and the enemy, and Deploy for me submits the minister\'s rail moves once', () => {
    start(threatened());
    render(<DefenderPrompt />);
    const dialog = screen.getByRole('dialog', { name: 'Garrison Threatened' });
    expect(text(within(dialog).getByTestId('defender-text'))).toBe(
      'Our garrison in Testland North-East is threatened by the forces of Arvelia, stronger across the border. Do you wish me to deploy the troops for you?');
    expect(text(within(dialog).getByTestId('defender-plan'))).toContain('I would send 2 regiments (strength 26) by rail');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Deploy for me' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const intents = useGameStore.getState().game.intents.filter(i => i.kind === 'army-move');
    expect(intents).toHaveLength(1);
    expect(useGameStore.getState().defenderPromptTurn).toBe(useGameStore.getState().game.turn);
    // FR-738: the troops sent is a success toast
    expect(useGameStore.getState().toasts.map(t => [t.tone, t.text])).toEqual([
      ['success', 'The Defense Minister sends 2 regiments by rail to Testland North-East at End Turn.']]);
  });

  it('FR-738 Deploy for me with no regiment that can go warns with a warning toast', () => {
    const game = threatened();
    start({ ...game, armies: game.armies.filter(a => a.ownerId !== N1) });
    render(<DefenderPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Deploy for me' }));
    expect(useGameStore.getState().toasts.map(t => [t.tone, t.text])).toEqual([
      ['warning', 'No free regiment can reach Testland North-East by rail this turn.']]);
  });

  it('I will deploy opens the Army screen at the province and submits nothing', () => {
    start(threatened());
    render(<DefenderPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'I will deploy' }));
    expect(useGameStore.getState().armyProvinceId).toBe(NE1);
    expect(useGameStore.getState().game.intents).toEqual([]);
  });

  it('closing keeps it away this turn; it comes back the next turn', () => {
    start(threatened());
    render(<DefenderPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Close garrison threatened' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().game.intents).toEqual([]);
    const game = useGameStore.getState().game;
    act(() => useGameStore.setState({ game: { ...game, turn: game.turn + 1 } }));
    expect(screen.getByRole('dialog', { name: 'Garrison Threatened' })).toBeTruthy();
  });

  it('waits while an offer is unanswered, then opens once it is closed', () => {
    const game: GameState = { ...threatened(), turn: 2, proposals: [{ id: 'proposal-x', fromId: N2, toId: N1, kind: 'alliance', turn: 1 }] };
    start(game);
    render(<DefenderPrompt />);
    expect(screen.queryByRole('dialog', { name: 'Garrison Threatened' })).toBeNull();
    act(() => useGameStore.getState().dismissProposal('proposal-x'));
    expect(screen.getByRole('dialog', { name: 'Garrison Threatened' })).toBeTruthy();
  });

  it('nothing at peace, and nothing while another dialog is open', () => {
    start(continent());
    render(<DefenderPrompt />);
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    start(threatened());
    useGameStore.setState({ isWarehouseOpen: true });
    render(<DefenderPrompt />);
    expect(screen.queryByRole('dialog', { name: 'Garrison Threatened' })).toBeNull();
  });
});
