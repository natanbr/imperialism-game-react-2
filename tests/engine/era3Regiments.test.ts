// FR-860 to FR-863, FR-865 (era-3 regiments, rules 08 sections 1 and 7.1, roadmap B3): the nine era-3 types, Fuel as
// their third input (inferred), era 3 in the best type and the upgrades, heavy cavalry that never entrenches, and the
// technology texts. The continent, seed 1: Testland's start army is 1st and 2nd Regulars (regiment-1, regiment-2) and
// 1st Artillery (regiment-3) in South-West, 4 Minutemen in each province.
import { describe, expect, it } from 'vitest';
import { entrenches, RECRUITABLE_REGIMENTS, recruitableFor, REGIMENT_TYPES, REGIMENTS, regimentCountText, upgradeOf, isMilitia } from '@/definisions/regiments';
import { SCRIPTED_WAR } from '@/definisions/combatRules';
import { START_TECHNOLOGIES, technologyById } from '@/definisions/technologies';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameState } from '@/types/GameState';
import type { RegimentType } from '@/types/Unit';
import { deepFreeze, N1, nationOf, setWarehouse } from './fixtures';
import { continent, regimentsOf } from './armyFixtures';

const ERA3 = ['machineGuns', 'internalCombustion', 'largeArtillery'];
const withTech = (s: GameState, ...technologies: string[]): GameState =>
  ({ ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, technologies } : n)) });
const recruit = (regiment: RegimentType, count = 1): Order => ({ kind: 'setRecruitment', nationId: N1, regiment, count });
const upgrade = (regimentId: string, on = true): Order => ({ kind: 'setUpgrade', nationId: N1, regimentId, upgrade: on });
const fuelOf = (s: GameState) => (nationOf(s, N1).warehouse as Record<string, number>).fuel;

describe('FR-860 the era-3 types', () => {
  it('stats, arms, cash, worker, horses and unlocking technology as in rules 08 sections 1 and 7.1', () => {
    const row = (t: RegimentType) => {
      const r = REGIMENTS[t];
      return [r.name, r.category, r.stats.fpNormal, r.stats.fpMelee, r.stats.range, r.stats.rangeEntrenched, r.stats.defense, r.stats.defenseEntrenched,
        r.stats.move, r.stats.armamentsCost, r.worker ?? '-', r.horses, r.cash, r.era, r.unlockedBy];
    };
    expect(row('conscripts')).toEqual(['Conscripts', 'militia', 10, 10, 10, undefined, 10, 12, 5, 0, '-', 0, 0, 3, 'machineGuns']);
    expect(row('rangers')).toEqual(['Rangers', 'lightInfantry', 15, 15, 10, undefined, 20, 25, 7, 4, 'trained', 0, 3000, 3, 'machineGuns']);
    expect(row('infantry')).toEqual(['Infantry', 'regularInfantry', 22, 22, 10, undefined, 20, 25, 5, 4, 'trained', 0, 3000, 3, 'machineGuns']);
    expect(row('machineGunners')).toEqual(['Machine Gunners', 'heavyInfantry', 25, 25, 10, undefined, 20, 25, 4, 4, 'trained', 0, 5000, 3, 'machineGuns']);
    expect(row('mechInfantry')).toEqual(['Mech. Infantry', 'lightCavalry', 22, 28, 10, undefined, 10, 12, 11, 4, 'trained', 0, 5000, 3, 'internalCombustion']);
    expect(row('armor')).toEqual(['Armor', 'heavyCavalry', 45, 60, 12, undefined, 20, 25, 9, 10, 'trained', 0, 9000, 3, 'internalCombustion']);
    expect(row('mechArtillery')).toEqual(['Mech. Artillery', 'lightArtillery', 25, 8, 15, 16, 20, 25, 8, 6, 'trained', 0, 5000, 3, 'largeArtillery']);
    expect(row('railroadGuns')).toEqual(['Railroad Guns', 'heavyArtillery', 50, 12, 17, 18, 20, 25, 3, 8, 'trained', 0, 7000, 3, 'largeArtillery']);
    expect(row('saboteurs')).toEqual(['Saboteurs', 'combatEngineers', 0, 0, 10, undefined, 10, 12, 5, 3, 'expert', 0, 9000, 3, 'dynamite']);
  });

  it('27 types in the table order, era 3 last; the era-3 defence change (10 for Conscripts and Mech. Infantry, 20 for the rest)', () => {
    expect(REGIMENT_TYPES).toHaveLength(27);
    expect(REGIMENT_TYPES.slice(18)).toEqual(['conscripts', 'rangers', 'infantry', 'machineGunners', 'mechInfantry', 'armor', 'mechArtillery', 'railroadGuns', 'saboteurs']);
    const era3 = REGIMENT_TYPES.filter(t => REGIMENTS[t].era === 3);
    expect(Object.fromEntries(era3.map(t => [t, REGIMENTS[t].stats.defense]))).toEqual({
      conscripts: 10, rangers: 20, infantry: 20, machineGunners: 20, mechInfantry: 10, armor: 20, mechArtillery: 20, railroadGuns: 20, saboteurs: 10,
    });
    expect(isMilitia('conscripts')).toBe(true);
    expect([regimentCountText('conscripts', 1), regimentCountText('railroadGuns', 1), regimentCountText('armor', 2)]).toEqual(['1 Conscript', '1 Railroad Gun', '2 Armor']);
  });

  it('Saboteurs are not recruitable, like the other engineers', () => {
    const s = setWarehouse(withTech(continent(), 'dynamite'), N1, { armaments: 10, fuel: 10 });
    expect(tryApplyOrder(s, recruit('saboteurs')).result).toEqual({ ok: false, reason: 'invalid-target' });
    expect(tryApplyOrder(s, recruit('conscripts')).result).toEqual({ ok: false, reason: 'invalid-target' });
  });
});

describe('FR-861 Fuel, the era-3 third input (inferred: 4 each)', () => {
  it('every non-militia era-3 type costs 4 Fuel; no other type costs any', () => {
    expect(Object.fromEntries(REGIMENT_TYPES.filter(t => (REGIMENTS[t].fuel ?? 0) > 0).map(t => [t, REGIMENTS[t].fuel]))).toEqual({
      rangers: 4, infantry: 4, machineGunners: 4, mechInfantry: 4, armor: 4, mechArtillery: 4, railroadGuns: 4, saboteurs: 4,
    });
  });

  it('recruiting takes the Fuel with the rest and lowering gives it back; refused without it', () => {
    const s = deepFreeze(setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 10, fuel: 5 }));
    const before = nationOf(s, N1);
    const ordered = tryApplyOrder(s, recruit('armor'));
    expect(ordered.result).toEqual({ ok: true });
    expect(fuelOf(ordered.state)).toBe(1);
    expect(nationOf(ordered.state, N1).warehouse.armaments).toBe(0);
    expect(nationOf(ordered.state, N1).treasury).toBe(before.treasury - 9000);
    expect(nationOf(tryApplyOrder(ordered.state, recruit('armor', 0)).state, N1)).toEqual({ ...before, recruiting: {} });
    const noFuel = setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 10, fuel: 3 });
    expect(tryApplyOrder(noFuel, recruit('armor')).result).toEqual({ ok: false, reason: 'insufficient-resources' });
  });

  it('an era-1 recruit leaves the warehouse without a Fuel entry', () => {
    const s = setWarehouse(continent(), N1, { armaments: 1 });
    const after = tryApplyOrder(s, recruit('regulars')).state;
    expect(Object.hasOwn(nationOf(after, N1).warehouse, 'fuel')).toBe(Object.hasOwn(nationOf(s, N1).warehouse, 'fuel'));
  });

  it('an upgrade to an era-3 type pays its Fuel too and withdrawing gives it back; refused without it', () => {
    const s = deepFreeze(setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 4, fuel: 4 }));
    const before = nationOf(s, N1);
    const ordered = tryApplyOrder(s, upgrade('regiment-1'));
    expect(ordered.result).toEqual({ ok: true });
    expect(nationOf(ordered.state, N1).upgrading).toEqual({ 'regiment-1': 'infantry' });
    expect(fuelOf(ordered.state)).toBe(0);
    expect(nationOf(ordered.state, N1).treasury).toBe(before.treasury - 3000);
    expect(nationOf(tryApplyOrder(ordered.state, upgrade('regiment-1', false)).state, N1)).toEqual(before);
    const noFuel = setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 4, fuel: 3 });
    expect(tryApplyOrder(noFuel, upgrade('regiment-1')).result).toEqual({ ok: false, reason: 'insufficient-resources' });
  });

  it('an upgrade whose regiment is gone before End Turn gives its Fuel back', () => {
    let s = setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 4, fuel: 4 });
    s = tryApplyOrder(s, upgrade('regiment-1')).state;
    s = { ...s, armies: s.armies.map(a => ({ ...a, regiments: a.regiments.filter(r => r.id !== 'regiment-1') })).filter(a => a.regiments.length) };
    const { events, state } = resolveTurn(s, {});
    expect(events).toContainEqual({ type: 'upgrade-refunded', nationId: N1, regiment: 'infantry' });
    // the 4 Fuel are back before the turn's industry runs; nothing on this continent burns Fuel
    expect(fuelOf(state)).toBe(4);
  });
});

describe('FR-862 era 3 in the best type and the upgrades', () => {
  it('with the three era-3 technologies the Armoury offers the seven era-3 types', () => {
    expect(recruitableFor(ERA3)).toEqual(['rangers', 'infantry', 'machineGunners', 'mechInfantry', 'armor', 'mechArtillery', 'railroadGuns']);
    expect(recruitableFor(['breechLoadingRifles', 'bessemerConverter', 'rifledArtillery', 'machineGuns']))
      .toEqual(['rangers', 'infantry', 'machineGunners', 'scouts', 'carbineers', 'fieldArtillery', 'siegeArtillery']);
  });

  it('upgrades lead to the era-3 type from era 1 and era 2', () => {
    expect(upgradeOf('regulars', ERA3)).toBe('infantry');
    expect(upgradeOf('rifleInfantry', ERA3)).toBe('infantry');
    expect(upgradeOf('cuirassiers', ERA3)).toBe('armor');
    expect(upgradeOf('artillery', ERA3)).toBe('railroadGuns');
    expect(upgradeOf('infantry', ERA3)).toBeUndefined();
  });

  it('an upgrade settles at End Turn to the era-3 type, renamed', () => {
    let s = setWarehouse(withTech(continent(), ...ERA3), N1, { armaments: 12, fuel: 8 });
    s = { ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, treasury: 50000 } : n)) };
    s = tryApplyOrder(s, upgrade('regiment-1')).state;
    s = tryApplyOrder(s, upgrade('regiment-3')).state;
    const ours = regimentsOf(resolveTurn(s, {}).state, N1);
    expect(ours.find(r => r.id === 'regiment-1')).toMatchObject({ type: 'infantry', name: '1st Infantry' });
    expect(ours.find(r => r.id === 'regiment-3')).toMatchObject({ type: 'railroadGuns', name: '1st Railroad Guns' });
  });

  it('with Machine Guns the Minutemen become Conscripts for free', () => {
    const { state, events } = resolveTurn(withTech(continent(), 'machineGuns'), {});
    expect(regimentsOf(state, N1).filter(r => r.type === 'conscripts')).toHaveLength(16);
    expect(events).toContainEqual({ type: 'regiments-upgraded', nationId: N1, from: 'minutemen', to: 'conscripts', count: 16 });
  });

  it('the start technologies change nothing: the Armoury and the computer\'s lists stay era 1', () => {
    expect(recruitableFor([...START_TECHNOLOGIES])).toEqual(RECRUITABLE_REGIMENTS);
    for (const t of [...SCRIPTED_WAR.threatRegiments, ...SCRIPTED_WAR.campaignRegiments]) expect(REGIMENTS[t].era, t).toBe(1);
    expect(nationOf(continent(), N1).technologies).toEqual(expect.arrayContaining(['dynamite']));
    const { events } = resolveTurn(continent(), {});
    expect(events.filter(e => e.type === 'regiments-upgraded')).toEqual([]);
  });
});

describe('FR-863 heavy cavalry never entrenches', () => {
  it('Armor does not, Mech. Infantry and the era-3 infantry do, artillery never', () => {
    expect(['rangers', 'infantry', 'machineGunners', 'mechInfantry', 'armor', 'mechArtillery', 'railroadGuns', 'conscripts']
      .map(t => [t, entrenches(t as RegimentType)])).toEqual([
      ['rangers', true], ['infantry', true], ['machineGunners', true], ['mechInfantry', true], ['armor', false],
      ['mechArtillery', false], ['railroadGuns', false], ['conscripts', true],
    ]);
  });
});

describe('FR-865 the technology texts name the era-3 regiments', () => {
  it('Machine Guns, Internal Combustion, Large Artillery and Dynamite', () => {
    expect(technologyById('machineGuns')!.effect).toContain('Rangers, Infantry and Machine Gunners');
    expect(technologyById('internalCombustion')!.effect).toContain('Mech. Infantry and Armor');
    expect(technologyById('largeArtillery')!.effect).toContain('Mech. Artillery and Railroad Guns');
    expect(technologyById('dynamite')!.effect).toContain('Saboteurs');
  });
});
