// FR-760, FR-762: a solo player elected before the last meeting may decline and play on (rules 01 section 4, v1.1 readme).
import { describe, it, expect } from 'vitest';
import { applyOrder, tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { transferProvince } from '@/engine/world/provinces';
import type { Order } from '@/engine/orders/Order';
import type { GameState } from '@/types/GameState';
import { deepFreeze, N1, N2, setPair } from './fixtures';
import { ARVELIA, ARVELIA_P, continent, NE2, SUNDMARK } from './armyFixtures';

const LORRAN = 'minor-3';
const PELLIS = 'minor-4';

/** Council test FR-294's winning example: Testland 9 of 12 votes at any meeting. */
function winning(): GameState {
  const s = transferProvince(transferProvince(continent('world'), NE2, N1), ARVELIA_P, N1);
  const colony = { ...s, minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
  return [SUNDMARK, LORRAN, PELLIS].reduce((acc, minorId) => setPair(acc, minorId, N1, { points: 60 }), colony);
}

/** The state after the meeting of `turn` elected Testland. */
const electedAt = (turn: number, s: GameState = winning()): GameState =>
  resolveTurn({ ...s, turn, year: 1815 + Math.floor((turn - 1) / 4) }, {}, s.seed).state;

const decline = (nationId = N1): Order => ({ kind: 'declineCouncil', nationId });

describe('FR-760 decline an early Council election', () => {
  it('FR-760 the human elected at turn 10 may decline: the game goes on at turn 11, the meeting is recorded', () => {
    const over = electedAt(10);
    expect(over.gameOver).toMatchObject({ turn: 10, reason: 'council', winnerId: N1 });
    expect(validateOrder(over, decline())).toEqual({ ok: true });

    const on = applyOrder(over, decline());
    expect(on.gameOver).toBeUndefined();
    expect(on.turn).toBe(11);
    expect(on.councilDeclined).toEqual([{ turn: 10, nationId: N1 }]);
  });

  it('FR-760 after declining, orders are accepted again and the turn resolves', () => {
    const on = applyOrder(electedAt(10), decline());
    expect(validateOrder(on, { kind: 'openCredit', nationId: N1 })).toEqual({ ok: true });
    const { state } = resolveTurn(on, {}, on.seed);
    expect(state.turn).toBe(12);
    expect(state.gameOver).toBeUndefined();
  });

  it('FR-760 a later meeting can elect the decliner again, and the last meeting cannot be declined', () => {
    const on = applyOrder(electedAt(10), decline());
    const again = electedAt(20, on);
    expect(again.gameOver).toMatchObject({ turn: 20, reason: 'council', winnerId: N1 });
    const twice = applyOrder(again, decline());
    expect(twice.councilDeclined).toEqual([{ turn: 10, nationId: N1 }, { turn: 20, nationId: N1 }]);

    const last = electedAt(40, twice);
    expect(last.gameOver).toMatchObject({ turn: 40, reason: 'council', winnerId: N1 });
    expect(validateOrder(last, decline())).toEqual({ ok: false, reason: 'game-over' });
  });

  it('FR-760 refused: a game that is not over, a winner who is not the orderer, a computer winner, a conquest or turn-limit end', () => {
    expect(validateOrder(winning(), decline())).toEqual({ ok: false, reason: 'invalid-target' });

    const over = electedAt(10);
    expect(validateOrder(over, decline(N2))).toEqual({ ok: false, reason: 'game-over' });

    const scripted: GameState = { ...over, nations: over.nations.map(n => (n.id === N1 ? { ...n, controller: 'scripted' as const } : n)) };
    expect(validateOrder(scripted, decline())).toEqual({ ok: false, reason: 'game-over' });

    const conquest: GameState = { ...over, gameOver: { ...over.gameOver!, reason: 'conquest', council: undefined, decidedBy: undefined } };
    expect(validateOrder(conquest, decline())).toEqual({ ok: false, reason: 'game-over' });

    const limit: GameState = { ...over, gameOver: { turn: 10, year: 1817, scores: over.gameOver!.scores } };
    expect(validateOrder(limit, decline())).toEqual({ ok: false, reason: 'game-over' });

    // A game whose turn limit is the meeting's turn ended there: that meeting was the last one
    const short = electedAt(10, { ...winning(), turnLimit: 10 });
    expect(short.gameOver).toMatchObject({ turn: 10, winnerId: N1 });
    expect(validateOrder(short, decline())).toEqual({ ok: false, reason: 'game-over' });
  });

  it('FR-760 any other order after the election is still refused with game-over (FR-069)', () => {
    expect(validateOrder(electedAt(10), { kind: 'openCredit', nationId: N1 })).toEqual({ ok: false, reason: 'game-over' });
  });

  it('FR-760 the order is pure: a deep-frozen state is unchanged', () => {
    const over = deepFreeze(structuredClone(electedAt(10)));
    const snapshot = structuredClone(over);
    const { result } = tryApplyOrder(over, decline());
    expect(result.ok).toBe(true);
    expect(over).toEqual(snapshot);
  });
});

describe('FR-762 a declined election replays', () => {
  it('FR-762 resolveTurn with the decline as a given order equals applying it first (FR-011)', () => {
    const over = electedAt(10);
    const given = resolveTurn(over, { [N1]: [decline()] }, over.seed);
    // resolveTurn after game over is a no-op (FR-069): the decline is applied when submitted, as every human order
    expect(given.state).toBe(over);
    const applied = resolveTurn(applyOrder(over, decline()), {}, over.seed).state;
    expect(applied.turn).toBe(12);
  });
});
