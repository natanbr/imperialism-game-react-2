// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { readSave, SAVE_KEY, saveOf, writeSave, type SavedGame } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { newGame } from '@/engine/newGame';
import { replaySession } from '@/store/sessionReplay';
import { checkpointDifference, restoreCheckpoint } from '@/store/checkpointStorage';
import { validateOrder } from '@/engine/orders/validate';
import { applyOrder } from '@/engine/orders/apply';
import { sellableStock } from '@/engine/market/sellable';
import type { Order } from '@/engine/orders/Order';
import { GoodsType, MaterialType } from '@/types/Resource';
import { setBuilding, setWarehouse } from '../engine/fixtures';

function read(raw: string) {
  const result = readSave({ getItem: () => raw });
  if (result.kind !== 'usable') throw new Error('Expected a usable version-1 save');
  return result.save;
}

function write(save: SavedGame) {
  expect(writeSave(save, window.localStorage)).toBe(true);
  return window.localStorage.getItem(SAVE_KEY)!;
}

function settledSave() {
  const store = createGameStore({ seed: 1 });
  store.getState().advanceTurn();
  return saveOf(store.getState());
}

it('FR-357 FR-587 keeps one full game on disk and replays every turn since a historical save', () => {
  const capture = gunzipSync(readFileSync(join(__dirname, 'fixtures/main-765fcaa-turn-10.json.gz'))).toString();
  const historical = read(capture);
  const store = createGameStore({ seed: 1 });
  store.getState().restoreGame(historical);
  const allocate = (fish: number) => expect(store.getState().submitOrder({
    kind: 'setTransportAllocations', nationId: historical.activeNationId, allocations: { fish },
  })).toEqual({ ok: true });
  allocate(1);
  store.getState().advanceTurn();
  allocate(2);

  // Task 48 already wrote full checkpoints. Load one, then exercise the browser's next write.
  const oldFormat = JSON.stringify(saveOf(store.getState()));
  const reload = createGameStore({ seed: 1 });
  reload.getState().restoreGame(read(oldFormat));
  for (const turn of [11, 40]) {
    while (reload.getState().game.turn < turn && !reload.getState().game.gameOver) reload.getState().advanceTurn();
    const current = saveOf(reload.getState(), new Date(0));
    expect(current.game.turn).toBe(turn);
    const raw = write(current);
    const ordinarySize = JSON.stringify({ ...current, replayBoundary: undefined }).length;
    const checkpointSize = JSON.stringify(historical.game).length;
    console.info(`Historical continent T${turn}: ${raw.length} characters, ${raw.length - ordinarySize} for replay; full checkpoint ${checkpointSize}.`);
    // FR-627, seed 7 T40: FR-626 progress/checkpoint adds 204 characters (replay delta 10854 -> 10872).
    // FR-622 adds 14 receipts, another 2550 characters. Total 201597 -> 204351. T11 is unchanged.
    // FR-627 under FR-628: towns ship before automatic freight, so delivered town goods change the saved warehouse and
    // the computer's later Orders. T40 204351 -> 204795, replay delta 10872 -> 10899. T11 is unchanged.
    // FR-627 / FR-628: from T26, capped car assignments omit Lumber the computer could not ship.
    // T40 204795 -> 204351 characters, replay overhead 10899 -> 10872. T11 stays at 111446 (+2370).
    // FR-713: the "medals" marker is 2 characters longer than "m18r", and regiments count their battles (T40 +56 more).
    // FR-688 / FR-689: the "conquest" marker is 2 characters longer than "medals" (T11 111448 -> 111450); at T40 the
    // computer's conquered land ships through its former capital and changes its later Orders, 204409 -> 204313, replay overhead 10872 -> 10830.
    // FR-735: last turn's prices for the Board's rise and fall marks (T11 111450 -> 111693, +243; T40 204313 -> 204558, +245).
    // FR-830: the "ports" marker is 3 characters shorter than "conquest" (T11 111693 -> 111690, T40 204558 -> 204555).
    // Tuning 2 (FR-993): the turns played after the load plan with Normal's tuned row; the saved turns replay unchanged
    // (FR-996), so T11 stays at 111690 (+2370). T40 204555 -> 207464, replay overhead 10830 -> 10958.
    // D4 (FR-1019, FR-1022): the turns after the load plan with Normal's D4 row; the saved turns replay unchanged. On the
    // first, turn 10, the capital keep is set to defend (one more Order, and the stance on 3 regiments): T11 111690 ->
    // 111984, replay overhead 2370 -> 2455. T40 207464 -> 207787, replay overhead 10958 (unchanged).
    // FR-1023 (no war fleet the treasury cannot pay the army beside): T40 207787 -> 207673.
    // FR-1202 (J9): the "j9" marker is 3 characters shorter than "ports" (T11 111984 -> 111981, T40 207673 -> 207670).
    // FR-1160, FR-1162 (J5, J11): the Council Projection and Interior Strength placings in the rank history and the "j11"
    // marker (+1): T11 111981 -> 112146, T40 207670 -> 212591.
    // FR-1181, FR-1185 (J15): the latest logged turn's public `trade-round` event (older reports drop theirs):
    // T11 112146 -> 113715, T40 212591 -> 213803.
    // FR-1231 (J4): the marker "j10" -> "j4", one character shorter: T11 113715 -> 113714, T40 213803 -> 213802.
    // FR-1254 (J20): each Great Power's holds in the latest `trade-round` event (+96; FR-1257's purchase turns add
    // nothing here): T11 113714 -> 113810, T40 213802 -> 213898.
    // FR-1245 (J18): the marker "j4" -> "j18", +1 after J20 (J21's "j21" keeps the length): T11 113810 -> 113811, T40 213898 -> 213899.
    // T2 (FR-1273 to FR-1275): the "j25" marker keeps the length; the turns after the load trade at this turn's clearing price
    // and plan with Normal's T2 row (floor $1,500, the late standing bid): T40 213899 -> 211187, replay overhead 10958 -> 10917.
    expect(raw.length).toBe(turn === 40 ? 211187 : 113811);
    expect(raw.length - ordinarySize).toBe(turn === 40 ? 10917 : 2455);
    expect(raw.length - ordinarySize).toBeLessThan(checkpointSize / 2);
    expect(JSON.parse(raw).replayBoundary).not.toHaveProperty('checkpoint');
    const roundTrip = read(raw);
    expect(roundTrip.replayBoundary).toEqual(historical.replayBoundary);
    expect(JSON.stringify(roundTrip.replayBoundary?.checkpoint)).toBe(JSON.stringify(historical.game));
    expect(roundTrip.ordersThisTurn).toEqual(current.ordersThisTurn);
    expect(replaySession(roundTrip)).toEqual(current.game);
    reload.getState().restoreGame(roundTrip);
  }
});

it('FR-357 keeps the Large historical random-map save at turn 40 within the 2,000,000-character app budget', () => {
  // FR-690: pinned on land edition 2. On edition 3 the idle human loses this game to a Council at turn 30 (BACKLOG T-019),
  // so the save would never reach turn 40.
  const store = createGameStore({ game: newGame({ seed: 1, world: 'random', randomMapSize: 'large', landEdition: 2 }) });
  store.getState().advanceTurn();
  const early = saveOf(store.getState());
  const historical = read(JSON.stringify({ ...early, game: { ...early.game, rulesRevision: 'm16.1' } }));
  expect(historical.replayBoundary?.checkpoint?.turn).toBe(2);
  store.getState().restoreGame(historical);
  for (let turn = 2; turn < 40; turn++) store.getState().advanceTurn();
  const saved = saveOf(store.getState(), new Date(0));
  expect(saved.game.turn).toBe(40);
  expect(saved.game.randomMapSize).toBe('large');
  const raw = write(saved);
  expect(JSON.parse(raw).replayBoundary).toHaveProperty('checkpointChanges');
  console.info(`Large seed 1 T40: ${raw.length} characters, ${Buffer.byteLength(raw)} UTF-8 bytes.`);
  // FR-627, Large seed 1 T40: 246942 -> 249543 (+203 FR-626 progress/checkpoint, +2398 FR-622 for 11 receipts).
  // FR-627 under FR-628: delivered town goods change the saved stock and later Orders. 249543 -> 248908.
  // FR-627 / FR-628: from T29 the Orders omit Lumber and Steel that have no car. T40 248908 -> 248614.
  // FR-713: the "medals" marker (+2) and the battles the regiments count (+56). T40 248614 -> 248672.
  // FR-688 / FR-689: the "conquest" marker (+2) and the conquered land's freight in the computer's later Orders. 248672 -> 250279, replay overhead 13187 -> 14080.
  // FR-809: the Random map's Great Power provinces named on land edition 2, and the recorded edition (+4).
  // FR-735: last turn's prices for the Board's rise and fall marks (+242). 250283 -> 250525.
  // FR-830: the "ports" marker (-3). 250525 -> 250522.
  // Tuning 2 (FR-993): the turns after the load plan with Normal's tuned row. 250522 -> 252520, replay overhead 14080 -> 14063.
  // D4 (FR-1014 to FR-1020, FR-1022): the turns after the load plan with Normal's D4 row. 252520 -> 254453, replay
  // overhead 14063 -> 14134.
  // FR-1202 (J9): the "j9" marker (-3). 254453 -> 254450.
  // FR-1160, FR-1162 (J5, J11): the Council Projection and Interior Strength placings and the "j11" marker. 254450 -> 260847.
  // FR-1181, FR-1185 (J15): the latest logged turn's public `trade-round` event (older reports drop theirs): 260847 -> 262166.
  // FR-1231 (J4): the marker "j10" -> "j4": 262166 -> 262165.
  // FR-1254 (J20): each Great Power's holds in the latest `trade-round` event: 262165 -> 262263.
  // FR-1245 (J18): the marker "j4" -> "j18", +1 after J20 (J21's "j21" keeps the length): 262263 -> 262264.
  // T2 (FR-1273 to FR-1275): "j25" keeps the length; the turns after the load trade at this turn's clearing price and plan
  // with Normal's T2 row: 262264 -> 257936, replay overhead 14134 -> 14014.
  // T5 (FR-1294; an unmarked older save, the old calendar): the turns after the load plan with Normal's T5 row (FR-991 off,
  // crunch sales 17 turns before the end): 257936 -> 257524, replay overhead 14014 -> 14150.
  expect(raw.length).toBe(257524);
  expect(raw.length - JSON.stringify({ ...saved, replayBoundary: undefined }).length).toBe(14150);
  expect(raw.length).toBeLessThan(2_000_000);
  expect(read(raw).game).toEqual(saved.game);
  store.getState().advanceTurn();
  const finished = saveOf(store.getState(), new Date(0));
  expect(finished.game.gameOver).toBeDefined();
  expect(finished.eventLog.at(-1)?.turn).toBe(40);
  const finalRaw = write(finished);
  expect(JSON.parse(finalRaw).replayBoundary).toHaveProperty('checkpointChanges');
  console.info(`Large seed 1 after T40: ${finalRaw.length} characters, ${Buffer.byteLength(finalRaw)} UTF-8 bytes.`);
  // FR-627, after T40: 251943 -> 254762 (+203 FR-626 progress/checkpoint, +2616 FR-622 for 12 receipts).
  // FR-627 under FR-628: delivered town goods change the saved stock and later Orders. 254762 -> 253596.
  // FR-627 / FR-628: capping the computer's town assignments also changes the last settlement's saved state.
  // 253596 -> 253216 characters; replay overhead 13224 -> 13201.
  // FR-713: the "medals" marker and the battle counts, 253216 -> 253274.
  // FR-688 / FR-689: the "conquest" marker and the conquered land's freight, 253274 -> 255634, replay overhead 13201 -> 14117.
  // FR-809: named provinces and the recorded edition, 255634 -> 255638.
  // FR-735: last turn's prices for the Board's rise and fall marks, 255638 -> 255880.
  // FR-830: the "ports" marker (-3), 255880 -> 255877.
  // Tuning 2 (FR-993): the turns after the load plan with Normal's tuned row, 255877 -> 253366, replay overhead 14117 -> 14064.
  // D4 (FR-1014 to FR-1020, FR-1022): the turns after the load plan with Normal's D4 row, 253366 -> 255143, replay overhead 14064 -> 14080.
  // FR-1202 (J9): the "j9" marker (-3), 255143 -> 255140.
  // FR-1160, FR-1162 (J5, J11): the Council Projection and Interior Strength placings and the "j11" marker, 255140 -> 261701.
  // FR-1181, FR-1185 (J15): the last turn's public `trade-round` event, 261701 -> 263020.
  // FR-1231 (J4): the "j4" marker (-1), 263020 -> 263019.
  // FR-1254 (J20): each Great Power's holds in the last `trade-round` event, 263019 -> 263117.
  // FR-1245 (J18): the "j18" marker (+1) after J20 ("j21" keeps the length), 263117 -> 263118.
  // T2 (FR-1273 to FR-1275): "j25" keeps the length; this turn's clearing price and Normal's T2 row, 263118 -> 258480,
  // replay overhead 14080 -> 14016.
  // T5 (FR-1294; the old calendar): Normal's T5 row, 258480 -> 257765, replay overhead 14016 -> 14030.
  expect(finalRaw.length).toBe(257765);
  expect(finalRaw.length - JSON.stringify({ ...finished, replayBoundary: undefined }).length).toBe(14030);
  expect(finalRaw.length).toBeLessThan(2_000_000);
  expect(read(finalRaw).game).toEqual(finished.game);
});

it('FR-100 FR-587 preserves the paid order at a historical mid-turn boundary and replays a later order once', () => {
  const historical = read(readFileSync(join(__dirname, 'fixtures/pre-m16-turn-3.json'), 'utf8'));
  const store = createGameStore({ seed: 99 });
  store.getState().restoreGame(historical);
  expect(historical.replayBoundary?.appliedOrders).toBe(1);
  expect(store.getState().submitOrder({ kind: 'buyTechnology', nationId: historical.activeNationId, techId: 'feedGrasses' })).toEqual({ ok: true });
  for (const turn of [3, 4]) {
    const roundTrip = read(write(saveOf(store.getState())));
    expect(roundTrip.game.turn).toBe(turn);
    expect(roundTrip.replayBoundary).toStrictEqual(historical.replayBoundary);
    expect(replaySession(roundTrip)).toEqual(store.getState().game);
    store.getState().restoreGame(roundTrip);
    store.getState().advanceTurn();
  }
});

it('FR-587 restores deleted fields, nulls, changed array lengths and sparse map edits after JSON serialization', () => {
  const current = { old: null, new: 'present', rows: [[1, 2], [3, 4]], orders: [1, 2] };
  const historical = { old: [null], absentNow: null, rows: [[1, 8], [3, 4]], orders: [3] };
  const edit = JSON.parse(JSON.stringify(checkpointDifference(current, historical)));
  expect(edit.rows).toEqual({ 0: { 1: [8] } });
  expect(restoreCheckpoint(current, edit)).toStrictEqual(historical);
  expect(current).toStrictEqual({ old: null, new: 'present', rows: [[1, 2], [3, 4]], orders: [1, 2] });
});

it.each(['undefined', 'hole'])('FR-587 can continue a save with %s in a historical array', kind => {
  const save = settledSave();
  const game = { ...save.game, values: ['a', 'b'] };
  const values: (string | undefined)[] = ['a'];
  if (kind === 'hole') values.length = 2;
  else values.push(undefined);
  const checkpoint = { ...game, values };
  const raw = write({ ...save, game, replayBoundary: { turn: game.turn, appliedOrders: 0, checkpoint } });
  const roundTrip = read(raw);
  expect(roundTrip.game).toMatchObject({ values: ['a', 'b'] });
  expect(roundTrip.replayBoundary?.checkpoint).toMatchObject({ values: ['a', null] });
  expect(JSON.parse(raw).replayBoundary).toHaveProperty('checkpoint');
  expect(JSON.parse(raw).replayBoundary).not.toHaveProperty('checkpointChanges');
});

it('FR-587 keeps the checkpoint JSON when restoring the delta silently produces a different value', () => {
  const save = settledSave();
  // Dates have no enumerable fields, but serialize to distinct strings.
  const game = { ...save.game, timestamp: new Date(1000) };
  const checkpoint = { ...game, timestamp: new Date(0) };
  const raw = write({ ...save, game, replayBoundary: { turn: game.turn, appliedOrders: 0, checkpoint } });
  const roundTrip = read(raw);
  expect(roundTrip.game).toMatchObject({ timestamp: game.timestamp.toJSON() });
  expect(roundTrip.replayBoundary?.checkpoint).toMatchObject({ timestamp: checkpoint.timestamp.toJSON() });
});

it('FR-587 preserves historical bid order when only the order of equally sized bids changed', () => {
  const save = settledSave();
  const withBids = (buy: { timber: number; cotton: number }) => ({
    ...save.game,
    market: { ...save.game.market!, ordersTwoTurnsAgo: { 'nation-2': { sell: {}, buy } } },
  });
  const game = withBids({ cotton: 1, timber: 1 });
  const checkpoint = withBids({ timber: 1, cotton: 1 });
  const boundary = { turn: game.turn, appliedOrders: 0, checkpoint };
  const raw = write({ ...save, game, replayBoundary: boundary });
  expect(JSON.parse(raw).replayBoundary).toHaveProperty('checkpointChanges');
  const loaded = read(raw);
  const bids = loaded.replayBoundary?.checkpoint?.market?.ordersTwoTurnsAgo?.['nation-2'].buy;
  expect(JSON.stringify(bids)).toBe(JSON.stringify(checkpoint.market.ordersTwoTurnsAgo['nation-2'].buy));
});

it('NR-039 FR-587 validates credit in both historical checkpoint formats', () => {
  const save = saveOf(createGameStore({ seed: 1 }).getState());
  const checkpoint = { ...save.game, nations: save.game.nations.map(n => ({ ...n, treasury: -1 })) };
  const invalid = { ...save, replayBoundary: { turn: save.game.turn, appliedOrders: 0, checkpoint } };
  expect(readSave({ getItem: () => JSON.stringify(invalid) }).kind).toBe('unusable');
  const raw = write(invalid);
  expect(readSave({ getItem: () => raw }).kind).toBe('unusable');
});

it.each([
  null,
  [],
  false,
  { turn: [1, 2] },
  { turn: [3] },
  { nations: { 100: [] } },
  { nations: { '-1': [] } },
  { nations: { length: [0] } },
  { nations: { 0: [] } },
])('FR-362 refuses malformed replay changes %j', checkpointChanges => {
  const save = saveOf(createGameStore({ seed: 1 }).getState());
  const raw = JSON.stringify({ ...save, replayBoundary: { turn: save.game.turn, appliedOrders: 0, checkpointChanges } });
  expect(readSave({ getItem: () => raw }).kind).toBe('unusable');
});

it('FR-1127 FR-1123 a save settled under "ports" whose log holds an over-sell loads and continues from its saved position', () => {
  // Turn 1 of a province map: 10 lumber in the warehouse, 3 furniture ordered (6 lumber used). Under "ports" the whole
  // warehouse was offerable, so the player offered all 10; today's rule (FR-1123) offers 4 at most and refuses it.
  const base = newGame({ seed: 1, world: 'continent' });
  // 20 holds, so the offer is about stock alone
  const roomy = { ...base, nations: base.nations.map(n => (n.id === 'nation-1' ? { ...n, merchantMarine: { ...n.merchantMarine, ships: undefined, holds: 20 } } : n)) };
  const stocked = setBuilding(setWarehouse(roomy, 'nation-1', { [MaterialType.Lumber]: 10 }), 'nation-1', 'furnitureFactory', { capacity: 4 });
  const market = { ...stocked.market!, lastOrders: { 'nation-2': { sell: {}, buy: { [MaterialType.Lumber]: 10 } } } };
  const game = { ...stocked, market };
  const furniture: Order = { kind: 'setProduction', nationId: 'nation-1', building: 'furnitureFactory', output: GoodsType.Furniture, amount: 3 };
  const overSell: Order = { kind: 'sellCommodity', nationId: 'nation-1', commodity: MaterialType.Lumber, amount: 10 };
  const planned = applyOrder(game, furniture);
  expect(sellableStock(planned, planned.nations.find(n => n.id === 'nation-1')!, MaterialType.Lumber)).toBe(4);
  expect(validateOrder(planned, overSell)).toEqual({ ok: false, reason: 'insufficient-resources' });

  const store = createGameStore({ game });
  expect(store.getState().submitOrder(furniture)).toEqual({ ok: true });
  store.getState().advanceTurn();
  const settled = saveOf(store.getState());
  expect(settled.game.turn).toBe(2);
  // the old save: marker "ports", and turn 1's log carries the order today's rules refuse
  const entry = settled.orderLog.find(e => e.turn === 1 && e.nationId === 'nation-1')!;
  const orderLog = settled.orderLog.map(e => (e === entry ? { ...e, orders: [...e.orders, overSell] } : e));
  const old = read(JSON.stringify({ ...settled, orderLog, game: { ...settled.game, rulesRevision: 'ports' } }));

  // loading moves the boundary to the saved position, so the historical order is never replayed under today's rules
  expect(old.game.rulesRevision).toBe('ports');
  expect(old.replayBoundary).toEqual({ turn: 2, appliedOrders: 0, checkpoint: old.game });
  expect(old.orderLog.find(e => e.turn === 1 && e.nationId === 'nation-1')!.orders).toContainEqual(overSell);
  expect(replaySession(old)).toEqual(old.game);
  const reload = createGameStore({ seed: 1 });
  reload.getState().restoreGame(old);
  expect(reload.getState().game).toEqual(old.game);
  reload.getState().advanceTurn();
  expect(reload.getState().game.turn).toBe(3);
  expect(reload.getState().game.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; the turns played from here settle under this build's rules; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
  const next = saveOf(reload.getState(), new Date(0));
  expect(replaySession(read(write(next)))).toEqual(next.game);
});
