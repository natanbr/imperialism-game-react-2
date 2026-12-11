// J10 (OC-18; rules 07 §4: "You control its regiments and may reinforce them"): a colony's provinces are march and rail
// targets for its ruler (FR-1192) and the ruler's regiments there defend it (FR-1193), under rules "j10" (FR-1198).
import { describe, expect, it } from 'vitest';
import { marchTargets } from '@/engine/army/armies';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { combatSystem } from '@/engine/systems/combatSystem';
import type { GameEvent, TurnContext } from '@/engine/turn/context';
import type { Rng } from '@/engine/rng';
import type { GameState, RulesRevision } from '@/types/GameState';
import type { BattleReport } from '@/types/Battle';
import { N1, N2, deepFreeze, setPair } from './fixtures';
import { ARVELIA, ARVELIA_P, NE1, NW2, SW1, addRegiments, armyIn, continent, relocate } from './armyFixtures';

const R1 = 'regiment-1'; // Testland's 1st Regulars, in its capital province (South-West)

const colony = (s: GameState): GameState => ({ ...s, minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) });

function applied(s: GameState, order: Order): GameState {
  const { state, result } = tryApplyOrder(s, order);
  if (!result.ok) throw new Error(`${order.kind} refused: ${result.reason}`);
  return state;
}

function stubContext(draw: number, rulesRevision?: RulesRevision) {
  const events: GameEvent[] = [];
  const stream: Rng = { next: () => draw };
  const ctx: TurnContext = {
    turn: 1, nextTurn: 2,
    rng: { next: () => { throw new Error('shared stream'); } },
    rngFor: () => stream,
    orders: [],
    emit: e => { events.push(e); },
    ...(rulesRevision && { rulesRevision }),
  };
  return { ctx, events };
}
const reportOf = (events: GameEvent[]): BattleReport =>
  events.find((e): e is Extract<GameEvent, { type: 'battle-resolved' }> => e.type === 'battle-resolved')!;

const march = (from: string, to: string, via?: 'rail'): Order =>
  ({ kind: 'moveArmy', nationId: N1, fromProvinceId: from, regimentIds: [R1], toProvinceId: to, ...(via && { via }) });

describe('FR-1192 a colony province is a march target', () => {
  it('FR-1192 Arvelia, Testland\'s colony, is a march target from Testland North-East; a free Arvelia is not', () => {
    const s = relocate(continent(), [R1], NE1);
    expect(marchTargets(s, N1, NE1).map(p => p.id)).not.toContain(ARVELIA_P);
    expect(validateOrder(s, march(NE1, ARVELIA_P))).toEqual({ ok: false, reason: 'not-at-war' });
    expect(marchTargets(colony(s), N1, NE1).map(p => p.id)).toContain(ARVELIA_P);
    expect(validateOrder(colony(s), march(NE1, ARVELIA_P))).toEqual({ ok: true });
  });

  it('FR-1192 the march is a move (not an attack); at End Turn the regiment joins our army in the colony, and can march back', () => {
    const s = applied(colony(relocate(continent(), [R1], NE1)), march(NE1, ARVELIA_P));
    expect(s.intents.filter(i => i.kind === 'army-move' || i.kind === 'attack').map(i => i.kind)).toEqual(['army-move']);
    const { ctx, events } = stubContext(0.5);
    const after = combatSystem(deepFreeze(s), ctx);
    expect(armyIn(after, N1, ARVELIA_P)?.regiments.map(r => r.id)).toEqual([R1]);
    expect(armyIn(after, ARVELIA, ARVELIA_P)?.regiments).toHaveLength(3);
    expect(events).toContainEqual({ type: 'army-moved', nationId: N1, fromProvinceId: NE1, toProvinceId: ARVELIA_P, count: 1 });
    expect(validateOrder({ ...after, intents: [] }, march(ARVELIA_P, NE1))).toEqual({ ok: true });
  });

  it('FR-1192 by rail from the capital province, within the rail limit', () => {
    const s = colony(continent());
    const withCars = { ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, transportCapacity: 20 } : n)) };
    expect(validateOrder(withCars, march(SW1, ARVELIA_P, 'rail'))).toEqual({ ok: true });
    expect(validateOrder({ ...withCars, minorNations: continent().minorNations }, march(SW1, ARVELIA_P, 'rail'))).toEqual({ ok: false, reason: 'invalid-target' });
  });

  it('FR-1198 a turn replayed under "j11" leaves the marched regiment where it was', () => {
    const s = applied(colony(relocate(continent(), [R1], NE1)), march(NE1, ARVELIA_P));
    const after = combatSystem(deepFreeze(s), stubContext(0.5, 'j11').ctx);
    expect(armyIn(after, N1, ARVELIA_P)).toBeUndefined();
    expect(armyIn(after, N1, NE1)?.regiments.map(r => r.id)).toContain(R1);
  });
});

describe('FR-1193 the ruler\'s regiments defend the colony', () => {
  /** Valdoria at war with Testland's colony Arvelia, attacking it from Valdoria North-West with 2 Regulars. */
  function invaded(): GameState {
    let s = colony(relocate(continent(), [R1], ARVELIA_P));
    s = setPair(s, N2, ARVELIA, { war: { aggressors: [N2], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
    s = addRegiments(s, N2, NW2, ['regulars', 'regulars']);
    const attackers = armyIn(s, N2, NW2)!.regiments.filter(r => r.type === 'regulars').map(r => r.id);
    return applied(s, { kind: 'moveArmy', nationId: N2, fromProvinceId: NW2, regimentIds: attackers, toProvinceId: ARVELIA_P });
  }

  it('FR-1193 Testland\'s Regulars fight as defenders beside Arvelia\'s militia, their lines under Testland', () => {
    const { ctx, events } = stubContext(0.99); // every shot misses: the defenders hold
    const after = combatSystem(deepFreeze(invaded()), ctx);
    const report = reportOf(events);
    expect(report.defenderId).toBe(ARVELIA);
    expect(report.regiments.filter(l => l.side === 'defender').map(l => [l.ownerId, l.type])).toEqual([
      [ARVELIA, 'minutemen'], [ARVELIA, 'minutemen'], [ARVELIA, 'minutemen'], [N1, 'regulars'],
    ]);
    expect(armyIn(after, N1, ARVELIA_P)?.regiments.map(r => [r.id, r.foughtOnTurn])).toEqual([[R1, 1]]);
  });

  it('FR-1193 when the colony province falls, Testland\'s routed or surviving defenders leave it for a bordering province of Testland', () => {
    let s = invaded();
    s = addRegiments(s, N2, NW2, Array(8).fill('regulars'));
    const more = armyIn(s, N2, NW2)!.regiments.filter(r => r.type === 'regulars').map(r => r.id);
    s = applied(s, { kind: 'moveArmy', nationId: N2, fromProvinceId: NW2, regimentIds: more, toProvinceId: ARVELIA_P });
    const { ctx, events } = stubContext(0); // every shot hits
    const after = combatSystem(deepFreeze(s), ctx);
    expect(reportOf(events).provinceTaken).toBe(true);
    expect(armyIn(after, N1, ARVELIA_P)).toBeUndefined();
    const line = reportOf(events).regiments.find(l => l.id === R1)!;
    if (line.fate === 'routed') expect(armyIn(after, N1, NE1)?.regiments.map(r => r.id)).toContain(R1);
    else expect(line.fate).toBe('destroyed');
  });

  it('FR-1198 under "j11" only the colony\'s own army defends', () => {
    const { ctx, events } = stubContext(0.99, 'j11');
    combatSystem(deepFreeze(invaded()), ctx);
    expect(reportOf(events).regiments.filter(l => l.side === 'defender').every(l => l.ownerId === ARVELIA)).toBe(true);
  });
});
