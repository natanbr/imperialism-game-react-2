// FR-717 (owner 2026-12-02): regiments in a province are active (they march as a group) or set to defend (on guard there).
// The continent, seed 1: Testland's start army (1st and 2nd Regulars = regiment-1, regiment-2; 1st Artillery =
// regiment-3) and its militia are in South-West, which borders North-West.
import { describe, expect, it } from 'vitest';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import { regimentStatus } from '@/engine/army/armies';
import { defenceDeployment } from '@/engine/army/defence';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { Order } from '@/engine/orders/Order';
import type { GameState } from '@/types/GameState';
import { deepFreeze, N1, N2, setPair, setWarehouse } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, armyIn, continent, idOf, NE1, NW1, relocate, SW1 } from './armyFixtures';

const R1 = 'regiment-1';
const R2 = 'regiment-2';
const A1 = 'regiment-3';

function ordered(s: GameState, ...orders: Order[]): GameState {
  return orders.reduce((state, order) => {
    const { state: next, result } = tryApplyOrder(state, order);
    if (!result.ok) throw new Error(`${order.kind} refused: ${result.reason}`);
    return next;
  }, s);
}

const stance = (regimentIds: string[], to: 'active' | 'defend', provinceId = SW1, nationId = N1): Order =>
  ({ kind: 'setStance', nationId, provinceId, regimentIds, stance: to });
const regimentIn = (s: GameState, id: string) => s.armies.flatMap((a) => a.regiments).find((r) => r.id === id);

describe('FR-717 setStance: defend and active', () => {
  it('sets regiments to defend at once and back to active, without touching its input', () => {
    const s = deepFreeze(continent());
    const guarded = ordered(s, stance([R1, A1], 'defend'));
    expect(regimentIn(guarded, R1)?.stance).toBe('defend');
    expect(regimentIn(guarded, A1)?.stance).toBe('defend');
    expect(regimentIn(guarded, R2)?.stance).toBeUndefined();
    expect(regimentStatus(guarded, R1)).toEqual({ kind: 'guarding' });
    expect(regimentStatus(guarded, R2)).toEqual({ kind: 'available' });
    const back = ordered(guarded, stance([R1, A1], 'active'));
    // active removes the field: the regiment is as it was before
    expect(armyIn(back, N1, SW1)).toEqual(armyIn(s, N1, SW1));
    expect(regimentIn(s, R1)?.stance).toBeUndefined();
  });

  it('refuses militia, another nation, another province, an empty or doubled list and an unknown stance', () => {
    const s = continent();
    const militia = idOf(s, N1, '9th Minutemen');
    expect(validateOrder(s, stance([militia], 'defend'))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, stance([R1], 'defend', SW1, N2))).toEqual({ ok: false, reason: 'not-owner' });
    expect(validateOrder(s, stance([R1], 'defend', NW1))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, stance([], 'defend'))).toEqual({ ok: false, reason: 'invalid-amount' });
    expect(validateOrder(s, stance([R1, R1], 'defend'))).toEqual({ ok: false, reason: 'invalid-amount' });
    expect(validateOrder(s, { ...stance([R1], 'defend'), stance: 'sleep' } as unknown as Order)).toEqual({ ok: false, reason: 'invalid-target' });
  });

  it('a regiment with a march or a disband ordered is not set to defend; cancelled, it may be', () => {
    const s = ordered(continent(), { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NW1, regimentIds: [R1] },
      { kind: 'disbandRegiments', nationId: N1, provinceId: SW1, regimentIds: [R2] });
    expect(validateOrder(s, stance([R1], 'defend'))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, stance([R2], 'defend'))).toEqual({ ok: false, reason: 'invalid-target' });
    const cancelled = ordered(s, { kind: 'cancelArmyMove', nationId: N1, regimentIds: [R1] });
    expect(validateOrder(cancelled, stance([R1], 'defend'))).toEqual({ ok: true });
  });

  it('a guard is refused a march, an attack and a disband until made active', () => {
    const s = ordered(setPair(continent(), N1, ARVELIA, { war: { since: 1, aggressors: [ARVELIA] } }), stance([R1], 'defend'));
    // review F2: an attack, and the rail and sea ways, go through the same gate
    expect(validateOrder(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NE1, regimentIds: [R1], via: 'rail' }))
      .toEqual({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: ARVELIA_P, regimentIds: [R1], via: 'sea' }))
      .toEqual({ ok: false, reason: 'invalid-target' });
    const border = ordered(relocate(setPair(continent(), N1, ARVELIA, { war: { since: 1, aggressors: [ARVELIA] } }), [R1, R2], NE1),
      stance([R1], 'defend', NE1));
    expect(validateOrder(border, { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, toProvinceId: ARVELIA_P, regimentIds: [R1] }))
      .toEqual({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(border, { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, toProvinceId: ARVELIA_P, regimentIds: [R2] })).toEqual({ ok: true });
    expect(validateOrder(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NW1, regimentIds: [R1, R2] }))
      .toEqual({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, { kind: 'disbandRegiments', nationId: N1, provinceId: SW1, regimentIds: [R1] })).toEqual({ ok: false, reason: 'invalid-target' });
    const active = ordered(s, stance([R1], 'active'));
    expect(validateOrder(active, { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NW1, regimentIds: [R1, R2] })).toEqual({ ok: true });
  });

  it('a guard keeps its stance through End Turn and through an upgrade', () => {
    const s = ordered(continent(), stance([R1], 'defend'));
    const { state } = resolveTurn(s, {}, s.seed);
    expect(regimentIn(state, R1)?.stance).toBe('defend');
    expect(regimentStatus(state, R1)).toEqual({ kind: 'guarding' });
    const rich = setWarehouse({ ...s, nations: s.nations.map((n) => (n.id === N1 ? { ...n, technologies: ['bessemerConverter', 'breechLoadingRifles'] } : n)) }, N1, { armaments: 2 });
    const upgrading = ordered(rich, { kind: 'setUpgrade', nationId: N1, regimentId: R1, upgrade: true });
    const after = resolveTurn(upgrading, {}, upgrading.seed).state;
    expect(regimentIn(after, R1)?.type).toBe('rifleInfantry');
    expect(regimentIn(after, R1)?.stance).toBe('defend');
  });

  it("the Defense Minister's deployment leaves guards where they are", () => {
    const threatened = addRegiments(setPair(continent(), N1, ARVELIA, { war: { since: 1, aggressors: [ARVELIA] } }), ARVELIA, ARVELIA_P, ['regulars', 'regulars']);
    const all = defenceDeployment(threatened, N1, NE1).flatMap((o) => (o.kind === 'moveArmy' ? o.regimentIds : []));
    expect(all).toContain(A1);
    const guarded = ordered(threatened, stance([A1], 'defend'));
    const sent = defenceDeployment(guarded, N1, NE1).flatMap((o) => (o.kind === 'moveArmy' ? o.regimentIds : []));
    expect(sent).not.toContain(A1);
    expect(sent.length).toBeGreaterThan(0);
  });
});
