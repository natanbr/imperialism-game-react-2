// FR-930 to FR-933 (land edition 5; roadmap D6, BACKLOG T-001 and T-011, bug B-A07): the full terrain on the hand-made
// worlds, gems on minor land, town seats with no resource, and the edition a game records. Expected placements are
// written out here, not read from the engine.
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import { minorOffers } from '@/engine/market/partners';
import { landPrice, landSiteRefusal } from '@/engine/overseas/holdings';
import { GEMS_CASH_PER_UNIT } from '@/definisions/cashValues';
import { developmentSystem } from '@/engine/systems/developmentSystem';
import { createTurnContext } from '@/engine/turn/context';
import { randomWorldPlan } from '@/engine/world/randomWorld';
import { townsOf } from '@/engine/world/towns';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import type { GameMap } from '@/types/Map';
import type { GameState } from '@/types/GameState';
import { GoodsType, MaterialType, ResourceType } from '@/types/Resource';
import { TerrainType, type Tile } from '@/types/Tile';
import { WorkerType } from '@/types/Workers';
import { deepFreeze, put, setBuilding, setPair, setTechnologies } from './fixtures';

const HALF_WIDTH = 12;
const N1 = 'nation-1';
const at = (map: GameMap, id: string): Tile => map.tiles.flat().find(t => t.id === id)!;
const changed = (a: GameMap, b: GameMap) =>
  a.tiles.flat().filter((t, i) => JSON.stringify(t) !== JSON.stringify(b.tiles.flat()[i])).map(t => t.id).sort();
const twins = (key: string) => {
  const [x, y] = key.split(',').map(Number);
  return [`${x}-${y}`, `${x + HALF_WIDTH}-${y}`];
};
const digest = (state: GameState) => createHash('sha256').update(JSON.stringify(state)).digest('hex');
/** The seven start civilians, in START_CIVILIANS order. */
const civilian = (type: WorkerType) =>
  `worker-${N1}-${[WorkerType.Prospector, WorkerType.Farmer, WorkerType.Rancher, WorkerType.Forester, WorkerType.Miner,
    WorkerType.Driller, WorkerType.Engineer].indexOf(type) + 1}`;

/** Island (column,row) -> what edition 5 draws there, the same on both twins; `hidden` until a prospector finds it. */
const EXPECTED: Record<string, { terrain: TerrainType; resource: ResourceType; hidden: boolean; was: TerrainType }> = {
  '3,2': { terrain: TerrainType.Swamp, resource: ResourceType.Oil, hidden: true, was: TerrainType.OpenRange },
  '10,11': { terrain: TerrainType.Swamp, resource: ResourceType.Oil, hidden: true, was: TerrainType.Plantation },
  '7,2': { terrain: TerrainType.Mountains, resource: ResourceType.Gold, hidden: true, was: TerrainType.Mountains },
  '2,4': { terrain: TerrainType.FertileHills, resource: ResourceType.Wool, hidden: false, was: TerrainType.OpenRange },
  '8,13': { terrain: TerrainType.ScrubForest, resource: ResourceType.Timber, hidden: false, was: TerrainType.HardwoodForest },
  '3,12': { terrain: TerrainType.DryPlains, resource: ResourceType.Grain, hidden: false, was: TerrainType.Farm },
};
const ISLAND_IDS = Object.keys(EXPECTED).flatMap(twins).sort();
/** The continent's Great Power seats that are not capitals: North-West (4,4), North-East (7,3), South-East (7,10). */
const SEATS = ['4,4', '7,3', '7,10'].flatMap(twins).sort();

const islands4 = newGame({ seed: 1, world: 'two-islands', landEdition: 4 });
const islands5 = newGame({ seed: 1, world: 'two-islands', landEdition: 5 });
const continent4 = newGame({ seed: 1, world: 'continent', landEdition: 4 });
const continent5 = newGame({ seed: 1, world: 'continent', landEdition: 5 });

describe('FR-930 the full terrain on each Great Power island (land edition 5)', () => {
  for (const [world, four, five] of [['two-islands', islands4, islands5], ['continent', continent4, continent5]] as const) {
    it(`FR-930 ${world}: two oil swamps, a gold mountain, a wool pasture, a scrub forest and dry plains on each twin`, () => {
      for (const [key, want] of Object.entries(EXPECTED)) {
        for (const id of twins(key)) {
          const tile = at(five.map, id);
          expect(at(four.map, id).terrain, `${id} before`).toBe(want.was);
          expect({ terrain: tile.terrain, resource: tile.resource }, id).toEqual({
            terrain: want.terrain,
            resource: want.hidden ? { type: want.resource, level: 0, discovered: false } : { type: want.resource, level: 0 },
          });
          expect(tile.ownerNationId).toBe(at(four.map, id).ownerNationId);
          expect(tile.hasRiver).toBeUndefined();
        }
      }
      expect(five.landEdition).toBe(5);
    });
  }

  it('FR-930 two-islands: only those tiles differ from edition 4 (no seats there: the world has no provinces)', () => {
    expect(changed(islands5.map, islands4.map)).toEqual(ISLAND_IDS);
    expect({ ...islands5, map: undefined, landEdition: undefined }).toEqual({ ...islands4, map: undefined, landEdition: undefined });
  });

  it('FR-930 B-A07: both hand-made worlds now have land to drill, and none was there on edition 4', () => {
    const drilling = (map: GameMap) => map.tiles.flat()
      .filter(t => [TerrainType.Swamp, TerrainType.Desert, TerrainType.Tundra].includes(t.terrain)).map(t => t.id).sort();
    expect(drilling(islands4.map)).toEqual([]);
    expect(drilling(continent4.map)).toEqual([]);
    const swamps = ['3,2', '10,11'].flatMap(twins).sort();
    expect(drilling(islands5.map)).toEqual(swamps);
    expect(drilling(continent5.map)).toEqual(swamps);
  });

  it('FR-930 B-A07: a prospector with Oil Drilling finds the oil and a driller may open the well; without it the survey is refused', () => {
    const swamp = '3-2';
    const survey = { kind: 'startProspecting', nationId: N1, workerId: civilian(WorkerType.Prospector), tileId: swamp } as const;
    const placed = put(islands5, civilian(WorkerType.Prospector), swamp);
    expect(validateOrder(placed, survey)).toMatchObject({ ok: false, reason: 'missing-technology', techId: 'oilDrilling' });
    const drilling = setTechnologies(placed, N1, ...(placed.nations[0].technologies ?? []), 'oilDrilling');
    const started = tryApplyOrder(deepFreeze(drilling), survey);
    expect(started.result).toEqual({ ok: true });
    const found = developmentSystem(deepFreeze(started.state), createTurnContext({ turn: drilling.turn, seed: 1 }));
    expect(at(found.map, swamp).resource).toEqual({ type: ResourceType.Oil, level: 0, discovered: true });
    const driller = put(found, civilian(WorkerType.Driller), swamp);
    const open = { kind: 'startDevelopment', nationId: N1, workerId: civilian(WorkerType.Driller), tileId: swamp } as const;
    expect(validateOrder(driller, open)).toEqual({ ok: true });
  });

  it('FR-930 the gold mountain gives up its gold to a prospector (no technology needed) and a miner may open it', () => {
    const mountain = '7-2';
    const placed = put(islands5, civilian(WorkerType.Prospector), mountain);
    const started = tryApplyOrder(deepFreeze(placed),
      { kind: 'startProspecting', nationId: N1, workerId: civilian(WorkerType.Prospector), tileId: mountain });
    expect(started.result).toEqual({ ok: true });
    const found = developmentSystem(deepFreeze(started.state), createTurnContext({ turn: placed.turn, seed: 1 }));
    expect(at(found.map, mountain).resource).toEqual({ type: ResourceType.Gold, level: 0, discovered: true });
    const miner = put(found, civilian(WorkerType.Miner), mountain);
    expect(validateOrder(miner, { kind: 'startDevelopment', nationId: N1, workerId: civilian(WorkerType.Miner), tileId: mountain }))
      .toEqual({ ok: true });
  });

  it('FR-930 editions 1 to 4 and every engine baseline are unchanged', () => {
    expect(newGame({ seed: 1, world: 'continent' }).landEdition).toBeUndefined();
    for (const edition of [undefined, 2, 3, 4] as const) {
      const map = newGame({ seed: 1, world: 'continent', ...(edition && { landEdition: edition }) }).map;
      expect(map.tiles.flat().filter(t => t.terrain === TerrainType.Swamp || t.terrain === TerrainType.Town)).toEqual([]);
    }
  });
});

describe('FR-931 gems in a minor nation\'s mountains (land edition 5, continent)', () => {
  it('FR-931 Arvelia\'s coal hill beside its capital (10-4) is a gems mountain, found and at level 1 like the rest of its land', () => {
    expect(at(continent4.map, '10-4')).toMatchObject({ terrain: TerrainType.BarrenHills, resource: { type: ResourceType.Coal } });
    const gems = at(continent5.map, '10-4');
    expect({ terrain: gems.terrain, resource: gems.resource, owner: gems.ownerNationId, province: gems.provinceId })
      .toEqual({ terrain: TerrainType.Mountains, resource: { type: ResourceType.Gems, level: 1, discovered: true }, owner: undefined, province: 'province-minor-1' });
  });

  it('FR-931 Arvelia offers one coal fewer (gems are no trade good); every other minor offers as before', () => {
    expect(minorOffers(continent5, 'minor-1')).toEqual({ ...minorOffers(continent4, 'minor-1'), coal: minorOffers(continent4, 'minor-1').coal! - 1 });
    for (const minor of ['minor-2', 'minor-3', 'minor-4']) expect(minorOffers(continent5, minor)).toEqual(minorOffers(continent4, minor));
  });

  it('FR-931 a Developer may buy the gems tile where his nation has an embassy, at 20 x the gems cash value', () => {
    const tile = at(continent5.map, '10-4');
    expect(landSiteRefusal(continent5, N1, tile)).toBe('needs-embassy');
    const embassy = setPair(continent5, N1, 'minor-1', { consulates: [N1], embassies: [N1] });
    expect(landSiteRefusal(embassy, N1, tile)).toBeUndefined();
    expect(landPrice(embassy, tile)).toBe(20 * GEMS_CASH_PER_UNIT);
  });

  it('FR-931 the only gems on the hand-made worlds are on minor land (rules 02)', () => {
    const gems = (map: GameMap) => map.tiles.flat().filter(t => t.resource?.type === ResourceType.Gems).map(t => t.id);
    expect(gems(continent5.map)).toEqual(['10-4']);
    expect(gems(islands5.map)).toEqual([]);
  });
});

describe('FR-932 a town seat is a Town tile with no resource, and only the Engineer works it (land edition 5)', () => {
  it('FR-932 continent: the six Great Power seats that are not capitals are Town tiles with no resource; owner and province kept', () => {
    for (const id of SEATS) {
      const before = at(continent4.map, id);
      const seat = at(continent5.map, id);
      expect(seat.terrain, id).toBe(TerrainType.Town);
      expect(seat.resource, id).toBeUndefined();
      expect({ owner: seat.ownerNationId, province: seat.provinceId }).toEqual({ owner: before.ownerNationId, province: before.provinceId });
    }
    expect(continent5.provinces.map(p => p.seatTileId).filter(id => at(continent5.map, id).terrain !== TerrainType.Capital).sort()).toEqual(SEATS);
  });

  it('FR-932 continent: only the full-terrain tiles, the gems mountain and the seats differ from edition 4', () => {
    expect(changed(continent5.map, continent4.map)).toEqual([...ISLAND_IDS, '10-4', ...SEATS].sort());
    expect({ ...continent5, map: undefined, landEdition: undefined }).toEqual({ ...continent4, map: undefined, landEdition: undefined });
  });

  it('FR-932 no farmer, rancher, forester, prospector, miner or driller may work a seat; the Engineer may build there', () => {
    const seat = '7-10'; // South-East seat, a farm on edition 4
    for (const type of [WorkerType.Farmer, WorkerType.Rancher, WorkerType.Forester, WorkerType.Miner, WorkerType.Driller]) {
      const state = setTechnologies(put(continent5, civilian(type), seat), N1, ...(continent5.nations[0].technologies ?? []), 'oilDrilling');
      expect(validateOrder(state, { kind: 'startDevelopment', nationId: N1, workerId: civilian(type), tileId: seat }), type)
        .toEqual({ ok: false, reason: 'invalid-site' });
    }
    const surveyed = put(continent5, civilian(WorkerType.Prospector), seat);
    expect(validateOrder(surveyed, { kind: 'startProspecting', nationId: N1, workerId: civilian(WorkerType.Prospector), tileId: seat }))
      .toEqual({ ok: false, reason: 'invalid-site' });
    // on edition 4 the same farmer could raise the seat's grain
    const farmer4 = put(continent4, civilian(WorkerType.Farmer), seat);
    expect(validateOrder(farmer4, { kind: 'startDevelopment', nationId: N1, workerId: civilian(WorkerType.Farmer), tileId: seat }))
      .toEqual({ ok: true });
    const engineer = put(continent5, civilian(WorkerType.Engineer), seat);
    expect(validateOrder(engineer, { kind: 'startConstruction', nationId: N1, workerId: civilian(WorkerType.Engineer), tileId: seat, structure: 'fort' }))
      .toEqual({ ok: true });
  });

  it('FR-932 Random map: every seat that is not a capital is a Town tile with no resource, chosen before the resources', () => {
    for (const options of [{ seed: 3 }, { seed: 11, randomMapSize: 'large' as const }, { seed: 5, greatPowers: 4 as const }]) {
      const five = newGame({ ...options, world: 'random', landEdition: 5 });
      const seats = five.provinces.map(p => p.seatTileId).filter(id => at(five.map, id).terrain !== TerrainType.Capital).sort();
      expect(seats.length).toBe(3 * five.nations.length);
      for (const id of seats) {
        expect(at(five.map, id).terrain).toBe(TerrainType.Town);
        expect(at(five.map, id).resource).toBeUndefined();
      }
      // no other tile is a Town, and the seats lie on the plan's map already (no resource taken away afterwards)
      expect(five.map.tiles.flat().filter(t => t.terrain === TerrainType.Town).map(t => t.id).sort()).toEqual(seats);
      const plan = randomWorldPlan(five.seed, options.randomMapSize, options.greatPowers, true, undefined, true);
      for (const id of seats) expect(at(plan.map, id).terrain).toBe(TerrainType.Town);
    }
    // the fairness of every resource (FR-592) on edition 5 is checked in randomWorld.test.ts
  });

  it('FR-932 Random editions 1 to 4 are byte for byte unchanged (digests recorded on 1a28fe4 before the seats moved)', () => {
    for (const [options, want] of RANDOM_PINS) {
      expect(digest(newGame({ ...options, world: 'random', landEdition: 4 })), JSON.stringify(options)).toBe(want[4]);
      expect(digest(newGame({ ...options, world: 'random', landEdition: 3 })), JSON.stringify(options)).toBe(want[3]);
      expect(digest(newGame({ ...options, world: 'random' })), JSON.stringify(options)).toBe(want[1]);
    }
  });

  it('FR-932 T-021 a seat\'s lost resource can lower a town\'s support tier: continent North-East timber 8 -> 7, wood 4 -> 3', () => {
    const northEast = (g: GameState) => townsOf(setBuilding(g, N1, 'furnitureFactory', { capacity: 16 }), N1)
      .find(t => t.seatTileId === '7-3')!;
    expect(at(continent4.map, '7-3').resource?.type).toBe(ResourceType.Timber);
    expect([continent4, continent5].map(g => [northEast(g).resources.timber, northEast(g).supported.wood])).toEqual([[8, 4], [7, 3]]);
  });
});

describe('FR-933 FR-1459 the app starts new games on edition 7, and saves keep their land', () => {
  it('FR-933 FR-1459 the app starts every new game on edition 7', () => {
    const store = createGameStore({ seed: 7 });
    expect(store.getState().game.landEdition).toBe(7);
    for (const world of ['two-islands', 'continent', 'random'] as const) {
      store.getState().startNewGame({ seed: 8, world });
      expect(store.getState().game.landEdition).toBe(7);
    }
  });

  it('FR-933 a game on the current edition replays to the same state, also after a turn with orders; an edition 4 save keeps edition 4 land', () => {
    const store = createGameStore({ seed: 9 });
    store.getState().startNewGame({ seed: 9, world: 'continent' });
    store.getState().submitOrder({ kind: 'setProduction', nationId: N1, building: 'lumberMill', amount: 1 });
    store.getState().advanceTurn();
    expect(replaySession(store.getState())).toEqual(store.getState().game);

    const older = createGameStore({ seed: 9 });
    older.getState().startNewGame({ seed: 9, world: 'continent', landEdition: 4 });
    expect(older.getState().game.landEdition).toBe(4);
    const replayed = replaySession(older.getState());
    expect(replayed.landEdition).toBe(4);
    expect(at(replayed.map, '7-10').terrain).toBe(TerrainType.Farm);
  });

  it('FR-933 reading a save keeps editions 2 to 7 and drops any other value', () => {
    const save = saveOf(createGameStore({ seed: 7 }).getState());
    const read = (game: object) => readSave({ getItem: () => serializeSave({ ...save, game: game as typeof save.game }) });
    for (const edition of [2, 3, 4, 5, 6, 7] as const) {
      const kept = read({ ...save.game, landEdition: edition });
      expect(kept.kind === 'usable' && kept.save.game.landEdition).toBe(edition);
    }
    const odd = read({ ...save.game, landEdition: 8 });
    expect(odd.kind === 'usable' && odd.save.game.landEdition).toBeUndefined();
  });

  it('FR-933 FR-679 the Demo level on edition 5 still starts the human with every warehouse commodity at 100 or more, oil too', () => {
    for (const world of ['continent', 'two-islands'] as const) {
      const demo = newGame({ seed: 1, world, landEdition: 5, difficulty: 'demo' });
      const warehouse = demo.nations.find(n => n.controller === 'human')!.warehouse;
      for (const key of [...Object.values(ResourceType), ...Object.values(MaterialType), ...Object.values(GoodsType)]) {
        expect(warehouse[key], key).toBeGreaterThanOrEqual(100);
      }
    }
  });

  it('FR-933 the edition 4 start is unchanged (digest recorded on main a91dc14)', () => {
    expect(digest(newGame({ seed: 1, world: 'continent', landEdition: 4 }))).toBe(EDITION_4_CONTINENT_SEED_1);
  });
});

/** sha256 of `newGame({ seed: 1, world: 'continent', landEdition: 4 })`, recorded on main a91dc14 before FR-930. */
const EDITION_4_CONTINENT_SEED_1 = 'dc40ce8dac60bb27f5951de9a1cadb9d5bf3bd0f6fa028d5bc1c70eb94319d9b';

/** sha256 of `newGame({ ...options, world: 'random', landEdition })` for editions 1, 3 and 4, recorded on 1a28fe4. */
const RANDOM_PINS: readonly [{ seed: number; randomMapSize?: 'large'; greatPowers?: 4 }, Record<1 | 3 | 4, string>][] = [
  [{ seed: 3 }, {
    1: 'dde535c43ce8b145b049357071522d8226b37f61ca1e987b7ff11793ffbccc17',
    3: '22e13f0107ca24ac5006f327e688c1b2951ced6a1162f336f991905abfb01a53',
    4: '824893baaded377fcb0b7896f1eb013c839df158afa109692fffa497206bbe90',
  }],
  [{ seed: 11, randomMapSize: 'large' }, {
    1: '730624e0e3904fcc9265c8715b137068e35603553243202b23c2697f460057fa',
    3: '17ec066dc6a1fcc5e296ab86ebb4db8065528f64b47263948573d75dae6f970d',
    4: '585c78736de8b0a9ef38ef7832bf0357bf4860a2c24f50a56f1ccda1d20e67c8',
  }],
  [{ seed: 5, greatPowers: 4 }, {
    1: '1dca76dbf3c363c1c4385f23b19cc49cd43f8e6af6fd7f7597182123a098535d',
    3: '055bf12deb06dd280c15438dccdc932004c6de822ca646d869ba96a04b570a94',
    4: '19e0e1768552910e3048cf5231ee239377d1ddfb2969bc8b565468dfca5f5512',
  }],
];
