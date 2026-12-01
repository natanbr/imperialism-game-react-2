// FR-700 to FR-703 (Task Force Report missions: Patrol, Blockade, Landing, Move; rules 08 section 6, rules 11 section
// 5.3). Testland (nation-1) at war with Valdoria (nation-2) on the continent, seed 1.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { homeApproach, isPortClosed, standingMission, withFleets } from '@/engine/navy/fleets';
import { exposureOf, PATROL_INTERCEPTION_CHANCE, ESCORTED_PATROL_INTERCEPTION_CHANCE } from '@/engine/navy/interception';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order, SetFleetMissionOrder } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameEvent } from '@/engine/turn/context';
import type { GameState } from '@/types/GameState';
import type { Fleet } from '@/types/Navy';
import { ResourceType } from '@/types/Resource';
import { deepFreeze, N1, N2, setPair } from './fixtures';
import { fleetOf, frigate } from './blockadeFixture';

const PELLIS = 'minor-4';
const ISLAND = 'province-minor-2';
const atWar = () => {
  let s = setPair(newGame({ seed: 1, world: 'continent' }), N1, N2, { war: { since: 1, aggressors: [N2] } });
  s = setPair(s, N1, PELLIS, { consulates: [N1] });
  return setPair(s, N2, PELLIS, { consulates: [N2] });
};
/** Valdoria's Frigate on Testland's home approach with the given standing mission. */
const offTestland = (mission?: Fleet['mission']): GameState => {
  const s = atWar();
  return withFleets(s, [{ ...frigate(N2, homeApproach(s, N1)!), ...(mission && { mission }) }]);
};
const order = (mission: SetFleetMissionOrder['mission'], provinceId?: string, nationId = N2): SetFleetMissionOrder =>
  ({ kind: 'setFleetMission', nationId, fleetId: fleetOf(nationId), mission, ...(provinceId && { provinceId }) });
const testlandCoast = (s: GameState) => homeApproach(s, N1)!.provinceId;
const after = (s: GameState, o: Order) => {
  const applied = tryApplyOrder(s, o);
  expect(applied.result).toEqual({ ok: true });
  return resolveTurn(applied.state, {}).state;
};
const fleet = (s: GameState, nationId = N2) => s.fleets.find(f => f.id === fleetOf(nationId))!;

describe('FR-700 standing missions', () => {
  it('a squadron off a coast blockades by default; old saves and the computer keep that meaning', () => {
    const s = offTestland();
    expect(standingMission(fleet(s))).toBe('blockade');
    expect(standingMission({ ...fleet(s), siteSinceTurn: 1 })).toBe('landing');
    const berth = { ...fleet(s) };
    delete berth.approach;
    expect(standingMission(berth)).toBeUndefined();
  });

  it('Patrol, Move and Blockade at the same coast change the mission; the same mission again is refused', () => {
    const s = deepFreeze(offTestland());
    const coast = testlandCoast(s);
    expect(tryApplyOrder(s, order('blockade', coast)).result).toEqual({ ok: false, reason: 'already-in-place' });
    const patrolling = after(s, order('patrol', coast));
    expect(fleet(patrolling).mission).toBe('patrol');
    expect(fleet(patrolling).approach).toEqual(fleet(s).approach);
    expect(tryApplyOrder(patrolling, order('patrol', coast)).result).toEqual({ ok: false, reason: 'already-in-place' });
    const moving = after(patrolling, order('move', coast));
    expect(standingMission(fleet(moving))).toBe('move');
    const blockading = after(moving, order('blockade', coast));
    expect(fleet(blockading).mission).toBeUndefined();
    expect(standingMission(fleet(blockading))).toBe('blockade');
  });

  it('a mission at another coast sails there and takes the mission up on arrival', () => {
    const s = offTestland();
    const patrolled = after(s, order('patrol', ISLAND));
    expect(fleet(patrolled).approach?.provinceId).toBe(ISLAND);
    expect(fleet(patrolled).mission).toBe('patrol');
  });

  it('Blockade needs a coast of a country at war with the squadron owner', () => {
    const s = offTestland();
    expect(tryApplyOrder(s, order('blockade', ISLAND)).result).toEqual({ ok: false, reason: 'not-at-war' });
    const own = homeApproach(s, N2)!.provinceId;
    expect(tryApplyOrder(s, order('blockade', own)).result).toEqual({ ok: false, reason: 'not-at-war' });
  });

  it('a new standing mission ends a landing site; a landing ends a patrol; return home clears the mission', () => {
    const s = withFleets(atWar(), [{ ...frigate(N2, homeApproach(atWar(), N1)!), siteSinceTurn: 1 }]);
    const patrolling = after(s, order('patrol', testlandCoast(s)));
    expect(fleet(patrolling).siteSinceTurn).toBeUndefined();
    const landing = after(patrolling, order('station', testlandCoast(s)));
    expect(standingMission(fleet(landing))).toBe('landing');
    expect(fleet(landing).mission).toBeUndefined();
    const home = after(patrolling, order('return'));
    expect(fleet(home).approach).toBeUndefined();
    expect(fleet(home).mission).toBeUndefined();
  });

  it('a pending Patrol, Blockade or Move refuses a sea landing booked this turn (the site ends at settlement)', () => {
    const s = withFleets(atWar(), [{ ...frigate(N2, homeApproach(atWar(), N1)!), siteSinceTurn: 0 }]);
    for (const mission of ['patrol', 'blockade', 'move'] as const) {
    const pending = tryApplyOrder(s, order(mission, testlandCoast(s))).state;
    expect(pending).not.toBe(s);
    const land: Order = { kind: 'moveArmy', nationId: N2, fromProvinceId: homeApproach(s, N2)!.provinceId,
      toProvinceId: testlandCoast(s), regimentIds: [s.armies.find(a => a.ownerId === N2 && a.regiments.some(r => r.type === 'regulars'))!.regiments.find(r => r.type === 'regulars')!.id], via: 'sea' };
    expect(tryApplyOrder(pending, land).result).toEqual({ ok: false, reason: 'no-landing-site' });
    }
  });
});

describe('FR-701 only Blockade and Landing close ports', () => {
  it('a patrolling or moving squadron leaves the port open; blockading or landing closes it', () => {
    for (const [mission, closed] of [[undefined, true], ['patrol', false], ['move', false]] as const) {
      const s = offTestland(mission);
      const home = homeApproach(s, N1)!;
      expect(isPortClosed(s, N1, home.provinceId, home.seaId)).toBe(closed);
    }
    const s = withFleets(atWar(), [{ ...frigate(N2, homeApproach(atWar(), N1)!), siteSinceTurn: 1 }]);
    const home = homeApproach(s, N1)!;
    expect(isPortClosed(s, N1, home.provinceId, home.seaId)).toBe(true);
  });
});

const caught = (events: GameEvent[]) => events.filter((e): e is Extract<GameEvent, { type: 'merchants-intercepted' }> => e.type === 'merchants-intercepted');
const buyCotton: Order = { kind: 'buyCommodity', nationId: N1, commodity: ResourceType.Cotton, amount: 2 };
const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);

describe('FR-702 a patrol on the sea exposes enemy merchants at lower odds', () => {
  it('the exposure names the patrol, with 1/4 and 1/8 escorted; a moving squadron exposes nothing', () => {
    const island = (mission: Fleet['mission']) => {
      const s = atWar();
      const approach = { provinceId: ISLAND, seaId: homeApproach(s, N1)!.seaId };
      return withFleets(s, [{ ...frigate(N2, approach), mission }]);
    };
    expect(exposureOf(island('patrol'), N1)).toMatchObject({ blockaderId: N2, ships: 1, mission: 'patrol', chance: PATROL_INTERCEPTION_CHANCE });
    expect(exposureOf(island('move'), N1)).toBeUndefined();
    expect(exposureOf(offTestland(), N1)?.mission).toBeUndefined();
    const s = island('patrol');
    const berth: Fleet = { ...frigate(N1, homeApproach(s, N1)!), id: 'fleet-escort', location: 'berth' };
    delete berth.approach;
    expect(exposureOf(withFleets(s, [...s.fleets, berth]), N1)?.chance).toBe(ESCORTED_PATROL_INTERCEPTION_CHANCE);
  });

  it('over 400 seeds about a quarter of exposed purchases are caught, and each event says patrol', () => {
    const s = offTestland('patrol');
    const results = SEEDS.map(seed => caught(resolveTurn(s, { [N1]: [buyCotton] }, seed).events));
    const share = results.filter(r => r.length > 0).length / SEEDS.length;
    expect(share).toBeGreaterThan(0.17);
    expect(share).toBeLessThan(0.33);
    expect(results.flat().every(e => e.mission === 'patrol')).toBe(true);
  });
});

describe('FR-702 with a blockade and a patrol on one approach', () => {
  it('the blockader is named with blockade odds, even when the patrol is larger', () => {
    const s = atWar();
    const home = homeApproach(s, N1)!;
    const twoShips = { ...frigate('nation-3', home), id: 'fleet-patrol', ownerNationId: N2, mission: 'patrol' as const,
      ships: [...frigate(N2, home).ships, { ...frigate(N2, home).ships[0], id: 'ship-2' }] };
    const both = withFleets(s, [frigate(N2, home), twoShips]);
    expect(exposureOf(both, N1)).toMatchObject({ ships: 1, chance: 1 / 2 });
    expect(exposureOf(both, N1)?.mission).toBeUndefined();
  });
});

describe('FR-703 a blockade event carries no mission', () => {
  it('the blockade interception event is unchanged from FR-669', () => {
    const s = offTestland();
    const event = SEEDS.map(seed => caught(resolveTurn(s, { [N1]: [buyCotton] }, seed).events)).find(r => r.length > 0)![0];
    expect(event).not.toHaveProperty('mission');
  });
});
