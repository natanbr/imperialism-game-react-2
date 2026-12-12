// D5 (FR-1000, FR-1001; decision Q-08, FR-547's value rule): the scripted Great Power buys the inventions its next
// developments and its rail need, under the research rules only. The values below are written out from the continent
// start (seed 1, edition 5): nation 2's gathered tiles are grain L1 at 14-8 and 15-9, fruit L2 at 15-8, a horse ranch at
// 14-10 and cotton L1 at 15-10.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine';
import { inventionValues, planTechnology, researchSaving, wantedInvention } from '@/engine/ai/scriptedTechnology';
import { scriptedPlayer } from '@/engine/ai/scriptedPlayer';
import { cashReserve, turnsAfter } from '@/engine/ai/economy';
import { embassySaving } from '@/engine/ai/scriptedInfluence';
import { campaignSaving, upkeepReserve } from '@/engine/ai/scriptedArmy';
import { upkeepOf } from '@/engine/army/armies';
import type { Order } from '@/engine/orders/Order';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { TerrainType } from '@/types/Tile';
import { N1, N2, setTile, setTreasury } from './fixtures';
import { runGame } from './sim/harness';

const start = (researchGates = true, world: 'continent' | 'two-islands' = 'continent'): GameState =>
  newGame({ seed: 1, world, landEdition: 5, researchGates, levelStart: true });
const atTurn = (s: GameState, turn: number): GameState => ({ ...s, turn });
/** Turn 7 (Steel and Iron Plows on offer) with the orchard at 15-8 back at level 1: three gathered tiles want the plows. */
const plowsWanted = (researchGates = true) => setTile(atTurn(start(researchGates), 7), '15-8', { resource: { type: ResourceType.Fruit, level: 1, discovered: true } });
const proposals = (state: GameState, nationId = N2): Order[] => {
  const orders: Order[] = [];
  planTechnology(state, nationId, order => (orders.push(order), true));
  return orders;
};
const gained = (s: GameState) => inventionValues(s, N2).filter(v => v.developmentGain + v.railGain > 0);

describe('FR-1000 what an invention is worth: the units a turn it adds', () => {
  it('FR-1000 (a) Steel and Iron Plows adds a unit a turn for each gathered grain or fruit tile at level 1: two at the start, 15 turns to repay', () => {
    expect(gained(atTurn(start(), 7))).toEqual([
      { techId: 'steelAndIronPlows', cost: 3000, developmentGain: 2, railGain: 0, paybackTurns: 15 },
    ]);
    expect(gained(plowsWanted())).toEqual([
      { techId: 'steelAndIronPlows', cost: 3000, developmentGain: 3, railGain: 0, paybackTurns: 10 },
    ]);
    // A tile with a job, or not gathered, adds nothing; nor does anything before the invention is on offer (turn 7)
    expect(gained(setTile(plowsWanted(), '14-8', { developmentJob: { workerId: 'x', startedOnTurn: 7, durationTurns: 3, targetLevel: 2 } } as never))[0].developmentGain).toBe(2);
    expect(gained(atTurn(start(), 6))).toEqual([]);
  });

  it('FR-1000 (a) Feed Grasses is worth the open range it lets the rancher raise to level 1', () => {
    const range = setTile(plowsWanted(), '14-10', { terrain: TerrainType.OpenRange, resource: { type: ResourceType.Livestock, level: 0, discovered: true } });
    expect(gained(range).map(v => [v.techId, v.developmentGain, v.paybackTurns])).toEqual([
      ['feedGrasses', 1, 15],
      ['steelAndIronPlows', 3, 10],
    ]);
  });

  it('FR-1000 (b) Compound Steam Engine is worth the depot it opens on the hills: the rail plan\'s best site 17-4 (10 units) for 17-5 (8)', () => {
    // Nation 2 after 8 turns of an idle-human game under the research rules
    const s = runGame({ seed: 1, human: 'idle', turns: 8, researchGates: true, checkInvariants: false }).final;
    expect(s.turn).toBe(9);
    const cse = inventionValues(s, N2).find(v => v.techId === 'compoundSteamEngine')!;
    expect(cse).toMatchObject({ cost: 7000, railGain: 10 });
    expect(cse.paybackTurns).toBeCloseTo(7000 / ((cse.developmentGain + 10) * 100));
    expect(s.map.tiles.flat().find(t => t.id === '17-4')!.terrain).toBe(TerrainType.BarrenHills);
  });
});

describe('FR-1000 FR-1001 the invention it wants and buys', () => {
  it('FR-1000 the one that repays within the level\'s turns (10 on Normal), the cheapest first; none in a game begun before D5', () => {
    expect(wantedInvention(atTurn(start(), 7), N2)).toBeUndefined(); // 15 turns
    expect(wantedInvention(plowsWanted(), N2)?.techId).toBe('steelAndIronPlows');
    expect(wantedInvention(plowsWanted(false), N2)).toBeUndefined();
    // Easy's buyer asks 8 turns (FR-1001)
    expect(wantedInvention({ ...plowsWanted(), difficulty: 'easy' }, N2)).toBeUndefined();
    // Not when it would repay after the game's last turn but two
    expect(wantedInvention(atTurn(plowsWanted(), 28), N2)?.techId).toBe('steelAndIronPlows');
    expect(wantedInvention(atTurn(plowsWanted(), 29), N2)).toBeUndefined();
  });

  it('FR-1000 it buys from what the larger of its reserves and $1,000 leave, and its army\'s pay; the purchase is a legal order, and none is wanted while it is pending', () => {
    const s = plowsWanted();
    const base = upkeepOf(s, N2) > 0 ? upkeepReserve(s, N2) : cashReserve(s, N2);
    const keep = Math.max(base + embassySaving(s, N2) + campaignSaving(s, N2), 1000);
    expect(keep).toBe(1000); // its start army's upkeep reserve is $200, below the $1,000 kept
    // FR-497: the start army's $100 a turn for the 33 turns left and this one binds above it (the next test)
    const pay = upkeepOf(s, N2) * (turnsAfter(s) + 1);
    expect(pay).toBe(3400);
    expect(proposals(setTreasury(s, N2, 3000 + pay))).toEqual([{ kind: 'buyTechnology', nationId: N2, techId: 'steelAndIronPlows' }]);
    expect(proposals(setTreasury(s, N2, 3000 + pay - 1))).toEqual([]);
    expect(proposals(setTreasury(plowsWanted(false), N2, 20000))).toEqual([]);
    const bought = tryApplyOrder(setTreasury(s, N2, 10000), { kind: 'buyTechnology', nationId: N2, techId: 'steelAndIronPlows' });
    expect(bought.result.ok).toBe(true);
    expect(wantedInvention(bought.state, N2)).toBeUndefined();
    // The whole planner proposes it as well
    expect(scriptedPlayer(setTreasury(s, N2, 10000), N2)).toContainEqual({ kind: 'buyTechnology', nationId: N2, techId: 'steelAndIronPlows' });
  });

  it('FR-1001 a purchase keeps the first embassy (FR-542) and the campaign\'s recruit (FR-988) on every level', () => {
    // The first turn of nation 2's idle-human game on which it saves for an embassy and wants an invention
    let found: GameState | undefined;
    runGame({ seed: 3, human: 'idle', turns: 20, researchGates: true, checkInvariants: false, observePlan: (_before, s) => {
      if (!found && embassySaving(s, N2) > 0 && wantedInvention(s, N2)) found = s;
    } });
    expect(found).toBeDefined();
    const s = found!;
    const wanted = wantedInvention(s, N2)!;
    const base = upkeepOf(s, N2) > 0 ? upkeepReserve(s, N2) : cashReserve(s, N2);
    const keep = Math.max(base + embassySaving(s, N2) + campaignSaving(s, N2), 1000);
    expect(keep).toBeGreaterThan(upkeepOf(s, N2) * (turnsAfter(s) + 1)); // the reserves bind here, not the army's pay
    expect(proposals(setTreasury(s, N2, wanted.cost + keep))).toEqual([{ kind: 'buyTechnology', nationId: N2, techId: wanted.techId }]);
    expect(proposals(setTreasury(s, N2, wanted.cost + keep - 1))).toEqual([]);
  });

  it('FR-1000 FR-497 never a purchase into the economy\'s crunch test (cashCrunch): the army\'s pay for every turn left stays, on every level', () => {
    // Large Random seeds 2 and 5 (idle, FR-597) lost regiments for want of pay: the price was taken from the cash the
    // economy spends down to its own floor while income is near zero
    for (const difficulty of ['normal', 'hard'] as const) { // Normal sells nothing in a crunch until its last 16 turns, Hard does
      const s = { ...plowsWanted(), difficulty };
      const pay = upkeepOf(s, N2) * (turnsAfter(s) + 1);
      expect(pay, difficulty).toBeGreaterThan(Math.max(upkeepReserve(s, N2), 1000));
      expect(proposals(setTreasury(s, N2, 3000 + pay - 1)), difficulty).toEqual([]);
      expect(proposals(setTreasury(s, N2, 3000 + pay)), difficulty).toEqual([{ kind: 'buyTechnology', nationId: N2, techId: 'steelAndIronPlows' }]);
    }
    // The pay kept shrinks with the turns left: on turn 28 (of 40), 13 turns of $100, below the reserves (the campaign's
    // recruit, FR-988), which bind again. T2 (FR-1275): Normal's floor $2,000 -> $1,500, so the keep 2700 -> 2200
    const late = atTurn(plowsWanted(), 28);
    expect(upkeepOf(late, N2) * (turnsAfter(late) + 1)).toBe(1300);
    const keep = Math.max(upkeepReserve(late, N2) + embassySaving(late, N2) + campaignSaving(late, N2), 1000);
    expect(keep).toBe(2200);
    expect(proposals(setTreasury(late, N2, 3000 + keep - 1))).toEqual([]);
    expect(proposals(setTreasury(late, N2, 3000 + keep))).toEqual([{ kind: 'buyTechnology', nationId: N2, techId: 'steelAndIronPlows' }]);
  });

  it('FR-1001 the computer saves nothing for it; the script that plans a person\'s nation (FR-943) saves its price when no embassy or grant is due', () => {
    const two = atTurn(start(true, 'two-islands'), 7); // no minors, so no Council money
    expect(wantedInvention(two, N2)?.techId).toBe('steelAndIronPlows');
    expect(researchSaving(two, N2)).toBe(0);
    const person = { ...two, nations: two.nations.map(n => (n.id === N2 ? { ...n, controller: 'human' as const } : n)) };
    expect(researchSaving(person, N2)).toBe(3000);
    expect(researchSaving(atTurn(start(false, 'two-islands'), 7), N1)).toBe(0);
  });
});

describe('FR-1000 FR-497 the computer plays sound games under the research rules', () => {
  it('FR-1000 FR-497 FR-274 idle-human games on seeds 1 to 4: no order refused, no invariant broken, no treasury below 0, inventions bought', () => {
    let total = 0;
    for (const seed of [1, 2, 3, 4]) {
      let lowest = Infinity;
      const g = runGame({ seed, human: 'idle', researchGates: true, observe: registered => {
        lowest = Math.min(lowest, registered.nations.find(n => n.id === N2)!.treasury);
      } });
      expect(g.turns.flatMap(t => t.ordersRejected).filter(r => r.nationId === N2), `seed ${seed}`).toEqual([]);
      expect(g.turns.flatMap(t => t.invariantViolations), `seed ${seed}`).toEqual([]);
      expect(lowest, `seed ${seed}`).toBeGreaterThanOrEqual(0);
      const bought = (g.final.nations.find(n => n.id === N2)!.technologies ?? []).filter(id => !['highPressureSteamEngine', 'seedDrill', 'ironRailroadBridge'].includes(id));
      expect(bought.length, `seed ${seed}: ${bought.join(',')}`).toBeGreaterThanOrEqual(1);
      total += bought.length;
    }
    // Measured 3, 2, 1, 3 since a purchase keeps the army's pay for the turns left (4, 4, 3, 4 before; task-D5 journal)
    expect(total).toBeGreaterThanOrEqual(8);
  }, 60_000);
});
