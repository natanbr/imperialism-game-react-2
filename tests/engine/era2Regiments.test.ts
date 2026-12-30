// FR-708 to FR-711 (era-2 regiments, rules 08 sections 1 and 2): the nine era-2 types, the best type per category,
// paid upgrades and free militia. The continent, seed 1: Testland's start army is 1st and 2nd Regulars
// (regiment-1, regiment-2) and 1st Artillery (regiment-3) in South-West, 4 Minutemen in each province.
import { describe, expect, it } from 'vitest';
import { bestTypeOf, RECRUITABLE_REGIMENTS, recruitableFor, REGIMENTS, upgradeOf } from '@/definisions/regiments';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameEvent } from '@/engine/turn/context';
import type { GameState } from '@/types/GameState';
import { RegimentCategory } from '@/types/Unit';
import { deepFreeze, N1, nationOf, setWarehouse } from './fixtures';
import { ARVELIA, continent, regimentNamed, regimentsOf } from './armyFixtures';

const ALL = ['bessemerConverter', 'breechLoadingRifles', 'rifledArtillery'];
const withTech = (s: GameState, ...technologies: string[]): GameState =>
  ({ ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, technologies } : n)) });
const upgrade = (regimentId: string, on = true): Order => ({ kind: 'setUpgrade', nationId: N1, regimentId, upgrade: on });

describe('FR-708 the era-2 types', () => {
  it('stats, costs and unlocking technology as in rules 08 section 1', () => {
    const row = (t: keyof typeof REGIMENTS) => {
      const r = REGIMENTS[t];
      return [r.name, r.stats.fpNormal, r.stats.range, r.stats.defense, r.stats.move, r.stats.armamentsCost, r.worker ?? '-', r.horses, r.cash, r.unlockedBy];
    };
    expect(row('militia')).toEqual(['Militia', 7, 8, 4, 4, 0, '-', 0, 0, 'breechLoadingRifles']);
    expect(row('sharpshooters')).toEqual(['Sharpshooters', 10, 8, 7, 6, 2, 'untrained', 0, 3000, 'bessemerConverter']);
    expect(row('rifleInfantry')).toEqual(['Rifle Infantry', 15, 8, 7, 4, 2, 'untrained', 0, 3000, 'breechLoadingRifles']);
    expect(row('guards')).toEqual(['Guards', 17, 8, 7, 4, 2, 'trained', 0, 4000, 'breechLoadingRifles']);
    expect(row('scouts')).toEqual(['Scouts', 10, 5, 7, 11, 2, 'untrained', 1, 2000, 'bessemerConverter']);
    expect(row('carbineers')).toEqual(['Carbine Cavalry', 20, 5, 5, 9, 2, 'trained', 1, 3500, 'breechLoadingRifles']);
    expect(row('fieldArtillery')).toEqual(['Field Artillery', 17, 12, 3, 6, 4, 'trained', 1, 5000, 'rifledArtillery']);
    expect(row('siegeArtillery')).toEqual(['Siege Artillery', 30, 14, 3, 3, 4, 'trained', 0, 5000, 'rifledArtillery']);
    expect(row('combatEngineers')).toEqual(['Combat Engineers', 0, 8, 4, 4, 2, 'expert', 0, 7000, 'bessemerConverter']);
  });
});

describe('FR-709 each category holds its best type only', () => {
  it('no technology: the seven era-1 types; all three: the seven era-2 types', () => {
    expect(recruitableFor([])).toEqual(RECRUITABLE_REGIMENTS);
    expect(recruitableFor(ALL)).toEqual(['sharpshooters', 'rifleInfantry', 'guards', 'scouts', 'carbineers', 'fieldArtillery', 'siegeArtillery']);
    expect(recruitableFor(['bessemerConverter'])).toEqual(['sharpshooters', 'regulars', 'grenadiers', 'scouts', 'cuirassiers', 'lightArtillery', 'artillery']);
    expect(bestTypeOf(RegimentCategory.Militia, ['breechLoadingRifles'])).toBe('militia');
  });

  it('the Armoury refuses the replaced type and takes the new one', () => {
    const s = setWarehouse(withTech(continent(), 'bessemerConverter', 'breechLoadingRifles'), N1, { armaments: 2 });
    const regulars = tryApplyOrder(s, { kind: 'setRecruitment', nationId: N1, regiment: 'regulars', count: 1 });
    expect(regulars.result).toEqual({ ok: false, reason: 'invalid-target' });
    const rifles = tryApplyOrder(setWarehouse(s, N1, { armaments: 2 }), { kind: 'setRecruitment', nationId: N1, regiment: 'rifleInfantry', count: 1 });
    expect(rifles.result).toEqual({ ok: true });
    expect(tryApplyOrder(continent(), { kind: 'setRecruitment', nationId: N1, regiment: 'rifleInfantry', count: 1 }).result)
      .toEqual({ ok: false, reason: 'invalid-target' });
  });
});

describe('FR-710 paid upgrades', () => {
  const ready = () => setWarehouse(withTech(continent(), ...ALL), N1, { armaments: 8 });

  it('ordering pays the new type\'s cash and armaments; withdrawing gives them back', () => {
    const s = deepFreeze(ready());
    const before = nationOf(s, N1);
    const ordered = tryApplyOrder(s, upgrade('regiment-1'));
    expect(ordered.result).toEqual({ ok: true });
    expect(nationOf(ordered.state, N1).treasury).toBe(before.treasury - 3000);
    expect(nationOf(ordered.state, N1).warehouse.armaments).toBe(6);
    expect(nationOf(ordered.state, N1).upgrading).toEqual({ 'regiment-1': 'rifleInfantry' });
    expect(nationOf(ordered.state, N1).industry.workers).toEqual(before.industry.workers);
    expect(tryApplyOrder(ordered.state, upgrade('regiment-1')).result).toEqual({ ok: false, reason: 'already-in-place' });
    const back = tryApplyOrder(ordered.state, upgrade('regiment-1', false)).state;
    expect(nationOf(back, N1)).toEqual(before);
  });

  it('FR-1662 a regiment disbanded at once gives back the upgrade ordered for it this turn', () => {
    const s = deepFreeze(ready());
    const ordered = tryApplyOrder(s, upgrade('regiment-1')).state;
    const { state, result } = tryApplyOrder(ordered, { kind: 'disbandRegiments', nationId: N1, provinceId: 'province-nation-1-sw', regimentIds: ['regiment-1'], atOnce: true });
    expect(result).toEqual({ ok: true });
    expect(nationOf(state, N1)).toEqual(nationOf(s, N1));
  });

  it('refused without the technology, for militia, for another country\'s regiment and without armaments', () => {
    expect(tryApplyOrder(setWarehouse(continent(), N1, { armaments: 6 }), upgrade('regiment-1')).result).toEqual({ ok: false, reason: 'not-available' });
    const s = ready();
    const minuteman = regimentNamed(s, N1, '1st Minutemen').id;
    expect(tryApplyOrder(s, upgrade(minuteman)).result).toEqual({ ok: false, reason: 'invalid-target' });
    const arvelian = s.armies.find(a => a.ownerId === ARVELIA)!.regiments[0].id;
    expect(tryApplyOrder(s, upgrade(arvelian)).result).toEqual({ ok: false, reason: 'not-owner' });
    expect(tryApplyOrder(setWarehouse(s, N1, { armaments: 3 }), upgrade('regiment-3')).result).toEqual({ ok: false, reason: 'insufficient-resources' });
    expect(tryApplyOrder(s, upgrade('regiment-1', false)).result).toEqual({ ok: false, reason: 'invalid-target' });
    const poor = { ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, treasury: 100 } : n)) };
    expect(tryApplyOrder(poor, upgrade('regiment-1')).result).toMatchObject({ ok: false, reason: 'insufficient-funds' });
    const disbanding = tryApplyOrder(s, { kind: 'disbandRegiments', nationId: N1, provinceId: 'province-nation-1-sw', regimentIds: ['regiment-1'] }).state;
    expect(tryApplyOrder(disbanding, upgrade('regiment-1')).result).toEqual({ ok: false, reason: 'invalid-target' });
    expect(tryApplyOrder(s, { kind: 'setRecruitment', nationId: N1, regiment: 'combatEngineers', count: 1 }).result).toEqual({ ok: false, reason: 'invalid-target' });
  });

  it('after End Turn the regiment is the new type, renamed, its health kept; one event per change', () => {
    let s = ready();
    s = { ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, treasury: 50000 } : n)),
      armies: s.armies.map(a => ({ ...a, regiments: a.regiments.map(r => (r.id === 'regiment-3' ? { ...r, health: 70 } : r)) })) };
    const healed = regimentsOf(resolveTurn(s, {}).state, N1).find(r => r.id === 'regiment-3')!.health;
    s = tryApplyOrder(s, upgrade('regiment-1')).state;
    s = tryApplyOrder(s, upgrade('regiment-2')).state;
    s = tryApplyOrder(s, upgrade('regiment-3')).state;
    const { state, events } = resolveTurn(s, {});
    expect(regimentsOf(state, N1).find(r => r.id === 'regiment-2')!.name).toBe('2nd Rifle Infantry');
    const one = regimentsOf(state, N1).find(r => r.id === 'regiment-1')!;
    const three = regimentsOf(state, N1).find(r => r.id === 'regiment-3')!;
    expect([one.type, one.name]).toEqual(['rifleInfantry', '1st Rifle Infantry']);
    expect(three.type).toBe('siegeArtillery');
    expect(three.name).toBe('1st Siege Artillery');
    expect(three.health).toBe(healed);
    expect(healed).toBeLessThan(100);
    expect(nationOf(state, N1).upgrading).toBeUndefined();
    const upgraded = events.filter((e): e is Extract<GameEvent, { type: 'regiments-upgraded' }> => e.type === 'regiments-upgraded' && e.nationId === N1);
    expect(upgraded).toContainEqual({ type: 'regiments-upgraded', nationId: N1, from: 'regulars', to: 'rifleInfantry', count: 2 });
    expect(upgraded).toContainEqual({ type: 'regiments-upgraded', nationId: N1, from: 'artillery', to: 'siegeArtillery', count: 1 });
  });

  it('a regiment gone before the upgrade settles gives its cost back', () => {
    let s = ready();
    s = tryApplyOrder(s, upgrade('regiment-1')).state;
    const paid = nationOf(s, N1);
    s = { ...s, armies: s.armies.map(a => ({ ...a, regiments: a.regiments.filter(r => r.id !== 'regiment-1') })).filter(a => a.regiments.length) };
    const { state, events } = resolveTurn(s, {});
    expect(events).toContainEqual({ type: 'upgrade-refunded', nationId: N1, regiment: 'rifleInfantry' });
    const control = nationOf(resolveTurn({ ...s, nations: s.nations.map(n => (n.id === N1 ? { ...paid, upgrading: undefined, treasury: paid.treasury + 3000, warehouse: { ...paid.warehouse, armaments: (paid.warehouse.armaments ?? 0) + 2 } } : n)) }, {}).state, N1);
    expect(nationOf(state, N1).treasury).toBe(control.treasury);
    expect(nationOf(state, N1).warehouse.armaments).toBe(control.warehouse.armaments);
  });

  it('upgradeOf: the newer type of the category, none when it is the best already', () => {
    expect(upgradeOf('regulars', ALL)).toBe('rifleInfantry');
    expect(upgradeOf('rifleInfantry', ALL)).toBeUndefined();
    expect(upgradeOf('regulars', [])).toBeUndefined();
  });
});

describe('FR-711 militia upgrade for free', () => {
  it('with Breech-Loading Rifles every Minuteman of the nation becomes Militia after End Turn; other countries keep theirs', () => {
    const s = withTech(continent(), 'bessemerConverter', 'breechLoadingRifles');
    const treasuryBefore = nationOf(resolveTurn(continent(), {}).state, N1).treasury;
    const { state, events } = resolveTurn(s, {});
    const ours = regimentsOf(state, N1);
    expect(ours.filter(r => r.type === 'minutemen')).toEqual([]);
    expect(ours.filter(r => r.type === 'militia')).toHaveLength(16);
    expect(ours.filter(r => r.type === 'militia').map(r => r.name).sort()).toEqual(
      Array.from({ length: 16 }, (_, i) => `${i + 1}${['st', 'nd', 'rd'][i] ?? 'th'} Militia`).sort());
    expect(regimentsOf(state, ARVELIA).every(r => r.type === 'minutemen')).toBe(true);
    expect(events).toContainEqual({ type: 'regiments-upgraded', nationId: N1, from: 'minutemen', to: 'militia', count: 16 });
    expect(nationOf(state, N1).treasury).toBe(treasuryBefore);
  });

  it('without it nothing changes', () => {
    const { events } = resolveTurn(continent(), {});
    expect(events.filter(e => e.type === 'regiments-upgraded')).toEqual([]);
  });
});
