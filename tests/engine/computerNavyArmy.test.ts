// D4 (roadmap "Computer army and navy", FR-1014 to FR-1022; BACKLOG T-004, T-007, T-010, T-016, T-018): the computer
// builds a war fleet beyond coastal defence while at war or while a hostile squadron stands off its coast, brings a worn
// blockader home to be repaired, recruits the best type of each category its technologies allow, keeps its capital keep
// on guard and sends its General where its campaign fights. Each is a knob of the level's row (computerSettings.ts);
// the computer before tuning (`BEFORE_TUNING`, a person's nation planned by the script, FR-943) has them all off.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { BEFORE_TUNING, COMPUTER_SETTINGS, computerSettings, type ComputerSettings } from '@/engine/ai/computerSettings';
import { stockAfterCommitments } from '@/engine/ai/economy';
import { blockadeOrder } from '@/engine/ai/navalDefence';
import { armamentsWanted, armsWanted } from '@/engine/ai/scriptedArmy';
import { bestRegiments, campaignRegimentsOf, capitalKeep, hasRecruitFor, planGeneral, threatRegimentsOf } from '@/engine/ai/scriptedWar';
import { WAR_FLEET_MIN_TURNS, warshipsHeld, warshipsWanted } from '@/engine/ai/warFleet';
import { capitalProvinceOf, upkeepOf } from '@/engine/army/armies';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import { applyTurnOrders, resolveTurn } from '@/engine/turn/resolveTurn';
import { turnLimitOf } from '@/engine/turn/gameOver';
import { transferProvince } from '@/engine/world/provinces';
import { applyOrder } from '@/engine/orders/apply';
import { replaySession } from '@/store/sessionReplay';
import { readSave, saveOf, serializeSave } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { SCRIPTED_WAR } from '@/definisions/combatRules';
import { WARSHIPS } from '@/definisions/ships';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { MaterialType } from '@/types/Resource';
import type { Order } from '@/engine/orders/Order';
import type { Difficulty, GameState } from '@/types/GameState';
import type { Fleet } from '@/types/Navy';
import { N1, N2, setIndustry, setPair, setTechnologies, setTreasury, setWarehouse } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent, NE2, NW2, patchRegiment, relocate, SE1, SE2, SW2 } from './armyFixtures';
import { fleetOf, frigate } from './blockadeFixture';

const at = (s: GameState, difficulty: Difficulty): GameState => ({ ...s, difficulty });
/**
 * Runs `fn` with Normal's row changed by `change` (as FR-996: the table is swapped in place and restored in `finally`;
 * Vitest isolates test files, so no other file sees the swap).
 */
function withNormal<T>(change: (row: ComputerSettings) => ComputerSettings, fn: () => T): T {
  const table = COMPUTER_SETTINGS as Record<Difficulty, ComputerSettings>;
  const d4 = table.normal;
  table.normal = change(d4);
  try {
    return fn();
  } finally {
    table.normal = d4;
  }
}
/** Turn 4, Testland at war with Valdoria (the computer) since turn 1, Valdoria with materials for many Frigates. */
const atWar = (difficulty: Difficulty = 'normal'): GameState => {
  const stocked = setWarehouse(continent(), N2, { lumber: 50, fabric: 50, armaments: 50 });
  return at({ ...setPair(stocked, N1, N2, { war: { aggressors: [N1], since: 1 } }), turn: 4 }, difficulty);
};
const frigates = (orders: Order[]) => orders.filter(o => o.kind === 'setShipyard' && o.ship === 'frigate');
/** A squadron of `count` Frigates of the nation on the approach (or at its berth without one). */
const squadron = (s: GameState, nationId: string, count: number, onApproachOf?: string, id = fleetOf(nationId)): Fleet => {
  const base = frigate(nationId, homeApproach(s, onApproachOf ?? nationId)!);
  const ships = Array.from({ length: count }, (_, i) => ({ ...base.ships[0], id: `${id}-ship-${i}` }));
  if (onApproachOf) return { ...base, id, ships };
  const { approach, ...berth } = base;
  void approach;
  return { ...berth, id, location: 'berth', ships };
};

describe('FR-1014 the war fleet: Frigates beyond coastal defence while at war with a Great Power it can blockade', () => {
  it('FR-1014 FR-1021 Normal and Hard want `navy.warFrigates` (1) at war; Easy, peace and a person\'s nation (BEFORE_TUNING) none', () => {
    expect(['easy', 'normal', 'hard'].map(level => warshipsWanted(atWar(level as Difficulty), N2))).toEqual([0, 1, 1]);
    expect(warshipsWanted(setPair(atWar(), N1, N2, { war: undefined }), N2)).toBe(0);
    // Testland, a person's nation, plays BEFORE_TUNING (FR-943): no war fleet
    expect(computerSettings(atWar(), N1)).toBe(BEFORE_TUNING);
    expect(warshipsWanted(atWar(), N1)).toBe(0);
  });

  it(`FR-1014 none in the last ${WAR_FLEET_MIN_TURNS - 1} turns, when it would close no port; none while it holds its war's aim (FR-489)`, () => {
    const s = atWar();
    expect(warshipsWanted({ ...s, turn: turnLimitOf(s) - WAR_FLEET_MIN_TURNS }, N2)).toBe(1);
    expect(warshipsWanted({ ...s, turn: turnLimitOf(s) - WAR_FLEET_MIN_TURNS + 1 }, N2)).toBe(0);
    // Valdoria holds Testland South-East, taken in the war with an army there that no neighbour threatens. In a war
    // Testland declared it still wants its Frigate; in one it declared itself that is its aim, held: it offers peace
    // (FR-489), its campaign is over, and no Frigate
    // (a treasury that pays the larger army to the last turn, FR-1023)
    const holding = setTreasury(addRegiments(transferProvince(clearArmy(s, N1, SE1), SE1, N2), N2, SE1, Array(12).fill('cuirassiers')), N2, 50_000);
    const taken = (aggressor: string) => setPair(holding, N1, N2,
      { war: { aggressors: [aggressor], since: 1, captures: [{ provinceId: SE1, fromId: N1, toId: N2, turn: 3 }] } });
    expect(warshipsWanted(taken(N1), N2)).toBe(1);
    expect(armsWanted(taken(N2), N2)).toBe(false);
    expect(warshipsWanted(taken(N2), N2)).toBe(0);
  });

  it('FR-1014 none while its army wants arms (FR-213\'s threat, FR-274\'s campaign recruit) or its treasury is below the level\'s floor', () => {
    const s = atWar();
    // Valdoria declared the war and its campaign is short: it recruits (FR-274), so its land war comes first
    const campaign = setPair(s, N1, N2, { war: { aggressors: [N2], since: 1 } });
    expect(armsWanted(campaign, N2)).toBe(true);
    expect(warshipsWanted(campaign, N2)).toBe(0);
    // Testland's army in force in Arvelia, on Valdoria's border: a threat (FR-213)
    const threatened = addRegiments(s, N1, ARVELIA_P, Array(12).fill('cuirassiers'));
    expect(armsWanted(threatened, N2)).toBe(true);
    expect(warshipsWanted(threatened, N2)).toBe(0);
    // Normal's recruit floor (`garrison.treasuryFloor`, $1,500 since T2's FR-1275, was $2,000): at it a Frigate, a dollar
    // below none (on turn 30, when the army's pay for the turns left, $100 x 11, is below the floor: FR-1023)
    const late = { ...s, turn: 30 };
    const floor = computerSettings(s, N2).garrison.treasuryFloor;
    expect(floor).toBe(1500);
    expect(upkeepOf(late, N2) * (turnLimitOf(late) - late.turn + 1)).toBeLessThan(floor);
    expect(warshipsWanted(setTreasury(late, N2, floor), N2)).toBe(1);
    expect(warshipsWanted(setTreasury(late, N2, floor - 1), N2)).toBe(0);
  });

  it('FR-1023 none while its treasury does not pay its army to the last turn (its upkeep x the turns left, this one included)', () => {
    // Turn 4 of 40: Valdoria's $100 a turn for 37 turns is $3,700, above the $2,000 floor. Aggressor seed 11 on Normal
    // wanted its Frigate on turn 6 with $2,835 and lost 5 regiments for want of pay on turn 17 (docs/journal/task-D4.md)
    const s = atWar();
    const pay = upkeepOf(s, N2) * (turnLimitOf(s) - s.turn + 1);
    expect(pay).toBe(3700);
    expect(warshipsWanted(setTreasury(s, N2, pay), N2)).toBe(1);
    expect(warshipsWanted(setTreasury(s, N2, pay - 1), N2)).toBe(0);
    expect(frigates(scriptedPlayer(setTreasury(s, N2, pay - 1), N2))).toEqual([]);
    // A larger army asks for more: 4 Cuirassiers more in its capital, and the same treasury no longer pays them
    const larger = addRegiments(setTreasury(s, N2, pay), N2, capitalProvinceOf(s, N2)!.id, Array(4).fill('cuirassiers'));
    expect(upkeepOf(larger, N2)).toBeGreaterThan(upkeepOf(s, N2));
    expect(warshipsWanted(larger, N2)).toBe(0);
    expect(warshipsWanted(setTreasury(larger, N2, upkeepOf(larger, N2) * (turnLimitOf(s) - s.turn + 1)), N2)).toBe(1);
    // FR-1015's contest is not held back: a hostile squadron off its coast is answered whatever the treasury
    expect(warshipsWanted(withFleets(setTreasury(s, N2, pay - 1), [squadron(s, N1, 1, N2)]), N2)).toBe(2);
  });

  it('FR-1014 it orders the Frigates still wanted, after the warships it holds afloat and on its slips', () => {
    const s = atWar();
    expect(frigates(scriptedPlayer(s, N2))).toEqual([{ kind: 'setShipyard', nationId: N2, ship: 'frigate', count: 1 }]);
    const afloat = withFleets(s, [squadron(s, N2, 1)]);
    expect(warshipsHeld(afloat, N2)).toBe(1);
    expect(frigates(scriptedPlayer(afloat, N2))).toEqual([]);
    const onSlips = applyOrder(s, { kind: 'setShipyard', nationId: N2, ship: 'frigate', count: 1 });
    expect(warshipsHeld(onSlips, N2)).toBe(1);
    expect(frigates(scriptedPlayer(onSlips, N2))).toEqual([]);
    expect(frigates(scriptedPlayer(atWar('easy'), N2))).toEqual([]);
    const rejected: string[] = [];
    applyTurnOrders(s, { [N2]: scriptedPlayer(s, N2) }, event => { if (event.type === 'order-rejected') rejected.push(event.reason); });
    expect(rejected).toEqual([]);
  });
});

describe('FR-1015 the contest: enough Frigates to outgun a hostile squadron off its coast, and the reserve joins the blockade', () => {
  it('FR-1015 one Frigate more than the hostile firepower (3 a Frigate), up to `navy.contestFrigates` (Normal 2, Hard 3)', () => {
    const facing = (difficulty: Difficulty, count: number) => {
      const s = atWar(difficulty);
      return warshipsWanted(withFleets(s, [squadron(s, N1, count, N2)]), N2);
    };
    expect([1, 2, 3].map(count => facing('normal', count))).toEqual([2, 2, 2]);
    expect([1, 2, 3].map(count => facing('hard', count))).toEqual([2, 3, 3]);
    expect([1, 2, 3].map(count => facing('easy', count))).toEqual([0, 0, 0]);
  });

  it('FR-1015 an undamaged squadron at its berth sails to join its squadron holding the enemy\'s approach; Easy keeps it home', () => {
    const s = atWar();
    const blockading = squadron(s, N2, 1, N1);
    const reserve = squadron(s, N2, 1, undefined, 'reserve');
    const both = withFleets(s, [blockading, reserve]);
    expect(blockadeOrder(both, N2)).toEqual({ kind: 'setFleetMission', nationId: N2, fleetId: 'reserve', mission: 'sail',
      provinceId: homeApproach(s, N1)!.provinceId });
    expect(blockadeOrder(at(both, 'easy'), N2)).toBeUndefined();
    // A damaged reserve stays to be repaired
    const damaged = { ...reserve, ships: reserve.ships.map(ship => ({ ...ship, hullDamage: 5 })) };
    expect(blockadeOrder(withFleets(s, [blockading, damaged]), N2)).toBeUndefined();
  });
});

describe('FR-1016 the war fleet\'s materials: kept from expansion, after the migrant\'s goods', () => {
  it('FR-1016 its next Frigate\'s lumber, fabric and armaments are commitments; the order itself and coastal relief may spend them', () => {
    const s = atWar();
    const kept = stockAfterCommitments(s, N2);
    const spendable = stockAfterCommitments(s, N2, { keepWarship: false });
    const { lumber, fabric, armaments } = WARSHIPS.frigate;
    expect([spendable.lumber - kept.lumber, spendable.fabric - kept.fabric, spendable.armaments - kept.armaments]).toEqual([lumber, fabric, armaments]);
    expect(stockAfterCommitments(atWar('easy'), N2)).toEqual(stockAfterCommitments(atWar('easy'), N2, { keepWarship: false }));
  });

  it('FR-1016 FR-213 under a land threat with a hostile squadron offshore the recruit keeps its armaments; the Frigate takes those beyond', () => {
    // FR-1015's contest is not held back by `armsWanted`: Testland's army in force in Arvelia (a threat, FR-213) and its
    // Frigate on Valdoria's approach. With only the garrison's armaments in stock no Frigate is ordered and the recruit
    // is raised; with a Frigate's 2 more, one Frigate and the recruit (review of D4: the Frigate took the recruit's)
    const ordered = (difficulty: Difficulty, extra: number) => {
      const base = setTreasury(addRegiments(atWar(difficulty), N1, ARVELIA_P, Array(12).fill('cuirassiers')), N2, 20_000);
      const s = withFleets(base, [squadron(base, N1, 1, N2)]);
      expect(armsWanted(s, N2)).toBe(true);
      expect(warshipsWanted(s, N2)).toBe(2);
      const stocked = setWarehouse(s, N2, { armaments: armamentsWanted(s, N2) + extra });
      const orders = scriptedPlayer(stocked, N2);
      return [frigates(orders).map(o => o.kind === 'setShipyard' && o.count), orders.filter(o => o.kind === 'setRecruitment').length];
    };
    for (const level of ['normal', 'hard'] as const) {
      expect(ordered(level, 0)).toEqual([[], 1]);
      expect(ordered(level, WARSHIPS.frigate.armaments)).toEqual([[1], 1]);
      expect(ordered(level, 2 * WARSHIPS.frigate.armaments)).toEqual([[2], 1]);
    }
  });

  it('FR-1016 FR-485 under blockade on Normal it still makes turn five\'s furniture and recruits a migrant on turn six', () => {
    const stores = setWarehouse(atWar(), N2, {
      lumber: 5, steel: 0, armaments: 5, fabric: 4, paper: 0, timber: 0,
      furniture: 0, clothing: 4, cannedFood: 10, grain: 20, fruit: 20, livestock: 20,
    });
    const sick = setIndustry(stores, N2, { workers: { untrained: 4, trained: 0, expert: 0 }, sick: { untrained: 3, trained: 0, expert: 0 } });
    const marked = { ...sick, nations: sick.nations.map(n => n.id === N2 ? { ...n, merchantMarine: { ...n.merchantMarine, lastShipOrderTurn: 3 } } : n) };
    const start = withFleets(marked, [{ ...frigate(N1, homeApproach(marked, N2)!), location: homeApproach(marked, N2)!.seaId }]);
    const fifth = resolveTurn(start, { [N2]: scriptedPlayer(start, N2) }).state;
    const production = scriptedPlayer(fifth, N2);
    expect(production).toContainEqual({ kind: 'setProduction', nationId: N2, building: 'furnitureFactory', output: 'furniture', amount: 1 });
    const sixth = resolveTurn(fifth, { [N2]: production }).state;
    expect(scriptedPlayer(sixth, N2)).toContainEqual({ kind: 'recruitWorkers', nationId: N2, delta: 1 });
  });
});

describe('FR-1017 a worn blockader comes home to be repaired', () => {
  const worn = (s: GameState, nationId: string, damage: number): Fleet => {
    const enemy = nationId === N1 ? N2 : N1;
    const deployed = squadron(s, nationId, 1, enemy);
    return { ...deployed, ships: deployed.ships.map(ship => ({ ...ship, hullDamage: damage })) };
  };

  it('FR-1017 below half its hull (`navy.repairBelowHull` 0.5) it returns though the war goes on; at half or more it holds', () => {
    const s = atWar();
    const hull = WARSHIPS.frigate.hull;
    const back = { kind: 'setFleetMission', nationId: N2, fleetId: fleetOf(N2), mission: 'return' };
    expect(blockadeOrder(withFleets(s, [worn(s, N2, Math.floor(hull / 2) + 1)]), N2)).toEqual(back);
    expect(blockadeOrder(withFleets(s, [worn(s, N2, Math.floor(hull / 2))]), N2)).toBeUndefined();
    expect(blockadeOrder(withFleets(at(s, 'easy'), [worn(s, N2, Math.floor(hull / 2) + 1)]), N2)).toEqual(back);
  });

  it('FR-1017 BEFORE_TUNING (a person\'s nation planned by the script) holds the approach however worn, as before D4', () => {
    const s = atWar();
    expect(computerSettings(s, N1).navy.repairBelowHull).toBe(0);
    expect(blockadeOrder(withFleets(s, [worn(s, N1, WARSHIPS.frigate.hull - 1)]), N1)).toBeUndefined();
  });
});

describe('FR-1018 the best regiment types its technologies allow (FR-709, rules 08 section 1)', () => {
  it('FR-1018 each type of its lists becomes its category\'s best; with no later invention the era-1 lists stand', () => {
    expect(campaignRegimentsOf({ technologies: [] })).toEqual([...SCRIPTED_WAR.campaignRegiments]);
    expect(threatRegimentsOf({ technologies: [] })).toEqual([...SCRIPTED_WAR.threatRegiments]);
    expect(campaignRegimentsOf({ technologies: ['breechLoadingRifles'] }))
      .toEqual(['carbineers', 'guards', 'hussars', 'rifleInfantry', 'lightArtillery', 'artillery', 'skirmishers']);
    expect(campaignRegimentsOf({ technologies: ['breechLoadingRifles', 'bessemerConverter', 'rifledArtillery'] }))
      .toEqual(['carbineers', 'guards', 'scouts', 'rifleInfantry', 'fieldArtillery', 'siegeArtillery', 'sharpshooters']);
    expect(threatRegimentsOf({ technologies: ['machineGuns', 'internalCombustion', 'largeArtillery'] }))
      .toEqual(['infantry', 'armor', 'machineGunners', 'railroadGuns', 'mechInfantry', 'rangers', 'mechArtillery']);
    expect(bestRegiments(['regulars', 'regulars', 'hussars'], { technologies: [] })).toEqual(['regulars', 'hussars']);
  });

  /** Under a threat (four Testland Regulars in Arvelia, which borders Valdoria North-West), $20,000, 4 armaments. */
  const threatened = (...technologies: string[]): GameState => {
    const s = addRegiments(setPair(continent(), N1, N2, { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [] }), N1, ARVELIA_P,
      ['regulars', 'regulars', 'regulars', 'regulars']);
    return setTechnologies(setWarehouse(setTreasury(s, N2, 20000), N2, { armaments: 4 }), N2, ...technologies);
  };
  const recruits = (s: GameState) => scriptedPlayer(s, N2).filter(o => o.kind === 'setRecruitment');

  it('FR-1018 under a threat with breech-loading rifles it raises Rifle Infantry, not the Regulars it can no longer raise', () => {
    expect(recruits(threatened())).toEqual([{ kind: 'setRecruitment', nationId: N2, regiment: 'regulars', count: 1 }]);
    expect(recruits(threatened('breechLoadingRifles'))).toEqual([{ kind: 'setRecruitment', nationId: N2, regiment: 'rifleInfantry', count: 1 }]);
  });

  it('FR-1018 an era-3 type needs its Fuel (FR-861), and its run keeps the ARMS of the first it can raise (Infantry 4)', () => {
    const modern = setIndustry(threatened('machineGuns'), N2, { workers: { untrained: 2, trained: 2, expert: 0 } });
    const nation = (s: GameState) => s.nations.find(n => n.id === N2)!;
    expect(hasRecruitFor(nation(modern), 'infantry')).toBe(false);
    const fuelled = setWarehouse(modern, N2, { [MaterialType.Fuel]: 5 });
    expect(hasRecruitFor(nation(fuelled), 'infantry')).toBe(true);
    expect(armamentsWanted(fuelled, N2)).toBe(4);
    // Without Fuel the first it can raise is Cuirassiers (1 ARMS): the level's 2 stand
    expect(armamentsWanted(modern, N2)).toBe(COMPUTER_SETTINGS.normal.garrison.armaments);
  });
});

describe('FR-1019 the capital keep on guard (army stances, FR-717)', () => {
  const guards = (orders: Order[]) => orders.filter(o => o.kind === 'setStance');

  it('FR-1019 on a level with `garrison.guardCapital` it sets the keep to defend, once, as its last order; a person\'s nation does not', () => {
    const s = continent('world');
    const capital = capitalProvinceOf(s, N2)!.id;
    const plan = scriptedPlayer(s, N2);
    expect(guards(plan)).toEqual([{ kind: 'setStance', nationId: N2, provinceId: capital, regimentIds: [...capitalKeep(s, N2)], stance: 'defend' }]);
    expect(plan.at(-1)?.kind).toBe('setStance');
    const guarded = plan.reduce(applyOrder, s);
    expect(guards(scriptedPlayer(guarded, N2))).toEqual([]);
    expect([...capitalKeep(guarded, N2)]).toEqual([...capitalKeep(s, N2)]);
    expect(guards(scriptedPlayer(s, N1))).toEqual([]);
    for (const level of ['easy', 'hard'] as const) expect(guards(scriptedPlayer(at(s, level), N2)), level).toHaveLength(1);
    // Without the knob (as BEFORE_TUNING) the same plan, less the guard
    expect(withNormal(row => ({ ...row, garrison: { ...row.garrison, guardCapital: false } }), () => scriptedPlayer(s, N2))).toEqual(plan.slice(0, -1));
  });

  it('FR-1019 (T-016) a regiment on guard in the field stays out of its marches, so every march is valid', () => {
    // FR-228 (a) (b): Testland in Arvelia; Valdoria's field regiments march toward its province facing them
    let s = setPair(relocate(clearArmy(transferProvince(continent('world'), ARVELIA_P, N1), ARVELIA, ARVELIA_P),
      ['regiment-1', 'regiment-2', 'regiment-3'], ARVELIA_P), N1, N2, { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
    s = addRegiments(addRegiments(s, N2, SE2, ['regulars', 'regulars']), N2, SW2, ['regulars']);
    const marches = (state: GameState) => scriptedPlayer(state, N2).filter(o => o.kind === 'moveArmy');
    expect(marches(s)).toEqual([
      { kind: 'moveArmy', nationId: N2, fromProvinceId: SW2, regimentIds: ['regiment-903'], toProvinceId: NW2 },
      { kind: 'moveArmy', nationId: N2, fromProvinceId: SE2, regimentIds: ['regiment-901', 'regiment-902'], toProvinceId: NE2 },
    ]);
    const guard = patchRegiment(s, 'regiment-902', { stance: 'defend' });
    expect(marches(guard)).toEqual([
      { kind: 'moveArmy', nationId: N2, fromProvinceId: SW2, regimentIds: ['regiment-903'], toProvinceId: NW2 },
      { kind: 'moveArmy', nationId: N2, fromProvinceId: SE2, regimentIds: ['regiment-901'], toProvinceId: NE2 },
    ]);
    const rejected: string[] = [];
    applyTurnOrders(guard, { [N2]: scriptedPlayer(guard, N2) }, event => { if (event.type === 'order-rejected') rejected.push(event.reason); });
    expect(rejected).toEqual([]);
  });
});

describe('FR-1020 the General goes where the campaign fights (FR-714: one more medal to the regiments he commands)', () => {
  /** FR-228 (c): Valdoria's two Regulars in North-West attack Testland's weakened 1st Regulars in Arvelia. */
  const attacking = (difficulty: Difficulty = 'normal', nationId = N2): GameState => {
    let s = setPair(relocate(clearArmy(transferProvince(continent('world'), ARVELIA_P, N1), ARVELIA, ARVELIA_P), ['regiment-1'], ARVELIA_P),
      N1, N2, { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
    s = patchRegiment(addRegiments(s, N2, NW2, ['regulars', 'regulars'], 80), 'regiment-1', { health: 80 });
    const capital = capitalProvinceOf(s, nationId)!.id;
    return at({ ...s, nations: s.nations.map(n => n.id === nationId ? { ...n, generals: [{ id: `general-${nationId}-1`, name: '1st General', provinceId: capital }] } : n) }, difficulty);
  };

  it('FR-1020 with this turn\'s attack it moves its General to the province the attack leaves from, after the attack', () => {
    const plan = scriptedPlayer(attacking(), N2);
    const attack = plan.findIndex(o => o.kind === 'moveArmy' && o.toProvinceId === ARVELIA_P);
    const general = plan.findIndex(o => o.kind === 'moveGeneral');
    expect(attack).toBeGreaterThanOrEqual(0);
    expect(plan[general]).toEqual({ kind: 'moveGeneral', nationId: N2, generalId: 'general-nation-2-1', provinceId: NW2 });
    expect(general).toBeGreaterThan(attack);
    const rejected: string[] = [];
    applyTurnOrders(attacking(), { [N2]: plan }, event => { if (event.type === 'order-rejected') rejected.push(event.reason); });
    expect(rejected).toEqual([]);
  });

  it('FR-1020 already there, or on a level without `war.generalToFront` (as BEFORE_TUNING), no order', () => {
    const proposed: Order[] = [];
    const there = attacking();
    const moved = { ...there, nations: there.nations.map(n => n.id === N2 ? { ...n, generals: n.generals!.map(g => ({ ...g, provinceId: NW2 })) } : n) };
    planGeneral(() => scriptedPlayer(moved, N2).filter(o => o.kind === 'moveArmy').reduce(applyOrder, moved), N2, order => { proposed.push(order); return true; });
    expect(proposed).toEqual([]);
    expect(BEFORE_TUNING.war.generalToFront).toBe(false);
    const off = withNormal(row => ({ ...row, war: { ...row.war, generalToFront: false } }), () => scriptedPlayer(attacking(), N2));
    expect(off.filter(o => o.kind === 'moveGeneral')).toEqual([]);
    expect(off).toEqual(scriptedPlayer(attacking(), N2).filter(o => o.kind !== 'moveGeneral'));
  });
});

describe('FR-1022 a save made before D4 replays unchanged', () => {
  /** `turns` End Turns of an idle person on Normal, the app's land, with the computer playing `row` as Normal. */
  const played = (row: ComputerSettings, turns: number) => withNormal(() => row, () => {
    const store = createGameStore({ game: newGame({ seed: 2, world: 'continent', landEdition: CURRENT_LAND_EDITION }) });
    for (let i = 0; i < turns; i++) store.getState().advanceTurn();
    return store.getState();
  });
  /** Normal's row before D4: every D4 knob off. */
  const beforeD4 = (row: ComputerSettings): ComputerSettings => ({
    ...row,
    war: { ...row.war, generalToFront: false },
    garrison: { ...row.garrison, guardCapital: false },
    navy: { ...row.navy, warFrigates: 0, contestFrigates: 0, repairBelowHull: 0 },
  });

  it('FR-1022 a Normal game whose computer played the row before D4 replays from its order log to the same state under D4\'s row', () => {
    const old = played(beforeD4(COMPUTER_SETTINGS.normal), 12);
    const now = played(COMPUTER_SETTINGS.normal, 12);
    // D4's row plays this game differently (its keep is set to defend on turn 1), so the replay is not of the same history
    expect(now.game).not.toEqual(old.game);
    expect(old.game.armies.flatMap(a => a.regiments).some(r => r.stance === 'defend')).toBe(false);
    // The answers a turn reads while it resolves (Normal's diplomacy row) and the start are untouched by D4
    expect(COMPUTER_SETTINGS.normal.diplomacy).toBe(BEFORE_TUNING.diplomacy);
    expect(COMPUTER_SETTINGS.normal.start).toBe(BEFORE_TUNING.start);
    const slot = readSave({ getItem: () => serializeSave(saveOf(old)) });
    if (slot.kind !== 'usable') throw new Error('the save must load');
    expect(replaySession(slot.save)).toEqual(old.game);
  }, 20_000);
});
