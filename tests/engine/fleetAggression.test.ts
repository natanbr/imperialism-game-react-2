// J10 (OC-19, FR-1116; rules 08 §6: "Aggression low/normal/high decides whether the commander accepts battle"):
// the aggression rule at contact (FR-1196) and the order that sets it (FR-1197), under rules "j10" (FR-1198).
import { describe, expect, it } from 'vitest';
import { WARSHIPS } from '@/definisions/ships';
import { withFleets } from '@/engine/navy/fleets';
import { engages } from '@/engine/navy/battle';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { interceptionsSystem } from '@/engine/systems/interceptionsSystem';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import type { GameState, RulesRevision } from '@/types/GameState';
import type { Fleet, Ship } from '@/types/Navy';
import { continent } from './armyFixtures';
import { N1, N2, deepFreeze, setPair } from './fixtures';

const approach = { provinceId: 'province-minor-2', seaId: '0-0' };
const frigate = (id: string): Ship => ({ ...WARSHIPS.frigate, id, experience: 0 });
const sol = (id: string): Ship => ({ ...WARSHIPS.shipOfTheLine, id, experience: 0 });
const fleet = (nationId: string, aggression: Fleet['aggression'], ...ships: Ship[]): Fleet => ({
  id: 'fleet-' + nationId, name: nationId + ' squadron', ownerNationId: nationId, location: approach.seaId, approach, aggression, ships,
});
const war = (s: GameState) => setPair(s, N1, N2, { war: { since: 1, aggressors: [N1] } });

function contact(a: Fleet, b: Fleet, rulesRevision?: RulesRevision, rest: Fleet[] = []) {
  const events: GameEvent[] = [];
  const state = deepFreeze(withFleets(war(continent()), [a, b, ...rest]));
  const ctx = createTurnContext({ turn: state.turn, seed: 7, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) });
  const next = interceptionsSystem(state, ctx);
  const of = (id: string) => next.fleets.find(f => f.ownerNationId === id);
  return { state: next, of, battles: events.filter(e => e.type === 'naval-engagement'), avoided: events.filter(e => e.type === 'naval-battle-avoided') };
}

describe('FR-1196 the commander accepts battle by his aggression', () => {
  it('FR-1196 engages: high always, normal when at least as strong (firepower), low never', () => {
    const weak = fleet(N1, 'normal', frigate('a'));
    const strong = fleet(N2, 'normal', frigate('b'), frigate('c'));
    expect(engages(weak, strong)).toBe(false);
    expect(engages(strong, weak)).toBe(true);
    expect(engages(weak, fleet(N2, 'normal', frigate('d')))).toBe(true);
    expect(engages({ ...weak, aggression: 'high' }, strong)).toBe(true);
    expect(engages({ ...strong, aggression: 'low' }, weak)).toBe(false);
  });

  it('FR-1196 normal against normal: they fight, as before', () => {
    const { battles, avoided } = contact(fleet(N1, 'normal', frigate('a')), fleet(N2, 'normal', frigate('b'), frigate('c')));
    expect(battles).toHaveLength(1);
    expect(avoided).toEqual([]);
  });

  it('FR-1196 low against low: no battle; both stay off the coast', () => {
    const { battles, avoided, of } = contact(fleet(N1, 'low', frigate('a')), fleet(N2, 'low', frigate('b')));
    expect(battles).toEqual([]);
    expect(avoided).toEqual([{ type: 'naval-battle-avoided', ...approach, nationIds: [N1, N2] }]);
    expect([of(N1)?.approach, of(N2)?.approach]).toEqual([approach, approach]);
    expect(of(N1)?.contested).toBeUndefined();
  });

  it('FR-1196 a weaker normal squadron fights back when attacked, even when faster (the computer\'s contacts as before)', () => {
    const { battles, avoided } = contact(fleet(N1, 'normal', frigate('a')), fleet(N2, 'normal', sol('b')));
    expect(battles).toHaveLength(1);
    expect(avoided).toEqual([]);
  });

  it('FR-1196 a low squadron of frigates refuses battle with slower Ships-of-the-Line and returns to berth undamaged', () => {
    const { battles, avoided, of } = contact(fleet(N1, 'low', frigate('a')), fleet(N2, 'normal', sol('b')));
    expect(battles).toEqual([]);
    expect(avoided).toEqual([{ type: 'naval-battle-avoided', ...approach, nationIds: [N1, N2], withdrawnId: N1 }]);
    expect(of(N1)?.approach).toBeUndefined();
    expect(of(N1)?.ships[0].hullDamage).toBeUndefined();
    expect(of(N2)?.approach).toEqual(approach);
  });

  it('FR-1194 FR-1196 the Admiral\'s squadron that slips away joins the berth squadron and brings him; two Admirals do not both stay', () => {
    const admiral = { name: '1st Admiral', initiativeBonus: 1, experience: 0 };
    const home = (...ships: Ship[]): Fleet => ({ ...fleet(N1, 'normal', ...ships), id: 'fleet-' + N1 + '-home', approach: undefined, location: 'berth' });
    const led = { ...fleet(N1, 'low', frigate('a')), admiral };
    const enemy = fleet(N2, 'normal', sol('b'));
    // the sea squadron first in the list, or after the home one: either way one berth squadron, with the Admiral
    for (const { state } of [contact(led, enemy, undefined, [home(frigate('h'))]), contact(home(frigate('h')), led, undefined, [enemy])]) {
      const ours = state.fleets.filter(f => f.ownerNationId === N1);
      expect(ours).toHaveLength(1);
      expect(ours[0].ships.map(x => x.id).sort()).toEqual(['a', 'h']);
      expect(ours[0].admiral).toEqual(admiral);
      expect(ours[0].approach).toBeUndefined();
    }
    // both squadrons led: one squadron, one Admiral (the first in the fleet list keeps his place)
    const other = { name: '2nd Admiral', initiativeBonus: 1, experience: 2 };
    const both = contact(led, enemy, undefined, [{ ...home(frigate('h')), admiral: other }]);
    expect(both.state.fleets.filter(f => f.ownerNationId === N1).map(f => f.admiral)).toEqual([admiral]);
  });

  it('FR-1196 cornered: a low squadron no faster than an engaging enemy must fight', () => {
    expect(contact(fleet(N1, 'low', frigate('a')), fleet(N2, 'normal', frigate('b'))).battles).toHaveLength(1);
    expect(contact(fleet(N1, 'low', sol('a')), fleet(N2, 'high', frigate('b'))).battles).toHaveLength(1);
    // a faster low squadron slips away from a high one
    expect(contact(fleet(N1, 'low', frigate('a')), fleet(N2, 'high', sol('b'))).avoided).toEqual([
      { type: 'naval-battle-avoided', ...approach, nationIds: [N1, N2], withdrawnId: N1 },
    ]);
  });

  it('FR-1196 a weaker normal squadron against a low one: neither engages', () => {
    const { battles, avoided } = contact(fleet(N1, 'normal', frigate('a')), fleet(N2, 'low', frigate('b'), frigate('c')));
    expect(battles).toEqual([]);
    expect(avoided).toHaveLength(1);
  });

  it('FR-1198 a turn replayed under "j11" fights whatever the aggression', () => {
    expect(contact(fleet(N1, 'low', frigate('a')), fleet(N2, 'low', frigate('b')), 'j11').battles).toHaveLength(1);
  });
});

describe('FR-1197 the setFleetAggression order', () => {
  const s = withFleets(continent(), [{ ...fleet(N1, 'normal', frigate('a')), approach: undefined, location: 'berth' }, fleet(N2, 'normal', frigate('b'))]);
  const set = (aggression: string, nationId = N1, fleetId = 'fleet-' + N1): Order =>
    ({ kind: 'setFleetAggression', nationId, fleetId, aggression } as Order);

  it('FR-1197 sets the squadron\'s aggression at once; the same value is already in place', () => {
    const { state, result } = tryApplyOrder(s, set('high'));
    expect(result).toEqual({ ok: true });
    expect(state.fleets.find(f => f.id === 'fleet-' + N1)!.aggression).toBe('high');
    expect(validateOrder(s, set('normal'))).toEqual({ ok: false, reason: 'already-in-place' });
  });

  it('FR-1197 refused for another nation\'s squadron, an unknown squadron or value', () => {
    expect(validateOrder(s, set('low', N1, 'fleet-' + N2))).toEqual({ ok: false, reason: 'not-owner' });
    expect(validateOrder(s, set('low', N1, 'fleet-none'))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, set('reckless'))).toEqual({ ok: false, reason: 'invalid-target' });
  });
});
