// FR-882: old saves and recorded Orders replay unchanged, and the flag of the tick box (contract of the orchestrator,
// 2026-12-04: the human's Order carries `feedWorkersFirst: true`, never a number) is recorded, saved and replayed like any
// Order. The logistics phase computes the floor every turn from the state, so a replay needs nothing but the flag.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { N1 } from '../engine/fixtures';

function load(raw: string) {
  const slot = readSave({ getItem: () => raw });
  if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
  return slot.save;
}

it('FR-882 a save from before the tick box replays to the state it was saved in: its freight Orders carry no flag or floor and set none', () => {
  const raw = gunzipSync(readFileSync(join(__dirname, 'fixtures/main-765fcaa-turn-10.json.gz'))).toString();
  const saved = load(raw);
  const freight = saved.orderLog.flatMap(entry => entry.orders).filter(order => order.kind === 'setTransportAllocations');
  expect(freight.length).toBeGreaterThan(0);
  for (const order of freight) {
    expect(order).not.toHaveProperty('mealFloor');
    expect(order).not.toHaveProperty('feedWorkersFirst');
  }
  const replayed = replaySession(saved);
  expect(replayed).toEqual(saved.game);
  expect(replayed.transportMealFloorByNation?.[N1]).toBeUndefined();
  expect(replayed).not.toHaveProperty('transportFeedWorkersFirstByNation');
});

const freight = (allocations: Record<string, number>, feedWorkersFirst = false) =>
  ({ kind: 'setTransportAllocations', nationId: N1, allocations, ...(feedWorkersFirst && { feedWorkersFirst: true as const }) }) as const;

it('FR-882 an Order with the flag is recorded in the log, stored in the state and replays to the state it was played in', () => {
  const live = createGameStore({ seed: 1 });
  const ticked = freight({ cotton: 1 }, true);
  expect(live.getState().submitOrder(ticked)).toEqual({ ok: true });
  expect(live.getState().game.transportFeedWorkersFirstByNation).toEqual({ [N1]: true });
  expect(live.getState().game.transportMealFloorByNation?.[N1]).toBeUndefined();
  live.getState().advanceTurn();
  const saved = load(serializeSave(saveOf(live.getState())));
  expect(saved.orderLog.flatMap(entry => entry.orders)).toContainEqual(ticked);
  expect(replaySession(saved)).toEqual(live.getState().game);
});

it('FR-882 a save with the flag round-trips: the flag is in the saved game, and the replay of its log, over two turns with no new Order, equals it', () => {
  const live = createGameStore({ seed: 1 });
  expect(live.getState().submitOrder(freight({ cotton: 1 }, true))).toEqual({ ok: true });
  live.getState().advanceTurn();
  live.getState().advanceTurn();
  const saved = load(serializeSave(saveOf(live.getState())));
  expect(saved.game.transportFeedWorkersFirstByNation).toEqual({ [N1]: true });
  expect(saved.game).toEqual(live.getState().game);
  expect(replaySession(saved)).toEqual(live.getState().game);
});

it('FR-882 a save made in the middle of a turn keeps the flag in the Orders of the turn and in the game', () => {
  const live = createGameStore({ seed: 1 });
  const ticked = freight({ cotton: 1 }, true);
  expect(live.getState().submitOrder(ticked)).toEqual({ ok: true });
  const saved = load(serializeSave(saveOf(live.getState())));
  expect(saved.ordersThisTurn).toContainEqual(ticked);
  expect(saved.game.transportFeedWorkersFirstByNation).toEqual({ [N1]: true });
});

it('FR-882 the same freight Order sent unticked after a ticked one clears the flag, live and on replay', () => {
  const live = createGameStore({ seed: 1 });
  expect(live.getState().submitOrder(freight({ cotton: 1 }, true))).toEqual({ ok: true });
  expect(live.getState().submitOrder(freight({ cotton: 1 }))).toEqual({ ok: true });
  expect(live.getState().game.transportFeedWorkersFirstByNation?.[N1]).toBeUndefined();
  live.getState().advanceTurn();
  const saved = load(serializeSave(saveOf(live.getState())));
  expect(replaySession(saved)).toEqual(live.getState().game);
  expect(replaySession(saved).transportFeedWorkersFirstByNation?.[N1]).toBeUndefined();
});

it('FR-882 a human Order recorded under 48973c4 with a numeric floor (FR-652 still allows the field) replays to the state it was played in, and sets no flag', () => {
  const live = createGameStore({ seed: 1 });
  const numeric = { kind: 'setTransportAllocations', nationId: N1, allocations: { cotton: 1 }, mealFloor: 2 } as const;
  expect(live.getState().submitOrder(numeric)).toEqual({ ok: true });
  expect(live.getState().game.transportMealFloorByNation).toEqual({ [N1]: 2 });
  expect(live.getState().game).not.toHaveProperty('transportFeedWorkersFirstByNation');
  live.getState().advanceTurn();
  const saved = load(serializeSave(saveOf(live.getState())));
  expect(replaySession(saved)).toEqual(live.getState().game);
});
