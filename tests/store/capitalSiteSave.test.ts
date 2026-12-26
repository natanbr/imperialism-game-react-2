// FR-1570, FR-1571, FR-1577: the choice of the capital's site in the store, its save and its replay.
import { describe, expect, it, vi } from 'vitest';
import { capitalSiteRefusal, capitalTileOf } from '@/engine';
import { readSave, saveOf, type SavedGame } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { selectCapitalSites, selectShownMap, selectSuggestedSite } from '@/store/capitalSiteView';
import { replaySession } from '@/store/sessionReplay';
import { TerrainType } from '@/types/Tile';

const me = 'nation-1';
const opened = () => {
  const store = createGameStore({ seed: 1 });
  store.getState().startNewGame({ seed: 5, world: 'random', difficulty: 'hard', chooseCapital: true });
  return store;
};
const read = (value: unknown) => readSave({ getItem: () => JSON.stringify(value) });
const otherSite = (store: ReturnType<typeof opened>) => {
  const { game } = store.getState();
  const from = capitalTileOf(game, me)!;
  return game.map.tiles.flat().find((t) => t.provinceId !== from.provinceId && capitalSiteRefusal(game, me, t) === undefined)!.id;
};

describe('the choice in the store', () => {
  it('no turn ends before it', () => {
    vi.useFakeTimers();
    const store = opened();
    store.getState().endTurn();
    expect(store.getState().game.turn).toBe(1);
    expect(store.getState().endTurnLocked).toBe(false);
    const site = otherSite(store);
    expect(store.getState().submitOrder({ kind: 'chooseCapitalSite', nationId: me, tileId: site })).toEqual({ ok: true });
    store.getState().endTurn();
    expect(store.getState().game.turn).toBe(2);
    vi.useRealTimers();
  });

  it('the map shows no city of ours until it stands, and none of our land worked', () => {
    const store = opened();
    const suggested = selectSuggestedSite(store.getState())!;
    const ours = selectShownMap(store.getState()).tiles.flat().filter((t) => t.ownerNationId === me);
    expect(ours.some((t) => t.terrain === TerrainType.Capital || t.cityId || t.workers.length > 0 || (t.resource?.level ?? 0) > 0)).toBe(false);
    expect(selectCapitalSites(store.getState()).map((t) => t.id)).toContain(suggested.id);
    store.getState().submitOrder({ kind: 'chooseCapitalSite', nationId: me, tileId: suggested.id });
    expect(selectShownMap(store.getState())).toBe(store.getState().game.map);
    expect(selectCapitalSites(store.getState())).toEqual([]);
  });
});

describe('saved games', () => {
  it('one saved before the choice still asks; one after it replays to the same game', () => {
    const store = opened();
    const before = read(saveOf(store.getState()));
    expect(before.kind === 'usable' && before.save.game.capitalSite).toBe('choosing');
    store.getState().submitOrder({ kind: 'chooseCapitalSite', nationId: me, tileId: otherSite(store) });
    store.getState().advanceTurn();
    store.getState().advanceTurn();
    const { game } = store.getState();
    expect(game.capitalSite).toBe('chosen');
    expect(read(saveOf(store.getState())).kind).toBe('usable');
    expect(replaySession(store.getState())).toEqual(game);
  });

  it('a game whose turn was resolved without a choice replays too', () => {
    const store = opened();
    store.getState().advanceTurn();
    expect(replaySession(store.getState())).toEqual(store.getState().game);
  });

  it('an unknown mark goes, and past the first turn the site is settled', () => {
    const save = saveOf(opened().getState());
    const marked = (patch: object) => {
      const slot = read({ ...save, game: { ...save.game, ...patch } } as SavedGame);
      return slot.kind === 'usable' ? slot.save.game.capitalSite : slot.kind;
    };
    expect(marked({ capitalSite: 'elsewhere' })).toBeUndefined();
    const later = opened();
    later.getState().advanceTurn();
    const saved = saveOf(later.getState());
    const slot = read({ ...saved, game: { ...saved.game, capitalSite: 'choosing' } });
    expect(slot.kind === 'usable' && slot.save.game.capitalSite).toBe('chosen');
  });
});
