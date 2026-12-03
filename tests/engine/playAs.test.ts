// FR-811, FR-812: a new game played as another Great Power than Testland.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { computerOrders } from '@/engine/ai/players';
import { tryApplyOrder } from '@/engine/orders/apply';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { scoreOf } from '@/engine/score/score';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import type { GameState } from '@/types/GameState';

const controllers = (g: GameState) => g.nations.map(n => [n.id, n.controller]);

describe('FR-811 playAs seats the human on the chosen Great Power', () => {
  it('on the continent Valdoria is human and Testland scripted; nothing else moves', () => {
    const plain = newGame({ seed: 4, world: 'continent' });
    const valdoria = newGame({ seed: 4, world: 'continent', playAs: 'nation-2' });
    expect(controllers(valdoria)).toEqual([['nation-1', 'scripted'], ['nation-2', 'human']]);
    expect({ ...valdoria, nations: valdoria.nations.map(n => ({ ...n, controller: 'x' })) })
      .toEqual({ ...plain, nations: plain.nations.map(n => ({ ...n, controller: 'x' })) });
  });

  it('on a 4-power Random map Estmoor is human, the other three scripted', () => {
    expect(controllers(newGame({ seed: 4, world: 'random', greatPowers: 4, playAs: 'nation-4' }))).toEqual([
      ['nation-1', 'scripted'], ['nation-2', 'scripted'], ['nation-3', 'scripted'], ['nation-4', 'human']]);
  });

  it('Testland, a minor, an unknown id or a power this world lacks is the stock game', () => {
    const plain = newGame({ seed: 4, world: 'continent' });
    for (const playAs of ['nation-1', 'minor-1', 'nation-9', 'nation-3']) expect(newGame({ seed: 4, world: 'continent', playAs })).toEqual(plain);
  });

  it('the Demo kit goes to the chosen power', () => {
    const demo = newGame({ seed: 4, world: 'continent', difficulty: 'demo', playAs: 'nation-2' });
    const plain = newGame({ seed: 4, world: 'continent', playAs: 'nation-2' });
    const cash = (g: GameState, id: string) => g.nations.find(n => n.id === id)!.treasury;
    expect(cash(demo, 'nation-2')).toBeGreaterThan(cash(plain, 'nation-2'));
    expect(cash(demo, 'nation-1')).toBe(cash(plain, 'nation-1'));
  });

  it('a 15-turn idle game as Corvenia: the three computer powers give orders and grow, nothing refused', () => {
    let s = newGame({ seed: 7, world: 'random', greatPowers: 3, playAs: 'nation-3' });
    const start = Object.fromEntries(s.nations.map(n => [n.id, scoreOf(s, n.id).total]));
    const gave = new Set<string>();
    for (let t = 0; t < 15; t++) {
      const plan = computerOrders(s);
      expect(Object.keys(plan).sort()).toEqual(['nation-1', 'nation-2']);
      for (const [id, orders] of Object.entries(plan)) {
        if (orders.length) gave.add(id);
        for (const order of orders) {
          const r = tryApplyOrder(s, order);
          expect(r.result, `${id} ${order.kind}`).toEqual({ ok: true });
          s = r.state;
        }
      }
      s = resolveTurn(s, {}, s.seed).state;
    }
    expect([...gave].sort()).toEqual(['nation-1', 'nation-2']);
    for (const id of ['nation-1', 'nation-2']) expect(scoreOf(s, id).total).toBeGreaterThan(start[id]);
  });
});

describe('FR-812 the store plays the chosen power, and its save replays', () => {
  it('a new game as Valdoria makes Valdoria the active nation; the replay rebuilds the same game', () => {
    const store = createGameStore({ seed: 3 });
    store.getState().startNewGame({ seed: 5, world: 'continent', playAs: 'nation-2' });
    expect(store.getState().activeNationId).toBe('nation-2');
    store.getState().advanceTurn();
    store.getState().advanceTurn();
    const session = store.getState();
    expect(replaySession(session)).toEqual(session.game);
    store.getState().startNewGame({ seed: 5, world: 'continent' });
    expect(store.getState().activeNationId).toBe('nation-1');
  });
});
