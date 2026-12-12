import { setImmediate as yieldToRunner } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { turnLimitOf } from '@/engine/turn/gameOver';
import { lastCouncilTurn } from '@/engine/council/council';
import { relationOf } from '@/engine/diplomacy/relations';
import { setPair, setTreasury } from '../fixtures';
import { runGame, type GameRecord } from './harness';
import { COMPUTER_ID, diplomat, HUMAN_ID, type HumanName, type HumanPolicy } from './humans';
import { frozenDiplomat } from './policies';

const seeds = Array.from({ length: 24 }, (_, index) => index + 1);
async function games(human: HumanName | HumanPolicy) {
  const records: GameRecord[] = [];
  for (const seed of seeds) {
    records.push(runGame({ seed, human }));
    await yieldToRunner();
  }
  return records;
}

/** T5 (FR-1292): a Council ending by the game's last turn (41 in the app's game with the original Council; was 40). */
function councilBy40(game: GameRecord) {
  const result = game.final.gameOver;
  return result?.reason === 'council' && result.turn <= turnLimitOf(game.final);
}

const idle = await games('idle');
const violations: string[] = [];
const diplomaticGames = await games({
  name: diplomat.name,
  orders(state, ctx) {
    // FR-638: the diplomat refuses buyLand (policies.ts), so FR-545 measures the same diplomacy
    const orders = frozenDiplomat.orders(state, ctx);
    if (ctx.turn <= 5) {
      const consulates = orders.filter(o => o.kind === 'proposeOverture' && o.overture === 'consulate');
      const open = state.minorNations.filter(m => relationOf(state, HUMAN_ID, m.id)?.consulates.includes(HUMAN_ID));
      if (consulates.length !== Number(ctx.turn <= 4) || open.length !== ctx.turn - 1) {
        violations.push(`turn ${ctx.turn}: ${open.length} open and ${consulates.length} ordered`);
      }
    }
    for (const order of orders) {
      if (order.kind === 'moveArmy' && !state.provinces.some(p => p.id === order.toProvinceId && p.ownerId === HUMAN_ID)) {
        violations.push(`turn ${ctx.turn}: army ordered across the border into ${order.toProvinceId}`);
      }
    }
    return orders;
  },
});
const aggressor = await games('aggressor');

describe('FR-509 a passive Testland loses to the rival on the continent', () => {
  const council = idle.filter(councilBy40).length;
  const losses = idle.filter(g => g.final.gameOver?.winnerId === COMPUTER_ID).length;

  it(`idle ends by Council by its last turn (41) in ${council}/24 games (required 23)`, () => {
    expect(council).toBeGreaterThanOrEqual(23);
  });
  it(`Valdoria wins ${losses}/24 idle games (required 20)`, () => {
    expect(losses).toBeGreaterThanOrEqual(20);
  });
});

describe('FR-509 a diplomat can win peacefully using normal orders', () => {
  // FR-545 owner decision 2026-11-27 ("Yes, lower to 14"), FR-652: the computer's protein reservation (FR-628) costs one
  // peaceful win, 15 -> 14 of 24 (seed 24 lost). 12 wins still carry a paid grant and none ends before the last meeting.
  // FR-994 (tuning 2; owner 2026-12-07, "Clear steps"): FR-545's floor is restated per level as FR-945's bands; these
  // games play Normal on the app's game (FR-992), whose band is 10 to 14 of 24 (owner: about 12). Was "at least 14"
  // (14 on the original land before tuning 2, 16 on the app's game untuned); measured 13, 9 with a paid grant, none
  // before the last meeting.
  const [fewestPeacefulWins, mostPeacefulWins] = [10, 14];
  const peacefulWinTarget = `FR-545 restated by FR-994: ${fewestPeacefulWins} to ${mostPeacefulWins}/24 on Normal; FR-509 (ii) required 18/24 and measured 24/24 on M14 before the FR-516 computer fleet`;
  const wars = diplomaticGames.flatMap(g => g.turns.flatMap(t => t.warsDeclared.filter(w => w.byId === HUMAN_ID)));
  const winners = diplomaticGames.filter(g => councilBy40(g) && g.final.gameOver?.winnerId === HUMAN_ID);
  // FR-616: coastal Fish changes freight and trade income. Wins with a paid grant rose from 10 to 12 (of 15 peaceful wins
  // then; 12 of 14 since FR-652).
  const fundedWins = winners.filter(g => g.turns.some(t => t.grants.some(p => p.fromId === HUMAN_ID && p.amount === 1000))).length;
  // T5 (FR-1292): before the game's last meeting (turn 41; was turn 40)
  const earlyWins = winners.filter(g => g.final.gameOver!.turn < (lastCouncilTurn(g.final) ?? 0)).length;
  it('opens one consulate every turn on turns 1–4, makes only domestic marches, and receives no order refusal', () => {
    expect(diplomat.setup).toBeUndefined();
    expect(violations).toEqual([]);
    expect(wars).toEqual([]);
    expect(diplomaticGames.flatMap(g => g.turns.flatMap(t => t.humanRefused))).toEqual([]);
  });
  it(`Testland wins by Council by its last turn (41) in ${winners.length}/24 games (${peacefulWinTarget}), ${fundedWins} with a paid grant and ${earlyWins} before the last meeting`, () => {
    expect(winners.length, peacefulWinTarget).toBeGreaterThanOrEqual(fewestPeacefulWins);
    expect(winners.length, peacefulWinTarget).toBeLessThanOrEqual(mostPeacefulWins);
    expect(fundedWins).toBeGreaterThan(0);
  });
  it('gives one $1,000 grant to the free eligible minor closest below 50 when $3,000 will remain', () => {
    let state = { ...newGame({ seed: 1, world: 'continent' }), turn: 8 };
    const [alreadyWon, runnerUp, closest, noEmbassy] = state.minorNations.map(m => m.id);
    for (const [target, points] of [[alreadyWon, 50], [runnerUp, 40], [closest, 48], [noEmbassy, 49]] as const) {
      state = setPair(state, HUMAN_ID, target, { points, consulates: [HUMAN_ID], embassies: target === noEmbassy ? [] : [HUMAN_ID] });
    }
    const grants = (cash: number) => diplomat.orders(setTreasury(state, HUMAN_ID, cash), { turn: state.turn, lastTrade: {} }).filter(o => o.kind === 'giveGrant');
    expect(grants(4000)).toEqual([{ kind: 'giveGrant', nationId: HUMAN_ID, targetId: closest, amount: 1000, locked: false }]);
    expect(grants(3999)).toEqual([]);
  });
});

describe('FR-509 conquest takes precedence in aggressor games', () => {
  const conquests = aggressor.filter(g => g.final.gameOver?.reason === 'conquest').length;
  const councils = aggressor.filter(councilBy40).length;
  it(`${conquests} conquests and ${councils} Council decisions account for all 24 endings`, () => {
    expect(conquests + councils).toBe(24);
    for (const g of aggressor) {
      const fall = g.turns.find(t => t.nationsFallen.length > 0);
      if (fall) expect(g.final.gameOver).toMatchObject({ turn: fall.turn, reason: 'conquest', winnerId: fall.nationsFallen[0].nationId });
    }
  });
});
