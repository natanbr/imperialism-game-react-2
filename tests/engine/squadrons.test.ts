// FR-1665, FR-1666 (owner 2026-12-30: "why I can't move the Testland squadron this turn, I just created it"): several
// squadrons of one nation at sea, each with its own order, and an order for some of a squadron's ships.
import { describe, expect, it } from 'vitest';
import { WARSHIPS } from '@/definisions/ships';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { SetFleetMissionOrder } from '@/engine/orders/Order';
import { fleetMissionOf, homeApproach, isPortClosed, withFleets } from '@/engine/navy/fleets';
import { validateSeaDeployment } from '@/engine/navy/seaArmy';
import { armyAt, capitalProvinceOf } from '@/engine/army/armies';
import { isMilitia } from '@/definisions/regiments';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import type { Approach, Fleet, Ship } from '@/types/Navy';
import { continent } from './armyFixtures';
import { N1, N2, deepFreeze, setPair } from './fixtures';

const frigate = (id: string): Ship => ({ ...WARSHIPS.frigate, id, experience: 0 });
const squadron = (id: string, ships: Ship[], approach?: Approach, more: Partial<Fleet> = {}): Fleet => ({
  id, name: 'Testland squadron', ownerNationId: N1, location: approach?.seaId ?? 'berth', aggression: 'normal', ships, ...(approach && { approach }), ...more });
const war = () => setPair(continent(), N1, N2, { war: { since: 1, aggressors: [N1] } });
const at = (provinceId: string): Approach => ({ provinceId, seaId: '0-0' });
const order = (fleetId: string, mission: SetFleetMissionOrder['mission'], provinceId?: string, shipIds?: string[]): SetFleetMissionOrder =>
  ({ kind: 'setFleetMission', nationId: N1, fleetId, mission, ...(provinceId && { provinceId }), ...(shipIds && { shipIds }) });
const give = (s: GameState, o: SetFleetMissionOrder) => {
  const { state, result } = tryApplyOrder(deepFreeze(s), o);
  expect(result).toEqual({ ok: true });
  return state;
};
const ids = (f?: Fleet) => f?.ships.map(s => s.id);
const ISLAND = 'province-minor-2';
const OTHER = 'province-minor-3';
function settle(s: GameState): GameState {
  let next = resolveTurn(s, {}).state;
  for (let i = 0; i < 6 && next.fleets.some(f => f.voyage); i++) next = resolveTurn(next, {}).state;
  return next;
}

describe('FR-1665 several squadrons at sea', () => {
  it('a new squadron sails while another holds a coast, each on its own order, and both arrive', () => {
    const s = withFleets(war(), [squadron('first', [frigate('a')], at(ISLAND), { mission: 'move' }), squadron('new', [frigate('b')])]);
    const both = give(give(s, order('new', 'patrol', OTHER)), order('first', 'patrol', ISLAND));
    expect(fleetMissionOf(both, 'new')).toMatchObject({ mission: 'patrol', provinceId: OTHER });
    expect(fleetMissionOf(both, 'first')).toMatchObject({ mission: 'patrol', provinceId: ISLAND });
    const after = settle(both);
    expect(after.fleets.map(f => [f.id, f.approach?.provinceId, f.mission])).toEqual([['first', ISLAND, 'patrol'], ['new', OTHER, 'patrol']]);
  });

  it('a new order replaces only its own squadron\'s, and a cancel takes back only its own', () => {
    const s = withFleets(war(), [squadron('first', [frigate('a')], at(ISLAND)), squadron('new', [frigate('b')])]);
    let next = give(give(s, order('first', 'return')), order('new', 'move', OTHER));
    next = give(next, order('new', 'move', ISLAND));
    expect(next.intents.filter(i => i.kind === 'fleet-mission')).toHaveLength(2);
    next = give(next, order('new', 'cancel'));
    expect(fleetMissionOf(next, 'first')).toMatchObject({ mission: 'return' });
    expect(tryApplyOrder(next, order('new', 'cancel')).result.ok).toBe(false);
  });

  it('two blockades close two enemies\' ports at once; squadrons on one mission off one coast go on as one', () => {
    const s = war();
    const enemy = homeApproach(s, N2)!;
    const two = withFleets(s, [squadron('a', [frigate('a')], enemy), squadron('b', [frigate('b')], enemy), squadron('c', [frigate('c')], at(ISLAND), { mission: 'patrol' })]);
    const after = resolveTurn(two, {}).state;
    expect(after.fleets.map(f => [f.id, ids(f)])).toEqual([['a', ['a', 'b']], ['c', ['c']]]);
    expect(isPortClosed(after, N2, enemy.provinceId, enemy.seaId)).toBe(true);
  });

  it('squadrons off one coast on different missions stay apart; at the berth they join', () => {
    const s = war();
    const apart = withFleets(s, [squadron('a', [frigate('a')], at(ISLAND), { mission: 'patrol' }), squadron('b', [frigate('b')], at(ISLAND), { mission: 'move' })]);
    expect(resolveTurn(apart, {}).state.fleets).toHaveLength(2);
    expect(resolveTurn(withFleets(s, [squadron('a', [frigate('a')]), squadron('b', [frigate('b')])]), {}).state.fleets.map(ids)).toEqual([['a', 'b']]);
  });

  it('a force lands on the ARMS of every squadron of ours at that landing site, whichever it is', () => {
    const base = war();
    const home = capitalProvinceOf(base, N1)!.id;
    const target = homeApproach(base, N2)!;
    const mobile = armyAt(base, N1, home)!.regiments.filter(r => !isMilitia(r.type)).map(r => r.id);
    const site = { siteSinceTurn: base.turn - 1 };
    const move = { kind: 'moveArmy' as const, nationId: N1, fromProvinceId: home, toProvinceId: target.provinceId, regimentIds: mobile, via: 'sea' as const };
    const elsewhere = squadron('z', [frigate('z')], at(ISLAND));
    const force = (n: number) => withFleets(base, [elsewhere, ...Array.from({ length: n }, (_, i) => squadron(`s${i}`, [frigate(`s${i}`)], target, site))]);
    expect(validateSeaDeployment(force(0), move)).toEqual({ ok: false, reason: 'no-landing-site' });
    expect(validateSeaDeployment(force(1), move)).toEqual({ ok: false, reason: 'insufficient-naval-support' });
    expect(validateSeaDeployment(force(4), move)).toEqual({ ok: true });
  });
});

describe('FR-1666 an order for some of the ships', () => {
  const three = () => withFleets(war(), [squadron('home', [frigate('a'), frigate('b'), frigate('c')])]);

  it('the ships picked sail as a squadron of their own; the rest stay in port', () => {
    const sent = give(three(), order('home', 'move', ISLAND, ['b', 'c']));
    expect(sent.fleets.map(f => [f.id, ids(f)])).toEqual([['home', ['a']], ['fleet-b', ['b', 'c']]]);
    expect(sent.nations.find(n => n.id === N1)!.fleets).toEqual(['home', 'fleet-b']);
    expect(fleetMissionOf(sent, 'home')).toBeUndefined();
    const after = settle(sent);
    expect(after.fleets.map(f => [ids(f), f.approach?.provinceId])).toEqual([[['a'], undefined], [['b', 'c'], ISLAND]]);
  });

  it('taking the order back joins them again; naming every ship is the whole squadron', () => {
    const s = three();
    const sent = give(s, order('home', 'move', ISLAND, ['b', 'c']));
    expect(give(sent, order('fleet-b', 'cancel')).fleets.map(f => [f.id, ids(f)])).toEqual([['home', ['a', 'b', 'c']]]);
    expect(give(s, order('home', 'move', ISLAND, ['a', 'b', 'c'])).fleets).toEqual(s.fleets);
  });

  it('the new squadron never takes an id in use, and the Admiral goes with the flagship', () => {
    const lead = { ...frigate('a'), flagship: true };
    const admiral = { name: '1st Admiral', initiativeBonus: 1, experience: 0 };
    const s = withFleets(war(), [squadron('fleet-a', [lead, frigate('b')], undefined, { admiral })]);
    const sent = give(s, order('fleet-a', 'move', ISLAND, ['a']));
    expect(sent.fleets.map(f => [f.id, ids(f), !!f.admiral])).toEqual([['fleet-a', ['b'], false], ['fleet-a-b', ['a'], true]]);
    expect(give(s, order('fleet-a', 'move', ISLAND, ['b'])).fleets.map(f => !!f.admiral)).toEqual([true, false]);
  });

  it('refused with no ship, a ship twice, or a ship of another squadron', () => {
    const s = three();
    for (const bad of [[], ['a', 'a'], ['a', 'x']]) expect(tryApplyOrder(s, order('home', 'move', ISLAND, bad)).result).toEqual({ ok: false, reason: 'invalid-target' });
  });
});
