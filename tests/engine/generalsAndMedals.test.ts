// Military task 3 (FR-713 to FR-716): medals from battles survived and Generals for a growing army (rules 08 section 3).
import { describe, it, expect } from 'vitest';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import type { GameEvent, TurnContext } from '@/engine/turn/context';
import type { Rng } from '@/engine/rng';
import { combatSystem, withBattle } from '@/engine/systems/combatSystem';
import { generalSystem, upgradeSystem } from '@/engine/systems/armySystem';
import { fightBattle, fortLevelOf, protectionOf, shotDamage, type BattleUnit } from '@/engine/army/combat';
import { capitalProvinceOf } from '@/engine/army/armies';
import { transferProvince } from '@/engine/world/provinces';
import { GENERALS, MEDALS } from '@/definisions/combatRules';
import { REGIMENTS } from '@/definisions/regiments';
import type { RulesRevision, GameState } from '@/types/GameState';
import type { General, Regiment } from '@/types/Army';
import type { BattleReport } from '@/types/Battle';
import { N1, N2, setPair } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, armyIn, continent, NE1, NW1, patchRegiment, relocate, SE1, SW1 } from './armyFixtures';

const R1 = 'regiment-1';
const R2 = 'regiment-2';
const A1 = 'regiment-3';

const atWar = (s: GameState, a: string, b: string): GameState =>
  setPair(s, a, b, { war: { aggressors: [a], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });

function ordered(s: GameState, ...orders: Order[]): GameState {
  return orders.reduce((state, order) => {
    const { state: next, result } = tryApplyOrder(state, order);
    if (!result.ok) throw new Error(`${order.kind} refused: ${result.reason}`);
    return next;
  }, s);
}

/** A context whose combat stream always gives `draw` (0: every shot hits); `rulesRevision` replays an older turn. */
function stubContext(draw: number, rulesRevision?: RulesRevision) {
  const events: GameEvent[] = [];
  const stream: Rng = { next: () => draw };
  const ctx: TurnContext = {
    turn: 1,
    nextTurn: 2,
    rng: stream,
    rngFor: () => stream,
    orders: [],
    emit: e => { events.push(e); },
    ...(rulesRevision && { rulesRevision }),
  };
  return { ctx, events };
}

const reportsIn = (events: GameEvent[]): BattleReport[] =>
  events.filter((e): e is Extract<GameEvent, { type: 'battle-resolved' }> => e.type === 'battle-resolved');

/** Testland's field army on Arvelia's border (NE1), at war, ordered into Arvelia. */
const attack = (s: GameState = continent('world')): GameState =>
  ordered(atWar(relocate(s, [R1, R2, A1], NE1), N1, ARVELIA), { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: [R1, R2, A1], toProvinceId: ARVELIA_P });

const withGenerals = (s: GameState, nationId: string, generals: General[], awarded = generals.length): GameState => ({
  ...s,
  nations: s.nations.map(n => (n.id === nationId ? { ...n, generals, generalsAwarded: awarded } : n)),
});
const general = (n: number, provinceId: string, nationId = N1): General => ({ id: `general-${nationId}-${n}`, name: `${['1st', '2nd', '3rd'][n - 1]} General`, provinceId });
const regimentIn = (s: GameState, id: string): Regiment => s.armies.flatMap(a => a.regiments).find(r => r.id === id)!;

describe('FR-713 medals', () => {
  it('FR-713 each medal adds 25% to the shooter\'s FPN x 4, rounded down, before the defence and protection', () => {
    const { fpNormal } = REGIMENTS.regulars.stats;
    const defence = REGIMENTS.minutemen.stats.defense;
    for (const m of [0, 1, 2, 3, 4]) {
      const fire = Math.floor((fpNormal * 4 * (100 + 25 * m)) / 100);
      expect(shotDamage('regulars', 'minutemen', { percent: 20 }, m)).toBe(Math.max(1, Math.floor(((fire - defence * 2) * 80) / 100)));
    }
    expect(shotDamage('regulars', 'minutemen', { percent: 20 }, 4)).toBeGreaterThan(shotDamage('regulars', 'minutemen', { percent: 20 }));
  });

  it('FR-713 initiative: within an arm the regiment with more medals fires first, whatever its id', () => {
    const units: BattleUnit[] = [
      { id: 'regiment-1', ownerId: N1, type: 'regulars', name: 'a', health: 100, side: 'attacker' },
      { id: 'regiment-2', ownerId: N1, type: 'regulars', name: 'b', health: 100, side: 'attacker', medals: 2 },
      { id: 'regiment-9', ownerId: ARVELIA, type: 'minutemen', name: 'c', health: 100, side: 'defender' },
    ];
    const fight = fightBattle({ units, fortLevel: 0 }, { next: () => 0.99 });
    expect(fight.rounds[0].shots.filter(s => s.shooterId !== 'regiment-9').map(s => s.shooterId)).toEqual(['regiment-2', 'regiment-1']);
  });

  it('FR-713 one medal per 3 victories or 5 defeats, at most 4, never taken away', () => {
    let r: Regiment = { id: 'regiment-1', type: 'regulars', name: '1st Regulars', health: 100 };
    r = withBattle(withBattle(r, true), true);
    expect([r.victories, r.defeats, r.medals]).toEqual([2, undefined, undefined]);
    r = withBattle(r, true);
    expect([r.victories, r.medals]).toEqual([3, 1]);
    for (let i = 0; i < 5; i++) r = withBattle(r, false);
    expect([r.victories, r.defeats, r.medals]).toEqual([3, 5, 2]);
    for (let i = 0; i < 9; i++) r = withBattle(r, true);
    expect([r.victories, r.medals]).toEqual([12, MEDALS.max]);
    expect(withBattle({ ...r, victories: 0, defeats: 0, medals: 3 }, false).medals).toBe(3);
  });

  it('FR-713 every survivor of a battle counts it: the winners a victory, the beaten attackers a defeat', () => {
    const { ctx } = stubContext(0);
    const won = combatSystem(attack(), ctx);
    expect(armyIn(won, N1, ARVELIA_P)!.regiments.map(r => [r.id, r.victories, r.defeats])).toEqual([[R1, 1, undefined], [R2, 1, undefined], [A1, 1, undefined]]);

    const held = combatSystem(attack(), stubContext(0.99).ctx);
    expect(armyIn(held, N1, NE1)!.regiments.filter(r => [R1, R2, A1].includes(r.id)).map(r => [r.victories, r.defeats])).toEqual([[undefined, 1], [undefined, 1], [undefined, 1]]);
    expect(armyIn(held, ARVELIA, ARVELIA_P)!.regiments.every(r => r.victories === 1)).toBe(true);
  });

  it('FR-713 a regiment\'s medals raise its shots in battle; a turn replayed under "m18r" counts nothing and uses none (FR-641)', () => {
    const base = stubContext(0);
    combatSystem(attack(), base.ctx);
    const plain = reportsIn(base.events)[0];
    const decorated = stubContext(0);
    combatSystem(attack(patchRegiment(continent('world'), R2, { medals: 2 })), decorated.ctx);
    const shotOf = (report: BattleReport) => report.rounds[0].shots.find(s => s.shooterId === R2)!.damage;
    expect(shotOf(reportsIn(decorated.events)[0])).toBeGreaterThan(shotOf(plain));

    const old = stubContext(0, 'm18r');
    const replayed = combatSystem(attack(patchRegiment(continent('world'), R2, { medals: 2 })), old.ctx);
    expect(shotOf(reportsIn(old.events)[0])).toBe(shotOf(plain));
    expect(armyIn(replayed, N1, ARVELIA_P)!.regiments.some(r => r.victories !== undefined)).toBe(false);
    expect(regimentIn(replayed, R2).medals).toBe(2);
  });

  it('FR-711 a turn replayed under "m18r" converts no militia (the free upgrade waits for the "medals" rules, FR-641)', () => {
    const s = { ...continent('world'), nations: continent('world').nations.map(n => (n.id === N1 ? { ...n, technologies: ['breechLoadingRifles'] } : n)) };
    expect(upgradeSystem(s, stubContext(0, 'm18r').ctx)).toBe(s);
    expect(upgradeSystem(s, stubContext(0).ctx)).not.toBe(s);
  });
});

describe('FR-714 Generals', () => {
  const grown = (types: number) => addRegiments(continent('world'), N1, SE1, Array(types).fill('artillery'));

  it('FR-714 a General when the Force Size of all armies first reaches 20 ARMS, in the capital province; none below', () => {
    const capital = capitalProvinceOf(continent('world'), N1)!.id;
    const arms = REGIMENTS.artillery.stats.armamentsCost;
    // the start army counts 4 (FR-204)
    const below = grown(Math.floor((GENERALS.armsThresholds[0] - 4 - 1) / arms));
    expect(generalSystem(below, stubContext(0).ctx)).toBe(below);

    const { ctx, events } = stubContext(0);
    const at = grown(Math.ceil((GENERALS.armsThresholds[0] - 4) / arms));
    const after = generalSystem(at, ctx);
    const nation = after.nations.find(n => n.id === N1)!;
    expect(nation.generals).toEqual([{ id: `general-${N1}-1`, name: '1st General', provinceId: capital }]);
    expect(nation.generalsAwarded).toBe(1);
    expect(events).toEqual([{ type: 'general-awarded', nationId: N1, generalId: `general-${N1}-1`, name: '1st General', provinceId: capital }]);
    // once per threshold: the next End Turn awards nothing more
    expect(generalSystem(after, stubContext(0).ctx)).toBe(after);
    // a turn replayed under "m18r" awards none
    expect(generalSystem(at, stubContext(0, 'm18r').ctx)).toBe(at);
  });

  it('FR-714 the thresholds 20, 75 and 130 ARMS give three Generals at most, several in one turn when passed together', () => {
    const { ctx, events } = stubContext(0);
    const after = generalSystem(grown(100), ctx);
    expect(after.nations.find(n => n.id === N1)!.generals!.map(g => g.name)).toEqual(['1st General', '2nd General', '3rd General']);
    expect(events.map(e => e.type)).toEqual(['general-awarded', 'general-awarded', 'general-awarded']);
  });

  it('FR-714 a General whose province fell goes to the capital province; with no capital province he is lost', () => {
    const capital = capitalProvinceOf(continent('world'), N1)!.id;
    const s = withGenerals(transferProvince(continent('world'), NE1, N2), N1, [general(1, NE1), general(2, SW1)]);
    const { ctx, events } = stubContext(0);
    const after = generalSystem(s, ctx);
    expect(after.nations.find(n => n.id === N1)!.generals).toEqual([general(1, capital), general(2, SW1)]);
    expect(events).toEqual([{ type: 'general-withdrawn', nationId: N1, name: '1st General', provinceId: capital }]);

    const fallen = withGenerals(transferProvince(continent('world'), capital, N2), N1, [general(1, capital)]);
    const lost = stubContext(0);
    const gone = generalSystem(fallen, lost.ctx).nations.find(n => n.id === N1)!;
    expect(gone.generals).toBeUndefined();
    expect(gone.generalsAwarded).toBe(1);
    expect(lost.events).toEqual([{ type: 'general-withdrawn', nationId: N1, name: '1st General' }]);
  });

  it('FR-714 a General adds one medal to the regiments attacking from his province and to those defending it (at most 4)', () => {
    const shotOf = (report: BattleReport, id: string) => report.rounds[0].shots.find(s => s.shooterId === id)!.damage;
    const fort = fortLevelOf(continent('world'), ARVELIA_P);
    const base = stubContext(0);
    combatSystem(attack(), base.ctx);
    const led = stubContext(0);
    combatSystem(attack(withGenerals(continent('world'), N1, [general(1, NE1)])), led.ctx);
    const target = reportsIn(led.events)[0].rounds[0].shots.find(s => s.shooterId === R2)!.targetId;
    const targetType = regimentIn(continent('world'), target).type;
    expect(shotOf(reportsIn(led.events)[0], R2)).toBe(shotDamage('regulars', targetType, protectionOf(targetType, 'defender', fort), 1));
    expect(shotOf(reportsIn(led.events)[0], R2)).toBeGreaterThan(shotOf(reportsIn(base.events)[0], R2));

    // elsewhere he commands nobody; and four medals stay four
    const away = stubContext(0);
    combatSystem(attack(withGenerals(continent('world'), N1, [general(1, NW1)])), away.ctx);
    expect(shotOf(reportsIn(away.events)[0], R2)).toBe(shotOf(reportsIn(base.events)[0], R2));
    const capped = stubContext(0);
    combatSystem(attack(withGenerals(patchRegiment(continent('world'), R2, { medals: 4 }), N1, [general(1, NE1)])), capped.ctx);
    expect(shotOf(reportsIn(capped.events)[0], R2)).toBe(shotDamage('regulars', targetType, protectionOf(targetType, 'defender', fort), 4));
  });
});

describe('FR-714 a General defends his province (review)', () => {
  const shotOf = (report: BattleReport, id: string) => report.rounds[0].shots.find(s => s.shooterId === id)!.damage;

  it('FR-714 a General in the defended province adds one medal to its defenders; none under "m18r"', () => {
    const defender = 'regiment-901';
    const valdorian = () => addRegiments(atWar(transferProvince(continent('world'), ARVELIA_P, N2), N1, N2), N2, ARVELIA_P, ['regulars']);
    // Valdoria holds Arvelia's province (hand-built) with its General there; Testland attacks it
    const held = withGenerals(valdorian(), N2, [general(1, ARVELIA_P, N2)]);
    const s = ordered(relocate(held, [R1, R2, A1], NE1), { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: [R1, R2, A1], toProvinceId: ARVELIA_P });
    const without = ordered(relocate(valdorian(), [R1, R2, A1], NE1), { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: [R1, R2, A1], toProvinceId: ARVELIA_P });
    const led = stubContext(0);
    combatSystem(s, led.ctx);
    const base = stubContext(0);
    combatSystem(without, base.ctx);
    expect(reportsIn(led.events)[0].defenderId).toBe(N2);
    expect(shotOf(reportsIn(led.events)[0], defender)).toBeGreaterThan(shotOf(reportsIn(base.events)[0], defender));
    const old = stubContext(0, 'm18r');
    combatSystem(s, old.ctx);
    expect(shotOf(reportsIn(old.events)[0], defender)).toBe(shotOf(reportsIn(base.events)[0], defender));
  });
});

describe('FR-715 moveGeneral', () => {
  const s = withGenerals(continent('world'), N1, [general(1, SW1)]);
  const move = (generalId: string, provinceId: string, nationId = N1): Order => ({ kind: 'moveGeneral', nationId, generalId, provinceId });

  it('FR-715 moves one of our Generals at once to another province we hold', () => {
    const { state, result } = tryApplyOrder(s, move(`general-${N1}-1`, NW1));
    expect(result).toEqual({ ok: true });
    expect(state.nations.find(n => n.id === N1)!.generals).toEqual([general(1, NW1)]);
  });

  it('FR-715 refuses an unknown General, another nation\'s, a province not ours and the province he is in', () => {
    expect(validateOrder(s, move('general-nation-1-9', NW1))).toMatchObject({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, move(`general-${N1}-1`, NW1, N2))).toMatchObject({ ok: false, reason: 'not-owner' });
    expect(validateOrder(s, move(`general-${N1}-1`, ARVELIA_P))).toMatchObject({ ok: false, reason: 'invalid-target' });
    expect(validateOrder(s, move(`general-${N1}-1`, SW1))).toMatchObject({ ok: false, reason: 'already-in-place' });
  });
});
