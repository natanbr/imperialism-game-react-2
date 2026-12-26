// @vitest-environment jsdom
// FR-1414, FR-1415 (test plan E11, the original's order flow): the next waiting civilian is selected after an order to a
// civilian, after Advance Turn and in a new game; the work list shows the least developed tiles first.
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { newGame } from '@/engine/newGame';
import { cameraOnTile, isTileInView, mapAreaOf } from '@/components/camera';
import { HUD } from '@/components/HUD';
import { CivilianWorkList } from '@/components/CivilianWorkList';
import { idleCivilians, NO_CIVILIAN_TEXT } from '@/components/nextCivilian';
import { findWorker } from '@/engine/orders/queries';
import { workSites } from '@/engine/orders/workSites';
import { endTurnAndGoOn, goOnAfterCivilianOrder, selectWaitingCivilian, startGameOnCapital } from '@/hooks/mapActions';
import { submitOrAsk } from '@/hooks/tileClickOrders';
import { useGameStore } from '@/store/rootStore';
import { WorkerStatus, WorkerType } from '@/types/Workers';
import type { GameState } from '@/types/GameState';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const store = () => useGameStore.getState();
const idle = () => idleCivilians(store().game, N1).map((w) => w.id);
const everyOneBusy = (game: GameState): GameState => ({
  ...game,
  map: { ...game.map, tiles: game.map.tiles.map((row) => row.map((t) => ({ ...t, workers: t.workers.map((w) => ({ ...w, status: WorkerStatus.Working })) }))) },
});

beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game: newGame({ seed: 1 }), activeNationId: N1 }));

describe('FR-1414 the next waiting civilian', () => {
  it('an accepted order hands over to the next one, named in the map line; it passes over one asleep or skipped', () => {
    const [first, second, third, fourth] = idle();
    act(() => {
      store().sleepUnit(second);
      store().skipUnit(third);
      store().selectWorker(first);
    });
    const from = findWorker(store().game, first)!.tile;
    const to = store().game.map.tiles.flat().find((t) => t.ownerNationId === N1 && t.id !== from.id)!;
    act(() => submitOrAsk({ kind: 'moveWorker', nationId: N1, workerId: first, toTileId: to.id }, to.id));
    expect(idle()).not.toContain(first);
    expect(store().selectedWorkerId).toBe(fourth);
    expect(store().selectedTileId).toBe(findWorker(store().game, fourth)!.tile.id);
    expect(store().mapStatus?.text).toContain('selected at');
  });

  it("what the click itself said stays in the map's line", () => {
    act(() => {
      store().showMapStatus('Moved only.');
      goOnAfterCivilianOrder(undefined, 'Moved only.');
    });
    expect(store().mapStatus?.text).toBe('Moved only.');
    expect(store().selectedWorkerId).toBe(idle()[0]);
  });

  it('with none left nothing is selected but the tile of the order, and the line says so', () => {
    act(() => {
      useGameStore.setState({ game: everyOneBusy(store().game) });
      goOnAfterCivilianOrder('3-9');
    });
    expect(store().selectedWorkerId).toBeUndefined();
    expect(store().selectedTileId).toBe('3-9');
    expect(store().mapStatus?.text).toBe(NO_CIVILIAN_TEXT);
  });

  it('Advance Turn opens the new turn on a waiting civilian, one still selected and waiting keeps its turn; a new game too', () => {
    act(() => endTurnAndGoOn());
    expect(store().game.turn).toBe(2);
    expect(store().selectedWorkerId).toBe(idle()[0]);
    act(() => {
      useGameStore.setState({ endTurnLocked: false });
      store().selectWorker(idle()[2]);
    });
    const kept = store().selectedWorkerId;
    act(() => endTurnAndGoOn());
    expect(store().game.turn).toBe(3);
    expect(store().selectedWorkerId).toBe(kept);
    act(() => startGameOnCapital({ seed: 3 }));
    expect(store().selectedWorkerId).toBe(idle()[0]);
  });

  it('not while the tutorial runs, whose start drops the selection', () => {
    act(() => {
      selectWaitingCivilian();
      store().startTutorial();
    });
    expect(store().selectedWorkerId).toBeUndefined();
    act(() => endTurnAndGoOn());
    expect(store().selectedWorkerId).toBeUndefined();
  });

  it('the map moves only when the civilian is out of sight', () => {
    const { game } = store();
    const tile = findWorker(game, idle()[0])!.tile;
    const area = mapAreaOf(window);
    const on = cameraOnTile(tile, area, game.map.config, 2);
    act(() => store().zoomTo(2, on));
    expect(isTileInView(tile, on, area, game.map.config, 2)).toBe(true);
    let moves = store().cameraMoves;
    act(() => void selectWaitingCivilian());
    expect(store().cameraMoves).toBe(moves);
    const away = { x: on.x + area.width, y: on.y };
    act(() => {
      store().selectWorker(undefined);
      store().zoomTo(2, away);
    });
    expect(isTileInView(tile, away, area, game.map.config, 2)).toBe(false);
    moves = store().cameraMoves;
    act(() => void selectWaitingCivilian());
    expect(store().cameraMoves).toBe(moves + 1);
    expect({ x: store().cameraX, y: store().cameraY }).toEqual(on);
  });
});

describe('FR-1418 a civilian at work, as the original\'s Civilian Report', () => {
  const report = () => screen.getByTestId('civilian-report');
  const develop = () => {
    const { game } = store();
    const farmer = idleCivilians(game, N1).find((w) => w.type === WorkerType.Farmer)!;
    const site = workSites(game, N1, farmer.id)[0].tileIds[0];
    act(() => {
      store().submitOrder({ kind: 'moveAndStartDevelopment', nationId: N1, workerId: farmer.id, toTileId: site });
      store().selectWorker(farmer.id);
    });
    return farmer.id;
  };

  it('says its order, the time left and what cancelling gives back; the same turn it is taken back at once', () => {
    const cash = store().game.nations[0].treasury;
    const farmer = develop();
    render(<HUD />);
    expect(report().textContent).toMatch(/to level \d · .*If you cancel: the \$[\d,]+ comes back\./);
    fireEvent.click(within(report()).getByRole('button', { name: 'Cancel the job' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store().game.nations[0].treasury).toBe(cash);
    expect(store().selectedWorkerId).toBe(farmer);
    expect(screen.queryByTestId('civilian-report')).toBeNull();
  });

  it('a later turn, when the money is lost, it asks first', () => {
    const farmer = develop();
    act(() => useGameStore.setState((s) => ({ game: { ...s.game, turn: s.game.turn + 1 } })));
    render(<HUD />);
    fireEvent.click(within(report()).getByRole('button', { name: 'Stop the job' }));
    expect(screen.getByRole('dialog').textContent).toContain('paid is lost');
    expect(findWorker(store().game, farmer)!.worker.status).toBe(WorkerStatus.Working);
  });
});

describe('FR-1414 the pane as the turn opens', () => {
  it('the line that names the selected civilian goes with the selection; a refusal stays', () => {
    act(() => selectWaitingCivilian());
    act(() => goOnAfterCivilianOrder(undefined));
    expect(store().mapStatus?.text).toContain('selected at');
    act(() => store().selectWorker(undefined));
    expect(store().mapStatus).toBeNull();
    act(() => { store().selectWorker(idle()[0]); store().showMapStatus('Refused.'); store().selectWorker(undefined); });
    expect(store().mapStatus?.text).toBe('Refused.');
  });


  it('Reports stays open when Escape drops the civilian and leaves its tile', () => {
    act(() => selectWaitingCivilian());
    render(<HUD initialTab="help" />);
    act(() => store().selectWorker(undefined));
    expect(store().selectedTileId).toBeDefined();
    expect(screen.getByTestId('hud-tab-help').getAttribute('aria-selected')).toBe('true');
  });

  it('with Reports open the news stays and nothing is selected; turning to Orders selects the next one waiting', () => {
    act(() => store().selectTile('3-9'));
    render(<HUD initialTab="help" />);
    act(() => endTurnAndGoOn());
    expect(store().selectedWorkerId).toBeUndefined();
    expect(screen.getByTestId('hud-tab-help').getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByTestId('hud-tab-orders'));
    expect(store().selectedWorkerId).toBe(idle()[0]);
    act(() => endTurnAndGoOn());
    expect(store().selectedWorkerId).toBe(idle()[0]);
  });
});

describe('FR-1415 the work list', () => {
  it('a click shows the least developed tile first', () => {
    const base = store().game;
    const farmer = base.map.tiles.flat().flatMap((t) => t.workers).find((w) => w.nationId === N1 && w.type === WorkerType.Farmer)!;
    const group = workSites(base, N1, farmer.id).find((g) => g.tileIds.length > 1)!;
    const [developed, ...rest] = group.tileIds;
    const game: GameState = { ...base, map: { ...base.map, tiles: base.map.tiles.map((row) => row.map((t) =>
      group.tileIds.includes(t.id) ? { ...t, resource: { ...t.resource!, level: t.id === developed ? 1 : 0 } } : t)) } };
    render(<CivilianWorkList game={game} nationId={N1} worker={farmer} />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`${group.tileIds.length}$`) }));
    expect(screen.getByTestId('work-site-status').textContent).toContain(rest[0]);
  });
});
