// M9 scripted war (FR-228, FR-274): at war the scripted Great Power keeps its capital's 4 arms, marches its other
// regiments toward the province that borders the strongest enemy force and attacks when the estimate (FR-226) is 1.5 or
// more; at peace, from turn 10, it picks the weakest bordering minor, recruits until its field army is twice that minor's
// defence, declares war and takes it. M13: from turn 20, with no minor left, the other Great Power (FR-488); in that war
// one province, then peace offers (FR-489). Valdoria (nation-2) is the scripted player throughout.
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { turnLimitOf } from '@/engine/turn/gameOver';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { campaignTarget, capitalKeep, workersKeptForCampaign } from '@/engine/ai/scriptedWar';
import { cashReserve } from '@/engine/ai/economy';
import { COMPUTER_SETTINGS, type ComputerSettings } from '@/engine/ai/computerSettings';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { councilCell, type CouncilMetEvent } from '@/engine/council/council';
import { transferProvince } from '@/engine/world/provinces';
import { SCRIPTED_WAR } from '@/definisions/combatRules';
import { defenceOf } from '@/engine/army/combat';
import { upkeepOf } from '@/engine/army/armies';
import { fallCapital, takeProvince } from '@/engine/army/conquest';
import { borderThreat } from '@/components/HUD/hudView';
import type { Difficulty, GameState } from '@/types/GameState';
import { CURRENT_LAND_EDITION } from '@/types/World';
import type { ProvinceCapture } from '@/types/Diplomacy';
import type { RegimentType } from '@/types/Unit';
import { N1, N2, nationOf, setIndustry, setPair, setTreasury, setWarehouse } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, armyIn, clearArmy, continent, NE1, NE2, NW1, NW2, patchRegiment, relocate, SE1, SE2, SW1, SW2 } from './armyFixtures';

const atWar = (s: GameState, a: string, b: string, since = 1): GameState =>
  setPair(s, a, b, { war: { aggressors: [a], since }, consulates: [], embassies: [], pact: false, alliance: false });

/** The orders of FR-228 and FR-274: recruits, marches and attacks, declarations of war and peace. */
const warOrders = (orders: Order[]): Order[] =>
  orders.filter(o => o.kind === 'setRecruitment' || o.kind === 'moveArmy' || (o.kind === 'proposeOverture' && (o.overture === 'war' || o.overture === 'peace')));

const march = (fromProvinceId: string, regimentIds: string[], toProvinceId: string): Order => ({ kind: 'moveArmy', nationId: N2, fromProvinceId, regimentIds, toProvinceId });
// FR-274 tuned (M9 decision card): the campaign raises Cuirassiers (a trained worker and a horse), not Regulars; since
// M13 the first of FR-482's campaign list (SCRIPTED_WAR.regiment was replaced by the lists)
const recruitOne: Order = { kind: 'setRecruitment', nationId: N2, regiment: 'cuirassiers', count: 1 };
const warOn = (targetId: string): Order => ({ kind: 'proposeOverture', nationId: N2, overture: 'war', targetId });

// Valdoria's start army in its capital province (FR-203): 1st and 2nd Regulars and 1st Artillery, 4 arms.
const KEEP = ['regiment-20', 'regiment-21', 'regiment-22'];

/** Testland holds Arvelia's province (hand-built) with these regiments there, Arvelia's militia gone, at war with Valdoria. */
function testlandInArvelia(s: GameState, ids: string[]): GameState {
  return atWar(relocate(clearArmy(transferProvince(s, ARVELIA_P, N1), ARVELIA, ARVELIA_P), ids, ARVELIA_P), N1, N2);
}

describe('FR-228 scripted defence and counter-attack', () => {
  it('FR-228 (a) the capital keeps its oldest regiments up to 4 arms: the start army', () => {
    expect([...capitalKeep(continent('world'), N2)]).toEqual(KEEP);
    const more = addRegiments(continent('world'), N2, SW2, ['regulars']);
    expect([...capitalKeep(more, N2)]).toEqual(KEEP);
  });

  it('FR-228 (a) (b) its other regiments march one province a turn toward its province that borders the strongest enemy force; the keep stays', () => {
    let s = testlandInArvelia(continent('world'), ['regiment-1', 'regiment-2', 'regiment-3']);
    s = addRegiments(addRegiments(s, N2, SE2, ['regulars', 'regulars']), N2, SW2, ['regulars']);
    expect(warOrders(scriptedPlayer(s, N2)).filter(o => o.kind === 'moveArmy')).toEqual([
      march(SW2, ['regiment-903'], NW2),
      march(SE2, ['regiment-901', 'regiment-902'], NE2),
    ]);
  });

  /** Valdoria's field: two Regulars in Valdoria North-West at `health`; Testland's 1st Regulars at 80 in Arvelia (defence 10). */
  const facing = (health: number): GameState => {
    let s = testlandInArvelia(continent('world'), ['regiment-1']);
    s = patchRegiment(addRegiments(s, N2, NW2, ['regulars', 'regulars'], health), 'regiment-1', { health: 80 });
    return s;
  };

  it('FR-228 (c) it attacks with all its regiments in the bordering province when the estimate is 1.5 or more: 1.6 attacks, 1.4 waits', () => {
    expect(warOrders(scriptedPlayer(facing(80), N2)).filter(o => o.kind === 'moveArmy')).toEqual([march(NW2, ['regiment-901', 'regiment-902'], ARVELIA_P)]);
    expect(warOrders(scriptedPlayer(facing(70), N2)).filter(o => o.kind === 'moveArmy')).toEqual([]);
  });

  it('FR-228 (c) a province it lost in this war first, then the lowest id', () => {
    // Testland also holds Valdoria North-East (taken in this war) with its 2nd Regulars at 80: estimate 1.6 on both
    let s = clearArmy(transferProvince(facing(80), NE2, N1), N2, NE2);
    s = patchRegiment(relocate(s, ['regiment-2'], NE2), 'regiment-2', { health: 80 });
    expect(warOrders(scriptedPlayer(s, N2)).filter(o => o.kind === 'moveArmy')).toEqual([march(NW2, ['regiment-901', 'regiment-902'], ARVELIA_P)]);

    const lost = setPair(s, N1, N2, { war: { aggressors: [N1], since: 1, captures: [{ provinceId: NE2, fromId: N2, toId: N1, turn: 1 }] } });
    expect(warOrders(scriptedPlayer(lost, N2)).filter(o => o.kind === 'moveArmy')).toEqual([march(NW2, ['regiment-901', 'regiment-902'], NE2)]);
  });

  it('FR-228 (a) (c) the capital\'s 4 arms never attack; a regiment beyond them does', () => {
    // Testland holds Valdoria North-West with a weak 1st Regulars (30: defence 3.75); Valdoria's capital borders it.
    let s = atWar(relocate(clearArmy(transferProvince(continent('world'), NW2, N1), N2, NW2), ['regiment-1'], NW2), N1, N2);
    s = patchRegiment(s, 'regiment-1', { health: 30 });
    expect(warOrders(scriptedPlayer(s, N2)).filter(o => o.kind === 'moveArmy')).toEqual([]);
    s = addRegiments(s, N2, SW2, ['regulars']);
    expect(warOrders(scriptedPlayer(s, N2)).filter(o => o.kind === 'moveArmy')).toEqual([march(SW2, ['regiment-901'], NW2)]);
  });

  it('FR-484 under a threat the recruit of turn t is a field regiment: on turn t+1 it marches toward the province facing the strongest enemy', () => {
    // The audit's invasion (AISIM-02): Testland's start army in Arvelia, next to Valdoria North-West; Valdoria has no
    // untrained worker, 4 trained, 4 horses, $3,118 and an armament, so FR-482 raises Cuirassiers.
    let s = testlandInArvelia(continent('world'), ['regiment-1', 'regiment-2', 'regiment-3']);
    s = setTreasury(setWarehouse(setIndustry(s, N2, { workers: { untrained: 0, trained: 4, expert: 1 } }), N2, { horses: 4, armaments: 1 }), N2, 3118);
    const first = scriptedPlayer(s, N2);
    expect(warOrders(first).filter(o => o.kind === 'setRecruitment')).toEqual([{ kind: 'setRecruitment', nationId: N2, regiment: 'cuirassiers', count: 1 }]);

    const next = resolveTurn(s, { [N2]: first }, s.seed).state;
    const raised = next.armies.find(a => a.ownerId === N2 && a.provinceId === SW2)!.regiments.filter(r => !KEEP.includes(r.id) && r.type === 'cuirassiers');
    expect(raised).toHaveLength(1);
    expect(warOrders(scriptedPlayer(next, N2)).filter(o => o.kind === 'moveArmy')).toContainEqual(march(SW2, [raised[0].id], NW2));
  });

  it('FR-228 (d) FR-174 a province taken in this war makes it propose peace the next turn', () => {
    let s = transferProvince(continent('world'), ARVELIA_P, N1);
    s = atWar(relocate(clearArmy(clearArmy(s, ARVELIA, ARVELIA_P), N2, NW2), ['regiment-1'], ARVELIA_P), N1, N2);
    const { state: next, result } = tryApplyOrder(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: ARVELIA_P, regimentIds: ['regiment-1'], toProvinceId: NW2 });
    expect(result).toEqual({ ok: true });
    const after = resolveTurn(next, {}, next.seed).state;
    expect(after.provinces.find(p => p.id === NW2)!.ownerId).toBe(N1);
    expect(warOrders(scriptedPlayer(after, N2))).toContainEqual({ kind: 'proposeOverture', nationId: N2, overture: 'peace', targetId: N1 });
  });
});

const noop = (): void => undefined;
/** Valdoria took Arvelia on turn 17 (FR-274): its province is Valdoria's, Arvelia its colony; an armament in stock. */
const colonised = (turn: number, s: GameState = continent('world')): GameState => {
  const taken = fallCapital(takeProvince(clearArmy(s, ARVELIA, ARVELIA_P), ARVELIA_P, N2, 17, noop), ARVELIA, N2, 17, noop);
  return setWarehouse({ ...taken, turn }, N2, { armaments: 1 });
};
const REGULARS_5: RegimentType[] = ['regulars', 'regulars', 'regulars', 'regulars', 'regulars'];

/**
 * T5 (FR-1294): FR-991's `keepNeededOnly` is off on every level (Normal's was its only use), so its tests switch it on in
 * Normal's row for the describe that holds them, and back afterwards.
 */
function withKeepNeededOnly(): void {
  const settings = COMPUTER_SETTINGS as Record<string, ComputerSettings>;
  const normal = settings.normal;
  beforeAll(() => { settings.normal = { ...normal, war: { ...normal.war, keepNeededOnly: true } }; });
  afterAll(() => { settings.normal = normal; });
}

  // FR-991 on a Great Power: the strength must pass the need (FR-538), so each regiment is floor(short / 15) + 1 (Cuirassiers
  // 15 each), not the minor's ceil(short / 15). Testland North-East is 25, so the need is 2 x 25 = 50.
  describe('FR-991 the workers kept for a campaign on a Great Power still short', () => {
    withKeepNeededOnly();
    const kept = (regiments: RegimentType[], horses = 5): number =>
      workersKeptForCampaign(setIndustry(setWarehouse(addRegiments(colonised(20), N2, ARVELIA_P, regiments), N2, { armaments: 1, horses }), N2, { workers: { untrained: 0, trained: 6, expert: 0 } }), N2, 'trained');

    it('FR-991 4 Regulars (40, short 10) keep floor(10/15)+1 = 1; exactly 50 is still short (it must pass) and keeps 1; 3 (30, short 20) keep 2; 2 Regulars and a Cuirassiers (35, short 15) keep floor(15/15)+1 = 2, one more than a minor\'s ceil', () => {
      const need = (s: GameState): number => defenceOf(s, NE1) * 2;
      expect(need(colonised(20))).toBe(50);
      expect(kept(['regulars', 'regulars', 'regulars', 'regulars'])).toBe(1);
      expect(kept(REGULARS_5)).toBe(1);
      expect(kept(REGULARS_5.slice(2))).toBe(2);
      expect(kept(['regulars', 'regulars', 'cuirassiers'])).toBe(2);
    });

    it('FR-991 the horses in stock cap it: 3 Regulars (30) would keep 2, with 1 horse 1; on Hard one for each horse, as FR-458 had it', () => {
      expect(kept(REGULARS_5.slice(2), 1)).toBe(1);
      const hard = (horses: number): number => workersKeptForCampaign(setIndustry(setWarehouse(addRegiments({ ...colonised(20), difficulty: 'hard' as Difficulty }, N2, ARVELIA_P, REGULARS_5.slice(2)), N2, { armaments: 1, horses }), N2, { workers: { untrained: 0, trained: 6, expert: 0 } }), N2, 'trained');
      expect(hard(5)).toBe(5);
    });
  });

describe('FR-488 war on the other Great Power (card Q114 (b); from turn 20 it replaces Q35\'s "never with a Great Power")', () => {
  it('FR-488 turn 19: no target; turn 20 with Arvelia colonised: Testland; turn 20 with Arvelia free: Arvelia first', () => {
    expect(SCRIPTED_WAR.greatPowerFromTurn).toBe(20);
    expect(campaignTarget(colonised(19), N2)).toBeUndefined();
    expect(campaignTarget(colonised(20), N2)).toBe(N1);
    expect(campaignTarget({ ...continent('world'), turn: 20 }, N2)).toBe(ARVELIA);
  });

  // Re-recorded by FR-538 (M13 review ST-01): 5 Regulars (50) declared -> they recruit one more. 50 is not "more than
  // twice" 25, so the Defense Minister's warning (FR-495) never showed before the war; the war now needs what the warning shows.
  // Re-recorded by tuning 2 (FR-990): Normal declares on a Great Power from turn 30, so turn 20 -> 30; on turn 29 the
  // ready army waits at the front (was: declared on turn 20).
  it('FR-488 FR-538 FR-990 a field strength in Arvelia of more than 2 x the defence of Testland North-East (25) declares war from turn 30 on Normal: 6 Regulars (60) declare; 5 (50) and 4 (40) recruit one more as in a campaign', () => {
    expect(defenceOf(colonised(30), NE1)).toBe(25);
    expect(warOrders(scriptedPlayer(addRegiments(colonised(30), N2, ARVELIA_P, [...REGULARS_5, 'regulars']), N2))).toEqual([warOn(N1)]);
    expect(warOrders(scriptedPlayer(addRegiments(colonised(29), N2, ARVELIA_P, [...REGULARS_5, 'regulars']), N2))).toEqual([]);
    expect(warOrders(scriptedPlayer(addRegiments(colonised(30), N2, ARVELIA_P, REGULARS_5), N2))).toEqual([recruitOne]);
    expect(warOrders(scriptedPlayer(addRegiments(colonised(30), N2, ARVELIA_P, REGULARS_5.slice(1)), N2))).toEqual([recruitOne]);
  });

  it('FR-488 not with an alliance, nor within 10 turns of a peace with it: peace on turn 11 -> no target on turn 20, Testland on turn 21', () => {
    expect(campaignTarget(setPair(colonised(20), N1, N2, { alliance: true }), N2)).toBeUndefined();
    expect(campaignTarget(setPair(colonised(20), N1, N2, { peaceTurn: 11 }), N2)).toBeUndefined();
    expect(campaignTarget(setPair(colonised(21), N1, N2, { peaceTurn: 11 }), N2)).toBe(N1);
  });

  // Re-recorded by FR-538 (M13 review ST-01): [40, 50] declared [false, true] -> [40, 50, 60] declare [false, false, true]
  // (the war needs more than twice the defence, what the warning of FR-495 shows). Tuning 2 (FR-990): turn 20 -> 30.
  it('FR-488 FR-489 FR-538 never for the capital: Testland\'s capital province is left out of the measure, even with no defender in it (40 and 50 do not declare, 60 does)', () => {
    // Valdoria holds Testland North-East (hand-built, at peace), which borders Testland North-West and South-East (25 each) and the capital
    const s = clearArmy(clearArmy(transferProvince(colonised(30), NE1, N2), N1, NE1), N1, SW1);
    // FR-1131: no regiment, only its level-1 fort's free gun (16 / 0.7), still the weakest beside the 25s
    expect(defenceOf(s, SW1)).toBeCloseTo(16 / 0.7, 9);
    const declares = (regiments: RegimentType[]) => warOrders(scriptedPlayer(addRegiments(s, N2, NE1, regiments), N2)).some(o => o.kind === 'proposeOverture');
    expect([declares(REGULARS_5.slice(1)), declares(REGULARS_5), declares([...REGULARS_5, 'regulars'])]).toEqual([false, false, true]);
  });
});

describe('FR-538 (M13 review ST-01) before a war on a Great Power the army gathers in sight, so the warning (FR-495) comes first', () => {
  const REGULARS_6: RegimentType[] = [...REGULARS_5, 'regulars'];
  const SIX = ['regiment-901', 'regiment-902', 'regiment-903', 'regiment-904', 'regiment-905', 'regiment-906'];
  const moves = (s: GameState): Order[] => warOrders(scriptedPlayer(s, N2)).filter(o => o.kind === 'moveArmy');

  it('FR-538 at peace with Testland its target, 6 Regulars (60) in Valdoria North-West do not declare: Testland sees no warning yet, so they march to Arvelia, the province that borders Testland North-East', () => {
    const s = addRegiments(colonised(20), N2, NW2, REGULARS_6);
    expect(campaignTarget(s, N2)).toBe(N1);
    expect(borderThreat(s, N1)).toBeUndefined();
    expect(warOrders(scriptedPlayer(s, N2))).toEqual([march(NW2, SIX, ARVELIA_P)]);
  });

  // Tuning 2 (FR-990): on Normal the war waits for turn 30 (was: declared on turn 20); until then the army stays in sight
  it('FR-538 FR-990 the same 6 Regulars in Arvelia: Testland sees "60 against our 25" at Testland North-East, so the war declared from turn 30 comes after the warning; the army stays', () => {
    const s = addRegiments(colonised(20), N2, ARVELIA_P, REGULARS_6);
    expect(borderThreat(s, N1)).toMatchObject({ nationId: N2, provinceId: NE1, strength: 60, defence: 25 });
    expect(warOrders(scriptedPlayer(s, N2))).toEqual([]);
    expect(warOrders(scriptedPlayer({ ...s, turn: 30 }, N2))).toEqual([warOn(N1)]);
  });

  it('FR-538 6 Regulars (60) beyond the keep in the capital province: ready, they march toward the front (Valdoria South-West to North-West) and do not declare yet', () => {
    const s = addRegiments(colonised(20), N2, SW2, REGULARS_6);
    expect(warOrders(scriptedPlayer(s, N2))).toEqual([march(SW2, SIX, NW2)]);
  });

  // A field army that marched while short stood at the border for many turns. With both nations scripted (FR-247's games)
  // each one's army at its front raised the defence the other had to beat, so neither declared, both kept recruiting and
  // making armaments, and on seed 2 Testland went to $24 and lost 7 regiments for want of pay (.gate/m13/fix/both-538only.txt).
  it('FR-538 while the campaign is short (1 Regulars beyond the keep: 10 against the more than 50 it needs) nothing marches before the war; with a minor the target nothing marches either, as FR-274 had it', () => {
    const greatPower = addRegiments(colonised(20), N2, SW2, ['regulars']);
    expect(warOrders(scriptedPlayer(greatPower, N2))).toEqual([recruitOne]);
    const minor = addRegiments({ ...continent('world'), turn: 20 }, N2, SW2, ['regulars']);
    expect(campaignTarget(minor, N2)).toBe(ARVELIA);
    expect(moves(minor)).toEqual([]);
  });
});

describe('FR-489 one province, then peace (card Q115 (a))', () => {
  /** Turn 23: Valdoria declared war on Testland (since turn 21) and took Testland North-East on turn 22; 5 Regulars hold it. */
  const tookOne = (aggressor = N2): GameState => {
    const s = addRegiments(clearArmy(transferProvince(colonised(23), NE1, N2), N1, NE1), N2, NE1, REGULARS_5);
    return atWarWith(s, aggressor, [{ provinceId: NE1, fromId: N1, toId: N2, turn: 22 }]);
  };
  const atWarWith = (s: GameState, aggressor: string, captures: ProvinceCapture[]): GameState =>
    setPair(s, N1, N2, { war: { aggressors: [aggressor], since: 21, captures }, consulates: [], embassies: [] });
  const attacks = (s: GameState): Order[] =>
    warOrders(scriptedPlayer(s, N2)).filter(o => o.kind === 'moveArmy' && s.provinces.find(p => p.id === o.toProvinceId)!.ownerId !== N2);
  const ids = (s: GameState, provinceId: string) => armyIn(s, N2, provinceId)!.regiments.map(r => r.id);

  // Before the war, Testland holds Arvelia and Valdoria holds Testland North-West.
  // Each side of the channel has a separate Valdorian force facing an undefended province.
  const twoFronts = (): GameState => {
    let s = clearArmy(continent('world'), ARVELIA, ARVELIA_P);
    s = fallCapital(takeProvince(s, ARVELIA_P, N1, 17, noop), ARVELIA, N1, 17, noop);
    s = clearArmy(clearArmy(transferProvince(s, NW1, N2), N1, NW1), N1, NE1);
    s = addRegiments(addRegiments(s, N2, NW1, ['regulars']), N2, NW2, ['regulars']);
    return atWarWith({ ...s, turn: 23 }, N2, []);
  };

  it('FR-489 separate field armies facing two undefended provinces take only one through End Turn', () => {
    const s = twoFronts();
    const first = resolveTurn(s, { [N2]: scriptedPlayer(s, N2) });
    const captures = first.events.filter(e => e.type === 'province-taken');
    expect(captures).toEqual([{ type: 'province-taken', nationId: N2, fromId: N1, provinceId: ARVELIA_P }]);
    expect(attacks(first.state)).toEqual([]);
  });

  it('FR-489 losing its conquered province does not open a different war aim on a later turn', () => {
    const s = clearArmy(twoFronts(), N2, NW1);
    expect(attacks(s)).toHaveLength(1);
    const lostAim = atWarWith({ ...s, turn: 25 }, N2, [
      { provinceId: NE1, fromId: N1, toId: N2, turn: 22 },
      { provinceId: NE1, fromId: N2, toId: N1, turn: 24 },
    ]);
    expect(attacks(lostAim)).toEqual([]);
    const reinforced = addRegiments(lostAim, N2, NW1, ['regulars']);
    expect(attacks(reinforced)).toEqual([march(NW1, ids(reinforced, NW1), NE1)]);
  });

  it('FR-489 reclaiming home territory leaves the one foreign province available', () => {
    const s = atWarWith(twoFronts(), N2, [
      { provinceId: NE2, fromId: N2, toId: N1, turn: 21 },
      { provinceId: NE2, fromId: N1, toId: N2, turn: 22 },
    ]);
    const result = resolveTurn(s, { [N2]: scriptedPlayer(s, N2) });
    expect(result.events.filter(e => e.type === 'province-taken')).toEqual([
      { type: 'province-taken', nationId: N2, fromId: N1, provinceId: ARVELIA_P },
    ]);
  });

  it('FR-489 holding a province it took from the Great Power it declared war on, it attacks no further province of it (FR-228 alone attacks Testland North-West at 2.0)', () => {
    expect(attacks(tookOne())).toEqual([]);
    expect(attacks(tookOne(N1))).toEqual([march(NE1, ids(tookOne(N1), NE1), NW1)]);
  });

  it('FR-489 it still retakes its own provinces lost in this war (FR-228 (c))', () => {
    let s = clearArmy(transferProvince(tookOne(), NW2, N1), N2, NW2);
    s = addRegiments(addRegiments(s, N1, NW2, ['regulars'], 30), N2, NE2, ['regulars', 'regulars']);
    s = atWarWith(s, N2, [{ provinceId: NE1, fromId: N1, toId: N2, turn: 22 }, { provinceId: NW2, fromId: N2, toId: N1, turn: 22 }]);
    // the two Regulars added in Valdoria North-East attack; its 4 start Minutemen there are militia, never in the field army
    expect(attacks(s)).toEqual([march(NE2, ['regiment-907', 'regiment-908'], NW2)]);
  });

  it('FR-489 in a war it declared on a Great Power it never attacks that country\'s capital province, however weak', () => {
    // Valdoria holds Testland North-East (hand-built, nothing taken in this war yet); North-West and South-East are strong, the capital empty
    let s = clearArmy(clearArmy(transferProvince(colonised(23), NE1, N2), N1, NE1), N1, SW1);
    s = addRegiments(addRegiments(addRegiments(s, N2, NE1, REGULARS_5), N1, NW1, ['regulars', 'regulars', 'regulars', 'regulars']), N1, SE1, ['regulars', 'regulars', 'regulars', 'regulars']);
    expect(attacks(atWarWith(s, N2, []))).toEqual([]);
    expect(attacks(atWarWith(s, N1, []))).toEqual([march(NE1, ids(s, NE1), SW1)]);
  });
});

describe('FR-274 scripted war on minors', () => {
  /** The continent on `turn` with an armament in Valdoria's warehouse, so a recruit is possible. */
  const onTurn = (turn: number, s: GameState = continent('world')): GameState => setWarehouse({ ...s, turn }, N2, { armaments: 1 });

  it('FR-274 before turn 10 nothing: no recruit, no war', () => {
    expect(SCRIPTED_WAR.fromTurn).toBe(10);
    expect(warOrders(scriptedPlayer(onTurn(9), N2))).toEqual([]);
    expect(campaignTarget(onTurn(9), N2)).toBeUndefined();
  });

  it('FR-274 from turn 10, at war with no one, it picks the bordering minor with the lowest defence and recruits 1 regiment a turn (Cuirassiers, tuned)', () => {
    expect(SCRIPTED_WAR.campaignRegiments[0]).toBe('cuirassiers');
    expect(campaignTarget(onTurn(10), N2)).toBe(ARVELIA);
    expect(warOrders(scriptedPlayer(onTurn(10), N2))).toEqual([recruitOne]);
  });

  // Re-recorded in M13 by FR-482 (card Q119 (a)): was "$2,999 -> nothing" and "no horse -> no recruit"; the campaign now
  // raises the next of its list it can pay for: below Cuirassiers' $500 above the floor the $100 Hussars, with no horse
  // the Grenadiers (a trained worker, no horse). Re-recorded by tuning 2 (FR-993): Normal's floor $2,500 -> $2,000
  // (Hard's, FR-946), so $3,000 / $2,999 / $2,600 / $2,599 -> $2,500 / $2,499 / $2,100 / $2,099. Re-recorded by T2
  // (FR-1275): Normal's floor $2,000 -> $1,500, so $2,500 / $2,499 / $2,100 / $2,099 -> $2,000 / $1,999 / $1,600 / $1,599.
  it('FR-274 FR-482 FR-993 FR-1275 recruiting keeps the level\'s floor: not below $1,500 after the order on Normal ($2,000 Cuirassiers, $1,999 and $1,600 Hussars, $1,599 nothing)', () => {
    const ordered = (cash: number) => warOrders(scriptedPlayer(setTreasury(onTurn(10), N2, cash), N2));
    expect(ordered(2000)).toEqual([recruitOne]);
    expect([ordered(1999), ordered(1600)]).toEqual([[{ ...recruitOne, regiment: 'hussars' }], [{ ...recruitOne, regiment: 'hussars' }]]);
    expect(ordered(1599)).toEqual([]);
    // a horse is part of the cost (FR-200): none in the warehouse, so the Grenadiers
    expect(warOrders(scriptedPlayer(setWarehouse(onTurn(10), N2, { horses: 0 }), N2))).toEqual([{ ...recruitOne, regiment: 'grenadiers' }]);
  });

  // Re-recorded by tuning 2 (FR-989): Normal declares on a minor at 1.5 times its defence (was twice): 4 Regulars (40)
  // against 37.5 -> 3 Regulars (30) against 28.125; 3 Regulars short -> 2 (20); 3 Cuirassiers (45) -> 2 (30).
  it('FR-274 FR-989 with its field army at 1.5 times the minor\'s defence (Normal) it declares war and marches the field army to the bordering province', () => {
    // 3 Regulars beyond the keep: 30 against 1.5 x Arvelia's 18.75
    const ready = addRegiments(onTurn(10), N2, SW2, ['regulars', 'regulars', 'regulars']);
    expect(warOrders(scriptedPlayer(ready, N2))).toEqual([warOn(ARVELIA), march(SW2, ['regiment-901', 'regiment-902', 'regiment-903'], NW2)]);
    // 2 Regulars (20) are not enough: one more recruit, no war
    const short = addRegiments(onTurn(10), N2, SW2, ['regulars', 'regulars']);
    expect(warOrders(scriptedPlayer(short, N2))).toEqual([recruitOne]);
    // 2 Cuirassiers (30) are: war
    const cavalry = addRegiments(onTurn(10), N2, SW2, ['cuirassiers', 'cuirassiers']);
    expect(warOrders(scriptedPlayer(cavalry, N2))[0]).toEqual(warOn(ARVELIA));
    // Hard keeps twice (4 Regulars, 40 against 37.5)
    expect(warOrders(scriptedPlayer({ ...ready, difficulty: 'hard' }, N2))).toEqual([recruitOne]);
  });

  it('FR-274 FR-497 (M13 T-15) a war on a minor waits for SCRIPTED_WAR.minorWarUpkeepTurns (4) turns of the army\'s upkeep in the treasury', () => {
    // Measured in the both-scripted games (FR-247, seed 3): Valdoria declared on Arvelia, its only trade partner, with $336
    // and lost 6 regiments for want of pay on the next two turns
    const ready = addRegiments(onTurn(10), N2, SW2, ['regulars', 'regulars', 'regulars', 'regulars']);
    const need = SCRIPTED_WAR.minorWarUpkeepTurns * upkeepOf(ready, N2);
    expect(need).toBeGreaterThan(0);
    const declares = (cash: number) => warOrders(scriptedPlayer(setTreasury(ready, N2, cash), N2)).some(o => o.kind === 'proposeOverture' && o.overture === 'war');
    expect(declares(need)).toBe(true);
    expect(declares(need - 1)).toBe(false);
  });

  it('FR-274 at war with the minor it attacks on a turn the estimate is 1.5 or more (FR-228)', () => {
    let s = atWar(onTurn(12), N2, ARVELIA);
    s = addRegiments(s, N2, NW2, ['regulars', 'regulars', 'regulars', 'regulars']);
    expect(warOrders(scriptedPlayer(s, N2)).filter(o => o.kind === 'moveArmy')).toEqual([
      march(NW2, ['regiment-901', 'regiment-902', 'regiment-903', 'regiment-904'], ARVELIA_P),
    ]);
  });

  it('FR-274 one war at a time, never on a Great Power before turn 20 (FR-488), never on a colony', () => {
    const ready = addRegiments(onTurn(10), N2, SW2, ['regulars', 'regulars', 'regulars', 'regulars']);
    const atWarWithTestland = atWar(ready, N1, N2);
    expect(warOrders(scriptedPlayer(atWarWithTestland, N2)).filter(o => o.kind === 'proposeOverture')).toEqual([]);
    expect(campaignTarget(atWarWithTestland, N2)).toBeUndefined();
    const colony = { ...ready, minorNations: ready.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
    expect(campaignTarget(colony, N2)).toBeUndefined();
    expect(warOrders(scriptedPlayer(colony, N2))).toEqual([]);
  });

  it('FR-274 FR-234 two-islands: no target, no army order', () => {
    const v1 = { ...newGame({ seed: 1, world: 'two-islands' }), turn: 12 };
    expect(campaignTarget(v1, N2)).toBeUndefined();
    expect(warOrders(scriptedPlayer(v1, N2))).toEqual([]);
  });

  describe('FR-458 the campaign keeps its recruits\' grade', () => {
    /** The continent on `turn` (from turn 10 Arvelia is the target, no field army yet): 3 trained workers, 3 experts, paper to train them all. */
    const campaign = (horses: number, turn = 10, difficulty: Difficulty = 'normal'): GameState =>
      setIndustry(setWarehouse({ ...continent('world'), turn, difficulty }, N2, { paper: 20, horses, armaments: 1 }), N2, { workers: { untrained: 0, trained: 3, expert: 3 } });
    const training = (s: GameState) => scriptedPlayer(s, N2).filter(o => o.kind === 'trainWorkers');
    const trainTrained = (delta: number): Order => ({ kind: 'trainWorkers', nationId: N2, from: 'trained', delta });

    it('FR-458 while the campaign is short, training leaves a trained worker for each Cuirassiers the horses in stock can raise', () => {
      expect(workersKeptForCampaign(campaign(2), N2, 'trained')).toBe(2);
      expect(workersKeptForCampaign(campaign(2), N2, 'untrained')).toBe(0);
      // 2 horses: this turn's recruit takes a trained worker and a horse, the other horse keeps 1 more: 1 of the 3 trains
      expect(warOrders(scriptedPlayer(campaign(2), N2))).toEqual([recruitOne]);
      expect(training(campaign(2))).toEqual([trainTrained(1)]);
      // 5 horses keep all 3
      expect(training(campaign(5))).toEqual([]);
    });

    // Tuning 2 (FR-991): Normal keeps only the regiments still missing: 1.5 x Arvelia's 18.75 is 2 Cuirassiers (15 each),
    // so 5 horses keep 2 trained workers there (Hard keeps one for each horse, 5)
    // T5 (FR-1294): with `keepNeededOnly` off (every level now) Normal keeps one for each horse too, 5; switched on, 2
    describe('FR-991 keepNeededOnly', () => {
      it('FR-458 FR-1294 off (every level since T5): Normal keeps one trained worker for each horse, as Hard does: 5', () => {
        expect(workersKeptForCampaign(campaign(5), N2, 'trained')).toBe(5);
        expect(workersKeptForCampaign(campaign(5, 10, 'hard'), N2, 'trained')).toBe(5);
      });
      describe('switched on', () => {
        withKeepNeededOnly();
        it('FR-458 FR-991 only the workers of the Cuirassiers still missing are kept: 2 for 28.125, with 5 horses (Hard 5)', () => {
          expect(workersKeptForCampaign(campaign(5), N2, 'trained')).toBe(2);
          expect(workersKeptForCampaign(campaign(5, 10, 'hard'), N2, 'trained')).toBe(5);
          expect(workersKeptForCampaign(campaign(1), N2, 'trained')).toBe(1);
        });
      });
    });

    // Re-recorded in M13 by FR-482 (card Q119 (a)): was "with no horse every trained worker may train" -> trainTrained(3);
    // with no horse the campaign now raises Grenadiers, which takes 1 of the 3 trained workers, so the other 2 train.
    // Re-recorded by tuning 2 (FR-986): before the campaign (turn 9) Normal keeps 1 for its war on Testland ahead, so
    // all 3 train -> 2 (Hard: all 3, as before).
    it('FR-458 FR-482 FR-986 with no horse none is kept for Cuirassiers: the Grenadiers recruit takes 1 trained worker and the other 2 train; before the campaign (turn 9) Normal keeps 1 for the war on a Great Power ahead, Hard none', () => {
      expect(workersKeptForCampaign(campaign(0), N2, 'trained')).toBe(0);
      expect(warOrders(scriptedPlayer(campaign(0), N2))).toEqual([{ ...recruitOne, regiment: 'grenadiers' }]);
      expect(training(campaign(0))).toEqual([trainTrained(2)]);
      expect(workersKeptForCampaign(campaign(2, 9), N2, 'trained')).toBe(1);
      expect(training(campaign(2, 9))).toEqual([trainTrained(2)]);
      expect(workersKeptForCampaign(campaign(2, 9, 'hard'), N2, 'trained')).toBe(0);
      expect(training(campaign(2, 9, 'hard'))).toEqual([trainTrained(3)]);
    });

    // FR-986's exclusions: the same turn-9 Normal state that keeps 1 (above) keeps none once the Great Power is not "ahead"
    it('FR-458 FR-986 Normal keeps no recruit when Testland is not a war ahead: a peace made with it, an alliance, a pact, a war already on it, or a world with no provinces', () => {
      const ahead = campaign(2, 9);
      expect(workersKeptForCampaign(ahead, N2, 'trained')).toBe(1);
      expect(workersKeptForCampaign(setPair(ahead, N1, N2, { peaceTurn: 5 }), N2, 'trained')).toBe(0);
      expect(workersKeptForCampaign(setPair(ahead, N1, N2, { alliance: true }), N2, 'trained')).toBe(0);
      expect(workersKeptForCampaign(setPair(ahead, N1, N2, { pact: true }), N2, 'trained')).toBe(0);
      expect(workersKeptForCampaign(atWar(ahead, N1, N2), N2, 'trained')).toBe(0);
      const islands = setIndustry(setWarehouse({ ...newGame({ seed: 1, world: 'two-islands' }), turn: 9, difficulty: 'normal' }, N2, { horses: 2 }), N2, { workers: { untrained: 0, trained: 3, expert: 3 } });
      expect(islands.provinces).toHaveLength(0);
      expect(workersKeptForCampaign(islands, N2, 'trained')).toBe(0);
    });

    // Re-recorded by tuning 2 (FR-988): on Normal training also keeps the next recruit's cash while the campaign wants
    // one ($2,000 floor + $500 Cuirassiers), so the $1,500 case moves to Hard, where it is as before.
    // T2 (FR-1275): Normal's floor $2,000 -> $1,500, so it keeps $2,000 and trains from $4,000 (was $4,500, none at $4,000)
    it('FR-460 FR-988 FR-1275 a nation with an army trains below its reserve as before (Hard: with $1,500 and a reserve of $2,500 one worker trains); Normal keeps the recruit\'s $2,000 too', () => {
      const hard = setTreasury(campaign(0, 10, 'hard'), N2, 1500);
      expect(cashReserve(hard, N2)).toBe(2500);
      expect(training(hard)).toEqual([trainTrained(1)]);
      expect(training(setTreasury(campaign(0), N2, 1500))).toEqual([]);
      expect(training(setTreasury(campaign(0), N2, 3999))).toEqual([]);
      expect(training(setTreasury(campaign(0), N2, 4000))).toEqual([trainTrained(1)]);
    });
  });

  // Tuning 2 (FR-992): on the app's land (edition 5, the level's start), as the app plays it; was the original land
  // T5 (FR-1292): and the original Council (FR-1159), so 41 turns and one meeting, on turn 41
  describe('FR-274 acceptance: the continent, seeds 1 to 4, 41 turns, Testland idle', () => {
    const SEEDS = [1, 2, 3, 4];
    interface Run {
      seed: number;
      declared?: number;
      colonised?: number;
      refused: number;
      lowestTreasury: number;
      warsOnGreatPowers: number;
      /** Valdoria's regiments disbanded for want of pay (FR-202; M9 review R1: 4 and 6 on seeds 1 and 3 at turn 33 before FR-275). */
      noPay: number;
      /** The Council meetings (FR-302, M10 review E1) and how the game ended. */
      councils: CouncilMetEvent[];
      endReason?: string;
    }
    const runs: Run[] = [];
    beforeAll(() => {
      for (const seed of SEEDS) {
        let s = newGame({ seed, world: 'continent', landEdition: CURRENT_LAND_EDITION, levelStart: true, militiaRegrowth: true, originalCouncil: true }); // T1 (FR-1271), T5 (FR-1292)
        const run: Run = { seed, refused: 0, lowestTreasury: Infinity, warsOnGreatPowers: 0, noPay: 0, councils: [] };
        for (let turn = 1; turn <= turnLimitOf(s); turn++) {
          const { state, events } = resolveTurn(s, { [N2]: scriptedPlayer(s, N2) }, s.seed);
          for (const e of events) {
            if (e.type === 'council-met') run.councils.push(e);
            if (e.type === 'order-rejected') run.refused++;
            if (e.type === 'regiments-disbanded' && e.reason === 'no-pay' && e.nationId === N2) run.noPay += e.count;
            if (e.type === 'war-declared' && e.nationId === N2) {
              if (state.nations.some(n => n.id === e.targetId)) run.warsOnGreatPowers++;
              else run.declared ??= turn;
            }
            if (e.type === 'minor-colonised' && e.nationId === N2) run.colonised ??= turn;
          }
          s = state;
          run.lowestTreasury = Math.min(run.lowestTreasury, nationOf(s, N2).treasury);
        }
        run.endReason = s.gameOver?.reason;
        runs.push(run);
      }
      console.log(
        'FR-274 per seed (declared, colonised, lowest treasury, no-pay disbands):',
        JSON.stringify(runs.map(r => [r.seed, r.declared, r.colonised, r.lowestTreasury, r.noPay]))
      );
      console.log(
        'FR-302 Council per seed on the partners market (meeting turn, Valdoria and Testland: controlled+colonies+other minors):',
        JSON.stringify(runs.map(r => [r.seed, r.councils.map(c => `t${c.turn} ${c.nominees.map(n => `${n.nationId}:${n.controlled}+${n.colonies}+${n.otherMinorNations}`).join('/')}`)]))
      );
    }, 300_000);

    // Re-recorded in M13 by FR-488 (card Q114 (b), which replaced Q35's "never with a Great Power"): wars on a Great
    // Power per seed 0 -> 1; Valdoria declares war on Testland on turn 22 or 23 and takes Testland North-East (FR-489).
    it('FR-274 FR-488 no order is refused, the treasury never goes below 0, and from turn 20 one war on Testland per seed', () => {
      expect(runs.map(r => ({ seed: r.seed, refused: r.refused, broke: r.lowestTreasury < 0, warsOnGreatPowers: r.warsOnGreatPowers }))).toEqual(
        SEEDS.map(seed => ({ seed, refused: 0, broke: false, warsOnGreatPowers: 1 }))
      );
    });

    it('FR-274 FR-275 Valdoria loses no regiment for want of pay: the army that took Arvelia is paid to the last turn, 41 (review R1)', () => {
      expect(runs.map(r => [r.seed, r.noPay])).toEqual(SEEDS.map(seed => [seed, 0]));
    });

    it('FR-274 Valdoria declares war on a minor by turn 25 and takes its capital by turn 40 in at least 3 of the 4 seeds', () => {
      const met = runs.filter(r => r.declared !== undefined && r.declared <= 25 && r.colonised !== undefined && r.colonised <= 40);
      expect(met.length, JSON.stringify(runs.map(r => [r.seed, r.declared, r.colonised]))).toBeGreaterThanOrEqual(3);
    });

    // Re-recorded by T5 (FR-1292): the original Council meets once, on turn 41 (was turns 10, 20, 30 and 40, Valdoria
    // elected at the fourth)
    it('FR-302 FR-305 FR-510 FR-1292 the partners-market Council of turn 41 elects Valdoria; conquered Arvelia votes as its colony', () => {
      // FR-501/502: the one meeting is the last, its ballot compulsory -> four final Council wins for Valdoria.
      expect(runs.map(r => [r.seed, r.councils.map(c => [c.turn, c.winnerId ?? null]), r.endReason ?? null])).toEqual(
        SEEDS.map(seed => [seed, [[41, N2]], 'council'])
      );
      const colonies = (r: Run) => r.councils.map(c => [c.turn, councilCell(c, N2, 'colonies')]);
      // Every seed colonises Arvelia on turn 18 (FR-274's acceptance), so Valdoria votes for it from the turn-20 meeting.
      // M12 strategy C re-record (FR-456, FR-457 depots gather more; FR-458 keeps the Cuirassiers' trained workers): seeds
      // 1 to 3 colonised it on turn 22 and voted from turn 30, seed 4 declared no war.
      // M13 re-record by FR-485 and FR-486 (lane B's migrants, card Q116 (b)): turn 17 -> 19 on every seed. The goods
      // and cash its migrants take delay the campaign 2 turns; with only the migrant planner cut out of economy.ts it is
      // turn 16, with economy.ts as before M13 turn 17 (lane A probes, .gate/m13/laneA/accept-*.txt).
      // M13 close round re-record by FR-539 (FR-499): turn 19 -> 18 on every seed (declared 18 -> 17; lowest treasury
      // 231/154/189/214 -> 778/495/746/832; no-pay disbands still 0). From turn 7 Valdoria's standing steel bid toward
      // Testland takes a hold its timber purchase from the minors used and is refunded unanswered (Testland is idle), so
      // Valdoria keeps that cash and its campaign is one turn sooner. The meeting cells do not move: turn 18 is still
      // before the turn-20 meeting.
      expect(runs.map(r => [r.seed, r.colonised ?? null, colonies(r)])).toEqual(
        // FR-518: fleet spending and its upkeep reserve shift the capture from turn 18 to 25–26.
        // Arvelia first votes as a colony at the third Council (formerly the second).
        // Tuning 2 (FR-992): the block plays the app's land (edition 5, with the level's start) and Normal's tuned row
        // (FR-989: the war on Arvelia at 1.5 times its defence): captures [26, 26, 26, 25] -> [22, 26, 22, 24] (declared
        // 21/21/20/22, lowest treasury 51/981/484/853, no-pay 0); the meeting cells do not move.
        // T1 (FR-1271): the app's game regrows militia (FR-1191): seed 2 takes Arvelia a turn later, 26 -> 27 (declared 21,
        // lowest treasury 981, no-pay 0 unchanged); the meeting cells do not move.
        // T2 (FR-1125, FR-1274, FR-1275): deals at this turn's clearing price and Normal's $1,500 floor: captures
        // [22, 27, 22, 24] -> [23, 27, 22, 21] (declared 22/21/21/20, lowest treasury 451/752/837/826, no-pay 0); the
        // meeting cells do not move.
        // T5 (FR-1292, FR-1293, FR-1294): the original Council, 41 turns: the captures do not move; the one meeting, turn 41,
        // counts Arvelia as Valdoria's colony on every seed.
        [23, 27, 22, 21].map((turn, index) => [SEEDS[index], turn, [[41, [ARVELIA_P]]]])
      );
    });
  });
});

