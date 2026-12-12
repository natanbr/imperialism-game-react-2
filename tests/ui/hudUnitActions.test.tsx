// @vitest-environment jsdom
// Roadmap L review round. FR-1301: a HUD unit button with a refusal is aria-disabled, says why in its tooltip and does
// nothing on a click. FR-1303: No orders this turn and Sleep set a unit aside (Next unit and the idle count pass over it);
// End Turn ends "No orders this turn"; any accepted order to a unit wakes it; a sleeping key whose unit is gone is dropped.
// FR-1306: a squadron's refusal is a sentence, never the raw "not possible on that tile". FR-1309: a new selection shows
// Orders; a selection dropped (End Turn) leaves the tab as it is; Escape and a news place line drop what outranks them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { newGame } from '@/engine/newGame';
import { approachesOf } from '@/engine/navy/approaches';
import { HudAction } from '@/components/HUD/orders/HudAction';
import { CivilianOrders } from '@/components/HUD/orders/CivilianOrders';
import { HUD } from '@/components/HUD';
import { showTile } from '@/components/HUD/showTile';
import { asideOf, idleCivilians, nextCivilian } from '@/components/nextCivilian';
import { fleetOrderRefusal } from '@/components/navy/SquadronPanel';
import { REFUSAL_TEXT } from '@/components/gameText';
import { deselectOneStep } from '@/hooks/useMapKeyboard';
import { armyKey, stillThere, unitKeysOf } from '@/store/controls/unitOrdersSlice';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { WorkerType } from '@/types/Workers';
import { game, N1, workerId } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();
afterEach(cleanup);

const store = () => useGameStore.getState();
const start = (state: GameState = game(), extra: Partial<ReturnType<typeof store>> = {}) =>
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...extra });

describe('FR-1301 a HUD unit button', () => {
  it('FR-1301 with a refusal: aria-disabled, the tooltip "name: reason", the reason as its description, a click does nothing', () => {
    const onClick = vi.fn();
    render(<HudAction name="Sleep" caption="Sleep" icon="sleep" refusal="No regiment here waits for orders." onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Sleep' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.getAttribute('title')).toBe('Sleep: No regiment here waits for orders.');
    expect(button.hasAttribute('data-blocked')).toBe(true);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('FR-1301 without one: enabled, a click sends', () => {
    const onClick = vi.fn();
    render(<HudAction name="Next unit" caption="Next" icon="next" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Next unit' });
    expect(button.getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('FR-1303 No orders this turn and Sleep', () => {
  const farmer = workerId(N1, WorkerType.Farmer);

  it('FR-1303 No orders this turn sets the civilian aside and selects the next one; Next unit and the idle list pass over it', () => {
    start(game(), { selectedWorkerId: farmer, selectedTileId: '1-1' });
    render(<CivilianOrders workerId={farmer} />);
    fireEvent.click(screen.getByRole('button', { name: 'No orders this turn' }));
    expect(store().skippedUnitIds).toEqual([farmer]);
    expect(store().selectedWorkerId).not.toBe(farmer);
    const aside = asideOf(store());
    expect(idleCivilians(store().game, N1, aside).map((w) => w.id)).not.toContain(farmer);
    expect(idleCivilians(store().game, N1).map((w) => w.id)).toContain(farmer);
    // Cycling from any civilian never lands on it
    let at: string | undefined;
    for (let i = 0; i < 12; i++) {
      at = nextCivilian(store().game, N1, at, aside);
      expect(at).not.toBe(farmer);
    }
  });

  it('FR-1303 Sleep sets it aside until Wake; the Wake button takes it back', () => {
    start(game(), { selectedWorkerId: farmer, selectedTileId: '1-1' });
    const { rerender } = render(<CivilianOrders workerId={farmer} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sleep' }));
    expect(store().sleepingUnitIds).toEqual([farmer]);
    act(() => store().selectWorker(farmer));
    rerender(<CivilianOrders workerId={farmer} />);
    fireEvent.click(screen.getByRole('button', { name: 'Wake' }));
    expect(store().sleepingUnitIds).toEqual([]);
  });

  it('FR-1303 End Turn ends "No orders this turn" and keeps Sleep for a unit still there; a gone army\'s key is dropped', () => {
    start(game(), { skippedUnitIds: [farmer], sleepingUnitIds: [farmer, armyKey('province-nowhere')] });
    act(() => store().advanceTurn());
    expect(store().skippedUnitIds).toEqual([]);
    expect(store().sleepingUnitIds).toEqual([farmer]);
  });

  it('FR-1303 an accepted order to a unit wakes it and ends its skip; a refused one does not', () => {
    start(game(), { skippedUnitIds: [farmer], sleepingUnitIds: [farmer] });
    act(() => void store().submitOrder({ kind: 'disbandCivilian', nationId: 'nation-2', workerId: farmer }));
    expect(store().sleepingUnitIds).toEqual([farmer]);
    act(() => void store().submitOrder({ kind: 'disbandCivilian', nationId: N1, workerId: farmer }));
    expect([store().skippedUnitIds, store().sleepingUnitIds]).toEqual([[], []]);
  });

  it('FR-1303 the keys an order names: a civilian, a squadron, an army by the province it leaves', () => {
    expect(unitKeysOf({ kind: 'disbandCivilian', nationId: N1, workerId: 'w1' })).toEqual(['w1']);
    expect(unitKeysOf({ kind: 'setFleetMission', nationId: N1, fleetId: 'f1', mission: 'return' })).toEqual(['f1']);
    expect(unitKeysOf({ kind: 'moveArmy', nationId: N1, fromProvinceId: 'p1', toProvinceId: 'p2', regimentIds: [] })).toEqual(['army:p1']);
    const s = game();
    expect(stillThere(s, N1, farmer)).toBe(true);
    expect(stillThere(s, N1, 'worker-gone')).toBe(false);
  });
});

describe('FR-1306 a squadron refusal is a sentence', () => {
  it('FR-1306 no mission to any coast, in port or off a coast, reads "not possible on that tile"', () => {
    const base = newGame({ seed: 1, world: 'continent', landEdition: 2 });
    const ship = (n: number): Ship => {
      const { type, firepower, range, armour, hull, battleMove, speed } = WARSHIPS.frigate;
      return { id: `${N1}-0-frigate-${n}`, type, firepower, range, armour, hull, battleMove, speed, experience: 0 };
    };
    const g = { ...base, fleets: [newHomeSquadron(base.nations[0], [ship(1)])] };
    const fleetId = g.fleets[0].id;
    const raw = REFUSAL_TEXT['invalid-target'];
    const coasts = g.provinces.filter((p) => approachesOf(g, p.id).length > 0);
    let refused = 0;
    for (const mission of ['sail', 'station', 'return', 'patrol', 'blockade', 'move', 'sortie', 'cancel'] as const) {
      for (const province of [undefined, ...coasts]) {
        const reason = fleetOrderRefusal(g, { kind: 'setFleetMission', nationId: N1, fleetId, mission, provinceId: province?.id } as never);
        if (reason === undefined) continue;
        refused++;
        expect(reason, `${mission} ${province?.id}`).not.toContain(raw);
        expect(reason).toMatch(/^[A-Z].*\.$/);
      }
    }
    expect(refused).toBeGreaterThan(0);
  });
});

describe('FR-1309 the tabs follow the selection', () => {
  it('FR-1309 a new selection shows Orders; a selection dropped (End Turn clears the squadron) leaves Help open', () => {
    start();
    render(<HUD initialTab="help" />);
    const tab = (name: string) => screen.getByTestId(`hud-tab-${name}`);
    expect(tab('help').getAttribute('aria-selected')).toBe('true');
    act(() => store().selectTile('0-0'));
    expect(tab('orders').getAttribute('aria-selected')).toBe('true');
    fireEvent.click(tab('help'));
    act(() => store().selectTile(undefined));
    expect(tab('help').getAttribute('aria-selected')).toBe('true');
  });

  it('FR-1305 Escape drops an army shown in the pane with no regiments picked', () => {
    start(game(), { hudArmyProvinceId: 'province-x', armySelection: null });
    deselectOneStep();
    expect(store().hudArmyProvinceId).toBeNull();
  });

  it('FR-1309 a news place line drops a selected squadron and army, so Tile Info shows the tile', () => {
    start(game(), { fleetSelection: 'fleet-1', hudArmyProvinceId: 'province-x' });
    showTile('0-0');
    expect([store().fleetSelection, store().hudArmyProvinceId, store().armySelection, store().selectedTileId]).toEqual([null, null, null, '0-0']);
  });

  it('FR-1302 a civilian picked drops the army selection, so the next map click is the civilian\'s', () => {
    start(game(), { armySelection: { provinceId: 'province-x', regimentIds: ['r1'] } as never });
    act(() => store().selectWorker(workerId(N1, WorkerType.Farmer)));
    expect(store().armySelection).toBeNull();
  });
});
