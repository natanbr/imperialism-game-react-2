// @vitest-environment jsdom
// FR-1215, FR-1216 (J12, OC-32; rules 11 §3.1 "number key 4 opens the screen"): F5 selects the next idle civilian, F6 the
// next free army, F7 the next idle squadron, 4 opens Diplomacy; never from a form field or under a dialog. The continent,
// seed 1, with a home squadron of two Frigates as FR-1092's test.
import { beforeEach, describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { newGame } from '@/engine/newGame';
import { idleCivilians, nextCivilian } from '@/components/nextCivilian';
import { selectNextCivilian } from '@/hooks/mapActions';
import { selectNextOfKind } from '@/components/army/NextArmyButton';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { WorkerStatus } from '@/types/Workers';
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
const tileOf = (game: GameState, workerId: string) => game.map.tiles.flat().find((t) => t.workers.some((w) => w.id === workerId))!.id;

describe('FR-1215 the next idle civilian', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('our available civilians in map order; F5 selects each in turn with its tile, centres the map and wraps', () => {
    const game = store().game;
    const idle = idleCivilians(game, N1);
    expect(idle.length).toBeGreaterThan(1);
    expect(idle.every((w) => w.nationId === N1 && w.status === WorkerStatus.Available)).toBe(true);
    expect(nextCivilian(game, N1, undefined)).toBe(idle[0].id);
    expect(nextCivilian(game, N1, idle[idle.length - 1].id)).toBe(idle[0].id);
    const seen: string[] = [];
    for (let i = 0; i <= idle.length; i++) {
      const moves = store().cameraMoves;
      selectNextCivilian();
      seen.push(store().selectedWorkerId!);
      expect(store().selectedTileId).toBe(tileOf(game, store().selectedWorkerId!));
      expect(store().cameraMoves).toBe(moves + 1);
      expect(store().mapStatus?.text).toContain('selected');
    }
    expect(seen).toEqual([...idle.map((w) => w.id), idle[0].id]);
  });

  it('a civilian that has its orders drops out; none left says so', () => {
    const game = store().game;
    const busy = game.map.tiles.map((row) => row.map((t) => ({ ...t, workers: t.workers.map((w) => (w.nationId === N1 ? { ...w, status: WorkerStatus.Working } : w)) })));
    useGameStore.setState({ game: { ...game, map: { ...game.map, tiles: busy } } });
    expect(idleCivilians(store().game, N1)).toEqual([]);
    selectNextCivilian();
    expect(store().selectedWorkerId).toBeUndefined();
    expect(store().mapStatus?.text).toBe('Every civilian of ours has its orders this turn.');
  });
});

describe('FR-1215 F6 armies only, F7 squadrons only', () => {
  beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: withOurSquadron(), activeNationId: N1 }));

  it('F6 selects an army and never the squadron; F7 the squadron and never an army', () => {
    selectNextOfKind('army');
    expect(store().armySelection).not.toBeNull();
    expect(store().fleetSelection).toBeNull();
    selectNextOfKind('army');
    expect(store().armySelection).not.toBeNull();
    selectNextOfKind('squadron');
    expect(store().fleetSelection).toBe(store().game.fleets[0].id);
    selectNextOfKind('squadron');
    expect(store().fleetSelection).toBe(store().game.fleets[0].id);
  });
});

describe('FR-1216 the keys', () => {
  const press = (key: string, target: EventTarget = document.body) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  };

  it('F5, F6, F7 and 1 to 4 (FR-1402) call their actions and F5 does not reload the page; not from a field or under a dialog', () => {
    const calls: string[] = [];
    renderHook(() =>
      useKeyboardShortcuts({
        onAdvanceTurn: () => calls.push('end'),
        onNextCivilian: () => calls.push('civilian'),
        onNextArmy: () => calls.push('army'),
        onNextSquadron: () => calls.push('squadron'),
        onScreen: { 1: () => calls.push('transport'), 2: () => calls.push('city'), 3: () => calls.push('trade'), 4: () => calls.push('diplomacy') },
      }),
    );
    const f5 = press('F5');
    expect(f5.defaultPrevented).toBe(true);
    press('F6');
    press('F7');
    for (const key of ['1', '2', '3', '4']) press(key);
    expect(calls).toEqual(['civilian', 'army', 'squadron', 'transport', 'city', 'trade', 'diplomacy']);
    const input = document.createElement('input');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(input, dialog);
    try {
      press('4', input);
      press('F5');
      expect(calls).toHaveLength(7);
    } finally {
      input.remove();
      dialog.remove();
    }
  });

  it('FR-1544 no key acts under the pane\'s open Game or Help menu', () => {
    const calls: string[] = [];
    renderHook(() => useKeyboardShortcuts({ onAdvanceTurn: () => calls.push('end'), onNextCivilian: () => calls.push('civilian') }));
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    document.body.append(menu);
    try {
      press('n');
      press('F5');
      expect(calls).toEqual([]);
    } finally {
      menu.remove();
    }
    press('n');
    expect(calls).toEqual(['end']);
  });
});

describe('FR-1417 the keys 1 to 4 from one main screen to another', () => {
  const press = (key: string, target: Element = document.body) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  const setup = (html: string) => {
    document.body.innerHTML = html;
    const pressed: string[] = [];
    const { unmount } = renderHook(() => useKeyboardShortcuts({ onAdvanceTurn: () => pressed.push('n'), onScreen: { 3: () => pressed.push('3') } }));
    return { pressed, done: () => { unmount(); document.body.innerHTML = ''; } };
  };
  const SCREEN = '<div role="dialog"><div data-testid="screen-switch"></div><input type="range"><input type="number"></div>';

  it('work with a main screen open, also on its slider, not in its number field; "n" stays off', () => {
    const { pressed, done } = setup(SCREEN);
    press('3');
    press('3', document.querySelector('[type="range"]')!);
    press('3', document.querySelector('[type="number"]')!);
    press('n');
    expect(pressed).toEqual(['3', '3']);
    done();
  });

  it('not under another dialog, nor with a question over the screen', () => {
    for (const html of ['<div role="dialog"></div>', `${SCREEN}<div role="dialog"></div>`]) {
      const { pressed, done } = setup(html);
      press('3');
      expect(pressed).toEqual([]);
      done();
    }
  });
});
