// FR-882: old saves and recorded Orders replay unchanged. The tick box adds nothing to an Order that was recorded without
// a `mealFloor`, and a human Order recorded with one (FR-652 allows the field) replays to the same state as it was played.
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

it('FR-882 a save from before the tick box replays to the state it was saved in: its freight Orders carry no floor and set none', () => {
  const raw = gunzipSync(readFileSync(join(__dirname, 'fixtures/main-765fcaa-turn-10.json.gz'))).toString();
  const saved = load(raw);
  const freight = saved.orderLog.flatMap(entry => entry.orders).filter(order => order.kind === 'setTransportAllocations');
  expect(freight.length).toBeGreaterThan(0);
  for (const order of freight) expect(order).not.toHaveProperty('mealFloor');
  const replayed = replaySession(saved);
  expect(replayed).toEqual(saved.game);
  expect(replayed.transportMealFloorByNation?.[N1]).toBeUndefined();
});

it('FR-882 a floor sent by the human is recorded in the log, survives a save and replays to the state it was played in', () => {
  const live = createGameStore({ seed: 1 });
  const ticked = { kind: 'setTransportAllocations', nationId: N1, allocations: { cotton: 1 }, mealFloor: 2 } as const;
  expect(live.getState().submitOrder(ticked)).toEqual({ ok: true });
  expect(live.getState().game.transportMealFloorByNation).toEqual({ [N1]: 2 });
  live.getState().advanceTurn();
  const saved = load(serializeSave(saveOf(live.getState())));
  expect(saved.orderLog.flatMap(entry => entry.orders)).toContainEqual(ticked);
  expect(replaySession(saved)).toEqual(live.getState().game);
});

it('FR-882 the same freight Order sent unticked after a ticked one clears the floor, live and on replay', () => {
  const live = createGameStore({ seed: 1 });
  expect(live.getState().submitOrder({ kind: 'setTransportAllocations', nationId: N1, allocations: { cotton: 1 }, mealFloor: 2 })).toEqual({ ok: true });
  expect(live.getState().submitOrder({ kind: 'setTransportAllocations', nationId: N1, allocations: { cotton: 1 } })).toEqual({ ok: true });
  expect(live.getState().game.transportMealFloorByNation?.[N1]).toBeUndefined();
  live.getState().advanceTurn();
  const saved = load(serializeSave(saveOf(live.getState())));
  expect(replaySession(saved)).toEqual(live.getState().game);
  expect(replaySession(saved).transportMealFloorByNation?.[N1]).toBeUndefined();
});
